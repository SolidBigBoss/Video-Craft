import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { label, place, rect, svg, viewport } from '../art_batch_019/compositions.mjs';
import { refine } from './structure.mjs';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const previous = new URL('../../../tools/outputs/art-batch-019/style-refinement/', import.meta.url);
const output = new URL('../../../tools/outputs/art-batch-020/structural-refinement/', import.meta.url);
const hash = data => createHash('sha256').update(data).digest('hex');
const baseline = await readFile(new URL('manifest.json', previous));
const prior = JSON.parse(baseline);
const files = new Map();
const old = {};
const current = {};
const ids = ['fazendeiro', 'soldado'];
const rasterize = vector => sharp(vector).ensureAlpha().png().toBuffer();
async function source(name) {
  const data = await readFile(new URL(name, previous));
  assert.equal(hash(data), prior.files[name].sha256, name);
  return data;
}

for (const { id, size, ground, svg: vectorName, png } of prior.characters) {
  const vector = (await source(vectorName)).toString();
  old[id] = { id, size, anchor: ground, vector };
  current[id] = { ...old[id], vector: ids.includes(id) ? refine(id, vector) : vector };
  const revised = Buffer.from(current[id].vector);
  files.set(vectorName, revised);
  files.set(png, ids.includes(id) ? await rasterize(revised) : await source(png));
}

const compositions = {};
async function add(name, size, vector, placements = []) {
  const vectorName = name + '.svg';
  const png = name + '.png';
  const bytes = Buffer.from(vector);
  files.set(vectorName, bytes);
  files.set(png, await rasterize(bytes));
  compositions[name] = { size, svg: vectorName, png, placements };
}

for (const name of ['scene-preview', 'cast-sheet']) {
  const { svg: vectorName, size, placements } = prior.compositions[name];
  let vector = (await source(vectorName)).toString();
  for (const { id, ground: [x, y], scale } of placements.filter(({ id }) => ids.includes(id))) {
    const original = place({ sprite: old[id], x, y, scale });
    assert.equal(vector.split(original).length, 2, id);
    vector = vector.replace(original, place({ sprite: current[id], x, y, scale }));
  }
  await add(name, size, vector, placements);
}

const crops = {
  fazendeiro: [[82,171,218,163], [12,323,137,222], [244,326,147,219], [46,467,298,218]],
  soldado: [[86,163,211,167], [15,339,133,224], [245,182,166,224], [62,459,275,226]],
};
const sections = ['Rosto', 'Manga e mão esquerdas', 'Manga e mão direitas', 'Pernas e botas'];
for (const [name, compare] of [['before-after', true], ['junctions', false]]) {
  const panel = compare ? 314 : 462;
  const headline = compare ? 'Comparação · 019 e 020' : 'Encaixes · escala 1:1';
  const columns = compare ? 4 : 2;
  const rows = compare ? [0, 1, 2, 3].map(index => [index]) : [[1, 2], [3]];
  const size = [40 + columns * panel, 82 + rows.length * 265];
  const panels = rows.map((row, index) => ids.map((id, characterIndex) => {
    const sprites = compare ? [old[id], current[id]] : [current[id]];
    return sprites.map((sprite, version) => {
      const x = 20 + (characterIndex * sprites.length + version) * panel;
      const y = 62 + index * 265;
      const title = compare ? sections[row[0]] + ' · ' + (version ? '020' : '019') :
        (index ? 'Barra, perna e bota' : 'Mangas, braços e punhos');
      return rect(x + 4, y, panel - 8, 257, '#efdfc7', 12) +
        label(x + 16, y + 24, (characterIndex ? 'Soldado' : 'Fazendeiro') + ' · ' + title, 15) +
        row.map((cropIndex, side) => {
          const crop = crops[id][cropIndex];
          const scale = 1;
          const cell = panel / row.length;
          return viewport(sprite, [id, index, version, side].join('-'),
            x + side * cell + (cell - crop[2] * scale) / 2, y + 29, scale, crop);
        }).join('');
    }).join('');
  }).join('')).join('');
  await add(name, size, svg(...size, rect(0, 0, ...size, '#fbf3e7') +
    label(24, 42, headline, 30) + panels));
}

const manifest = {
  batch: 'VC-020-ART', status: 'pending-human-review',
  generator: 'Production/characters/art_batch_020/build.mjs',
  rasterizer: `Sharp ${sharp.versions.sharp}`,
  baseline: { batch: prior.batch, sha256: hash(baseline) },
  narrator: prior.narrator,
  characters: prior.characters,
  compositions,
  files: Object.fromEntries([...files].map(([name, data]) => [name, { bytes: data.length, sha256: hash(data) }])),
};
await mkdir(output, { recursive: true });
for (const [name, data] of files) await writeFile(new URL(name, output), data);
await writeFile(new URL('manifest.json', output), JSON.stringify(manifest, null, 2) + '\n');
console.log(`VC-020-ART | ${manifest.rasterizer} | ${files.size} assets + manifest`);
