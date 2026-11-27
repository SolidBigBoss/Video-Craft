import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';

export const officialSource = 'f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16';
export const canvas = { width: 1080, height: 1920, fps: 30, frames: 450 };
export const phases = ['idle', 'walk', 'present', 'surprise', 'celebrate'];
export const cues = Object.freeze({
  blink: 45, 'step-left': 105, 'step-right': 135, 'step-final': 165,
  speech: 180, surprise: 270, jump: 375, land: 405, close: 435,
});
const fixed = ['head', 'hair', 'nose'];
const limbs = ['arm-left', 'arm-right', 'leg-left', 'leg-right'];
const accessories = ['glove-left', 'glove-right', 'boot-left', 'boot-right'];
const required = ['torso', ...fixed, 'eyes', 'mouth', ...limbs,
  ...accessories];
const shaPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-z][a-z0-9-]{0,47}$/;
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function inside(root, path) {
  const rel = relative(root, path);
  return rel && !isAbsolute(rel) && !/^\.\.(?:[\\/]|$)/.test(rel);
}

export function packageBytes(root, name, maximum) {
  check(typeof name === 'string' && name.split('/').every(part =>
    /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part) && !part.endsWith('.')),
  'Invalid package-relative path');
  const file = realpathSync(resolve(root, name));
  check(inside(root, file), 'Path escapes package');
  const info = lstatSync(file);
  check(info.isFile() && info.nlink === 1 && info.size <= maximum, 'Invalid package file');
  return readFileSync(file);
}

export function readJson(root, path, expectedHash) {
  const bytes = packageBytes(root, path, 2 ** 20);
  if (expectedHash !== undefined) check(digest(bytes) === expectedHash, 'Cue hash mismatch');
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}

function pngInfo(bytes, width, height) {
  return bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
    bytes.readUInt32BE(16) === width && bytes.readUInt32BE(20) === height &&
    bytes[24] === 8 && bytes[25] === 6;
}

function vector(value, size, limit) {
  return Array.isArray(value) && value.length === size &&
    value.every(n => Number.isFinite(n) && Math.abs(n) <= limit);
}

