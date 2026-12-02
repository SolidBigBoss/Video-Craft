import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {test} from 'node:test';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {cameraFilter, trackEnvelope, validateMotion} from '../engines/adapters/controlled-motion.mjs';

const hash = 'a'.repeat(64);
const document = {
  locale: 'pt-BR', dimensions: {width: 1080, height: 1920}, fps: {numerator: 30, denominator: 1},
  assets: [{id: 'sky', type: 'image'}, {id: 'wheat', type: 'image'}],
  scenes: [{shots: Array.from({length: 4}, (_, index) => {
    const interval = {start: index * 49, end: (index + 1) * 49};
    return {id: 'shot-' + index, interval, camera: {position: {x: 0, y: 0}, zoom: 1},
      layers: [{id: 'sky', asset: 'sky', z: 0, interval}, {id: 'wheat', asset: 'wheat', z: 1, interval}]};
  })}],
};
const track = (target, neutral, peak) => ({
  target, easing: 'cosine-in-out', keyframes: [
    {frame: 5, value: neutral}, {frame: 15, value: peak}, {frame: 25, value: neutral},
  ],
});
const fixture = () => ({
  version: 1, status: 'candidate', locale: 'pt-BR', timeline_sha256: hash,
  shots: document.scenes[0].shots.map(({id}) => ({shot: id, purpose: 'Aproximação do trigo.',
    tracks: [track('camera', {x: 0, y: 0, zoom: 1}, {x: -15, y: -30, zoom: 1.04})]})),
});

test('bounded camera and rotation tracks generate only internal expressions', () => {
  const plan = fixture();
  plan.shots[0].tracks.push(track('wheat', {degrees: 0}, {degrees: 1.5}));
  const cues = validateMotion(plan, document, hash);
  assert.equal(cues.size, 4);
  assert.match(cameraFilter(cues.get('shot-0'), 49, false), /:d=1:s=1080x1920:fps=30$/);
  assert.match(cameraFilter(cues.get('shot-1'), 49, false), /:d=49:s=1080x1920:fps=30$/);
  assert.match(trackEnvelope(cues.get('shot-0').rotation, 'n'), /if\(between\(n,5,15\)/);
});

test('backend profile rejects stale metadata, unsafe transforms, targets and expression injection', () => {
  for (const [mutate, error] of [
    [p => { p.timeline_sha256 = 'b'.repeat(64); }, /binding/],
    [p => { p.extra = 'unexpected'; }, /plan/],
    [p => { p.shots[1].shot = p.shots[0].shot; }, /shot/],
    [p => { p.shots[0].tracks[0].easing = "cosine-in-out';movie=outside"; }, /track/],
    [p => { p.shots[0].tracks[0].keyframes[1].value.x = '1;movie=outside'; }, /keyframe/],
    [p => { p.shots[0].tracks[0].keyframes[1].value.zoom = 1.001; }, /coverage/],
    [p => { p.shots[0].tracks[0].keyframes[2].frame = 49; }, /keyframe/],
    [p => { p.shots[0].tracks[0].keyframes[0].value.x = -1; }, /endpoint/],
    [p => { p.shots[0].tracks.push(track('../wheat', {degrees: 0}, {degrees: 2})); }, /target/],
    [p => { p.shots[0].tracks.push(track('wheat', {degrees: 0}, {degrees: 2.1})); }, /rotation/],
  ]) {
    const plan = fixture();
    // Model a JSON reader so test cases never share a reference between endpoints.
    const independent = JSON.parse(JSON.stringify(plan));
    mutate(independent);
    assert.throws(() => validateMotion(independent, document, hash), error);
  }
});

const outputs = process.env.VC_RENDER_016_ARTIFACTS;
test('rendered artifacts bind audited frame counts, coverage, cuts and copied AAC', {skip: !outputs}, () => {
  for (const [name, frames, moving, audio] of [
    ['proof-caption-hold/motion-proof', 360, 3, false],
    ['episode-pt-BR', 1092, 5, true], ['episode-en-US', 1158, 5, true],
  ]) {
    const output = resolve(outputs, name + '.mp4');
    assert.ok(existsSync(output));
    const qa = readJson(output + '.qa.json');
    assert.equal(qa.sha256, sha256(output));
    assert.equal(qa.framehash_sha256, sha256(output + '.framehash'));
    assert.equal(qa.sheet_sha256, sha256(output + '.sheet.png'));
    assert.equal(Number(qa.streams[0].nb_frames), frames);
    assert.equal(qa.cuts.at(-1).interval.end, frames);
    assert.equal(qa.cuts.filter(cut => cut.moving).length, moving);
    assert.equal(qa.full_decode, true);
    assert.equal(qa.review, 'pending');
    assert.equal(Boolean(qa.aac_streamhash), audio);
    assert.equal(qa.sampled_frames.length, qa.cropdetect_rectangles.length);
    assert.ok(qa.cropdetect_rectangles.every(row => row === '1080:1920:0:0'));
  }
});

const cli = resolve(import.meta.dirname, '../engines/adapters/render-batch-016.mjs');
test('missing plans are reported for both locales before reading media or creating outputs', () => {
  const absent = resolve(import.meta.dirname, 'does-not-exist-render-batch-016');
  const result = spawnSync(process.execPath, [cli, 'episode', 'ffmpeg', 'ffprobe', 'font', absent,
    absent, absent, absent], {encoding: 'utf8'});
  assert.ifError(result.error);
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /pt-BR\/motion-plan\.json/u);
  assert.match(result.stderr, /en-US\/motion-plan\.json/u);
  assert.equal(existsSync(absent), false);
});

test('proof rerun refuses to overwrite audited output before touching the inputs', {skip: !outputs}, () => {
  const destination = resolve(outputs, 'proof-caption-hold');
  const result = spawnSync(process.execPath, [cli, 'proof', 'ffmpeg', 'ffprobe', 'font',
    'missing-input', destination], {encoding: 'utf8'});
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Choose a new output path/u);
});
