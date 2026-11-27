import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ambience, foley, fps, frame, note, rate } from './retro-score.mjs';
import { ff, measure, safeRead, wav } from './retro-audio.mjs';
import { digest } from './retro-voice.mjs';

const tools = fileURLToPath(new URL('../../tools/', import.meta.url));
const archive = join(tools, 'audio-batch-006', 'demo-voice-review');
const output = join(tools, 'audio-batch-007', 'microtest');
const count = 360 * frame;
const speechStart = 105 * frame;
const speechEnd = 180 * frame;
const sources = {
  'pt-BR': ['take-pt-BR-faber-standard.wav', 'ae99457393da2a7e4321182e24c50ad226c351d8fadde9d3d20cca9b665607a0', 119770, 'Pronto? Vamos descobrir!'],
  'en-US': ['take-en-US-john-standard.wav', 'd48f749e088b0a583337d996cdf0a771531dca6129d3e314d5ee9c13f213adac', 95249, "Ready? Let's find out!"],
};
const phases = [['idle', 0, 90], ['gesture', 90, 180], ['walk', 180, 270], ['surprise', 270, 360]];
const markers = [['breath-blink', 45], ['gesture-accent', 105], ['speech-window-start', 105],
  ['step-left', 195], ['step-right', 225], ['step-left-2', 255], ['stinger', 270], ['return', 330]];
const effects = [
  ['gesture-accent', 'boing', 2, 6, .20],
  ['step-left', 'step', 2, 8, .52], ['step-right', 'step', 2, 8, .44],
  ['step-left-2', 'step', 2, 8, .50],
];

function music() {
  const track = new Float64Array(count);
  // Original chamber-style miniature: piano accompaniment and clarinet melody.
  const bars = [
    [0, 48, 72, 76, 79], [45, 52, 77, 76, 72], [90, 45, 69, 72, 76],
    [135, 43], [180, 50, 74, 77, 81], [225, 43, 79, 74, 71],
    [285, 44, 75, 72, 68], [330, 48, 72, 76, 84],
  ];
  for (const [at, bass, ...melody] of bars) {
    note(track, at / fps, .46, bass, 'piano', .07);
    note(track, (at + 15) / fps, .40, bass + 7, 'piano', .05);
    melody.forEach((pitch, index) =>
      note(track, (at + index * 9) / fps, .20, pitch, 'clarinet', .075));
  }
  return track;
}

function soundEffects() {
  const track = new Float64Array(count);
  for (const [id, asset, peak, length, gain] of effects) {
    const [, at] = markers.find(([marker]) => marker === id);
    const clip = foley({ asset, onset_frame: at, peak_frame: at + peak, duration_frames: length });
    track.set(clip.map(value => value * gain), at * frame);
  }
  for (const pitch of [55, 66, 72]) note(track, 270 / fps, .30, pitch, 'piano', .075);
  return track;
}

function pcm(path, length) {
  const bytes = safeRead(path);
  assert.equal(bytes.length, 44 + length * 4, 'Wrong WAV length');
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
  assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.deepEqual([16, 24, 28, 40].map(at => bytes.readUInt32LE(at)), [16, rate, rate * 4, length * 4]);
  assert.deepEqual([20, 22, 32, 34].map(at => bytes.readUInt16LE(at)), [1, 2, 4, 16]);
  assert.equal(bytes.toString('ascii', 36, 40), 'data');
  for (let at = 44; at < bytes.length; at += 4)
    assert.equal(bytes.readInt16LE(at), bytes.readInt16LE(at + 2), 'Stereo channels differ');
  return bytes;
}

function voice(locale) {
  const [file, sha256, length, text] = sources[locale];
  assert(speechStart + length <= speechEnd);
  const bytes = pcm(join(archive, file), length);
  assert.equal(digest(bytes), sha256, 'Take hash mismatch');
  const track = new Float64Array(count);
  for (let i = 0; i < length; i++) track[speechStart + i] = bytes.readInt16LE(44 + i * 4) / 32767;
  return { track, metadata: { file, sha256, text, start_sample: speechStart,
    end_sample_exclusive: speechStart + length, window_end_sample_exclusive: speechEnd } };
}

export function mouthPoses(track) {
  const levels = Array.from({ length: 360 }, (_, index) => {
    let sum = 0;
    for (let i = index * frame; i < (index + 1) * frame; i++) sum += track[i] ** 2;
    return Math.sqrt(sum / frame);
  });
  const max = Math.max(...levels);
  return levels.map((rms, index) => {
    const openness = rms >= .008 ? rms / max : 0;
    return { frame: index, sample: index * frame, openness: Number(openness.toFixed(4)),
      shape: openness < .09 ? 'closed' : openness < .45 ? 'slightly-open' : 'open' };
  });
}

