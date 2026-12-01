import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {readJson, sha256} from '../contracts/scene-timeline.mjs';
import {placement, renderStatic, validateStatic, wrapCaption} from '../engines/adapters/static-ffmpeg.mjs';

const root = fileURLToPath(new URL('../contracts/fixtures/benchmark/', import.meta.url));
const fixture = () => readJson(join(root, 'paper-and-ink.json'));

test('static validation rejects capabilities, actions, rotation, bad bounds and changed assets', () => {
  for (const [change, error] of [
    [doc => doc.requires.push('video'), /Unsupported capabilities: video/],
    [doc => doc.actions.push('walk'), /Unsupported capabilities: actions/],
    [doc => { doc.scenes[0].shots[0].layers[0].rotation = 90; }, /zero rotation/],
    [doc => { doc.scenes[0].shots[0].camera.zoom = 100; }, /Scaled layer/],
    [doc => { doc.dimensions.width = 641; }, /even canvas/],
    [doc => { doc.assets[0].path = 'assets/../outside.png'; }, /path/i],
    [doc => { doc.assets[0].sha256 = '0'.repeat(64); }, /changed asset/],
  ]) {
    const doc = fixture();
    change(doc);
    assert.throws(() => validateStatic(doc, root), error);
  }
});

test('anchor, signed crop position and camera zoom use the scaled layer box', () => {
  assert.deepEqual(placement({
    size: {width: 100, height: 50}, scale: 0.5, position: {x: 20, y: 50},
    anchor: {x: 0.5, y: 1},
  }, {position: {x: 10, y: 8}, zoom: 2}), {width: 100, height: 50, factor: 1, x: -30, y: 34});
  assert.deepEqual(wrapCaption('Sinal às seis\nextraordinário', 8),
    ['Sinal às', 'seis', 'extraordinário']);
});

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const ffprobe = ffmpeg && join(ffmpeg, '..', process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
const font = process.env.VC_STATIC_FONT;

function media(executable, args) {
  const result = spawnSync(executable, args, {encoding: 'utf8', windowsHide: true});
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result;
}

test('real render preserves rational timestamps, partial overlays, captions and unnormalized overlapping audio',
  {skip: ffmpeg && font ? false : 'Set VIDEO_CRAFT_AUDIO_FFMPEG and VC_STATIC_FONT'}, t => {
    const work = mkdtempSync(join(tmpdir(), 'static-render-'));
    t.after(() => rmSync(work, {recursive: true, force: true}));
    const output = join(work, 'test.mp4');
    const document = fixture();
    document.fps = {numerator: 30000, denominator: 1001};
    const first = document.scenes[0];
    const [wide, detail] = first.shots;
    first.shots = [wide];
    first.interval = {...wide.interval};
    document.scenes.push({id: 'second', interval: {...detail.interval}, shots: [detail]});
    wide.layers.find(layer => layer.id === 'marker').interval = {start: 10, end: 20};
    const caption = document.captions[0];
    document.captions = [{...caption, interval: {start: 40, end: 50}}, caption];
    const cue = document.audio[0];
    document.audio = [
      {...cue, interval: {start: 30, end: 42}, gain: 0.25},
      {...cue, interval: {start: 90, end: 102}, source_start: 1, gain: 0.25},
      {...cue, interval: {start: 90, end: 102}, source_start: 1, gain: 0.25},
    ];
    const options = {output, ffmpeg, ffprobe, font};
    const evidence = renderStatic(document, root, options);
    const result = JSON.parse(media(ffprobe, ['-v', 'error', '-select_streams', 'v',
      '-show_frames', '-show_streams', '-show_entries', 'stream=avg_frame_rate,time_base,width,height:frame=pts',
      '-of', 'json', output]).stdout);
    assert.equal(result.streams[0].avg_frame_rate, '30000/1001');
    assert.equal(result.streams[0].time_base, '1/30000');
    assert.deepEqual(result.frames.map(frame => frame.pts), Array.from({length: 180}, (_, i) => i * 1001));
    const decoded = media(ffmpeg, ['-v', 'error', '-xerror', '-i', output, '-an',
      '-vf', "select='eq(n,5)+eq(n,15)+eq(n,45)+eq(n,55)+eq(n,100)+eq(n,165)',scale=160:90",
      '-f', 'framemd5', '-']).stdout;
    const hashes = decoded.split('\n').filter(line => /^0,/.test(line)).map(line => line.split(',').at(-1).trim());
    assert.equal(hashes.length, 6);
    assert.notEqual(hashes[0], hashes[1]);
    assert.notEqual(hashes[2], hashes[3]);
    assert.notEqual(hashes[4], hashes[5]);
    const mean = (start, duration) => Number(media(ffmpeg, ['-hide_banner', '-ss', start,
      '-i', output, '-t', duration, '-vn', '-af', 'volumedetect', '-f', 'null', '-']).stderr
      .match(/mean_volume: (-?[\d.]+) dB/)[1]);
    const single = mean('1.08', '0.20');
    const double = mean('3.09', '0.20');
    assert.ok(Math.abs(double - single - 6.02) < 0.5, `single=${single}, double=${double}`);
    assert.ok(mean('2', '0.30') < -80);
    assert.throws(() => renderStatic(document, root, options), /EEXIST/);
    assert.equal(sha256(output), evidence.sha256);
    document.audio[0].source_start = 1000;
    assert.throws(() => renderStatic(document, root, {...options, output: join(work, 'bad.mp4')}), /source duration/);
    assert.deepEqual(readdirSync(work), ['test.mp4']);
  });
