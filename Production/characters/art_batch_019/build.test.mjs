import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const root = new URL('../../../', import.meta.url);
const output = new URL('tools/outputs/art-batch-019/style-refinement/', root);
const read = (path, base = output) => readFile(new URL(path, base));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(await read('manifest.json'));
const sprites = ['fazendeiro', 'soldado', 'emu'];
const dimensions = {
  'before-after': [1536, 688],
  'cast-sheet': [1440, 780],
  'scene-preview': [1080, 1920],
  'scene-preview-wide': [1920, 1080],
};

test('the package contains exactly the expected SVGs and PNGs with matching hashes', async () => {
  const expected = [...sprites, ...Object.keys(dimensions)]
    .flatMap(id => [id + '.svg', id + '.png']).sort();
  assert.deepEqual(Object.keys(manifest.files).sort(), expected);
  assert.deepEqual((await readdir(output)).sort(), [...expected, 'manifest.json'].sort());
  for (const [name, entry] of Object.entries(manifest.files)) {
    const bytes = await read(name);
    assert.equal(bytes.length, entry.bytes, name);
    assert.equal(hash(bytes), entry.sha256, name);
  }
});

test('018 inputs, the emu, narrator 012 and the farmer moustache retain their provenance', async () => {
  assert.equal(manifest.status, 'pending-human-review');
  const { baseline, narrator } = manifest;
  for (const source of [baseline, narrator]) {
    assert.equal(hash(await read(source.manifest, root)), source.sha256);
  }
  for (const [path, sha256] of Object.entries(baseline.files)) {
    assert.equal(hash(await read(path, root)), sha256);
  }
  for (const ext of ['png', 'svg']) {
    const name = 'emu.' + ext;
    const path = Object.keys(baseline.files).find(entry => entry.endsWith('/' + name));
    assert.deepEqual(await read(name), await read(path, root));
  }
  const beforePath = Object.keys(baseline.files).find(path => path.endsWith('/fazendeiro.svg'));
  const before = (await read(beforePath, root)).toString();
  const moustache = before.match(/<path d="M159 255[^>]+\/>/)[0];
  const farmer = (await read('fazendeiro.svg')).toString();
  assert.ok(farmer.includes(moustache));
  assert.notEqual(farmer, before);
  for (const { id, png, pngSha256, svg, svgSha256 } of narrator.poses) {
    const pngBytes = await read(png, root);
    assert.equal(hash(pngBytes), pngSha256);
    assert.equal(hash(await read(svg, root)), svgSha256);
    const names = id === 'P01' ? ['cast-sheet'] : ['scene-preview', 'scene-preview-wide'];
    for (const name of names) {
      assert.ok((await read(name + '.svg')).includes(pngBytes.toString('base64')), name);
    }
  }
});

test('character vectors rasterize to the delivered transparent sprites with grounded feet', async () => {
  assert.deepEqual(manifest.characters.map(({ id }) => id), sprites);
  for (const { svg, png, size, feet, ground } of manifest.characters) {
    const [vector, raster] = await Promise.all([read(svg), read(png)]);
    const { data, info } = await sharp(raster).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [...size, 4], png);
    assert.deepEqual(await sharp(vector).ensureAlpha().raw().toBuffer(), data, svg);
    const alpha = (x, y) => data[(y * info.width + x) * 4 + 3];
    assert.equal(alpha(0, 0), 0, png);
    assert.equal(feet.length, 2, png);
    for (const [x, y] of feet) {
      assert.equal(y, ground[1], png);
      assert.ok(Array.from({ length: 10 }, (_, i) => alpha(x, y - 5 + i)).includes(255), png);
    }
  }
});

test('compositions render in both formats and the wide scene recomposes the cast', async () => {
  for (const [name, size] of Object.entries(dimensions)) {
    const entry = manifest.compositions[name];
    assert.deepEqual(entry.size, size, name);
    const png = sharp(await read(entry.png));
    const vector = sharp(await read(entry.svg));
    const meta = await png.metadata();
    assert.deepEqual([meta.width, meta.height], size, name);
    assert.equal((await png.stats()).isOpaque, true, name);
    assert.deepEqual(await vector.raw().toBuffer(), await png.raw().toBuffer(), name);
  }

  const { 'scene-preview': vertical, 'scene-preview-wide': wide, 'cast-sheet': cast } = manifest.compositions;
  assert.deepEqual(cast.placements.map(({ id }) => id), ['P01', ...sprites]);
  assert.equal(new Set(cast.placements.map(entry => entry.ground[1])).size, 1);
  assert.equal(cast.placements[0].scale * 2, cast.placements[1].scale);
  for (const scene of [vertical, wide]) {
    assert.deepEqual(scene.placements.map(({ id }) => id).sort(), ['P02', ...sprites].sort());
    for (const { ground: [x, y] } of scene.placements) {
      assert.ok(x > 0 && x < scene.size[0] && y > 0 && y < scene.size[1]);
    }
  }
  const leftToRight = ({ placements }) => placements.toSorted((a, b) => a.ground[0] - b.ground[0])
    .map(({ id }) => id);
  assert.deepEqual(leftToRight(vertical), ['soldado', 'P02', 'fazendeiro', 'emu']);
  assert.deepEqual(leftToRight(wide), ['P02', 'fazendeiro', 'soldado', 'emu']);
});
