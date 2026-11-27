import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { mouthPoses } from '../localization/audio-batch-006.mjs';

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const cli = 'Production/localization/audio-batch-006.mjs';

function invoke(...args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 120000 });
}

test('approximate mouth poses follow the isolated RMS and pad the exact window', () => {
  const voice = new Float64Array(6400);
  voice.fill(.04, 1600, 3200);
  voice.fill(-.2, 3200, 4800);
  const poses = mouthPoses(voice);
  assert.equal(poses.length, 90);
  assert.deepEqual(poses.slice(0, 4).map(pose => pose.shape), ['closed', 'slightly-open', 'open', 'closed']);
  assert.equal(poses[0].start_sample, 288000);
  assert.equal(poses.at(-1).end_sample_exclusive, 432000);
  assert.equal(poses.at(-1).openness, 0);
  assert.ok(mouthPoses(new Float64Array()).every(pose => pose.shape === 'closed'));
  assert.throws(() => mouthPoses(new Float64Array(144001)), /presentation window/);
});

test('build and verify the pending-narration demo and reject tampering', { skip: !ffmpeg }, () => {
  const name = 'test-' + randomUUID();
  const root = resolve('tools/audio-batch-006', name + '-demo');
  try {
    const build = invoke('build', name + '-demo', ffmpeg);
    assert.equal(build.status, 0, build.stderr);
    const manifest = JSON.parse(build.stdout);
    assert.equal(manifest.status, 'demo-with-pending-narration');
    assert.equal(manifest.end_sample_exclusive, 720000);
    const read = name => JSON.parse(readFileSync(join(root, name), 'utf8'));
    for (const locale of ['en-US', 'pt-BR']) {
      const mix = manifest.assets[`demo-mix-${locale}.wav`];
      assert.equal(mix.samples, 720000);
      assert.ok(Math.abs(mix.lufs + 16) <= 1 && mix.dbtp <= -1);
      assert.deepEqual(read(`mouth-${locale}.json`), { method: 'pending-voice', cues: [] });
      assert.ok(manifest.narration[locale].attempts.every(attempt => attempt.status === 'piper-not-supplied'));
    }
    const timeline = read('timeline.json');
    assert.deepEqual(timeline.cues.map(cue => cue.start_frame), [45, 105, 135, 165, 180, 270, 375, 405, 435]);
    assert.equal(invoke('verify', name + '-demo', ffmpeg).status, 0);
    assert.equal(invoke('build', name + '-demo', ffmpeg).status, 1);
    assert.equal(invoke('build', '../escape', ffmpeg).status, 1);
    timeline.cues[3].start_sample += 1;
    writeFileSync(join(root, 'timeline.json'), JSON.stringify(timeline));
    assert.match(invoke('verify', name + '-demo', ffmpeg).stderr, /Invalid timeline/);
  } finally {
    if (existsSync(root) && realpathSync(root) === root) rmSync(root, { recursive: true });
  }
});
