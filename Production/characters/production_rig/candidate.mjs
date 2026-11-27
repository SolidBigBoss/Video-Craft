import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { armWidth, gradients, ink, joints, legWidth, limbs, overlaps, sprites } from './art.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const local = join(root, 'tools/rig-batch-007');
const expectedSource = 'f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16';
const scale = 2.5;
const canvas = { width: 1080, height: 1920 };
const stage = ([x, y]) => [x * scale + 65, y * scale + 145];
const spriteById = new Map(sprites.map(sprite => [sprite.id, sprite]));
const expressions = {
  closed: { eyes: 'eyes', mouth: 'mouth-closed' },
  'slightly-open': { eyes: 'eyes', mouth: 'mouth-slightly-open' },
  open: { eyes: 'eyes', mouth: 'mouth' },
  blink: { eyes: 'eyes-blink', mouth: 'mouth-closed' },
  surprise: { eyes: 'eyes-surprise', mouth: 'mouth-surprise' },
};
const stageBox = [-26, -58, 432, 768];
const backgrounds = { light: '#f8e7c9', dark: '#304049' };
const hash = data => createHash('sha256').update(data).digest('hex');
const svg = (box, art) => {
  const [, , w, h] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${box.join(' ')}" stroke-linejoin="round" stroke-linecap="round"><defs>${gradients}</defs>${art}</svg>\n`;
};
const rect = (x, y, width, height, fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const group = (x, y, zoom, art) => `<g transform="translate(${x} ${y}) scale(${zoom})">${art}</g>`;
const label = (x, y, text, size = 9) => `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="${size}" fill="#26201b">${text}</text>`;
const art = id => spriteById.get(id).art;
const face = ({ eyes, mouth }) => art('head') + art(eyes) + art(mouth);
const pose = limbs + art('torso') + face(expressions.open)
  + ['glove-left', 'glove-right', 'boot-left', 'boot-right'].map(art).join('');

function contactSheet() {
  const cells = sprites.slice(0, 6).map(({ id, box: [x, y, w, h], art }, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const left = 12 + 137 * column;
    const top = 354 + 100 * row;
    const zoom = Math.min(112 / w, 78 / h);
    return rect(left, top, 132, 90, '#e9dcc9') + label(left + 6, top + 13, id)
      + group(left + 66 - (x + w / 2) * zoom, top + 55 - (y + h / 2) * zoom, zoom, art);
  }).join('');
  const faces = Object.entries(expressions).map(([id, parts], index) => {
    const x = 12 + 82 * index;
    return rect(x, 576, 78, 90, '#e9dcc9') + label(x + 4, 589, id, 8)
      + group(x - 5, 597, 0.245, face(parts));
  }).join('');
  return rect(0, 0, 432, 768, '#fbf2e3') + label(12, 28, 'Narrador v1 / candidato 007', 18)
    + rect(12, 43, 198, 277, backgrounds.light) + rect(222, 43, 198, 277, backgrounds.dark)
    + group(29, 49, 0.414, pose) + group(239, 49, 0.414, pose)
    + label(12, 344, 'Componentes reconstruídos', 13) + cells
    + label(12, 566, 'Expressões no mesmo rosto', 13) + faces
    + label(12, 700, 'Pose estática / revisão humana pendente', 11);
}

function manifest(directory, source) {
  assert.equal(hash(readFileSync(source)), expectedSource, 'Divergent official reference');
  return {
    version: 1, source_sha256: expectedSource, coordinate_system: 'stage-px', canvas,
    layers: sprites.map(({ id, box: [x, y, w, h], pivot }) => {
      const path = `sprites/${id}.png`;
      return {
        id, path, sha256: hash(readFileSync(join(directory, path))), width: w * scale, height: h * scale,
        anchor: [(pivot[0] - x) * scale, (pivot[1] - y) * scale], at: stage(pivot),
      };
    }),
    joints: Object.fromEntries(Object.entries(joints).map(([id, point]) => [id, stage(point)])),
    limb_style: { color: ink, arm_width: armWidth * scale, leg_width: legWidth * scale },
    expressions, review: 'pending',
  };
}

function render(directory) {
  mkdirSync(directory);
  for (const folder of ['sprite-svg', 'proof-svg', 'sprites']) mkdirSync(join(directory, folder));
  for (const { id, box, art } of sprites) writeFileSync(join(directory, 'sprite-svg', `${id}.svg`), svg(box, art));
  const proofs = {
    'base-pose': svg(stageBox, pose),
    'base-light': svg(stageBox, rect(...stageBox, backgrounds.light) + pose),
    'base-dark': svg(stageBox, rect(...stageBox, backgrounds.dark) + pose),
    'contact-sheet': svg([0, 0, 432, 768], contactSheet()),
  };
  for (const [id, document] of Object.entries(proofs)) writeFileSync(join(directory, 'proof-svg', `${id}.svg`), document);
  const framework = join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319');
  const source = fileURLToPath(new URL('Rasterize.cs', import.meta.url));
  const executable = join(local, 'rasterize-007.exe');
  const references = ['WPF/PresentationCore.dll', 'WPF/WindowsBase.dll', 'System.Xaml.dll']
    .map(name => `/reference:${join(framework, name)}`);
  run(join(framework, 'csc.exe'), ['/nologo', `/out:${executable}`, ...references, source]);
  run(executable, [directory]);
}

function run(command, args) {
  const result = spawnSync(command, args, { maxBuffer: 12 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, Buffer.concat([result.stderr, result.stdout]).toString().slice(0, 4000));
  return result.stdout;
}

function inspect(path, width, height, ffmpeg) {
  const png = readFileSync(path);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
  assert.equal(png.subarray(12, 16).toString(), 'IHDR', path);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [width, height, 8, 6], path);
  const pixels = run(ffmpeg, ['-v', 'error', '-xerror', '-i', path, '-frames:v', '1',
    '-pix_fmt', 'rgba', '-f', 'rawvideo', '-']);
  assert.equal(pixels.length, width * height * 4);
  return (x, y) => pixels[(Math.floor(y) * width + Math.floor(x)) * 4 + 3];
}

export function verify(directory, data, source, ffmpeg) {
  assert.deepEqual(data, manifest(directory, source), 'Manifest differs from source, geometry or sprite hashes');
  const byId = new Map(data.layers.map(layer => [layer.id, layer]));
  const depths = [];
  for (const { id, path, width, height, anchor } of data.layers) {
    const alpha = inspect(join(directory, path), width, height, ffmpeg);
    assert.ok(anchor[0] > 0 && anchor[0] < width && anchor[1] > 0 && anchor[1] < height, id);
    if (!/^(eyes|mouth)/.test(id)) assert.equal(alpha(...anchor), 255, `${id} opaque pivot`);
    let solid = 0;
    let partial = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = alpha(x, y);
        if (x === 0 || x === width - 1 || y === 0 || y === height - 1) assert.equal(a, 0, `${id} clipped at ${x},${y}`);
        solid += a === 255;
        partial += a > 0 && a < 255;
      }
    }
    assert.ok(solid > 0 && partial > 0, `${id} opaque fill and antialias pixels`);
    if (/^(eyes|mouth)-/.test(id)) {
      const base = byId.get(id.split('-')[0]);
      assert.deepEqual([anchor, width, height, byId.get(id).at], [base.anchor, base.width, base.height, base.at]);
    }
    const [offsetX, offsetY] = byId.get(id).at.map((point, index) => point - anchor[index]);
    for (const [joint, , [dx, dy]] of overlaps.filter(([, layer]) => layer === id)) {
      const [x, y] = data.joints[joint];
      const length = Math.hypot(dx, dy);
      let depth = 0;
      while (depth <= 20 && alpha(x - offsetX + depth * dx / length, y - offsetY + depth * dy / length) >= 128) {
        depth++;
      }
      assert.ok(depth >= 8 && depth <= 20, `${joint}/${id} overlap outside 8–20 px: ${depth}`);
      depths.push(`${joint}/${id}=${depth}`);
    }
  }
  const bindings = { head: 'neck', torso: 'neck', 'glove-left': 'wrist_left', 'glove-right': 'wrist_right',
    'boot-left': 'ankle_left', 'boot-right': 'ankle_right' };
  for (const [id, joint] of Object.entries(bindings)) assert.deepEqual(byId.get(id).at, data.joints[joint]);
  const base = inspect(join(directory, 'base-pose.png'), canvas.width, canvas.height, ffmpeg);
  assert.equal(base(0, 0), 0);
  for (const [id, point] of Object.entries(data.joints)) assert.equal(base(...point), 255, `${id} base coverage`);
  for (const point of [[64, 340], [315, 355], [151, 470], [248, 472], [220, 350]]) {
    assert.equal(base(...stage(point)), 255, 'Limb/silhouette coverage');
  }
  for (const name of ['base-light', 'base-dark', 'contact-sheet']) {
    const alpha = inspect(join(directory, `${name}.png`), canvas.width, canvas.height, ffmpeg);
    assert.equal(alpha(0, 0), 255);
    assert.equal(alpha(canvas.width - 1, canvas.height - 1), 255);
  }
  console.log(`Verified official SHA-256, ${data.layers.length} RGBA sprites, nine joints and four 1080x1920 proofs.`);
  console.log(`Measured static overlap (px): ${depths.join(', ')}`);
}

