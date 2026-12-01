import assert from 'node:assert/strict';
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { beginPackage } from '../art_batch_010/build.mjs';
import { containedFile, hash, width, height } from '../../engines/limited-animation/contract.mjs';
import { caption, concepts } from './concepts.mjs';

const sourceSha = 'c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0';

export async function loadAssets(sharp, root) {
  const read = path => readFileSync(containedFile(root, path));
  const manifest = read('manifest.json');
  assert.equal(hash(manifest), sourceSha, '014 manifest fingerprint');
  const assets = new Map();
  for (const asset of JSON.parse(manifest).assets) {
    const png = read(asset.png.path);
    assert.equal(hash(png), asset.png.sha256, asset.png.path);
    assert.equal(hash(read(asset.svg.path)), asset.svg.sha256, asset.svg.path);
    const { info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels],
      [asset.png.width, asset.png.height, 4], asset.id);
    assets.set(asset.id, { ...asset, bytes: png });
  }
  assert.equal(assets.size, 19);
  return assets;
}

export function placement(asset, x, y, scale) {
  assert.ok(asset && [x, y, scale].every(Number.isFinite) && scale > 0, 'Invalid layer');
  const w = Math.round(asset.png.width * scale);
  const h = Math.round(asset.png.height * scale);
  const left = Math.round(x - asset.anchor[0] * scale);
  const top = Math.round(y - asset.anchor[1] * scale);
  const crop = {
    left: Math.max(-left, 0), top: Math.max(-top, 0),
    width: Math.min(left + w, width) - Math.max(left, 0),
    height: Math.min(top + h, height) - Math.max(top, 0),
  };
  assert.ok(crop.width > 0 && crop.height > 0, 'Layer outside canvas');
  return { left, top, width: w, height: h, crop };
}

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const svg = (w, h, body) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`,
);
function captionProof(lines) {
  return svg(width, height, `<rect x="${caption.x}" y="${caption.y}" width="${caption.width}" height="${caption.height}" rx="19" fill="#201b16" fill-opacity=".94"/>` +
    lines.map((line, i) => `<text x="502" y="${1540 + i * 72}" text-anchor="middle" fill="#fff8e9" font-family="Arial" font-size="57" font-weight="bold">${escape(line)}</text>`).join(''));
}

async function render(sharp, root, assets, concept) {
  const overlays = [];
  const placements = [];
  for (const [id, x, y, scale] of concept.layers) {
    const asset = assets.get(id);
    const box = placement(asset, x, y, scale);
    const input = await sharp(asset.bytes)
      .resize(box.width, box.height, { fit: 'fill' }).extract(box.crop).png().toBuffer();
    overlays.push({ input, left: Math.max(0, box.left), top: Math.max(0, box.top) });
    placements.push({ id, x, y, scale, png_sha256: asset.png.sha256, ...box });
  }
  const clean = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite(overlays).png().toBuffer();
  const { channels } = await sharp(clean).stats();
  assert.equal(channels[3].min, 255, concept.id + ' must cover the canvas');
  const proof = await sharp(clean).composite([{ input: captionProof(concept.caption_pt_BR), left: 0, top: 0 }])
    .png().toBuffer();
  const files = {};
  for (const [kind, bytes] of [['clean', clean], ['captioned', proof]]) {
    const path = concept.id + '-' + kind + '.png';
    writeFileSync(join(root, path), bytes, { flag: 'wx' });
    files[kind] = { path, sha256: hash(bytes) };
  }
  return { ...concept, layers: placements, files };
}

async function build(output, input, sharpModule) {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  assert.equal(sharp.versions.sharp, '0.35.6');
  const assets = await loadAssets(sharp, realpathSync(input));
  const target = resolve(output);
  const root = beginPackage(target);
  const shots = [];
  const panels = [];
  for (const concept of concepts) {
    const shot = await render(sharp, root, assets, concept);
    const left = 20 + shots.length * 264;
    panels.push({ input: await sharp(join(root, shot.files.captioned.path)).resize(252, 448).png().toBuffer(), left, top: 68 });
    shots.push(shot);
  }
  const labels = svg(1348, 554, '<g fill="#f6e8cd" font-family="Arial"><text x="20" y="39" font-size="25">Guerra dos Emus · propostas de enquadramento</text>' +
    ['Gancho · detalhe', 'Gancho · campo aberto', 'Virada · dispersão', 'Virada · novo pedido', 'Revelação · campo quieto']
      .map((label, i) => `<text x="${20 + i * 264}" y="539" font-size="16">${label}</text>`).join('') + '</g>');
  const sheet = await sharp({ create: { width: 1348, height: 554, channels: 3, background: '#292720' } })
    .composite([...panels, { input: labels, left: 0, top: 0 }]).png().toBuffer();
  writeFileSync(join(root, 'scene-concepts.png'), sheet, { flag: 'wx' });
  const manifest = {
    schema_version: 1, status: 'concept', review: 'pending', batch: '015',
    source: { root_from_workspace: 'tools/outputs/art-batch-014/history-candidate', manifest_sha256: sourceSha, verified_assets: assets.size },
    canvas: { width, height, origin: 'top-left', units: 'px' },
    composition: 'Back to front. x/y locate source anchor after uniform scaling. Box is the rounded destination rectangle before clipping; crop is relative to the resized asset. Camera is identity.',
    caption_preview: { ...caption, locale: 'pt-BR', purpose: 'Static preview only. Use timed locale captions and validate platform safe zones in playback.' },
    sheet: { path: 'scene-concepts.png', sha256: hash(sheet), width: 1348, height: 554 },
    shots,
  };
  writeFileSync(join(root, 'concept-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  renameSync(root, target);
  console.log(JSON.stringify({ assets: assets.size, shots: shots.length, sheet_sha256: hash(sheet) }));
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [output, input, sharpModule] = process.argv.slice(2);
  assert.ok(output && input && sharpModule, 'Usage: node build.mjs OUTPUT PACKAGE_014 SHARP_MODULE');
  await build(output, input, sharpModule);
}
