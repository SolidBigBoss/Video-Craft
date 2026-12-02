import {spawnSync} from 'node:child_process';
import {copyFileSync, linkSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256, validateScene} from '../../contracts/scene-timeline.mjs';
import {cameraFilter, trackEnvelope, validateMotion} from './controlled-motion.mjs';

const capabilities = new Set(['image', 'audio', 'text', 'cut', 'camera', 'transform', 'opacity', 'captions']);
const imageCodecs = {png: 'png', jpeg: 'mjpeg', webp: 'webp'};
const sampleRate = 48000;

export function placement(layer, camera) {
  const factor = layer.scale * camera.zoom;
  const width = Math.round(layer.size.width * factor);
  const height = Math.round(layer.size.height * factor);
  assert(width >= 1 && height >= 1 && width <= 8192 && height <= 8192 &&
    width * height <= 16777216, 'Scaled layer exceeds static renderer limits');
  return {
    width, height, factor,
    x: Math.round((layer.position.x - camera.position.x) * camera.zoom - width * layer.anchor.x),
    y: Math.round((layer.position.y - camera.position.y) * camera.zoom - height * layer.anchor.y),
  };
}

export function validateStatic(document, root) {
  const validated = validateScene(document, root);
  const unsupported = validated.features.filter(feature => !capabilities.has(feature));
  assert(!unsupported.length && !document.actions.length, 'Unsupported capabilities: ' +
    (unsupported.join(', ') || 'actions'));
  const {width, height} = document.dimensions;
  const {numerator, denominator} = document.fps;
  const fps = numerator / denominator;
  assert(width % 2 === 0 && height % 2 === 0 && width <= 4096 && height <= 4096,
    'Expected even canvas dimensions up to 4096 for H.264');
  assert(fps >= 1 && fps <= 240, 'Expected 1 to 240 fps');
  for (const scene of document.scenes) {
    for (const shot of scene.shots) {
      for (const layer of shot.layers) {
        assert(layer.rotation === 0, 'Static renderer supports zero rotation only');
        placement(layer, shot.camera);
      }
    }
  }
  return validated;
}

function run(executable, args, cwd) {
  const result = spawnSync(executable, args, {
    cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  assert(result.status === 0, 'Media process failed (' + (result.signal ?? result.status) +
    '): ' + result.stderr.slice(-2000));
  return result;
}

function readText(path) {
  const value = new TextDecoder('utf-8', {fatal: true}).decode(readFileSync(path)).replace(/\r\n/g, '\n');
  assert(value.trim() && value.length <= 4096 && !/[\u0000-\u0009\u000b-\u001f\u007f]/u.test(value),
    'Invalid static text asset');
  return value;
}

export function wrapCaption(text, columns) {
  const lines = [];
  for (const paragraph of text.trim().split('\n')) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (line && [...line + ' ' + word].length > columns) {
        lines.push(line);
        line = '';
      }
      line = line ? line + ' ' + word : word;
    }
    lines.push(line);
  }
  return lines;
}

function fitCaption(executable, directory, file, text, size, width, height) {
  const spacing = 'line_spacing=4:text_align=top+center';
  const safeWidth = Math.floor(width * 0.84) - 8;
  let columns = Math.max(1, Math.floor(safeWidth / (size * 0.52)));
  let previous;
  for (; columns >= 1; columns--) {
    const wrapped = wrapCaption(text, columns).join('\n');
    if (previous === wrapped) continue;
    previous = wrapped;
    writeFileSync(join(directory, file), wrapped);
    // Evaluate FFmpeg's own glyph layout on a single frame, using disjoint markers.
    const metrics = run(executable, ['-hide_banner', '-v', 'info', '-nostdin', '-f', 'lavfi',
      '-i', 'color=c=black:s=16x16:r=1', '-vf',
      drawtext(file, size, spacing + ':x=0*print(tw+100000):y=0*print(th+200000)'),
      '-frames:v', '1', '-f', 'null', '-'], directory).stderr;
    const measuredWidth = Number(metrics.match(/\[Eval @ [^\]]+\] (1\d{5})\.\d+/)?.[1]) - 100000;
    const measuredHeight = Number(metrics.match(/\[Eval @ [^\]]+\] (2\d{5})\.\d+/)?.[1]) - 200000;
    assert(Number.isFinite(measuredWidth) && Number.isFinite(measuredHeight), 'Could not measure caption');
    if (measuredWidth <= safeWidth) {
      assert(measuredHeight + 8 <= height * 0.32, 'Caption exceeds safe height');
      return spacing;
    }
  }
  throw new Error('Caption word exceeds safe width');
}

function drawtext(file, size, options) {
  return `drawtext=fontfile=font.ttf:textfile=${file}:expansion=none:fontcolor=white:fontsize=${size}:${options}`;
}

function frameGate(start, end) {
  return `enable='between(n,${start},${end - 1})'`;
}

