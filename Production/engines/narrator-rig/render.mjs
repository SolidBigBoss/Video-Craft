import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createReadStream, mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {officialSource} from '../asset-rig/contract.mjs';
import {canvas, frameCount, loadCandidate, phases} from './contract.mjs';
import {backgrounds, height, renderFrame, width} from './raster.mjs';

const repo = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
const reference = join(repo, 'Production/characters/references/narrator-v1.png');
const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG ?? join(bin, 'ffmpeg.exe');
const ffprobe = process.env.VIDEO_CRAFT_FFPROBE ?? join(bin, 'ffprobe.exe');
const flags = ['-v', 'error', '-xerror', '-nostdin', '-n'];
const grid = ['-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', width + 'x' + height,
  '-framerate', String(canvas.fps), '-i', 'pipe:0'];
const downsample = 'scale=1080:1920:flags=lanczos';
const boardFrames = [0, 26, 68, 106, 134, 160, 180, 191, 202, 213, 224, 246, 269, 287, 300, 321, 359];

function run(program, args, {input, maxBuffer = 2 ** 20, cwd} = {}) {
  const child = spawnSync(program, args, {input, maxBuffer, cwd, timeout: 120000, windowsHide: true});
  if (child.status !== 0) {
    throw new Error('Media command failed (' + (child.error?.code ?? child.status ?? child.signal) + ')');
  }
  return child.stdout;
}

