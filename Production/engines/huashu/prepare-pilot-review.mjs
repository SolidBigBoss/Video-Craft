import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  throw new Error('Usage: node prepare-pilot-review.mjs SOURCE.mp4 NEW_DIRECTORY');
}

const bin = fileURLToPath(new URL('../../../tools/ffmpeg-9.1-essentials_build/bin/', import.meta.url));
const source = realpathSync(input);
const destination = resolve(output);

function run(program, args) {
  const result = spawnSync(join(bin, program + '.exe'), args, {
    encoding: 'utf8', windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} exited ${result.status}: ${result.stderr}`);
  return result.stdout;
}

function encode(...args) {
  run('ffmpeg', ['-nostdin', '-v', 'error', '-n', ...args]);
}

function probe(path) {
  return JSON.parse(run('ffprobe', [
    '-v', 'error', '-count_frames', '-show_format', '-show_streams', '-of', 'json', path,
  ]));
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const original = probe(source);
const [picture] = original.streams;
if (original.streams.length !== 1 || picture.codec_name !== 'h264' ||
    picture.width !== 1080 || picture.height !== 1920 ||
    picture.avg_frame_rate !== '30/1' || picture.nb_read_frames !== '180' ||
    Number(picture.duration) !== 6) {
  throw new Error('Expected one silent, six-second 1080×1920 H.264 stream at 30 fps');
}

mkdirSync(destination);
const foley = join(destination, 'field-foley.wav');
const review = join(destination, 'wheatbelt-review.mp4');
const sheet = join(destination, 'shot-board.png');

// Continuous wind, one rustle and one low footfall. Each noise source has a fixed seed.
const sound = [
  '[0:a]highpass=f=90,lowpass=f=620,afade=t=in:d=0.3,afade=t=out:st=5.35:d=0.65[wind]',
  '[1:a]highpass=f=720,lowpass=f=3800,afade=t=in:d=0.10,afade=t=out:st=0.22:d=0.20,adelay=1450[rustle]',
  '[2:a]lowpass=f=150,afade=t=out:st=0.015:d=0.14,adelay=2120[step]',
  '[wind][rustle][step]amix=inputs=3:duration=first:normalize=0,pan=stereo|c0=c0|c1=c0',
].join(';');
encode(
  '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.15:r=48000:d=6:seed=1932',
  '-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.15:r=48000:d=0.42:seed=98',
  '-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.36:r=48000:d=0.155:seed=36',
  '-filter_complex', sound, '-c:a', 'pcm_s16le', foley,
);
encode('-i', source, '-i', foley, '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', review);
const boardFrames = [18, 65, 120];
const select = boardFrames.map(frame => `eq(n,${frame})`).join('+');
encode('-i', review, '-vf', `select='${select}',scale=270:480,tile=3x1:padding=10:margin=10`,
  '-frames:v', '1', '-update', '1', sheet);
encode('-xerror', '-i', review, '-f', 'null', '-');

const result = probe(review);
const [video, audio] = result.streams;
if (result.streams.length !== 2 || video.nb_read_frames !== '180' ||
    audio.codec_name !== 'aac' || audio.channels !== 2 || audio.sample_rate !== '48000' ||
    Math.abs(Number(result.format.duration) - 6) > 0.001) {
  throw new Error('Unexpected review video duration, frame count or sound stream');
}

const writeJson = (name, data) =>
  writeFileSync(join(destination, name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
writeJson('ffprobe.json', result);
writeJson('evidence.json', {
  status: 'draft',
  picture_source_sha256: sha256(source),
  review: 'pending',
  audio: 'synthetic field effects only',
  board_frames: boardFrames,
  artifacts: [review, foley, sheet].map(path => ({ path: basename(path), sha256: sha256(path) })),
});
