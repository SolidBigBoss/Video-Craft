import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { beginPackage, bounds, decode, record } from '../art_batch_010/build.mjs';
import { verifyHistory } from '../art_batch_010/history.mjs';
import { svg } from '../limited_art/art.mjs';
import { additions, artById, concepts, place, rect } from './art.mjs';

export const target = fileURLToPath(new URL('../../../tools/art-batch-013/history-candidate', import.meta.url));
const baseline = fileURLToPath(new URL('../../../tools/art-batch-010/history-candidate', import.meta.url));
const baselineHash = '880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe';
const media = 'Stylized illustration for historical reconstruction';
const provenance = {
  origin: 'Original Video Craft artwork from ART-BATCH-010 and ART-BATCH-013, with asset-level attribution.',
  license: 'Internal Video Craft project artwork. External release pending rights review.',
  media,
};
const newOrigin = 'Original vector artwork authored in Production/characters/art_batch_013/art.mjs';
const label = (x, y, value, size = 17) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="${size}" fill="#352c28">${value}</text>`;

function contactSheet() {
  const tiles = [...artById.values()].map(({ id, size: [w, h], art }, index) => {
    const x = 16 + (index % 4) * 258;
    const y = 66 + Math.floor(index / 4) * 220;
    const scale = Math.min(206 / w, 166 / h);
    return rect(x, y, 242, 180, index % 2 ? '#a99c86' : '#ecdbb9')
      + place(x + (242 - w * scale) / 2, y + (180 - h * scale) / 2, scale, art)
      + label(x + 6, y + 204, id);
  }).join('');
  return svg([0, 0, 1048, 955], rect(0, 0, 1048, 955, '#f7ebd6')
    + label(20, 29, 'Wheatbelt, 1932 · Reconstituição ilustrada', 23)
    + label(20, 52, 'Duas primeiras linhas: lote 010 · Duas últimas: lote 013') + tiles, 1);
}

function sceneSheet() {
  const panels = concepts.map(({ title, layers }, index) => {
    const x = 20 + 380 * index;
    const composition = layers.map(([id, x, y, scale]) => {
      const { anchor, art } = artById.get(id);
      return place(x - anchor[0] * scale, y - anchor[1] * scale, scale, art);
    }).join('');
    return place(x, 68, 2 / 3, composition) + label(x, 736, title, 21);
  }).join('');
  return svg([0, 0, 1160, 762], rect(0, 0, 1160, 762, '#f7ebd6')
    + label(20, 36, 'Wheatbelt, 1932 · Reconstituição ilustrada', 24) + panels, 1);
}

function readBaseline(ffmpeg) {
  const bytes = readFileSync(join(baseline, 'manifest.json'));
  assert.equal(hash(bytes), baselineHash, 'Baseline 010 SHA-256');
  const manifest = JSON.parse(bytes);
  verifyHistory(baseline, manifest, ffmpeg);
  return manifest;
}

function expectedOrigins(prior) {
  return Object.fromEntries([...artById.keys()].map(id => [id, {
    origin: prior.assets.some(asset => asset.id === id) ? prior.provenance.origin : newOrigin,
    license: provenance.license,
    media,
  }]));
}

export function verify(root, prior, ffmpeg) {
  root = realpathSync(root);
  const read = file => readFileSync(containedFile(root, file));
  const manifest = JSON.parse(read('manifest.json'));
  assert.deepEqual([manifest.schema_version, manifest.status, manifest.review, manifest.provenance],
    [1, 'candidate', 'pending', provenance]);
  assert.deepEqual(manifest.baseline, { batch: '010', manifest_sha256: baselineHash });
  assert.deepEqual(manifest.asset_provenance, expectedOrigins(prior));
  assert.deepEqual(manifest.assets.map(asset => asset.id), [...artById.keys()]);
  assert.deepEqual(manifest.assets.slice(0, prior.assets.length), prior.assets);
  const stats = {};
  for (const asset of manifest.assets) {
    const { role, size, anchor } = artById.get(asset.id);
    const [width, height] = size.map(value => value * 2);
    assert.deepEqual([asset.role, asset.anchor], [role, anchor.map(value => value * 2)]);
    assert.ok(asset.anchor.every((value, axis) => value >= 0 && value < [width, height][axis]));
    assert.deepEqual(asset.png, record(root, `sprites/${asset.id}.png`, width, height));
    assert.deepEqual(asset.svg, record(root, `sprite-svg/${asset.id}.svg`, width, height));
    const vector = read(asset.svg.path).toString('utf8');
    assert.ok(vector.includes(`width="${width}" height="${height}" viewBox="0 0 ${size.join(' ')}"`), asset.id);
    const raw = decode(root, asset.png, ffmpeg);
    const { box, partial } = bounds(raw, width, height);
    if (role === 'background') assert.deepEqual(box, [0, 0, width - 1, height - 1]);
    else {
      assert.ok(raw[3] === 0 && partial > 0 && box[2] > box[0], asset.id);
      if (anchor[1] > 0) {
        assert.ok(box[0] > 0 && box[1] > 0 && box[2] < width - 1 && box[3] < height - 1, asset.id);
        assert.ok(Math.abs(asset.anchor[1] - box[3]) <= 24, asset.id + ' ground alignment');
      }
    }
    stats[asset.id] = { box, partial };
  }
  const sheets = { 'contact-sheet': [1048, 955], 'scene-concepts': [1160, 762] };
  assert.deepEqual(Object.keys(manifest.proofs), Object.keys(sheets));
  for (const [id, [width, height]] of Object.entries(sheets)) {
    const { png, svg } = manifest.proofs[id];
    assert.deepEqual(png, record(root, id + '.png', width, height));
    assert.deepEqual(svg, record(root, 'proof-svg/' + id + '.svg', width, height));
    decode(root, png, ffmpeg);
  }
  assert.deepEqual(JSON.parse(read('scene-concepts.json')), concepts);
  console.log(JSON.stringify({ assets: stats, sheets, manifest_sha256: hash(read('manifest.json')) }));
  return manifest;
}

async function build(prior, ffmpeg, sharp) {
  const root = beginPackage(target);
  console.log('Working directory:', root);
  for (const folder of ['sprites', 'sprite-svg', 'proof-svg']) mkdirSync(join(root, folder));
  for (const { id, size, art } of additions) {
    writeFileSync(join(root, 'sprite-svg', id + '.svg'), svg([0, 0, ...size], art));
  }
  writeFileSync(join(root, 'proof-svg/contact-sheet.svg'), contactSheet());
  writeFileSync(join(root, 'proof-svg/scene-concepts.svg'), sceneSheet());
  for (const { id } of additions) {
    await sharp(join(root, 'sprite-svg', id + '.svg')).ensureAlpha().png().toFile(join(root, 'sprites', id + '.png'));
  }
  for (const id of ['contact-sheet', 'scene-concepts']) {
    await sharp(join(root, 'proof-svg', id + '.svg')).ensureAlpha().png().toFile(join(root, id + '.png'));
  }
  for (const { png, svg } of prior.assets) {
    for (const entry of [png, svg]) copyFileSync(containedFile(realpathSync(baseline), entry.path), join(root, entry.path));
  }
  const json = (file, data) => writeFileSync(join(root, file), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  const proof = (id, w, h) => ({ png: record(root, id + '.png', w, h), svg: record(root, 'proof-svg/' + id + '.svg', w, h) });
  json('scene-concepts.json', concepts);
  json('manifest.json', {
    schema_version: 1, status: 'candidate', review: 'pending', provenance,
    coordinates: prior.coordinates,
    baseline: { batch: '010', manifest_sha256: baselineHash },
    asset_provenance: expectedOrigins(prior),
    assets: [...prior.assets, ...additions.map(({ id, role, size, anchor }) => {
      const dimensions = size.map(value => value * 2);
      return { id, role, anchor: anchor.map(value => value * 2),
        png: record(root, `sprites/${id}.png`, ...dimensions),
        svg: record(root, `sprite-svg/${id}.svg`, ...dimensions) };
    })],
    proofs: {
      'contact-sheet': proof('contact-sheet', 1048, 955),
      'scene-concepts': proof('scene-concepts', 1160, 762),
    },
  });
  verify(root, prior, ffmpeg);
  renameSync(root, target);
}

const [mode, ffmpeg, sharpPath] = process.argv.slice(2);
assert.ok(['build', 'verify'].includes(mode) && ffmpeg, 'Usage: node build.mjs <build|verify> <ffmpeg.exe> [absolute-sharp-module]');
const prior = readBaseline(ffmpeg);
if (mode === 'build') {
  assert.ok(sharpPath, 'Pass the path to an installed Sharp module');
  await build(prior, ffmpeg, createRequire(import.meta.url)(sharpPath));
}
else verify(target, prior, ffmpeg);
