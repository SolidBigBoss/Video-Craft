import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkedAsset } from '../../contracts/scene-timeline.mjs';
import { ff, safeRead } from '../retro-audio.mjs';
import { digest, run } from '../retro-voice.mjs';
import { distribution, loadMix, locales } from './acoustics.mjs';
import { shotCues } from './audio-batch-015.mjs';

const read = path => safeRead(resolve(path));
const json = path => JSON.parse(read(path));

// Same beat-relative 10 ms windows and -40 dBFS threshold as the mix audit.
export function longestPause(voice, start, end) {
  let longest = [start, start];
  let quietStart = start;
  for (let cursor = start; cursor < end; cursor += 480) {
    const stop = Math.min(cursor + 480, end);
    let energy = 0;
    for (let i = cursor; i < stop; i++) energy += voice[i] ** 2;
    if (energy / (stop - cursor) >= .0001) quietStart = stop;
    if (stop - quietStart > longest[1] - longest[0]) longest = [quietStart, stop];
  }
  return longest;
}

const overlap = ([a, b], [c, d]) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const grid = timeline => timeline.scenes.map(scene =>
  [scene.id, scene.interval, scene.shots.map(shot => [shot.id, shot.interval])]);

// Motion geometry is validated by the producing engine. This checks binding
// and translates shot-relative keyframes to the audio sample grid.
export function motionWindows(plan, timeline, timelineHash, samplesPerFrame, cues) {
  assert.deepEqual([plan.version, plan.status, plan.locale, plan.timeline_sha256],
    [1, 'candidate', timeline.locale, timelineHash], 'Stale or incompatible motion plan');
  const shots = new Map(timeline.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot.interval]));
  const seen = new Set();
  return plan.shots.flatMap(({ shot, tracks }) => {
    const interval = shots.get(shot);
    assert(interval && !seen.has(shot), 'Unknown or duplicate motion shot');
    seen.add(shot);
    return tracks.map(({ target, keyframes }) => {
      const frames = keyframes.map(key => key.frame);
      const [start, peak, end] = frames;
      assert(frames.length === 3 && frames.every(Number.isSafeInteger) &&
        0 <= start && start < peak && peak < end && end < interval.end - interval.start,
      'Invalid motion keyframe window');
      const active = [interval.start + start + 1, interval.start + end];
      const samples = active.map(frame => frame * samplesPerFrame);
      const foley = cues.flatMap(cue => {
        const count = overlap(samples, [cue.start_sample, cue.end_sample_exclusive]);
        return count ? [{ shot: cue.shot, overlap_samples: count }] : [];
      });
      return { shot, target, active_frames: active, foley };
    });
  });
}

function compareCaptions(timeline, root, { manifest, voice, files }) {
  const frame = manifest.samples_per_frame;
  const { cues: sidecar, method } = JSON.parse(files['captions.json']);
  const picture = timeline.captions.map(({ asset, interval }) => ({
    text: readFileSync(checkedAsset(root, timeline.assets.find(item => item.id === asset)), 'utf8').trim(),
    samples: [interval.start * frame, interval.end * frame],
  }));
  return { method, picture_count: picture.length, sidecar_count: sidecar.length, beats: manifest.beats.map(beat => {
    const bounds = [beat.start_sample, beat.end_sample_exclusive];
    const pause = longestPause(voice, ...bounds);
    const activity = beat.activity_interval_relative.map(point => point + bounds[0]);
    const overlaps = rows => rows.filter(row => overlap(bounds, row.samples)).map(row => ({
      ...row, longest_pause_overlap_samples: overlap(pause, row.samples),
    }));
    return { beat: beat.id, activity_samples: activity, longest_pause_samples: pause,
      picture: overlaps(picture),
      sidecar: overlaps(sidecar.filter(cue => cue.beat === beat.id).map(cue => ({
        text: cue.text, samples: [cue.start_sample, cue.end_sample_exclusive],
      }))),
    };
  }) };
}

