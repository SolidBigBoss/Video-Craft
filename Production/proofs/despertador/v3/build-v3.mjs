import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { bedroom } from './bedroom.mjs';
import { alignToFloor } from './contact.mjs';
const [studio, output] = process.argv.slice(2).map(value => resolve(value));
const root = join(studio, 'Video Craft');
const rig = join(studio, 'Video Craft Art', 'tools/rig-batch-012/narrator-candidate/poses');
const ff = join(root, 'tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe');
const probe = join(root, 'tools/ffmpeg-9.1-essentials_build/bin/ffprobe.exe');
const piper = join(root, 'tools/piper-venv/Scripts/piper.exe');
const model = join(root, 'tools/piper-vozes/pt_BR-faber-medium.onnx');
const sharp = createRequire(import.meta.url)(join(root, 'tools/hyperframes-runtime-013/node_modules/sharp'));
const fps = 30, width = 720, height = 1280, rate = 48000, duration = 14;
const hash = value => createHash('sha256').update(value).digest('hex');
const abs = file => join(output, file);

function run(exe, args) {
  const result = spawnSync(exe, args, { encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
const ffmpeg = args => run(ff, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...args]);
const inspect = file => JSON.parse(run(probe, ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', abs(file)])).streams;
await mkdir(output);

const cues = [
  { start: .25, end: 3.2, text: 'Como as pessoas acordavam antes do despertador?' },
  { start: 3.53, end: 7.43, text: 'Em algumas cidades britânicas, havia gente paga para acordar os outros.' },
  { start: 7.47, end: 9.77, text: 'Com uma vara, batiam na janela.' },
];
const voiceInputs = [];
const voiceFilters = [];
for (const [i, cue] of cues.entries()) {
  const txt = abs('fala-' + i + '.txt');
  const wav = abs('fala-' + i + '.wav');
  await writeFile(txt, cue.text + '\n');
  run(piper, ['-m', model, '-i', txt, '-f', wav, '--length-scale', '.91']);
  const [stream] = inspect('fala-' + i + '.wav');
  assert.ok(+stream.duration <= cue.end - cue.start, 'Fala longa: ' + cue.text + ' ' + stream.duration);
  voiceInputs.push('-i', wav);
  voiceFilters.push(`[${i}:a]aresample=${rate},adelay=${Math.round(cue.start * 1000)},apad=whole_dur=${duration}[v${i}]`);
}
ffmpeg([...voiceInputs, '-filter_complex', voiceFilters.join(';') +
  ';[v0][v1][v2]amix=inputs=3:normalize=0,volume=0.82', '-t', String(duration), abs('voz-off.wav')]);

function writeWave(name, sample) {
  const count = duration * rate;
  const wav = Buffer.alloc(44 + count * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    wav.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, sample(i / rate, i)))), 44 + 2 * i);
  }
  return writeFile(abs(name), wav);
}
const taps = [3.26, 3.39, 9.83, 9.98, 10.15];
await writeWave('batidas.wav', time => taps.reduce((sum, onset) => {
  const t = time - onset;
  return t < 0 || t > .16 ? sum : sum + .27 * Math.exp(-t * 42) *
    (.7 * Math.sin(2 * Math.PI * 560 * t) + .3 * Math.sin(2 * Math.PI * 1290 * t));
}, 0));
// Synthetic group reaction for timing. Offset five formant-shaped voices.
const audience = Array.from({ length: 6 }, (_, voice) => Array.from({ length: 4 }, (_, beat) => ({
  start: 10.48 + voice * .038 + beat * (.245 + voice * .009),
  pitch: 131 + voice * 27 + beat * 7, strength: .038 * (1 - beat * .14),
}))).flat();
await writeWave('plateia-sintetica.wav', (time, index) => audience.reduce((sum, event) => {
  const t = time - event.start;
  if (t < 0 || t > .24) return sum;
  const phase = 2 * Math.PI * event.pitch * (t - .65 * t ** 2);
  const mouth = Math.sin(phase) * .23 + Math.sin(phase * 3) * .37 + Math.sin(phase * 5) * .24 + Math.sin(phase * 8) * .16;
  const air = Math.sin(index * 12.9898) * .12;
  return sum + event.strength * Math.min(1, t * 90) * (1 - t / .24) ** 1.4 * (mouth + air);
}, 0));

