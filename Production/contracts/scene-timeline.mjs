
import {createHash} from 'node:crypto';
import {closeSync, openSync, readFileSync, readSync, realpathSync, statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {extname, isAbsolute, join, relative} from 'node:path';
import {containedFile} from '../engines/limited-animation/contract.mjs';

const require = createRequire(import.meta.url);
export const schema = readJson(new URL('./scene-timeline-v1.schema.json', import.meta.url));
const formats = {
  png: 'image', jpeg: 'image', webp: 'image', mp4: 'video', wav: 'audio', txt: 'text', woff2: 'font',
};

export function readJson(path) {
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(readFileSync(path)));
}

export function sha256(path) {
  const fd = openSync(path, 'r');
  try {
    const hash = createHash('sha256');
    const buffer = Buffer.alloc(1024 * 1024);
    for (let bytes; (bytes = readSync(fd, buffer)) > 0;) hash.update(buffer.subarray(0, bytes));
    return hash.digest('hex');
  } finally {
    closeSync(fd);
  }
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function checkedAsset(episodeRoot, asset) {
  assert(typeof asset.path === 'string' && asset.path.startsWith('assets/'), 'Expected assets/ path');
  const root = realpathSync(episodeRoot);
  const assets = join(root, 'assets');
  assert(relative(assets, realpathSync(assets)) === '', 'Asset directory redirects outside its path');
  const path = containedFile(assets, asset.path.slice('assets/'.length));
  assert(statSync(path).size > 0 && sha256(path) === asset.sha256, 'Empty or changed asset');
  return path;
}

export function validateSchema(getAjvRoot = process.env.VC_SCENE_AJV_ROOT) {
  assert(!getAjvRoot || isAbsolute(getAjvRoot), 'Ajv root must be absolute');
  const Ajv = require(getAjvRoot ? join(getAjvRoot, 'dist/2020.js') : 'ajv/dist/2020');
  const validate = new Ajv({strict: true, ownProperties: true}).compile(schema);
  return document => {
    assert(validate(document), 'Scene schema: ' + (validate.errors ?? []).map(
      ({instancePath, keyword}) => (instancePath || '/') + ' ' + keyword).join(', '));
  };
}

function index(rows, label) {
  const result = new Map(rows.map(row => [row.id, row]));
  assert(result.size === rows.length, 'Duplicate ' + label + ' ID');
  return result;
}

function within(interval, parent) {
  assert(parent.start <= interval.start && interval.start < interval.end &&
    interval.end <= parent.end, 'Invalid or out-of-bounds interval');
}

function partition(rows, parent) {
  let next = parent.start;
  for (const {interval} of rows) {
    within(interval, parent);
    assert(interval.start === next, 'Timeline has a gap, overlap or unordered cut');
    next = interval.end;
  }
  assert(next === parent.end, 'Timeline partition is incomplete');
}

export function validateScene(document, root, check = validateSchema()) {
  check(document);
  const assets = index(document.assets, 'asset');
  const files = new Map();
  for (const asset of assets.values()) {
    const extension = extname(asset.path).toLowerCase();
    assert(formats[asset.format] === asset.type && (extension === '.' + asset.format ||
      (asset.format === 'jpeg' && extension === '.jpg')), 'Asset format/type mismatch');
    files.set(asset.id, checkedAsset(root, asset));
  }
  const features = new Set(document.requires);
  const referenced = (id, ...types) => {
    const asset = assets.get(id);
    assert(asset && types.includes(asset.type), 'Missing or incompatible asset reference');
    features.add(asset.type);
    return asset;
  };
  const timeline = {start: 0, end: document.duration_frames};
  index(document.scenes, 'scene');
  index(document.scenes.flatMap(scene => scene.shots), 'shot');
  partition(document.scenes, timeline);
  for (const scene of document.scenes) {
    partition(scene.shots, scene.interval);
    for (const shot of scene.shots) {
      const layers = index(shot.layers, 'layer');
      assert(new Set(shot.layers.map(layer => layer.z)).size === layers.size, 'Duplicate layer z-order');
      if (shot.interval.start > 0) features.add('cut');
      if (shot.camera.position.x || shot.camera.position.y || shot.camera.zoom !== 1) features.add('camera');
      for (const layer of layers.values()) {
        within(layer.interval, shot.interval);
        const asset = referenced(layer.asset, 'image', 'video', 'text');
        if (layer.font !== undefined) {
          assert(asset.type === 'text', 'Only text layers accept fonts');
          referenced(layer.font, 'font');
        }
        assert(layer.source_start === undefined || asset.type === 'video', 'Only video layers accept source offsets');
        if (layer.rotation || layer.scale !== 1 || layer.anchor.x || layer.anchor.y ||
          layer.position.x || layer.position.y || layer.size.width !== document.dimensions.width ||
          layer.size.height !== document.dimensions.height) features.add('transform');
        if (layer.opacity !== 1) features.add('opacity');
      }
      for (const cue of shot.actions) {
        const layer = layers.get(cue.layer);
        assert(document.actions.includes(cue.action) && layer &&
          cue.frame >= layer.interval.start && cue.frame < layer.interval.end, 'Invalid action cue');
        features.add('actions');
      }
    }
  }
  for (const cue of document.audio) {
    within(cue.interval, timeline);
    referenced(cue.asset, 'audio');
  }
  let lastCaptionEnd = 0;
  for (const cue of document.captions) {
    within(cue.interval, timeline);
    assert(cue.interval.start >= lastCaptionEnd, 'Captions overlap or are unordered');
    lastCaptionEnd = cue.interval.end;
    referenced(cue.asset, 'text');
    if (cue.font !== undefined) referenced(cue.font, 'font');
    features.add('captions');
  }
  return {assets, files, features: [...features].sort()};
}

// Import asset metadata only. The original runner still owns stage validation and readiness.
export function fromStage02(manifest, episode, provenance) {
  assert(manifest?.schema_version === '0.2' && manifest.episode_id === episode &&
    Array.isArray(manifest.assets), 'Expected a 0.2 manifest for this episode');
  const stages = {
    'character-design': ['character', 'image'],
    'rendering-engine': ['video', 'video'],
    'audio-engine': ['narration', 'audio'],
  };
  const mapping = Object.hasOwn(stages, manifest.stage) && stages[manifest.stage];
  assert(mapping, 'Stage has no portable media mapping');
  const [role, type] = mapping;
  return manifest.assets.map((asset, i) => {
    assert(typeof asset?.path === 'string' && asset.role === role, 'Unexpected legacy asset');
    const extension = extname(asset.path).slice(1).toLowerCase();
    const format = extension === 'jpg' ? 'jpeg' : extension;
    assert(Object.hasOwn(formats, format) && formats[format] === type, 'Unsupported legacy media format');
    return {id: manifest.stage + '-' + (i + 1), type, format, path: asset.path,
      sha256: asset.sha256, origin: provenance.origin, license: provenance.license};
  });
}
