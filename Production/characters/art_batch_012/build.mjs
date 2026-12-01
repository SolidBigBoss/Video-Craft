import assert from 'node:assert/strict';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { containedFile, hash, sourceHash } from '../../engines/limited-animation/contract.mjs';
import { stage } from '../limited_art/art.mjs';
import { backgrounds, label, place, rect, sheet } from '../art_batch_011/narrator.mjs';
import { beginPackage, buildNarrator, crop, decode, record, run, verifyNarrator } from '../art_batch_010/build.mjs';
import { design, draw, glove, poses } from './narrator.mjs';

export const target = 'tools/rig-batch-012/narrator-candidate';
export const manifest = root => ({
  ...JSON.parse(readFileSync(containedFile(root, 'manifest.json'), 'utf8')), root,
});

function gallery(entries, columns, width, height, title, art) {
  return sheet(12 + columns * (width + 12), 50 + Math.ceil(entries.length / columns) * (height + 30),
    label(12, 24, title) + entries.map((entry, index) => {
      const x = 12 + index % columns * (width + 12);
      const y = 50 + Math.floor(index / columns) * (height + 30);
      const bg = backgrounds[index % 2];
      const clip = 'panel-' + index;
      const panel = rect(x, y, width, height, bg);
      return label(x, y - 5, entry.label) + panel
        + '<defs><clipPath id="' + clip + '">' + panel + '</clipPath></defs>'
        + '<g clip-path="url(#' + clip + ')">' + art(entry, x, y) + '</g>';
    }).join(''));
}

const hands = poses.map(pose => ({ pose, label: pose.id }));
const gestures = poses.flatMap(pose => pose.hands.map(({ wrist }, side) => ({
  pose, side, wrist, label: `${pose.id} / ${side ? 'E' : 'D'} / ${design[pose.id][side][0]}`,
})));
const proofs = {
  'contact-sheet': gallery(hands, 4, 270, 480, '012 / quadro vertical reduzido a 270 px', ({ pose }, x, y) =>
    place(x + stage[0] / 2, y + stage[1] / 2, 0.5, draw(pose))),
  'gloves-sheet': gallery(gestures, 4, 340, 340, '012 / direita e esquerda anatomicas', ({ pose, side, wrist }, x, y) =>
    place(x + 170 - 1.25 * wrist[0], y + 170 - 1.25 * wrist[1], 1.25, glove(pose, side))),
  'closeup-hands-all': gallery(hands, 3, 540, 440, '012 / luvas com punhos e bracos', ({ pose }, x, y) =>
    place(x + stage[0], y - 105, 1, draw(pose))),
};

function comparisons(directory, ffmpeg, prior, current, name, entries, roi, scale) {
  const [,, w, h] = roi;
  const panelW = Math.round(w * scale), panelH = Math.round(h * scale);
  const width = 2 * panelW, height = entries.length * panelH;
  const result = Buffer.alloc(width * height * 4, 255);
  for (const [row, id] of entries.entries()) {
    const bg = backgrounds[row % 2].slice(1).match(/../g).map(channel => parseInt(channel, 16));
    for (const [col, version] of [prior, current].entries()) {
      const pose = version.poses.find(entry => entry.id === id);
      const raw = crop(decode(version.root, pose, ffmpeg), pose.width, roi);
      for (let y = 0; y < panelH; y++) {
        for (let x = 0; x < panelW; x++) {
          const src = (Math.floor(y / scale) * w + Math.floor(x / scale)) * 4;
          const dst = ((row * panelH + y) * width + col * panelW + x) * 4;
          const alpha = raw[src + 3] / 255;

          for (let c = 0; c < 3; c++) result[dst + c] = Math.round(raw[src + c] * alpha + bg[c] * (1 - alpha));
        }
      }
    }
  }
  run(ffmpeg, ['-v', 'error', '-n', '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size',
    `${width}x${height}`, '-i', '-', '-frames:v', '1', '-threads', '1', join(directory, name + '.png')], result);
}

