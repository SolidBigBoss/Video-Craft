
import {cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fromStage02, readJson, sha256, validateScene, validateSchema} from '../contracts/scene-timeline.mjs';
import {hyperframes} from '../engines/adapters/hyperframes.mjs';

const fixture = fileURLToPath(new URL('../contracts/fixtures/benchmark/', import.meta.url));
const read = style => readJson(join(fixture, style + '.json'));
const base = () => read('paper-and-ink');
const check = validateSchema();
function scratch(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'vc-scene-')));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  return root;
}

test('both style variants use the same frame plan and compile with checked hashes', t => {
  const root = scratch(t);
  for (const style of ['paper-and-ink', 'night-signal']) {
    const document = read(style);
    const destination = join(root, style);
    const results = hyperframes.compile(document, fixture, destination);
    assert.equal(results.status, 'compiled');
    assert.equal(results.evidence.expected_frames, 180);
    assert.equal(results.evidence.playback, 'pending');
    assert.deepEqual(results.artifacts, hyperframes.inspect(destination).artifacts);
    for (const artifact of results.artifacts) assert.equal(sha256(join(destination, artifact.path)), artifact.sha256);
    const html = readFileSync(join(destination, 'index.html'), 'utf8');
    assert.match(html, /data-no-timeline/);
    assert.match(html, /data-fps="30"/);
    assert.match(html, /data-start="3\.000000000" data-duration="0\.500000000"/);
    assert.match(html, /Sinal às seis/);
    assert.doesNotMatch(html, /https?:|<script/i);
    assert.throws(() => hyperframes.compile(document, fixture, destination), /already exists/);
  }
  assert.notEqual(sha256(join(root, 'paper-and-ink/index.html')), sha256(join(root, 'night-signal/index.html')));
  assert.equal(hyperframes.preview().status, 'blocked');
  assert.equal(hyperframes.render().status, 'blocked');
});

test('rational rates retain the frame grid in compilation and enforce adapter bounds', t => {
  const root = scratch(t);
  const doc = base();
  doc.fps = {numerator: 30000, denominator: 1001};
  const output = join(root, 'rational');
  hyperframes.compile(doc, fixture, output);
  const html = readFileSync(join(output, 'index.html'), 'utf8');
  assert.match(html, /data-fps="30000\/1001" data-duration="6\.006000000"/);
  doc.fps.numerator = 500;
  assert.throws(() => hyperframes.validate(doc, fixture), /1 to 240 fps/);
});

test('standard schema rejects scripts, wrong types and invalid scalar values', () => {
  for (const mutate of [
    doc => { doc.script = 'anything'; },
    doc => { doc.project = 'video-craft\n'; },
    doc => { doc.fps.denominator = 0; },
    doc => { doc.duration_frames = 6.5; },
    doc => { doc.scenes[0].shots[0].layers[0].opacity = 1.1; },
    doc => { doc.assets[0].sha256 = 'bad'; },
    doc => { doc.status = 'rendered'; },
  ]) {
    const doc = base();
    mutate(doc);
    assert.throws(() => check(doc), /Scene schema/);
  }
});

test('semantics reject ambiguous cuts, layers, references and timing', () => {
  for (const [mutate, error] of [
    [doc => { doc.scenes[0].shots[1].interval.start = 91; }, /gap/],
    [doc => { doc.scenes[0].shots[1].id = 'wide'; }, /Duplicate shot/],
    [doc => { doc.assets.push(doc.assets[0]); }, /Duplicate asset/],
    [doc => { doc.scenes[0].shots[0].layers[0].z = 1; }, /z-order/],
    [doc => { doc.scenes[0].shots[0].layers[0].asset = 'tone'; }, /incompatible asset/],
    [doc => { doc.assets[0].format = 'mp4'; }, /type mismatch/],
    [doc => { doc.audio[0].interval.end = 181; }, /out-of-bounds/],
    [doc => { doc.captions.push(doc.captions[0]); }, /Captions overlap/],
    [doc => { doc.scenes[0].shots[0].actions.push({action:'signal',layer:'marker',frame:0}); }, /Invalid action cue/],
  ]) {
    const doc = base();
    mutate(doc);
    assert.throws(() => validateScene(doc, fixture, check), error);
  }
  const doc = base();
  doc.actions.push('signal');
  doc.scenes[0].shots[0].actions.push({action:'signal',layer:'marker',frame:0});
  assert.ok(validateScene(doc, fixture, check).features.includes('actions'));
  assert.throws(() => hyperframes.validate(doc, fixture), /Unsupported capabilities: actions/);
});

