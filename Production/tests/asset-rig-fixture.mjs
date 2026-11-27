// Technical texture chart. No character artwork.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canvas, cues, digest, phases } from '../engines/asset-rig/contract.mjs';

export function createFixture(root) {
  mkdirSync(root, {recursive: true});
  const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG ??
    fileURLToPath(new URL('../../tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe', import.meta.url));
  const width = 48;
  const height = 104;
  const sprites = ['chart', 'accent'].map((id, variant) => {
    const rgba = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const cells = (Math.floor(x / 8) + Math.floor(y / 13)) % 2;
        rgba.set([variant ? 235 : 35 + 130 * cells, 85 + 65 * cells,
          variant ? 65 : 225, x < 4 || x >= 44 ? 0 : cells ? 255 : 180], i);
      }
    }
    const {status, stdout} = spawnSync(ffmpeg, ['-v', 'error', '-f', 'rawvideo',
      '-pixel_format', 'rgba', '-video_size', `${width}x${height}`, '-i', 'pipe:0',
      '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'], {input: rgba});
    if (status !== 0) throw new Error('Could not generate technical fixture PNG');
    const path = id + '.png';
    writeFileSync(join(root, path), stdout, {flag: 'wx'});
    return {id, path, sha256: digest(stdout), width, height, anchor: [24, 0]};
  });
  const source = join(root, sprites[0].path);
  const placement = (sprite, at, scale, angle = 0, bend) => ({sprite, at, scale, angle, bend});
  const poses = Object.fromEntries(phases.map((phase, i) => [phase,
    [0, 15, 30, 45, 60, 75, 89].map((frame, index) => ({
      frame,
      layers: {
        'mesh-chart': placement('chart', [400 + (i === 1 ? frame * 3 : 0),
          i === 4 && frame === 30 ? 280 : 500],
        [4, 4], 12 * i, [(index % 2 ? 1 : -1) * 0.65, -0.3]),
        eyes: placement('chart', [810, 500], [2, 1.3]),
        mouth: placement(i === 3 ? 'accent' : 'chart', [810, 740], [2, 1.3], 90),
      },
    }))]));
  const rig = {schema_version: 1, source_sha256: sprites[0].sha256, canvas, sprites,
    layers: ['mesh-chart', 'eyes', 'mouth'], poses, visemes: {open: 'accent'}, blink_sprite: 'accent'};
  const audio = {schema_version: 1, fps: 30, frames: 450,
    events: Object.entries(cues).map(([id, frame]) => ({id, frame})),
    visemes: [{id: 'open', start_frame: 192, end_frame: 200}]};
  writeFileSync(join(root, 'rig.json'), JSON.stringify(rig), {flag: 'wx'});
  writeFileSync(join(root, 'cues.json'), JSON.stringify(audio), {flag: 'wx'});
  return {source, rig, audio};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) createFixture(process.argv[2]);
