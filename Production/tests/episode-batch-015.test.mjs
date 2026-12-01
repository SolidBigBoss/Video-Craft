import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {prepareEpisode} from '../engines/episode-batch-014.mjs';

const studio = process.env.VC_EPISODE_014_STUDIO;
const skip = !studio && 'Set VC_EPISODE_014_STUDIO';
const spec = {
  art: studio && join(studio, 'Video Craft Art/tools/outputs/art-batch-014/history-candidate'),
  voice: studio && join(studio, 'Video Craft Audio/outputs/episode-batch-014-voices'),
  setup: studio && join(studio, 'Video Craft Audio/outputs/audio-batch-012-narration'),
  edition: '015',
};

const cutGrid = timeline => timeline.scenes.map(({id, interval, shots}) =>
  ({id, interval, shots: shots.map(({id, interval}) => ({id, interval}))}));

for (const locale of ['pt-BR', 'en-US']) {
  test('015 changes composition on the frozen 014 grid in ' + locale, {skip}, t => {
    const work = mkdtempSync(join(tmpdir(), 'episode-015-'));
    t.after(() => rmSync(work, {recursive: true, force: true}));
    const mix = join(studio, 'Video Craft Audio/outputs/episode-batch-014-audio', locale);
    const output = join(work, locale);
    const result = prepareEpisode({...spec, locale, mix, output});
    const render014 = join(studio, 'Video Craft Render/tools/render-batch-014/mix', 'timeline-' + locale);
    const baseline = readJson(join(render014, 'source-timeline.json'));
    const baselineMix = readJson(join(render014, 'timeline.json')).assets
      .find(asset => asset.id.startsWith('batch-014-candidate-mix'));
    assert.equal(sha256(join(output, 'assets/mix.wav')), baselineMix.sha256);
    assert.deepEqual(cutGrid(result), cutGrid(baseline));
    // Render 014 merged the opening question into one cue. Preserve the
    // canonical Engine 014 split for the smaller two-line mobile captions.
    const engine014 = join(studio, 'Video Craft/tools/episode-batch-014', locale + '-mix');
    assert.deepEqual(result.captions, readJson(join(engine014, 'timeline.json')).captions);
    for (const {asset} of result.captions) {
      const path = 'assets/' + asset + '.txt';
      assert.equal(sha256(join(output, path)), sha256(join(engine014, path)));
    }
    assert.deepEqual(result.dimensions, {width: 1080, height: 1920});
    assert.deepEqual(result.fps, {numerator: 30, denominator: 1});
    assert.equal(result.assets.filter(asset => asset.type === 'image').length, 19);
    assert.equal(result.status, 'draft');
    assert.equal(result.audio[0].asset, 'mix');
    assert.equal(readJson(join(output, 'handoff.json')).independent_qa, 'pending');
    const [, , escalation, reversal, revelation] = result.scenes;
    const has = (shot, asset) => shot.layers.some(layer => layer.asset === asset);
    assert.ok(has(escalation.shots[0], 'wheat-damage-detail'));
    assert.ok(has(escalation.shots[1], 'detachment-arrival'));
    assert.ok(has(reversal.shots[2], 'farm-worker-reacting'));
    assert.ok(has(revelation.shots[1], 'detachment-departure'));
    assert.ok(result.scenes.every(scene => scene.shots.every(shot => shot.actions.length === 0)));
  });
}

test('015 requires the mix and rejects substituted art before creating output', {skip}, t => {
  const work = mkdtempSync(join(tmpdir(), 'episode-015-invalid-'));
  t.after(() => rmSync(work, {recursive: true, force: true}));
  const output = join(work, 'candidate');
  const options = {...spec, locale: 'pt-BR', output};
  assert.throws(() => prepareEpisode(options), /requires the batch 014 mix/);
  writeFileSync(join(work, 'manifest.json'), readFileSync(join(spec.art, 'manifest.json'), 'utf8') + ' ');
  assert.throws(() => prepareEpisode({...options, art: work, mix: work}), /SHA-256 mismatch/);
  assert.ok(!existsSync(output));
});
