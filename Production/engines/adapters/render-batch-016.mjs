import {existsSync, linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {media} from './render-batch-014.mjs';
import {renderStatic, validateStatic} from './static-ffmpeg.mjs';

const durations = {'pt-BR': 1092, 'en-US': 1158};
const mediaArgs = ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file'];
const captionBottom = 0.80;

function makeProof(source, timelineHash) {
  assert(source.locale === 'pt-BR', 'Proof requires the PT-BR timeline');
  const ids = ['wheat-gap', 'damaged-wheat', 'field-return'];
  const poses = [
    [{zoom: 1.02, x: -0.25, y: 0}, {zoom: 1.10, x: 0.45, y: 0.10}, ['emu-alert', 'wheat-standing']],
    [{zoom: 1.04, x: 0.35, y: -0.15}, {zoom: 1.11, x: -0.40, y: 0.15}, ['wheat-damage-detail']],
    [{zoom: 1.09, x: -0.35, y: 0.25}, {zoom: 1.02, x: 0.20, y: 0}, []],
  ];
  const captions = [];
  const scenes = ids.map((id, index) => {
    const shot = source.scenes.flatMap(scene => scene.shots).find(row => row.id === id);
    assert(shot, 'Missing proof shot: ' + id);
    const start = index * 120;
    const interval = {start, end: start + 120};
    const retime = frame => start + Math.round(120 * (frame - shot.interval.start) /
      (shot.interval.end - shot.interval.start));
    const overlap = cue => Math.min(cue.interval.end, shot.interval.end) -
      Math.max(cue.interval.start, shot.interval.start);
    const caption = source.captions.reduce((best, cue) =>
      overlap(cue) > (best ? overlap(best) : 0) ? cue : best, null);
    assert(caption, 'Missing representative caption in ' + id);
    captions.push({...caption, interval: {start: start + 12, end: start + 108}});
    return {id: 'proof-' + id, interval, shots: [{...shot, interval,
      layers: shot.layers.map(layer => ({...layer,
        interval: {start: retime(layer.interval.start), end: retime(layer.interval.end)}}))}]};
  });
  const document = {...source, scenes, captions, audio: [], duration_frames: 360, requires: ['image', 'captions']};
  const plan = {version: 1, locale: document.locale, timeline_sha256: timelineHash,
    cues: poses.map(([from, to, parallax_layers], index) => ({shot: ids[index], from, to, parallax_layers}))};
  return {document, plan};
}

function audioHash(ffmpeg, input) {
  return media(ffmpeg, [...mediaArgs, '-i', input, '-map', '0:a:0', '-c:a', 'copy',
    '-f', 'streamhash', '-']).stdout;
}

function audit(output, document, plan, {ffmpeg, ffprobe}, master, sheet) {
  const {streams} = JSON.parse(media(ffprobe, ['-v', 'error', '-protocol_whitelist', 'file',
    '-show_streams', '-of', 'json', output]).stdout);
  const [video, audio] = streams;
  const total = document.duration_frames;
  const [num, den] = video.time_base.split('/').map(Number);
  assert(streams.length === (master ? 2 : 1) && video.codec_name === 'h264' &&
    video.width === 1080 && video.height === 1920 && video.avg_frame_rate === '30/1' &&
    Number(video.start_pts) === 0 && video.duration_ts * num * 30 === total * den,
  'Unexpected video stream');
  let aac_streamhash;
  if (master) {
    assert(audio.codec_name === 'aac' && audio.sample_rate === '48000' && audio.channels === 2 &&
      audio.time_base === '1/48000' && Number(audio.start_pts) === 0 && audio.duration_ts === total * 1600,
    'Unexpected AAC stream');
    aac_streamhash = audioHash(ffmpeg, output);
    assert(aac_streamhash === audioHash(ffmpeg, master), 'AAC differs from supplied master');
    media(ffmpeg, [...mediaArgs, '-i', output, '-map', '0:a:0', '-f', 'null', '-']);
  }
  const hashLog = media(ffmpeg, [...mediaArgs, '-i', output, '-map', '0:v:0', '-f', 'framehash', '-']).stdout;
  const frames = hashLog.trim().split(/\r?\n/u).filter(line => !line.startsWith('#'))
    .map(line => line.split(',').map(value => value.trim()));
  assert(/^#tb 0: 1\/30\s*$/mu.test(hashLog) && frames.length === total &&
    frames.every((row, index) => Number(row[2]) === index && Number(row[3]) === 1),
  'Unexpected decoded frame grid');
  const moving = new Map((plan.shots ?? plan.cues).map(cue => [cue.shot, cue]));
  const selected = new Set();
  const cuts = document.scenes.flatMap(scene => scene.shots).map(({id, interval}) => {
    const {start, end} = interval;
    if (start) assert(frames[start - 1].at(-1) !== frames[start].at(-1), 'Duplicate decoded cut at ' + id);
    const distinct = new Set(frames.slice(start, end).map(row => row.at(-1))).size;
    selected.add(start);
    selected.add(end - 1);
    const cue = moving.get(id);
    if (cue?.tracks) {
      for (const {keyframes: [first, peak, last]} of cue.tracks) {
        const active = frames.slice(start + first.frame, start + last.frame + 1);
        assert(new Set(active.map(row => row.at(-1))).size >= 5, 'Insufficient track variation in ' + id);
        for (const frame of [first.frame, peak.frame, last.frame]) selected.add(start + frame);
      }
    } else if (cue) {
      assert(distinct >= Math.ceil((end - start) * 0.8), 'Insufficient frame variation in ' + id);
      for (const part of [0.25, 0.5, 0.75]) selected.add(start + Math.floor((end - start) * part));
    }
    return {id, interval, moving: Boolean(cue), distinct};
  });
  const samples = [...selected].sort((a, b) => a - b);
  const select = "select='" + samples.map(frame => 'eq(n,' + frame + ')').join('+') + "'";
  const coverage = media(ffmpeg, ['-hide_banner', ...mediaArgs, '-v', 'info', '-i', output, '-an',
    '-vf', select + ',cropdetect=limit=24:round=2:reset=1:skip=0', '-f', 'null', '-']).stderr;
  const rectangles = [...coverage.matchAll(/crop=(\d+:\d+:\d+:\d+)/gu)].map(match => match[1]);
  assert(rectangles.length === samples.length && rectangles.every(row => row === '1080:1920:0:0'),
    'Unexpected dark borders in sampled frames');
  media(ffmpeg, [...mediaArgs, '-n', '-i', output, '-an',
    '-vf', select + ',scale=216:384,tile=5x' + Math.ceil(samples.length / 5), '-frames:v', '1', sheet]);
  return {streams, full_decode: true, cuts, caption_intervals: document.captions.map(cue => cue.interval),
    sampled_frames: samples, cropdetect_rectangles: rectangles, aac_streamhash, hashLog};
}

export function validateAudioMaster(source, timelineHash, masterHash, receipt) {
  const [mix] = source.audio;
  const asset = source.assets.find(item => item.id === mix?.asset);
  assert(source.audio.length === 1 && mix.source_start === 0 && mix.gain === 1 &&
    mix.interval.start === 0 && mix.interval.end === source.duration_frames && asset?.format === 'wav' &&
    receipt?.mix_wav_sha256 === asset.sha256, 'Audio master receipt differs from timeline mix');
  assert(receipt?.locale === source.locale && receipt.mp4_sha256 === masterHash &&
    receipt.new_timeline_sha256 === timelineHash && receipt.frames === source.duration_frames,
  'Timeline or master differs from bound audio inputs');
}

export function renderControlledEpisode({timeline, output, planPath, master, receipt, options}) {
  assert(planPath && master && receipt, 'Controlled render requires motion and bound audio inputs');
  return produce({timeline, output, planPath, master, receipt, options});
}

function produce({timeline, output, planPath, master, receipt, options}) {
  const sidecars = ['.qa.json', '.framehash', '.sheet.png'];
  assert(['', ...sidecars].every(suffix => !existsSync(output + suffix)), 'Choose a new output path');
  const started = performance.now();
  const timelineHash = sha256(timeline);
  const source = readJson(timeline);
  const root = dirname(timeline);
  validateStatic(source, root);
  let planHash;
  let document = source;
  let plan;
  if (planPath) {
    assert(statSync(planPath).size <= 16 * 1024, 'Backend motion plan exceeds size limit');
    planHash = sha256(planPath);
    try {
      plan = readJson(planPath);
    } catch {
      throw new Error('Backend motion plan is unreadable or invalid UTF-8 JSON');
    }
  } else {
    ({document, plan} = makeProof(source, timelineHash));
  }
  let masterHash;
  if (master) {
    masterHash = sha256(master);
    validateAudioMaster(source, timelineHash, masterHash, readJson(receipt));
  }
  mkdirSync(dirname(output), {recursive: true});
  const work = mkdtempSync(join(dirname(output), '.motion-'));
  try {
    const video = join(work, 'video.mp4');
    const staged = join(work, 'candidate.mp4');
    renderStatic({...document, audio: []}, root, {...options, output: video, captionBottom,
      motionPlan: plan, timelineHash, motionProof: !master});
    const rendered = performance.now();
    if (master) media(options.ffmpeg, [...mediaArgs, '-n', '-i', video, '-protocol_whitelist', 'file', '-i', master,
      '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', staged]);
    const candidate = master ? staged : video;
    const sheet = candidate + '.sheet.png';
    const {hashLog, ...qa} = audit(candidate, document, plan, options, master, sheet);
    assert(sha256(timeline) === timelineHash && (!planPath || sha256(planPath) === planHash) &&
      (!master || sha256(master) === masterHash), 'Inputs changed during render');
    writeFileSync(candidate + '.framehash', hashLog);
    writeFileSync(candidate + '.qa.json', JSON.stringify({...qa, review: 'pending', plan,
      timeline_sha256: timelineHash, plan_sha256: planHash, master_sha256: masterHash,
      sha256: sha256(candidate), framehash_sha256: sha256(candidate + '.framehash'), sheet_sha256: sha256(sheet),
      render_seconds: (rendered - started) / 1000, total_seconds: (performance.now() - started) / 1000,
      caption_bottom: captionBottom}, null, 2));
    const linked = [];
    try {
      for (const suffix of [...sidecars, '']) {
        linkSync(candidate + suffix, output + suffix);
        linked.push(output + suffix);
      }
    } catch (error) {
      for (const path of linked) rmSync(path);
      throw error;
    }
    return {output, frames: document.duration_frames,
      moving_shots: qa.cuts.filter(cut => cut.moving).length, review: 'pending'};
  } finally {
    rmSync(work, {recursive: true, force: true});
  }
}

function main([mode, ffmpeg, ffprobe, font, source, destination, planRoot, masterRoot, ...extra]) {
  assert(destination && !extra.length && ((mode === 'proof' && !planRoot && !masterRoot) ||
    (mode === 'episode' && planRoot && masterRoot)),
  'Usage: render-batch-016.mjs <proof|episode> <ffmpeg> <ffprobe> <font> <source> <destination> [plan-root master-root]');
  const options = {ffmpeg: resolve(ffmpeg), ffprobe: resolve(ffprobe), font: resolve(font)};
  if (mode === 'proof') {
    console.log(JSON.stringify(produce({timeline: resolve(source), output: resolve(destination, 'motion-proof.mp4'), options})));
    return;
  }
  for (const locale of Object.keys(durations)) {
    const relativePlan = locale + '/motion-plan.json';
    if (!existsSync(resolve(planRoot, relativePlan))) {
      console.error('Missing backend motion plan: ' + relativePlan);
      process.exitCode ||= 2;
      continue;
    }
    const name = 'episode-' + locale + '.mp4';
    try {
      const planPath = containedFile(realpathSync(planRoot), relativePlan);
      const timeline = resolve(source, locale + '-mix015-review', 'timeline.json');
      const document = readJson(timeline);
      assert(document.locale === locale && document.duration_frames === durations[locale],
        'Unexpected historical episode format');
      console.log(JSON.stringify(renderControlledEpisode({timeline, output: resolve(destination, name),
        planPath, master: resolve(masterRoot, name), receipt: resolve(masterRoot, 'episode-' + locale + '.qa.json'),
        options})));
    } catch (error) {
      console.error(locale + ': ' + error.message);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
