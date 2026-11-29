import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { align, rhubarbProvider, rhubarbRecognizer } from '../localization/portable_alignment/index.mjs';

function wavFixture() {
  const frames = 16040;
  const audio = Buffer.alloc(44 + frames * 2);
  audio.write('RIFF');
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(16000, 24);
  audio.writeUInt32LE(32000, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write('data', 36);
  audio.writeUInt32LE(frames * 2, 40);
  return audio;
}

const transcript = 'Fixture: ação e atenção.';
const input = { audio: wavFixture(), transcript, locale: 'pt-BR' };
const document = {
  metadata: { duration: 1, soundFile: '../../untrusted.wav' },
  mouthCues: [{ start: 0, end: 0.2, value: 'X' }, { start: 0.2, end: 1, value: 'D' }],
};

test('fixture imports Rhubarb cues without inventing words, phones, confidence or captions', () => {
  for (const [locale, recognizer] of [['pt-BR', 'phonetic'], ['en-US', 'pocketSphinx']]) {
    assert.equal(rhubarbRecognizer(locale), recognizer);
    const result = align({ ...input, locale }, rhubarbProvider(document, recognizer));
    assert.deepEqual(result.timebase, { unit: 'sample', sampleRate: 16000, durationSamples: 16040 });
    assert.deepEqual(result.cues.visemes, [
      { start: 0, end: 3200, label: 'X', confidence: null },
      { start: 3200, end: 16000, label: 'D', confidence: null },
    ]);
    assert.deepEqual(result.alignment, { words: [], phonemes: [] });
    assert.equal(result.captions, null);
    assert.equal(result.method, `rhubarb/${recognizer}`);
    assert.match(result.audioSha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
    assert(!JSON.stringify(result).includes('untrusted.wav'));
  }
});

test('fixture rejects wrong recognizer, stale duration, gaps, overlaps, bad shapes and malformed WAV', () => {
  assert.throws(() => align(input, rhubarbProvider(document, 'pocketSphinx')), /Recognizer/);
  for (const [mutate, expected] of [
    [data => { data.metadata.duration = 0.9; }, /duration/],
    [data => { data.mouthCues[1].start = 0.19; }, /coverage/],
    [data => { data.mouthCues[1].start = 0.21; }, /coverage/],
    [data => { data.mouthCues[1].end = 0.99; }, /coverage/],
    [data => { data.mouthCues[1].end = 1.01; }, /coverage/],
    [data => { data.mouthCues[1].value = ['D']; }, /shape/],
    [data => { data.mouthCues[1].end = Infinity; }, /timestamp/],
  ]) {
    const data = structuredClone(document);
    mutate(data);
    assert.throws(() => align(input, rhubarbProvider(data, 'phonetic')), expected);
  }
  assert.throws(() => align({ ...input, audio: input.audio.subarray(0, -2) }, () => {}), /RIFF/);
});

test('neutral provider preserves distinct tiers and validates confidence and sample bounds', () => {
  const word = { start: 100, end: 900, label: 'ação', confidence: 0.8 };
  const phone = { ...word, end: 200, label: 'a' };
  const caption = { ...word, label: 'Ação!', confidence: null };
  const provider = ({ transcript: received, audio, locale, timebase }) => {
    assert.equal(received, transcript);
    assert.equal(audio, input.audio);
    assert.equal(locale, 'pt-BR');
    assert.equal(timebase.durationSamples, 16040);
    return { method: 'fixture', limitations: [], words: [word], phonemes: [phone],
      visemes: [], captions: [caption] };
  };
  const result = align(input, provider);
  assert.deepEqual(result.alignment, { words: [word], phonemes: [phone] });
  assert.deepEqual(result.captions, [caption]);
  assert.deepEqual(result.cues, { visemes: [] });
  assert.throws(() => align(input, args => ({ ...provider(args),
    phonemes: [{ ...phone, end: 16041 }] })), /out-of-bounds/);
  assert.throws(() => align(input, args => ({ ...provider(args),
    words: [{ ...word, confidence: 2 }] })), /confidence/);
});

test('CLI imports a UTF-8 fixture and keeps paths and transcript out of failure diagnostics', t => {
  const root = mkdtempSync(join(tmpdir(), 'vc-alignment-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paths = ['audio.wav', 'transcrição.txt', 'cues.json'].map(name => join(root, name));
  writeFileSync(paths[0], input.audio);
  writeFileSync(paths[1], '\uFEFF' + transcript);
  writeFileSync(paths[2], JSON.stringify(document));
  const cli = fileURLToPath(new URL('../localization/portable_alignment/import-rhubarb.mjs', import.meta.url));
  const run = () => spawnSync(process.execPath, [cli, 'pt-BR', 'phonetic', ...paths], { encoding: 'utf8' });
  const good = run();
  assert.equal(good.status, 0, good.stderr);
  assert.deepEqual(JSON.parse(good.stdout), align(input, rhubarbProvider(document, 'phonetic')));
  writeFileSync(paths[2], transcript);
  const bad = run();
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, '');
  assert.equal(bad.stderr.trim(), 'Invalid WAV, locale, transcript or cue document.');
});