const shotPlan = [
  { ends: 98, pose: 'P01', face: 'curioso' }, { ends: 156, pose: 'P06', face: 'surpreso' },
  { ends: 287, pose: 'P05', face: 'procura' }, { ends: 319, pose: 'P04', face: 'janela' },
  { ends: duration * fps, pose: 'P01', face: 'reacao' },
];
const poseArt = new Map();
const characterSource = join(studio, 'Video Craft Art', 'Production/characters');
const { poses } = await import(pathToFileURL(join(characterSource, 'art_batch_012/narrator.mjs')));
const { sprites } = await import(pathToFileURL(join(characterSource, 'production_rig/art.mjs')));
const eyes = new Map(sprites.filter(sprite => sprite.id.startsWith('eyes')).map(sprite => [sprite.id, sprite.art]));
const selectedPoses = new Map(poses.map(pose => [pose.id, pose]));
const actorLeft = 195;
for (const id of new Set(shotPlan.map(shot => shot.pose))) {
  const bytes = await readFile(join(rig, '..', 'sprite-svg', id + '.svg'));
  // Match the small backing shape under the highlighted fringe. Tone it down
  // for this proof while retaining the linework and original art files.
  let vector = bytes.toString().replace(/(<path d="M98 111 [^"]+" fill=")#151211"/, '$1#b77224"');
  assert.notEqual(vector, bytes.toString(), 'Costura do cabelo: ' + id);
  const originalEyes = selectedPoses.get(id).faceEyes ?? (id === 'P06' ? 'eyes-surprise' : 'eyes');
  if (originalEyes !== 'eyes') {
    const sourceEyes = eyes.get(originalEyes) ?? originalEyes;
    assert.equal(vector.split(sourceEyes).length, 2, 'Olhos de origem: ' + id);
    vector = vector.replace(sourceEyes, eyes.get('eyes'));
  }  const visual = await sharp(Buffer.from(vector)).extract({ left: 0, top: 310, width: 1080, height: 1290 })
    .resize(490, 585, { fit: 'fill' }).ensureAlpha().png().toBuffer();
  const { data, info } = await sharp(visual).raw().toBuffer({ resolveWithObject: true });
  const placement = alignToFloor(data, info, 981, actorLeft);
  assert.equal(placement.contacts.length, 2, 'Apoio dos pés em ' + id);
  poseArt.set(id, { visual, ...placement, sha256: hash(bytes) });
}
const portrait = await sharp(join(rig, 'P15.png')).trim({ background: '#00000000' })
  .resize(123, 146, { fit: 'inside' }).png().toBuffer();
const portraitSize = await sharp(portrait).metadata();
const text = (y, value, size = 32) => `<text x="360" y="${y}" fill="#fff5e4" text-anchor="middle" font-family="Arial" font-size="${size}" font-weight="bold">${value}</text>`;
const captions = [
  ['Como as pessoas acordavam', 'antes do despertador?'],
  ['Em algumas cidades britânicas,', 'havia gente paga para acordar os outros.'],
  ['Com uma vara,', 'batiam na janela.'],
];
function stage(frame, contacts, overlay = false) {
  const time = frame / fps;
  const reveal = frame >= 287;
  const knock = taps.some(onset => time >= onset && time < onset + .08);
  const subtitle = cues.findIndex(cue => time >= cue.start && time < cue.end);
  const content = overlay
    ? (subtitle >= 0 ? '<rect x="45" y="1056" width="630" height="112" rx="22" fill="#281f28" fill-opacity=".92"/>' +
        text(1100, captions[subtitle][0], 29) + text(1139, captions[subtitle][1], 29) : '')
    : bedroom({ time, reveal, knock, contacts });
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`);
}

const framesDir = abs('frames');
await mkdir(framesDir);
for (let frame = 0; frame < fps * duration; frame++) {
  const shot = shotPlan.find(candidate => frame < candidate.ends);
  const sprite = poseArt.get(shot.pose);
  await sharp(stage(frame, sprite.contacts)).composite([
    { input: portrait, left: 83 + Math.floor((130 - portraitSize.width) / 2),
      top: 242 + Math.floor((154 - portraitSize.height) / 2) },
    { input: sprite.visual, left: actorLeft, top: sprite.top },
    { input: stage(frame, sprite.contacts, true), left: 0, top: 0 },
  ]).png().toFile(join(framesDir, String(frame).padStart(4, '0') + '.png'));
}
ffmpeg(['-framerate', String(fps), '-i', join(framesDir, '%04d.png'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', abs('imagem.mp4')]);
const versions = ['sem-plateia.mp4', 'com-plateia.mp4'];
for (const [i, version] of versions.entries()) {
  ffmpeg(['-i', abs('imagem.mp4'), '-i', abs('voz-off.wav'), '-i', abs('batidas.wav'),
    ...(i ? ['-i', abs('plateia-sintetica.wav')] : []),
    '-filter_complex', `amix=inputs=${i ? 3 : 2}:normalize=0,alimiter=limit=0.90:latency=1[a]`,
    '-map', '0:v:0', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', String(duration), '-movflags', '+faststart', abs(version)]);
  ffmpeg(['-xerror', '-i', abs(version), '-f', 'null', '-']);
  const [video, audio] = inspect(version);
  assert.deepEqual([video.width, video.height, +video.nb_read_frames, +video.duration], [width, height, fps * duration, duration]);
  assert.ok(Math.abs(+audio.duration - duration) < .05);
}
const streamHashes = versions.map(version => ffmpeg(['-i', abs(version), '-map', '0:v:0', '-c', 'copy', '-f', 'hash', '-']));
assert.equal(streamHashes[0], streamHashes[1]);
const files = Object.fromEntries(await Promise.all([...versions, 'voz-off.wav', 'batidas.wav', 'plateia-sintetica.wav']
  .map(async name => [name, hash(await readFile(abs(name)))])));
await writeFile(abs('manifest.json'), JSON.stringify({ status: 'prototype-review-pending', duration, fps,
  frameSize: [width, height], artRevision: 3, floorY: 981, voice: 'Piper Faber pt-BR', audience: 'synthetic timing reference', cues, taps, shotPlan,
  poses: Object.fromEntries([...poseArt].map(([id, data]) => [id, data.sha256])),
  source: 'https://academic.oup.com/jvc/article/25/3/331/5829726',
  videoStreamHash: streamHashes[0].trim(), files }, null, 2));
console.log('420 quadros por corte, dois MP4 decodificados, vídeo idêntico em A/B.');
