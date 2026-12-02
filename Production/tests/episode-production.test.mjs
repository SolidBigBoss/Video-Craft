import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync,
  writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {prepareLighthouse} from '../contracts/fixtures/benchmark/lighthouse-fixture.mjs';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {runProduction, verifyProduction} from '../engines/episode-production.mjs';
import {validateAudioMaster} from '../engines/adapters/render-batch-016.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';

const cli = resolve(import.meta.dirname, '../engines/episode-production.mjs');
const tools = {ffmpeg: process.env.VIDEO_CRAFT_AUDIO_FFMPEG, ffprobe: process.env.VC_PRODUCTION_FFPROBE,
  font: process.env.VC_STATIC_FONT};

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'vc-production-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const inputRoot = join(root, 'inputs');
  const config = prepareLighthouse(inputRoot);
  const configPath = join(root, 'project.json');
  const destination = join(root, 'candidate');
  const save = () => writeFileSync(configPath, JSON.stringify(config));
  save();
  return {root, config, save, args: {configPath, inputRoot, destination, options: tools}};
}

test('CLI renders a synthetic lighthouse from measured timing and reruns into a new verified bundle',
  {skip: !Object.values(tools).every(Boolean)}, t => {
    const {root, args} = fixture(t);
    const run = (...argv) => {
      const result = spawnSync(process.execPath, [cli, ...argv], {encoding: 'utf8'});
      assert.ifError(result.error);
      return result;
    };
    const invoke = (verb, output, ...extra) => run(verb, args.configPath, args.inputRoot, output,
      tools.ffmpeg, tools.ffprobe, tools.font, ...extra);
    const result = invoke('run', args.destination);
    assert.equal(result.status, 0, result.stderr);
    const prior = verifyProduction(args.destination);
    const [{frames, stages}] = prior.manifest.variants;
    assert.equal(frames, 12);
    assert.deepEqual(stages.map(({id, status}) => [id, status]), [
      ['timeline', 'complete'], ['render', 'candidate'], ['technical-qa', 'complete'], ['independent-qa', 'pending'],
    ]);
    const receipt = readJson(join(args.destination, 'en-US/decode.json'));
    assert.equal(receipt.status, 'draft');
    assert.equal(receipt.full_decode, true);
    assert.equal(receipt.audio_cues, 1);
    assert.equal(invoke('run', args.destination).status, 1);
    const second = join(root, 'rerun');
    const rerun = invoke('rerun', second, args.destination);
    assert.equal(rerun.status, 0, rerun.stderr);
    assert.equal(verifyProduction(second).manifest.previousManifestSha256, prior.sha256);
    assert.equal(verifyProduction(args.destination).sha256, prior.sha256);
    assert.equal(run('verify', second).status, 0);
    const manifestPath = join(second, 'manifest.json');
    const manifest = readJson(manifestPath);
    manifest.variants[0].stages[1].dependencies = [];
    writeFileSync(manifestPath, JSON.stringify(manifest));
    assert.throws(() => verifyProduction(second), /dependencies/);
    appendFileSync(join(args.destination, 'en-US/episode.mp4'), 'changed');
    assert.throws(() => verifyProduction(args.destination), /SHA-256 mismatch/);
  });

test('preflight rejects schema, mutated source bytes, path traversal and asset drift before creating output', t => {
  const {config, save, args} = fixture(t);
  const [variant] = config.variants;
  const original = {...variant.inputs.timeline};
  const reject = pattern => {
    save();
    assert.throws(() => runProduction(args), pattern);
    assert.equal(existsSync(args.destination), false);
  };
  config.schemaVersion = 2;
  reject(/version/);
  config.schemaVersion = 1;
  variant.inputs.timeline.sha256 = '0'.repeat(64);
  reject(/SHA-256 mismatch/);
  variant.inputs.timeline.path = '../project.json';
  reject(/relative asset path/);
  variant.inputs.timeline = original;
  config.episode = 'wrong-episode';
  reject(/identity mismatch/);
  config.episode = 'lighthouse-signal';
  appendFileSync(join(args.inputRoot, 'assets/tone.wav'), 'changed');
  reject(/changed asset/);
});

test('preflight rejects a real filesystem link outside the input root', t => {
  const {root, config, save, args} = fixture(t);
  mkdirSync(join(root, 'external'));
  copyFileSync(args.configPath, join(root, 'external', 'project.json'));
  symlinkSync(join(root, 'external'), join(args.inputRoot, 'redirect'), 'junction');
  config.variants[0].inputs.timeline = {path: 'redirect/project.json', sha256: sha256(args.configPath)};
  save();
  assert.throws(() => runProduction(args), /outside package/);
  assert.equal(existsSync(args.destination), false);
});

test('preflight rejects a stale motion binding even when the supplied file hashes match', t => {
  const {config, save, args} = fixture(t);
  const [variant] = config.variants;
  const timeline = buildTimeline(readJson(join(args.inputRoot, variant.inputs.timeline.path)), args.inputRoot);
  variant.source = 'frozen';
  variant.renderer = 'controlled';
  for (const [role, value] of Object.entries({timeline, motion: {timeline_sha256: '0'.repeat(64)},
    audioMaster: {}, audioReceipt: {}})) {
    const path = role + '.json';
    const file = join(args.inputRoot, path);
    writeFileSync(file, JSON.stringify(value));
    variant.inputs[role] = {path, sha256: sha256(file)};
  }
  save();
  assert.throws(() => runProduction(args), /Motion timeline binding mismatch/);
  assert.equal(existsSync(args.destination), false);
});

test('audio handoff binds the complete WAV cue, timeline, locale and source master', t => {
  const {config, args} = fixture(t);
  const file = join(args.inputRoot, config.variants[0].inputs.timeline.path);
  const timeline = buildTimeline(readJson(file), args.inputRoot);
  const timelineHash = '1'.repeat(64);
  const masterHash = '2'.repeat(64);
  const receipt = {locale: timeline.locale, frames: timeline.duration_frames, mp4_sha256: masterHash,
    new_timeline_sha256: timelineHash, mix_wav_sha256: timeline.assets.find(asset => asset.id === 'tone').sha256};
  validateAudioMaster(timeline, timelineHash, masterHash, receipt);
  assert.throws(() => validateAudioMaster(timeline, timelineHash, masterHash,
    {...receipt, mix_wav_sha256: masterHash}), /timeline mix/);
  assert.throws(() => validateAudioMaster(timeline, timelineHash, masterHash,
    {...receipt, new_timeline_sha256: masterHash}), /bound audio inputs/);
});
