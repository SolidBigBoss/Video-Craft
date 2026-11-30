import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { containedFile, hash, sourceHash } from '../../engines/limited-animation/contract.mjs';
import { canvas, mouthBox, mouths, stage, svg } from '../limited_art/art.mjs';
import { draw, initial, narratorProofs, poses } from './narrator.mjs';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const rasterizer = fileURLToPath(new URL('../production_rig/Rasterize.cs', import.meta.url));
const stageBox = [-stage[0], -stage[1], canvas.width / 2, canvas.height / 2];
const ground = [540, 1575];
const stageRect = ([x, y, w, h]) => [2 * (x + stage[0]), 2 * (y + stage[1]), 2 * w, 2 * h];
const mouthRect = stageRect(mouthBox);
const blinkRect = pose => stageRect([174 + (pose.head?.[0] ?? 0), 102 + (pose.head?.[1] ?? 0), 101, 88]);
const json = data => JSON.stringify(data, null, 2) + '\n';

export function run(command, args, input) {
  const result = spawnSync(command, args, { input, windowsHide: true, maxBuffer: 12 * 1024 * 1024 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${command}: ${result.stdout.toString().slice(0, 2000)} ${result.stderr.toString().slice(0, 2000)}`);
  return result.stdout;
}

export function renderVectors(directory, assets, proofs) {
  for (const folder of ['sprite-svg', 'sprites', 'proof-svg']) mkdirSync(join(directory, folder));
  for (const [folder, entries] of [['sprite-svg', assets], ['proof-svg', proofs]]) {
    for (const [id, content] of Object.entries(entries)) writeFileSync(join(directory, folder, id + '.svg'), content);
  }
  const framework = join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319');
  const exe = join(directory, 'rasterize.exe');
  const references = ['WPF/PresentationCore.dll', 'WPF/WindowsBase.dll', 'System.Xaml.dll']
    .map(name => `/reference:${join(framework, name)}`);
  run(join(framework, 'csc.exe'), ['/nologo', `/out:${exe}`, ...references, rasterizer]);
  run(exe, [directory]);
  unlinkSync(exe);
}

export function record(root, path, width, height) {
  return { path, width, height, sha256: hash(readFileSync(containedFile(root, path))) };
}

export function decode(root, entry, ffmpeg) {
  const file = containedFile(root, entry.path);
  const png = readFileSync(file);
  assert.equal(hash(png), entry.sha256, entry.path + ' SHA-256');
  assert.equal(png.subarray(0, 16).toString('hex'), '89504e470d0a1a0a0000000d49484452', entry.path);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]],
    [entry.width, entry.height, 8, 6], entry.path);
  const raw = run(ffmpeg, ['-v', 'error', '-xerror', '-i', file, '-frames:v', '1',
    '-pix_fmt', 'rgba', '-threads', '1', '-f', 'rawvideo', '-']);
  assert.equal(raw.length, entry.width * entry.height * 4, entry.path);
  return raw;
}

export function bounds(raw, width, height) {
  let left = width, top = height, right = -1, bottom = -1, partial = 0;
  for (let y = 0, i = 3; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const alpha = raw[i];
      if (!alpha) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = y;
      partial += alpha < 255;
    }
  }
  return { box: [left, top, right, bottom], partial };
}

export function crop(raw, stride, [x, y, w, h]) {
  return Buffer.concat(Array.from({ length: h }, (_, row) => {
    const offset = ((y + row) * stride + x) * 4;
    return raw.subarray(offset, offset + w * 4);
  }));
}

export function blinkOverlay(before, after, stride, rect) {
  assert.equal(before.length, after.length);
  const from = crop(before, stride, rect);
  const to = crop(after, stride, rect);
  const overlay = Buffer.alloc(to.length);
  let changed = 0;
  const [x, y, w, h] = rect;
  for (let row = 0, start = 0; start < before.length; row++, start += stride * 4) {
    const end = start + stride * 4;
    const skipStart = row < y || row >= y + h ? end : start + x * 4;
    const skipEnd = row < y || row >= y + h ? end : skipStart + w * 4;
    assert.ok(before.subarray(start, skipStart).equals(after.subarray(start, skipStart))
      && before.subarray(skipEnd, end).equals(after.subarray(skipEnd, end)), 'Blink escaped its rectangle');
  }
  for (let offset = 0; offset < to.length; offset += 4) {
    if (from.readUInt32BE(offset) === to.readUInt32BE(offset)) continue;
    assert.equal(to[offset + 3], 255, 'Blink would overpaint a translucent edge');
    to.copy(overlay, offset, offset, offset + 4);
    changed++;
  }
  assert.ok(changed > 0, 'Blink pixels are identical');
  return overlay;
}

function encode(raw, width, height, output, ffmpeg) {
  run(ffmpeg, ['-v', 'error', '-n', '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size',
    `${width}x${height}`, '-i', '-', '-frames:v', '1', '-pix_fmt', 'rgba', '-threads', '1', output], raw);
}

function vectorPixels(directory, id, ffmpeg) {
  return decode(directory, record(directory, `sprites/${id}.png`, canvas.width, canvas.height), ffmpeg);
}

function assertMouth(base, variant, [,, width, height], id) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = 4 * (y * width + x);
      assert.equal(variant[offset + 3], 255, id + ' mouth opacity');
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        assert.equal(variant.readUInt32BE(offset), base.readUInt32BE(offset), id + ' mouth seam');
      }
    }
  }
}

export function verifyNarrator(directory, manifest, ffmpeg, baseline,
  specifications = manifest.poses.length === initial.length ? initial : poses) {
  const root = realpathSync(directory);
  assert.equal(manifest.source_sha256, sourceHash);
  assert.deepEqual([manifest.schema_version, manifest.character, manifest.status, manifest.review, manifest.canvas],
    [1, 'narrator-v1', 'candidate', 'pending', canvas]);
  assert.deepEqual(manifest.poses.map(pose => pose.id), specifications.map(pose => pose.id));
  assert.equal(manifest.mouth_sets.length, 1);
  const [set] = manifest.mouth_sets;
  assert.deepEqual([set.id, set.rect, set.compatible_poses, set.variants.map(variant => variant.id)],
    ['talk-front', mouthRect, ['P02', 'P03'], Object.keys(mouths)]);
  assert.equal(new Set(set.variants.map(variant => variant.sha256)).size, Object.keys(mouths).length);
  const overlays = set.variants.map(variant => decode(root, variant, ffmpeg));
  for (const [index, variant] of set.variants.entries()) {
    assert.deepEqual([variant.width, variant.height], mouthRect.slice(2));
    assertMouth(overlays[0], overlays[index], mouthRect, variant.id);
  }
  if (baseline) {
    assert.equal(baseline.schema_version, 1);
    const old = baseline.mouth_sets.find(item => item.id === set.id);
    assert.deepEqual([old.rect, old.compatible_poses, old.variants.map(item => [item.id, item.sha256])],
      [set.rect, set.compatible_poses, set.variants.map(item => [item.id, item.sha256])]);
  }
  const stats = {};
  for (const [index, pose] of manifest.poses.entries()) {
    const specification = specifications[index];
    const { width, height } = canvas;
    assert.deepEqual([pose.width, pose.height, pose.ground, pose.mouth_set, pose.view, pose.emotion],
      [width, height, ground, specification.speaking ? set.id : null, 'three-quarter', specification.emotion]);
    const vector = `sprite-svg/${pose.id}.svg`;
    assert.deepEqual(pose.svg, record(root, vector, width, height), pose.id + ' SVG record');
    const raw = decode(root, pose, ffmpeg);
    const { box, partial } = bounds(raw, width, height);
    const [left, top, right, bottom] = box;
    assert.ok(left > 0 && right < width - 1 && top > 0 && partial > 0, pose.id + ' silhouette');
    assert.equal(bottom, ground[1], pose.id + ' sole baseline');
    for (const { wrist } of specification.hands) {
      const [x, y] = wrist.map((value, axis) => 2 * (value + stage[axis]));
      assert.equal(raw[(y * width + x) * 4 + 3], 255, pose.id + ' cuff');
    }
    if (pose.mouth_set) assert.ok(crop(raw, width, mouthRect).equals(overlays[0]), pose.id + ' mouth registration');
    if (specification.blink) {
      assert.deepEqual(pose.blink.rect, blinkRect(specification));
      assert.deepEqual([pose.blink.width, pose.blink.height], pose.blink.rect.slice(2));
      assert.ok(pose.blink.rect[1] + pose.blink.height <= mouthRect[1], pose.id + ' eye and mouth separation');
      const blink = decode(root, pose.blink, ffmpeg);
      const base = crop(raw, width, pose.blink.rect);
      let changed = 0;
      for (let offset = 0; offset < blink.length; offset += 4) {
        if (!blink[offset + 3]) continue;
        assert.equal(blink[offset + 3], 255);
        assert.equal(base[offset + 3], 255);
        assert.notEqual(blink.readUInt32BE(offset), base.readUInt32BE(offset));
        changed++;
      }
      assert.ok(changed > 0, pose.id + ' blink differs');
    } else assert.equal(pose.blink, null);
    stats[pose.id] = { box, partial };
  }
  return stats;
}

export function beginPackage(target) {
  assert.ok(!existsSync(target), 'Candidate already exists: ' + target);
  mkdirSync(join(repo, 'tools'), { recursive: true });
  const toolsDir = realpathSync(join(repo, 'tools'));
  assert.equal(relative(realpathSync(repo), toolsDir), 'tools', 'Output tools directory redirects');
  mkdirSync(dirname(target), { recursive: true });
  const parent = realpathSync(dirname(target));
  const local = relative(toolsDir, parent);
  assert.ok(local && !isAbsolute(local) && local !== '..' && !local.startsWith('..' + sep),
    'Output resolves outside workspace tools');
  return realpathSync(mkdtempSync(join(parent, '.proof-')));
}

export function buildNarrator(directory, ffmpeg, baseline, selected, {
  drawPose = draw, proofs = narratorProofs(), origin = 'Video Craft narrator vector artwork, cycles 008 and 010',
} = {}) {
  const vectors = Object.fromEntries(selected.map(pose => [pose.id, svg(stageBox, drawPose(pose))]));
  for (const pose of selected.filter(pose => pose.blink)) {
    vectors['blink-' + pose.id] = svg(stageBox, drawPose(pose, 'closed', true));
  }
  renderVectors(directory, vectors, proofs);
  for (const folder of ['poses', 'blinks', 'mouths/talk-front']) mkdirSync(join(directory, folder), { recursive: true });
  const artwork = selected.map(pose => {
    const path = `poses/${pose.id}.png`;
    const { width, height } = canvas;
    renameSync(join(directory, `sprites/${pose.id}.png`), join(directory, path));
    const recordPose = record(directory, path, width, height);
    let blink = null;
    if (pose.blink) {
      const rect = blinkRect(pose);
      const [,, w, h] = rect;
      const blinkPath = `blinks/${pose.id}.png`;
      const raw = blinkOverlay(decode(directory, recordPose, ffmpeg),
        vectorPixels(directory, 'blink-' + pose.id, ffmpeg), width, rect);
      encode(raw, w, h, join(directory, blinkPath), ffmpeg);
      blink = { ...record(directory, blinkPath, w, h), rect };
    }
    const vector = `sprite-svg/${pose.id}.svg`;
    return { id: pose.id, ...recordPose, ground, view: 'three-quarter', emotion: pose.emotion,
      mouth_set: pose.speaking ? 'talk-front' : null, blink, svg: record(directory, vector, width, height) };
  });
  const [,, w, h] = mouthRect;
  const variants = baseline.mouth_sets[0].variants.map(({ id, path, sha256 }) => {
    assert.ok(Object.hasOwn(mouths, id), 'Invalid 008 mouth ID');
    assert.equal(path, `mouths/talk-front/${id}.png`);
    const bytes = readFileSync(containedFile(baseline.root, path));
    assert.equal(hash(bytes), sha256, path);
    writeFileSync(join(directory, path), bytes, { flag: 'wx' });
    return { id, ...record(directory, path, w, h) };
  });
  const manifest = {
    schema_version: 1, character: 'narrator-v1', source_sha256: sourceHash,
    status: 'candidate', review: 'pending', canvas, poses: artwork,
    provenance: { origin,
      license: 'Internal project artwork. External release pending rights review.' },
    mouth_sets: [{ id: 'talk-front', compatible_poses: ['P02', 'P03'], rect: mouthRect, variants }],
  };
  const stats = verifyNarrator(directory, manifest, ffmpeg, baseline, selected);
  writeFileSync(join(directory, 'manifest.json'), json(manifest), { flag: 'wx' });
  return stats;
}

function main([mode, source, ffmpeg, prior]) {
  assert.ok(['core', 'narrator', 'verify'].includes(mode) && source && ffmpeg && prior,
    'Usage: node build.mjs <core|narrator|verify> <official.png> <ffmpeg.exe> <008-directory>');
  assert.equal(hash(readFileSync(source)), sourceHash, 'Official reference SHA-256');
  const root = realpathSync(prior);
  const baseline = { ...JSON.parse(readFileSync(containedFile(root, 'manifest.json'), 'utf8')), root };
  const target = join(repo, 'tools/rig-batch-010', mode === 'core' ? 'core-proof' : 'narrator-candidate');
  if (mode === 'verify') {
    console.log(JSON.stringify(verifyNarrator(target, JSON.parse(readFileSync(join(target, 'manifest.json'), 'utf8')), ffmpeg, baseline)));
    return;
  }
  const directory = beginPackage(target);
  console.log('Working directory:', directory);
  console.log(JSON.stringify(buildNarrator(directory, ffmpeg, baseline, mode === 'core' ? initial : poses)));
  renameSync(directory, target);
  console.log('Manifest SHA-256:', hash(readFileSync(join(target, 'manifest.json'))));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2));
}
