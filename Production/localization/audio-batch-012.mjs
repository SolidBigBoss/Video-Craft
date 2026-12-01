import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync,
  rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { align, rhubarbProvider, rhubarbRecognizer } from './portable_alignment/index.mjs';
import { compareMouthCues } from './portable_alignment/compare-mouth-cues.mjs';
import { frameMouthCues } from './portable_alignment/frame-mouth-cues.mjs';
import { safeRead } from './retro-audio.mjs';
import { digest } from './retro-voice.mjs';

const repo = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const tools = join(repo, 'tools');
export const outputRoot = join(repo, 'outputs');
const output = join(outputRoot, 'audio-batch-012');
const manifestHash = 'e2f040c125428f8de0a1b4c238f03fe67951149148f158a1dbd62dcdb0db7f45';
const inputs = {
  'pt-BR': ['be2c4a285b543ec8c4118cec1e06c780f04b7e3d12dcd7102975bf1cf906fd86',
    ['Pronto?', 'Vamos descobrir!'], [45137, 52340]],
  'en-US': ['805beba2e45b6e6369049b051e6550718e3255bc4bc72428cd9f5794aa7886ce',
    ['Ready?', "Let's find out!"], [29542, 36723]],
};
export const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

export function atomicCandidate(destination, create) {
  const parent = dirname(destination);
  assert.equal(parent, outputRoot);
  assert.equal(realpathSync(repo), repo, 'Redirected worktree');
  if (!existsSync(parent)) mkdirSync(parent);
  assert.equal(realpathSync(parent), parent, 'Redirected candidate directory');
  assert(!existsSync(destination), 'Candidate already exists');
  const staging = mkdtempSync(join(parent, '.candidate-'));
  try {
    create(staging);
    renameSync(staging, destination);
  } finally {
    if (existsSync(staging)) rmSync(staging, { recursive: true });
  }
}

function asset(root, name, hash) {
  assert(/^[\w.-]+$/.test(name) && name === basename(name) && !['.', '..'].includes(name),
    'Invalid asset name');
  const bytes = safeRead(join(root, name));
  if (hash !== undefined) assert.equal(digest(bytes), hash, 'Asset hash mismatch: ' + name);
  return bytes;
}

const envelopeProvider = captions => () => ({
  method: 'pcm16-nonzero-take-envelope', limitations: ['Single cue for the complete take.'],
  words: [], phonemes: [], visemes: [], captions,
});

export function pcmEnvelope(audio) {
  const { timebase } = align({ audio, transcript: 'PCM', locale: 'en-US' }, envelopeProvider(null));
  let chunk = 12;
  while (audio.toString('ascii', chunk, chunk + 4) !== 'data') {
    const size = audio.readUInt32LE(chunk + 4);
    chunk += 8 + size + size % 2;
  }
  const stride = audio.readUInt32LE(chunk + 4) / timebase.durationSamples;
  const nonzero = i => audio.readUIntLE(chunk + 8 + i * stride, stride) !== 0;
  let first = 0;
  let end = timebase.durationSamples;
  while (first < end && !nonzero(first)) first++;
  while (end > first && !nonzero(end - 1)) end--;
  assert(first < end, 'Silent PCM');
  return { timebase, first, end, nonzero };
}

