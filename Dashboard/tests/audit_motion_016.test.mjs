import assert from 'node:assert/strict';
import test from 'node:test';
import { darkRegions } from './audit_motion_016.mjs';

const width = 108;
const height = 192;

function rectangle(frame, x, y, w, h, luma = 0) {
  for (let row = y; row < y + h; row++) {
    frame.fill(luma, row * width + x, row * width + x + w);
  }
}

test('thin ink and a contained subtitle box stay below the black-region thresholds', () => {
  const frame = Buffer.alloc(width * height, 190);
  rectangle(frame, 20, 20, 40, 1);
  rectangle(frame, 18, 140, 72, 12, 16);
  assert.deepEqual(darkRegions(frame), { sky: 40, largest: 864, largestBorder: 0, flagged: false });
});

test('sky gap, interior patch and black border each trigger the mask independently', () => {
  for (const [bounds, metric, size] of [
    [[20, 20, 20, 20], 'sky', 400],
    [[25, 65, 35, 35], 'largest', 1225],
    [[0, 80, 3, 80], 'largestBorder', 240],
  ]) {
    const frame = Buffer.alloc(width * height, 190);
    rectangle(frame, ...bounds);
    const result = darkRegions(frame);
    assert.equal(result[metric], size);
    assert.equal(result.flagged, true);
  }
});

test('horizontal neighbors do not wrap around frame rows', () => {
  const frame = Buffer.alloc(width * height, 190);
  rectangle(frame, 0, 0, 1, height);
  rectangle(frame, width - 1, 0, 1, height);
  assert.deepEqual(darkRegions(frame), { sky: 0, largest: height, largestBorder: height, flagged: false });
  assert.throws(() => darkRegions(frame.subarray(1)), { name: 'AssertionError' });
});
