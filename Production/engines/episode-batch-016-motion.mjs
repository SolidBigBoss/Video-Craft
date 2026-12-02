import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, validateScene} from '../contracts/scene-timeline.mjs';

const camera = (start, peak, end, pivotX, pivotY, zoom) => ({
  target: 'camera', start, peak, end, pivotX, pivotY, zoom,
});
const cues = {
  'wheat-gap': {
    purpose: 'Aproximar o emu na abertura e inclinar o trigo na base.',
    focus: ['emu-alert', 'disclosure'],
    tracks: [camera(1, 20, 45, 600, 980, 1.04), {target: 'wheat-standing', start: 6, peak: 15, end: 24, degrees: 1.5}],
  },
  'damaged-wheat': {
    purpose: 'Aproximar os talos partidos e os grãos antes do corte.',
    focus: ['wheat-damage-detail'], tracks: [camera(4, 19, 39, 465, 1200, 1.03)],
  },
  'field-edge': {
    purpose: 'Guiar o olhar da cerca à chegada do destacamento com um reenquadramento.',
    focus: ['detachment-arrival'], tracks: [camera(8, 19, 28, 660, 1050, 1.025)],
  },
  'birds-scatter': {
    purpose: 'Enfatizar a separação em profundidade das aves pelo enquadramento da ave próxima.',
    focus: ['emu-alert', 'emu-stride'], tracks: [camera(4, 27, 55, 420, 1000, 1.025)],
  },
  'open-field': {
    purpose: 'Deixar o trigo oscilar e sustentar o campo vazio na pausa final.',
    focus: [], tracks: [{target: 'wheat-standing', start: 5, peak: 14, end: 24, degrees: 2}],
  },
};

function exact(value, keys, label) {
  assert(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)),
  'Invalid fields: ' + label);
}

function identity(target) {
  return target === 'camera' ? {x: 0, y: 0, zoom: 1} : {degrees: 0};
}

export function sampleTrack({target, keyframes: [start, peak, end]}, frame) {
  if (frame <= start.frame || frame >= end.frame) return identity(target);
  const [left, right] = frame <= peak.frame ? [start, peak] : [peak, end];
  const t = (frame - left.frame) / (right.frame - left.frame);
  const eased = (1 - Math.cos(Math.PI * t)) / 2;
  return Object.fromEntries(Object.keys(left.value).map(key => [
    key, left.value[key] + (right.value[key] - left.value[key]) * eased,
  ]));
}

function makeTrack({target, start, peak, end, pivotX, pivotY, zoom, degrees}) {
  const value = target === 'camera' ? {
    x: Number((pivotX * (1 - zoom)).toFixed(6)),
    y: Number((pivotY * (1 - zoom)).toFixed(6)),
    zoom,
  } : {degrees};
  return {target, easing: 'cosine-in-out', keyframes: [
    {frame: start, value: identity(target)}, {frame: peak, value},
    {frame: end, value: identity(target)},
  ]};
}

async function imageBounds(sharp, file, opaque) {
  const {data, info: {width, height, channels}} = await sharp(file).toColourspace('srgb')
    .ensureAlpha().raw().toBuffer({resolveWithObject: true});
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * channels + channels - 1];
      if (opaque) assert(alpha === 255, 'Sky backing must be opaque');
      if (alpha === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  assert(right > left && bottom > top, 'Empty image bounds');
  return {left: left / width, right: right / width, top: top / height, bottom: bottom / height};
}

