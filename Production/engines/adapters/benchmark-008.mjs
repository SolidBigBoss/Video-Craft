
import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile, repo} from '../limited-animation/contract.mjs';
import {run} from '../limited-animation/render.mjs';
import {hyperframes} from './hyperframes.mjs';

const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const locale = 'pt-BR';

function checked(root, record) {
  const path = containedFile(resolve(root), record.path);
  assert(sha256(path) === record.sha256, 'Baseline manifest hash mismatch');
  return path;
}

export function inspectVideo(path) {
  const started = performance.now();
  const input = ['-protocol_whitelist', 'file', '-f', 'mov', '-i', path];
  const probe = run(join(bin, 'ffprobe.exe'), 'FFprobe', [
    ...input, '-count_frames', '-show_entries',
    'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_read_frames,sample_rate', '-of', 'json',
  ]);
  run(join(bin, 'ffmpeg.exe'), 'Decode', ['-xerror', ...input, '-map', '0:v', '-map', '0:a?', '-f', 'null', '-']);
  return {sha256: sha256(path), streams: JSON.parse(probe).streams, decode: 'passed',
    inspect_wall_ms: Math.round(performance.now() - started)};
}

export function projectBaseline(baselineRoot, audioRoot, outputRoot) {
  const baseline = readJson(containedFile(resolve(baselineRoot), 'manifest.json'));
  const mixManifest = containedFile(resolve(audioRoot), 'manifest.json');
  assert(sha256(mixManifest) === baseline.audio_manifest_sha256, 'Baseline mix manifest changed');
  const record = baseline.outputs[locale].video;
  const mix = readJson(mixManifest).locales[locale].mix;
  const videoSource = checked(baselineRoot, record);
  const audioSource = checked(audioRoot, mix);
  const metrics = inspectVideo(videoSource);
  const [video, audio] = metrics.streams;
  const {width, height, fps, frames, sample_rate} = baseline;
  assert(metrics.streams.length === 2 && video.codec_type === 'video' && audio.codec_type === 'audio' &&
    video.width === width && video.height === height && Number(video.nb_read_frames) === frames &&
    video.avg_frame_rate === fps + '/1' && Number(audio.sample_rate) === sample_rate &&
    Number(video.duration) === frames / fps && Number(audio.duration) === frames / fps,
  'Baseline media metrics differ from manifest');
  mkdirSync(outputRoot);
  mkdirSync(join(outputRoot, 'assets'));
  copyFileSync(videoSource, join(outputRoot, 'assets/reference.mp4'));
  copyFileSync(audioSource, join(outputRoot, 'assets/mix.wav'));
  const dimensions = {width, height};
  const interval = {start: 0, end: frames};
  const origin = {origin: 'Local batch 008 candidate', license: 'LicenseRef-Internal-Review'};
  const cuts = [0, ...baseline.outputs[locale].inspection_frames.filter(
    (cue, i, cues) => i && cue.pose !== cues[i - 1].pose).map(cue => cue.frame), frames];
  const shots = cuts.slice(0, -1).map((start, i) => {
    const interval = {start, end: cuts[i + 1]};
    return {id: 'cut-' + (i + 1), interval, transition: 'cut',
      camera: {position: {x: 0, y: 0}, zoom: 1}, actions: [],
      layers: [{id: 'reference', asset: 'reference', interval, source_start: start, z: 0,
        position: {x: 0, y: 0}, size: dimensions, anchor: {x: 0, y: 0}, scale: 1, rotation: 0, opacity: 1}]};
  });
  const document = {schema_version: 1, project: 'video-craft', episode: 'baseline-008', version: '1.0.0',
    status: 'draft', dimensions, fps: {numerator: fps, denominator: 1}, locale, duration_frames: frames,
    style_profile: {id: 'limited-poses', version: '1.0.0'},
    engine_profile: {id: 'baked-reference', version: '1.0.0'}, requires: ['video', 'audio', 'cut'],
    assets: [{...origin, id: 'reference', type: 'video', format: 'mp4', path: 'assets/reference.mp4',
      sha256: record.sha256}, {...origin, id: 'mix', type: 'audio', format: 'wav',
      path: 'assets/mix.wav', sha256: mix.sha256}],
    actions: [], scenes: [{id: 'demo', interval, shots}],
    audio: [{asset: 'mix', interval, source_start: 0, gain: 1}], captions: []};
  const compiled = hyperframes.compile(document, outputRoot, join(outputRoot, 'hyperframes'));
  writeFileSync(join(outputRoot, 'scene.json'), JSON.stringify(document, null, 2) + '\n');
  return {baseline: metrics, compiled, cut_frames: cuts.slice(1, -1)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [operation, ...args] = process.argv.slice(2);
    assert((operation === 'project' && args.length === 3) || (operation === 'inspect' && args.length === 1),
      'Usage: benchmark-008.mjs project <baseline-root> <audio-root> <new-output-root> | inspect <mp4>');
    const result = operation === 'project' ? projectBaseline(...args) : inspectVideo(args[0]);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.code ? 'Local operation failed (' + error.code + ')' :
      error.message.split(':')[0].slice(0, 240));
    process.exitCode = 1;
  }
}
