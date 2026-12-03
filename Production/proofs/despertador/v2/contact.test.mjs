import assert from 'node:assert/strict';
import test from 'node:test';
import { alignToFloor } from './contact.mjs';

test('uses the alpha of the soles and returns two localized contacts', () => {
  const info = { width: 56, height: 36, channels: 4 };
  const image = Buffer.alloc(info.width * info.height * info.channels);
  for (const [start, end] of [[7, 19], [32, 45]]) {
    for (let y = 17; y <= 28; y++) {
      for (let x = start; x <= end; x++) image[(y * info.width + x) * 4 + 3] = 255;
    }
  }
  image[(35 * info.width + 11) * 4 + 3] = 100;
  assert.deepEqual(alignToFloor(image, info, 500, 20), {
    top: 472, contacts: [{ left: 27, right: 39, x: 33 }, { left: 52, right: 65, x: 58.5 }],
  });
  assert.throws(() => alignToFloor(Buffer.alloc(image.length), info, 500, 20), /sem pixels/);
});
