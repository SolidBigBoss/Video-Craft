import assert from 'node:assert/strict';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {buildMotionPlan, loadMotionSource, sampleTrack, validateMotionPlan}
  from '../engines/episode-batch-016-motion.mjs';

test('cosine interpolation returns the base transform at and outside the window', () => {
  const track = {target: 'wheat-standing', keyframes: [
    {frame: 6, value: {degrees: 0}},
    {frame: 14, value: {degrees: 2}},
    {frame: 22, value: {degrees: 0}},
  ]};
  assert.deepEqual([-1, 6, 10, 14, 18, 22, 23].map(frame =>
    Math.round(sampleTrack(track, frame).degrees * 100)), [0, 0, 100, 200, 100, 0, 0]);
});

const studio = process.env.VC_MOTION_STUDIO;
const integration = {skip: studio ? false : 'Set VC_MOTION_STUDIO to the existing Studio root'};
const locales = [['pt-BR', 1092, 367], ['en-US', 1158, 380]];
const inputs = () => join(studio, 'Video Craft', 'tools', 'episode-batch-015');
const timelinePath = locale => join(inputs(), locale + '-mix015-review', 'timeline.json');

for (const [locale, duration, checked] of locales) {
  test(`real ${locale} plan binds the static master and preserves the 015 cut and caption grid`, integration, async () => {
    const source = await loadMotionSource(timelinePath(locale));
    const {timeline} = source;
    const planPath = join(inputs(), '..', 'episode-batch-016', locale, 'motion-plan.json');
    const plan = readJson(planPath);
    assert.equal(readFileSync(planPath, 'utf8'), JSON.stringify(buildMotionPlan(source), null, 2) + '\n');
    assert.deepEqual(validateMotionPlan(plan, source), {
      locale, timeline_sha256: source.sha256, motion_shots: 5, checked_frames: checked,
    });
    const original = readJson(join(inputs(), locale, 'timeline.json'));
    const omitAssets = ({assets, ...document}) => document;
    assert.deepEqual(omitAssets(timeline), omitAssets(original));
    assert.equal(timeline.duration_frames, duration);
    const render = join(studio, 'Video Craft Render', 'tools', 'render-batch-015', 'mix-015-review');
    const qa = readJson(join(render, `episode-${locale}.qa.json`));
    assert.equal(qa.new_timeline_sha256, source.sha256);
    assert.equal(qa.mix_wav_sha256, source.assets.get('mix').sha256);
    assert.equal(qa.mp4_sha256, sha256(join(render, `episode-${locale}.mp4`)));
    assert.equal(qa.frames, duration);
    assert.equal(qa.review, 'pending');
  });
}

test('rejects stale bindings, malformed tracks and unsafe geometry', integration, async () => {
  const source = await loadMotionSource(timelinePath('pt-BR'));
  const other = await loadMotionSource(timelinePath('en-US'));
  const plan = buildMotionPlan(source);
  assert.throws(() => validateMotionPlan(plan, other), /binding mismatch/);
  const reject = (mutate, error) => {
    const candidate = structuredClone(plan);
    mutate(candidate, candidate.shots[0], candidate.shots[0].tracks[0].keyframes);
    assert.throws(() => validateMotionPlan(candidate, source), error);
  };
  reject(p => { p.timeline_sha256 = 'a'.repeat(64); }, /binding mismatch/);
  reject(p => { p.version = 2; }, /Unsupported version/);
  reject(p => { p.audio = []; }, /Invalid fields/);
  reject(p => { p.shots[1].shot = p.shots[0].shot; }, /duplicate shot/);
  reject((p, shot) => { shot.tracks[1].target = 'emu-alert'; }, /Unknown or duplicate track/);
  reject((p, shot) => { shot.tracks[1] = structuredClone(shot.tracks[0]); }, /duplicate track/);
  reject((p, shot) => { shot.tracks[0].easing = 'linear'; }, /cosine keyframes/);
  reject((p, shot, keys) => { keys[2].frame = 49; }, /outside shot/);
  reject((p, shot, keys) => { keys[1].frame = keys[0].frame; }, /out of order/);
  reject((p, shot, keys) => { keys[2].value.x = -1; }, /identity/);
  reject((p, shot, keys) => { keys[1].value.zoom = Infinity; }, /Nonfinite/);
  reject((p, shot, keys) => { keys[1].value.zoom = 1.06; }, /exceeds limits/);
  reject((p, shot, keys) => { keys[1].value.x = 1; }, /Background coverage/);
  const moved = structuredClone(source);
  moved.timeline.scenes[0].shots[0].layers.find(layer => layer.id === 'emu-alert').position.x += 200;
  assert.throws(() => validateMotionPlan(plan, moved), /Focal safe area/);
  const missing = structuredClone(source);
  const opening = missing.timeline.scenes[0].shots[0];
  opening.layers = opening.layers.filter(layer => layer.id !== 'wheat-standing');
  assert.throws(() => validateMotionPlan(plan, missing), /Missing or partial image target/);
});

test('rejects changed or escaping source assets before planning', integration, async t => {
  const directory = mkdtempSync(join(tmpdir(), 'video-craft-motion-'));
  t.after(() => rmSync(directory, {recursive: true}));
  mkdirSync(join(directory, 'assets'));
  const original = timelinePath('pt-BR');
  const timeline = readJson(original);
  const copiedTimeline = join(directory, 'timeline.json');
  const sky = timeline.assets[0];
  assert.equal(sky.path, 'assets/sky.png');
  copyFileSync(join(original, '..', sky.path), join(directory, sky.path));
  sky.sha256 = '0'.repeat(64);
  writeFileSync(copiedTimeline, JSON.stringify(timeline));
  await assert.rejects(loadMotionSource(copiedTimeline), /changed asset/);
  sky.path = 'assets/../sky.png';
  writeFileSync(copiedTimeline, JSON.stringify(timeline));
  await assert.rejects(loadMotionSource(copiedTimeline), /path|relative/i);
});
