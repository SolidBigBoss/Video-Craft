import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { loadArt, planFrames } from '../../engines/limited-animation/contract.mjs';
import { overlay } from '../../engines/limited-animation/render.mjs';
import { blinkOverlay, crop, verifyNarrator } from './build.mjs';
import { verifyHistory } from './history.mjs';
import { draw, initial, joinha, poses } from './narrator.mjs';
import { drawing, poses as priorArt } from '../limited_art/art.mjs';

const ffmpeg = process.env.VC_ART_010_FFMPEG;
const narrator = process.env.VC_ART_010_NARRATOR;
const history = process.env.VC_ART_010_HISTORY;
const prior = process.env.VC_ART_010_PRIOR;
const read = root => JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const narratorRun = { skip: !(ffmpeg && narrator && prior) && 'Set VC_ART_010_FFMPEG, VC_ART_010_NARRATOR and VC_ART_010_PRIOR' };
const historyRun = { skip: !(ffmpeg && history) && 'Set VC_ART_010_FFMPEG and VC_ART_010_HISTORY' };

test('keeps anatomical right on screen left, with 11 distinct pose drawings', () => {
  assert.deepEqual(poses.map(p => p.id), [...Array.from({ length: 10 }, (_, i) =>
    'P' + String(i + 1).padStart(2, '0')), 'P15']);
  assert.equal(new Set(poses.map(pose => draw(pose))).size, poses.length);
  for (const [index, pose] of initial.entries()) {
    assert.match(pose.legs[0], new RegExp(`(?:Q|L)${123 + pose.boots[0]} (?:500 ${123 + pose.boots[0]} )?503$`));
    assert.equal(pose.legs[1], priorArt[index].legs[1]);
    assert.notEqual(draw(pose), drawing(priorArt[index]));
  }
  assert.equal(joinha.hands[1].gesture, 'thumb');
});

test('sparse blink replaces only opaque eye pixels and composes as a registered patch', () => {
  const base = Buffer.from([0, 0, 0, 0, 70, 60, 50, 255, 25, 10, 5, 255, 0, 0, 0, 0]);
  const closed = Buffer.from(base);
  closed[4] = 55;
  const rect = [1, 0, 1, 1];
  assert.deepEqual(crop(base, 2, rect), Buffer.from([70, 60, 50, 255]));
  const patch = blinkOverlay(base, closed, 2, rect);
  const rgb = Buffer.from([180, 180, 180, 70, 60, 50, 25, 10, 5, 180, 180, 180]);
  overlay(rgb, 2, patch, rect);
  assert.deepEqual([...rgb], [180, 180, 180, 55, 60, 50, 25, 10, 5, 180, 180, 180]);
  assert.throws(() => blinkOverlay(base, base, 2, rect), /identical/);
  closed[7] = 170;
  assert.throws(() => blinkOverlay(base, closed, 2, rect), /translucent edge/);
  closed[0] = 2;
  assert.throws(() => blinkOverlay(base, closed, 2, rect), /escaped/);
});

test('real narrator package preserves 008 overlays and loads in the 008 compositor', narratorRun, () => {
  const data = read(narrator);
  const stats = verifyNarrator(narrator, data, ffmpeg, read(prior));
  assert.equal(Object.keys(stats).length, 11);
  const art = loadArt(narrator);
  const frames = planFrames(art, {
    poses: [{ frame: 0, id: 'P02' }],
    blinks: [{ frame: 2, end_frame_exclusive: 4 }],
    speech: { start_frame: 0, end_frame_exclusive: 5 },
  }, [{ frame: 0, id: 'closed' }]);
  assert.deepEqual(frames.slice(0, 5).map(f => [f.pose, f.mouth, f.blink]),
    [false, false, true, true, false].map(blink => ['P02', 'closed', blink]));
});

test('narrator verifier rejects path traversal and altered overlay geometry', narratorRun, () => {
  const data = read(narrator);
  data.mouth_sets[0].rect[0]++;
  assert.throws(() => verifyNarrator(narrator, data, ffmpeg), /deep-equal/);
  data.mouth_sets[0].rect[0]--;
  data.mouth_sets[0].variants[0].path = '../closed.png';
  assert.throws(() => verifyNarrator(narrator, data, ffmpeg), /Invalid relative asset path/);
});

test('real Emus package decodes all independent layers and rejects forged metadata', historyRun, () => {
  const data = read(history);
  const stats = verifyHistory(history, data, ffmpeg);
  assert.equal(Object.keys(stats).length, 8);
  assert.notEqual(data.assets[3].png.sha256, data.assets[4].png.sha256);
  const forgedHash = structuredClone(data);
  forgedHash.assets[0].png.sha256 = '0'.repeat(64);
  assert.throws(() => verifyHistory(history, forgedHash, ffmpeg), /SHA-256/);
  const forgedAnchor = structuredClone(data);
  forgedAnchor.assets[0].anchor[0] = -1;
  assert.throws(() => verifyHistory(history, forgedAnchor, ffmpeg), /deep-equal/);
});
