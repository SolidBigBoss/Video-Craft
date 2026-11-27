import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const installed = join(root, 'Huashu-Motion/huashu-motion-main');
const bin = join(root, 'tools/ffmpeg-9.1-essentials_build/bin');
const om = join(installed, 'cli/om.js');
const [mode, target] = process.argv.slice(2);
if (!['opening', 'finish'].includes(mode) || !target) {
  throw new Error('Usage: node render-pilot-004.mjs opening|finish OUTPUT_DIRECTORY');
}
const output = resolve(target);
const timingFile = new URL('./emu-pilot-004-cues.json', import.meta.url);
const timing = JSON.parse(readFileSync(timingFile, 'utf8'));
const html = readFileSync(new URL('./emu-pilot-004.html', import.meta.url), 'utf8');
const env = { ...process.env, PATH: bin + ';' + process.env.PATH };

function json(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
}

function run(program, args, timeout = 180000) {
  const result = spawnSync(program, args, { cwd: output, env, encoding: 'utf8', timeout, windowsHide: true });
  appendFileSync(join(output, 'commands.jsonl'), JSON.stringify({
    argv: [program, ...args], exit: result.status, error: result.error?.code,
    stderr: result.stderr?.trim().slice(-6000),
  }) + '\n');
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} exited ${result.status}: ${result.stderr}`);
  return result.stdout;
}

function ffmpeg(...args) {
  run(join(bin, 'ffmpeg.exe'), ['-nostdin', '-v', 'error', '-n', ...args]);
}

function verify(file, frames) {
  const result = JSON.parse(run(join(bin, 'ffprobe.exe'), [
    '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file,
  ]));
  const [video] = result.streams;
  const duration = frames / timing.fps;
  if (result.streams.length !== 1 || video.codec_type !== 'video' || video.codec_name !== 'h264' ||
      video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1' ||
      Number(video.nb_read_frames) !== frames ||
      ![video.duration, result.format.duration].every(value => Math.abs(Number(value) - duration) <= 0.0005)) {
    throw new Error(`Unexpected stream parameters in ${file}`);
  }
  const timestamps = JSON.parse(run(join(bin, 'ffprobe.exe'), [
    '-v', 'error', '-select_streams', 'v:0', '-show_frames',
    '-show_entries', 'frame=best_effort_timestamp', '-of', 'json', file,
  ])).frames;
  const [numerator, denominator] = video.time_base.split('/').map(Number);
  if (timestamps.length !== frames || timestamps.some((frame, index) =>
    frame.best_effort_timestamp * numerator * timing.fps !== index * denominator)) {
    throw new Error(`Unexpected presentation frame grid in ${file}`);
  }
  ffmpeg('-xerror', '-i', file, '-f', 'null', '-');
  return result;
}

function board(file, frames, name, columns) {
  const select = frames.map(frame => `eq(n,${frame})`).join('+');
  ffmpeg('-i', file, '-vf', `select='${select}',scale=270:480,tile=${columns}x${Math.ceil(frames.length / columns)}:padding=8:margin=8`,
    '-frames:v', '1', '-update', '1', name);
}

function segmentPath({ id }) {
  return `${id}/scene.mp4`;
}

function projectSource(segment) {
  const duration = (segment.end_frame_exclusive - segment.start_frame) / timing.fps;
  return html.replace('data-duration="6"', `data-duration="${duration}"`);
}

function timingScript(segment) {
  return `const timing = ${JSON.stringify(timing)};\nconst segment = ${JSON.stringify(segment)};\n`;
}

function render(segment) {
  const project = join(output, segment.id);
  const vendor = join(project, 'vendor');
  mkdirSync(project);
  mkdirSync(vendor);
  const frames = segment.end_frame_exclusive - segment.start_frame;
  writeFileSync(join(project, 'index.html'), projectSource(segment));
  writeFileSync(join(project, 'timing.js'), timingScript(segment));
  for (const file of ['gsap.min.js', 'GSAP-LICENSE.txt', 'GSAP-LICENSE.html']) {
    copyFileSync(join(installed, 'templates/blank/vendor', file), join(vendor, file));
  }
  copyFileSync(join(installed, 'runtime/om.js'), join(vendor, 'om.js'));
  const check = run(process.execPath, [om, 'check', project, '--json']);
  writeFileSync(join(project, 'check.json'), check, { flag: 'wx' });
  const file = join(output, segmentPath(segment));
  run(process.execPath, [om, 'render', project, '--silent', '--fps', String(timing.fps),
    '--workers', '1', '--chunk', '15', '--format', 'mp4', '--verbose', '--out', file], 540000);
  json(join(project, 'ffprobe.json'), verify(file, frames));
  console.log(`${segment.id}: ${frames} frames verified`);
  return file;
}

function qa(file, name) {
  writeFileSync(join(output, name), run(process.execPath, [om, 'qa', file, '--sheet', '2', '--json']),
    { flag: 'wx' });
}

if (mode === 'opening') {
  mkdirSync(dirname(output), { recursive: true });
  mkdirSync(output);
  copyFileSync(timingFile, join(output, 'cues.json'));
  const file = render(timing.scenes[0]);
  board(file, [14, 15, 23, 32, 33, 35, 36, 97, 98], 'opening-board.png', 5);
  qa(file, 'opening-qa.json');
} else {
  const opening = timing.scenes[0];
  if (!readFileSync(join(output, 'cues.json')).equals(readFileSync(timingFile)) ||
      readFileSync(join(output, opening.id, 'index.html'), 'utf8') !== projectSource(opening) ||
      readFileSync(join(output, opening.id, 'timing.js'), 'utf8') !== timingScript(opening)) {
    throw new Error('Opening sources differ from the current composition or cue');
  }
  verify(join(output, segmentPath(opening)), opening.end_frame_exclusive);
  for (const scene of timing.scenes.slice(1)) render(scene);
  writeFileSync(join(output, 'concat.txt'), timing.scenes.map(scene => `file '${segmentPath(scene)}'\n`).join(''), { flag: 'wx' });
  const master = 'wheatbelt-visual-42s.mp4';
  ffmpeg('-f', 'concat', '-safe', '1', '-i', 'concat.txt', '-map', '0:v:0',
    '-c:v', 'copy', '-movflags', '+faststart', master);
  json(join(output, 'ffprobe.json'), verify(master, timing.duration_frames));
  const boardFrames = timing.scenes.map(scene => Math.floor((scene.start_frame + scene.end_frame_exclusive) / 2));
  const cutFrames = timing.scenes.slice(1).flatMap(scene => [scene.start_frame - 1, scene.start_frame]);
  board(master, boardFrames, 'scene-board.png', 3);
  board(master, cutFrames, 'cut-board.png', 4);
  qa(master, 'master-qa.json');
  const artifacts = [master, 'cues.json', 'opening-board.png', 'scene-board.png', 'cut-board.png',
    'ffprobe.json', 'opening-qa.json', 'master-qa.json', ...timing.scenes.map(segmentPath)];
  json(join(output, 'evidence.json'), {
    status: 'draft', editorial_qa: 'pending', human_approval: 'pending',
    opening_board_frames: [14, 15, 23, 32, 33, 35, 36, 97, 98],
    scene_board_frames: boardFrames, cut_board_frames: cutFrames,
    artifacts: artifacts.map(path => ({ path, sha256: createHash('sha256').update(readFileSync(join(output, path))).digest('hex') })),
  });
}
