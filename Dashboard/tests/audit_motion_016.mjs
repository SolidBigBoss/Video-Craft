import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const width = 108;
const height = 192;
const pixels = width * height;
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const json = path => JSON.parse(readFileSync(path, 'utf8'));

function run(executable, args) {
  const result = spawnSync(executable, args, { maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString().slice(-4000));
  return result.stdout;
}

// Full-range grayscale. Separate a connected patch from thin ink and letter edges.
export function darkRegions(frame) {
  assert.equal(frame.length, pixels);
  let sky = 0;
  let largest = 0;
  let largestBorder = 0;
  const seen = new Uint8Array(pixels);
  const queue = new Int32Array(pixels);
  for (let i = 0; i < pixels; i++) {
    if (frame[i] > 16) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    if (x >= 10 && x < 98 && y >= 8 && y < 48) sky++;
    if (seen[i]) continue;
    seen[i] = 1;
    queue[0] = i;
    let size = 1;
    let border = false;
    for (let head = 0; head < size; head++) {
      const p = queue[head];
      const column = p % width;
      const row = Math.floor(p / width);
      if (column === 0 || column === width - 1 || row === 0 || row === height - 1) border = true;
      const neighbors = [
        column > 0 ? p - 1 : -1, column < width - 1 ? p + 1 : -1,
        row > 0 ? p - width : -1, row < height - 1 ? p + width : -1,
      ];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || seen[neighbor] || frame[neighbor] > 16) continue;
        seen[neighbor] = 1;
        queue[size++] = neighbor;
      }
    }
    largest = Math.max(largest, size);
    if (border) largestBorder = Math.max(largestBorder, size);
  }
  return { sky, largest, largestBorder, flagged: sky >= 352 || largest >= 1037 || largestBorder >= 208 };
}

