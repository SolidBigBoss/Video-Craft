import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { place } from '../art_batch_019/compositions.mjs';
import { anatomy } from './structure.mjs';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const root = new URL('../../../', import.meta.url);
const dir = id => new URL('tools/outputs/art-batch-' + id + '/', root);
const old = dir('019/style-refinement');
const current = dir('020/structural-refinement');
const read = (name, base = current) => readFile(new URL(name, base));
const hash = data => createHash('sha256').update(data).digest('hex');
const manifest = JSON.parse(await read('manifest.json'));

test('package inventory, SHA256, RGBA and SVG/PNG pixel parity', async () => {
  const expected = ['fazendeiro', 'soldado', 'emu', 'cast-sheet', 'before-after', 'junctions', 'scene-preview']
    .flatMap(name => [name + '.svg', name + '.png']).sort();
  assert.deepEqual(Object.keys(manifest.files).sort(), expected);
  assert.deepEqual((await readdir(current)).sort(), [...expected, 'manifest.json'].sort());
  for (const name of expected) {
    const bytes = await read(name);
    assert.deepEqual(manifest.files[name], { bytes: bytes.length, sha256: hash(bytes) });
    if (!name.endsWith('.png')) continue;
    const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
    const fixture = [...manifest.characters, ...Object.values(manifest.compositions)]
      .find(entry => entry.png === name);
    assert.deepEqual([info.width, info.height, info.channels], [...fixture.size, 4]);
    assert.deepEqual(data, await sharp(await read(fixture.svg)).ensureAlpha().raw().toBuffer(), name);
  }
});

const layer = (vector, id, next) => {
  const start = vector.indexOf('<g id="' + id + '">');
  assert.ok(start >= 0, id);
  const finish = vector.indexOf('<g id="' + next + '">', start);
  assert.ok(finish > start, next);
  return vector.slice(start, finish);
};

test('only the two intended sprites change in the approved compositions', async () => {
  assert.equal(hash(await read('manifest.json', old)), manifest.baseline.sha256);
  const prior = JSON.parse(await read('manifest.json', old));
  assert.deepEqual(manifest.narrator, prior.narrator);
  for (const { png, pngSha256, svg, svgSha256 } of manifest.narrator.poses) {
    assert.equal(hash(await read(png, root)), pngSha256);
    assert.equal(hash(await read(svg, root)), svgSha256);
  }
  for (const ext of ['svg', 'png']) {
    assert.deepEqual(await read('emu.' + ext), await read('emu.' + ext, old));
  }
  for (const { id, svg, size, ground } of manifest.characters.filter(({ id }) => id in anatomy)) {
    const [before, after] = await Promise.all([old, current].map(async base => (await read(svg, base)).toString()));
    const clothing = id === 'soldado' ? 'uniform' : 'clothing';
    assert.equal(layer(before, clothing, 'head'), layer(after, clothing, 'head'));
    const preservedHead = vector => layer(vector, 'head', 'gloves')
      .replace(/<path d="M(?:110 223|116 252)[^>]+\/>/, '');
    assert.equal(preservedHead(after), preservedHead(before));
    assert.notEqual(layer(before, 'head', 'gloves'), layer(after, 'head', 'gloves'));
    for (const name of ['cast-sheet', 'scene-preview']) {
      const composition = manifest.compositions[name];
      assert.deepEqual(composition.placements, prior.compositions[name].placements);
      const { ground: [x, y], scale } = composition.placements.find(entry => entry.id === id);
      const placement = vector => place({ sprite: { id, size, anchor: ground, vector }, x, y, scale });
      const original = (await read(composition.svg, old)).toString();
      const revised = (await read(composition.svg)).toString();
      assert.equal(original.split(placement(before)).length, 2);
      assert.equal(revised.split(placement(after)).length, 2);
    }
  }
  for (const name of ['cast-sheet', 'scene-preview']) {
    const removeSprites = async base => {
      const entry = manifest.compositions[name];
      let vector = (await read(entry.svg, base)).toString();
      for (const { id, ground: [x, y], scale } of entry.placements.filter(({ id }) => id in anatomy)) {
        const { size, ground, svg } = manifest.characters.find(character => character.id === id);
        vector = vector.replace(place({ sprite: { id, size, anchor: ground,
          vector: (await read(svg, base)).toString() }, x, y, scale }), '');
      }
      return vector;
    };
    assert.equal(await removeSprites(current), await removeSprites(old));
  }
});

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < .002, `${actual} ≈ ${expected}`);
const subtract = (a, b) => a.map((value, index) => value - b[index]);
const dot = (a, b) => a.reduce((value, item, i) => value + item * b[i], 0);

