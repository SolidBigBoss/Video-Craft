import {spawn, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {pathToFileURL} from 'node:url';
import {check, fps, frames, hash, height, loadArt, loadAudio, locales, planFrames, repo,
  sampleRate, samples, sourceHash, width} from './contract.mjs';

const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const ffmpeg = join(bin, 'ffmpeg.exe');
const ffprobe = join(bin, 'ffprobe.exe');
const quiet = ['-nostdin', '-v', 'error'];
const mixInput = ['-format_whitelist', 'wav,flac,mp3,aac,ogg,mov'];
const imageInput = ['-f', 'png_pipe', '-i', 'pipe:0'];
const outputRoot = join(repo, 'outputs/pilot-batch-008');

export function run(tool, label, args, input) {
  const result = spawnSync(tool, ['-v', 'error', ...(tool === ffmpeg ? ['-nostdin'] : []), ...args], {
    input, windowsHide: true, maxBuffer: 32 * 1024 * 1024, timeout: 120000,
  });
  check(result.status === 0, label + ' failed (' + (result.error?.code ?? result.status) + '): ' +
    (result.stderr?.toString('utf8').trim().slice(-1200) ?? ''));
  return result.stdout;
}

function probe(args, input) {
  return JSON.parse(run(ffprobe, 'FFprobe', ['-show_streams', '-of', 'json', ...args], input)).streams;
}

function verifyMix(mix, locale) {
  const streams = probe([...mixInput, '-protocol_whitelist', 'pipe', '-i', 'pipe:0'], mix);
  const [audio] = streams;
  check(streams.length === 1 && audio.codec_type === 'audio' &&
    Number(audio.sample_rate) === sampleRate, 'Invalid mix stream: ' + locale);
  const pcm = run(ffmpeg, 'Decode mix ' + locale, ['-xerror', ...mixInput, '-protocol_whitelist', 'pipe', '-i', 'pipe:0', '-map', '0:a:0',
    '-ac', '1', '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1'], mix);
  check(pcm.length === samples * 2, 'Invalid decoded mix sample count: ' + locale);
}

function cached(limit, build) {
  const entries = new Map();
  return (key, ...args) => {
    const value = entries.has(key) ? entries.get(key) : build(...args);
    entries.delete(key);
    entries.set(key, value);
    if (entries.size > limit) entries.delete(entries.keys().next().value);
    return value;
  };
}

const decode = image => {
  const rgba = run(ffmpeg, 'Decode RGBA PNG', ['-xerror', ...imageInput,
    '-frames:v', '1', '-pix_fmt', 'rgba', '-threads', '1', '-f', 'rawvideo', 'pipe:1'], image.bytes);
  check(rgba.length === image.width * image.height * 4, 'Unexpected PNG decode size');
  return rgba;
};

// Source-over on an opaque preview. The original RGBA assets are kept intact.
export function overlay(rgb, stride, rgba, [x, y, w, h]) {
  for (let row = 0; row < h; row++) {
    let dst = ((y + row) * stride + x) * 3;
    let src = row * w * 4;
    for (let col = 0; col < w; col++, dst += 3, src += 4) {
      const alpha = rgba[src + 3];
      if (alpha === 0) continue;
      for (let channel = 0; channel < 3; channel++) {
        rgb[dst + channel] = Math.round(
          (rgba[src + channel] * alpha + rgb[dst + channel] * (255 - alpha)) / 255);
      }
    }
  }
}

function prepare(artDir, audioDir) {
  const art = loadArt(artDir);
  const audio = loadAudio(audioDir, art);
  const image = cached(16, decode);
  for (const pose of art.poses.values()) {
    image(pose.image, pose.image);
    if (pose.blink) image(pose.blink.image, pose.blink.image);
  }
  for (const set of art.sets.values()) {
    for (const variant of set.images.values()) image(variant, variant);
  }
  for (const [locale, {mix}] of audio.tracks) verifyMix(mix, locale);
  const silent = planFrames(art, audio.timeline);
  const base = cached(6, pose => {
    const rgb = Buffer.alloc(width * height * 3, 235);
    overlay(rgb, width, image(pose.image, pose.image), [0, 0, width, height]);
    return rgb;
  });
  const composite = cached(16, ({pose: id, mouth, blink}) => {
    const pose = art.poses.get(id);
    const rgb = Buffer.from(base(pose, pose));
    if (mouth) {
      const set = art.sets.get(pose.mouth_set);
      const variant = set.images.get(mouth);
      overlay(rgb, width, image(variant, variant), set.rect);
    }
    if (blink) {
      const eye = pose.blink;
      overlay(rgb, width, image(eye.image, eye.image), eye.rect);
    }
    return rgb;
  });
  const framePixels = state => composite(JSON.stringify([state.pose, state.mouth, state.blink]), state);
  return {art, audio, silent, framePixels};
}

export function verify(artDir, audioDir) {
  const {art, audio} = prepare(artDir, audioDir);
  return {art_sha256: art.sha256, audio_sha256: audio.sha256};
}

async function encode(video, states, framePixels, audioPath) {
  const child = spawn(ffmpeg, [...quiet, '-n', '-f', 'rawvideo', '-pixel_format', 'rgb24',
    '-video_size', width + 'x' + height, '-framerate', String(fps), '-i', 'pipe:0',
    ...(audioPath ? [...mixInput, '-protocol_whitelist', 'file', '-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac',
      '-aac_coder', 'fast', '-b:a', '192k'] : ['-an']),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', video], {stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true, timeout: 120000});
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-1200); });
  const exit = new Promise((resolveExit, reject) => {
    child.on('error', reject);
    child.on('close', resolveExit);
  });
  const body = Readable.from((function* () {
    for (const state of states) yield framePixels(state);
  })(), {objectMode: false});
  const [processResult, streamResult] = await Promise.allSettled([exit, pipeline(body, child.stdin)]);
  if (processResult.status === 'rejected') throw processResult.reason;
  check(processResult.value === 0, 'FFmpeg encode failed: ' + stderr);
  if (streamResult.status === 'rejected') throw streamResult.reason;
}