function audit(studio, output, locale) {
  const source = join(studio, 'Video Craft');
  const bin = join(source, 'tools/ffmpeg-9.1-essentials_build/bin');
  const ff = (...args) => run(join(bin, 'ffmpeg.exe'), ['-nostdin', '-v', 'error', '-xerror', ...args]);
  const render = join(studio, 'Video Craft Render/tools/render-batch-015');
  const master = join(render, `episode-${locale}.mp4`);
  const candidate = join(render, 'mix-015-review', `episode-${locale}.mp4`);
  const qa = json(join(render, 'mix-015-review', `episode-${locale}.qa.json`));
  const timelineDir = join(source, 'tools/episode-batch-015', `${locale}-mix015-review`);
  const timeline = join(timelineDir, 'timeline.json');
  const baseTimeline = join(render, 'handoff-snapshot', locale, 'timeline.json');
  const audioDir = join(studio, 'Video Craft Audio/outputs/episode-batch-015-audio', locale);
  const mix = join(audioDir, 'mix.wav');
  const manifest = join(audioDir, 'manifest.json');
  const plan = json(timeline);

  assert.equal(qa.locale, locale);
  assert.equal(qa.status, 'candidate');
  assert.equal(qa.review, 'pending');
  assert.equal(sha(master), qa.source_video_sha256);
  assert.equal(sha(candidate), qa.mp4_sha256);
  assert.equal(sha(baseTimeline), qa.source_timeline_sha256);
  assert.equal(sha(timeline), qa.new_timeline_sha256);
  assert.equal(sha(manifest), qa.mix_manifest_sha256);
  assert.equal(sha(join(timelineDir, 'mix-manifest.json')), qa.mix_manifest_sha256);
  assert.equal(sha(mix), qa.mix_wav_sha256);
  assert.equal(json(manifest).mix.sha256, qa.mix_wav_sha256);
  const [cue] = plan.audio;
  assert.deepEqual(plan.audio, [{ asset: 'mix', interval: { start: 0, end: qa.frames }, source_start: 0, gain: 1 }]);
  const mixAsset = plan.assets.find(asset => asset.id === cue.asset);
  assert.equal(mixAsset.path, 'assets/mix.wav');
  assert.equal(mixAsset.sha256, qa.mix_wav_sha256);
  assert.equal(sha(join(timelineDir, 'assets/mix.wav')), qa.mix_wav_sha256);
  const basePlan = json(baseTimeline);
  for (const key of ['scenes', 'captions', 'dimensions', 'fps', 'duration_frames']) {
    assert.deepEqual(plan[key], basePlan[key], key);
  }

  const videoHash = path => ff('-i', path, '-map', '0:v:0', '-c:v', 'copy', '-f', 'streamhash', '-').toString().trim();
  const video = videoHash(candidate);
  assert.equal(video, videoHash(master));
  assert.equal(video, qa.video_stream_hash);
  const hashAudio = (path, ...codec) => ff('-i', path, '-map', '0:a:0', ...codec, '-f', 'streamhash', '-').toString().trim();
  const audio = hashAudio(candidate, '-c:a', 'copy');
  assert.equal(audio, hashAudio(mix, '-c:a', 'aac', '-b:a', '192k'));
  ff('-i', candidate, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-');

  const { streams } = JSON.parse(run(join(bin, 'ffprobe.exe'), [
    '-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_name,width,height,avg_frame_rate,nb_read_frames,duration,sample_rate,channels',
    '-of', 'json', candidate,
  ]));
  assert.equal(streams.length, 2);
  const [picture, sound] = streams;
  assert.equal(picture.codec_name, 'h264');
  assert.equal(picture.width, 1080);
  assert.equal(picture.height, 1920);
  assert.equal(picture.avg_frame_rate, '30/1');
  assert.equal(Number(picture.nb_read_frames), qa.frames);
  assert.equal(Number(picture.duration), qa.frames / 30);
  assert.equal(sound.codec_name, 'aac');
  assert.equal(sound.sample_rate, '48000');
  assert.equal(sound.channels, 2);
  assert.equal(Number(sound.duration), Number(picture.duration));

  const cuts = plan.scenes.flatMap(scene => scene.shots);
  const shots = scan(ff, candidate, qa.frames, cuts);
  for (let i = 0; i < shots.length; i += 5) {
    const frames = shots.slice(i, i + 5).flatMap(shot => shot.samples);
    const filter = frames.map(index => `eq(n\\,${index})`).join('+');
    ff('-n', '-i', candidate, '-vf', `select=${filter},scale=270:480,tile=3x5`,
      '-frames:v', '1', '-update', '1', join(output, `${locale}-sheet-${i / 5 + 1}.png`));
  }
  return { locale, qa, video, audio, streams, shots, playback: 'pending' };
}

function scan(ff, media, frames, cuts) {
  const gray = ff('-i', media, '-map', '0:v:0', '-vf', 'scale=108:192:flags=area,format=gray',
    '-pix_fmt', 'gray', '-f', 'rawvideo', '-');
  assert.equal(gray.length, frames * pixels);
  let next = 0;
  const shots = cuts.map(({ id, interval: { start, end } }) => {
    assert.equal(start, next);
    assert.ok(Number.isInteger(end) && end > start && end <= frames);
    next = end;
    const maxima = { sky: 0, largest: 0, largestBorder: 0 };
    const flaggedFrames = [];
    for (let index = start; index < end; index++) {
      const result = darkRegions(gray.subarray(index * pixels, (index + 1) * pixels));
      for (const key of Object.keys(maxima)) maxima[key] = Math.max(maxima[key], result[key]);
      if (result.flagged) flaggedFrames.push(index);
    }
    return { id, start, end, maxima, flaggedFrames, samples: [...new Set([start, Math.floor((start + end - 1) / 2), end - 1])] };
  });
  assert.equal(next, frames);
  return shots;
}

function auditMotion(studio, file, reference) {
  const source = join(studio, 'Video Craft');
  const bin = join(source, 'tools/ffmpeg-9.1-essentials_build/bin');
  const ff = (...args) => run(join(bin, 'ffmpeg.exe'), ['-nostdin', '-v', 'error', '-xerror', ...args]);
  const media = join(studio, 'Video Craft Render/tools/render-batch-016', file);
  const qa = json(media + '.qa.json');
  const episode = file.startsWith('episode-');
  assert.equal(qa.review, 'pending');
  assert.equal(sha(media), qa.sha256);
  assert.equal(sha(media + '.framehash'), qa.framehash_sha256);
  assert.equal(sha(media + '.sheet.png'), qa.sheet_sha256);
  assert.equal(qa.timeline_sha256, reference.qa.new_timeline_sha256);
  const { streams } = JSON.parse(run(join(bin, 'ffprobe.exe'), ['-v', 'error', '-show_streams', '-of', 'json', media]));
  assert.equal(streams.length, episode ? 2 : 1);
  const [picture, sound] = streams;
  const frames = episode ? reference.qa.frames : 360;
  assert.deepEqual([picture.codec_name, picture.width, picture.height, picture.avg_frame_rate],
    ['h264', 1080, 1920, '30/1']);
  assert.equal(Number(picture.duration), frames / 30);
  if (episode) {
    const planPath = join(source, 'tools/episode-batch-016', reference.locale, 'motion-plan.json');
    assert.equal(sha(planPath), qa.plan_sha256);
    assert.deepEqual(json(planPath), qa.plan);
    assert.equal(qa.plan.timeline_sha256, qa.timeline_sha256);
    assert.equal(qa.master_sha256, reference.qa.mp4_sha256);
    assert.deepEqual(qa.cuts.map(({ id, interval: { start, end } }) => ({ id, start, end })),
      reference.shots.map(({ id, start, end }) => ({ id, start, end })));
    const timeline = json(join(source, 'tools/episode-batch-015', `${reference.locale}-mix015-review/timeline.json`));
    assert.deepEqual(qa.caption_intervals, timeline.captions.map(caption => caption.interval));
    assert.equal(Number(sound.duration), frames / 30);
    const aac = ff('-i', media, '-map', '0:a:0', '-c:a', 'copy', '-f', 'streamhash', '-').toString().trim();
    assert.equal(aac, reference.audio);
    for (const shot of qa.plan.shots) {
      const cut = qa.cuts.find(({ id }) => id === shot.shot);
      assert.ok(cut?.moving && shot.purpose);
      for (const track of shot.tracks) {
        let previous = -1;
        for (const { frame } of track.keyframes) {
          assert.ok(Number.isInteger(frame) && frame > previous && frame < cut.interval.end - cut.interval.start);
          previous = frame;
        }
      }
    }
  }
  ff('-i', media, '-map', '0:v:0', '-map', '0:a:0?', '-f', 'null', '-');
  const framehash = ff('-i', media, '-map', '0:v:0', '-f', 'framehash', '-');
  assert.deepEqual(framehash, readFileSync(media + '.framehash'));
  const lines = framehash.toString().trim().split(/\r?\n/);
  assert.ok(lines.includes('#tb 0: 1/30'));
  const hashes = lines.filter(line => !line.startsWith('#')).map((line, index) => {
    const [, dts, pts, duration, , hash] = line.split(',').map(field => field.trim());
    assert.deepEqual([Number(dts), Number(pts), Number(duration)], [index, index, 1]);
    return hash;
  });
  assert.equal(hashes.length, frames);
  for (const { interval, distinct } of qa.cuts) {
    assert.equal(new Set(hashes.slice(interval.start, interval.end)).size, distinct);
  }
  return { file, qa, frames, shots: scan(ff, media, frames, qa.cuts), playback: 'pending' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.ok(process.argv.length === 4 || (process.argv.length === 5 && process.argv[4] === '--motion'),
    'Usage: node audit_motion_016.mjs <studio> <new-output-directory> [--motion]');
  const [, , studio, output] = process.argv.map(arg => resolve(arg));
  mkdirSync(output);
  const references = {};
  for (const locale of ['pt-BR', 'en-US']) {
    const result = audit(studio, output, locale);
    references[locale] = result;
    writeFileSync(join(output, `${locale}.json`), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    console.log(`${locale}: ${result.qa.frames} frames; ${result.shots.length} shots; ${result.shots.filter(shot => shot.flaggedFrames.length).length} flagged shots`);
  }
  if (process.argv[4] === '--motion') {
    const files = ['episode-pt-BR.mp4', 'episode-en-US.mp4', 'motion-proof.mp4', 'proof-caption-hold/motion-proof.mp4'];
    for (const file of files) {
      const result = auditMotion(studio, file, references[file.includes('en-US') ? 'en-US' : 'pt-BR']);
      writeFileSync(join(output, `016-${file.replace('/', '-')}.json`), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
      console.log(`${file}: ${result.frames} frames; ${result.shots.filter(shot => shot.flaggedFrames.length).length} flagged shots`);
    }
  }
}