export async function loadMotionSource(timelinePath) {
  const bytes = readFileSync(timelinePath);
  const timeline = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  const {assets, files} = validateScene(timeline, dirname(timelinePath));
  assert(['pt-BR', 'en-US'].includes(timeline.locale) && timeline.fps.numerator === 30 &&
    timeline.fps.denominator === 1 && timeline.dimensions.width === 1080 &&
    timeline.dimensions.height === 1920, 'Unsupported motion source format');
  const [mix] = timeline.audio;
  assert(timeline.audio.length === 1 && mix.asset === 'mix' && mix.gain === 1 &&
    mix.source_start === 0 && mix.interval.start === 0 && mix.interval.end === timeline.duration_frames,
  'Expected one full-length mix cue');
  const sharpRoot = process.env.VC_MOTION_SHARP_ROOT;
  assert(!sharpRoot || isAbsolute(sharpRoot), 'Sharp root must be absolute');
  const sharp = createRequire(import.meta.url)(sharpRoot || 'sharp');
  const ids = new Set(['sky', 'wheat-standing']);
  for (const shot of timeline.scenes.flatMap(scene => scene.shots)) {
    if (!Object.hasOwn(cues, shot.id)) continue;
    for (const layer of shot.layers) {
      if (cues[shot.id].focus.includes(layer.id) && assets.get(layer.asset).type === 'image') {
        ids.add(layer.asset);
      }
    }
  }
  const rectangles = new Map();
  for (const id of ids) {
    assert(assets.get(id)?.type === 'image', 'Expected image asset: ' + id);
    rectangles.set(id, await imageBounds(sharp, files.get(id), id === 'sky'));
  }
  return {timeline, assets, rectangles, sha256: createHash('sha256').update(bytes).digest('hex')};
}

export function buildMotionPlan(source) {
  return {
    version: 1,
    status: 'candidate',
    locale: source.timeline.locale,
    timeline_sha256: source.sha256,
    shots: Object.entries(cues).map(([shot, {purpose, tracks}]) => ({
      shot, purpose, tracks: tracks.map(makeTrack),
    })),
  };
}

function validateTrack(track, length) {
  exact(track, ['target', 'easing', 'keyframes'], 'track');
  const {target, keyframes} = track;
  assert(track.easing === 'cosine-in-out' && Array.isArray(keyframes) && keyframes.length === 3,
    'Expected three cosine keyframes');
  const neutral = identity(target);
  let previous = -1;
  for (const [index, key] of keyframes.entries()) {
    exact(key, ['frame', 'value'], 'keyframe');
    assert(Number.isInteger(key.frame) && key.frame > previous && key.frame < length,
      'Keyframe outside shot or out of order');
    previous = key.frame;
    exact(key.value, Object.keys(neutral), 'transform');
    assert(Object.values(key.value).every(Number.isFinite), 'Nonfinite transform');
    const isNeutral = Object.keys(neutral).every(name => key.value[name] === neutral[name]);
    assert(isNeutral === (index !== 1), 'Expected identity at endpoints and motion at peak');
    if (target === 'camera') {
      const {x, y, zoom} = key.value;
      assert(Math.abs(x) <= 48 && Math.abs(y) <= 80 && zoom >= 1 && zoom <= 1.05,
        'Camera transform exceeds limits');
    } else {
      assert(Math.abs(key.value.degrees) <= 2, 'Layer rotation exceeds limits');
    }
  }
}

function bounds(layer, cameraValue, degrees, rectangle = {left: 0, right: 1, top: 0, bottom: 1}) {
  const {anchor, position, scale, size} = layer;
  const angle = (layer.rotation + degrees) * Math.PI / 180;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const points = [rectangle.left, rectangle.right].flatMap(x => [rectangle.top, rectangle.bottom].map(y => {
    const dx = (x - anchor.x) * size.width * scale;
    const dy = (y - anchor.y) * size.height * scale;
    return [
      (position.x + dx * cosine - dy * sine) * cameraValue.zoom + cameraValue.x,
      (position.y + dx * sine + dy * cosine) * cameraValue.zoom + cameraValue.y,
    ];
  }));
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  return {left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)};
}

