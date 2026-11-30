import {closeSync, fstatSync, openSync, readSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {isAbsolute, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, checkedAsset, readJson, schema, validateScene} from '../contracts/scene-timeline.mjs';

const require = createRequire(import.meta.url);
const ref = name => ({$ref: '#/$defs/' + name});
const array = (items, minItems = 0) => ({type: 'array', items, minItems});
const record = (properties, required = Object.keys(properties)) =>
  ({type: 'object', properties, required, additionalProperties: false});
const sample = {type: 'integer', minimum: 0, maximum: 0xffffffff};
const {project, episode, version, status, dimensions, fps, locale, style_profile,
  engine_profile, requires, assets, actions, audio} = schema.properties;
const layer = schema.$defs.layer;
const caption = schema.$defs.caption;
const shot = schema.$defs.shot;

// Derive shared fields from v1 so IDs, capabilities and composition values use the same constraints.
export const editorialSchema = {
  $schema: schema.$schema,
  ...record({
    schema_version: {const: 'editorial-1'},
    project, episode, version, status, dimensions, fps, locale, style_profile, engine_profile,
    requires, assets, actions, audio,
    timing_audio: ref('id'),
    placeholder_assets: {...array(ref('id')), uniqueItems: true},
    scenes: array(ref('editorialScene'), 1),
    captions: array(ref('editorialCaption')),
  }),
  $defs: {
    ...schema.$defs,
    editorialScene: record({id: ref('id'), shots: array(ref('editorialShot'), 1)}),
    editorialShot: record({
      id: ref('id'),
      end_sample: sample,
      camera: shot.properties.camera,
      layers: array(ref('editorialLayer'), 1),
      actions: shot.properties.actions,
    }, ['id', 'camera', 'layers', 'actions']),
    editorialLayer: record(layer.properties, layer.required.filter(key => key !== 'interval')),
    editorialCaption: record({
      asset: caption.properties.asset, font: caption.properties.font,
      start_sample: sample, end_sample: sample,
    }, ['asset', 'start_sample', 'end_sample']),
  },
};

function validateEditorial(document) {
  const root = process.env.VC_SCENE_AJV_ROOT;
  assert(!root || isAbsolute(root), 'Ajv root must be absolute');
  const Ajv = require(root ? join(root, 'dist/2020.js') : 'ajv/dist/2020');
  const compiler = new Ajv({strict: true, ownProperties: true});
  const check = compiler.compile(editorialSchema);
  assert(check(document), 'Editorial schema: ' + (check.errors ?? []).map(
    ({instancePath, keyword}) => (instancePath || '/') + ' ' + keyword).join(', '));
}

function measureWav(path) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    function read(length, position) {
      const data = Buffer.alloc(length);
      assert(readSync(fd, data, 0, length, position) === length, 'Truncated timing WAV');
      return data;
    }
    const header = read(12, 0);
    assert(header.toString('latin1', 0, 4) === 'RIFF' && header.toString('latin1', 8) === 'WAVE' &&
      header.readUInt32LE(4) === size - 8, 'Expected complete RIFF timing WAV');
    let sampleRate, block, dataSize;
    for (let offset = 12; offset < size;) {
      const chunk = read(8, offset);
      const id = chunk.toString('latin1', 0, 4);
      const length = chunk.readUInt32LE(4);
      const start = offset + 8;
      offset = start + length + length % 2;
      assert(offset <= size, 'Truncated timing WAV chunk');
      if (id === 'fmt ') {
        assert(sampleRate === undefined && length >= 16, 'Invalid timing WAV format chunk');
        const format = read(16, start);
        const channels = format.readUInt16LE(2);
        sampleRate = format.readUInt32LE(4);
        block = format.readUInt16LE(12);
        assert(format.readUInt16LE(0) === 1 && [1, 2].includes(channels) &&
          format.readUInt16LE(14) === 16 && sampleRate > 0 && block === channels * 2 &&
          format.readUInt32LE(8) === sampleRate * block, 'Expected mono or stereo PCM16 timing WAV');
      }
      if (id === 'data') {
        assert(dataSize === undefined, 'Duplicate timing WAV data chunk');
        dataSize = length;
      }
    }
    assert(sampleRate && dataSize > 0 && dataSize % block === 0, 'Missing or incomplete timing audio');
    return {sampleRate, samples: dataSize / block};
  } finally {
    closeSync(fd);
  }
}

