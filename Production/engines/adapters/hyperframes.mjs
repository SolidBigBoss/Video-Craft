
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, readdirSync,
  renameSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256, validateScene} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';

const capabilities = Object.freeze([
  'image', 'video', 'audio', 'text', 'font', 'cut', 'camera', 'transform', 'opacity', 'captions',
]);
const response = (operation, status, message, artifacts = [], evidence = {}) =>
  ({adapter: 'hyperframes', operation, status, artifacts, logs: [{message}], evidence});
const timing = (start, duration, track) =>
  'data-start="' + start + '" data-duration="' + duration + '" data-track-index="' + track + '"';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const assetName = asset => 'assets/media-' + asset.id + '.' + asset.format;

function plan(document, root) {
  const result = validateScene(document, root);
  const rate = document.fps.numerator / document.fps.denominator;
  assert(rate >= 1 && rate <= 240, 'HyperFrames supports 1 to 240 fps');
  const unsupported = result.features.filter(feature => !capabilities.includes(feature));
  assert(unsupported.length === 0, 'Unsupported capabilities: ' + unsupported.join(', '));
  return result;
}

function html(document, assets, files) {
  const {numerator, denominator} = document.fps;
  const time = frames => (frames * denominator / numerator).toFixed(9);
  const fps = denominator === 1 ? String(numerator) : numerator + '/' + denominator;
  const {width, height} = document.dimensions;
  let track = 0;
  const clip = interval => timing(time(interval.start), time(interval.end - interval.start), track++);
  const source = asset => 'src="./' + assetName(asset) + '"';
  const font = id => id ? 'font-family:font-' + id + ';' : '';
  const content = asset => {
    const file = files.get(asset.id);
    assert(statSync(file).size <= 16384, 'Text asset exceeds compiler limit');
    return escape(new TextDecoder('utf-8', {fatal: true}).decode(readFileSync(file)));
  };
  const fonts = [...assets.values()].filter(asset => asset.type === 'font').map(asset =>
    '@font-face{font-family:font-' + asset.id + ';src:url("./' + assetName(asset) + '") format("woff2")}');
  const elements = [];
  for (const scene of document.scenes) {
    for (const shot of scene.shots) {
      const {position: camera, zoom} = shot.camera;
      for (const layer of [...shot.layers].sort((a, b) => a.z - b.z)) {
        const asset = assets.get(layer.asset);
        const {position, size, anchor, opacity, scale, rotation} = layer;
        const x = (position.x - camera.x) * zoom - size.width * anchor.x;
        const y = (position.y - camera.y) * zoom - size.height * anchor.y;
        const css = [
          'position:absolute', 'left:' + x + 'px', 'top:' + y + 'px', 'width:' + size.width + 'px',
          'height:' + size.height + 'px', 'z-index:' + track, 'opacity:' + opacity,
          'transform-origin:' + anchor.x * 100 + '% ' + anchor.y * 100 + '%',
          'transform:rotate(' + rotation + 'deg) scale(' + scale * zoom + ')',
        ].join(';');
        const props = 'id="clip-' + track + '" ' + clip(layer.interval);
        if (asset.type === 'image') {
          elements.push('<img class="clip" ' + props + ' style="' + css + '" ' + source(asset) + ' alt="">');
        } else if (asset.type === 'video') {
          elements.push('<video ' + props + ' style="' + css + '" ' + source(asset) +
            ' data-media-start="' + time(layer.source_start ?? 0) + '" muted playsinline></video>');
        } else {
          elements.push('<div class="clip text" ' + props + ' style="' + font(layer.font) + css +
            '">' + content(asset) + '</div>');
        }
      }
    }
  }
  for (const cue of document.captions) {
    elements.push('<div class="clip caption" id="clip-' + track + '" ' + clip(cue.interval) +
      ' style="' + font(cue.font) + '">' + content(assets.get(cue.asset)) + '</div>');
  }
  for (const cue of document.audio) {
    elements.push('<audio id="clip-' + track + '" ' + clip(cue.interval) + ' ' +
      source(assets.get(cue.asset)) + ' data-media-start="' + time(cue.source_start) +
      '" data-volume="' + cue.gain + '"></audio>');
  }
  return [
    '<!doctype html>', '<html lang="' + document.locale + '"><head><meta charset="utf-8">',
    '<style>body{margin:0}#scene{position:relative;overflow:hidden;isolation:isolate;background:#000;color:#fff}',
    '.text,.caption{white-space:pre-wrap;overflow-wrap:anywhere;font:700 ' + Math.max(1, Math.round(height / 22)) +
      'px sans-serif}.caption{position:absolute;z-index:' + track + ';bottom:8%;left:8%;width:84%;' +
      'text-align:center;background:#171717;color:white;padding:.25em;box-sizing:border-box}',
    ...fonts, '</style></head><body>',
    '<div id="scene" data-composition-id="scene" data-no-timeline data-start="0" data-fps="' + fps + '" data-duration="' +
      time(document.duration_frames) + '" data-width="' + width + '" data-height="' + height +
      '" style="width:' + width + 'px;height:' + height + 'px">',
    ...elements, '</div></body></html>', '',
  ].join('\n');
}

