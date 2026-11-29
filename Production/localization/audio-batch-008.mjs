import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync,
  rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { measure, safeRead, wav } from './retro-audio.mjs';
import { ambience, duration, foley, fps, frame, rate, score } from './retro-score.mjs';
import { digest } from './retro-voice.mjs';

const tools = fileURLToPath(new URL('../../tools', import.meta.url));
const archive = join(tools, 'audio-batch-006', 'demo-voice-review');
const output = join(tools, 'audio-batch-008', 'limited-demo');
const frames = duration / frame;
const sources = {
  'pt-BR': ['take-pt-BR-faber-standard.wav', 'ae99457393da2a7e4321182e24c50ad226c351d8fadde9d3d20cca9b665607a0', 'Pronto? Vamos descobrir!'],
  'en-US': ['take-en-US-john-standard.wav', 'd48f749e088b0a583337d996cdf0a771531dca6129d3e314d5ee9c13f213adac', "Ready? Let's find out!"],
};
const timeline = {
  fps, frames,
  poses: [[0, 'P01'], [60, 'P02'], [120, 'P03'], [225, 'P06']].map(([frame, id]) => ({ frame, id })),
  speech: { start_frame: 75, end_frame_exclusive: 150 },
  events: [[60, 'gesture'], [120, 'explain'], [225, 'surprise']].map(([frame, id]) => ({ id, frame })),
};
const speechStart = timeline.speech.start_frame * frame;
const speechEnd = timeline.speech.end_frame_exclusive * frame;

function readVoice(locale) {
  const [file, sha256, text] = sources[locale];
  const bytes = safeRead(join(archive, file));
  assert.equal(digest(bytes), sha256, 'Source take hash mismatch');
  // These pinned takes have a canonical 44-byte PCM16 stereo header and identical channels.
  const length = bytes.readUInt32LE(40) / 4;
  assert(length > 0 && speechStart + length <= speechEnd && bytes.length === 44 + length * 4);
  const track = new Float64Array(duration);
  let first = length;
  let end = 0;
  for (let i = 0; i < length; i++) {
    const sample = bytes.readInt16LE(44 + i * 4);
    assert.equal(sample, bytes.readInt16LE(46 + i * 4));
    track[speechStart + i] = sample / 32767;
    if (sample !== 0) {
      first = Math.min(first, i);
      end = i + 1;
    }
  }
  assert(first < end, 'Empty voice take');
  return { track, narration: { file, sha256, text,
    take_start_sample: speechStart, take_end_sample_exclusive: speechStart + length,
    first_nonzero_sample: speechStart + first, last_nonzero_sample_exclusive: speechStart + end } };
}

export function mouthCues(track) {
  assert.equal(track.length, duration);
  const levels = Array.from({ length: frames }, (_, index) => {
    let power = 0;
    for (let i = index * frame; i < (index + 1) * frame; i++) power += track[i] ** 2;
    return Math.sqrt(power / frame);
  });
  const peak = Math.max(...levels.slice(timeline.speech.start_frame, timeline.speech.end_frame_exclusive));
  const cues = [{ frame: 0, id: 'closed' }];
  const hold = 3;
  let shape = 'closed';
  let pending = 'closed';
  let pendingFrames = 0;
  for (let index = timeline.speech.start_frame; index < timeline.speech.end_frame_exclusive; index++) {
    const rms = levels[index];
    const opens = rms >= Math.max(.008, peak * (shape === 'closed' ? .10 : .065));
    const wide = rms >= peak * (shape === 'open' ? .37 : .48);
    const target = opens ? (wide ? 'open' : 'small-open') : 'closed';
    pendingFrames = pending === target ? pendingFrames + 1 : 1;
    pending = target;
    const last = cues.at(-1);
    const onset = index - hold + 1;
    if (target !== shape && pendingFrames >= hold && onset - last.frame >= hold) {
      cues.push({ frame: onset, id: target });
      shape = target;
      pendingFrames = 0;
    }
  }
  if (shape !== 'closed') cues.push({ frame: timeline.speech.end_frame_exclusive, id: 'closed' });
  return cues;
}

function content() {
  const music = score('swing').map(sample => sample * .40);
  const room = ambience();
  const sfx = new Float64Array(duration);
  const effects = [['boing', 8, .22], ['idea', 7, .18], ['surprise', 15, .36]];
  for (const [index, event] of timeline.events.entries()) {
    const [asset, duration_frames, gain] = effects[index];
    const onset_frame = event.frame;
    const clip = foley({ asset, onset_frame, peak_frame: onset_frame + 2, duration_frames });
    sfx.set(clip.map(sample => sample * gain), onset_frame * frame);
  }
  const tracks = { 'music.wav': music, 'sfx.wav': sfx, 'ambience.wav': room };
  const json = { 'timeline.json': timeline };
  const narration = {};
  for (const locale of Object.keys(sources)) {
    const voice = readVoice(locale);
    narration[locale] = voice.narration;
    const fade = 3 * frame;
    const ducked = music.map((sample, i) => {
      const duck = Math.max(0, Math.min(1, (i - speechStart + fade) / fade,
        (voice.narration.take_end_sample_exclusive + fade - i) / fade));
      return sample * (1 - .85 * duck);
    });
    tracks[`voice-${locale}.wav`] = voice.track;
    tracks[`music-${locale}-ducked.wav`] = ducked;
    tracks[`mix-${locale}.wav`] = voice.track.map((sample, i) =>
      sample + ducked[i] + sfx[i] + room[i] * .45);
    json[`mouth-${locale}.json`] = { fps, frames, locale, method: 'rms-approximate', cues: mouthCues(voice.track) };
  }
  return { tracks, json, narration };
}

