import {isDeepStrictEqual} from 'node:util';
import {mkdirSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {validateMotion} from './controlled-motion.mjs';
import {media} from './render-batch-014.mjs';
import {renderStatic, validateStatic} from './static-ffmpeg.mjs';

function loadInputs(config, tools) {
  const configHash = sha256(config);
  const settings = readJson(config);
  assert(settings?.version === 1 && ['replay', 'candidate'].includes(settings.kind) &&
    typeof settings.timeline === 'string' && Object.keys(settings).every(key =>
      ['version', 'kind', 'timeline', 'motionPlan'].includes(key)), 'Invalid pipeline QA configuration');
  const root = dirname(realpathSync(config));
  const timeline = containedFile(root, settings.timeline);
  const timelineHash = sha256(timeline);
  const document = readJson(timeline);
  const episodeRoot = dirname(timeline);
  const {assets} = validateStatic(document, episodeRoot);
  const shots = document.scenes.flatMap(scene => scene.shots);
  assert(shots.every(shot => shot.layers.some(layer => assets.get(layer.asset).type === 'image' &&
    layer.opacity === 1 && layer.interval.start === shot.interval.start &&
    layer.interval.end === shot.interval.end)), 'Each shot requires a full-shot image');
  const candidate = settings.kind === 'candidate';
  assert(!candidate || (document.status === 'ready' && document.audio.length && document.captions.length &&
    document.dimensions.width === 1080 && document.dimensions.height === 1920 &&
    document.fps.numerator === 30 && document.fps.denominator === 1),
  'Candidate requires a ready 1080x1920 timeline at 30 fps with audio and captions');

  let motionPlan;
  let motionHash = null;
  if (Object.hasOwn(settings, 'motionPlan')) {
    const path = containedFile(root, settings.motionPlan);
    motionHash = sha256(path);
    motionPlan = readJson(path);
    validateMotion(motionPlan, document, timelineHash);
  }
  const inputs = {
    config: configHash,
    timeline: timelineHash,
    motion: motionHash,
    assets: document.assets.map(({id, sha256}) => ({id, sha256})),
    tools: Object.fromEntries(['ffmpeg', 'ffprobe', 'font'].map(key => [key, sha256(tools[key])])),
  };
  return {document, episodeRoot, inputs, motionPlan, kind: settings.kind};
}

function inspect(path, document, {ffmpeg, ffprobe}) {
  const {streams} = JSON.parse(media(ffprobe, ['-v', 'error', '-protocol_whitelist', 'file',
    '-count_frames', '-show_streams', '-of', 'json', path]).stdout);
  const [video, audio] = streams;
  const {numerator, denominator} = document.fps;
  const {width, height} = document.dimensions;
  const hasAudio = Boolean(document.audio.length);
  assert(streams.length === (hasAudio ? 2 : 1) && video.codec_name === 'h264' &&
    video.width === width && video.height === height && Number(video.start_pts) === 0 &&
    Number(video.nb_read_frames) === document.duration_frames, 'Unexpected decoded video');
  const [rateNum, rateDen] = video.avg_frame_rate.split('/').map(Number);
  const [timeNum, timeDen] = video.time_base.split('/').map(Number);
  assert(rateNum * denominator === numerator * rateDen &&
    Number(video.duration_ts) * timeNum * numerator === document.duration_frames * denominator * timeDen,
  'Unexpected video time grid');
  assert(!hasAudio || (audio.codec_name === 'aac' && audio.sample_rate === '48000' &&
    audio.channels === 2 && Number(audio.start_pts) === 0 && audio.time_base === '1/48000' &&
    Number(audio.duration_ts) === Math.round(document.duration_frames * denominator * 48000 / numerator)),
  'Unexpected audio stream');
  media(ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file', '-i', path,
    '-map', '0:v:0', ...(hasAudio ? ['-map', '0:a:0'] : []), '-f', 'null', '-']);
  return {frames: Number(video.nb_read_frames), width, height, fps: video.avg_frame_rate, audio: hasAudio};
}

function receipt(source, output, format) {
  return {
    version: 1,
    technical: 'passed',
    kind: source.kind,
    inputs: source.inputs,
    output_sha256: sha256(output),
    format,
    human_review: 'pending',
    facts_review: 'pending',
    rights_review: 'pending',
    release: 'blocked',
  };
}

export function runPipelineQa(mode, config, destination, tools) {
  assert(mode === 'render' || mode === 'verify', 'Expected render or verify');
  const source = loadInputs(config, tools);
  const directory = resolve(destination);
  const current = () => assert(isDeepStrictEqual(loadInputs(config, tools).inputs, source.inputs),
    'Inputs changed during QA');
  if (mode === 'verify') {
    const root = realpathSync(directory);
    const recorded = readJson(containedFile(root, 'qa.json'));
    assert(isDeepStrictEqual(recorded.inputs, source.inputs), 'Stale QA receipt: input hash changed');
    const output = containedFile(root, 'video.mp4');
    assert(recorded.output_sha256 === sha256(output), 'Stale QA receipt: media hash changed');
    const verified = receipt(source, output, inspect(output, source.document, tools));
    assert(isDeepStrictEqual(recorded, verified), 'QA receipt differs from verified evidence');
    current();
    return verified;
  }

  // Reserve the directory atomically and expose a receipt only after decode passes.
  mkdirSync(directory);
  const output = join(directory, 'video.mp4');
  let rendered;
  try {
    rendered = renderStatic(source.document, source.episodeRoot, {...tools, output,
      motionPlan: source.motionPlan, timelineHash: source.inputs.timeline});
    const result = receipt(source, output, inspect(output, source.document, tools));
    assert(result.output_sha256 === rendered.sha256, 'Media changed during QA');
    current();
    writeFileSync(join(directory, 'qa.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    return result;
  } catch (error) {
    if (rendered) rmSync(output);
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, config, destination, ffmpeg, ffprobe, font, ...extra] = process.argv.slice(2);
  try {
    assert(font && !extra.length,
      'Usage: pipeline-qa.mjs <render|verify> <config.json> <output-dir> <ffmpeg> <ffprobe> <font>');
    console.log(JSON.stringify(runPipelineQa(mode, resolve(config), destination,
      {ffmpeg: resolve(ffmpeg), ffprobe: resolve(ffprobe), font: resolve(font)})));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
