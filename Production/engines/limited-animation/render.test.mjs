import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, before, test} from 'node:test';
import {containedFile, fps, frames, hash, height, loadArt, loadAudio, repo,
  samples, sourceHash, variants, width} from './contract.mjs';
import {overlay, render, run, verify} from './render.mjs';

const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const ffmpeg = join(bin, 'ffmpeg.exe');
const ffprobe = join(bin, 'ffprobe.exe');
const root = mkdtempSync(join(tmpdir(), 'limited-animation-technical-'));
const artDir = join(root, 'art');
const audioDir = join(root, 'audio');
const out = join(root, 'output');
const baseline = {schema_version: 1, status: 'candidate', review: 'pending', fixture: 'technical'};
const poseIds = ['P01', 'P02', 'P03', 'P06'];
const cutFrames = [0, 60, 120, 225];
const colours = [[182, 35, 35], [35, 182, 35], [35, 35, 182], [184, 164, 35]];
let art, audio, timeline, mouths;

function write(directory, path, data) {
  const bytes = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data), 'utf8');
  writeFileSync(join(directory, path), bytes);
  return {path, sha256: hash(bytes)};
}

function png(path, w, h, color, pose = false, format = 'rgba') {
  const channels = format === 'rgba' ? 4 : 3;
  const pixels = Buffer.alloc(w * h * channels);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pose && (x < 256 || x >= 800 || y < 592 || y >= 1456)) continue;
      pixels.set(color, (y * w + x) * channels);
    }
  }
  const encoded = run(ffmpeg, 'Technical PNG', ['-f', 'rawvideo', '-pix_fmt', format,
    '-s', w + 'x' + h, '-i', 'pipe:0', '-frames:v', '1', '-threads', '1',
    '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], pixels);
  return {...write(artDir, path, encoded), width: w, height: h};
}

before(() => {
  mkdirSync(join(artDir, 'poses'), {recursive: true});
  mkdirSync(audioDir);
  art = {...baseline, character: 'narrator-v1', source_sha256: sourceHash,
    canvas: {width, height, fps},
    poses: poseIds.map((id, i) => ({id, ...png('poses/' + id + '.png', width, height,
      [...colours[i], 255], true), ground: [540, 1456], view: 'three-quarter',
    emotion: i === 3 ? 'surprise' : 'neutral', mouth_set: i === 1 || i === 2 ? 'talk-front' : null,
    blink: null})),
    mouth_sets: [{id: 'talk-front', compatible_poses: ['P02', 'P03'], rect: [500, 720, 64, 32],
      variants: variants.map((id, i) => ({id, ...png(id + '.png', 64, 32, [40 + i * 45, 22, 22, 255])}))}],
  };
  art.poses[1].blink = {...png('blink.png', 64, 16, [25, 25, 25, 255]), rect: [500, 680, 64, 16]};
  write(artDir, 'manifest.json', art);
  timeline = {fps, frames, poses: poseIds.map((id, i) => ({id, frame: cutFrames[i]})),
    speech: {start_frame: 75, end_frame_exclusive: 150},
    events: [{id: 'gesture', frame: 60}, {id: 'explain', frame: 120}, {id: 'surprise', frame: 225}],
    blinks: [{frame: 90, end_frame_exclusive: 93}],
  };
  const local = {};
  mouths = {};
  for (const [locale, frequency, id] of [['pt-BR', 440, 'open'], ['en-US', 620, 'small-open']]) {
    const wav = join(root, locale + '.wav');
    run(ffmpeg, 'Technical tone', ['-f', 'lavfi', '-i',
      'sine=frequency=' + frequency + ':sample_rate=48000:duration=2.5',
      '-af', 'adelay=2500,apad=whole_len=480000', wav]);
    const mix = readFileSync(wav);
    mouths[locale] = {fps, frames, locale, method: 'rms-approximate',
      cues: [{frame: 0, id: 'closed'}, {frame: 75, id}, {frame: 150, id: 'closed'}]};
    local[locale] = {mix: write(audioDir, locale + '.wav', mix),
      mouth: write(audioDir, locale + '.json', mouths[locale])};
  }
  audio = {...baseline, fps, frames, sample_rate: 48000, samples, locales: local,
    timeline: write(audioDir, 'timeline.json', timeline)};
  write(audioDir, 'manifest.json', audio);
});

after(() => rmSync(root, {recursive: true, force: true}));

function invalidArt(change, reason) {
  const altered = structuredClone(art);
  change(altered);
  write(artDir, 'manifest.json', altered);
  try { assert.throws(() => loadArt(artDir), reason); }
  finally { write(artDir, 'manifest.json', art); }
}

function invalidAudio(key, data, fn, reason) {
  const changed = structuredClone(audio);
  if (key === 'timeline') changed.timeline = write(audioDir, 'bad.json', data);
  else changed.locales['pt-BR'][key] = write(audioDir, 'bad-' + key, data);
  write(audioDir, 'manifest.json', changed);
  try { assert.throws(fn, reason); }
  finally { write(audioDir, 'manifest.json', audio); }
}

test('rejects source, duplicate IDs, stale hashes, non-RGBA, anchor and compatibility errors', () => {
  invalidArt(a => { a.source_sha256 = '0'.repeat(64); }, /source/);
  invalidArt(a => { a.poses.push(a.poses[0]); }, /duplicate/);
  invalidArt(a => { a.poses[0].sha256 = '0'.repeat(64); }, /hash mismatch/);
  invalidArt(a => { a.poses[3].ground[1]--; }, /metadata/);
  invalidArt(a => { a.mouth_sets[0].rect[0] = 1000; a.mouth_sets[0].rect[2] = 100; }, /rectangle/);
  invalidArt(a => { a.mouth_sets[0].compatible_poses.pop(); }, /Incompatible/);
  invalidArt(a => { a.poses[2].view = 'profile'; }, /Incompatible/);
  invalidArt(a => { a.mouth_sets[0].variants.pop(); }, /Missing mouth/);
  const rgb = png('rgb.png', 64, 32, [1, 2, 3], false, 'rgb24');
  invalidArt(a => { Object.assign(a.mouth_sets[0].variants[0], rgb); }, /PNG RGBA/);
});

test('rejects traversal, Windows special paths and junctions out of the package', async () => {
  for (const path of ['../audio/manifest.json', 'poses/../../x', 'C:/outside', 'C:outside',
    '/outside', 'poses\\P01.png', 'poses//P01.png', 'poses/P01.png:stream', 'NUL.png']) {
    assert.throws(() => containedFile(artDir, path), /relative asset path/);
  }
  symlinkSync(audioDir, join(artDir, 'junction'), process.platform === 'win32' ? 'junction' : 'dir');
  invalidArt(a => { a.poses[0].path = 'junction/manifest.json'; }, /outside package/);
  await assert.rejects(render(artDir, audioDir, 'copy', join(artDir, 'junction', 'escaped')),
    /Output root resolves/);
  assert.equal(existsSync(join(audioDir, 'escaped')), false);
});

test('validates timeline, RMS holds and decoded sample count', () => {
  const loaded = loadArt(artDir);
  invalidAudio('timeline', {...timeline, poses: [...timeline.poses].reverse()},
    () => loadAudio(audioDir, loaded), /initial pose/);
  const mouth = mouths['pt-BR'];
  for (const cue of [{frame: 0, id: 'open'}, {frame: 75, id: 'round-o'}, {frame: 74, id: 'open'}]) {
    invalidAudio('mouth', {...mouth, cues: [mouth.cues[0], cue, mouth.cues[2]]},
      () => loadAudio(audioDir, loaded), /mouth cue|opens outside speech/);
  }
  const wav = join(root, 'short.wav');
  run(ffmpeg, 'Short technical tone', ['-f', 'lavfi', '-i',
    'sine=sample_rate=48000:duration=1', wav]);
  invalidAudio('mix', readFileSync(wav), () => verify(artDir, audioDir), /sample count/);
});

test('frame states make complete cuts, preserve speech across frame 120 and keep surprise intact', () => {
  const loaded = loadArt(artDir);
  const {tracks} = loadAudio(audioDir, loaded);
  const {states} = tracks.get('pt-BR');
  const state = i => [states[i].pose, states[i].mouth, states[i].blink];
  for (const [i, expected] of [
    [59, ['P01', null, false]], [60, ['P02', 'closed', false]],
    [74, ['P02', 'closed', false]], [75, ['P02', 'open', false]],
    [89, ['P02', 'open', false]], [90, ['P02', 'open', true]], [93, ['P02', 'open', false]],
    [119, ['P02', 'open', false]], [120, ['P03', 'open', false]],
    [149, ['P03', 'open', false]], [150, ['P03', 'closed', false]],
    [224, ['P03', 'closed', false]], [225, ['P06', null, false]], [299, ['P06', null, false]],
  ]) assert.deepEqual(state(i), expected);
  assert.equal(tracks.get('en-US').states[120].mouth, 'small-open');

  const separate = structuredClone(art);
  separate.poses[2].view = 'profile';
  separate.poses[2].mouth_set = 'talk-profile';
  separate.mouth_sets[0].compatible_poses = ['P02'];
  separate.mouth_sets.push({...separate.mouth_sets[0], id: 'talk-profile',
    compatible_poses: ['P03'], rect: [510, 730, 64, 32]});
  write(artDir, 'manifest.json', separate);
  try {
    const split = loadArt(artDir);
    assert.deepEqual(split.sets.get(split.poses.get('P03').mouth_set).rect, [510, 730, 64, 32]);
    assert.equal(loadAudio(audioDir, split).tracks.get('pt-BR').states[120].mouth, 'open');
  } finally { write(artDir, 'manifest.json', art); }
});

test('source-over keeps transparent pixels and registered alpha edges', () => {
  const dst = Buffer.alloc(12, 100);
  overlay(dst, 4, Buffer.from([255, 0, 0, 0, 200, 0, 50, 128, 13, 14, 15, 255]), [1, 0, 3, 1]);
  assert.deepEqual([...dst], [100, 100, 100, 100, 100, 100, 150, 50, 75, 13, 14, 15]);
});

test('renders all three 10 s previews with real decodes, cue pixels, timestamps and hashes', async () => {
  await assert.rejects(render(artDir, audioDir, '../escape', out), /run name/);
  const destination = await render(artDir, audioDir, 'technical-fixture', out);
  const file = join(destination, 'manifest.json');
  const before = readFileSync(file);
  const manifest = JSON.parse(before);
  assert.equal(manifest.review, 'pending');
  assert.equal(manifest.lip_sync, 'approximate');
  assert.deepEqual(readdirSync(out), ['technical-fixture']);
  for (const {video, contact_sheet, inspection_frames} of Object.values(manifest.outputs)) {
    for (const entry of [video, contact_sheet]) {
      assert.equal(hash(readFileSync(join(destination, entry.path))), entry.sha256);
    }
    const times = JSON.parse(run(ffprobe, 'Frame timestamps', ['-select_streams', 'v:0',
      '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'json',
      join(destination, video.path)])).frames;
    assert.equal(times.length, 300);
    times.forEach((time, frame) => assert.ok(Math.abs(Number(time.best_effort_timestamp_time) -
      frame / 30) <= 0.000001));
    for (const frame of [59, 60, 74, 75, 119, 120, 149, 150, 224, 225, 299]) {
      assert.ok(inspection_frames.some(item => item.frame === frame));
    }
  }
  const preview = join(destination, 'preview-pt-BR.mp4');
  const pixels = (x, y, selected) => run(ffmpeg, 'Cue pixels', ['-i', preview, '-vf',
    'select=' + selected.map(n => 'eq(n\\,' + n + ')').join('+') + ',crop=2:2:' + x + ':' + y,
    '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-threads', '1', '-f', 'rawvideo', 'pipe:1']);
  function near(pixels, expected) {
    assert.equal(pixels.length, expected.length * 12);
    expected.forEach((rgb, i) => rgb.forEach((channel, j) =>
      assert.ok(Math.abs(channel - pixels[i * 12 + j]) < 12)));
  }
  near(pixels(640, 900, [59, 60, 119, 120, 224, 225]), [0, 1, 1, 2, 2, 3].map(i => colours[i]));
  near(pixels(510, 730, [74, 75, 119, 120, 149, 150, 225]),
    [40, 130, 130, 130, 130, 40].map(r => [r, 22, 22]).concat([colours[3]]));
  near(pixels(510, 686, [89, 90, 92, 93]), [colours[1], [25, 25, 25], [25, 25, 25], colours[1]]);
  await assert.rejects(render(artDir, audioDir, 'technical-fixture', out), /already exists/);
  assert.deepEqual(readFileSync(file), before);
});
