import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';

const root = process.env.VC_ART_017_ROOT;
const sharpModule = process.env.VC_ART_017_SHARP;
const ffmpeg = process.env.VC_ART_017_FFMPEG;

test('017 package hashes, registration, anatomy and raster contacts', { skip: !root || !sharpModule }, async () => {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  const directory = realpathSync(root);
  const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json')));
  const read = record => {
    const bytes = readFileSync(containedFile(directory, record.path));
    assert.equal(hash(bytes), record.sha256, record.path);
    return bytes;
  };
  const { canvas, ground_y, poses } = manifest;
  assert.equal(poses.length, 5);
  assert.equal(manifest.facing, 'right');
  assert.equal(manifest.playback, 'one-shot');
  const distinct = new Set();
  let end = 0;
  for (const [index, pose] of poses.entries()) {
    assert.equal(pose.interval[0], end);
    end = pose.interval[1];
    assert.ok(end > pose.interval[0]);
    assert.deepEqual(pose.anchors.registration, [0, 0]);
    assert.deepEqual(pose.anchors.near.contact, [450, ground_y]);
    const expectedFar = [[280, ground_y], null, null, [602, ground_y], [602, ground_y]][index];
    assert.deepEqual(pose.anchors.far.contact, expectedFar);
    for (const side of ['near', 'far']) {
      const { hip, joint, foot } = pose.anchors[side];
      const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      assert.ok(Math.abs(distance(hip, joint) - 156) < 1e-6);
      assert.ok(Math.abs(distance(joint, foot) - 152) < 1e-6);
    }
    const png = read(pose.png);
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual({ width: info.width, height: info.height }, canvas);
    const vector = read(pose.svg);
    assert.deepEqual(await sharp(vector).ensureAlpha().raw().toBuffer(), data);
    distinct.add(pose.png.sha256);
    const alpha = (x, y) => data[(y * info.width + x) * 4 + 3];
    for (const { contact, foot } of [pose.anchors.near, pose.anchors.far]) {
      assert.ok(alpha(foot[0], foot[1]) > 200);
      if (contact) assert.ok(alpha(contact[0], ground_y - 2) > 200);
      else {
        const isolated = Buffer.from(vector.toString('utf8').replace(/<g id="leg-near"[^>]*>.*?<\/g>/, ''));
        const swing = await sharp(isolated).ensureAlpha().raw().toBuffer();
        assert.equal(swing[((ground_y - 2) * info.width + foot[0]) * 4 + 3], 0);
      }
    }
    assert.ok(data.every((value, offset) => offset % 4 !== 3 || value === 0 ||
      (Math.floor(offset / 4 / info.width) < ground_y &&
        Math.floor(offset / 4) % info.width > 0 && Math.floor(offset / 4) % info.width < info.width - 1)),
    'Silhouette must stay above ground and inside the side margins');
    const preview = await sharp(read(pose.preview)).metadata();
    assert.deepEqual([preview.width, preview.height], [360, 640]);
  }
  assert.equal(end, manifest.frames);
  assert.equal(end, manifest.fps);
  assert.equal(distinct.size, poses.length);
  const sheet = await sharp(read(manifest.sheet)).metadata();
  assert.deepEqual([sheet.width, sheet.height], [900, 354]);
  read(manifest.proof);
});

test('017 proof fully decodes with 30 frames at 360 x 640', { skip: !root || !ffmpeg }, () => {
  const proof = join(root, 'motion-proof-360.mp4');
  const decoded = spawnSync(ffmpeg, ['-nostdin', '-v', 'error', '-xerror', '-i', proof, '-f', 'null', '-']);
  if (decoded.error) throw decoded.error;
  assert.equal(decoded.status, 0, decoded.stderr.toString());
  const inspected = spawnSync(join(dirname(ffmpeg), 'ffprobe.exe'),
    ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', proof], { encoding: 'utf8' });
  if (inspected.error) throw inspected.error;
  assert.equal(inspected.status, 0, inspected.stderr);
  const { streams } = JSON.parse(inspected.stdout);
  assert.equal(streams.length, 1);
  const { width, height, r_frame_rate, nb_read_frames, codec_name, duration } = streams[0];
  assert.deepEqual([width, height, r_frame_rate, nb_read_frames, codec_name], [360, 640, '30/1', '30', 'h264']);
  assert.equal(Number(duration), 1);
});
