import assert from 'node:assert/strict';
import test from 'node:test';
import { longestPause, motionWindows } from '../localization/episode_audio_014/review-audio-batch-016.mjs';

test('longest pause uses beat-relative RMS windows and truncates the last window', () => {
  const voice = new Float64Array(1510).fill(.02);
  voice.fill(0, 580, 1060);
  voice.fill(0, 1060, 1500);
  assert.deepEqual(longestPause(voice, 100, 1500), [580, 1500]);
  assert.deepEqual(longestPause(voice, 100, 580), [100, 100]);
});

test('motion excludes neutral endpoints and rejects stale or misplaced keyframes', () => {
  const timeline = { locale: 'pt-BR', scenes: [{ shots: [{ id: 'field', interval: { start: 10, end: 20 } }] }] };
  const plan = { version: 1, status: 'candidate', locale: 'pt-BR', timeline_sha256: 'current',
    shots: [{ shot: 'field', tracks: [{ target: 'camera', keyframes: [{ frame: 1 }, { frame: 3 }, { frame: 6 }] }] }] };
  const cues = [{ shot: 'field', start_sample: 15 * 1600, end_sample_exclusive: 17 * 1600 }];
  assert.deepEqual(motionWindows(plan, timeline, 'current', 1600, cues), [{
    shot: 'field', target: 'camera', active_frames: [12, 16], foley: [{ shot: 'field', overlap_samples: 1600 }],
  }]);
  assert.throws(() => motionWindows(plan, timeline, 'stale', 1600, cues), /Stale/);
  plan.shots[0].tracks[0].keyframes[2].frame = 10;
  assert.throws(() => motionWindows(plan, timeline, 'current', 1600, cues), /keyframe window/);
});
