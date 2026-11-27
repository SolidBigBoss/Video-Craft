import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import test from 'node:test';
import { digest, loadCues, loadRig } from '../engines/asset-rig/contract.mjs';
import { placements, rasterizer } from '../engines/asset-rig/raster.mjs';
import { createFixture } from './asset-rig-fixture.mjs';
import { loadAudioTimeline } from '../engines/asset-rig/audio.mjs';

const logs = fileURLToPath(new URL('../logs/tests/', import.meta.url));
mkdirSync(logs, {recursive: true});
const root = mkdtempSync(join(logs, 'asset-rig-006-'));
const {source, rig, audio} = createFixture(root);
const write = (name, value) => writeFileSync(join(root, name), JSON.stringify(value));

test('checks provenance and rejects tampering, outside paths, hard links and invalid placements', () => {
  assert.throws(() => loadRig(root, source), /Unapproved/);
  assert.throws(() => loadRig(root, join(root, 'accent.png'), true), /Source hash mismatch/);
  linkSync(join(root, 'accent.png'), join(root, 'aliased.png'));
  const aliased = structuredClone(rig);
  aliased.sprites[0].path = 'aliased.png';
  try {
    write('rig.json', aliased);
    assert.throws(() => loadRig(root, source, true), /Invalid package file/);
  } finally {
    unlinkSync(join(root, 'aliased.png'));
    write('rig.json', rig);
  }
  const external = mkdtempSync(join(logs, 'asset-external-006-'));
  writeFileSync(join(external, 'chart.png'), readFileSync(source));
  symlinkSync(external, join(root, 'external'), process.platform === 'win32' ? 'junction' : 'dir');
  try {
    for (const [change, error] of [
      [value => { value.sprites[0].path = '../chart.png'; }, /package-relative/],
      [value => { value.sprites[0].path = 'C:/other.png'; }, /package-relative/],
      [value => { value.sprites[0].path = 'external/chart.png'; }, /escapes package/],
      [value => { value.sprites[0].sha256 = '0'.repeat(64); }, /hash or RGBA/],
      [value => { value.sprites[0].width++; }, /hash or RGBA/],
      [value => { value.sprites[0].anchor = [49, 0]; }, /metadata/],
      [value => { value.poses.idle[0].layers.eyes.sprite = 'missing'; }, /placement/],
      [value => { value.poses.walk[1].frame = 0; }, /keyframe/],
    ]) {
      const copy = structuredClone(rig);
      change(copy);
      write('rig.json', copy);
      assert.throws(() => loadRig(root, source, true), error);
    }
  } finally {
    write('rig.json', rig);
  }
  assert.equal(loadRig(root, source, true).textures.size, 2);
});

test('samples all five phases, switches blink and visemes only in the declared intervals', () => {
  const model = loadRig(root, source, true);
  const grid = loadCues(root, model);
  assert.deepEqual(grid, {events: audio.events, visemes: audio.visemes});
  const at = frame => placements(model, frame, grid);
  assert.deepEqual([0, 90, 180, 270, 360].map(frame => at(frame)[0].angle), [0, 12, 24, 36, 48]);
  assert.deepEqual([43, 44, 45, 46, 47].map(frame => at(frame)[1].sprite.id),
    ['chart', 'accent', 'accent', 'accent', 'chart']);
  assert.deepEqual([191, 192, 199, 200, 270, 449].map(frame => at(frame)[2].sprite.id),
    ['chart', 'accent', 'accent', 'chart', 'accent', 'chart']);
  for (const change of [
    value => { value.events[1].frame++; },
    value => { value.visemes[0].id = 'unknown'; },
    value => { value.visemes.push({id: 'open', start_frame: 199, end_frame: 201}); },
  ]) {
    const copy = structuredClone(audio);
    change(copy);
    write('cues.json', copy);
    assert.throws(() => loadCues(root, model));
  }
  write('cues.json', audio);
});

test('keeps texture, layer order and alpha and changes only the mesh interior', () => {
  const render = rasterizer();
  const sprite = {width: 2, height: 8, anchor: [0, 0],
    rgba: Buffer.from(Array.from({length: 8}, () => [228, 28, 28, 128, 28, 228, 28, 255]).flat())};
  const ruled = {sprite, at: [100, 100], scale: [2, 2], angle: 0, bend: [0, 0]};
  const straight = render([ruled]);
  const bent = render([{...ruled, bend: [1, 1]}]);
  const sample = (frame, x, y) => [...frame.subarray((y * 1080 + x) * 3, (y * 1080 + x) * 3 + 3)];
  assert.deepEqual(sample(straight, 100, 100), [128, 28, 28]);
  assert.deepEqual(sample(straight, 103, 100), [28, 228, 28]);
  assert.deepEqual(sample(bent, 100, 108), [28, 28, 28]);
  assert.deepEqual(sample(bent, 112, 108), [128, 28, 28]);
  assert.deepEqual(sample(bent, 103, 115), [28, 228, 28]);
  const overlay = {...ruled, sprite: {...sprite, rgba: Buffer.alloc(sprite.rgba.length, 255)}};
  assert.deepEqual(sample(render([ruled, overlay]), 100, 100), [255, 255, 255]);
  assert.equal(digest(render([ruled])), digest(straight));
});

