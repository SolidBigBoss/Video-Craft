import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cast, characterSvg, ground, size } from './art.mjs';

const sharp = createRequire(import.meta.url)(
  'D:/Video Craft Studio/Video Craft/tools/hyperframes-runtime-013/node_modules/sharp');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const reference = 'tools/rig-batch-012/narrator-candidate';
const output = join(root, 'tools/outputs/art-batch-018/style-lock');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bmp = (w, h, content) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${content}</svg>`);
const rect = (x, y, width, height, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const oval = (x, y, rx, ry, fill) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const label = (x, y, value, fontSize = 23, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, sans-serif" font-size="${fontSize}" fill="#40352e">${value}</text>`;

const referenceManifest = await readFile(join(root, reference, 'manifest.json'));
const poseData = JSON.parse(referenceManifest).poses;
const references = [];
for (const id of ['P01', 'P02']) {
  const pose = poseData.find(entry => entry.id === id);
  const png = await readFile(join(root, reference, pose.path));
  const svg = await readFile(join(root, reference, pose.svg.path));
  assert.equal(hash(png), pose.sha256);
  assert.equal(hash(svg), pose.svg.sha256);
  references.push({
    id, png, width: pose.width, height: pose.height, anchor: pose.ground,
    source: { png: `${reference}/${pose.path}`, svg: `${reference}/${pose.svg.path}`,
      pngSha256: pose.sha256, svgSha256: pose.svg.sha256 },
  });
}

const files = new Map();
const sprites = [];
for (const character of cast) {
  const svg = Buffer.from(characterSvg(character));
  const png = await sharp(svg).ensureAlpha().png().toBuffer();
  files.set(`${character.id}.svg`, svg);
  files.set(`${character.id}.png`, png);
  sprites.push({ id: character.id, png, width: size[0], height: size[1], anchor: [210, ground] });
}

// Both narrator source PNGs are at twice the rig's drawing scale.
// Crop only transparent margins and keep the original stage anchor.
async function place(sprite, x, y, scale) {
  const { data, info } = await sharp(sprite.png).trim({ background: '#00000000' })
    .png().toBuffer({ resolveWithObject: true });
  const width = Math.round(info.width * scale);
  const height = Math.round(info.height * scale);
  const left = Math.round(x - (sprite.anchor[0] + info.trimOffsetLeft) * scale);
  const top = Math.round(y - (sprite.anchor[1] + info.trimOffsetTop) * scale);
  const input = await sharp(data).resize(width, height).png().toBuffer();
  return { input, left, top };
}

const sheetSize = [1440, 780];
const columns = [199, 536, 874, 1212];
const sheetGround = 645;
const sheetBackground = bmp(...sheetSize,
  rect(0, 0, ...sheetSize, '#fcf4e7') +
  rect(0, sheetGround, 1440, 135, '#efdfc4') +
  rect(48, sheetGround, 1344, 1, '#b39a80') +
  label(55, 63, 'Elenco em escala comum', 36, 'start') +
  label(55, 98, 'Referência visual · Narrador 012', 19, 'start') +
  ['Narrador · P01', ...cast.map(character => character.label)].map((value, index) =>
    label(columns[index], 710, value)).join(''));
files.set('cast-sheet.png', await sharp(sheetBackground).composite(await Promise.all(
  [references[0], ...sprites].map((sprite, index) =>
    place(sprite, columns[index], sheetGround, index === 0 ? 0.415 : 0.83)))).png().toBuffer());

const sceneSize = [1080, 1920];
const sceneBackground = bmp(...sceneSize,
  '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#e9b47d"/><stop offset="1" stop-color="#f7e2b6"/></linearGradient></defs>' +
  rect(0, 0, ...sceneSize, 'url(#sky)') +
  oval(784, 427, 124, 124, '#f8dc9f') +
  '<path d="M0 681 Q330 475 627 659 Q888 522 1080 616 V1920 H0Z" fill="#b49c75"/>' +
  '<path d="M0 800 Q380 676 601 752 Q842 814 1080 699 V1920 H0Z" fill="#a3a175"/>' +
  '<path d="M0 963 Q362 872 740 921 Q936 944 1080 867 V1920 H0Z" fill="#d5af77"/>' +
  '<path d="M0 1284 Q438 1136 1080 1207 V1920 H0Z" fill="#e8c594"/>' +
  '<path d="M0 1802 Q541 1718 1080 1775 V1920 H0Z" fill="#dfb782"/>' +
  '<path d="M50 916 L700 824 M50 948 L700 848 M70 870 V964 M250 846 V934 M446 818 V908 M644 796 V875" fill="none" stroke="#7f7153" stroke-width="9" stroke-linecap="round"/>' +
  '<path d="M54 1449 l-10 -20 m10 20 l17 -24 M1018 1323 l-12 -24 m12 24 l19 -28 M901 1784 l-16 -17 m16 17 l11 -26 M147 1733 l-10 -16 m10 16 l16 -25" stroke="#a98d62" stroke-width="4" fill="none" stroke-linecap="round"/>' +
  oval(272, 1008, 132, 17, '#b69367') + oval(744, 975, 123, 17, '#b69367') +
  oval(311, 1620, 151, 21, '#c6a173') + oval(804, 1598, 132, 19, '#c6a173'));
const scenePlacements = [
  [sprites[1], 256, 1008, 0.76], [sprites[0], 745, 975, 0.76],
  [references[1], 324, 1620, 0.47], [sprites[2], 786, 1598, 0.94],
];
files.set('scene-preview.png', await sharp(sceneBackground).composite(await Promise.all(
  scenePlacements.map(args => place(...args)))).png().toBuffer());

const rules = await readFile(new URL('./style-rules.md', import.meta.url));
files.set('style-rules.md', rules);
const manifest = {
  batch: 'VC-018-ART', status: 'pending-human-review',
  reference: { manifest: `${reference}/manifest.json`, sha256: hash(referenceManifest),
    poses: references.map(({ id, source, anchor }) => ({ id, ...source, anchor })) },
  generator: 'Production/characters/art_batch_018/build.mjs',
  provenance: {
    art: 'Production/characters/art_batch_018/art.mjs',
    gloves: 'Production/characters/art_batch_012/narrator.mjs',
    rig: 'Production/characters/production_rig/art.mjs',
    background: 'Original vector landscape in build.mjs',
    rasterizer: `Sharp ${sharp.versions.sharp}`,
  },
  coordinates: 'Pixels from top left. Ground and foot anchors mark the baseline at each sprite.',
  characters: cast.map(({ id, feet }) => ({
    id, png: `${id}.png`, svg: `${id}.svg`, size, ground: [210, ground], feet,
  })),
  compositions: {
    'cast-sheet.png': { size: sheetSize, placements: [references[0], ...sprites].map(({ id }, index) =>
      ({ id, ground: [columns[index], sheetGround], scale: index === 0 ? 0.415 : 0.83 })) },
    'scene-preview.png': { size: sceneSize, placements: scenePlacements.map(([{ id }, x, y, scale]) =>
      ({ id, ground: [x, y], scale })) },
  },
  files: Object.fromEntries([...files].map(([name, bytes]) => [name, { sha256: hash(bytes), bytes: bytes.length }])),
};
await mkdir(output, { recursive: true });
for (const [name, bytes] of files) await writeFile(join(output, name), bytes);
await writeFile(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
