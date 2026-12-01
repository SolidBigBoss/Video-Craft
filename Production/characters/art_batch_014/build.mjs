import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { bounds, beginPackage, decode, record } from '../art_batch_010/build.mjs';
import { svg } from '../limited_art/art.mjs';
import { containedFile, hash, repo } from '../../engines/limited-animation/contract.mjs';
import { additions, concepts } from './art.mjs';

const [mode, output, ffmpeg, sharpPath] = process.argv.slice(2);
assert.ok(['build', 'verify'].includes(mode) && output && ffmpeg,
  'Usage: node build.mjs <build|verify> OUTPUT FFMPEG [SHARP_MODULE]');
const target = resolve(output);
const baseline = realpathSync(join(repo, 'tools/art-batch-013/history-candidate'));
const read = (root, file) => readFileSync(containedFile(root, file));
const baseBytes = read(baseline, 'manifest.json');
const baselineHash = '11945e5904075563a47269ca8c24faf396cb60b7e96c883dd17cfc37aa3fe8b5';
assert.equal(hash(baseBytes), baselineHash, '013 manifest');
const prior = JSON.parse(baseBytes);
assert.equal(prior.assets.length, 16);
const writeJson = (root, file, data) =>
  writeFileSync(join(root, file), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });

const media = 'Stylized illustration for historical reconstruction';
const license = prior.provenance.license;
const sources = {
  wheatbelt: {
    url: 'https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past',
    consulted: '2026-12-01', use: 'Western Australian wheat farming and crop damage context',
  },
  attire: {
    url: 'https://www.awm.gov.au/articles/encyclopedia/slouch/army',
    consulted: '2026-12-01', use: 'General Australian Army hat profile across periods',
  },
};

function vector({ size, art }) {
  return Buffer.from(svg([0, 0, ...size], art));
}

function describe(root) {
  const entries = additions.map(({ id, role, size, anchor }) => ({
    id, role, anchor: anchor.map(n => 2 * n), ground: 2 * anchor[1],
    png: record(root, 'sprites/' + id + '.png', ...size.map(n => 2 * n)),
    svg: record(root, 'sprite-svg/' + id + '.svg', ...size.map(n => 2 * n)),
  }));
  const assetProvenance = { ...prior.asset_provenance };
  for (const { id, role } of entries) {
    assetProvenance[id] = {
      origin: 'Original vector artwork authored in Production/characters/art_batch_014/art.mjs',
      license, media, references: role === 'person' ? ['attire', 'wheatbelt'] : ['wheatbelt'],
    };
  }
  return {
    schema_version: 1, status: 'candidate', review: 'pending',
    provenance: { origin: 'Original Video Craft artwork, batches 010, 013 and 014', license, media },
    coordinates: prior.coordinates,
    baseline: { batch: '013', manifest_sha256: baselineHash },
    references: sources,
    asset_provenance: assetProvenance,
    assets: [...prior.assets, ...entries],
  };
}

function verify(root) {
  const bytes = read(root, 'manifest.json');
  const manifest = JSON.parse(bytes);
  assert.deepEqual(manifest, describe(root), 'Manifest records');
  const byId = new Map(manifest.assets.map(asset => [asset.id, asset]));
  assert.equal(byId.size, 19);
  for (const asset of prior.assets) {
    for (const entry of [asset.png, asset.svg]) {
      const original = read(baseline, entry.path);
      assert.equal(hash(original), entry.sha256);
      assert.ok(original.equals(read(root, entry.path)), entry.path + ' preserved bytes');
    }
  }
  const alpha = {};
  for (const asset of manifest.assets) {
    const { width, height } = asset.png;
    const raw = decode(root, asset.png, ffmpeg);
    assert.ok(asset.anchor.every((n, i) => Number.isInteger(n) && n >= 0 && n < [width, height][i]));
    if (!Object.hasOwn(asset, 'ground')) continue;
    assert.deepEqual(read(root, asset.svg.path), vector(additions.find(item => item.id === asset.id)));
    const { box, partial } = bounds(raw, width, height);
    assert.ok(partial && box[0] > 0 && box[1] > 0 && box[2] < width - 1 && box[3] < height - 1, asset.id);
    assert.ok(Math.abs(box[3] - asset.ground) <= 12, asset.id + ' ground: ' + box[3]);
    alpha[asset.id] = box;
  }
  assert.deepEqual(JSON.parse(read(root, 'scene-concepts.json')), concepts);
  for (const { layers } of concepts) {
    for (const [id, x, y, scale] of layers) {
      assert.ok(byId.has(id) && [x, y, scale].every(Number.isFinite) && scale > 0);
    }
  }
  console.log(JSON.stringify({ assets: byId.size, preserved_files: 32, alpha, manifest_sha256: hash(bytes) }));
}

if (mode === 'build') {
  assert.ok(sharpPath, 'Pass the installed Sharp module');
  const sharp = createRequire(import.meta.url)(resolve(sharpPath));
  assert.deepEqual([sharp.versions.sharp, sharp.versions.rsvg], ['0.35.6', '2.63.4']);
  const root = beginPackage(target);
  for (const folder of ['sprites', 'sprite-svg']) mkdirSync(join(root, folder));
  for (const { png, svg } of prior.assets) {
    for (const entry of [png, svg]) copyFileSync(containedFile(baseline, entry.path), join(root, entry.path));
  }
  for (const addition of additions) {
    const bytes = vector(addition);
    writeFileSync(join(root, 'sprite-svg', addition.id + '.svg'), bytes, { flag: 'wx' });
    await sharp(bytes).ensureAlpha().png().toFile(join(root, 'sprites', addition.id + '.png'));
  }
  writeJson(root, 'scene-concepts.json', concepts);
  writeJson(root, 'manifest.json', describe(root));
  verify(root);
  renameSync(root, target);
} else {
  verify(realpathSync(target));
}