export function loadRig(directory, sourcePath, fixture = false, artDirectory) {
  const root = realpathSync(directory);
  const {schema_version, source_sha256, canvas: format, sprites: inline, layers, poses, visemes, blink_sprite} =
    readJson(root, 'rig.json');
  check(schema_version === 1 && Object.keys(canvas).every(key => format?.[key] === canvas[key]),
    'Invalid rig version or canvas');
  check(typeof source_sha256 === 'string' && shaPattern.test(source_sha256) &&
    (fixture || source_sha256 === officialSource), 'Unapproved source hash');
  const source = readFileSync(sourcePath);
  check(digest(source) === source_sha256, 'Source hash mismatch');
  const textureRoot = artDirectory ? realpathSync(artDirectory) : root;
  let sprites = inline;
  if (artDirectory) {
    const art = readJson(textureRoot, 'manifest.json');
    check(inline === undefined && art.version === 1 && art.source_sha256 === source_sha256 &&
      art.source_kind === (fixture ? 'synthetic_fixture' : 'official_reference'),
    'Invalid external art provenance');
    sprites = art.sprites;
  }
  check(Array.isArray(sprites) && sprites.length > 0 && sprites.length <= 64, 'Invalid sprites');
  const textures = new Map();
  let pixels = 0;
  for (const sprite of sprites) {
    const {id, path, sha256, width, height, anchor} = sprite;
    check(typeof id === 'string' && idPattern.test(id) && !textures.has(id) &&
      typeof sha256 === 'string' && shaPattern.test(sha256) &&
      [width, height].every(n => Number.isInteger(n) && n > 0 && n <= 2048) &&
      vector(anchor, 2, 2048) && anchor.every((n, i) => n >= 0 && n <= [width, height][i]),
    'Invalid sprite metadata');
    pixels += width * height;
    check(pixels <= 12_000_000, 'Sprite pixel budget exceeded');
    const bytes = packageBytes(textureRoot, path, 20 * 2 ** 20);
    check(digest(bytes) === sha256 && pngInfo(bytes, width, height), 'Sprite hash or RGBA PNG mismatch');
    textures.set(id, {id, bytes, width, height, anchor});
  }
  check(Array.isArray(layers) && layers.length > 0 && layers.length <= 32 &&
    layers.every(id => typeof id === 'string' && idPattern.test(id)) && new Set(layers).size === layers.length &&
    (fixture || required.every(role => layers.includes(role))), 'Invalid layer order or missing narrator parts');
  check(poses && phases.every(phase => Array.isArray(poses[phase])), 'Missing phase poses');
  for (const phase of phases) {
    const keys = poses[phase];
    check(keys.length >= 2 && keys.length <= 90 && keys[0]?.frame === 0 && keys.at(-1)?.frame === 89,
      'Each pose phase needs local keyframes 0 and 89');
    let previous = -1;
    for (const key of keys) {
      check(Number.isInteger(key.frame) && key.frame > previous && key.frame <= 89 &&
        key.layers && Object.keys(key.layers).length === layers.length, 'Invalid pose keyframe');
      previous = key.frame;
      for (const role of layers) {
        const placement = Object.hasOwn(key.layers, role) && key.layers[role];
        check(placement && textures.has(placement.sprite) && vector(placement.at, 2, 4096) &&
          vector(placement.scale, 2, 4) && placement.scale.every(n => n >= 0.05) &&
          Number.isFinite(placement.angle) && Math.abs(placement.angle) <= 360 &&
          (placement.bend === undefined || (
            (fixture || limbs.includes(role)) && vector(placement.bend, 2, 1.5))),
        'Invalid layer placement');
        if (fixed.includes(role)) {
          const base = poses.idle[0].layers[role];
          check(placement.sprite === base.sprite && placement.angle === base.angle &&
            placement.scale.every((n, i) => n === base.scale[i]), 'Fixed head artwork changed');
          const head = key.layers.head;
          const initialHead = poses.idle[0].layers.head;
          check(placement.at.every((n, i) => Math.abs(n - head.at[i] - base.at[i] + initialHead.at[i]) < 1e-6),
            'Fixed head layers must translate together');
        }
        if (!fixture && accessories.includes(role)) {
          check(placement.sprite === poses.idle[0].layers[role].sprite,
            'Glove and boot artwork must remain consistent');
        }
        if (!fixture && limbs.includes(role)) {
          check(textures.get(placement.sprite).anchor[1] === 0, 'Limb anchors must be on the top row');
        }
      }
    }
  }
  if (!fixture) {
    for (const [id, frame] of Object.entries(cues)) {
      if (id === 'blink') continue;
      const keys = poses[phases[Math.floor(frame / 90)]];
      check(keys.some(key => key.frame === frame % 90), 'No authored pose at cue ' + id);
    }
  }
  check(visemes && typeof visemes === 'object' && !Array.isArray(visemes) &&
    Object.entries(visemes).every(([id, sprite]) => idPattern.test(id) && textures.has(sprite)) &&
    (fixture || (['closed', 'slightly-open', 'open'].every(id => Object.hasOwn(visemes, id)) &&
      textures.has(blink_sprite))) &&
    (blink_sprite === undefined || textures.has(blink_sprite)), 'Invalid blink or viseme sprites');
  return {textures, layers, poses, visemes, blink_sprite, source_sha256, fixture};
}

export function loadCues(directory, rig) {
  const root = realpathSync(directory);
  return validateCues(readJson(root, 'cues.json'), rig);
}

export function validateCues(manifest, rig) {
  check(manifest.schema_version === 1 && manifest.fps === canvas.fps &&
    manifest.frames === canvas.frames && Array.isArray(manifest.events) &&
    manifest.events.length === Object.keys(cues).length &&
    Object.entries(cues).every(([id, frame], index) =>
      manifest.events[index]?.id === id && manifest.events[index]?.frame === frame) &&
    Array.isArray(manifest.visemes) && manifest.visemes.length <= 90, 'Invalid shared cue grid');
  let previous = cues.speech;
  for (const {id, start_frame, end_frame} of manifest.visemes) {
    check(Object.hasOwn(rig.visemes, id) && Number.isInteger(start_frame) && start_frame >= previous &&
      Number.isInteger(end_frame) && end_frame > start_frame && end_frame <= cues.surprise,
    'Invalid viseme interval');
    previous = end_frame;
  }
  return {events: manifest.events.map(({id, frame}) => ({id, frame})),
    visemes: manifest.visemes.map(({id, start_frame, end_frame}) => ({id, start_frame, end_frame}))};
}
