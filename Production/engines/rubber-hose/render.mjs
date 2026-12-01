import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureCommands } from './canvas-commands.mjs';
import { cueManifest, readJson, rigSource, validatePlan } from './contract.mjs';

const [input, destination, backend = 'windows'] = process.argv.slice(2);
if (!input || !destination || !['windows', 'huashu'].includes(backend)) throw new Error('Usage: node render.mjs PLAN NEW_OUTPUT_DIRECTORY [windows|huashu]');
// This legacy backend builds an unsigned executable rejected by Windows Code Integrity.
if (backend === 'windows') throw new Error('Legacy Windows rasterizer retired: use the supported scene-timeline static FFmpeg adapter. No executable was launched.');
const plan = validatePlan(readJson(input));
const output = resolve(destination);
mkdirSync(output);
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const native = join(repo, 'Huashu-Motion/huashu-motion-main');
const bin = join(repo, 'tools/ffmpeg-9.1-essentials_build/bin');
const om = join(native, 'cli/om.js');
const pathKey = Object.keys(process.env).find(key => key.toLowerCase() === 'path') ?? 'PATH';
const env = { ...process.env, [pathKey]: bin + delimiter + (process.env[pathKey] ?? '') };

function run(label, program, args) {
  const result = spawnSync(program, args, {
    cwd: output, env, encoding: 'utf8', timeout: 540000, windowsHide: true,
  });
  appendFileSync(join(output, 'commands.jsonl'), JSON.stringify({
    step: label, exit: result.status, error: result.error?.code,
  }) + '\n');
  if (result.status !== 0) throw new Error(`${label} failed: ${result.error?.code ?? result.status}`);
  return result.stdout;
}

const ffmpeg = (label, args) => run(label, join(bin, 'ffmpeg.exe'), ['-nostdin', '-v', 'error', '-n', ...args]);
const sha = name => createHash('sha256').update(readFileSync(join(output, name))).digest('hex');
const json = (name, value) => writeFileSync(join(output, name), JSON.stringify(value, null, 2) + '\n', {flag: 'wx'});
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const drawing = readFileSync(new URL('./drawing.js', import.meta.url), 'utf8');
const motion = readFileSync(new URL('./motion.js', import.meta.url), 'utf8');
json('cues.json', cueManifest(plan));

const segmentName = scene => 'scene-' + scene.id + '.mp4';
for (const scene of plan.scenes) {
  const project = join(output, 'project-' + scene.id);
  mkdirSync(join(project, 'vendor'), {recursive: true});
  const character = scene.narrator ? plan.characters[scene.narrator] : null;
  writeFileSync(join(project, 'index.html'), html.replace('__DURATION__', String(scene.frames / 30)));
  writeFileSync(join(project, 'scene.js'), `const scene = ${JSON.stringify({
    frames: scene.frames,
    cues: scene.cues.map(({action, start_frame, peak_frame, end_frame}) => ({action, start_frame, peak_frame, end_frame})),
  })};\nconst narrator = ${Boolean(character)};\n`);
  const rig = [motion, drawing, character ? rigSource(character) : ''].join('\n');
  writeFileSync(join(project, 'rig.js'), rig);
  if (backend === 'windows') {
    const commands = join(project, 'commands.txt');
    await captureCommands(project, scene.frames, [readFileSync(join(project, 'scene.js'), 'utf8'), rig,
      html.split('<script>')[1].split('</script>')[0]], commands);
    const executable = join(project, 'Rasterizer.exe');
    run('compile', join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), [
      '/nologo', '/reference:System.Drawing.dll', '/out:' + executable,
      fileURLToPath(new URL('./Rasterizer.cs', import.meta.url)),
    ]);
    run('rasterize', executable, [commands, project]);
    ffmpeg('encode', ['-framerate', '30', '-i', join(project, '%06d.png'), '-an',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', join(output, segmentName(scene))]);
    continue;
  }
  for (const name of ['gsap.min.js', 'GSAP-LICENSE.txt', 'GSAP-LICENSE.html']) {
    copyFileSync(join(native, 'templates/blank/vendor', name), join(project, 'vendor', name));
  }
  copyFileSync(join(native, 'runtime/om.js'), join(project, 'vendor/om.js'));
  const check = run('check', process.execPath, [om, 'check', project, '--json']);
  writeFileSync(join(project, 'check.json'), check);
  run('capture', process.execPath, [om, 'render', project, '--silent', '--fps', '30',
    '--workers', '1', '--chunk', '15', '--format', 'mp4', '--out', join(output, segmentName(scene))]);
}

const master = 'visual.mp4';
const segments = plan.scenes.map(segmentName);
if (segments.length === 1) {
  ffmpeg('mux', ['-i', segments[0], '-map', '0:v:0', '-c:v', 'copy', '-movflags', '+faststart', master]);
} else {
  const pads = segments.map((name, index) => `[${index}:v:0]`).join('');
  ffmpeg('concat', [...segments.flatMap(name => ['-i', name]), '-filter_complex',
    `${pads}concat=n=${segments.length}:v=1:a=0,setpts=N/(30*TB)`,
    '-r', '30', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', master]);
}
const frames = plan.scenes.reduce((total, scene) => total + scene.frames, 0);
const probe = JSON.parse(run('probe', join(bin, 'ffprobe.exe'), ['-v', 'error', '-count_frames',
  '-show_streams', '-show_format', '-show_frames', '-of', 'json', master]));
const [video] = probe.streams;
const [num, den] = video.time_base.split('/').map(Number);
if (probe.streams.length !== 1 || video.codec_name !== 'h264' || video.width !== 1080 || video.height !== 1920 ||
    video.avg_frame_rate !== '30/1' || Number(video.nb_read_frames) !== frames ||
    ![video.duration, probe.format.duration].every(duration => Math.abs(Number(duration) - frames / 30) < .001) ||
    probe.frames.length !== frames ||
    probe.frames.some((frame, index) => frame.best_effort_timestamp * num * 30 !== index * den)) {
  throw new Error('Unexpected stream or frame grid');
}
ffmpeg('decode', ['-xerror', '-i', master, '-f', 'null', '-']);
json('ffprobe.json', probe);
const selected = new Set([0, frames - 1]);
let offset = 0;
for (const scene of plan.scenes) {
  selected.add(offset);
  for (const cue of scene.cues) selected.add(offset + cue.peak_frame);
  offset += scene.frames;
}
const boardFrames = [...selected].sort((a, b) => a - b);
const select = boardFrames.map(frame => `eq(n,${frame})`).join('+');
ffmpeg('contact-sheet', ['-i', master, '-vf',
  `select='${select}',scale=270:480,tile=3x${Math.ceil(boardFrames.length / 3)}:padding=8:margin=8`,
  '-frames:v', '1', '-update', '1', 'contact-sheet.png']);
json('evidence.json', {
  status: 'draft', editorial_qa: 'pending', backend, frames, board_frames: boardFrames,
  artifacts: [master, 'cues.json', 'ffprobe.json', 'contact-sheet.png',
    ...segments].map(path => ({path, sha256: sha(path)})),
});
console.log(`Verified ${frames} frames. Editorial QA pending.`);
