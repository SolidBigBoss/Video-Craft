import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { canvas, drawing, mouthBox, mouths, poses, proofs, stage, svg } from './art.mjs';

const local = fileURLToPath(new URL('../../../tools/rig-batch-008/', import.meta.url));
const candidate = join(local, 'narrator-limited-v1');
const rasterizer = fileURLToPath(new URL('../production_rig/Rasterize.cs', import.meta.url));
const sourceHash = 'f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const ground = [540, 1575];
const rect = mouthBox.map((value, index) => 2 * (value + (stage[index] ?? 0)));
const posePath = id => `poses/${id}.png`;
const mouthPath = id => `mouths/talk-front/${id}.png`;

function run(command, args) {
  const result = spawnSync(command, args, { maxBuffer: 12 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${command}: ${result.stderr.toString().slice(0, 4000)}`);
  return result.stdout;
}

function manifest(file) {
  return {
    schema_version: 1, character: 'narrator-v1', source_sha256: sourceHash,
    status: 'candidate', review: 'pending', canvas,
    poses: poses.map(({ id, emotion, speaking }) => ({
      id, ...file(posePath(id), canvas.width, canvas.height), ground,
      view: 'three-quarter', emotion, mouth_set: speaking ? 'talk-front' : null, blink: null,
    })),
    mouth_sets: [{
      id: 'talk-front',
      compatible_poses: poses.filter(pose => pose.speaking).map(pose => pose.id),
      rect,
      variants: Object.keys(mouths).map(id => ({ id, ...file(mouthPath(id), rect[2], rect[3]) })),
    }],
  };
}

export function verify(directory, data, ffmpeg) {
  const root = realpathSync(directory);
  const expected = manifest((path, width, height) => ({ path, width, height }));
  // Compare contract geometry and IDs before opening any manifest-supplied path.
  const withoutHash = ({ sha256, ...entry }) => entry;
  assert.deepEqual({
    ...data,
    poses: data.poses.map(withoutHash),
    mouth_sets: data.mouth_sets.map(set => ({ ...set, variants: set.variants.map(withoutHash) })),
  }, expected);

  function decode({ path, sha256, width, height }) {
    const target = realpathSync(join(root, path));
    const fromRoot = relative(root, target);
    assert.ok(fromRoot && !isAbsolute(fromRoot) && fromRoot !== '..' && !fromRoot.startsWith('..' + sep), path);
    const png = readFileSync(target);
    assert.ok(hash(png) === sha256, `SHA-256 mismatch: ${path}`);
    assert.equal(png.subarray(0, 16).toString('hex'), '89504e470d0a1a0a0000000d49484452', path);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [width, height, 8, 6], path);
    const bytes = run(ffmpeg, ['-v', 'error', '-xerror', '-i', target, '-frames:v', '1',
      '-pix_fmt', 'rgba', '-threads', '1', '-f', 'rawvideo', '-']);
    assert.equal(bytes.length, width * height * 4, path);
    return bytes;
  }

  const crops = new Map();
  const stats = {};
  for (const pose of data.poses) {
    const { id, width, height } = pose;
    const bytes = decode(pose);
    let left = width;
    let right = -1;
    let top = height;
    let bottom = -1;
    let partial = 0;
    for (let y = 0, offset = 3; y < height; y++) {
      for (let x = 0; x < width; x++, offset += 4) {
        const alpha = bytes[offset];
        if (!alpha) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
        partial += alpha < 255;
      }
    }
    assert.ok(partial > 0 && left > 0 && right < width - 1 && top > 0, id);
    assert.equal(bottom, ground[1], `${id}: sole baseline at ${bottom}`);
    assert.ok(right - left > 500 && bottom - top > 1150, id);
    const sample = (x, y) => bytes[(y * width + x) * 4 + 3];
    for (const { wrist } of poses.find(p => p.id === id).hands) {
      assert.equal(sample(...wrist.map((value, axis) => (value + stage[axis]) * 2)), 255, `${id} cuff`);
    }
    stats[id] = { bounds: [left, top, right, bottom], partial };
    if (pose.mouth_set) {
      const [x, y, w, h] = rect;
      const rows = Array.from({ length: h }, (_, row) => {
        const start = ((y + row) * width + x) * 4;
        return bytes.subarray(start, start + w * 4);
      });
      crops.set(id, Buffer.concat(rows));
    }
  }

  const set = data.mouth_sets[0];
  const overlays = new Map(set.variants.map(variant => [variant.id, decode(variant)]));
  assert.equal(new Set(set.variants.map(variant => variant.sha256)).size, overlays.size);
  const closed = overlays.get('closed');
  for (const id of set.compatible_poses) assert.ok(crops.get(id).equals(closed), `${id} closed overlay registration`);
  const [, , width, height] = rect;
  for (const [id, overlay] of overlays) {
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        assert.equal(overlay[i + 3], 255, `${id} skin coverage at ${x},${y}`);
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          assert.equal(overlay.readUInt32BE(i), closed.readUInt32BE(i), `${id} visible seam`);
        }
      }
    }
  }
  return stats;
}

function render(ffmpeg) {
  mkdirSync(local, { recursive: true });
  const directory = mkdtempSync(join(local, 'proof-'));
  for (const folder of ['sprite-svg', 'sprites', 'proof-svg', 'poses', 'mouths/talk-front']) {
    mkdirSync(join(directory, folder), { recursive: true });
  }
  const stageBox = [-stage[0], -stage[1], canvas.width / 2, canvas.height / 2];
  const assets = [
    ...poses.map(pose => [pose.id, posePath(pose.id), svg(stageBox, drawing(pose))]),
    ...Object.keys(mouths).map(id => [id, mouthPath(id), svg(stageBox, drawing(poses.find(pose => pose.speaking), id))]),
  ];
  for (const [name, , content] of assets) writeFileSync(join(directory, 'sprite-svg', name + '.svg'), content);
  for (const [name, content] of Object.entries(proofs())) {
    writeFileSync(join(directory, 'proof-svg', name + '.svg'), content);
  }

  const framework = join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319');
  const exe = join(local, 'rasterize-008.exe');
  const references = ['WPF/PresentationCore.dll', 'WPF/WindowsBase.dll', 'System.Xaml.dll']
    .map(name => `/reference:${join(framework, name)}`);
  run(join(framework, 'csc.exe'), ['/nologo', `/out:${exe}`, ...references, rasterizer]);
  run(exe, [directory]);
  const [x, y, w, h] = rect;
  for (const [name, path] of assets) {
    const full = join(directory, 'sprites', name + '.png');
    const output = join(directory, path);
    if (path.startsWith('poses/')) renameSync(full, output);
    else {
      run(ffmpeg, ['-v', 'error', '-i', full, '-vf', `crop=${w}:${h}:${x}:${y}`,
        '-frames:v', '1', '-pix_fmt', 'rgba', '-threads', '1', output]);
      unlinkSync(full);
    }
  }
  return directory;
}

function readManifest(directory, filename) {
  return JSON.parse(readFileSync(join(directory, filename), 'utf8'));
}

function main([mode, source, ffmpeg, proof]) {
  assert.ok(['render', 'handoff', 'verify'].includes(mode) && source && ffmpeg,
    'Usage: node build.mjs <render|handoff|verify> <official.png> <ffmpeg.exe> [proof-directory]');
  assert.equal(hash(readFileSync(source)), sourceHash, 'Official reference SHA-256');
  if (mode === 'verify') {
    console.log(JSON.stringify(verify(candidate, readManifest(candidate, 'manifest.json'), ffmpeg)));
    return;
  }
  assert.ok(!existsSync(candidate), 'Candidate already exists');
  if (mode === 'render') {
    const directory = render(ffmpeg);
    console.log(directory);
    const data = manifest((path, width, height) => ({
      path, width, height, sha256: hash(readFileSync(join(directory, path))),
    }));
    console.log(JSON.stringify(verify(directory, data, ffmpeg)));
    writeFileSync(join(directory, 'manifest.pending'), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    return;
  }

  assert.ok(proof, 'Supply the reviewed proof directory');
  const directory = realpathSync(proof);
  assert.match(relative(realpathSync(local), directory), /^proof-[A-Za-z0-9]+$/);
  verify(directory, readManifest(directory, 'manifest.pending'), ffmpeg);
  renameSync(join(directory, 'manifest.pending'), join(directory, 'manifest.json'));
  renameSync(directory, candidate);
  console.log(`Local handoff SHA-256 ${hash(readFileSync(join(candidate, 'manifest.json')))}`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2));
}