export const hyperframes = Object.freeze({
  capabilities,
  validate(document, root) {
    const {features} = plan(document, root);
    return response('validate', 'validated', 'Scene and local assets validated.', [], {features});
  },
  compile(document, root, output) {
    const {assets, files, features} = plan(document, root);
    const destination = resolve(output);
    const parent = dirname(destination);
    assert(relative(parent, realpathSync(parent)) === '', 'Output parent redirects');
    assert(!existsSync(destination), 'Output already exists');
    // Prepare in a fresh sibling and publish only the complete bundle.
    const staging = mkdtempSync(join(parent, '.scene-'));
    try {
      mkdirSync(join(staging, 'assets'));
      const staged = new Map();
      for (const asset of assets.values()) {
        const file = join(staging, assetName(asset));
        copyFileSync(files.get(asset.id), file);
        assert(sha256(file) === asset.sha256, 'Asset changed during compilation');
        staged.set(asset.id, file);
      }
      writeFileSync(join(staging, 'index.html'), html(document, assets, staged), 'utf8');
      const result = this.inspect(staging);
      // On Windows a directory rename fails if the destination already exists.
      assert(!existsSync(destination), 'Output already exists');
      renameSync(staging, destination);
      return response('compile', 'compiled', 'Local HyperFrames project compiled.', result.artifacts,
        {features, fps: document.fps, expected_frames: document.duration_frames, playback: 'pending'});
    } finally {
      rmSync(staging, {recursive: true, force: true});
    }
  },
  inspect(directory) {
    const root = realpathSync(directory);
    const assets = join(root, 'assets');
    assert(relative(assets, realpathSync(assets)) === '', 'Asset directory redirects outside its path');
    const artifacts = ['index.html', ...readdirSync(assets).sort().map(name => 'assets/' + name)]
      .map(path => ({path, sha256: sha256(containedFile(root, path))}));
    return response('inspect', 'inspected', 'Project files hashed.', artifacts, {playback: 'pending'});
  },
  preview() {
    return response('preview', 'blocked', 'An audited local HyperFrames runtime is required.');
  },
  render() {
    return response('render', 'blocked', 'An audited local HyperFrames runtime is required.');
  },
});

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [operation, scene, root, output] = process.argv.slice(2);
    assert(['validate', 'compile'].includes(operation) && scene && root && (operation !== 'compile' || output),
      'Usage: hyperframes.mjs <validate|compile> <scene.json> <episode-root> [new-output-dir]');
    console.log(JSON.stringify(hyperframes[operation](readJson(scene), root, output), null, 2));
  } catch (error) {
    // Public CLI logs expose a bounded schema diagnostic or a filesystem error code.
    console.error(error.code ? 'Local operation failed (' + error.code + ')' :
      error instanceof SyntaxError ? 'Invalid JSON document' : error.message.slice(0, 400));
    process.exitCode = 1;
  }
}
