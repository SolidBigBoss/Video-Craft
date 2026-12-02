import {existsSync, linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, extname, join, resolve} from 'node:path';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {media} from './media-process.mjs';
import {renderStatic, validateStatic} from './static-ffmpeg.mjs';

const mediaArgs = ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file'];

export const renderCapabilities = Object.freeze({
  motionPlanVersion: 1,
  motion: Object.freeze(['camera', 'layer-rotation']),
  staticComposition: Object.freeze(['timed-image-layers', 'fixed-text', 'fixed-captions', 'pcm-wav-mix']),
  dimensions: Object.freeze([1080, 1920]),
  fps: 30,
  audioSampleRate: 48000,
});

// A missing optional plan selects static composition. Explicit plans always validate or fail.
export function renderTimeline({root, timeline, timelineSha256, plan, reviewedAudio, output, options}) {
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value);
  const checkedInput = (record, label) => {
    assert(hash(record?.sha256), 'Expected ' + label + ' SHA-256');
    return containedFile(realpathSync(record.root ?? root), record.path);
  };
  assert(hash(timelineSha256), 'Expected timeline SHA-256');
  const packageRoot = realpathSync(root);
  return renderAuditedComposition({
    timeline: containedFile(packageRoot, timeline), expectedHash: timelineSha256,
    planPath: plan === undefined ? undefined : checkedInput(plan, 'motion plan'),
    expectedPlanHash: plan?.sha256,
    reviewedAudio: reviewedAudio === undefined ? undefined :
      {path: checkedInput(reviewedAudio, 'reviewed audio'), sha256: reviewedAudio.sha256},
    output: resolve(output), options,
  });
}

function audioHash(ffmpeg, input) {
  return media(ffmpeg, [...mediaArgs, '-i', input, '-map', '0:a:0', '-c:a', 'copy',
    '-f', 'streamhash', '-']).stdout;
}

