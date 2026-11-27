import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const timing = JSON.parse(readFileSync(new URL('./emu-pilot-004-cues.json', import.meta.url), 'utf8'));
const page = readFileSync(new URL('./emu-pilot-004.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];

test('the visual and audio handoff uses the approved frame grid', () => {
  assert.equal(timing.fps, 30);
  assert.deepEqual(timing.opening_cut_frames, [36, 98]);
  assert.deepEqual(timing.scenes.map(scene => scene.start_frame), [0, 180, 360, 570, 810, 1050]);
  assert.deepEqual(timing.scenes.map(scene => scene.end_frame_exclusive), [180, 360, 570, 810, 1050, 1260]);
  const cue = timing.cues[0];
  assert.equal(cue.id, 'emu-call-01');
  assert.deepEqual([cue.onset_frame, cue.peak_frame, cue.end_frame_exclusive], [15, 23, 33]);
  assert.equal(cue.duration_frames, cue.end_frame_exclusive - cue.onset_frame);
  assert.equal(cue.duration_seconds, cue.duration_frames / timing.fps);
});

test('the opening animates the jaw on the cue and every segment can seek directly', () => {
  for (const segment of timing.scenes) {
    let jaw = 0;
    const canvas = new Proxy({
      createLinearGradient: () => ({ addColorStop() {} }),
      stroke() { if (this.strokeStyle === '#976b4d') jaw++; },
    }, {
      get: (target, key) => target[key] ?? (() => {}),
    });
    let draw;
    const context = {
      timing, segment, window: {},
      document: { querySelector: () => ({ getContext: () => canvas, dataset: {} }) },
      gsap: { timeline: () => ({ addLabel() {} }) },
      OM: { clock: (_timeline, callback) => { draw = callback; } },
    };
    runInNewContext(script, context);
    const length = segment.end_frame_exclusive - segment.start_frame;
    for (const frame of [length - 1, 0, 14, 15, 23, 32, 33, 35, 36, 97, 98]) {
      jaw = 0;
      draw(frame / timing.fps);
      assert.equal(jaw, Number(segment.id === 'alert' && frame >= 15 && frame < 33));
    }
    if (segment.id === 'alert') {
      assert.equal(runInNewContext('callAt(23)', context), 1);
      assert.ok(runInNewContext('callAt(15) < callAt(22) && callAt(24) > callAt(32)', context));
    }
  }
});
