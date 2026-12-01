import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cueManifest, readJson, validatePlan } from '../engines/rubber-hose/contract.mjs';

const require = createRequire(import.meta.url);
const { motion, stride, squashStretch } = require('../engines/rubber-hose/motion.js');
const engine = new URL('../engines/rubber-hose/', import.meta.url);
const fixture = () => readJson(new URL('pilot-005.json', engine));

test('scene and character contract supports an optional narrator and emits frame-aligned seconds', () => {
  const plan = fixture();
  delete plan.scenes[0].narrator;
  assert.equal(validatePlan(plan), plan);
  const cues = cueManifest(plan);
  assert.equal(cues.scenes[0].narrator, null);
  assert.equal(cues.scenes[0].seconds, 8);
  assert.equal(cues.scenes[0].cues[2].peak_seconds, 166 / 30);
});

test('reject malformed plans, traversal IDs, unknown rigs and invalid cues', () => {
  for (const change of [
    p => { p.characters.host.rig = '../../asset.js'; },
    p => { p.scenes[0].id = '../x'; },
    p => { p.scenes[0].narrator = 'constructor'; },
    p => { p.scenes[0].cues[0].peak_frame = 84; },
    p => { p.scenes[0].cues[1].start_frame = 82; },
    p => { p.scenes[0].cues.push(null); },
    p => { p.scenes.push(p.scenes[0]); },
    p => { p.schema_version = 2; },
  ]) {
    const plan = fixture();
    change(plan);
    assert.throws(() => validatePlan(plan));
  }
});

test('poses are deterministic, articulated and bounded', () => {
  const [scene] = fixture().scenes;
  assert.ok(motion(scene, 42).travel > motion(scene, 0).travel);
  assert.ok(motion(scene, 110).face.surprise > .9);
  assert.ok(motion(scene, 100).scale.sy < 1);
  assert.ok(motion(scene, 166).hands[1][1] < -230);
  assert.ok(motion(scene, 216).face.blink > .9);
  assert.ok(motion(scene, 239).face.blink < .1);
  assert.deepEqual(motion(scene, 166), motion(scene, 166));
  assert.equal(stride(0).x, stride(1).x);
  assert.equal(squashStretch(5).sy, 1.16);
});

test('real multi-scene Windows encode, decode, contact sheet, SHA-256 and isolated destination',
  {skip: 'Retired unsigned Windows rasterizer; use static-ffmpeg integration tests'}, () => {
    const outputs = new URL('../logs/tests/', import.meta.url);
    mkdirSync(outputs, {recursive: true});
    const run = mkdtempSync(join(fileURLToPath(outputs), 'pilot-005-smoke-'));
    const plan = fixture();
    plan.scenes = [
      {id: 'with-host', frames: 4, cues: [], narrator: 'host'},
      {id: 'without-host', frames: 7, cues: []},
    ];
    const input = join(run, 'plan.json');
    const output = join(run, 'output');
    const render = fileURLToPath(new URL('render.mjs', engine));
    const launch = dest => spawnSync(process.execPath, [render, input, dest], {encoding: 'utf8', timeout: 120000});
    writeFileSync(input, JSON.stringify(plan));
    const result = launch(output);
    assert.equal(result.status, 0, result.stderr);
    const evidence = readJson(join(output, 'evidence.json'));
    assert.equal(evidence.frames, 11);
    assert.equal(evidence.editorial_qa, 'pending');
    assert.deepEqual(evidence.board_frames, [0, 4, 10]);
    for (const {path, sha256} of evidence.artifacts) {
      const bytes = readFileSync(join(output, path));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256);
    }
    const before = readFileSync(join(output, 'evidence.json'));
    assert.notEqual(launch(output).status, 0);
    assert.deepEqual(readFileSync(join(output, 'evidence.json')), before);
    plan.scenes[0].narrator = 'unknown';
    writeFileSync(input, JSON.stringify(plan));
    const invalid = join(run, 'invalid');
    assert.notEqual(launch(invalid).status, 0);
    assert.equal(existsSync(invalid), false);
  });

test('retired Windows rasterizer fails before creating a project or launching a binary', () => {
  const outputs = new URL('../logs/tests/', import.meta.url);
  mkdirSync(outputs, {recursive: true});
  const root = mkdtempSync(join(fileURLToPath(outputs), 'retired-rasterizer-'));
  const input = join(root, 'plan.json');
  const output = join(root, 'output');
  writeFileSync(input, JSON.stringify(fixture()));
  const render = fileURLToPath(new URL('render.mjs', engine));
  const result = spawnSync(process.execPath, [render, input, output], {encoding:'utf8', timeout:10000});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Legacy Windows rasterizer retired/);
  assert.equal(existsSync(output), false);
});
