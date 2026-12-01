import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {checkedAsset, readJson, sha256} from '../contracts/scene-timeline.mjs';
import {hyperframes} from '../engines/adapters/hyperframes.mjs';
import {prepareHistoricalScene} from '../engines/historical-scene-012.mjs';
import {prepareHistoricalTake} from '../engines/historical-scene-013.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';

const art = process.env.VC_HISTORY_012_ART ??
  fileURLToPath(new URL('../../../Video Craft Art/tools/art-batch-010/history-candidate', import.meta.url));
const cli = fileURLToPath(new URL('../engines/historical-scene-012.mjs', import.meta.url));
const audio = process.env.VC_HISTORY_013_AUDIO ?? fileURLToPath(
  new URL('../../../Video Craft Audio/outputs/audio-batch-012-narration', import.meta.url));

function workspace(t) {
  const root = mkdtempSync(resolve('tools/.scene-012-test-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  return root;
}

test('real art fixture compiles using the existing editorial builder and adapter', t => {
  const root = workspace(t);
  const episode = join(root, 'episode');
  const result = JSON.parse(execFileSync(process.execPath, [cli, art, episode], {encoding: 'utf8'}));
  assert.deepEqual(result, {status: 'draft', duration_frames: 248});
  const storyboard = readJson(join(episode, 'storyboard.json'));
  const timeline = readJson(join(episode, 'timeline.json'));
  assert.deepEqual(timeline, buildTimeline(storyboard, episode));
  assert.deepEqual(timeline.dimensions, {width: 1080, height: 1920});
  assert.deepEqual(storyboard.placeholder_assets, ['draft-timing-only']);
  assert.deepEqual(timeline.scenes[0].shots.map(s => s.interval),
    [{start: 0, end: 75}, {start: 75, end: 158}, {start: 158, end: 248}]);
  const manifest = readJson(join(art, 'manifest.json'));
  assert.equal(sha256(join(art, 'manifest.json')), sha256(join(episode, 'art-manifest.json')));
  for (const {id, png} of manifest.assets) {
    const asset = timeline.assets.find(asset => asset.id === id);
    assert.equal(asset.sha256, png.sha256);
    assert.equal(asset.license, manifest.provenance.license);
    assert.equal(sha256(checkedAsset(episode, asset)), png.sha256);
  }
  const output = join(root, 'compiled');
  const compiled = hyperframes.compile(timeline, episode, output);
  assert.equal(compiled.status, 'compiled');
  assert.equal(compiled.evidence.playback, 'pending');
  assert.match(readFileSync(join(output, 'index.html'), 'utf8'), /reconstituição ilustrada/);
  assert.throws(() => prepareHistoricalScene(art, episode), {code: 'EEXIST'});
  assert.deepEqual(readJson(join(episode, 'timeline.json')), timeline);
});

test('rejects modified historical manifest paths and PNG bytes', t => {
  const root = workspace(t);
  const copy = join(root, 'art');
  cpSync(art, copy, {recursive: true});
  const path = join(copy, 'manifest.json');
  const original = readFileSync(path);
  const manifest = JSON.parse(original);
  manifest.assets[0].png.path = '../outside.png';
  writeFileSync(path, JSON.stringify(manifest));
  assert.throws(() => prepareHistoricalScene(copy, join(root, 'episode')), /manifest hash mismatch/);
  writeFileSync(path, original);
  writeFileSync(join(copy, 'sprites', 'sky.png'), 'tampered');
  assert.throws(() => prepareHistoricalScene(copy, join(root, 'episode')), /PNG hash mismatch/);
});

test('parameterized voice verifies containment, hash, signal and measured cue bounds', t => {
  const root = workspace(t);
  const draft = join(root, 'draft');
  const timeline = prepareHistoricalScene(art, draft);
  const wav = readFileSync(checkedAsset(draft, timeline.assets.find(asset => asset.type === 'audio')));
  const folder = join(root, 'voice');
  mkdirSync(folder);
  const wavPath = join(folder, 'take.wav');
  const metadata = join(folder, 'take.json');
  const voice = {path: 'take.wav', locale: 'pt-BR', origin: 'Fixture PCM técnica',
    license: 'Uso de teste', cuts: [96000, 240000],
    captions: [{start: 1000, end: 92000, label: 'É uma prova técnica.'}]};
  const write = overrides => writeFileSync(metadata, JSON.stringify({...voice, ...overrides}));
  const output = join(root, 'voice-episode');
  writeFileSync(wavPath, wav);
  voice.sha256 = sha256(wavPath);
  write({path: '../outside.wav'});
  assert.throws(() => prepareHistoricalScene(art, output, metadata), /Invalid relative asset path/);
  write({sha256: '0'.repeat(64)});
  assert.throws(() => prepareHistoricalScene(art, output, metadata), /Voice SHA-256 mismatch/);
  write({});
  assert.throws(() => prepareHistoricalScene(art, output, metadata), /with signal/);
  wav.writeInt16LE(1024, 44);
  writeFileSync(wavPath, wav);
  voice.sha256 = sha256(wavPath);
  write({captions: [{start: 0, end: 396001, label: 'Fora do áudio'}]});
  assert.throws(() => prepareHistoricalScene(art, output, metadata), /out-of-bounds interval/);
  write({});
  const voiced = prepareHistoricalScene(art, output, metadata);
  assert.equal(voiced.audio[0].asset, 'narration');
  assert.equal(voiced.status, 'draft');
  assert.equal(voiced.scenes[0].shots[0].interval.end, 60);
  assert.deepEqual(readJson(join(output, 'storyboard.json')).placeholder_assets, []);
  assert.match(readFileSync(checkedAsset(output, voiced.assets.find(asset => asset.id === 'legenda-1')), 'utf8'),
    /É uma prova técnica/);
});

test('batch 013 preserves the real takes and localizes the reveal edit', t => {
  const root = workspace(t);
  const manifest = readJson(join(audio, 'manifest.json'));
  for (const locale of ['pt-BR', 'en-US']) {
    const episode = join(root, locale);
    const timeline = prepareHistoricalTake(art, audio, episode, locale);
    const {audio: voice, timing, shots} = readJson(join(episode, 'handoff.json'));
    const storyboard = readJson(join(episode, 'storyboard.json'));
    const take = manifest.locales[locale];
    assert.equal(timeline.status, 'draft');
    assert.equal(timeline.locale, locale);
    assert.deepEqual(storyboard.placeholder_assets, []);
    assert.equal(voice.samples, take.samples);
    assert.equal(timeline.duration_frames, Math.ceil(take.samples / 1600));
    assert.deepEqual(timeline.assets.filter(asset => asset.type === 'audio').map(asset => asset.id), ['narration']);
    assert.equal(sha256(checkedAsset(episode, timeline.assets.find(asset => asset.id === 'narration'))),
      take.wav.sha256);
    assert.deepEqual(shots.map(shot => shot.id), ['campo-de-trigo', 'reacao-rural', 'emus-no-campo']);
    assert.deepEqual(timeline.scenes[0].shots.slice(0, 2).map(shot => shot.interval.end),
      timing.cuts.map(sample => sample / 1600));
    assert.equal(timing.cut_basis, 'editorial');
    assert.equal(timing.caption_basis, 'estimated');
    const labels = timeline.captions.map(cue => {
      const asset = timeline.assets.find(asset => asset.id === cue.asset);
      const [disclosure, label] = readFileSync(checkedAsset(episode, asset), 'utf8').split('\n');
      assert.equal(disclosure, locale === 'pt-BR' ? 'Reconstituição ilustrada' : 'Illustrated reenactment');
      return label;
    });
    assert.equal(labels.join(' '), take.text);
    assert.throws(() => prepareHistoricalTake(art, audio, episode, locale), {code: 'EEXIST'});
  }
});
