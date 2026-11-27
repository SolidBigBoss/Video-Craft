import {readFileSync, realpathSync} from 'node:fs';
import {digest, officialSource, packageBytes} from '../asset-rig/contract.mjs';

export const canvas = Object.freeze({width: 1080, height: 1920, fps: 30});
export const phases = Object.freeze(['idle', 'present', 'walk', 'surprise']);
export const frameCount = 90;
export const required = ['head', 'torso', 'glove-left', 'glove-right', 'boot-left', 'boot-right', 'eyes', 'mouth'];
export const joints = ['shoulder_left', 'shoulder_right', 'hip_left', 'hip_right',
  'wrist_left', 'wrist_right', 'ankle_left', 'ankle_right', 'neck'];
export const expressions = ['closed', 'slightly-open', 'open', 'blink', 'surprise'];
export const masks = ['hair', 'nose', 'brows'];

const hex = /^[a-f0-9]{64}$/;
const point = (value, w, h) => Array.isArray(value) && value.length === 2 &&
  value.every((n, i) => Number.isFinite(n) && n >= 0 && n <= [w, h][i]);

function requireValue(condition, description) {
  if (!condition) throw new Error(description);
}

function rgbaPng(bytes, width, height) {
  return bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
    bytes.readUInt32BE(16) === width && bytes.readUInt32BE(20) === height &&
    bytes[24] === 8 && bytes[25] === 6;
}

export function loadCandidate(directory, reference) {
  const root = realpathSync(directory);
  const manifest = packageBytes(root, 'manifest.json', 2 ** 20);
  const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(manifest));
  const {limb_style: style} = data;
  requireValue(data.version === 1 && data.coordinate_system === 'stage-px' &&
    data.canvas?.width === canvas.width && data.canvas?.height === canvas.height &&
    data.review === 'pending', 'Invalid candidate version, canvas or review');
  requireValue(data.source_sha256 === officialSource &&
    digest(readFileSync(reference)) === officialSource, 'Official source hash mismatch');
  requireValue(joints.every(id => point(data.joints?.[id], canvas.width, canvas.height)),
    'Invalid stage joints');
  requireValue(typeof style?.color === 'string' && /^#[0-9a-f]{6}$/i.test(style.color) &&
    [style.arm_width, style.leg_width].every(n => Number.isFinite(n) && n >= 2 && n <= 180),
  'Invalid limb style');
  requireValue(Array.isArray(data.layers) && data.layers.length <= 40, 'Invalid layers');
  let pixels = 0;
  const layers = new Map();
  for (const {id, path, sha256, width, height, anchor, at} of data.layers) {
    requireValue(typeof id === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(id) &&
      !layers.has(id) && typeof sha256 === 'string' && hex.test(sha256) &&
      typeof path === 'string' && /\.png$/i.test(path) &&
      [width, height].every(n => Number.isInteger(n) && n > 0 && n <= 2 * canvas.height) &&
      point(anchor, width, height) && point(at, canvas.width, canvas.height), 'Invalid layer metadata');
    pixels += width * height;
    requireValue(pixels <= 12_000_000, 'Layer pixel budget exceeded');
    const bytes = packageBytes(root, path, 20 * 2 ** 20);
    requireValue(digest(bytes) === sha256 && rgbaPng(bytes, width, height), 'Layer hash or RGBA PNG mismatch');
    layers.set(id, {id, width, height, anchor, at, bytes, sha256});
  }
  requireValue(required.every(id => layers.has(id)), 'Required layers are missing');
  const faces = {};
  for (const name of expressions) {
    const value = data.expressions?.[name];
    // Legacy fixtures use a single sprite; production art declares both components.
    if (typeof value === 'string') {
      requireValue(layers.has(value) &&
        (!required.includes(value) || value === (name === 'blink' ? 'eyes' : 'mouth')) &&
        !masks.includes(value), 'Invalid expression layer: ' + name);
      faces[name] = value;
    } else {
      requireValue(value && Object.keys(value).length === 2 &&
        ['eyes', 'mouth'].every(role => typeof value[role] === 'string' &&
          layers.has(value[role]) && (value[role] === role || value[role].startsWith(role + '-')) &&
          layers.get(value[role]).at.every((n,i) => n === layers.get(role).at[i])),
        'Invalid expression layer: ' + name);
      faces[name] = {eyes: value.eyes, mouth: value.mouth};
    }
  }
  return {layers, joints: data.joints, style, faces, manifestHash: digest(manifest)};
}
