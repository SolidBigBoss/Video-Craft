import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { beginPackage } from '../art_batch_010/build.mjs';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';

const canvas = { width: 920, height: 860 };
const fps = 30;
const ground = 382;
const toPixels = point => point.map(value => value * 2);
const poses = [
  { id: '01-load', frames: 7, body: [0, 0], head: -3, near: [225, 374], far: [140, 374] },
  { id: '02-lift', frames: 5, body: [7, 1], head: -1, near: [225, 374], far: [161, 349] },
  { id: '03-pass', frames: 4, body: [15, -3], head: 2, near: [225, 374], far: [230, 332] },
  { id: '04-land', frames: 5, body: [25, -1], head: 1, near: [225, 374], far: [301, 374] },
  { id: '05-settle', frames: 9, body: [34, 3], head: -2, near: [225, 374], far: [301, 374] },
];

function svg(width, height, content, viewBox = `0 0 ${width} ${height}`) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" stroke-linecap="round" stroke-linejoin="round">${content}</svg>\n`;
}

function leg(hip, foot, side) {
  // Solve the visible leg bend with the same segment lengths in all poses.
  const dx = foot[0] - hip[0];
  const dy = foot[1] - hip[1];
  const span = Math.hypot(dx, dy);
  const upper = 78;
  const lower = 76;
  assert.ok(span > upper - lower && span < upper + lower);
  const along = (upper ** 2 - lower ** 2 + span ** 2) / (2 * span);
  const bend = Math.sqrt(upper ** 2 - along ** 2);
  const joint = [hip[0] + (dx * along - dy * bend) / span, hip[1] + (dy * along + dx * bend) / span];
  const [x, y] = foot;
  const toes = [[x - 8, y], [x + 23, y], [x + 16, y - 4]];
  const path = `M${hip.join(' ')} L${joint.join(' ')} L${foot.join(' ')} M${toes[0].join(' ')} H${toes[1][0]} M${x} ${y} L${toes[2].join(' ')}`;
  const lining = side === 'near' ? '#ad8b67' : '#806c54';
  const markup = `<g id="leg-${side}" fill="none"><path d="${path}" stroke="#675747" stroke-width="16"/><path d="${path}" stroke="${lining}" stroke-width="9"/></g>`;
  return { markup, anchors: { hip: toPixels(hip), joint: toPixels(joint), foot: toPixels(foot),
    contact: y + 8 === ground ? toPixels([x, ground]) : null } };
}

async function build(output, assets, sharpModule, ffmpeg) {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  const assetRoot = realpathSync(assets);
  const manifestBytes = readFileSync(containedFile(assetRoot, 'manifest.json'));
  assert.equal(hash(manifestBytes), 'c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0');
  const source = JSON.parse(manifestBytes).assets.find(item => item.id === 'emu-stride').svg;
  const bytes = readFileSync(containedFile(assetRoot, source.path));
  assert.equal(hash(bytes), source.sha256);
  const original = bytes.toString('utf8');
  const body = original.match(/<path\b[^>]+\/>/g).slice(4, 10).join('\n');
  const head = original.match(/<g transform="translate\(347 70\) scale\(1\)">.*?<\/g>/)[0];

  const target = resolve(output);
  const root = beginPackage(target);
  function write(path, bytes) {
    writeFileSync(join(root, path), bytes, { flag: 'wx' });
    return { path, sha256: hash(bytes) };
  }

  const tiles = [];
  const frames = [];
  const items = [];
  let start = 0;
  for (const pose of poses) {
    const [x, y] = pose.body;
    const far = leg([209 + x, 242 + y], pose.far, 'far');
    const near = leg([182 + x, 243 + y], pose.near, 'near');
    const drawing = [far.markup, near.markup, `<g id="torso" transform="translate(${x} ${y})">`,
      body, `<g id="head" transform="rotate(${pose.head} 347 70)">${head}</g></g>`].join('\n');
    const vector = Buffer.from(svg(canvas.width, canvas.height, drawing, '0 0 460 430'));
    const png = await sharp(vector).png().toBuffer();
    const sprite = await sharp(png).resize(322, 301).png().toBuffer();
    const floor = 144 + ground * .7;
    const backdrop = Buffer.from(svg(360, 640, `<rect width="360" height="640" fill="#e8d9b7"/><path d="M0 ${floor}H360V640H0Z" fill="#ceb086"/><path d="M0 ${floor}H360" stroke="#998063"/>` +
      [far, near].filter(item => item.anchors.contact).map(item =>
        `<ellipse cx="${19 + item.anchors.contact[0] * .35 + 4}" cy="${floor + 1}" rx="13" ry="3" fill="#8a6951" opacity=".42"/>`).join('')));
    const preview = await sharp(backdrop).composite([{ input: sprite, left: 19, top: 144 }]).png().toBuffer();
    tiles.push(await sharp(preview).resize(180, 320).png().toBuffer());
    frames.push(...Array(pose.frames).fill(preview));
    items.push({ id: pose.id, interval: [start, start + pose.frames],
      anchors: { registration: [0, 0], torso: toPixels([205 + x, 225 + y]), headPivot: toPixels([347 + x, 70 + y]),
        near: near.anchors, far: far.anchors },
      svg: write(pose.id + '.svg', vector), png: write(pose.id + '.png', png),
      preview: write(pose.id + '-360.png', preview) });
    start += pose.frames;
  }

  const width = tiles.length * 180;
  const labels = Buffer.from(svg(width, 354, items.map((item, i) =>
    `<text x="${i * 180 + 12}" y="342" font-family="Arial" font-size="15" fill="#fbf2df">${item.id} [${item.interval.join(', ')})</text>`).join('')));
  const sheet = await sharp({ create: { width, height: 354, channels: 4, background: '#332b25' } })
    .composite([...tiles.map((input, i) => ({ input, left: i * 180, top: 0 })), { input: labels }]).png().toBuffer();
  const proof = spawnSync(resolve(ffmpeg), ['-nostdin', '-v', 'error', '-xerror', '-f', 'image2pipe',
    '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-movflags', '+frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'],
  { input: Buffer.concat(frames), maxBuffer: 8 * 1024 * 1024 });
  if (proof.error) throw proof.error;
  assert.equal(proof.status, 0, proof.stderr.toString('utf8'));
  const deliverable = { schema_version: 1, batch: '017', status: 'technical-proof', human_review: 'pending',
    source: { manifest_sha256: hash(manifestBytes), ...source }, canvas, origin: 'top-left',
    units: 'px', facing: 'right', ground_y: ground * 2, fps, frames: start, playback: 'one-shot',
    interval: '[start, end)', sampling: 'hold; no interpolation',
    composition: 'Use a shared registration for all poses. Map sprite ground_y to the floor. Keep sprite scale constant.',
    poses: items, sheet: write('pose-sheet.png', sheet), proof: write('motion-proof-360.mp4', proof.stdout) };
  const manifest = write('manifest.json', JSON.stringify(deliverable, null, 2) + '\n');
  renameSync(root, target);
  console.log(JSON.stringify({ manifest, poses: items.length, frames: start, proof: deliverable.proof }));
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const args = process.argv.slice(2);
  assert.equal(args.length, 4, 'Usage: node build.mjs OUTPUT ASSETS_014 SHARP_MODULE FFMPEG');
  await build(...args);
}
