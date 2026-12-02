import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { loadAssets } from '../art_batch_015/build.mjs';
import { cropFor, project, renderFrame } from './build.mjs';
import { cameraCases, factors, pan, plate, safe, viewport } from './scenes.mjs';

test('camera supports signed 8% pan at identity and rejects invalid transforms', () => {
  const transforms = Object.keys(factors).map(group => cropFor({ zoom: 1, x: 0, y: 0 }, group));
  for (const transform of transforms) {
    assert.deepEqual(transform.crop, { left: 100, top: 160, ...viewport });
    assert.deepEqual(project(plate.offset, transform), [0, 0]);
  }
  for (const group of Object.keys(factors)) {
    for (const camera of cameraCases) {
      const { resized, crop } = cropFor(camera, group);
      assert.ok(crop.left >= 0 && crop.left + viewport.width <= resized[0]);
      assert.ok(crop.top >= 0 && crop.top + viewport.height <= resized[1]);
    }
    assert.throws(() => cropFor({ zoom: 1, x: pan[0] + 1, y: 0 }, group), /envelope/);
    assert.throws(() => cropFor({ zoom: 1.081, x: 0, y: 0 }, group), /envelope/);
    assert.throws(() => cropFor({ zoom: .99, x: 0, y: 0 }, group), /envelope/);
    assert.throws(() => cropFor({ zoom: 1, x: NaN, y: 0 }, group), /envelope/);
  }
});

function alphaBounds(data, width, height) {
  let left = width;
  let top = height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 32) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  assert.ok(right > left && bottom > top);
  return [[left, top], [right, bottom]];
}

function sourcePoint(layer, [x, y]) {
  return [layer.box.left + x * layer.scale[0], layer.box.top + y * layer.scale[1]];
}

const { VC_ART_016_ROOT: output, VC_ART_016_SHARP: sharpModule } = process.env;
test('separation and mobile proofs preserve raster coverage, silhouette bounds and planted contacts', {
  skip: !output || !sharpModule,
}, async () => {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  const assets = await loadAssets(sharp, realpathSync('tools/outputs/art-batch-014/history-candidate'));
  const root = realpathSync(output);
  const read = path => readFileSync(containedFile(root, path));
  const verify = ({ path, sha256 }) => {
    const buffer = read(path);
    assert.equal(hash(buffer), sha256, path);
    return buffer;
  };
  const manifest = JSON.parse(read('layer-manifest.json'));
  assert.equal(manifest.source.verified_assets, 19);
  assert.equal(manifest.human_review, 'pending');
  assert.deepEqual(manifest.z_order, Object.keys(factors));
  assert.deepEqual(manifest.safe_areas_ltrb, safe);
  assert.deepEqual(manifest.scenes.map(scene => scene.id), ['wheat-gap', 'damaged-wheat', 'birds-scatter']);
  assert.throws(() => verify({ path: '../art-batch-015/concept-manifest.json' }), /path|relative/i);
  assert.throws(() => verify({ ...manifest.evidence.concepts, sha256: '0'.repeat(64) }), /scene-concepts/);
  for (const file of Object.values(manifest.evidence)) await sharp(verify(file)).raw().toBuffer();

  for (const scene of manifest.scenes) {
    const plates = {};
    for (const [group, file] of Object.entries(scene.planes)) {
      plates[group] = verify(file);
      const { width, height, channels } = await sharp(plates[group]).metadata();
      assert.deepEqual([width, height, channels], [plate.width, plate.height, 4]);
      const alpha = (await sharp(plates[group]).stats()).channels[3];
      assert.equal(alpha.max, 255);
      assert.equal(alpha.min, group === 'background' ? 255 : 0);
      for (const layer of file.layers) assert.equal(layer.source_sha256, assets.get(layer.id).png.sha256);
    }
    const ground = scene.planes.middle.layers[0];
    const groundAlpha = await sharp(assets.get(ground.id).bytes).raw().toBuffer();
    const subjects = scene.planes.middle.layers.filter(layer => /^(emu-|wheat-damage)/.test(layer.id));
    const silhouettes = await Promise.all(subjects.map(async layer => {
      const asset = assets.get(layer.id);
      return alphaBounds(await sharp(asset.bytes).raw().toBuffer(), asset.png.width, asset.png.height)
        .map(point => sourcePoint(layer, point));
    }));
    const foreground = await sharp(plates.foreground).raw().toBuffer();
    for (const contact of scene.contacts) {
      const layer = scene.planes.middle.layers[contact.layer];
      const sourceAsset = assets.get(layer.id);
      const sourcePixels = await sharp(sourceAsset.bytes).raw().toBuffer();
      const [sx, sy] = contact.source;
      assert.ok(sourcePixels[4 * (sy * sourceAsset.png.width + sx) + 3] > 127, layer.id + ' toe');
      assert.deepEqual(contact.plate, sourcePoint(layer, contact.source));
      assert.equal(contact.support, 'middle');
      const [gx, gy] = contact.plate.map((coordinate, axis) =>
        Math.round((coordinate - ground.box[axis === 0 ? 'left' : 'top']) / ground.scale[axis]));
      assert.equal(groundAlpha[4 * (gy * assets.get(ground.id).png.width + gx) + 3], 255, layer.id + ' soil');
    }

    assert.deepEqual(scene.frames.map(frame => frame.camera), cameraCases);
    for (const { camera, transforms, clean, mobile, contacts } of scene.frames) {
      for (const group of Object.keys(factors)) assert.deepEqual(transforms[group], cropFor(camera, group));
      for (const bounds of silhouettes) {
        const [[left, top], [right, bottom]] = bounds.map(p => project(p, transforms.middle));
        assert.ok(left >= 0 && top >= safe.disclosure[3] && right < viewport.width && bottom < safe.caption[1],
          JSON.stringify({ scene: scene.id, camera: camera.id, left, top, right, bottom }));
      }
      for (const [index, contact] of scene.contacts.entries()) {
        const [x, y] = project(contact.plate, transforms.middle);
        assert.deepEqual(contacts[index], [x, y]);
        assert.ok(x >= safe.action[0] && x < safe.action[2] && y >= safe.action[1] && y < safe.action[3]);
        const { resized, crop } = transforms.foreground;
        const px = Math.round((x + crop.left) * plate.width / resized[0]);
        const py = Math.round((y + crop.top) * plate.height / resized[1]);
        assert.ok(foreground[4 * (py * plate.width + px) + 3] < 32, scene.id + ' unobscured support');
      }
      const bytes = verify(clean);
      assert.equal(hash(await renderFrame(sharp, plates, transforms)), clean.sha256);
      const { info, data } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height, info.channels], [1080, 1920, 4]);
      for (const y of [0, 960, 1919]) {
        for (let x = 0; x < info.width; x++) {
          const pixel = 4 * (y * info.width + x);
          assert.equal(data[pixel + 3], 255);
          if (y === 0) assert.ok(data[pixel] + data[pixel + 1] + data[pixel + 2] > 90);
        }
      }
      const preview = await sharp(verify(mobile)).raw().toBuffer({ resolveWithObject: true });
      assert.deepEqual([preview.info.width, preview.info.height], [360, 640]);
    }
  }
});
