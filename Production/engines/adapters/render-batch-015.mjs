import {existsSync, mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {loadVoices, media, render, validateEpisode, validateMix} from './render-batch-014.mjs';
import {renderStatic, validateStatic} from './static-ffmpeg.mjs';

function renderEpisodes(source, destination, voiceManifest, mixRoot, options) {
  let missing = false;
  let grid;
  for (const locale of ['pt-BR', 'en-US']) {
    const timeline = join(source, locale, 'timeline.json');
    if (!existsSync(timeline)) {
      console.error('Missing backend timeline: ' + timeline);
      missing = true;
      continue;
    }
    grid ??= loadVoices(voiceManifest, options);
    const mix = mixRoot && validateMix(join(mixRoot, locale), locale, grid[locale], voiceManifest, options);
    mkdirSync(destination, {recursive: true});
    const output = join(destination, 'episode-' + locale + '.mp4');
    const captionBottom = 0.80;
    const evidence = render(timeline, output, {...options, captionBottom},
      (doc, root) => validateEpisode(doc, root, locale, grid[locale], options, mix));
    writeFileSync(output + '.qa.json', JSON.stringify({...evidence, caption_bottom: captionBottom,
      audio_kind: mix ? 'candidate-mix' : 'voice-only', mix,
      voice_manifest_sha256: sha256(voiceManifest), review: 'pending'}, null, 2), {flag: 'wx'});
  }
  return missing ? 2 : 0;
}

function renderMotion(timeline, destination, options) {
  const source = readJson(timeline);
  const root = dirname(timeline);
  validateStatic(source, root);
  const shot = source.scenes.flatMap(scene => scene.shots).find(row => row.id === 'field-question');
  assert(source.locale === 'pt-BR' && source.dimensions.width === 1080 && source.dimensions.height === 1920 &&
    source.fps.numerator === 30 && source.fps.denominator === 1 && shot &&
    shot.layers.every(layer => layer.interval.start === shot.interval.start),
  'Expected the 014 PT-BR field-question composition');

  const interval = {start: 0, end: 1};
  const assets = source.assets.filter(asset => shot.layers.some(layer => layer.asset === asset.id));
  const seed = {...source, assets, duration_frames: 1, audio: [], captions: [],
    requires: ['image'], scenes: [{id: 'motion-fixture', interval,
      shots: [{...shot, interval, layers: shot.layers.map(layer => ({...layer, interval}))}]}]};
  mkdirSync(destination, {recursive: true});
  const output = join(destination, 'motion-field-014.mp4');
  const sheet = output + '.sheet.png';
  const evidence = output + '.qa.json';
  assert([output, sheet, evidence].every(path => !existsSync(path)), 'Choose a new motion fixture destination');

  const workspace = mkdtempSync(join(destination, '.motion-'));
  const still = join(workspace, 'seed.mp4');
  const frames = 120;
  // Oversample the source coordinates to reduce the visible stepping from integer crops.
  const zoom = "scale=4320:7680:flags=bicubic,zoompan=z='1+0.08*(1-cos(PI*on/119))/2':" +
    "x='iw*(1-1/zoom)/2':y='ih*(1-1/zoom)/2':d=120:s=1080x1920:fps=30,format=yuv420p";
  try {
    renderStatic(seed, root, {...options, output: still});
    media(options.ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-n', '-i', still, '-an',
      '-filter_threads', '1', '-vf', zoom, '-frames:v', String(frames),
      '-c:v', 'libx264', '-preset', 'fast', '-movflags', '+faststart', output]);
  } finally {
    if (existsSync(still)) unlinkSync(still);
    rmdirSync(workspace);
  }
  const {streams} = JSON.parse(media(options.ffprobe, ['-v', 'error', '-show_streams',
    '-of', 'json', output]).stdout);
  const [video] = streams;
  assert(streams.length === 1 && video.codec_name === 'h264' && video.width === 1080 &&
    video.height === 1920 && video.avg_frame_rate === '30/1' && Number(video.duration) === 4,
  'Unexpected motion fixture stream');
  const hashLog = media(options.ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-i', output,
    '-map', '0:v', '-f', 'framehash', '-']).stdout;
  const rows = hashLog.trim().split(/\r?\n/u).filter(line => !line.startsWith('#'))
    .map(line => line.split(',').map(value => value.trim()));
  const unique = new Set(rows.map(row => row.at(-1))).size;
  assert(/^#tb 0: 1\/30\s*$/mu.test(hashLog) && rows.length === frames &&
    rows.every((row, index) => Number(row[2]) === index && Number(row[3]) === 1) && unique >= 110,
  'Motion fixture has unexpected decoded timestamps or insufficient frame variation');
  const selected = [0, 30, 60, 90, 119];
  media(options.ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-n', '-i', output,
    '-vf', "select='" + selected.map(frame => 'eq(n,' + frame + ')').join('+') +
    "',scale=270:480,tile=5x1", '-frames:v', '1', sheet]);
  writeFileSync(evidence, JSON.stringify({review: 'pending', fixture: 'post-composite zoom',
    source_timeline_sha256: sha256(timeline), source_shot: shot.id, assets,
    filter: zoom, streams, frames, full_decode: true, distinct_decoded_frame_hashes: unique,
    sha256: sha256(output), sheet_frames: selected, sheet_sha256: sha256(sheet)}, null, 2), {flag: 'wx'});
}

const [mode, ffmpeg, ffprobe, font, source, destination, voiceManifest, mixRoot, ...extra] = process.argv.slice(2);
assert(destination && !extra.length && ((mode === 'episode' && voiceManifest) ||
  (mode === 'motion' && !voiceManifest && !mixRoot)),
'Usage: render-batch-015.mjs <episode|motion> <ffmpeg> <ffprobe> <font> <source> <destination> [voice-manifest] [mix-root]');
const options = {ffmpeg: resolve(ffmpeg), ffprobe: resolve(ffprobe), font: resolve(font)};
if (mode === 'episode') process.exitCode = renderEpisodes(source, destination, voiceManifest, mixRoot, options);
else renderMotion(source, destination, options);
