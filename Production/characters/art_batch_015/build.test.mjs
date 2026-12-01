import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { loadAssets, placement } from './build.mjs';
import { caption, concepts } from './concepts.mjs';

test('anchor placement rounds then clips without altering the scale', () => {
  const asset = { png: { width: 200, height: 400 }, anchor: [100, 380] };
  assert.deepEqual(placement(asset, 80, 1910, 1.5), {
    left: -70, top: 1340, width: 300, height: 600,
    crop: { left: 70, top: 0, width: 230, height: 580 },
  });
  assert.throws(() => placement(asset, -500, 0, 1), /outside canvas/);
  assert.throws(() => placement(asset, 0, 0, 0), /Invalid layer/);
  assert.throws(() => placement(undefined, 0, 0, 1), /Invalid layer/);
});

const { VC_ART_015_ROOT: output, VC_ART_015_SHARP: sharpModule } = process.env;
test('handoff binds five proofs to the verified source, geometry and caption reserve', {
  skip: !output || !sharpModule,
}, async () => {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  const input = realpathSync('tools/outputs/art-batch-014/history-candidate');
  const assets = await loadAssets(sharp, input);
  await assert.rejects(loadAssets(sharp, output), /ENOENT/);
  const root = realpathSync(output);
  const read = path => readFileSync(containedFile(root, path));
  const manifest = JSON.parse(read('concept-manifest.json'));
  assert.equal(manifest.source.manifest_sha256, hash(readFileSync(containedFile(input, 'manifest.json'))));
  assert.equal(manifest.source.verified_assets, 19);
  assert.equal(manifest.shots.length, 5);
  assert.deepEqual(manifest.shots.map(shot => shot.id), concepts.map(concept => concept.id));
  for (const [i, shot] of manifest.shots.entries()) {
    assert.ok(shot.focal[1] < caption.y);
    assert.deepEqual(shot.layers, concepts[i].layers.map(([id, x, y, scale]) => {
      const asset = assets.get(id);
      return { id, x, y, scale, png_sha256: asset.png.sha256, ...placement(asset, x, y, scale) };
    }));
    for (const file of Object.values(shot.files)) {
      const bytes = read(file.path);
      assert.equal(hash(bytes), file.sha256);
      const { width, height, channels } = await sharp(bytes).metadata();
      assert.deepEqual([width, height, channels], [1080, 1920, 4]);
      assert.equal((await sharp(bytes).stats()).channels[3].min, 255);
    }
    assert.notEqual(shot.files.clean.sha256, shot.files.captioned.sha256);
  }
  const sheet = read(manifest.sheet.path);
  assert.equal(hash(sheet), manifest.sheet.sha256);
  const { width, height } = await sharp(sheet).metadata();
  assert.deepEqual([width, height], [1348, 554]);
});
