import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { build, encode, importSource, outputRoot } from './rig.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const width = 6;
const height = 4;
const original = Buffer.from([210, 87, 23, 204]);
const gray = value => [value, value, value, 255];
const sourcePixels = Buffer.concat(Array.from({ length: width * height }, () => original));
const source = encode(sourcePixels, width, height);
const maskPixels = Buffer.from([0, 0, 0, 0, 255, 128, 0, 255, 255].flatMap(gray));
const mask = encode(maskPixels, 3, 3);
const sprite = {
  id: 'fixture-mouth', part: 'mouth', view: 'front', expression: 'sample',
  rect: [2, 1, 3, 3], anchor: [0.5, 0.75], mask_sha256: hash(mask),
};
const selection = {
  version: 1, source_sha256: hash(source), sprites: [sprite],
  poses: [{ id: 'fixture-pose', sprites: [sprite.id] }],
  visemes: [{ id: 'fixture-viseme', sprites: [sprite.id] }],
};
const buildFixture = (overrides = {}, readMask = () => mask) => build(source, { ...selection, ...overrides }, readMask, true);

test('fixture is rejected as official; malformed and stale inputs fail', () => {
  assert.throws(() => importSource(source), /SHA-256/);
  assert.throws(() => importSource(Buffer.alloc(33), true), /PNG inválido/);
  assert.throws(() => buildFixture({ source_sha256: 'stale' }), /Seleção incompatível/);
  assert.throws(() => buildFixture({}, () => Buffer.alloc(0)), /SHA-256 da máscara/);
});

test('RGBA retains source RGB and multiplies alpha; manifest and sheet are reproducible', () => {
  const files = buildFixture();
  assert.deepEqual(files, buildFixture());
  const manifest = JSON.parse(files.get('manifest.json'));
  assert.equal(manifest.status, 'fixture');
  assert.equal(manifest.source_kind, 'synthetic_fixture');
  assert.deepEqual(manifest.canvas, { width, height });
  assert.deepEqual(manifest.poses, selection.poses);
  assert.deepEqual(manifest.visemes, selection.visemes);
  const entry = manifest.sprites[0];
  assert.deepEqual(entry.anchor, sprite.anchor);
  assert.deepEqual(entry.alpha, { visible: 4, translucent: 4, boundary: 4, touches_crop: true });
  const expected = Buffer.from([0, 0, 0, 0, 204, 102, 0, 204, 204]
    .flatMap(alpha => alpha ? [210, 87, 23, alpha] : [0, 0, 0, 0]));
  assert.deepEqual(files.get(entry.path), encode(expected, 3, 3));
  assert.equal(entry.sha256, hash(files.get(entry.path)));
  assert.equal(manifest.contact_sheet.sha256, hash(files.get('contact.png')));
});

test('crops, pivots, IDs and pose/viseme references are validated', () => {
  for (const [change, error] of [
    [{ rect: [5, 0, 3, 3] }, /Crop fora/], [{ anchor: [2, 0] }, /Pivô/],
    [{ id: '../outside' }, /ID inválido/], [{ id: 'con' }, /ID inválido/],
  ]) assert.throws(() => buildFixture({ sprites: [{ ...sprite, ...change }] }), error);
  assert.throws(() => buildFixture({ sprites: [sprite, sprite] }), /duplicado/);
  assert.throws(() => buildFixture({ poses: [{ id: 'pose', sprites: ['missing'] }] }), /Referência/);
  assert.throws(() => buildFixture({ sprites: [{ ...sprite, part: 'nose' }] }), /Referência/);
});

test('masks require matching dimensions, opaque neutral gray and useful transparency', () => {
  function checkMask(image, message) {
    assert.throws(() => buildFixture({ sprites: [{ ...sprite, mask_sha256: hash(image) }] }, () => image), message);
  }
  checkMask(source, /Dimensões/);
  const colored = Buffer.from(maskPixels);
  colored[1] = 3;
  checkMask(encode(colored, 3, 3), /cinza neutro/);
  checkMask(encode(Buffer.from(Array.from({ length: 9 }, () => gray(0)).flat()), 3, 3), /transparência/);
  checkMask(encode(Buffer.alloc(36, 255), 3, 3), /transparência/);
});

const root = outputRoot();
const inputs = mkdtempSync(join(root, 'fixture-inputs-'));
const packageId = 'fixture-' + hash(Buffer.from(inputs)).slice(0, 12);
const folder = join(root, packageId);
const sourceFile = join(inputs, 'synthetic-source.png');
const selectionFile = join(inputs, 'selection.json');
const cli = fileURLToPath(new URL('./rig.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const invoke = command => run(command, packageId, selectionFile, sourceFile);

after(() => {
  if (process.env.RIG_KEEP_FIXTURE === '1') return;
  for (const path of [inputs, folder]) rmSync(path, { recursive: true, force: true });
});

test('CLI writes and verifies local fixture; tampering, traversal and overwrite fail', t => {
  mkdirSync(join(inputs, 'masks'));
  writeFileSync(sourceFile, source);
  writeFileSync(selectionFile, JSON.stringify(selection));
  writeFileSync(join(inputs, 'masks', sprite.id + '.png'), mask);
  assert.equal(run('build', '../escape', selectionFile, sourceFile).status, 1);
  const result = invoke('build');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(invoke('verify').status, 0);
  assert.equal(invoke('build').status, 1);
  const manifestPath = join(folder, 'manifest.json');
  const saved = readFileSync(manifestPath);
  const asset = join(folder, 'sprites', sprite.id + '.png');
  const savedAsset = readFileSync(asset);
  try {
    writeFileSync(asset, 'tampered sprite');
    assert.match(invoke('verify').stderr, /Pacote divergente: sprites/);
    writeFileSync(manifestPath, '{}');
    writeFileSync(asset, savedAsset);
    assert.match(invoke('verify').stderr, /Pacote divergente: manifest/);
  } finally {
    writeFileSync(asset, savedAsset);
    writeFileSync(manifestPath, saved);
  }
  const review = join(folder, 'visual-review.json');
  try {
    writeFileSync(review, '{}');
    assert.match(invoke('verify').stderr, /Recibo de revisão inválido/);
  } finally {
    rmSync(review);
  }
  const verified = invoke('verify');
  assert.equal(verified.status, 0, verified.stderr);
  t.diagnostic(verified.stdout.trim());
  t.diagnostic('Inputs: ' + inputs);
});
