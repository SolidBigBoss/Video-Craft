import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadAudio, planFrames } from '../engines/limited-animation/contract.mjs';
import { packageFiles, verifyPackage } from '../localization/audio-batch-012.mjs';
import { narrationTiming } from '../localization/audio-batch-012-narration.mjs';
import { frameMouthCues } from '../localization/portable_alignment/frame-mouth-cues.mjs';

test('projection clips at speech/coverage bounds and suppresses a one-frame reversal', () => {
  const clock = { fps: 30, sampleRate: 48000, frames: 10, offset: 800, durationSamples: 11000,
    startFrame: 1, endFrame: 8 };
  const intervals = [
    { start: 0, end: 4000, label: 'round-o' },
    { start: 4000, end: 5600, label: 'closed' },
    { start: 5600, end: 9600, label: 'round-o' },
  ];
  assert.deepEqual(frameMouthCues(intervals, clock), [
    { frame: 0, id: 'closed' }, { frame: 1, id: 'round-o' }, { frame: 7, id: 'closed' },
  ]);
  assert.deepEqual(frameMouthCues(intervals, { ...clock, endFrame: 4 }).at(-1),
    { frame: 4, id: 'closed' });
  assert.throws(() => frameMouthCues(intervals.slice(1), clock), /Invalid mapped interval/);
  assert.throws(() => frameMouthCues(intervals, { ...clock, offset: -1 }), /Invalid frame timebase/);
});

test('real 008 mixes and measured captions match across A/B and holds feed 008', () => {
  const files = packageFiles();
  const path = mkdtempSync(join(tmpdir(), 'audio-012-test-'));
  try {
    for (const dir of ['rms', 'rhubarb']) mkdirSync(join(path, dir));
    for (const [name, bytes] of Object.entries(files)) writeFileSync(join(path, name), bytes);
    verifyPackage(path);
    const timeline = JSON.parse(files['rms/timeline.json']);
    const art = { poses: new Map(timeline.poses.map(({ id }) =>
      [id, { id, mouth_set: id !== 'P06' }])) };
    const rms = loadAudio(join(path, 'rms'), art);
    for (const locale of ['pt-BR', 'en-US']) {
      for (const name of ['mix-' + locale + '.wav', 'captions-' + locale + '.srt',
        'captions-' + locale + '.json']) {
        assert.deepEqual(files['rms/' + name], files['rhubarb/' + name]);
      }
      const captions = JSON.parse(files['rms/captions-' + locale + '.json']).captions;
      assert.equal(captions.length, 2);
      assert(captions[0].end < captions[1].start);
      const mouth = JSON.parse(files['rhubarb/mouth-' + locale + '.json']);
      const variant = planFrames(art, { ...timeline, blinks: [] }, mouth.cues);
      assert(variant.some(({ mouth }) => ['round-o', 'smile-open'].includes(mouth)));
      assert(variant.every(({ cue }, f) => (f >= 75 && f < 150) || cue === 'closed'));
      assert.notDeepEqual(variant, rms.tracks.get(locale).states);
    }
    writeFileSync(join(path, 'rms', 'manifest.json'), '{}');
    assert.throws(() => verifyPackage(path), /rms\/manifest.json/);
  } finally {
    rmSync(path, { recursive: true });
  }
});

function wav(samples) {
  const bytes = Buffer.alloc(44 + samples * 2);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(48000, 24);
  bytes.writeUInt32LE(96000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples * 2, 40);
  bytes.fill(1, 46, bytes.length - 2);
  return bytes;
}

test('narration measures the PCM envelope and rejects an out-of-window take', () => {
  assert.deepEqual(narrationTiming(wav(288000)), {
    sample_rate: 48000, samples: 288000, seconds: 6,
    take_interval: [0, 288000], nonzero_interval: [1, 287999],
  });
  assert.throws(() => narrationTiming(wav(288000 - 1)), /native pace/);
  assert.throws(() => narrationTiming(wav(480000 + 1)), /native pace/);
});