function diff(before, after, width, top = 0) {
  let changed = 0;
  const box = [width, Infinity, -1, -1];
  for (let i = 0; i < before.length; i += 4) {
    if (before.readUInt32LE(i) === after.readUInt32LE(i)) continue;
    const x = (i / 4) % width, y = Math.floor(i / 4 / width) + top;
    changed++;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return { changed, bounds: changed ? box : null };
}

export function verify(directory, ffmpeg, prior008, prior011) {
  const candidate = manifest(directory);
  verifyNarrator(directory, candidate, ffmpeg, prior008, poses);
  const feet = [0, 1314, 1080, 606];
  const belowTorso = [0, 1200, 1080, 720];
  assert.deepEqual(candidate.mouth_sets, prior011.mouth_sets);
  const evidence = candidate.poses.map((pose, index) => {
    const original = prior011.poses[index];
    assert.deepEqual([pose.id, pose.ground, pose.blink], [original.id, original.ground, original.blink]);
    const before = decode(prior011.root, original, ffmpeg);
    const after = decode(directory, pose, ffmpeg);
    const a = crop(before, pose.width, feet), b = crop(after, pose.width, feet);
    const pixels = diff(a, b, pose.width, feet[1]);
    assert.equal(pixels.changed, 0, pose.id + ' feet: ' + JSON.stringify(pixels));
    const full = diff(before, after, pose.width);
    assert.ok(full.changed > 0, pose.id + ' changed gloves');
    return {
      id: pose.id, original_png_sha256: original.sha256, candidate_png_sha256: pose.sha256,
      feet_011_rgba_sha256: hash(a), feet_012_rgba_sha256: hash(b), feet: pixels,
      below_torso: diff(crop(before, pose.width, belowTorso), crop(after, pose.width, belowTorso), pose.width, belowTorso[1]),
      full,
    };
  });
  return {
    coordinates: 'x, y, width, height; bounds are inclusive; hashes are decoded RGBA bytes',
    feet_roi: feet, below_torso_roi: belowTorso,
    manifest_011_sha256: hash(readFileSync(containedFile(prior011.root, 'manifest.json'))),
    manifest_012_sha256: hash(readFileSync(containedFile(directory, 'manifest.json'))),
    poses: evidence,
  };
}

function main([mode, source, ffmpeg, path008, path011]) {
  assert.ok(['build', 'verify'].includes(mode) && source && ffmpeg && path008 && path011,
    'Usage: node build.mjs <build|verify> <official.png> <ffmpeg.exe> <008-directory> <011-directory>');
  assert.equal(hash(readFileSync(source)), sourceHash, 'Official reference SHA-256');
  const prior008 = manifest(path008), prior011 = manifest(path011);
  const output = resolve(fileURLToPath(new URL('../../../', import.meta.url)), target);
  if (mode === 'verify') {
    const evidence = verify(output, ffmpeg, prior008, prior011);
    assert.deepEqual(JSON.parse(readFileSync(join(output, 'foot-preservation.json'), 'utf8')), evidence);
    console.log(JSON.stringify(evidence));
    return;
  }
  const directory = beginPackage(output);
  console.log('Working directory:', directory);
  buildNarrator(directory, ffmpeg, prior008, poses, {
    drawPose: draw, proofs, origin: 'Video Craft original narrator artwork, glove revision 012',
  });
  const evidence = verify(directory, ffmpeg, prior008, prior011);
  writeFileSync(join(directory, 'foot-preservation.json'), JSON.stringify(evidence, null, 2) + '\n');
  const current = manifest(directory);
  comparisons(directory, ffmpeg, prior011, current, 'before-after-P05', ['P05'], [190, 615, 620, 530], 1);
  comparisons(directory, ffmpeg, prior011, current, 'before-after-hands', poses.map(({ id }) => id),
    [0, 500, 1080, 820], 0.5);
  for (const name of [...Object.keys(proofs), 'before-after-P05', 'before-after-hands']) {
    console.log(name, record(directory, name + '.png').sha256);
  }
  renameSync(directory, output);
  console.log('Manifest SHA-256:', evidence.manifest_012_sha256);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main(process.argv.slice(2));