test('keeps rigid accessories attached to the rotated Bézier limb endpoints', () => {
  const chart = {id: 'chart', width: 48, height: 100, anchor: [24, 0]};
  const layers = {
    'arm-left': {sprite: 'chart', at: [700, 720], scale: [1, 2], angle: 90, bend: [1, -1]},
    'glove-left': {sprite: 'chart', at: [4, -3], scale: [1, 1], angle: -20},
  };
  const model = {layers: Object.keys(layers), textures: new Map([['chart', chart]]),
    poses: {idle: [{frame: 0, layers}, {frame: 89, layers}]}};
  const [, glove] = placements(model, 45, {visemes: []});
  assert.deepEqual(glove.at, [504, 717]);
  assert.equal(glove.angle, -20);
});

test('reads the art extractor manifest from a separate package and preserves its provenance', () => {
  const art = mkdtempSync(join(logs, 'asset-art-006-'));
  const plan = structuredClone(rig);
  for (const sprite of plan.sprites) {
    writeFileSync(join(art, sprite.path), readFileSync(join(root, sprite.path)));
  }
  const manifest = {version: 1, source_sha256: plan.source_sha256, source_kind: 'synthetic_fixture',
    sprites: plan.sprites};
  delete plan.sprites;
  const config = mkdtempSync(join(logs, 'asset-plan-006-'));
  writeFileSync(join(config, 'rig.json'), JSON.stringify(plan));
  const manifestFile = join(art, 'manifest.json');
  writeFileSync(manifestFile, JSON.stringify(manifest));
  assert.equal(loadRig(config, source, true, art).textures.size, 2);
  manifest.source_kind = 'official_reference';
  writeFileSync(manifestFile, JSON.stringify(manifest));
  assert.throws(() => loadRig(config, source, true, art), /provenance/);
});

test('normalizes the Audio handoff, verifies hashes and distinguishes pending voice from RMS cues', () => {
  const path = mkdtempSync(join(logs, 'asset-audio-006-'));
  const span = (start, end) => ({start_frame: start, end_frame_exclusive: end,
    start_sample: start * 1600, end_sample_exclusive: end * 1600});
  const ids = ['blink', 'step-left', 'step-right', 'step-left-2', 'speech', 'surprise', 'jump', 'landing', 'ending'];
  const timeline = {...span(0, 450), fps: 30, sample_rate: 48000, samples_per_frame: 1600,
    phases: ['idle', 'walk', 'presentation', 'surprise', 'celebration']
      .map((id, i) => ({id, ...span(i * 90, i * 90 + 90)})),
    cues: audio.events.map(({frame}, i) => ({id: ids[i], ...span(frame, frame)}))};
  const manifest = {assets: {}, narration: {'pt-BR': {selected: 'take.wav'}}};
  const publish = (name, value) => {
    const bytes = JSON.stringify(value);
    writeFileSync(join(path, name), bytes);
    manifest.assets[name] = {sha256: digest(bytes)};
    writeFileSync(join(path, 'manifest.json'), JSON.stringify(manifest));
  };
  const model = loadRig(root, source, true);
  publish('timeline.json', timeline);
  publish('mouth-pt-BR.json', {method: 'pending-voice', cues: []});
  assert.deepEqual(loadAudioTimeline(path, 'pt-BR', model), {
    events: audio.events, visemes: [], method: 'pending-voice', locale: 'pt-BR',
  });
  const voice = {method: 'approximate-rms-mouth-opening', source: 'take.wav',
    cues: Array.from({length: 90}, (_, i) => ({...span(180 + i, 181 + i), shape: 'open'}))};
  publish('mouth-pt-BR.json', voice);
  assert.equal(loadAudioTimeline(path, 'pt-BR', model).visemes.length, 90);
  voice.cues[0].start_sample++;
  writeFileSync(join(path, 'mouth-pt-BR.json'), JSON.stringify(voice));
  assert.throws(() => loadAudioTimeline(path, 'pt-BR', model), /hash mismatch/);
  publish('mouth-pt-BR.json', voice);
  assert.throws(() => loadAudioTimeline(path, 'pt-BR', model), /RMS mouth cue/);
});
