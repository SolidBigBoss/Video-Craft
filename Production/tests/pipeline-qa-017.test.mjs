import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';

const fixture = new URL('../contracts/fixtures/benchmark/', import.meta.url);
const cli = fileURLToPath(new URL('../engines/adapters/pipeline-qa.mjs', import.meta.url));
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const font = process.env.VC_STATIC_FONT;

test('configured FFmpeg pipeline renders, verifies and invalidates a local replay', {
  skip: !ffmpeg || !font ? 'Set VIDEO_CRAFT_AUDIO_FFMPEG and VC_STATIC_FONT' : false,
}, t => {
  const root = mkdtempSync(join(tmpdir(), 'vc-replay-017-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  cpSync(fixture, root, {recursive: true});
  const ffprobe = join(dirname(ffmpeg), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
  const config = join(root, 'qa-config.json');
  const timeline = join(root, 'paper-and-ink.json');
  const output = join(root, 'output');
  const video = join(output, 'video.mp4');
  const settings = {version: 1, kind: 'replay', timeline: 'paper-and-ink.json'};
  const write = (path, value) => writeFileSync(path, JSON.stringify(value));
  write(config, settings);
  function run(mode, destination, failure) {
    const result = spawnSync(process.execPath, [cli, mode, config, destination, ffmpeg, ffprobe, font],
      {encoding: 'utf8', windowsHide: true});
    assert.ifError(result.error);
    if (failure) {
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, failure);
      assert.equal(result.stdout, '');
      return;
    }
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const rendered = run('render', output);
  assert.deepEqual(rendered.format, {frames: 180, width: 640, height: 360, fps: '30/1', audio: true});
  assert.equal(rendered.kind, 'replay');
  assert.equal(rendered.output_sha256, sha256(video));
  assert.equal(rendered.release, 'blocked');
  for (const field of ['human_review', 'rights_review', 'facts_review']) assert.equal(rendered[field], 'pending');
  assert.deepEqual(run('verify', output), rendered);
  run('render', output, /EEXIST/);
  assert.equal(sha256(video), rendered.output_sha256);

  const original = readFileSync(timeline);
  writeFileSync(timeline, Buffer.concat([original, Buffer.from('\n')]));
  run('verify', output, /Stale QA receipt/);
  writeFileSync(timeline, original);
  const receipt = join(output, 'qa.json');
  write(receipt, {...rendered, release: 'approved'});
  run('verify', output, /differs from verified evidence/);
  write(receipt, rendered);
  writeFileSync(video, 'placeholder');
  run('verify', output, /media hash changed/);

  const failed = join(root, 'failed');
  write(config, {...settings, kind: 'candidate'});
  run('render', failed, /Candidate requires a ready/);
  write(config, {...settings, timeline: '../paper-and-ink.json'});
  run('render', failed, /Invalid relative asset path/);
  write(config, {...settings, motionPlan: 'motion.json'});
  write(join(root, 'motion.json'), {timeline_sha256: '0'.repeat(64)});
  run('render', failed, /Motion timeline binding mismatch/);
  write(config, settings);
  const doc = readJson(timeline);
  const empty = structuredClone(doc);
  for (const shot of empty.scenes[0].shots) shot.layers = shot.layers.filter(layer => layer.asset === 'title');
  // Keep the second shot schema-valid, with text as its only layer.
  empty.scenes[0].shots[1].layers = [{...empty.scenes[0].shots[0].layers[0], interval: {start: 90, end: 180}}];
  write(timeline, empty);
  run('render', failed, /requires a full-shot image/);
  writeFileSync(timeline, original);
  const paper = join(root, 'assets/paper.png');
  writeFileSync(paper, 'placeholder');
  run('render', failed, /Empty or changed asset/);
  assert.equal(existsSync(failed), false);
  doc.assets.find(asset => asset.id === 'paper').sha256 = sha256(paper);
  write(timeline, doc);
  run('render', failed, /Media process failed/);
  assert.deepEqual(readdirSync(failed), []);
});