function inspectMp4(ffmpeg, ffprobe, video, originalVideo, wav, manifest) {
  const packetHash = path => ff(ffmpeg, '-v', 'error', '-i', path, '-map', '0:v:0',
    '-c', 'copy', '-f', 'framehash', '-').stdout;
  assert(packetHash(video).equals(packetHash(originalVideo)), 'Video packets or timestamps differ');
  ff(ffmpeg, '-v', 'error', '-i', video, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-');
  const [picture, sound] = JSON.parse(run(ffprobe, ['-v', 'error', '-show_streams',
    '-count_frames', '-of', 'json', video]).stdout).streams;
  assert.deepEqual([picture.codec_name, picture.width, picture.height, picture.avg_frame_rate,
    Number(picture.nb_read_frames), Number(picture.start_time), Number(picture.duration),
    sound.codec_name, Number(sound.sample_rate), sound.channels, Number(sound.start_time), Number(sound.duration)],
  ['h264', 1080, 1920, '30/1', manifest.frames, 0, manifest.seconds,
    'aac', manifest.sample_rate, 2, 0, manifest.seconds]);
  const decode = path => ff(ffmpeg, '-v', 'error', '-i', path, '-map', '0:a:0',
    '-t', String(manifest.seconds), '-f', 's16le', '-').stdout;
  const aac = decode(video);
  const pcm = decode(wav);
  assert.equal(aac.length, manifest.samples * 4);
  assert.equal(pcm.length, aac.length);
  let signal = 0;
  let error = 0;
  for (let i = 0; i < pcm.length; i += 2) {
    const expected = pcm.readInt16LE(i);
    signal += expected ** 2;
    error += (expected - aac.readInt16LE(i)) ** 2;
  }
  assert(signal > 0 && error > 0);
  const snr = 10 * Math.log10(signal / error);
  assert(snr >= 20, 'AAC does not match the reference mix at zero offset');
  return { full_decode: true, same_video_packets_and_timestamps: true,
    decoded_aac_vs_wav_snr_db: Number(snr.toFixed(2)) };
}

function review(locale, ffmpeg, ffprobe, audioRoot, editRoot, renderRoot, motionRoot) {
  const original = loadMix(resolve(audioRoot, 'episode-batch-014-audio', locale), locale);
  const mixRoot = resolve(audioRoot, 'episode-batch-015-audio', locale);
  const candidate = loadMix(mixRoot, locale);
  const { manifest } = candidate;
  assert.equal(manifest.source_mix_manifest_sha256, original.manifestHash);
  for (const [name, bytes] of Object.entries(original.files)) assert(bytes.equals(candidate.files[name]), name);
  assert.deepEqual(manifest.beats, original.manifest.beats);
  assert.deepEqual(manifest.voice, original.manifest.voice);
  assert.deepEqual(manifest.voice_manifest_sha256, original.manifest.voice_manifest_sha256);

  const source = read(join(renderRoot, 'handoff-snapshot', locale, 'timeline.json'));
  const edit = resolve(editRoot, locale + '-mix015-review');
  const revised = read(join(edit, 'timeline.json'));
  const timeline = JSON.parse(revised);
  const originalTimeline = JSON.parse(source);
  const filename = 'episode-' + locale;
  const video = resolve(renderRoot, 'mix-015-review', filename + '.mp4');
  const originalVideo = resolve(renderRoot, filename + '.mp4');
  const qa = json(join(renderRoot, 'mix-015-review', filename + '.qa.json'));
  assert.deepEqual([digest(source), digest(revised), candidate.manifestHash, manifest.mix.sha256,
    digest(read(video)), digest(read(originalVideo))],
  [qa.source_timeline_sha256, qa.new_timeline_sha256, qa.mix_manifest_sha256, qa.mix_wav_sha256,
    qa.mp4_sha256, qa.source_video_sha256]);
  assert.deepEqual(grid(timeline), grid(originalTimeline));
  assert.deepEqual(timeline.captions, originalTimeline.captions);
  for (const { asset } of timeline.captions) {
    assert.deepEqual(timeline.assets.find(item => item.id === asset),
      originalTimeline.assets.find(item => item.id === asset));
  }
  const wav = checkedAsset(edit, timeline.assets.find(item => item.id === 'mix'));
  assert.equal(timeline.assets.find(item => item.id === 'narration')?.sha256, manifest.narration.sha256);
  checkedAsset(edit, timeline.assets.find(item => item.id === 'narration'));
  const cues = shotCues(manifest, timeline);
  assert.deepEqual(cues, manifest.sound_design.cues);
  const foley = candidate.tracks.foley;
  let tail = 0;
  const markers = cues.map(cue => {
    const start = cue.start_sample;
    const end = cue.end_sample_exclusive;
    assert(foley.subarray(tail, start).every(sample => sample === 0), 'Foley outside declared cues');
    assert(foley.subarray(start, end).some(sample => sample !== 0), 'Empty Foley cue');
    tail = end;
    return { ...cue, touched_frames: [Math.floor(start / manifest.samples_per_frame),
      Math.ceil(end / manifest.samples_per_frame)] };
  });
  assert(foley.subarray(tail).every(sample => sample === 0), 'Foley after last cue');
  const motion = motionRoot ? read(join(motionRoot, locale, 'motion-plan.json')) : null;
  const before = distribution(original);
  const after = distribution(candidate);
  assert.equal(before.pause.seconds, after.pause.seconds);
  return { locale, frames: manifest.frames, sample_rate: manifest.sample_rate,
    video_sha256: qa.mp4_sha256, timeline_sha256: qa.new_timeline_sha256,
    mix_sha256: qa.mix_wav_sha256, narration_sha256: manifest.narration.sha256,
    source_audio_timeline_sha256: manifest.source_timeline_sha256,
    media: inspectMp4(ffmpeg, ffprobe, video, originalVideo, wav, manifest),
    markers, motion: motion ? { sha256: digest(motion),
      windows: motionWindows(JSON.parse(motion), timeline, digest(revised), manifest.samples_per_frame, cues) } : null,
    captions: compareCaptions(timeline, edit, candidate),
    pause_seconds: after.pause.seconds,
    pause_music_dbfs: [before.pause.rms_dbfs.music, after.pause.rms_dbfs.music],
    voice: manifest.voice, sound_credits: manifest.sound_design.credits,
    playback: 'pending' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2).map(path => resolve(path));
  assert([5, 6].includes(args.length),
    'Usage: node review-audio-batch-016.mjs FFMPEG FFPROBE AUDIO_ROOT EDIT_ROOT RENDER_ROOT [MOTION_ROOT]');
  console.log(JSON.stringify(locales.map(locale => review(locale, ...args)), null, 2));
}