function inspectVideo(path, withAudio) {
  const streams = probe(['-count_frames', '-i', path]);
  const [video, audio] = streams;
  check(streams.length === (withAudio ? 2 : 1) && video.codec_name === 'h264' &&
    video.width === width && video.height === height && video.avg_frame_rate === fps + '/1' &&
    Number(video.nb_read_frames) === frames && Number(video.start_time) === 0 &&
    Number(video.duration) === frames / fps, 'Encoded video timing or format mismatch');
  if (withAudio) check(audio.codec_name === 'aac' && Number(audio.sample_rate) === sampleRate &&
    Number(audio.start_time) === 0 && Number(audio.duration) === samples / sampleRate,
  'Encoded audio timing or format mismatch');
  run(ffmpeg, 'Decode rendered preview', ['-xerror', '-i', path, '-f', 'null', '-']);
}

function inspectionFrames(timeline, states) {
  const boundaries = [0, frames - 1, timeline.speech.start_frame, timeline.speech.end_frame_exclusive,
    ...timeline.poses.map(cue => cue.frame), ...timeline.events.map(cue => cue.frame)];
  for (let i = 1; i < frames; i++) {
    if (states[i].mouth !== states[i - 1].mouth || states[i].blink !== states[i - 1].blink) {
      boundaries.push(i);
    }
  }
  return [...new Set(boundaries.flatMap(frame => [frame - 1, frame]).filter(frame => frame >= 0))]
    .sort((a, b) => a - b).map(frame => ({frame, ...states[frame]}));
}

function sheet(video, out, inspection) {
  const select = inspection.map(({frame}) => 'eq(n\\,' + frame + ')').join('+');
  const columns = 5;
  const rows = Math.ceil(inspection.length / columns);
  run(ffmpeg, 'Contact sheet', ['-i', video, '-vf', 'select=' + select +
    ',scale=135:240:flags=lanczos,tile=' + columns + 'x' + rows +
    ':nb_frames=' + inspection.length + ':padding=4:margin=4', '-frames:v', '1',
    '-threads', '1', '-update', '1', out]);
}

function outputAsset(root, path) {
  return {path, sha256: hash(readFileSync(join(root, path)))};
}

export async function render(artDir, audioDir, runName, root = outputRoot) {
  check(typeof runName === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(runName) &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(runName), 'Invalid new run name');
  const destination = join(root, runName);
  check(!existsSync(destination), 'Run already exists');
  const {art, audio, silent, framePixels} = prepare(artDir, audioDir);
  let ancestor = resolve(root);
  while (!existsSync(ancestor)) ancestor = dirname(ancestor);
  check(relative(ancestor, realpathSync(ancestor)) === '', 'Output root resolves through a symbolic link');
  mkdirSync(root, {recursive: true});
  check(relative(resolve(root), realpathSync(root)) === '', 'Output root resolves through a symbolic link');
  const staging = mkdtempSync(join(root, '.render-'));
  try {
    const outputs = {};
    const mixPath = join(staging, 'mix-input');
    for (const name of ['silent', ...locales]) {
      const track = audio.tracks.get(name);
      if (track) writeFileSync(mixPath, track.mix);
      const states = track?.states ?? silent;
      const video = track ? 'preview-' + name + '.mp4' : 'silent.mp4';
      const contact = track ? 'contact-sheet-' + name + '.png' : 'contact-sheet.png';
      await encode(join(staging, video), states, framePixels, track ? mixPath : null);
      inspectVideo(join(staging, video), Boolean(track));
      const inspection = inspectionFrames(audio.timeline, states);
      sheet(join(staging, video), join(staging, contact), inspection);
      outputs[name] = {video: outputAsset(staging, video), contact_sheet: outputAsset(staging, contact),
        inspection_frames: inspection};
    }
    rmSync(mixPath);
    const manifest = {schema_version: 1, status: 'candidate', review: 'pending', lip_sync: 'approximate',
      source_sha256: sourceHash, art_manifest_sha256: art.sha256, audio_manifest_sha256: audio.sha256,
      width, height, fps, frames, sample_rate: sampleRate, samples, outputs};
    writeFileSync(join(staging, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    check(!existsSync(destination), 'Run already exists');
    renameSync(staging, destination);
    return destination;
  } finally {
    rmSync(staging, {recursive: true, force: true});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    check(args.length === 3, 'Usage: render.mjs <art-dir> <audio-dir> <new-run-name> | verify <art-dir> <audio-dir>');
    if (args[0] === 'verify') console.log(JSON.stringify(verify(args[1], args[2])));
    else console.log(await render(...args));
  } catch (error) {
    console.error(String(error.message).slice(0, 1600));
    process.exitCode = 1;
  }
}