function inspect(root, ffmpeg, { tracks, json, narration }) {
  const assets = {};
  for (const [name, track] of Object.entries(tracks)) {
    const path = join(root, name);
    const bytes = safeRead(path);
    assert.equal(bytes.length, 44 + duration * 4, 'WAV byte length');
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.deepEqual([4, 16, 24, 28, 40].map(at => bytes.readUInt32LE(at)),
      [bytes.length - 8, 16, rate, rate * 4, duration * 4]);
    assert.deepEqual([20, 22, 32, 34].map(at => bytes.readUInt16LE(at)), [1, 2, 4, 16]);
    assert.equal(bytes.toString('ascii', 36, 40), 'data');
    for (let i = 0; i < duration; i++) {
      const expected = Math.round(track[i] * 32767);
      if (bytes.readInt16LE(44 + i * 4) !== expected || bytes.readInt16LE(46 + i * 4) !== expected)
        throw new Error(`PCM mismatch: ${name} at sample ${i}`);
    }
    const metrics = measure(ffmpeg, path);
    assert.equal(metrics.seconds, duration / rate);
    assets[name] = { sha256: digest(bytes), ...metrics };
  }
  for (const [name, expected] of Object.entries(json)) {
    const bytes = safeRead(join(root, name));
    assert.deepEqual(JSON.parse(bytes), expected, `Changed JSON: ${name}`);
    assets[name] = { sha256: digest(bytes) };
  }
  const ref = path => ({ path, sha256: assets[path].sha256 });
  const locales = {};
  for (const locale of Object.keys(sources)) {
    const mix = `mix-${locale}.wav`;
    assert(assets[mix].lufs >= -24 && assets[mix].lufs <= -14, `Mix loudness: ${locale}`);
    const separation = assets[`voice-${locale}.wav`].lufs - assets[`music-${locale}-ducked.wav`].lufs;
    assert(separation >= 6, `Voice/music loudness separation: ${locale} (${separation.toFixed(2)} LU)`);
    locales[locale] = { mix: ref(mix), mouth: ref(`mouth-${locale}.json`) };
  }
  return { schema_version: 1, status: 'candidate', review: 'pending', fps, frames,
    sample_rate: rate, samples: duration, locales, timeline: ref('timeline.json'), narration, assets };
}

export function verify(root, ffmpeg) {
  assert.equal(realpathSync(root), root, 'Redirected package directory');
  const data = content();
  const names = [...Object.keys(data.tracks), ...Object.keys(data.json), 'manifest.json'].sort();
  assert.deepEqual(readdirSync(root).sort(), names);
  const manifest = JSON.parse(safeRead(join(root, 'manifest.json')));
  // Inspect a fixed inventory before comparing the manifest. No manifest path is opened.
  assert.deepEqual(manifest, inspect(root, ffmpeg, data), 'Manifest mismatch');
  return manifest;
}

function build(ffmpeg) {
  const parent = dirname(output);
  assert.equal(realpathSync(tools), tools, 'Redirected tools directory');
  if (!existsSync(parent)) mkdirSync(parent);
  assert.equal(realpathSync(parent), parent, 'Redirected output directory');
  assert(!existsSync(output), 'Candidate already exists');
  const staging = mkdtempSync(join(parent, '.limited-demo-'));
  try {
    const data = content();
    const save = (name, value) =>
      writeFileSync(join(staging, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    for (const [name, track] of Object.entries(data.tracks)) wav(join(staging, name), track);
    for (const [name, value] of Object.entries(data.json)) save(name, value);
    save('manifest.json', inspect(staging, ffmpeg, data));
    renameSync(staging, output);
  } finally {
    if (existsSync(staging)) {
      for (const file of readdirSync(staging)) unlinkSync(join(staging, file));
      rmdirSync(staging);
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ffmpeg] = process.argv.slice(2);
  assert(ffmpeg && ['build', 'verify'].includes(command), 'Usage: audio-batch-008.mjs build|verify FFMPEG');
  if (command === 'build') build(ffmpeg);
  else verify(output, ffmpeg);
  console.log(`AUDIO-BATCH-008 ${command}: ${output}`);
}
