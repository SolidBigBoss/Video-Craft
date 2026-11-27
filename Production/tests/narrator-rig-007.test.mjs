import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {digest, officialSource} from '../engines/asset-rig/contract.mjs';
import {expressions, loadCandidate, required} from '../engines/narrator-rig/contract.mjs';
import {add, cubicPoint, distance, pose} from '../engines/narrator-rig/motion.mjs';
import {backgrounds, height, paintHose, renderFrame, width} from '../engines/narrator-rig/raster.mjs';
import {decodeLayer, encode, verifyVideo, writeStill} from '../engines/narrator-rig/render.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const reference = join(repo, 'Production/characters/references/narrator-v1.png');
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG ??
  join(repo, 'tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe');
const style = {color: '#17151a', arm_width: 24, leg_width: 28};
const joints = {
  neck: [530, 800], shoulder_left: [457, 838], shoulder_right: [605, 838],
  wrist_left: [421, 1000], wrist_right: [645, 1000], hip_left: [481, 974],
  hip_right: [579, 974], ankle_left: [466, 1210], ankle_right: [594, 1210],
};
const faces = Object.fromEntries(expressions.map(name => [name, 'test-' + name]));
const boxes = {
  head: [140, 126, joints.neck, [70, 113]],
  torso: [184, 195, joints.neck, [92, 10]],
  'glove-left': [60, 53, joints.wrist_left], 'glove-right': [60, 53, joints.wrist_right],
  'boot-left': [75, 50, joints.ankle_left], 'boot-right': [75, 50, joints.ankle_right],
  eyes: [46, 20, [530, 743]], mouth: [28, 16, [530, 770]],
};
const color = [23, 21, 26];
const pixel = (rgb, [x, y]) => {
  const off = (Math.floor(y * 2) * width + Math.floor(x * 2)) * 3;
  return [...rgb.subarray(off, off + 3)];
};

function geometry() {
  const layers = new Map([...required, ...Object.values(faces)].map(id => {
    const [width, height, at, anchor = [width / 2, height / 2]] = boxes[id] ?? boxes.mouth;
    return [id, {id, width, height, at, anchor}];
  }));
  return {joints, layers, style, faces};
}

test('anatomical pivots, cuff registration, and bounded limb extension on all 360 frames', () => {
  const rig = geometry();
  for (let i = 0; i < 360; i++) {
    const current = pose(rig, i);
    assert.deepEqual(current.neck, add(joints.neck, current.mounts.torso));
    for (const id of ['eyes', 'mouth', ...Object.values(faces)]) {
      assert.deepEqual(current.mounts[id], current.mounts.head);
    }
    for (const part of current.limbs) {
      const arm = part.kind === 'arm';
      const start = joints[(arm ? 'shoulder_' : 'hip_') + part.side];
      const end = joints[(arm ? 'wrist_' : 'ankle_') + part.side];
      const mount = current.mounts[(arm ? 'glove-' : 'boot-') + part.side];
      assert.deepEqual(cubicPoint(part.points, 0), add(start, current.mounts.torso));
      assert.ok(distance(cubicPoint(part.points, 1), add(end, mount)) < 1e-9);
      assert.ok(distance(part.points[0], part.end) / distance(start, end) > .53);
      assert.ok(distance(part.points[0], part.end) / distance(start, end) < 1.6);
    }
  }
  assert.throws(() => pose(rig, 360), RangeError);
  for (const boundary of [90, 180, 270]) {
    for (const [id, mount] of Object.entries(pose(rig, boundary).mounts)) {
      assert.ok(distance(mount, pose(rig, boundary - 1).mounts[id]) < 1e-8);
    }
  }
});

test('cadence, planted feet, anticipation, expression and follow-through', () => {
  const rig = geometry();
  const at = frame => pose(rig, frame);
  for (const [side, from, to] of [['right', 0, 22], ['left', 22, 44],
    ['right', 44, 66], ['left', 66, 89]]) {
    const key = 'boot-' + side;
    for (let i = from; i <= to; i++) assert.deepEqual(at(180 + i).mounts[key], at(180 + from).mounts[key]);
  }
  for (const [frame, side] of [[191, 'left'], [213, 'right'], [235, 'left'], [257, 'right']]) {
    assert.ok(at(frame).mounts['boot-' + side][1] < -10);
  }
  assert.equal(at(26).expression, 'blink');
  assert.ok(at(106).mounts['glove-right'][1] > 0);
  assert.ok(at(134).mounts['glove-right'][1] < -90);
  assert.ok(at(148).mounts['glove-right'][1] > at(134).mounts['glove-right'][1]);
  assert.equal(at(300).expression, 'surprise');
  assert.equal(at(359).expression, 'closed');
});

