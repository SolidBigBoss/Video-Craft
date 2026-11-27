import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { canvas, cues, digest, loadCues, loadRig } from './contract.mjs';
import { placements, rasterizer } from './raster.mjs';
import { loadAudioTimeline } from './audio.mjs';

const [directory, name, ...args] = process.argv.slice(2);
if (!directory || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(name ?? '') || name.endsWith('-')) {
  throw new Error('Usage: node render.mjs RIG_DIR NEW_RUN_NAME [--art DIR] [--audio DIR [--locale pt-BR|en-US]] [--fixture SOURCE]');
}
const options = new Map();
for (let i = 0; i < args.length; i += 2) {
  if (!['--art', '--audio', '--locale', '--fixture'].includes(args[i]) || !args[i + 1] || options.has(args[i])) {
    throw new Error('Invalid render options');
  }
  options.set(args[i], args[i + 1]);
}
const repo = realpathSync(fileURLToPath(new URL('../../../', import.meta.url)));
const source = options.get('--fixture') ?? join(repo, 'Production/characters/references/narrator-v1.png');
const rig = loadRig(directory, source, options.has('--fixture'), options.get('--art'));
const audio = options.get('--audio');
const locale = options.get('--locale');
if (locale && !audio) throw new Error('A locale requires an audio package');
const grid = audio ? (locale ? loadAudioTimeline(audio, locale, rig) : loadCues(audio, rig)) : {
  events: Object.entries(cues).map(([id, frame]) => ({id, frame})), visemes: [],
};
const base = join(repo, 'outputs');
mkdirSync(base, {recursive: true});
if (realpathSync(base) !== base) throw new Error('Output root redirects outside the expected path');
const batch = join(base, 'pilot-batch-006');
mkdirSync(batch, {recursive: true});
if (realpathSync(batch) !== batch) throw new Error('Batch output redirects outside the expected path');
const output = join(batch, name);
mkdirSync(output);
const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG ?? join(bin, 'ffmpeg.exe');
const ffprobe = process.env.VIDEO_CRAFT_FFPROBE ?? join(bin, 'ffprobe.exe');
const flags = ['-v', 'error', '-xerror', '-nostdin', '-n'];
const processOptions = {cwd: output, windowsHide: true};
const log = (step, exit, error) => appendFileSync(join(output, 'commands.jsonl'),
  JSON.stringify({step, exit, error}) + '\n');
const json = (name, body) => writeFileSync(join(output, name), JSON.stringify(body, null, 2) + '\n', {flag: 'wx'});

function run(step, program, command, input, maxBuffer = 2 ** 20) {
  const result = spawnSync(program, command, {...processOptions, input, maxBuffer, timeout: 120000});
  log(step, result.status, result.error?.code);
  if (result.status !== 0) throw new Error(step + ' failed, see commands.jsonl');
  return result.stdout;
}
for (const sprite of rig.textures.values()) {
  const size = sprite.width * sprite.height * 4;
  sprite.rgba = run('decode-sprite:' + sprite.id, ffmpeg, [...flags, '-f', 'png_pipe',
    '-i', 'pipe:0', '-frames:v', '1', '-c:v', 'rawvideo', '-threads', '1',
    '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'], sprite.bytes, size + 65536);
  if (sprite.rgba.length !== size) throw new Error('Unexpected decoded sprite dimensions');
}
const render = rasterizer();
const video = 'visual.mp4';
const encoder = spawn(ffmpeg, [...flags, '-f', 'rawvideo', '-pixel_format', 'rgb24',
  '-video_size', `${canvas.width}x${canvas.height}`, '-framerate', String(canvas.fps),
  '-i', 'pipe:0', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
  '-an', '-movflags', '+faststart', video], {...processOptions, stdio: ['pipe', 'ignore', 'ignore']});
let pipeError;
encoder.stdin.on('error', error => { pipeError = error.code; });
const finished = new Promise(resolve => {
  encoder.on('error', error => { pipeError = error.code; });
  encoder.once('close', resolve);
});
const timeout = setTimeout(() => { pipeError = 'TIMEOUT'; encoder.kill(); }, 300000);
try {
  for (let i = 0; i < canvas.frames; i++) {
    if (pipeError || encoder.stdin.destroyed) break;
    const pixels = render(placements(rig, i, grid));
    if (!encoder.stdin.write(pixels)) {
      await Promise.race([once(encoder.stdin, 'drain').catch(() => {}), finished]);
    }
  }
  encoder.stdin.end();
  const exit = await finished;
  log('encode', exit, pipeError);
  if (exit !== 0 || pipeError) throw new Error('Encode failed, see commands.jsonl');
} finally {
  clearTimeout(timeout);
  if (encoder.exitCode === null && encoder.signalCode === null) encoder.kill();
}

const probe = JSON.parse(run('probe', ffprobe, ['-v', 'error', '-count_frames',
  '-show_streams', '-show_format', '-show_frames', '-of', 'json', video]));
const [stream] = probe.streams;
const [num, den] = stream?.time_base.split('/').map(Number) ?? [];
if (probe.streams.length !== 1 || stream.codec_name !== 'h264' || stream.codec_type !== 'video' ||
    stream.width !== canvas.width || stream.height !== canvas.height ||
    stream.avg_frame_rate !== '30/1' || Number(stream.nb_read_frames) !== canvas.frames ||
    Number(stream.duration) !== 15 || Number(probe.format.duration) !== 15 ||
    probe.frames.length !== canvas.frames ||
    probe.frames.some((frame, i) => frame.best_effort_timestamp * num * canvas.fps !== i * den)) {
  throw new Error('Unexpected video stream or timestamp grid');
}
const videoHash = digest(readFileSync(join(output, video)));
run('decode-video', ffmpeg, [...flags, '-i', video, '-map', '0:v:0', '-f', 'null', '-']);
if (videoHash !== digest(readFileSync(join(output, video)))) throw new Error('Video changed during verification');
const board = 'contact-sheet.png';
const boardFrames = [0, ...grid.events.map(({frame}) => frame), 194, 390, 449].sort((a, b) => a - b);
const select = boardFrames.map(frame => `eq(n,${frame})`).join('+');
run('contact-sheet', ffmpeg, [...flags, '-i', video, '-vf',
  `select='${select}',scale=180:320,tile=5x3:padding=8:margin=8`,
  '-frames:v', '1', '-update', '1', board]);
json('ffprobe.json', probe);
json('cues.json', grid);
json('evidence.json', {
  status: rig.fixture ? 'technical-fixture' : 'draft', editorial_qa: 'pending',
  source_sha256: rig.source_sha256, canvas, board_frames: boardFrames,
  audio: 'silent', visemes: grid.visemes.length ? (grid.method ?? 'external-cues') : 'pending',
  artifacts: [video, board, 'ffprobe.json', 'cues.json'].map(path => ({
    path, sha256: digest(readFileSync(join(output, path))),
  })),
});
console.log(output);
