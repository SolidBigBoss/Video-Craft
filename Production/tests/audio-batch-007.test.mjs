import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { mouthPoses, verify } from '../localization/audio-batch-007.mjs';

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const packageDir = fileURLToPath(new URL('../../tools/audio-batch-007/microtest', import.meta.url));

test('RMS poses follow the exact frame boundary and stay closed over silence', () => {
  const track = new Float64Array(576000);
  track.fill(.1, 168000, 169600);
  const poses = mouthPoses(track);
  assert.equal(poses.length, 360);
  assert.deepEqual(poses.filter(pose => pose.shape !== 'closed'),
    [{ frame: 105, sample: 168000, openness: 1, shape: 'open' }]);
  assert(mouthPoses(new Float64Array(track.length)).every(pose => pose.openness === 0));
});

test('actual 007 package preserves takes, cues and limits', { skip: !ffmpeg }, () => {
  const manifest = verify(packageDir, ffmpeg);
  const timeline = JSON.parse(readFileSync(join(packageDir, 'timeline.json')));
  assert.deepEqual(timeline.markers.map(marker => marker.sample),
    [72000, 168000, 168000, 312000, 360000, 408000, 432000, 528000]);
  for (const locale of ['pt-BR', 'en-US']) {
    const { file, start_sample, end_sample_exclusive } = manifest.narration[locale];
    const source = readFileSync(new URL(`../../tools/audio-batch-006/demo-voice-review/${file}`, import.meta.url));
    const stem = readFileSync(join(packageDir, `voice-${locale}.wav`));
    assert(start_sample === 168000 && end_sample_exclusive <= 288000);
    assert.deepEqual(stem.subarray(44 + start_sample * 4, 44 + end_sample_exclusive * 4), source.subarray(44));
    assert(stem.subarray(44, 44 + start_sample * 4).every(byte => byte === 0));
    assert(stem.subarray(44 + end_sample_exclusive * 4).every(byte => byte === 0));
  }
  const sfx = readFileSync(join(packageDir, 'sfx.wav'));
  for (const start of [168000, 312000, 360000, 408000, 432000]) {
    assert(sfx.subarray(44 + (start - 1600) * 4, 44 + start * 4).every(byte => byte === 0));
    assert(sfx.subarray(44 + start * 4, 44 + (start + 1600) * 4).some(byte => byte !== 0));
  }
});

test('verifier rejects altered PCM and forged manifest paths', { skip: !ffmpeg }, t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'video-craft-007-'));
  t.after(() => {
    for (const file of readdirSync(root)) unlinkSync(join(root, file));
    rmdirSync(root);
  });
  cpSync(packageDir, root, { recursive: true });
  const path = join(root, 'music.wav');
  const original = readFileSync(path);
  const damaged = Buffer.from(original);
  damaged.writeInt32LE(0x00010001, 44);
  writeFileSync(path, damaged);
  assert.throws(() => verify(root, ffmpeg), /PCM mismatch/);
  writeFileSync(path, original);
  const manifestPath = join(root, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath));
  manifest.narration['en-US'].file = '../outside.wav';
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => verify(root, ffmpeg), /outside\.wav/);
});
