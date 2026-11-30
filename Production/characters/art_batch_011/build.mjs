import assert from 'node:assert/strict';
import { readFileSync, renameSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { containedFile, hash, sourceHash } from '../../engines/limited-animation/contract.mjs';
import { stage } from '../limited_art/art.mjs';
import { beginPackage, buildNarrator, crop, decode, record, renderVectors, run, verifyNarrator } from '../art_batch_010/build.mjs';
import { ankle, backgrounds, draw, glovesSheet, label, place, poses, rect, sheet } from './narrator.mjs';

const target = fileURLToPath(new URL('../../../tools/rig-batch-011/narrator-candidate', import.meta.url));
const readManifest = root => ({ ...JSON.parse(readFileSync(containedFile(root, 'manifest.json'), 'utf8')), root });
const panel = (id, x, y, w, h, bg, art) =>
  `<defs><clipPath id="${id}">${rect(x, y, w, h, bg)}</clipPath></defs>`
  + rect(x, y, w, h, bg) + `<g clip-path="url(#${id})">${art}</g>`;

function gallery(selected, box, scale, columns, title, dual = true) {
  const [left, top, width, height] = box;
  const w = Math.round(width * scale), h = Math.round(height * scale);
  const entries = selected.flatMap((pose, i) => (dual ? backgrounds : [backgrounds[i % 2]])
    .map(bg => ({ pose, bg })));
  return sheet(12 + columns * (w + 12), 46 + Math.ceil(entries.length / columns) * (h + 32),
    label(12, 24, title) + entries.map(({ pose, bg }, index) => {
      const x = 12 + index % columns * (w + 12), y = 46 + Math.floor(index / columns) * (h + 32);
      return label(x, y - 5, `${pose.id} / ${bg === backgrounds[0] ? 'claro' : 'escuro'}`)
        + panel('crop-' + index, x, y, w, h, bg, place(x - left * scale, y - top * scale, scale, draw(pose)));
    }).join(''));
}

const thinking = poses.find(pose => pose.id === 'P05');
const proofs = {
  'gloves-sheet': glovesSheet(),
  'closeup-arm-P05': gallery([thinking], [49, 193, 294, 236], 2, 2, 'P05 · ombro, cotovelo e punho · mão na cintura'),
  'contact-sheet': gallery(poses, [-60, 0, 540, 652], 0.42, 6, 'Narrador 011 · poses em escala reduzida'),
  'closeup-boots-all': gallery(poses, [-17, 435, 402, 208], 1.15, 4, 'Botas · direita anatômica à esquerda da tela'),
  'closeup-hands-all': gallery(poses, [-59, 145, 536, 365], 1, 4, 'Luvas e braços · 11 poses', false),
};

const comparisons = [
  ['before-after-P05', 'P05', [35, 145, 320, 367], 'P05 · junção do braço e luva'],
  ['before-after-boots-P01', 'P01', [0, 429, 360, 213], 'P01 · direita anatômica à esquerda da tela'],
];

function compare(directory, prior, current, ffmpeg, [name, id, box, title]) {
  const [left, top, w, h] = box.map(value => value * 2);
  const width = 2 * w + 36, height = 2 * h + 100;
  const output = join(directory, name + '.png');
  const template = decode(directory, record(directory, name + '.png', width, height), ffmpeg);
  for (const [col, manifest] of [prior, current].entries()) {
    const pose = manifest.poses.find(item => item.id === id);
    const source = crop(decode(manifest.root, pose, ffmpeg), pose.width,
      [left + 2 * stage[0], top + 2 * stage[1], w, h]);
    for (let row = 0; row < 2; row++) {
      const x = 12 + col * (w + 12), y = 54 + row * (h + 32);
      for (let py = 0, src = 0; py < h; py++) {
        let dest = ((py + y) * width + x) * 4;
        for (let px = 0; px < w; px++, src += 4, dest += 4) {
          const alpha = source[src + 3] / 255;
          for (let c = 0; c < 3; c++) template[dest + c] =
            Math.round(source[src + c] * alpha + template[dest + c] * (1 - alpha));
        }
      }
    }
  }
  const composed = output + '.composed.png';
  run(ffmpeg, ['-v', 'error', '-n', '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size',
    `${width}x${height}`, '-i', '-', '-frames:v', '1', '-threads', '1', composed], template);
  renameSync(composed, output);
  unlinkSync(join(directory, 'proof-svg', name + '.svg'));
}

for (const [name, , [, , halfW, halfH], title] of comparisons) {
  const w = halfW * 2, h = halfH * 2;
  proofs[name] = sheet(2 * w + 36, 2 * h + 100, label(12, 24, title)
    + backgrounds.map((bg, row) => [0, 1].map(col => {
      const x = 12 + col * (w + 12), y = 54 + row * (h + 32);
      return label(x, y - 6, col ? '011 · candidato' : '010 · PNG original') + rect(x, y, w, h, bg);
    }).join('')).join(''));
}

export function verify(directory, ffmpeg, prior008, prior010) {
  const candidate = readManifest(directory);
  const stats = verifyNarrator(directory, candidate, ffmpeg, prior008, poses);
  for (const [index, pose] of candidate.poses.entries()) {
    const previous = prior010.poses[index];
    assert.deepEqual([pose.id, pose.ground, pose.mouth_set, pose.blink?.rect, pose.blink?.sha256],
      [previous.id, previous.ground, previous.mouth_set, previous.blink?.rect, previous.blink?.sha256]);
    const raw = decode(directory, pose, ffmpeg);
    const pixel = (x, y) => raw.subarray((y * pose.width + x) * 4, (y * pose.width + x) * 4 + 4);
    for (let side = 0; side < 2; side++) {
      const center = 2 * (ankle(poses[index], side) + stage[0]);
      for (const offset of [-20, 0, 20]) {
        assert.deepEqual([...pixel(center + offset, 2 * (507 + stage[1]))], [21, 18, 17, 255], pose.id + ' ankle');
      }
      const lip = pixel(center, 2 * (534 + stage[1]));
      assert.ok(lip[0] > 100 && lip[0] > lip[1] * 1.8 && lip[3] === 255, pose.id + ' red front lip');
      const toe = center + (side === 0 ? -68 : 68);
      assert.ok(Array.from({ length: 65 }, (_, i) => pixel(toe - 32 + i, 1572)[3])
        .some(alpha => alpha === 255), pose.id + ' sole near ground');
    }
  }
  for (const variant of candidate.mouth_sets[0].variants) {
    for (const prior of [prior008, prior010]) {
      assert.ok(readFileSync(containedFile(directory, variant.path))
        .equals(readFileSync(containedFile(prior.root, variant.path))), variant.id + ' original bytes');
    }
  }
  return stats;
}

function main([mode, source, ffmpeg, path008, path010]) {
  assert.ok(['proof', 'build', 'verify'].includes(mode) && source && ffmpeg && path008 && path010,
    'Usage: node build.mjs <proof|build|verify> <official.png> <ffmpeg.exe> <008-directory> <010-directory>');
  assert.equal(hash(readFileSync(source)), sourceHash, 'Official reference SHA-256');
  const prior008 = readManifest(path008), prior010 = readManifest(path010);
  if (mode === 'verify') {
    console.log(JSON.stringify(verify(target, ffmpeg, prior008, prior010)));
    return;
  }
  const output = mode === 'proof' ? join(resolve(target, '..'), 'priority-proof') : target;
  const directory = beginPackage(output);
  console.log('Working directory:', directory);
  if (mode === 'proof') {
    renderVectors(directory, {}, {
      'gloves-sheet': proofs['gloves-sheet'],
      'closeup-arm-P05': proofs['closeup-arm-P05'],
      'closeup-boots-priority': gallery([poses[0], thinking], [-10, 435, 382, 208], 1.5, 2, 'Botas · P01 e P05'),
    });
  } else {
    buildNarrator(directory, ffmpeg, prior008, poses, {
      drawPose: draw, proofs, origin: 'Video Craft narrator vector artwork, cycles 008, 010 and 011',
    });
    const candidate = readManifest(directory);
    for (const comparison of comparisons) compare(directory, prior010, candidate, ffmpeg, comparison);
    console.log(JSON.stringify(verify(directory, ffmpeg, prior008, prior010)));
  }
  renameSync(directory, output);
  if (mode === 'build') console.log('Manifest SHA-256:', hash(readFileSync(join(output, 'manifest.json'))));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main(process.argv.slice(2));