test('rendered limbs start at their hems and terminate on aligned cuffs or boot shafts', async () => {
  for (const { id, svg, png, feet, ground } of manifest.characters.filter(({ id }) => id in anatomy)) {
    const vector = (await read(svg)).toString();
    const { data, info } = await sharp(await read(png)).raw().toBuffer({ resolveWithObject: true });
    const alpha = ([x, y]) => data[(Math.round(y) * info.width + Math.round(x)) * 4 + 3];
    const clothing = id === 'soldado' ? 'uniform' : 'clothing';
    const garment = layer(vector, clothing, 'head');
    const arms = layer(vector, 'arms', clothing);
    const legs = layer(vector, 'legs', 'arms');
    const gloves = vector.slice(vector.indexOf('<g id="gloves">'));
    for (const [kind, content] of [['arms', arms], ['legs', legs]]) {
      const curves = [...content.matchAll(/d="M([\d .-]+) C([\d .-]+)"[^>]+stroke-linecap="butt"/g)];
      assert.equal(curves.length, 2);
      for (const [i, { hem: [a, b, c], t, outward, end }] of anatomy[id][kind].entries()) {
        const hemPrefix = 'Q' + [...b, ...c].join(' ');
        assert.ok(garment.includes(hemPrefix), hemPrefix);
        const [, startText, curveText] = curves[i];
        const start = startText.split(' ').map(Number);
        const [x1, y1, x2, y2, x, y] = curveText.split(' ').map(Number);
        const initial = subtract([x1, y1], start);
        const terminal = subtract([x, y], [x2, y2]);
        const edge = a.map((value, j) => (1 - t) * (b[j] - value) + t * (c[j] - b[j]));
        start.forEach((value, j) => close(value, (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * b[j] + t ** 2 * c[j]));
        close(dot(initial, edge) / (Math.hypot(...initial) * Math.hypot(...edge)), 0);
        assert.ok(dot(initial, [-edge[1] * outward, edge[0] * outward]) > 0);
        assert.deepEqual([x, y], end);
        assert.equal(alpha(start), 255, id + ' hem');
        for (const offset of [-2, 0, 2]) {
          const sample = end.map((value, j) => value + offset * terminal[j] / Math.hypot(...terminal));
          assert.equal(alpha(sample), 255, id + ' terminal seam');
        }
        if (kind === 'arms') {
          const transform = new RegExp('translate\\(' + end.join(' ') + '\\) rotate\\(([-.\\d]+)\\)');
          const radians = Number(gloves.match(transform)[1]) * Math.PI / 180;
          close(dot(terminal, [-Math.sin(radians), Math.cos(radians)]) / Math.hypot(...terminal), 1);
        } else {
          assert.ok(legs.includes('translate(' + end.join(' ') + ')'));
          close(terminal[0], 0);
          assert.equal(feet[i][1], ground[1]);
          const sole = Array.from({ length: 17 }, (_, j) => feet[i][0] - 8 + j);
          assert.ok(sole.some(px => alpha([px, ground[1] - 2]) === 255), id + ' tread');
          assert.ok(sole.every(px => alpha([px, ground[1] + 1]) === 0), id + ' ground');
        }
      }
    }
  }
});