test('opaque continuous rounded strokes cover both ends and the sampled centerline', () => {
  const rig = geometry();
  const rgb = Buffer.alloc(width * height * 3);
  for (const frame of [0, 134, 191, 257, 300]) {
    for (const part of pose(rig, frame).limbs) {
      rgb.fill(0);
      paintHose(rgb, part, color);
      for (let i = 0; i <= 100; i++) assert.deepEqual(pixel(rgb, cubicPoint(part.points, i / 100)), color);
      assert.deepEqual(pixel(rgb, [part.end[0] + part.width * .4, part.end[1]]), color);
    }
  }
});

function media(args, input) {
  const result = spawnSync(ffmpeg, ['-nostdin', '-v', 'error', ...args],
    {input, maxBuffer: 8 * 2 ** 20, timeout: 30000});
  assert.equal(result.status, 0, String(result.error ?? result.stderr));
  return result.stdout;
}

test('package validation and 2x/Lanczos static assembly with isolated geometric RGBA fixtures', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'narrator-007-fixture-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const rig = geometry();
  const layers = [...rig.layers.values()].map((layer, i) => {
    const {width, height} = layer;
    const rgb = i % 2 ? [202, 42, 61] : [248, 207, 155];
    const image = media(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', width + 'x' + height,
      '-i', 'pipe:0', '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'],
    Buffer.alloc(width * height * 4, Buffer.from([...rgb, 255])));
    const path = 'rect-' + i + '.png';
    writeFileSync(join(directory, path), image);
    return {...layer, path, sha256: digest(image)};
  });
  const data = {version: 1, source_sha256: officialSource, coordinate_system: 'stage-px',
    canvas: {width: 1080, height: 1920}, review: 'pending', layers,
    joints, limb_style: style, expressions: faces};
  const publish = manifest => writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest));
  publish(data);
  const loaded = loadCandidate(directory, reference);
  for (const layer of loaded.layers.values()) layer.rgba = decodeLayer(layer);
  for (const [name, background] of Object.entries(backgrounds)) {
    const pixels = renderFrame(loaded, 0, background);
    assert.notDeepEqual(pixel(pixels, [530, 800]), background);
    const arm = pose(loaded, 0).limbs[0];
    for (let i = 0; i <= 100; i++) assert.notDeepEqual(pixel(pixels, cubicPoint(arm.points, i / 100)), background);
    const frame = join(directory, name + '.png');
    writeStill(pixels, frame);
    const png = readFileSync(frame);
    assert.equal(png.readUInt32BE(16), 1080);
    assert.equal(png.readUInt32BE(20), 1920);
    const downsampled = media(['-i', frame, '-frames:v', '1', '-threads', '1',
      '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1']);
    const edge = (820 * 1080 + 438) * 3;
    const interior = [...downsampled.subarray(edge + 36, edge + 39)];
    assert.notDeepEqual(interior, background);
    assert.ok(Array.from({length: 7}, (_, i) => edge + (i - 3) * 3).some(offset => {
      const sample = [...downsampled.subarray(offset, offset + 3)];
      return sample.some((channel, i) => channel > Math.min(background[i], interior[i]) &&
        channel < Math.max(background[i], interior[i]));
    }));
  }
  const sample = join(directory, 'geometry-codec-fixture.mp4');
  await encode(loaded, 133, 3, sample);
  assert.deepEqual(verifyVideo(sample, 3), {frames: 3, duration_seconds: .1});
  assert.throws(() => verifyVideo(sample, 4), /format or frame timestamps/);
  for (const [change, expected] of [
    [{source_sha256: '0'.repeat(64)}, /source hash/],
    [{review: 'approved'}, /review/],
    [{expressions: {...faces, blink: 'torso'}}, /expression/],
    [{layers: layers.slice(1)}, /Required layers/],
    [{layers: [{...layers[0], path: '../outside.png'}, ...layers.slice(1)]}, /package-relative/],
    [{layers: [{...layers[0], sha256: '0'.repeat(64)}, ...layers.slice(1)]}, /hash or RGBA/],
    [{layers: [{...layers[0], width: layers[0].width + 1}, ...layers.slice(1)]}, /hash or RGBA/],
  ]) {
    publish({...data, ...change});
    assert.throws(() => loadCandidate(directory, reference), expected);
  }
});
