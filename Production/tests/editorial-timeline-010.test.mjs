import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {readJson, sha256, validateScene} from '../contracts/scene-timeline.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';
import {prepareEmusAssets} from '../orchestrator/fixtures/emus-editorial-assets.mjs';

const source = new URL('../orchestrator/fixtures/emus-editorial.json', import.meta.url);
const cli = fileURLToPath(new URL('../orchestrator/editorial-timeline.mjs', import.meta.url));
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'vc-editorial-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  prepareEmusAssets(root);
  return {root, plan: readJson(source)};
}

test('measured WAV sets scene length, contiguous cuts, narration and UTF-8 captions', t => {
  const {root, plan} = fixture(t);
  const result = buildTimeline(plan, root);
  const [{shots}] = result.scenes;
  assert.equal(result.status, 'draft');
  assert.equal(result.duration_frames, 210);
  assert.deepEqual(shots.map(shot => [shot.id, shot.interval]), [
    ['emu-no-trigal', {start: 0, end: 105}], ['detalhe-do-trigo', {start: 105, end: 210}],
  ]);
  assert.deepEqual(result.audio, [
    {asset: 'narration', interval: {start: 0, end: 210}, source_start: 0, gain: 1},
  ]);
  assert.deepEqual(result.captions[0].interval, {start: 15, end: 195});
  const {files, features} = validateScene(result, root);
  assert.match(readFileSync(files.get('wheatbelt-caption'), 'utf8'), /plantações.*Austrália/u);
  assert.deepEqual(features, ['audio', 'camera', 'captions', 'cut', 'image', 'text', 'transform']);
});

test('rational FPS rounds internal boundaries and covers the complete final sample', t => {
  const {root, plan} = fixture(t);
  plan.fps = {numerator: 25, denominator: 2};
  plan.captions[0].end_sample = 56000;
  const result = buildTimeline(plan, root);
  assert.equal(result.duration_frames, 88);
  assert.deepEqual(result.scenes[0].shots.map(shot => shot.interval), [
    {start: 0, end: 44}, {start: 44, end: 88},
  ]);
  assert.equal(result.captions[0].interval.end, 88);
});

test('asset replacement keeps shot and layer IDs and allows independent profile references', t => {
  const {root, plan} = fixture(t);
  const emu = plan.assets.find(asset => asset.id === 'emu');
  Object.assign(emu, {path: 'assets/signal.png', sha256: sha256(join(root, 'assets/signal.png')),
    origin: 'Replacement fixture'});
  plan.style_profile = {id: 'new-style', version: '2.0.0'};
  plan.engine_profile = {id: 'new-engine', version: '3.0.0'};
  plan.actions = ['reveal'];
  plan.scenes[0].shots[0].actions = [{action: 'reveal', layer: 'ave', frame: 15}];
  const result = buildTimeline(plan, root);
  assert.equal(result.scenes[0].shots[0].layers[1].asset, 'emu');
  assert.deepEqual(result.style_profile, plan.style_profile);
  assert.deepEqual(result.engine_profile, plan.engine_profile);
  assert.ok(validateScene(result, root).features.includes('actions'));
});

test('rejects invalid or duplicate IDs, executable fields and false readiness', t => {
  const {root, plan} = fixture(t);
  for (const [mutate, expected] of [
    [doc => { doc.scenes[0].shots[0].id = '../outside'; }, /Editorial schema/],
    [doc => { doc.scenes[0].shots[1].id = doc.scenes[0].shots[0].id; }, /Duplicate shot/],
    [doc => { doc.assets.push(doc.assets[0]); }, /Duplicate asset/],
    [doc => { doc.scenes[0].shots[0].script = 'execute()'; }, /additionalProperties/],
    [doc => { doc.status = 'ready'; }, /require draft/],
    [doc => { doc.requires = ['external-script']; }, /Editorial schema/],
  ]) {
    const candidate = structuredClone(plan);
    mutate(candidate);
    assert.throws(() => buildTimeline(candidate, root), expected);
  }
});

test('rejects missing cuts, invalid final length, collapsed shots and caption overruns', t => {
  const {root, plan} = fixture(t);
  for (const [mutate, expected] of [
    [doc => { delete doc.scenes[0].shots[0].end_sample; }, /sample boundary/],
    [doc => { doc.scenes[0].shots[0].end_sample = 1; }, /collapses/],
    [doc => { doc.scenes[0].shots[1].end_sample = 55999; }, /sample boundary/],
    [doc => { doc.captions[0].end_sample = 56001; }, /caption sample/],
    [doc => { doc.captions[0].end_sample = doc.captions[0].start_sample + 1; }, /out-of-bounds/],
  ]) {
    const candidate = structuredClone(plan);
    mutate(candidate);
    assert.throws(() => buildTimeline(candidate, root), expected);
  }
});

test('rejects missing dependencies, traversal, altered hashes and malformed measured WAV', t => {
  const {root, plan} = fixture(t);
  for (const [mutate, expected] of [
    [doc => { doc.timing_audio = 'missing'; }, /Missing timing WAV/],
    [doc => { doc.placeholder_assets.push('missing'); }, /Missing placeholder/],
    [doc => { doc.scenes[0].shots[0].layers[0].asset = 'missing'; }, /asset reference/],
    [doc => { doc.scenes[0].shots[0].actions = [{action: 'missing', layer: 'ave', frame: 1}]; }, /Invalid action cue/],
    [doc => { doc.assets[0].path = 'assets/../paper.png'; }, /path|escaped/i],
    [doc => { doc.assets[0].path = 'assets/missing.png'; }, /ENOENT/],
  ]) {
    const candidate = structuredClone(plan);
    mutate(candidate);
    assert.throws(() => buildTimeline(candidate, root), expected);
  }
  const timing = plan.assets.find(asset => asset.id === 'narration');
  const path = join(root, timing.path);
  appendFileSync(path, 'extra');
  assert.throws(() => buildTimeline(plan, root), /changed asset/);
  timing.sha256 = sha256(path);
  assert.throws(() => buildTimeline(plan, root), /complete RIFF/);
});

test('CLI generates and revalidates evidence, declines overwrite and fails closed', t => {
  const {root, plan} = fixture(t);
  const timeline = join(root, 'timeline.json');
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8'});
  const args = ['generate', fileURLToPath(source), root, timeline];
  const generated = run(...args);
  assert.equal(generated.status, 0, generated.stderr);
  assert.deepEqual(JSON.parse(generated.stdout), {status: 'validated', duration_frames: 210});
  const validation = run('validate', timeline, root);
  assert.equal(validation.status, 0, validation.stderr);
  const before = sha256(timeline);
  assert.equal(run(...args).status, 1);
  assert.equal(sha256(timeline), before);
  appendFileSync(join(root, plan.assets[0].path), 'stale');
  assert.equal(run('validate', timeline, root).status, 1);
  const badJson = join(root, 'invalid.json');
  writeFileSync(badJson, Buffer.from([0xff]));
  assert.equal(run('generate', badJson, root, join(root, 'unused.json')).status, 1);
});