export function renderStatic(document, root, {ffmpeg, ffprobe, font, output, captionBottom = 0.92,
  motionPlan, timelineHash, motionProof = false}) {
  const {assets, files} = validateStatic(document, root);
  const motion = motionPlan === undefined ? new Map() :
    validateMotion(motionPlan, document, timelineHash, {proof: motionProof});
  assert(Number.isFinite(captionBottom) && captionBottom >= 0.36 && captionBottom <= 1,
    'Invalid caption bottom');
  const executable = realpathSync(ffmpeg);
  const probe = realpathSync(ffprobe);
  const destination = resolve(output);
  assert(destination.toLowerCase().endsWith('.mp4'), 'Expected MP4 output');
  const work = mkdtempSync(join(realpathSync(dirname(destination)), '.static-'));
  try {
    copyFileSync(realpathSync(font), join(work, 'font.ttf'));
    const graph = [];
    const inputs = [];
    let inputIndex = 0;
    let textIndex = 0;
    const saveText = value => {
      const name = `text-${textIndex++}.txt`;
      writeFileSync(join(work, name), value);
      return name;
    };
    const addInput = (asset, format) => {
      inputs.push('-protocol_whitelist', 'file', ...format, '-i', files.get(asset));
      return inputIndex++;
    };
    const {width, height} = document.dimensions;
    const {numerator, denominator} = document.fps;
    const rate = `${numerator}/${denominator}`;
    const sample = frame => Math.round(frame * denominator * sampleRate / numerator);
    assert(sample(document.duration_frames) <= 2147483647, 'Audio sample grid exceeds static renderer limits');
    const shots = document.scenes.flatMap(scene => scene.shots);
    const checkedBackgrounds = new Set();

    for (const [index, shot] of shots.entries()) {
      const frames = shot.interval.end - shot.interval.start;
      const cue = motion.get(shot.id);
      const layers = [...shot.layers].sort((a, b) => a.z - b.z);
      let current = `base${index}`;
      let background;
      let cameraPending = Boolean(cue?.from || cue?.camera);
      const seedFrames = cameraPending && !cue.rotation ? 1 : frames;
      graph.push(`color=c=black:s=${width}x${height}:r=${rate},format=rgba,trim=end_frame=${seedFrames}[${current}]`);
      const applyCamera = () => {
        const moved = `moving${index}`;
        graph.push(`[${current}]${cameraFilter(cue, frames, Boolean(background))}[${moved}]`);
        current = moved;
        if (background) {
          current = `depth${index}`;
          graph.push(`[${background}][${moved}]overlay=format=yuv420:shortest=1[${current}]`);
        }
        cameraPending = false;
      };
      for (const [order, layer] of layers.entries()) {
        const label = `s${index}l${order}`;
        const box = placement(layer, shot.camera);
        const asset = assets.get(layer.asset);
        if (cue && order === 0) {
          assert(layer.opacity === 1 && box.x <= 0 && box.y <= 0 &&
            box.x + box.width >= width && box.y + box.height >= height, 'Motion background must cover the canvas');
          if (!checkedBackgrounds.has(asset.id)) {
            const alpha = run(executable, ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file',
              '-f', 'image2', '-pattern_type', 'none', '-c:v', imageCodecs[asset.format], '-i', files.get(asset.id),
              '-vf', 'format=rgba,alphaextract,signalstats,metadata=print:file=-',
              '-frames:v', '1', '-f', 'null', '-'], work).stdout;
            assert(/^lavfi\.signalstats\.YMIN=255\s*$/mu.test(alpha), 'Motion background must be opaque');
            checkedBackgrounds.add(asset.id);
          }
        }
        if (cue?.parallax_layers[0] === layer.id) {
          background = `movingBackground${index}`;
          graph.push(`[${current}]${cameraFilter(cue, frames, false)}[${background}]`);
          current = `foreground${index}`;
          graph.push(`color=c=black@0:s=${width}x${height}:r=${rate},format=rgba,trim=end_frame=1[${current}]`);
        }
        if (cameraPending && asset.type === 'text') applyCamera();
        let source;
        if (asset.type === 'image') {
          const input = addInput(asset.id, ['-f', 'image2', '-pattern_type', 'none', '-c:v', imageCodecs[asset.format]]);
          source = `[${input}:v]format=rgba,scale=${box.width}:${box.height}:flags=lanczos,setsar=1`;
          if (cue?.rotation?.target === layer.id) {
            const pivotX = Math.round(box.width * layer.anchor.x);
            const pivotY = Math.round(box.height * layer.anchor.y);
            const radius = Math.ceil(Math.hypot(Math.max(pivotX, box.width - pivotX),
              Math.max(pivotY, box.height - pivotY)));
            assert(radius <= 2048, 'Rotating layer exceeds padded size limit');
            const padX = radius - pivotX;
            const padY = radius - pivotY;
            const angle = cue.rotation.keyframes[1].value.degrees * Math.PI / 180;
            source += `,pad=${2 * radius}:${2 * radius}:${padX}:${padY}:color=black@0,` +
              `loop=loop=${frames - 1}:size=1:start=0,settb=${denominator}/${numerator},setpts=N,` +
              `rotate=angle='${angle}*${trackEnvelope(cue.rotation, 'n')}':fillcolor=black@0`;
            box.x -= padX;
            box.y -= padY;
          }
        } else {
          const file = saveText(readText(files.get(asset.id)));
          const size = Math.max(1, Math.round(height / 22 * box.factor));
          assert(size <= 1024, 'Text size exceeds static renderer limits');
          source = `color=c=black@0.0:s=${box.width}x${box.height}:r=${rate},format=rgba,trim=end_frame=1,` +
            drawtext(file, size, 'x=0:y=0');
        }
        graph.push(`${source},colorchannelmixer=aa=${layer.opacity}[${label}asset]`);
        const gate = frameGate(layer.interval.start - shot.interval.start, layer.interval.end - shot.interval.start);
        graph.push(`[${current}][${label}asset]overlay=x=${box.x}:y=${box.y}:format=rgb:${gate}[${label}]`);
        current = label;
      }
      if (cameraPending) applyCamera();
      graph.push(`[${current}]setsar=1[shot${index}]`);
    }

    graph.push(shots.map((_, index) => `[shot${index}]`).join('') +
      `concat=n=${shots.length}:v=1:a=0,settb=${denominator}/${numerator},setpts=N[cut]`);
    let video = 'cut';
    for (const [index, cue] of document.captions.entries()) {
      const size = Math.max(8, Math.min(Math.round(height / 22), Math.floor(width / 15)));
      const file = `text-${textIndex++}.txt`;
      const spacing = fitCaption(executable, work, file, readText(files.get(cue.asset)), size, width, height);
      const caption = `caption${index}`;
      graph.push(`[${video}]` + drawtext(file, size, spacing + `:x=(w-tw)/2:y=h*${captionBottom}-th-4:` +
        `box=1:boxcolor=0x171717:boxborderw=4:${frameGate(cue.interval.start, cue.interval.end)}`) +
        `[${caption}]`);
      video = caption;
    }
    graph.push(`[${video}]format=yuv420p[v]`);

    const labels = [];
    const total = sample(document.duration_frames);
    for (const [index, cue] of document.audio.entries()) {
      const path = files.get(cue.asset);
      const metadata = JSON.parse(run(probe, ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'wav',
        '-show_streams', '-of', 'json', path], work).stdout);
      const [stream] = metadata.streams;
      assert(metadata.streams.length === 1 && stream.codec_type === 'audio' &&
        /^pcm_[su](8|16|24|32)(le)?$/.test(stream.codec_name), 'Expected integer PCM WAV');
      const sourceSamples = Math.floor(Number(stream.duration_ts) * sampleRate /
        Number(stream.time_base.split('/')[1]) * Number(stream.time_base.split('/')[0]));
      const start = sample(cue.source_start);
      const length = sample(cue.interval.end) - sample(cue.interval.start);
      // A source ending on a rounded video boundary can need up to one frame of silence.
      assert(start < sourceSamples && start + length <= sourceSamples + Math.ceil(sample(1)),
        'Audio cue exceeds source duration');
      const input = addInput(cue.asset, ['-f', 'wav']);
      const label = `audio${index}`;
      graph.push(`[${input}:a]aresample=${sampleRate},aformat=channel_layouts=stereo,` +
        `atrim=start_sample=${start}:end_sample=${start + length},asetpts=PTS-STARTPTS,` +
        `volume=${cue.gain},adelay=${sample(cue.interval.start)}S:all=1,apad=whole_len=${total}[${label}]`);
      labels.push(`[${label}]`);
    }
    if (labels.length) {
      graph.push(labels.join('') + `amix=inputs=${labels.length}:normalize=0:dropout_transition=0,` +
        `atrim=end_sample=${total}[a]`);
    }
    writeFileSync(join(work, 'graph.txt'), graph.join(';'));
    const staged = join(work, 'video.mp4');
    run(executable, ['-hide_banner', '-v', 'error', '-xerror', '-nostdin', ...inputs,
      '-filter_complex_threads', '1', '-/filter_complex', 'graph.txt', '-map', '[v]',
      ...(labels.length ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '192k'] : []),
      '-fps_mode', 'passthrough', '-enc_time_base:v', `${denominator}/${numerator}`,
      '-c:v', 'libx264', '-preset', 'fast', '-movflags', '+faststart', staged], work);
    linkSync(staged, destination);
    return {locale: document.locale, status: document.status, frames: document.duration_frames,
      rate, audio_cues: labels.length, sha256: sha256(destination)};
  } finally {
    rmSync(work, {recursive: true, force: true});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [ffmpeg, ffprobe, font, timeline, output, ...extra] = process.argv.slice(2);
  assert(output && !extra.length, 'Usage: static-ffmpeg.mjs <ffmpeg> <ffprobe> <font.ttf> <timeline.json> <new.mp4>');
  console.log(JSON.stringify(renderStatic(readJson(timeline), dirname(resolve(timeline)), {
    ffmpeg, ffprobe, font, output,
  })));
}
