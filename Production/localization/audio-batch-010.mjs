import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeRead } from './retro-audio.mjs';
import { digest } from './retro-voice.mjs';
import { align, rhubarbProvider, rhubarbRecognizer } from './portable_alignment/index.mjs';
import { compareMouthCues } from './portable_alignment/compare-mouth-cues.mjs';

const tools = fileURLToPath(new URL('../../tools', import.meta.url));
const demo = join(tools, 'audio-batch-008', 'limited-demo');
const takes = join(tools, 'audio-batch-006', 'demo-voice-review');
const manifestHash = 'e2f040c125428f8de0a1b4c238f03fe67951149148f158a1dbd62dcdb0db7f45';
const executableHash = '9e289c6b5939ef6b306a61e8105ec721fd8d52b3ce950d08891ea3cc7df5718d';
const packageRoot = join(tools, 'audio-batch-010', 'Rhubarb-Lip-Sync-1.14.0-Windows');
const locales = ['pt-BR', 'en-US'];

function verified(folder, file, hash) {
  assert.equal(file, basename(file), 'Expected a local filename');
  const bytes = safeRead(join(folder, file));
  assert.equal(digest(bytes), hash, 'Input SHA-256 mismatch');
  return bytes;
}

function loadTake(manifest, locale) {
  const take = manifest.narration[locale];
  const audio = verified(takes, take.file, take.sha256);
  const mouth = manifest.locales[locale].mouth;
  const rms = JSON.parse(verified(demo, mouth.path, mouth.sha256));
  assert.equal(rms.fps, manifest.fps, 'RMS frame rate mismatch');
  assert.equal(rms.frames, manifest.frames, 'RMS timeline length mismatch');
  return { locale, audio, transcript: take.text, take, rms };
}

function measure(input, manifest) {
  const { audio, take, transcript } = input;
  const measured = align(input, () => ({
    method: 'pcm16-nonzero-take-envelope', limitations: ['Single cue for the complete take.'],
    words: [], phonemes: [], visemes: [], captions: null,
  }));
  const { sampleRate, durationSamples } = measured.timebase;
  const offset = take.take_start_sample;
  assert.equal(sampleRate, manifest.sample_rate, 'Unexpected sample rate');
  assert.equal(offset + durationSamples, take.take_end_sample_exclusive, 'Take duration mismatch');
  // The pinned 008 source bytes use canonical PCM16 stereo headers.
  assert(audio.toString('ascii', 36, 40) === 'data' && audio.length === 44 + durationSamples * 4,
    'Expected canonical stereo takes');
  let start = durationSamples;
  let end = 0;
  for (let sample = 0; sample < durationSamples; sample++) {
    if (audio.readUInt32LE(44 + sample * 4) !== 0) {
      start = Math.min(start, sample);
      end = sample + 1;
    }
  }
  assert(start < end, 'Silent take');
  assert.equal(offset + start, take.first_nonzero_sample, 'Take onset mismatch');
  assert.equal(offset + end, take.last_nonzero_sample_exclusive, 'Take end mismatch');
  return {
    ...measured, offset,
    captions: [{ start, end, label: transcript, confidence: null }],
  };
}

function run(executable, args) {
  const result = spawnSync(executable, args, {
    cwd: packageRoot, timeout: 60_000, maxBuffer: 1024 * 1024, windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Rhubarb execution failed (${result.error?.code ?? result.status ?? result.signal}).`);
  }
  return Buffer.concat([result.stdout, result.stderr]).toString('utf8').trim();
}

function render(input, measured, executable, output) {
  const { locale, take, transcript, rms } = input;
  const recognizer = rhubarbRecognizer(locale);
  const raw = join(output, `${locale}.raw.json`);
  const args = ['-r', recognizer, '-f', 'json', '-o', raw];
  if (recognizer === 'pocketSphinx') {
    const dialogue = join(output, `${locale}.txt`);
    writeFileSync(dialogue, transcript, { encoding: 'utf8', flag: 'wx' });
    args.push('-d', dialogue);
  }
  run(executable, [...args, join(takes, take.file)]);
  verified(takes, take.file, take.sha256);
  const rawBytes = safeRead(raw);
  const alignment = align(input, rhubarbProvider(JSON.parse(rawBytes), recognizer));
  const { map, cues, comparison } = compareMouthCues(alignment, rms, measured.offset);
  const results = {
    locale, review: 'pending', audioSha256: alignment.audioSha256, rawSha256: digest(rawBytes),
    rmsSha256: digest(safeRead(join(demo, `mouth-${locale}.json`))),
    method: alignment.method, timebase: alignment.timebase, map, cues, comparison,
  };
  for (const [name, data] of Object.entries({ alignment, comparison: results, captions: measured })) {
    writeFileSync(join(output, `${locale}.${name}.json`), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  }
  return { locale, audioSha256: results.audioSha256, ...comparison };
}

try {
  const [mode, ...extra] = process.argv.slice(2);
  assert(['check', 'run'].includes(mode) && !extra.length, 'Usage: node audio-batch-010.mjs check|run');
  const manifest = JSON.parse(verified(demo, 'manifest.json', manifestHash));
  const inputs = locales.map(locale => loadTake(manifest, locale));
  const measured = inputs.map(input => measure(input, manifest));
  if (mode === 'check') {
    console.log(JSON.stringify(measured, null, 2));
  } else {
    try {
      verified(packageRoot, 'rhubarb.exe', executableHash);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('Rhubarb package missing. Prepare the audited ZIP in tools/audio-batch-010.');
      }
      throw error;
    }
    const executable = join(packageRoot, 'rhubarb.exe');
    assert.match(run(executable, ['--version']), /\b1\.14\.0\b/);
    assert(readdirSync(join(packageRoot, 'res', 'sphinx', 'acoustic-model')).length);
    const output = resolve(tools, 'audio-batch-010', 'takes-008');
    mkdirSync(output);
    for (const [index, input] of inputs.entries()) {
      console.log(JSON.stringify(render(input, measured[index], executable, output)));
    }
  }
} catch (error) {
  console.error(error.code ? `Audio batch failed (${error.code}).` : error.message);
  process.exitCode = 1;
}
