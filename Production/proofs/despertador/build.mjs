import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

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
for (const id of new Set(shotPlan.map(shot => shot.pose))) {
  const bytes = await readFile(join(rig, id + '.png'));
  const visual = await sharp(bytes).extract({ left: 0, top: 310, width: 1080, height: 1290 })
    .resize(558, 666, { fit: 'fill' }).png().toBuffer();
  poseArt.set(id, { visual, sha256: hash(bytes) });
}
const text = (y, value, size = 32) => `<text x="360" y="${y}" fill="#fff5e4" text-anchor="middle" font-family="Arial" font-size="${size}" font-weight="bold">${value}</text>`;
const captions = [
  ['Como as pessoas acordavam', 'antes do despertador?'],
  ['Em algumas cidades britânicas,', 'havia gente paga para acordar os outros.'],
  ['Com uma vara,', 'batiam na janela.'],
];
function stage(frame, shot, overlay = false) {
  const t = frame / fps;
  const reveal = frame >= 287;
  const knock = taps.some(onset => t >= onset && t < onset + .08);
  const subtitle = cues.findIndex(cue => t >= cue.start && t < cue.end);
  const stickX = 575 + (knock ? 25 : 0);
  const content = overlay
    ? (subtitle >= 0 ? '<rect x="45" y="1056" width="630" height="112" rx="22" fill="#281f28" fill-opacity=".92"/>' +
        text(1100, captions[subtitle][0], 29) + text(1139, captions[subtitle][1], 29) : '')
    : `<defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#efd3a6"/><stop offset="1" stop-color="#c48764"/></linearGradient><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#78a9b2"/><stop offset="1" stop-color="#ffc794"/></linearGradient></defs>
      <path fill="url(#wall)" d="M0 0H720V1280H0Z"/><path fill="#b77e60" d="M0 926H720V942H0Z"/><path fill="#8b574f" d="M0 942H720V1280H0Z"/>
      <path d="M0 1030H720M0 1160H720M180 941L110 1280M505 941L562 1280" stroke="#a66d5b" stroke-width="6"/>
      <rect x="393" y="185" width="257" height="475" rx="25" fill="#6b433d"/><rect x="408" y="201" width="227" height="435" rx="15" fill="url(#sky)"/>
      <circle cx="554" cy="381" r="54" fill="#ffe2a3"/><path d="M409 523L474 458L506 492L553 451L635 500V637H409Z" fill="#758786"/>
      ${reveal ? `<path d="M441 636L${stickX} 310" stroke="#402b29" stroke-width="15" stroke-linecap="round"/><path d="M444 636L${stickX + 2} 312" stroke="#bd9560" stroke-width="6" stroke-linecap="round"/>` : ''}
      <path d="M522 201V638M408 422H635" stroke="#85574c" stroke-width="11"/><path d="M392 643H652" stroke="#654644" stroke-width="20" stroke-linecap="round"/>
      ${knock ? '<path d="M600 290l28-24m-19 45 35-4m-50-34 12-28" stroke="#fff4bf" stroke-width="6" stroke-linecap="round"/>' : ''}
      <path d="M30 743V956M173 785V956" stroke="#65433d" stroke-width="13" stroke-linecap="round"/><rect x="19" y="751" width="170" height="131" rx="17" fill="#71968c" stroke="#65433d" stroke-width="8"/>
      <path d="M21 785Q68 773 126 796L189 797V871H22Z" fill="#496f6b"/><rect x="28" y="736" width="96" height="42" rx="21" fill="#fbebd1" stroke="#65433d" stroke-width="5"/>
      <ellipse cx="363" cy="982" rx="176" ry="25" fill="#492e31" opacity=".39"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`);
}

const framesDir = abs('frames');
await mkdir(framesDir);
for (let frame = 0; frame < fps * duration; frame++) {
  const shot = shotPlan.find(candidate => frame < candidate.ends);
  const sprite = poseArt.get(shot.pose).visual;
  await sharp(stage(frame, shot)).composite([
    { input: sprite, left: 55, top: 318 },
    { input: stage(frame, shot, true), left: 0, top: 0 },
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
  frameSize: [width, height], voice: 'Piper Faber pt-BR', audience: 'synthetic timing reference', cues, taps, shotPlan,
  poses: Object.fromEntries([...poseArt].map(([id, data]) => [id, data.sha256])),
  source: 'https://academic.oup.com/jvc/article/25/3/331/5829726',
  videoStreamHash: streamHashes[0].trim(), files }, null, 2));
console.log('420 quadros por corte, dois MP4 decodificados, vídeo idêntico em A/B.');
