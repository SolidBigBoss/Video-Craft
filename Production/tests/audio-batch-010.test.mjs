import assert from 'node:assert/strict';
import test from 'node:test';
import { compareMouthCues, fiveMouths } from '../localization/portable_alignment/compare-mouth-cues.mjs';

const alignment = {
  locale: 'pt-BR',
  timebase: { sampleRate: 1000, durationSamples: 95 },
  cues: { visemes: [
    { start: 0, end: 15, label: 'X' },
    { start: 15, end: 35, label: 'E' },
    { start: 35, end: 55, label: 'F' },
    { start: 55, end: 90, label: 'A' },
  ] },
};
const rms = {
  locale: 'pt-BR', fps: 25, frames: 5, method: 'rms-approximate',
  cues: [{ frame: 0, id: 'closed' }, { frame: 1, id: 'open' }, { frame: 2, id: 'closed' }],
};

test('five-mouth projection merges equivalent cues and keeps the truncated tail uncovered', () => {
  assert.deepEqual(Object.keys(fiveMouths).sort(), [...'ABCDEFGHX']);
  assert.equal(new Set(Object.values(fiveMouths)).size, 5);
  const result = compareMouthCues(alignment, rms, 20);
  assert.deepEqual(result.cues, [
    { start: 0, end: 15, label: 'closed' }, { start: 15, end: 55, label: 'round-o' },
    { start: 55, end: 90, label: 'closed' },
  ]);
  assert.deepEqual(result.comparison, {
    offset: 20, frameSamples: 40, durationSamples: 95, coveredSamples: 90, uncoveredTailSamples: 5,
    sourceChanges: 3, mappedChanges: 2, rmsChanges: 2,
    rhubarbActiveSamples: 40, rmsActiveSamples: 40, agreementSamples: 80,
  });
});

test('rejects incompatible timing, locale and stale or unordered RMS cues', () => {
  assert.throws(() => compareMouthCues(alignment, rms, 106), /Incompatible RMS timeline/);
  assert.throws(() => compareMouthCues(alignment, { ...rms, locale: 'en-US' }, 20), /Incompatible RMS timeline/);
  assert.throws(() => compareMouthCues(alignment, { ...rms, cues: rms.cues.toReversed() }, 20), /Invalid RMS cues/);
});
