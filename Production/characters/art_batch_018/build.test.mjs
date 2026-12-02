import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const root = new URL('../../../', import.meta.url);
const output = new URL('tools/outputs/art-batch-018/style-lock/', root);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(await readFile(new URL('manifest.json', output)));

test('package inventory and SHA-256 match the generated files', async () => {
  const expected = ['cast-sheet.png', 'scene-preview.png', 'style-rules.md',
    ...['fazendeiro', 'soldado', 'emu'].flatMap(id => [id + '.png', id + '.svg'])];
  assert.deepEqual(Object.keys(manifest.files).sort(), expected.sort());
  assert.deepEqual((await readdir(output)).sort(), [...expected, 'manifest.json'].sort());
  for (const [name, entry] of Object.entries(manifest.files)) {
    const bytes = await readFile(new URL(name, output));
    assert.equal(bytes.length, entry.bytes, name);
    assert.equal(digest(bytes), entry.sha256, name);
  }
});

test('sprites are editable SVGs and RGBA PNGs with two feet near the declared ground', async () => {
  for (const { id, png, svg, size, feet, ground } of manifest.characters) {
    const vector = await readFile(new URL(svg, output));
    const vectorMeta = await sharp(vector).metadata();
    assert.equal(vectorMeta.format, 'svg', id);
    assert.deepEqual([vectorMeta.width, vectorMeta.height], size, id);
    assert.match(vector.toString(), /<g id="legs">/);
    const raster = await readFile(new URL(png, output));
    const meta = await sharp(raster).metadata();
    assert.equal(meta.format, 'png', id);
    assert.equal(meta.hasAlpha, true, id);
    const { data, info } = await sharp(raster).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [...size, 4], id);
    const alpha = (x, y) => data[(y * info.width + x) * 4 + 3];
    for (const [x, y] of [[0, 0], [size[0]-1, 0], [0, size[1]-1], [size[0]-1, size[1]-1]]) {
      assert.equal(alpha(x, y), 0, id);
    }
    assert.equal(feet.length, 2, id);
    for (const [x, y] of feet) {
      assert.equal(y, ground[1], id);
      assert.ok(Array.from({ length: 10 }, (_, i) => alpha(x, y - 5 + i)).some(a => a === 255), id);
    }
    assert.equal((await sharp(raster).stats()).channels[3].max, 255, id);
  }
});

test('original pose files match narrator 012 provenance and both previews contain the planned cast', async () => {
  assert.equal(manifest.status, 'pending-human-review');
  assert.equal(digest(await readFile(new URL(manifest.reference.manifest, root))), manifest.reference.sha256);
  for (const pose of manifest.reference.poses) {
    assert.equal(digest(await readFile(new URL(pose.png, root))), pose.pngSha256);
    assert.equal(digest(await readFile(new URL(pose.svg, root))), pose.svgSha256);
  }
  for (const [name, pose, size] of [['cast-sheet.png', 'P01', [1440, 780]], ['scene-preview.png', 'P02', [1080, 1920]]]) {
    const bytes = await readFile(new URL(name, output));
    const meta = await sharp(bytes).metadata();
    assert.deepEqual([meta.width, meta.height], size);
    assert.equal((await sharp(bytes).stats()).isOpaque, true);
    const placements = manifest.compositions[name].placements;
    assert.deepEqual(placements.map(entry => entry.id).sort(), [pose, 'emu', 'fazendeiro', 'soldado']);
    if (pose === 'P01') {
      assert.equal(new Set(placements.map(entry => entry.ground[1])).size, 1);
      assert.equal(placements[0].scale * 2, placements[1].scale);
    }
  }
});
