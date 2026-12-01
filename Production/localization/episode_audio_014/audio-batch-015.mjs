import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { atomicCandidate, json, outputRoot } from '../audio-batch-012.mjs';
import { measure, safeRead, wav } from '../retro-audio.mjs';
import { digest } from '../retro-voice.mjs';
import { distribution, loadMix, locales, pcm, roles } from './acoustics.mjs';

const musicDb = 8;
const foleyDb = 6;
const fadeSamples = 960;
const gain = db => 10 ** (db / 20);
const shotByBeat = {
  hook: ['field-question', 'Dry vegetation at the field edge'],
  escalada: ['field-edge', 'Dry crop-edge rustle'],
  virada: ['rural-response', 'Vegetation and a dry step under the rural response'],
  button: ['open-field', 'Rustle as the field returns'],
};

export function shotCues(manifest, timeline) {
  const frame = manifest.samples_per_frame;
  assert.equal(timeline.locale, manifest.locale);
  assert.deepEqual(timeline.fps, { numerator: manifest.fps, denominator: 1 });
  assert.equal(timeline.duration_frames, manifest.frames);
  assert.deepEqual(timeline.audio, [{ asset: 'mix', interval: { start: 0, end: manifest.frames },
    source_start: 0, gain: 1 }]);
  assert.equal(timeline.assets.find(asset => asset.id === 'mix')?.sha256, manifest.mix.sha256,
    'Timeline mix hash mismatch');
  assert.deepEqual(timeline.scenes.map(({ id, interval }) => [id, interval.start, interval.end]),
    manifest.beats.map(beat => [beat.id, beat.start_frame, beat.end_frame_exclusive]));
  const cues = manifest.sound_design.cues;
  assert.deepEqual(cues.map(cue => cue.beat), Object.keys(shotByBeat));
  return cues.map(cue => {
    const [id, motivation] = shotByBeat[cue.beat];
    const scene = timeline.scenes.find(scene => scene.id === cue.beat);
    const shot = scene.shots.find(shot => shot.id === id);
    const beat = manifest.beats.find(beat => beat.id === cue.beat);
    const start = cue.start_sample;
    const end = cue.end_sample_exclusive;
    assert(shot && Number.isSafeInteger(shot.interval.start) && Number.isSafeInteger(shot.interval.end) &&
      shot.interval.start >= scene.interval.start && shot.interval.end <= scene.interval.end &&
      Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= beat.voice_end_sample_exclusive &&
      start >= shot.interval.start * frame && end <= shot.interval.end * frame &&
      end - start >= 2 * fadeSamples, 'Foley cue outside intended shot or voice reserve');
    return { ...cue, shot: id, motivation, shot_interval_frames: shot.interval, picture_sync: 'pending' };
  });
}

function build(root, input, timelineBytes, executable) {
  const { manifest, tracks, stems, files } = input;
  const cues = shotCues(manifest, JSON.parse(timelineBytes));
  const directory = join(root, manifest.locale);
  mkdirSync(directory);
  function save(name, bytes) {
    writeFileSync(join(directory, name), bytes, { flag: 'wx' });
  }
  for (const [name, bytes] of Object.entries(files)) save(name, bytes);
  for (const role of ['dialogue', 'ambience']) save(role + '.wav', stems[role]);
  wav(join(directory, 'music.wav'), tracks.music.map(sample => sample * gain(musicDb)));
  const foley = new Float64Array(manifest.samples);
  for (const cue of cues) {
    const start = cue.start_sample;
    const end = cue.end_sample_exclusive;
    for (let i = start; i < end; i++) {
      const fade = Math.min(1, (i - start) / fadeSamples, (end - 1 - i) / fadeSamples);
      foley[i] = tracks.foley[i] * gain(foleyDb) * fade;
    }
  }
  wav(join(directory, 'foley.wav'), foley);
  const outputStems = {};
  const sum = new Float64Array(manifest.samples);
  for (const role of roles) {
    const path = role + '.wav';
    const bytes = safeRead(join(directory, path));
    outputStems[role] = { path, sha256: digest(bytes) };
    const track = pcm(bytes, 2, manifest.samples);
    for (let i = 0; i < sum.length; i++) sum[i] += track[i];
  }
  const master = join(directory, 'mix.wav');
  wav(master, sum);
  const metrics = measure(executable, master);
  assert.equal(metrics.seconds, manifest.seconds);
  assert(metrics.lufs >= -16 && metrics.lufs <= -14, 'Mix loudness outside target');
  save('manifest.json', json({ ...manifest, status: 'candidate', review: 'pending',
    independent_qa: 'pending', picture_sync: 'pending', stems: outputStems,
    mix: { path: 'mix.wav', sha256: digest(safeRead(master)), ...metrics },
    source_mix_manifest_sha256: input.manifestHash, source_timeline_sha256: digest(timelineBytes),
    sound_design: { cues, music_gain_db: musicDb, foley_gain_db: foleyDb,
      foley_fade_samples: fadeSamples, dialogue: manifest.sound_design.dialogue,
      ducking: manifest.sound_design.ducking, credits: manifest.sound_design.credits } }));
  const baseline = audit(input, executable, join(outputRoot, 'episode-batch-014-audio', manifest.locale));
  const candidate = audit(loadMix(directory, manifest.locale), executable, directory);
  assert(candidate.distribution.speech.rms_dbfs.music - baseline.distribution.speech.rms_dbfs.music >= 7 &&
    candidate.distribution.pause.rms_dbfs.music - baseline.distribution.pause.rms_dbfs.music >= 7 &&
    candidate.distribution.beats.every(beat => beat.speech.dialogue_over_bed_db >= 18),
  'Music lift or dialogue margin outside comparison criteria');
  save('comparison.json', json({ baseline, candidate }));
}

function audit(input, executable, directory) {
  const metrics = measure(executable, join(directory, 'mix.wav'));
  const { manifest, manifestHash, maxError } = input;
  assert.deepEqual(metrics, { seconds: manifest.seconds, lufs: manifest.mix.lufs, dbtp: manifest.mix.dbtp });
  return { manifest_sha256: manifestHash, master_sha256: manifest.mix.sha256, ...metrics,
    stem_sum_max_error_pcm16: maxError, distribution: distribution(input) };
}

function main([mode, executable, timelineRoot, ...extra]) {
  assert(executable && !extra.length && ((mode === 'audit' && !timelineRoot) ||
    (mode === 'candidate' && timelineRoot)), 'Usage: node audio-batch-015.mjs audit FFMPEG | candidate FFMPEG TIMELINE_ROOT');
  const original = join(outputRoot, 'episode-batch-014-audio');
  if (mode === 'audit') {
    for (const locale of locales) {
      const directory = join(original, locale);
      console.log(JSON.stringify({ locale, ...audit(loadMix(directory, locale), executable, directory) }));
    }
    return;
  }
  const destination = join(outputRoot, 'episode-batch-015-audio');
  atomicCandidate(destination, root => {
    for (const locale of locales) {
      const timeline = safeRead(resolve(timelineRoot, locale + '-mix', 'timeline.json'));
      build(root, loadMix(join(original, locale), locale), timeline, executable);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  main(process.argv.slice(2));
