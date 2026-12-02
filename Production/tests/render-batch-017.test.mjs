import assert from 'node:assert/strict';
import {cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {renderCapabilities, renderTimeline} from '../engines/adapters/motion-render.mjs';

const fixture = new URL('../contracts/fixtures/benchmark/', import.meta.url);
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const font = process.env.VC_STATIC_FONT;
const ffprobe = ffmpeg && join(dirname(ffmpeg), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');

function packageInput(t) {
  const root = mkdtempSync(join(tmpdir(), 'motion-render-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const source = readJson(new URL('paper-and-ink.json', fixture));
  source.dimensions = {width: 1080, height: 1920};
  cpSync(new URL('assets/', fixture), join(root, 'assets'), {recursive: true});
  const timeline = 'timeline.json';
  const path = join(root, timeline);
  writeFileSync(path, JSON.stringify(source));
  return {root, timeline, timelineSha256: sha256(path), output: join(root, 'new.mp4'),
    options: {ffmpeg, ffprobe, font}};
}

test('render handoff rejects traversal, stale hashes and invalid explicit plans before encoding', t => {
  const args = packageInput(t);
  assert.equal(renderCapabilities.motionPlanVersion, 1);
  assert.throws(() => renderTimeline({...args, timeline: '../timeline.json'}), /relative asset path/);
  assert.throws(() => renderTimeline({...args, timelineSha256: 'a'.repeat(64)}), /timeline SHA-256/);
  assert.throws(() => renderTimeline({...args, output: join(args.root, 'wrong.mkv')}), /MP4 output/);
  const plan = 'plan.json';
  const path = join(args.root, plan);
  writeFileSync(path, Buffer.from([0xff, 0x7b, 0x7d]));
  const ref = {path: plan, sha256: sha256(path)};
  assert.throws(() => renderTimeline({...args, plan: {...ref, path: '../plan.json'}}), /relative asset path/);
  assert.throws(() => renderTimeline({...args, plan: {...ref, sha256: 'a'.repeat(64)}}), /motion plan SHA-256/);
  assert.throws(() => renderTimeline({...args, plan: ref}), /invalid UTF-8 JSON/);
  writeFileSync(path, JSON.stringify({version: 2, locale: 'pt-BR', timeline_sha256: args.timelineSha256}));
  assert.throws(() => renderTimeline({...args, plan: {...ref, sha256: sha256(path)}}), /Invalid backend motion plan/);
  assert.throws(() => renderTimeline({...args, reviewedAudio: {path: '../master.mp4', sha256: 'a'.repeat(64)}}),
    /relative asset path/);
  assert.throws(() => renderTimeline({...args, reviewedAudio: {path: 'timeline.json', sha256: 'a'.repeat(64)}}),
    /master SHA-256 mismatch/);
  assert.equal(existsSync(args.output), false);
  assert.ok(readdirSync(args.root).every(name => !name.startsWith('.motion-')));
  writeFileSync(join(args.root, 'assets', 'caption.txt'), 'alterado');
  assert.throws(() => renderTimeline(args), /changed asset/);
});

test('without motion plan, static fallback audits a real encode with fixed caption and PCM-to-AAC audio',
  {skip: !ffmpeg || !font}, t => {
    const args = packageInput(t);
    const result = renderTimeline(args);
    assert.equal(result.mode, 'static');
    assert.equal(result.review, 'pending');
    const receipt = readJson(args.output + '.qa.json');
    assert.equal(receipt.sha256, sha256(args.output));
    assert.equal(receipt.timeline_sha256, args.timelineSha256);
    assert.equal(receipt.full_decode, true);
    assert.equal(receipt.caption_bottom, 0.80);
    assert.deepEqual(receipt.caption_intervals, [{start: 90, end: 160}]);
    assert.equal(receipt.streams[1].duration_ts, 180 * 1600);
    assert.equal(receipt.streams[1].codec_name, 'aac');
    assert.throws(() => renderTimeline(args), /Choose a new output path/);
    assert.equal(sha256(args.output), receipt.sha256);
  });

const proof = process.env.VC_RENDER_017_ARTIFACTS;
test('proof and static reference bind 19 historical images, pose changes and fixed caption samples',
  {skip: !proof}, () => {
    const evidence = readJson(join(proof, 'comparison.json'));
    assert.equal(evidence.review, 'pending');
    assert.equal(evidence.historical_images.length, 19);
    assert.deepEqual(evidence.contacts.map(row => row.anchor), Array(3).fill({x: 600, y: 1350}));
    assert.ok(evidence.comparison.every(row => row.caption_region_mae < 1));
    assert.ok(evidence.comparison.slice(1, 3).every(row => row.sprite_mae > 3));
    const document = readJson(join(proof, 'sprite-proof.json'));
    const used = new Set(document.scenes.flatMap(scene => scene.shots.flatMap(shot => shot.layers.map(layer => layer.asset))));
    for (const image of evidence.historical_images) {
      assert.ok(used.has(image.id), image.id);
      const asset = document.assets.find(candidate => candidate.id === image.id);
      assert.equal(image.sha256, sha256(join(proof, asset.path)));
    }
    for (const result of evidence.results) {
      const path = join(proof, result.name + '.mp4');
      const receipt = readJson(path + '.qa.json');
      assert.equal(result.sha256, sha256(path));
      assert.equal(receipt.framehash_sha256, sha256(path + '.framehash'));
      assert.equal(receipt.sheet_sha256, sha256(path + '.sheet.png'));
      assert.equal(Number(receipt.streams[0].nb_frames), 240);
      assert.equal(receipt.streams.length, 1);
      assert.equal(receipt.sampled_frames.length, receipt.cropdetect_rectangles.length);
      assert.ok(receipt.cropdetect_rectangles.every(row => row === '1080:1920:0:0'));
    }
  });