function checkFrames(shot, layers, tracks, focus, rectangles) {
  const length = shot.interval.end - shot.interval.start;
  const sky = layers.get('sky');
  for (let frame = 0; frame < length; frame++) {
    const at = target => tracks.has(target) ? sampleTrack(tracks.get(target), frame) : identity(target);
    const cameraValue = at('camera');
    const coverage = bounds(sky, cameraValue, 0);
    const label = `${shot.id} frame ${frame}`;
    assert(coverage.left <= 0 && coverage.top <= 0 && coverage.right >= 1080 &&
      coverage.bottom >= 1920, 'Background coverage: ' + label);
    for (const id of focus) {
      const layer = layers.get(id);
      const box = bounds(layer, cameraValue, at(id).degrees, rectangles.get(layer.asset));
      assert(box.left >= 32 && box.right <= 1048 && box.top >= 96 && box.bottom <= 1430,
        'Focal safe area: ' + label + ' ' + id);
    }
    if (tracks.has('wheat-standing')) {
      const layer = layers.get('wheat-standing');
      const box = bounds(layer, cameraValue, at(layer.id).degrees, rectangles.get(layer.asset));
      assert(box.left >= 0 && box.right <= 1080 && box.top >= 96 && box.bottom <= 1540,
        'Foreground bounds: ' + label);
    }
  }
  return length;
}

export function validateMotionPlan(plan, {timeline, assets, rectangles, sha256}) {
  exact(plan, ['version', 'status', 'locale', 'timeline_sha256', 'shots'], 'plan');
  assert(plan.version === 1 && plan.status === 'candidate', 'Unsupported version or status');
  assert(plan.locale === timeline.locale && plan.timeline_sha256 === sha256, 'Timeline binding mismatch');
  assert(Array.isArray(plan.shots) && plan.shots.length === Object.keys(cues).length,
    'Expected five motion shots');
  const shots = new Map(timeline.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot]));
  const seen = new Set();
  let frames = 0;
  for (const entry of plan.shots) {
    exact(entry, ['shot', 'purpose', 'tracks'], 'shot');
    const shot = shots.get(entry.shot);
    assert(shot && Object.hasOwn(cues, entry.shot) && !seen.has(entry.shot), 'Unknown or duplicate shot');
    seen.add(entry.shot);
    const cue = cues[entry.shot];
    assert(typeof entry.purpose === 'string' && entry.purpose.trim().length > 0 &&
      entry.purpose.length <= 240, 'Invalid editorial purpose');
    assert(Array.isArray(entry.tracks) && entry.tracks.length === cue.tracks.length, 'Unexpected tracks');
    assert(shot.camera.position.x === 0 && shot.camera.position.y === 0 && shot.camera.zoom === 1,
      'Expected identity static camera');
    const layers = new Map(shot.layers.map(layer => [layer.id, layer]));
    const active = layer => layer && layer.interval.start === shot.interval.start &&
      layer.interval.end === shot.interval.end;
    const sky = layers.get('sky');
    assert(active(sky) && sky.asset === 'sky' && assets.get('sky').type === 'image' &&
      sky.rotation === 0 && sky.opacity === 1 && shot.layers.every(layer => layer.z >= sky.z),
    'Expected full-shot sky backing');
    assert(cue.focus.every(id => active(layers.get(id))), 'Missing or partial focal layer');
    const tracks = new Map();
    for (const track of entry.tracks) {
      validateTrack(track, shot.interval.end - shot.interval.start);
      assert(cue.tracks.some(({target}) => target === track.target) && !tracks.has(track.target),
        'Unknown or duplicate track target');
      if (track.target !== 'camera') {
        const layer = layers.get(track.target);
        assert(active(layer) && layer.asset === track.target && assets.get(layer.asset).type === 'image',
          'Missing or partial image target');
      }
      tracks.set(track.target, track);
    }
    frames += checkFrames(shot, layers, tracks, cue.focus, rectangles);
  }
  return {locale: plan.locale, timeline_sha256: sha256, motion_shots: seen.size, checked_frames: frames};
}

async function main([command, timelinePath, planPath, ...extra]) {
  assert(['build', 'validate'].includes(command) && timelinePath && planPath && !extra.length,
    'Usage: episode-batch-016-motion.mjs build|validate TIMELINE PLAN');
  const source = await loadMotionSource(resolve(timelinePath));
  const plan = command === 'build' ? buildMotionPlan(source) : readJson(planPath);
  const result = validateMotionPlan(plan, source);
  if (command === 'build') writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n', {flag: 'wx'});
  console.log(JSON.stringify(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
