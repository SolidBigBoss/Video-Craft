import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadArt, planFrames } from '../../engines/limited-animation/contract.mjs';
import { verify } from './build.mjs';
import { ankle, draw, gestures, poses } from './narrator.mjs';

const candidate = process.env.VC_ART_011_CANDIDATE ??
  fileURLToPath(new URL('../../../tools/rig-batch-011/narrator-candidate', import.meta.url));
const ffmpeg = process.env.VC_ART_010_FFMPEG;
const prior008 = process.env.VC_ART_010_PRIOR;
const prior010 = process.env.VC_ART_010_NARRATOR;
const integration = { skip: !(ffmpeg && prior008 && prior010 && existsSync(candidate)) &&
  'Requires the local 011 candidate, FFmpeg and the 008/010 candidates' };
const manifest = root => ({ ...JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')), root });

test('all eleven poses use two distinct ankle centers and the authored glove family', () => {
  assert.deepEqual(poses.map(({ id }) => id), ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P15']);
  assert.equal(new Set(poses.map(pose => draw(pose))).size, 11);
  assert.deepEqual([...new Set(poses.flatMap(pose => pose.hands.map(hand => hand.gesture)))].sort(),
    Object.keys(gestures).sort());
  for (const pose of poses) assert.ok(ankle(pose, 0) < ankle(pose, 1));
});

test('real 011 raster preserves 008/010 overlay registration and loads in the compositor', integration, () => {
  assert.equal(Object.keys(verify(candidate, ffmpeg, manifest(prior008), manifest(prior010))).length, 11);
  const frames = planFrames(loadArt(candidate), {
    poses: [{ frame: 0, id: 'P02' }, { frame: 4, id: 'P05' }],
    blinks: [{ frame: 1, end_frame_exclusive: 3 }],
    speech: { start_frame: 0, end_frame_exclusive: 4 },
  }, [{ frame: 0, id: 'open' }]);
  assert.deepEqual(frames.slice(0, 5).map(f => [f.pose, f.mouth, f.blink]), [
    ['P02', 'open', false], ['P02', 'open', true], ['P02', 'open', true], ['P02', 'open', false],
    ['P05', null, false],
  ]);
});