test('portable paths reject traversal, Windows aliases, missing files and modified bytes', () => {
  for (const path of ['assets/../paper.png', 'assets/a//paper.png', 'assets/a./paper.png',
    'assets/CON.png', 'assets/a\\paper.png', 'assets/a:paper.png', 'assets/missing.png', '/assets/paper.png']) {
    const doc = base();
    doc.assets[0].path = path;
    assert.throws(() => validateScene(doc, fixture, check));
  }
  const doc = base();
  doc.assets[0].sha256 = '0'.repeat(64);
  assert.throws(() => validateScene(doc, fixture, check), /changed asset/);
});

test('junction or symlink redirection cannot escape the episode asset root', t => {
  const root = scratch(t);
  const outside = join(root, 'outside');
  cpSync(join(fixture, 'assets'), outside, {recursive: true});
  const episode = join(root, 'episode');
  mkdirSync(episode);
  const link = process.platform === 'win32' ? 'junction' : 'dir';
  symlinkSync(outside, join(episode, 'assets'), link);
  assert.throws(() => validateScene(base(), episode, check), /redirects/);
  const nested = join(root, 'nested');
  mkdirSync(join(nested, 'assets'), {recursive: true});
  symlinkSync(outside, join(nested, 'assets', 'link'), link);
  const doc = base();
  doc.assets[0].path = 'assets/link/paper.png';
  assert.throws(() => validateScene(doc, nested, check), /outside package/);
});

test('compiler escapes UTF-8 text and rolls back an invalid text asset', t => {
  const root = scratch(t);
  const episode = join(root, 'episode');
  cpSync(fixture, episode, {recursive: true});
  const path = join(episode, 'assets/title.txt');
  const doc = base();
  const title = doc.assets.find(asset => asset.id === 'title');
  writeFileSync(path, '<img src="https://example.invalid/x"> café & luz');
  title.sha256 = sha256(path);
  const output = join(root, 'escaped');
  hyperframes.compile(doc, episode, output);
  const html = readFileSync(join(output, 'index.html'), 'utf8');
  assert.match(html, /&lt;img src="https:\/\/example\.invalid\/x"&gt; café &amp; luz/);
  assert.doesNotMatch(html, /<img src="https:/);
  writeFileSync(path, Buffer.from([255]));
  title.sha256 = sha256(path);
  assert.throws(() => hyperframes.compile(doc, episode, join(root, 'invalid')), /encoded data/);
  assert.deepEqual(readdirSync(root).sort(), ['episode', 'escaped']);
});

test('0.2 import maps metadata and leaves stage status, history and manifest untouched', () => {
  const doc = base();
  const {path, sha256: checksum} = doc.assets.find(asset => asset.id === 'tone');
  const manifest = {schema_version:'0.2', episode_id: doc.episode, stage:'audio-engine',
    status:'draft', assets:[{role:'narration',path,sha256:checksum,duration_seconds:.5}]};
  const snapshot = structuredClone(manifest);
  const [asset] = fromStage02(manifest, doc.episode, {origin:'Local fixture',license:'CC0-1.0'});
  doc.assets = [...doc.assets.filter(asset => asset.id !== 'tone'), asset];
  doc.audio[0].asset = asset.id;
  validateScene(doc, fixture, check);
  assert.deepEqual(manifest, snapshot);
  assert.equal(doc.status, 'draft');
  assert.throws(() => fromStage02(manifest, 'other', {}), /for this episode/);
  assert.throws(() => fromStage02({...manifest, schema_version:'0.1'}, doc.episode, {}), /0.2/);
});