export function decodeLayer(layer) {
  const size = layer.width * layer.height * 4;
  const rgba = run(ffmpeg, [...flags, '-f', 'png_pipe', '-i', 'pipe:0', '-frames:v', '1',
    '-c:v', 'rawvideo', '-threads', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'],
  {input: layer.bytes, maxBuffer: size + 65536});
  if (rgba.length !== size) throw new Error('Unexpected decoded layer size: ' + layer.id);
  return rgba;
}

export function writeStill(pixels, target) {
  run(ffmpeg, [...flags, ...grid, '-vf', downsample, '-frames:v', '1', '-update', '1', target],
    {input: pixels});
}

export async function encode(rig, start, frames, target) {
  const child = spawn(ffmpeg, [...flags, ...grid, '-vf', downsample, '-c:v', 'libx264',
    '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', target],
  {windowsHide: true, stdio: ['pipe', 'ignore', 'ignore']});
  let failure;
  child.stdin.on('error', error => { failure = error.code; });
  child.on('error', error => { failure = error.code; });
  const finished = new Promise(resolve => child.once('close', resolve));
  const limit = setTimeout(() => { failure = 'TIMEOUT'; child.kill(); }, 300000);
  try {
    for (let i = start; i < start + frames; i++) {
      if (child.stdin.destroyed) break;
      if (!child.stdin.write(renderFrame(rig, i, backgrounds.light))) {
        await Promise.race([once(child.stdin, 'drain').catch(() => {}), finished]);
      }
    }
    child.stdin.end();
    const exit = await finished;
    if (failure || exit !== 0) throw new Error('Encoder failed (' + (failure ?? exit) + ')');
  } finally {
    clearTimeout(limit);
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}

export function verifyVideo(file, frames) {
  const probe = JSON.parse(run(ffprobe, ['-v', 'error', '-show_streams', '-show_frames',
    '-show_entries', 'stream=codec_name,codec_type,width,height,avg_frame_rate,time_base,duration:frame=best_effort_timestamp',
    '-of', 'json', file]));
  const [stream] = probe.streams;
  const [num, den] = stream?.time_base.split('/').map(Number) ?? [];
  if (probe.streams.length !== 1 || stream.codec_type !== 'video' || stream.codec_name !== 'h264' ||
      stream.width !== canvas.width || stream.height !== canvas.height ||
    stream.avg_frame_rate !== '30/1' || Math.abs(Number(stream.duration) - frames / canvas.fps) > 1e-6 ||
      probe.frames.length !== frames ||
      probe.frames.some((frame, i) => frame.best_effort_timestamp * num * canvas.fps !== i * den)) {
    throw new Error('Unexpected video format or frame timestamps');
  }
  run(ffmpeg, [...flags, '-i', file, '-f', 'null', '-']);
  return {frames, duration_seconds: Number(stream.duration)};
}

async function hashFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function verifyStatic(directory, rig) {
  const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
  if (manifest.mode !== 'static' || manifest.editorial_qa !== 'pending' ||
      manifest.candidate_sha256 !== rig.manifestHash) {
    throw new Error('Static review run must use the same candidate manifest');
  }
  for (const path of ['rest-light.png', 'rest-dark.png']) {
    if (await hashFile(join(directory, path)) !== manifest.artifacts.find(a => a.path === path)?.sha256) {
      throw new Error('Static review image hash mismatch');
    }
  }
}

function makeRun(name) {
  let dir = repo;
  for (const part of ['outputs', 'pilot-batch-007']) {
    dir = join(dir, part);
    mkdirSync(dir, {recursive: true});
    if (realpathSync(dir) !== dir) throw new Error('Output directory redirects');
  }
  const output = join(dir, name);
  mkdirSync(output);
  return output;
}

async function main([candidate, name, reviewedStatic, ...rest]) {
  if (!candidate || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(name ?? '') || rest.length) {
    throw new Error('Usage: node render.mjs CANDIDATE_DIR NEW_RUN [REVIEWED_STATIC_DIR]');
  }
  const rig = loadCandidate(candidate, reference);
  if (reviewedStatic) await verifyStatic(reviewedStatic, rig);
  for (const layer of rig.layers.values()) layer.rgba = decodeLayer(layer);
  const output = makeRun(name);
  const filenames = [];
  const video = {};
  if (!reviewedStatic) {
    for (const [key, background] of Object.entries(backgrounds)) {
      const path = 'rest-' + key + '.png';
      writeStill(renderFrame(rig, 0, background), join(output, path));
      filenames.push(path);
    }
  } else {
    for (const [index, phase] of phases.entries()) {
      const path = phase + '.mp4';
      await encode(rig, index * frameCount, frameCount, join(output, path));
      video[path] = verifyVideo(join(output, path), frameCount);
      filenames.push(path);
    }
    const list = 'clips.txt';
    writeFileSync(join(output, list), filenames.map(path => "file '" + path + "'").join('\n') + '\n',
      {flag: 'wx'});
    const master = 'compilation.mp4';
    run(ffmpeg, [...flags, '-f', 'concat', '-safe', '1', '-i', list,
      '-c', 'copy', '-movflags', '+faststart', master], {cwd: output});
    video[master] = verifyVideo(join(output, master), frameCount * phases.length);
    filenames.push(master, list);
    const select = boardFrames.map(frame => 'eq(n,' + frame + ')').join('+');
    run(ffmpeg, [...flags, '-i', master, '-vf',
      "select='" + select + "',scale=180:320:flags=lanczos,tile=6x3:padding=6:margin=6",
      '-frames:v', '1', '-update', '1', 'contact-sheet.png'], {cwd: output});
    filenames.push('contact-sheet.png');
    for (const frame of [26, 134, 191, 300]) {
      for (const [key, background] of Object.entries(backgrounds)) {
        const path = 'frame-' + frame + '-' + key + '.png';
        writeStill(renderFrame(rig, frame, background), join(output, path));
        filenames.push(path);
      }
    }
  }
  const manifest = {
    mode: reviewedStatic ? 'motion' : 'static', status: 'draft', editorial_qa: 'pending',
    source_sha256: officialSource, candidate_sha256: rig.manifestHash, canvas,
    sampling: '2x raster with Lanczos downsampling', audio: 'silent',
    board_frames: reviewedStatic ? boardFrames : [0], video,
    artifacts: await Promise.all(filenames.map(async path => ({path, sha256: await hashFile(join(output, path))}))),
  };
  writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {flag: 'wx'});
  console.log(output);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