function main([mode, sourceArgument, ffmpegArgument]) {
  assert.ok(['render', 'handoff', 'verify'].includes(mode) && sourceArgument && ffmpegArgument,
    'Usage: node candidate.mjs <render|handoff|verify> <official.png> <ffmpeg.exe>');
  const source = resolve(sourceArgument);
  const ffmpeg = resolve(ffmpegArgument);
  const candidate = join(local, 'narrator-candidate');
  const proof = join(local, 'narrator-proof');
  assert.equal(hash(readFileSync(source)), expectedSource, 'Divergent official reference');
  if (mode === 'verify') {
    verify(candidate, JSON.parse(readFileSync(join(candidate, 'manifest.json'), 'utf8')), source, ffmpeg);
    return;
  }
  assert.ok(!existsSync(candidate), 'Candidate already exists');
  mkdirSync(local, { recursive: true });
  const temporary = join(proof, 'manifest.json.tmp');
  if (mode === 'render') {
    render(proof);
    const data = manifest(proof, source);
    verify(proof, data, source, ffmpeg);
    writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    return;
  }
  verify(proof, JSON.parse(readFileSync(temporary, 'utf8')), source, ffmpeg);
  renameSync(temporary, join(proof, 'manifest.json'));
  renameSync(proof, candidate);
  console.log(`Local handoff SHA-256 ${hash(readFileSync(join(candidate, 'manifest.json')))}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2));
}