function audit(output, document, plan, {ffmpeg, ffprobe}, master, sheet, legacy) {
  const {streams} = JSON.parse(media(ffprobe, ['-v', 'error', '-protocol_whitelist', 'file',
    '-show_streams', '-of', 'json', output]).stdout);
  const [video, audio] = streams;
  const total = document.duration_frames;
  const hasAudio = Boolean(master || document.audio.length);
  const [num, den] = (video?.time_base ?? '').split('/').map(Number);
  assert(streams.length === (hasAudio ? 2 : 1) && video.codec_name === 'h264' &&
    video.width === 1080 && video.height === 1920 && video.avg_frame_rate === '30/1' &&
    Number(video.start_pts) === 0 && video.duration_ts * num * 30 === total * den,
  'Unexpected video stream');
  let aac_streamhash;
  if (hasAudio) {
    assert(audio.codec_name === 'aac' && audio.sample_rate === '48000' && audio.channels === 2 &&
      audio.time_base === '1/48000' && Number(audio.start_pts) === 0 && audio.duration_ts === total * 1600,
    'Unexpected AAC stream');
    aac_streamhash = audioHash(ffmpeg, output);
    if (master) assert(aac_streamhash === audioHash(ffmpeg, master), 'AAC differs from reviewed master');
    const {packets} = JSON.parse(media(ffprobe, ['-v', 'error', '-protocol_whitelist', 'file',
      '-select_streams', 'a:0', '-show_packets', '-show_entries', 'packet=pts,duration,side_data_list',
      '-of', 'json', output]).stdout);
    const trim = packet => packet.side_data_list?.find(row => row.side_data_type === 'Skip Samples');
    let end = packets[0]?.pts;
    assert((end === -1024 || end === 0) && end + (trim(packets[0])?.skip_samples ?? 0) === 0,
      'Unexpected initial AAC packet');
    for (const [i, packet] of packets.entries()) {
      const {pts, duration} = packet;
      assert(pts === end && Number.isInteger(duration) && duration > 0, 'Non-contiguous AAC packet grid');
      assert((i === 0 || !trim(packet)?.skip_samples) &&
        (i === packets.length - 1 || !trim(packet)?.discard_padding), 'Unexpected intermediate AAC trim');
      end += duration;
    }
    const padding = trim(packets.at(-1))?.discard_padding ?? 0;
    assert(Number.isInteger(padding) && padding >= 0 && padding < packets.at(-1).duration &&
      end - padding === total * 1600, 'Unexpected final AAC packet boundary');
    media(ffmpeg, [...mediaArgs, '-i', output, '-map', '0:a:0', '-f', 'null', '-']);
  }
  const hashLog = media(ffmpeg, [...mediaArgs, '-i', output, '-map', '0:v:0', '-f', 'framehash', '-']).stdout;
  const frames = hashLog.trim().split(/\r?\n/u).filter(line => !line.startsWith('#'))
    .map(line => line.split(',').map(value => value.trim()));
  assert(/^#tb 0: 1\/30\s*$/mu.test(hashLog) && frames.length === total &&
    frames.every((row, index) => Number(row[2]) === index && Number(row[3]) === 1),
  'Unexpected decoded frame grid');
  const moving = new Map((plan?.shots ?? plan?.cues ?? []).map(cue => [cue.shot, cue]));
  const selected = new Set();
  const shots = new Map(document.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot]));
  const cuts = [...shots.values()].map(({id, interval}) => {
    const {start, end} = interval;
    if (legacy && start) assert(frames[start - 1].at(-1) !== frames[start].at(-1), 'Duplicate decoded cut at ' + id);
    const distinct = new Set(frames.slice(start, end).map(row => row.at(-1))).size;
    selected.add(start);
    selected.add(end - 1);
    if (!legacy) {
      for (const layer of shots.get(id).layers) {
        if (layer.interval.start > start) selected.add(layer.interval.start - 1);
        selected.add(layer.interval.start);
        selected.add(layer.interval.end - 1);
      }
    }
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
  const candidates = [...selected].sort((a, b) => a - b);
  const samples = candidates.length <= 100 ? candidates :
    Array.from({length: 100}, (_, i) => candidates[Math.round(i * (candidates.length - 1) / 99)]);
  const select = "select='" + samples.map(frame => 'eq(n,' + frame + ')').join('+') + "'";
  const coverage = media(ffmpeg, ['-hide_banner', ...mediaArgs, '-v', 'info', '-i', output, '-an',
    '-vf', select + ',cropdetect=limit=24:round=2:reset=1:skip=0', '-f', 'null', '-']).stderr;
  const rectangles = [...coverage.matchAll(/crop=(\d+:\d+:\d+:\d+)/gu)].map(match => match[1]);
  assert(!legacy || (rectangles.length === samples.length && rectangles.every(row => row === '1080:1920:0:0')),
    'Unexpected dark borders in sampled frames');
  media(ffmpeg, [...mediaArgs, '-n', '-i', output, '-an',
    '-vf', select + ',scale=216:384,tile=5x' + Math.ceil(samples.length / 5), '-frames:v', '1', sheet]);
  return {streams, full_decode: true, cuts, caption_intervals: document.captions.map(cue => cue.interval),
    sampled_frames: samples, cropdetect_rectangles: rectangles, aac_streamhash, hashLog};
}

export function renderAuditedComposition({timeline, output, planPath, reviewedAudio, proof,
  expectedHash, expectedPlanHash, legacyAudit = false, options}) {
  const sidecars = ['.qa.json', '.framehash', '.sheet.png'];
  assert(extname(output).toLowerCase() === '.mp4', 'Expected MP4 output');
  assert(['', ...sidecars].every(suffix => !existsSync(output + suffix)), 'Choose a new output path');
  const started = performance.now();
  const timelineHash = sha256(timeline);
  assert(expectedHash === undefined || timelineHash === expectedHash, 'Unexpected timeline SHA-256');
  const source = readJson(timeline);
  const root = dirname(timeline);
  validateStatic(source, root);
  let planHash;
  let document = source;
  let plan;
  if (planPath) {
    assert(statSync(planPath).size <= 16 * 1024, 'Backend motion plan exceeds size limit');
    planHash = sha256(planPath);
    assert(expectedPlanHash === undefined || planHash === expectedPlanHash, 'Unexpected motion plan SHA-256');
    try {
      plan = readJson(planPath);
    } catch {
      throw new Error('Backend motion plan is unreadable or invalid UTF-8 JSON');
    }
  } else if (proof) {
    ({document, plan} = proof(source, timelineHash));
  }
  const master = reviewedAudio?.path;
  const masterHash = master ? sha256(master) : undefined;
  if (master) assert(masterHash === reviewedAudio.sha256, 'Reviewed master SHA-256 mismatch');
  assert(document.dimensions.width === 1080 && document.dimensions.height === 1920 &&
    document.fps.numerator === 30 && document.fps.denominator === 1, 'Audit requires 1080x1920 at 30 fps');
  assert(document.duration_frames <= 18000, 'Audit supports up to ten minutes');
  const captionBottom = 0.80;
  mkdirSync(dirname(output), {recursive: true});
  const work = mkdtempSync(join(dirname(output), '.motion-'));
  try {
    const video = join(work, 'video.mp4');
    const staged = join(work, 'candidate.mp4');
    renderStatic(master ? {...document, audio: []} : document, root, {...options, output: video, captionBottom,
      motionPlan: plan, timelineHash, motionProof: Boolean(proof)});
    const rendered = performance.now();
    if (master) media(options.ffmpeg, [...mediaArgs, '-n', '-i', video, '-protocol_whitelist', 'file', '-i', master,
      '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', staged]);
    const candidate = master ? staged : video;
    const sheet = candidate + '.sheet.png';
    const {hashLog, ...qa} = audit(candidate, document, plan, options, master, sheet, legacyAudit);
    assert(sha256(timeline) === timelineHash && (!planPath || sha256(planPath) === planHash) &&
      (!master || sha256(master) === masterHash), 'Inputs changed during render');
    validateStatic(document, root);
    writeFileSync(candidate + '.framehash', hashLog);
    writeFileSync(candidate + '.qa.json', JSON.stringify({...qa, review: 'pending', plan,
      ...(!legacyAudit && {mode: plan ? 'controlled-motion' : 'static'}),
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
    return {output, frames: document.duration_frames, mode: plan ? 'controlled-motion' : 'static',
      moving_shots: qa.cuts.filter(cut => cut.moving).length, review: 'pending'};
  } finally {
    rmSync(work, {recursive: true, force: true});
  }
}