export function buildTimeline(storyboard, episodeRoot) {
  validateEditorial(storyboard);
  const {schema_version, timing_audio, placeholder_assets, scenes, captions, audio, ...metadata} = storyboard;
  const asset = metadata.assets.find(item => item.id === timing_audio);
  assert(asset?.type === 'audio' && asset.format === 'wav', 'Missing timing WAV asset');
  assert(placeholder_assets.every(id => metadata.assets.some(item => item.id === id)), 'Missing placeholder asset');
  assert(!placeholder_assets.length || metadata.status === 'draft', 'Placeholder assets require draft status');
  const {sampleRate, samples} = measureWav(checkedAsset(episodeRoot, asset));
  const denominator = BigInt(sampleRate) * BigInt(metadata.fps.denominator);
  const toFrame = (point, rounding = 0n) =>
    Number((BigInt(point) * BigInt(metadata.fps.numerator) + rounding) / denominator);
  const duration_frames = toFrame(samples, denominator - 1n);
  const boundary = point => point === samples ? duration_frames : toFrame(point, denominator / 2n);
  let cursor = 0;
  let shotCount = scenes.reduce((count, scene) => count + scene.shots.length, 0);
  const result = {
    schema_version: 1, ...metadata, duration_frames,
    scenes: scenes.map(scene => {
      const start = boundary(cursor);
      const shots = scene.shots.map(({end_sample, layers, ...shotPlan}) => {
        const final = --shotCount === 0;
        const end = end_sample ?? (final ? samples : undefined);
        assert(end > cursor && (final ? end === samples : end < samples), 'Invalid shot sample boundary');
        const interval = {start: boundary(cursor), end: boundary(end)};
        assert(interval.end > interval.start, 'Shot collapses on frame grid');
        cursor = end;
        return {...shotPlan, interval, transition: 'cut',
          layers: layers.map(layerPlan => ({interval, ...layerPlan}))};
      });
      return {id: scene.id, interval: {start, end: boundary(cursor)}, shots};
    }),
    audio: [
      {asset: timing_audio, interval: {start: 0, end: duration_frames}, source_start: 0, gain: 1},
      ...audio,
    ],
    captions: captions.map(({start_sample, end_sample, ...cue}) => {
      assert(start_sample < end_sample && end_sample <= samples, 'Invalid caption sample interval');
      return {...cue, interval: {start: boundary(start_sample), end: boundary(end_sample)}};
    }),
  };
  validateScene(result, episodeRoot);
  return result;
}

function main(args) {
  const [command, input, root, output] = args;
  assert((command === 'generate' && args.length === 4) || (command === 'validate' && args.length === 3),
    'Usage: editorial-timeline.mjs generate STORYBOARD EPISODE_ROOT NEW_TIMELINE | validate TIMELINE EPISODE_ROOT');
  const document = readJson(input);
  if (command === 'generate') {
    const timeline = buildTimeline(document, root);
    writeFileSync(output, JSON.stringify(timeline, null, 2) + '\n', {flag: 'wx'});
    return timeline.duration_frames;
  }
  validateScene(document, root);
  return document.duration_frames;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const frames = main(process.argv.slice(2));
    console.log(JSON.stringify({status: 'validated', duration_frames: frames}));
  } catch (error) {
    console.error(String(error.message).slice(0, 600));
    process.exitCode = 1;
  }
}
