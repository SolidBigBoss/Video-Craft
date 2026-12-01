import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { hyperframes } from '../../engines/adapters/hyperframes.mjs';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { buildTimeline } from '../../orchestrator/editorial-timeline.mjs';

const [packagePath, output, sharpPath, episode = 'art-batch-013'] = process.argv.slice(2);
assert.ok(packagePath && output && sharpPath, 'Usage: node proof.mjs ART_ROOT NEW_PROOF_ROOT ABSOLUTE_SHARP_MODULE [EPISODE_ID]');
const art = realpathSync(packagePath);
const root = resolve(output);
assert.equal(realpathSync(dirname(root)), dirname(root), 'Proof parent redirects');
const sharp = createRequire(import.meta.url)(sharpPath);
const read = file => readFileSync(containedFile(art, file));
const manifest = JSON.parse(read('manifest.json'));
assert.equal(manifest.schema_version, 1);
const concepts = JSON.parse(read('scene-concepts.json'));
const artById = new Map(manifest.assets.map(asset => [asset.id, asset]));
assert.equal(artById.size, manifest.assets.length, 'Duplicate art asset');
mkdirSync(root);
mkdirSync(join(root, 'assets'));
const write = (file, bytes) => writeFileSync(join(root, file), bytes, { flag: 'wx' });
const json = (file, data) => write(file, JSON.stringify(data, null, 2) + '\n');
const assets = manifest.assets.map(({ id, png }) => {
  assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const path = 'assets/' + id + '.png';
  const bytes = read(png.path);
  assert.equal(hash(bytes), png.sha256, id);
  write(path, bytes);
  const { origin, license } = manifest.asset_provenance[id];
  return { id, path, type: 'image', format: 'png', sha256: png.sha256, origin, license };
});

const sampleRate = 48000;
const samples = sampleRate * concepts.length;
const timing = Buffer.alloc(44 + 2 * samples);
timing.write('RIFF');
timing.writeUInt32LE(timing.length - 8, 4);
timing.write('WAVEfmt ', 8);
timing.writeUInt32LE(16, 16);
timing.writeUInt16LE(1, 20);
timing.writeUInt16LE(1, 22);
timing.writeUInt32LE(sampleRate, 24);
timing.writeUInt32LE(sampleRate * 2, 28);
timing.writeUInt16LE(2, 32);
timing.writeUInt16LE(16, 34);
timing.write('data', 36);
timing.writeUInt32LE(samples * 2, 40);
const timingId = 'draft-timing-only';
write('assets/clock.wav', timing);
assets.push({ id: timingId, type: 'audio', format: 'wav', path: 'assets/clock.wav', sha256: hash(timing),
  origin: 'Relógio PCM mudo para prova interna', license: 'Uso interno' });

const shots = concepts.map(({ id, layers }, index) => ({
  id, end_sample: sampleRate * (index + 1), actions: [],
  camera: { position: { x: 0, y: 0 }, zoom: 1 },
  layers: layers.map(([asset, x, y, scale], z) => {
    const { png: { width, height }, anchor } = artById.get(asset);
    return { id: 'layer-' + z, asset, z, position: { x: 2 * x, y: 2 * y }, size: { width, height },
      anchor: { x: anchor[0] / width, y: anchor[1] / height }, scale, rotation: 0, opacity: 1 };
  }),
}));
const storyboard = {
  schema_version: 'editorial-1', project: 'video-craft', episode, version: '1.0.0',
  status: 'draft', dimensions: { width: 1080, height: 1920 }, fps: { numerator: 30, denominator: 1 },
  locale: 'pt-BR', style_profile: { id: 'historical-illustration', version: '1.0.0' },
  engine_profile: { id: 'static-composition', version: '1.0.0' },
  requires: ['image', 'cut', 'camera', 'transform', 'audio'], timing_audio: timingId,
  placeholder_assets: [timingId], assets, actions: [], scenes: [{ id: 'wheatbelt', shots }], audio: [], captions: [],
};
const timeline = buildTimeline(storyboard, root);
assert.equal(timeline.duration_frames, concepts.length * storyboard.fps.numerator);
const altered = structuredClone(storyboard);
altered.assets[0].sha256 = '0'.repeat(64);
assert.throws(() => buildTimeline(altered, root), /Empty or changed asset/);
altered.assets[0] = { ...assets[0], path: '../escape.png' };
assert.throws(() => buildTimeline(altered, root), /path|escape|outside/i);
json('storyboard.json', storyboard);
json('timeline.json', timeline);
const compiled = hyperframes.compile(timeline, root, join(root, 'hyperframes'));
assert.equal(compiled.status, 'compiled');

const byId = new Map(assets.map(asset => [asset.id, asset]));
const stills = [];
for (const shot of timeline.scenes[0].shots) {
  // This proof handles the unrotated, fixed-camera shots defined above.
  assert.deepEqual(shot.camera, { position: { x: 0, y: 0 }, zoom: 1 });
  const layers = shot.layers.toSorted((a, b) => a.z - b.z).map(layer => {
    const { position, size, anchor, scale } = layer;
    assert.deepEqual([layer.rotation, layer.opacity], [0, 1]);
    const png = readFileSync(containedFile(root, byId.get(layer.asset).path));
    const width = size.width * scale;
    const height = size.height * scale;
    return `<image x="${position.x - width * anchor.x}" y="${position.y - height * anchor.y}"
      width="${width}" height="${height}" xlink:href="data:image/png;base64,${png.toString('base64')}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
    width="360" height="640" viewBox="0 0 1080 1920">${layers.join('')}</svg>`;
  const path = shot.id + '.png';
  const png = await sharp(Buffer.from(svg)).ensureAlpha().png().toBuffer();
  const { width, height, hasAlpha } = await sharp(png).metadata();
  assert.deepEqual([width, height, hasAlpha], [360, 640, true]);
  write(path, png);
  stills.push({ path, width, height, sha256: hash(png) });
}
const evidence = { status: 'draft', frames: timeline.duration_frames, compile: compiled.status, stills };
json('evidence.json', evidence);
console.log(JSON.stringify(evidence));
