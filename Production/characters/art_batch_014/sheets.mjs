import assert from 'node:assert/strict';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { rect, place } from '../art_batch_013/art.mjs';
import { svg } from '../limited_art/art.mjs';
import { concepts } from './art.mjs';

const [packagePath, proofPath, sharpPath] = process.argv.slice(2);
assert.ok(packagePath && proofPath && sharpPath, 'Usage: node sheets.mjs ART_ROOT PROOF_ROOT SHARP_MODULE');
const root = realpathSync(packagePath);
const proof = realpathSync(proofPath);
assert.equal(root, resolve(packagePath), 'Art root redirects');
const sharp = createRequire(import.meta.url)(resolve(sharpPath));
const read = (dir, file) => readFileSync(containedFile(dir, file));
const manifest = JSON.parse(read(root, 'manifest.json'));
const evidence = JSON.parse(read(proof, 'evidence.json'));
assert.deepEqual(evidence.stills.map(entry => entry.path), concepts.map(shot => shot.id + '.png'));

const label = (x, y, text, size = 16) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="${size}" fill="#38322b">${text}</text>`;
const image = (bytes, width, height) =>
  `<image width="${width}" height="${height}" href="data:image/png;base64,${bytes.toString('base64')}"/>`;

async function tile(dir, entry, maxWidth, maxHeight) {
  const bytes = read(dir, entry.path);
  assert.equal(hash(bytes), entry.sha256, entry.path);
  const { data, info } = await sharp(bytes).resize(maxWidth, maxHeight, { fit: 'inside' })
    .png().toBuffer({ resolveWithObject: true });
  return { art: image(data, info.width, info.height), width: info.width, height: info.height };
}

const contact = [];
for (const [i, { id, png }] of manifest.assets.entries()) {
  const x = 16 + (i % 5) * 213;
  const y = 64 + Math.floor(i / 5) * 172;
  const { art, width, height } = await tile(root, png, 183, 128);
  contact.push(rect(x, y, 200, 134, i < 16 ? '#ded0b2' : '#c7b18b'),
    place(x + (200 - width) / 2, y + (134 - height) / 2, 1, art), label(x + 5, y + 154, id));
}
const scenes = [];
for (const [i, entry] of evidence.stills.entries()) {
  const x = 16 + 250 * i;
  const { art } = await tile(proof, entry, 230, 408);
  scenes.push(place(x, 60, 1, art), label(x, 490, concepts[i].title, 14));
}
const proofs = {};
for (const [id, width, height, title, art] of [
  ['contact-sheet', 1081, 753, 'Wheatbelt, 1932 · Biblioteca de reconstituição', contact],
  ['scene-concepts', 1266, 511, 'Wheatbelt, 1932 · Reconstituição ilustrada', scenes],
]) {
  const content = rect(0, 0, width, height, '#f7ebd6') + label(16, 35, title, 24) + art.join('');
  // The shared SVG wrapper provides the XML namespace for the embedded PNG images.
  const bytes = await sharp(Buffer.from(svg([0, 0, width, height], content, 1)))
    .ensureAlpha().png().toBuffer();
  const metadata = await sharp(bytes).metadata();
  assert.deepEqual([metadata.width, metadata.height, metadata.hasAlpha], [width, height, true]);
  const path = id + '.png';
  writeFileSync(join(root, path), bytes, { flag: 'wx' });
  proofs[id] = { path, width, height, sha256: hash(bytes) };
}
writeFileSync(join(root, 'proofs.json'), JSON.stringify(proofs, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(proofs));
