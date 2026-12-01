import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { loadArt, planFrames } from '../../engines/limited-animation/contract.mjs';
import { draw as draw011, glove as glove011 } from '../art_batch_011/narrator.mjs';
import { manifest, target, verify } from './build.mjs';
import { design, draw, glove, poses } from './narrator.mjs';

test('012 replaces exactly two authored glove layers and preserves the rest of every pose', () => {
  assert.deepEqual(Object.keys(design), poses.map(({ id }) => id));
  for (const pose of poses) {
    assert.notEqual(design[pose.id][0][0], design[pose.id][1][0]);
    for (const blink of [false, true]) {
      const before = draw011(pose, 'closed', blink);
      const after = draw(pose, 'closed', blink);
      const oldGloves = pose.hands.map(glove011).join('');
      const newGloves = pose.hands.map((_, side) => glove(pose, side)).join('');
      assert.equal(after, before.slice(0, -oldGloves.length) + newGloves, pose.id);
      assert.notEqual(oldGloves, newGloves, pose.id);
    }
  }
  assert.deepEqual(poses.filter(pose => design[pose.id].some(([shape]) => shape === 'chin'))
    .map(({ id }) => id), ['P05']);
});

const directory = process.env.VC_ART_012_CANDIDATE ?? target;
const ffmpeg = process.env.VC_ART_010_FFMPEG;
const prior008 = process.env.VC_ART_010_PRIOR;
const prior011 = process.env.VC_ART_011_CANDIDATE;

test('real 012 PNGs preserve the foot ROI, mouth and blink registration and load in the compositor', {
  skip: !(ffmpeg && prior008 && prior011 && existsSync(directory)) && 'Requires local 008/011/012 and FFmpeg',
}, () => {
  const evidence = verify(directory, ffmpeg, manifest(prior008), manifest(prior011));
  assert.deepEqual(evidence, JSON.parse(readFileSync(join(directory, 'foot-preservation.json'), 'utf8')));
  const art = loadArt(directory);
  const frames = planFrames(art, {
    poses: [{ frame: 0, id: 'P02' }, { frame: 4, id: 'P05' }, { frame: 5, id: 'P15' }],
    blinks: [{ frame: 1, end_frame_exclusive: 3 }],
    speech: { start_frame: 0, end_frame_exclusive: 4 },
  }, [{ frame: 0, id: 'open' }]);
  assert.deepEqual(frames.slice(0, 6).map(frame => [frame.pose, frame.mouth, frame.blink]), [
    ['P02', 'open', false], ['P02', 'open', true], ['P02', 'open', true], ['P02', 'open', false],
    ['P05', null, false], ['P15', null, false],
  ]);
});
