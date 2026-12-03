import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { cast, characterSvg, ground, size } from '../art_batch_018/art.mjs';
import { label, landscape, place, rect, svg, viewport } from './compositions.mjs';
import { refinements } from './refinements.mjs';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const root = new URL('../../../', import.meta.url);
const output = new URL('tools/outputs/art-batch-019/style-refinement/', root);
const baseline = 'tools/outputs/art-batch-018/style-lock/';
const narrator = 'tools/rig-batch-012/narrator-candidate/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = path => readFile(new URL(path, root));
const verified = async (path, sha256) => {
  const data = await read(path);
  assert.equal(hash(data), sha256, path);
  return data;
};

const baselineManifest = await read(baseline + 'manifest.json');
const previousFiles = JSON.parse(baselineManifest).files;
const narratorManifest = await read(narrator + 'manifest.json');
const poses = JSON.parse(narratorManifest).poses;
const narrators = {};
for (const id of ['P01', 'P02']) {
  const pose = poses.find(entry => entry.id === id);
  const png = await verified(narrator + pose.path, pose.sha256);
  await verified(narrator + pose.svg.path, pose.svg.sha256);
  narrators[id] = {
    id, png, size: [pose.width, pose.height], anchor: pose.ground,
    source: { id, png: narrator + pose.path, pngSha256: pose.sha256,
      svg: narrator + pose.svg.path, svgSha256: pose.svg.sha256 },
  };
}

const files = new Map();
const old = {};
const current = {};
for (const character of cast) {
  const { id } = character;
  const svgName = id + '.svg';
  const pngName = id + '.png';
  const original = await verified(baseline + svgName, previousFiles[svgName].sha256);
  assert.equal(original.toString(), characterSvg(character), svgName);
  const vector = refinements[id]?.(original.toString()) ?? original.toString();
  const png = refinements[id]
    ? await sharp(Buffer.from(vector)).ensureAlpha().png().toBuffer()
    : await verified(baseline + pngName, previousFiles[pngName].sha256);
  files.set(svgName, Buffer.from(vector));
  files.set(pngName, png);
  old[id] = { id, vector: original.toString(), size, anchor: [210, ground] };
  current[id] = { ...old[id], vector };
}

const at = (sprite, x, y, scale) => ({ sprite, x, y, scale });
const compositions = {};
async function addComposition(name, dimensions, vector, placements = []) {
  files.set(name + '.svg', Buffer.from(vector));
  files.set(name + '.png', await sharp(Buffer.from(vector)).png().toBuffer());
  compositions[name] = { size: dimensions, svg: name + '.svg', png: name + '.png',
    placements: placements.map(({ sprite, x, y, scale }) => ({ id: sprite.id, ground: [x, y], scale })) };
}

const sheetSize = [1440, 780];
const columns = [194, 541, 891, 1234];
const sheet = [narrators.P01, current.fazendeiro, current.soldado, current.emu]
  .map((sprite, i) => at(sprite, columns[i], 648, i === 0 ? .415 : .83));
await addComposition('cast-sheet', sheetSize, svg(...sheetSize,
  rect(0, 0, ...sheetSize, '#fcf4e7') + rect(0, 648, 1440, 132, '#ecddc2') +
  rect(48, 648, 1344, 1, '#b39a80') + label(55, 70, 'Elenco em escala comum', 40) +
  sheet.map(place).join('') + ['Narrador · P01', 'Fazendeiro', 'Soldado', 'Emu']
    .map((value, index) => label(columns[index], 714, value, 24, 'middle')).join('')), sheet);

const compareSize = [1536, 688];
const comparison = [
  ['Fazendeiro · rosto', 'fazendeiro', [60, 57, 271, 285], 1.04, 55, 215],
  ['Soldado · rosto e uniforme', 'soldado', [35, 65, 347, 445], .92, 752, 172],
];
await addComposition('before-after', compareSize, svg(...compareSize,
  rect(0, 0, ...compareSize, '#fbf3e7') + label(55, 68, 'Refinamento de rosto e uniforme', 39) +
  comparison.map(([heading, id, crop, scale, x, y]) =>
    label(x, 122, heading, 25) + [old[id], current[id]].map((sprite, index) => {
      const panel = x + index * 354;
      return rect(panel, 145, 332, 468, '#efdfc7', 19) +
        viewport(sprite, id + '-' + index, panel + (332 - crop[2] * scale) / 2, y, scale, crop) +
        label(panel + 166, 649, ['Antes · 018', 'Depois · 019'][index], 23, 'middle');
    }).join('')).join('')));

const scenes = [
  ['scene-preview', [1080, 1920], [
    at(current.soldado, 259, 1112, .83), at(current.fazendeiro, 755, 1066, .83),
    at(narrators.P02, 322, 1745, .47), at(current.emu, 786, 1724, .94),
  ]],
  ['scene-preview-wide', [1920, 1080], [
    at(current.fazendeiro, 766, 699, .72), at(current.soldado, 1115, 734, .75),
    at(narrators.P02, 384, 891, .445), at(current.emu, 1506, 860, .94),
  ]],
];
for (const [name, dimensions, placements] of scenes) {
  await addComposition(name, dimensions, landscape(...dimensions, placements), placements);
}

const manifest = {
  batch: 'VC-019-ART', status: 'pending-human-review', purpose: 'experimental-emu-fixture',
  uniform: 'Modern camouflage for visual testing',
  generator: 'Production/characters/art_batch_019/build.mjs',
  rasterizer: `Sharp ${sharp.versions.sharp}`,
  baseline: { manifest: baseline + 'manifest.json', sha256: hash(baselineManifest),
    files: Object.fromEntries(['fazendeiro.svg', 'soldado.svg', 'emu.svg', 'emu.png']
      .map(name => [baseline + name, previousFiles[name].sha256])) },
  narrator: { manifest: narrator + 'manifest.json', sha256: hash(narratorManifest),
    poses: Object.values(narrators).map(({ source }) => source) },
  characters: cast.map(({ id, feet }) => ({ id, size, ground: [210, ground], feet,
    svg: id + '.svg', png: id + '.png' })),
  compositions,
  files: Object.fromEntries([...files].map(([name, data]) => [name, { bytes: data.length, sha256: hash(data) }])),
};
await mkdir(output, { recursive: true });
for (const [name, data] of files) await writeFile(new URL(name, output), data);
await writeFile(new URL('manifest.json', output), JSON.stringify(manifest, null, 2) + '\n');
console.log(`VC-019-ART | ${manifest.rasterizer} | ${files.size} assets + manifest`);
