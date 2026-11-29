import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { verify } from './build.mjs';

const directory = fileURLToPath(new URL('../../../tools/rig-batch-008/narrator-limited-v1/', import.meta.url));
const ffmpeg = process.env.VC_ART_008_FFMPEG;
const integration = { skip: ffmpeg ? false : 'Set VC_ART_008_FFMPEG after generating the 008 handoff' };
const load = () => JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));

test('008 verifies the local handoff and the same sole baseline for all four poses', integration, () => {
  const stats = verify(directory, load(), ffmpeg);
  assert.deepEqual(Object.keys(stats), ['P01', 'P02', 'P03', 'P06']);
  assert.deepEqual(Object.values(stats).map(({ bounds }) => bounds[3]), [1575, 1575, 1575, 1575]);
});

test('008 rejects a PNG whose bytes diverge from the handoff', integration, () => {
  const data = load();
  const copy = mkdtempSync(join(directory, '..', 'test-'));
  try {
    cpSync(join(directory, 'poses'), join(copy, 'poses'), { recursive: true });
    appendFileSync(join(copy, data.poses[0].path), 'altered');
    assert.throws(() => verify(copy, data, ffmpeg), { message: `SHA-256 mismatch: ${data.poses[0].path}` });
  } finally {
    rmSync(copy, { recursive: true });
  }
});

for (const [name, change] of [
  ['an escaping asset path', data => { data.poses[0].path = '../P01.png'; }],
  ['an incorrect overlay size', data => { data.mouth_sets[0].variants[0].width++; }],
  ['a shifted registration rectangle', data => { data.mouth_sets[0].rect[0]++; }],
  ['a speech overlay on the surprise pose', data => { data.poses[3].mouth_set = 'talk-front'; }],
  ['a divergent ground point', data => { data.poses[2].ground[1]--; }],
  ['an approval claim', data => { data.review = 'approved'; }],
]) {
  test(`008 rejects ${name} before decoding`, integration, () => {
    const data = load();
    change(data);
    assert.throws(() => verify(directory, data, undefined), { code: 'ERR_ASSERTION' });
  });
}