function packageContent() {
  const tracks = { 'music.wav': music(), 'sfx.wav': soundEffects(), 'ambience.wav': ambience(count) };
  const json = {
    'timeline.json': {
      fps, sample_rate: rate, samples_per_frame: frame, frames: 360, samples: count,
      phases: phases.map(([id, start_frame, end_frame_exclusive]) => ({ id, start_frame, end_frame_exclusive })),
      markers: markers.map(([id, at]) => ({ id, frame: at, sample: at * frame })),
      speech_window: { start_frame: 105, end_frame_exclusive: 180 },
    },
  };
  const narration = {};
  for (const locale of Object.keys(sources)) {
    const { track, metadata } = voice(locale);
    narration[locale] = metadata;
    tracks[`voice-${locale}.wav`] = track;
    const ducked = tracks['music.wav'].map((value, i) => {
      const fade = frame * 3;
      const duck = Math.max(0, Math.min(1, (i - speechStart + fade) / fade,
        (metadata.end_sample_exclusive + fade - i) / fade));
      return value * (1 - .72 * duck);
    });
    tracks[`music-${locale}-ducked.wav`] = ducked;
    tracks[`mix-${locale}.wav`] = track.map((value, i) =>
      1.12 * (value + ducked[i] + tracks['sfx.wav'][i] + tracks['ambience.wav'][i]));
    json[`mouth-${locale}.json`] = { method: 'approximate RMS mouth openness; no phoneme alignment',
      fps, sample_rate: rate, poses: mouthPoses(track) };
  }
  return { tracks, json, narration };
}

function inspect(root, ffmpeg, content) {
  const { tracks, json, narration } = content;
  const assets = {};
  for (const [name, expected] of Object.entries(tracks)) {
    const path = join(root, name);
    const bytes = pcm(path, count);
    for (let i = 0; i < count; i++) {
      if (bytes.readInt16LE(44 + i * 4) !== Math.round(expected[i] * 32767))
        throw new Error(`PCM mismatch: ${name} at sample ${i}`);
    }
    const metrics = measure(ffmpeg, path);
    assert.equal(metrics.seconds, 12);
    assets[name] = { sha256: digest(bytes), samples: count, ...metrics };
  }
  for (const [name, expected] of Object.entries(json)) {
    const bytes = safeRead(join(root, name));
    assert.deepEqual(JSON.parse(bytes), expected);
    assets[name] = { sha256: digest(bytes) };
  }
  for (const locale of Object.keys(sources)) {
    const mix = assets[`mix-${locale}.wav`];
    const voice = assets[`voice-${locale}.wav`];
    const music = assets[`music-${locale}-ducked.wav`];
    assert(mix.lufs >= -23 && mix.lufs <= -14, `${locale} mix loudness outside review range: ${mix.lufs} LUFS`);
    assert(voice.lufs - music.lufs >= 6, `${locale} voice/music separation: ${voice.lufs - music.lufs} LU`);
  }
  return { batch: 'AUDIO-BATCH-007', status: 'audio-microtest', independent_qa: 'pending',
    picture_sync: 'unvalidated', credits: 'Original Video Craft music and synthesized Foley; voice takes from 006.',
    narration, assets };
}

export function verify(root, ffmpeg) {
  const expected = inspect(root, ffmpeg, packageContent());
  assert.deepEqual(readdirSync(root).sort(), [...Object.keys(expected.assets), 'manifest.json'].sort());
  assert.deepEqual(JSON.parse(safeRead(join(root, 'manifest.json'))), expected);
  return expected;
}

function build(ffmpeg) {
  assert.equal(realpathSync(dirname(archive)), dirname(archive), 'Redirected source directory');
  assert.equal(realpathSync(dirname(dirname(output))), dirname(dirname(output)), 'Redirected tools directory');
  if (!existsSync(dirname(output))) mkdirSync(dirname(output));
  assert.equal(realpathSync(dirname(output)), dirname(output), 'Redirected output directory');
  assert(!existsSync(output), 'Microtest already exists');
  const staging = mkdtempSync(join(dirname(output), '.microtest-'));
  try {
    const content = packageContent();
    const save = (name, value) => writeFileSync(join(staging, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    for (const [name, track] of Object.entries(content.tracks)) wav(join(staging, name), track);
    for (const [name, value] of Object.entries(content.json)) save(name, value);
    save('manifest.json', inspect(staging, ffmpeg, content));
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
  assert(ffmpeg && ['build', 'verify'].includes(command), 'Usage: audio-batch-007.mjs build|verify FFMPEG');
  if (command === 'build') build(ffmpeg);
  else verify(output, ffmpeg);
  console.log(`AUDIO-BATCH-007 ${command}: ${output}`);
}
