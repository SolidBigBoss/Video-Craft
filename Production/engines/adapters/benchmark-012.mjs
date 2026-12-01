// Offline FFmpeg comparison for the two fixed benchmark 009 fixtures.
import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {hyperframes} from './hyperframes.mjs';

const [executable, style, output] = process.argv.slice(2);
assert(executable && output && ['paper-and-ink', 'night-signal'].includes(style),
  'Usage: benchmark-012.mjs <local ffmpeg.exe> <paper-and-ink|night-signal> <new.mp4>');
const root = fileURLToPath(new URL('../../contracts/fixtures/benchmark/', import.meta.url));
const document = readJson(join(root, style + '.json'));
hyperframes.validate(document, root);

const graph = [];
const inputs = [];
const font = "fontfile='C\\:/Windows/Fonts/arialbd.ttf'";
const assets = new Map(document.assets.map(asset => [asset.id, asset]));
const {width, height} = document.dimensions;
const fps = document.fps.numerator / document.fps.denominator;
const shots = document.scenes[0].shots;

for (const [index, shot] of shots.entries()) {
  const frames = shot.interval.end - shot.interval.start;
  const {position: camera, zoom} = shot.camera;
  let current = 'base' + index;
  graph.push(`color=c=black:s=${width}x${height}:r=${fps},format=rgba,trim=end_frame=${frames}[${current}]`);
  for (const layer of [...shot.layers].sort((a, b) => a.z - b.z)) {
    const {position, anchor, size, scale, rotation, opacity} = layer;
    assert(rotation === 0 && layer.interval.start === shot.interval.start &&
      layer.interval.end === shot.interval.end, 'Fixture requires a static full-shot layer');
    const asset = assets.get(layer.asset);
    const factor = scale * zoom;
    const w = Math.round(size.width * factor);
    const h = Math.round(size.height * factor);
    const x = Math.round((position.x - camera.x) * zoom - w * anchor.x);
    const y = Math.round((position.y - camera.y) * zoom - h * anchor.y);
    const label = 'shot' + index + 'z' + layer.z;
    if (asset.type === 'image') {
      const input = inputs.length / 2;
      inputs.push('-i', asset.path);
      graph.push(`[${input}:v]scale=${w}:${h},format=rgba,colorchannelmixer=aa=${opacity}[${label}asset]`);
      graph.push(`[${current}][${label}asset]overlay=x=${x}:y=${y}:format=rgb[${label}]`);
    } else {
      assert(asset.type === 'text', 'Fixture requires a PNG or text layer');
      graph.push(`[${current}]drawtext=${font}:textfile=${asset.path}:expansion=none:fontcolor=white:` +
        `fontsize=${Math.round(height / 22 * factor)}:x=${x}:y=${y}[${label}]`);
    }
    current = label;
  }
  graph.push(`[${current}]setsar=1[shot${index}]`);
}

const [caption] = document.captions;
const [tone] = document.audio;
const audioInput = inputs.length / 2;
inputs.push('-i', assets.get(tone.asset).path);
graph.push(shots.map((_, index) => '[shot' + index + ']').join('') +
  `concat=n=${shots.length}:v=1:a=0[cut]`);
graph.push(`[cut]drawtext=${font}:textfile=${assets.get(caption.asset).path}:expansion=none:` +
  `fontcolor=white:fontsize=${Math.round(height / 22)}:x=(w-tw)/2:y=h*0.92-th-4:` +
  `box=1:boxcolor=0x171717:boxborderw=4:enable='between(n,${caption.interval.start},${caption.interval.end - 1})',` +
  'format=yuv420p[v]');
graph.push(`[${audioInput}:a]aresample=48000,atrim=start=${tone.source_start / fps}:` +
  `duration=${(tone.interval.end - tone.interval.start) / fps},asetpts=PTS-STARTPTS,volume=${tone.gain},` +
  `adelay=${1000 * tone.interval.start / fps},apad=whole_dur=${document.duration_frames / fps}[a]`);

const destination = resolve(output);
const start = performance.now();
const result = spawnSync(realpathSync(executable), [
  '-hide_banner', '-v', 'error', '-nostdin', '-n', ...inputs, '-filter_complex_threads', '1',
  '-filter_complex', graph.join(';'), '-map', '[v]', '-map', '[a]', '-r', String(fps),
  '-c:v', 'libx264', '-preset', 'medium', '-c:a', 'aac', destination,
], {cwd: root, stdio: 'inherit', windowsHide: true});
const wallMs = Math.round(performance.now() - start);
if (result.error) throw result.error;
assert(result.status === 0, 'FFmpeg failed: ' + (result.signal ?? result.status));
console.log(JSON.stringify({style, wallMs, sha256: sha256(destination)}));