function srtTime(sample) {
  const ms = Math.round(sample / 48);
  const parts = [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60];
  return parts.map(n => String(n).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

export function packageFiles() {
  const demo = join(tools, 'audio-batch-008', 'limited-demo');
  const takes = join(tools, 'audio-batch-006', 'demo-voice-review');
  const sources = join(tools, 'audio-batch-010', 'takes-008');
  const original = JSON.parse(asset(demo, 'manifest.json', manifestHash));
  const { fps, frames, sample_rate, samples, narration, timeline } = original;
  const timelineBytes = asset(demo, timeline.path, timeline.sha256);
  const speech = JSON.parse(timelineBytes).speech;
  const variants = { rms: {}, rhubarb: {} };
  const evidence = {};
  for (const [locale, [rawHash, phrases, [pauseStart, pauseEnd]]] of Object.entries(inputs)) {
    const take = narration[locale];
    const audio = asset(takes, take.file, take.sha256);
    const { timebase, first, end, nonzero } = pcmEnvelope(audio);
    const offset = take.take_start_sample;
    assert.deepEqual([timebase.sampleRate, offset + timebase.durationSamples, offset + first, offset + end],
      [sample_rate, take.take_end_sample_exclusive, take.first_nonzero_sample, take.last_nonzero_sample_exclusive]);
    assert.equal(phrases.join(' '), take.text);
    assert(first < pauseStart && pauseStart < pauseEnd && pauseEnd < end
      && nonzero(pauseStart - 1) && nonzero(pauseEnd), 'Invalid phrase boundaries');
    for (let i = pauseStart; i < pauseEnd; i++) assert(!nonzero(i), 'Expected PCM silence between phrases');

    const rmsRef = original.locales[locale].mouth;
    const rmsBytes = asset(demo, rmsRef.path, rmsRef.sha256);
    const rms = JSON.parse(rmsBytes);
    const raw = asset(sources, locale + '.raw.json', rawHash);
    const input = { audio, transcript: take.text, locale };
    const alignment = align(input, rhubarbProvider(JSON.parse(raw), rhubarbRecognizer(locale)));
    const compare = compareMouthCues(alignment, rms, offset);
    const archived = {};
    const comparisons = {
      alignment,
      comparison: { locale, review: 'pending', audioSha256: take.sha256, rawSha256: rawHash,
        rmsSha256: rmsRef.sha256, method: alignment.method, timebase, ...compare },
      captions: { ...align(input, envelopeProvider([
        { start: first, end, label: take.text, confidence: null },
      ])), offset },
    };
    for (const [name, expected] of Object.entries(comparisons)) {
      const bytes = asset(sources, locale + '.' + name + '.json');
      assert.deepEqual(JSON.parse(bytes), expected, 'Changed 010 ' + name + ' for ' + locale);
      archived[name + 'Sha256'] = digest(bytes);
    }
    const mixRef = original.locales[locale].mix;
    const mix = asset(demo, mixRef.path, mixRef.sha256);
    const mixTimebase = pcmEnvelope(mix).timebase;
    assert.deepEqual([mixTimebase.sampleRate, mixTimebase.durationSamples], [sample_rate, samples]);
    const cues = frameMouthCues(compare.cues, { fps, frames, sampleRate: sample_rate, offset,
      durationSamples: timebase.durationSamples, startFrame: speech.start_frame, endFrame: speech.end_frame_exclusive });
    const captions = [[first, pauseStart], [pauseEnd, end]].map(([start, end], i) =>
      ({ start: start + offset, end: end + offset, label: phrases[i], confidence: null }));
    const srt = Buffer.from(captions.map(({ start, end, label }, i) =>
      [i + 1, srtTime(start) + ' --> ' + srtTime(end), label, ''].join('\n')).join('\n'));
    const common = { mix, srt, captions: json({ locale, timebase: { unit: 'sample',
      sampleRate: sample_rate, durationSamples: samples }, method: 'pcm16-measured-phrase-intervals', captions }) };
    variants.rms[locale] = { ...common, mouth: rmsBytes };
    variants.rhubarb[locale] = { ...common, mouth: json({ fps, frames, locale, method: alignment.method, cues }) };
    evidence[locale] = { rawSha256: rawHash, ...archived, ...compare.comparison,
      rhubarbFrameChanges: cues.length - 1 };
  }
  const files = {};
  for (const [variant, locales] of Object.entries(variants)) {
    const manifest = { schema_version: 1, status: 'candidate', review: 'pending', fps, frames,
      sample_rate, samples, timeline, narration, locales: {}, assets: {}, source_manifest_sha256: manifestHash,
      alignment_evidence: evidence };
    function add(path, bytes) {
      files[variant + '/' + path] = bytes;
      const sha256 = digest(bytes);
      manifest.assets[path] = { ...(path.endsWith('.wav') ? original.assets[path] : {}), sha256 };
      return { path, sha256 };
    }
    add(timeline.path, timelineBytes);
    for (const [locale, data] of Object.entries(locales)) {
      manifest.locales[locale] = {
        mix: add('mix-' + locale + '.wav', data.mix),
        mouth: add('mouth-' + locale + '.json', data.mouth),
        captions: add('captions-' + locale + '.json', data.captions),
        srt: add('captions-' + locale + '.srt', data.srt),
      };
    }
    files[variant + '/manifest.json'] = json(manifest);
  }
  return files;
}

export function verifyPackage(directory = output) {
  assert.equal(realpathSync(directory), directory, 'Redirected package directory');
  const expected = packageFiles();
  const variants = ['rhubarb', 'rms'];
  assert.deepEqual(readdirSync(directory).sort(), variants);
  for (const variant of variants) {
    const names = Object.keys(expected).filter(path => path.startsWith(variant + '/'));
    const root = join(directory, variant);
    assert.equal(realpathSync(root), root, 'Redirected variant directory');
    assert.deepEqual(readdirSync(root).sort(), names.map(path => basename(path)).sort());
    for (const name of names) assert.deepEqual(safeRead(join(directory, name)), expected[name], name);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, ...extra] = process.argv.slice(2);
  assert(['build', 'verify'].includes(mode) && !extra.length, 'Usage: audio-batch-012.mjs build|verify');
  if (mode === 'build') {
    const files = packageFiles();
    atomicCandidate(output, staging => {
      for (const variant of ['rms', 'rhubarb']) mkdirSync(join(staging, variant));
      for (const [path, bytes] of Object.entries(files)) writeFileSync(join(staging, path), bytes, { flag: 'wx' });
    });
  } else verifyPackage();
  console.log('AUDIO-BATCH-012 ' + mode + ': ' + output);
}
