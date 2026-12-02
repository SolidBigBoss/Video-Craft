import {copyFileSync, mkdirSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {media} from './media-process.mjs';
import {renderTimeline} from './motion-render.mjs';
import {placement, validateStatic} from './static-ffmpeg.mjs';

const require = createRequire(import.meta.url);
const shotLengths = [['farmers', 32], ['wheat-gap', 96], ['damaged-wheat', 32],
  ['birds-scatter', 26], ['rural-response', 26], ['quiet-field', 28]];
const holds = [[0, 24, 'emu-alert'], [24, 42, 'emu-low'],
  [42, 66, 'emu-forage'], [66, 96, 'emu-alert']];
const samples = holds.map(([start]) => 32 + start + 8);
const mediaArgs = ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file'];

function makeTimeline(source, assets, animated, poseLayers, caption) {
  const byId = new Map(source.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot]));
  let start = 0;
  const scenes = shotLengths.map(([id, length]) => {
    const interval = {start, end: start + length};
    const shot = byId.get(id);
    assert(shot, 'Missing historical shot: ' + id);
    let layers = shot.layers.map(layer => ({...layer, interval}));
    if (id === 'wheat-gap') {
      layers = layers.filter(layer => layer.id !== 'emu-alert');
      const shadow = {...poseLayers.get('emu-alert'), id: 'contact-shadow', asset: 'contact-shadow',
        interval, z: -1, size: {width: 216, height: 38}, anchor: {x: 0.5, y: 0.5}, scale: 1};
      // Put the contact shadow immediately under the mutually exclusive bird layers.
      layers.splice(4, 0, shadow);
      const sequence = animated ? holds : [[0, length, 'emu-alert']];
      layers.splice(5, 0, ...sequence.map(([from, to, pose], i) => ({
        ...poseLayers.get(pose), id: 'pose-' + i, interval: {start: start + from, end: start + to},
      })));
    } else if (id === 'quiet-field') {
      layers = layers.map(layer => layer.id === 'wheat-field-wide' ? {...layer, asset: 'dry-field'} : layer);
    }
    start += length;
    return {id: 'proof-' + id, interval,
      shots: [{...shot, interval, layers: layers.map((layer, z) => ({...layer, z}))}]};
  });
  return {...source, scenes, assets, duration_frames: start, audio: [],
    requires: source.requires.filter(feature => feature !== 'audio'),
    captions: [{...caption, interval: {start: 34, end: 126}}]};
}

async function inspectContacts(sharp, historical, poseLayers, camera) {
  return Promise.all([...poseLayers].map(async ([id, layer]) => {
    const {width, height, x, y} = placement(layer, camera);
    const {data, info} = await sharp(historical.files.get(id)).resize(width, height, {fit: 'fill'})
      .ensureAlpha().raw().toBuffer({resolveWithObject: true});
    const anchor = layer.position;
    let closest = Infinity;
    let bottom = -1;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (data[(row * width + col) * info.channels + info.channels - 1] < 160) continue;
        closest = Math.min(closest, Math.hypot(x + col - anchor.x, y + row - anchor.y));
        bottom = y + row;
      }
    }
    assert(closest <= 14 && Math.abs(bottom - anchor.y) <= 15, 'Pose contact inconsistent: ' + id);
    return {id, anchor, closest_opaque_px: closest, bottom_opaque_y: bottom};
  }));
}

function frame(ffmpeg, path, at) {
  return media(ffmpeg, [...mediaArgs, '-i', path, '-vf', `select=eq(n\\,${at})`,
    '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'], true).stdout;
}

async function compare(sharp, ffmpeg, paths) {
  const region = {left: 80, top: 1400, width: 920, height: 136};
  const sprite = {left: 130, top: 700, width: 790, height: 690};
  const crop = (png, box) => sharp(png).extract(box).greyscale().raw().toBuffer();
  const mae = (a, b) => a.reduce((sum, px, i) => sum + Math.abs(px - b[i]), 0) / a.length;
  const rows = [];
  let firstCaption;
  for (const [i, at] of samples.entries()) {
    const [action, still] = paths.map(path => frame(ffmpeg, path, at));
    const [a, b] = await Promise.all([crop(action, region), crop(still, region)]);
    firstCaption ??= b;
    const captionMae = mae(a, firstCaption);
    const spriteMae = mae(...await Promise.all([crop(action, sprite), crop(still, sprite)]));
    const white = a.filter(px => px >= 224).length;
    const dark = a.filter(px => px <= 30).length;
    assert(white >= 300 && dark >= 2000 && captionMae < 1, 'Fixed caption comparison failed');
    assert(i === 1 || i === 2 ? spriteMae > 3 : spriteMae < 1, 'Unexpected pose variation');
    rows.push({frame: at, pose: holds[i][2], caption_region_mae: captionMae,
      white_pixels: white, dark_pixels: dark, sprite_mae: spriteMae});
  }
  return rows;
}

async function main([ffmpeg, ffprobe, font, sourceRoot, destination, sharpPath, ...extra]) {
  assert(sharpPath && !extra.length,
    'Usage: render-batch-017.mjs <ffmpeg> <ffprobe> <font> <timeline-root> <new-output-dir> <sharp-dir>');
  const started = performance.now();
  const options = {ffmpeg: realpathSync(ffmpeg), ffprobe: realpathSync(ffprobe), font: realpathSync(font)};
  const sharp = require(realpathSync(sharpPath));
  const root = realpathSync(sourceRoot);
  const timeline = containedFile(root, 'timeline.json');
  const source = readJson(timeline);
  const sourceHash = sha256(timeline);
  const historical = validateStatic(source, root);
  assert(source.locale === 'pt-BR', 'Expected historical PT-BR source');
  const inventory = readJson(containedFile(root, 'art-manifest.json'));
  const images = source.assets.filter(asset => asset.type === 'image');
  assert(images.length === 19 && inventory.assets.length === 19 && images.every(({id, sha256}) =>
    inventory.assets.filter(record => record.id === id && record.png.sha256 === sha256).length === 1),
  'Historical image inventory mismatch');
  const shot = source.scenes.flatMap(scene => scene.shots).find(shot => shot.id === 'wheat-gap');
  const template = shot.layers.find(layer => layer.id === 'emu-alert');
  const poseLayers = new Map([...new Set(holds.map(row => row[2]))].map(id => {
    const {anchor, png} = inventory.assets.find(row => row.id === id);
    return [id, {...template, asset: id, position: {x: 600, y: 1350},
      size: {width: png.width, height: png.height}, scale: 0.67,
      anchor: {x: anchor[0] / png.width, y: anchor[1] / png.height}}];
  }));
  const contacts = await inspectContacts(sharp, historical, poseLayers, shot.camera);
  const caption = source.captions.find(cue => cue.asset === 'caption-escalada-1');
  assert(caption, 'Missing historical caption');
  const disclosure = historical.assets.get('disclosure');
  const output = resolve(destination);
  mkdirSync(dirname(output), {recursive: true});
  mkdirSync(output);
  mkdirSync(join(output, 'assets'));
  const assets = [...images, disclosure, historical.assets.get(caption.asset)];
  for (const asset of assets) copyFileSync(historical.files.get(asset.id), join(output, asset.path));
  const shadowPath = 'assets/contact-shadow.png';
  const shadow = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="216" height="38">' +
    '<ellipse cx="108" cy="19" rx="107" ry="16" fill="#221912" opacity=".32"/></svg>');
  await sharp(shadow).png().toFile(join(output, shadowPath));
  assets.push({id: 'contact-shadow', type: 'image', format: 'png', path: shadowPath,
    origin: 'Local 017 proof geometry', license: 'Internal candidate', sha256: sha256(join(output, shadowPath))});
  const preparation = (performance.now() - started) / 1000;
  const results = [];
  for (const [name, animated] of [['sprite-proof', true], ['static-reference', false]]) {
    const document = makeTimeline(source, assets, animated, poseLayers, caption);
    const ids = new Set(document.scenes.flatMap(scene => scene.shots.flatMap(shot => shot.layers.map(layer => layer.asset))));
    if (animated) assert(images.every(asset => ids.has(asset.id)), 'Historical image missing from proof timeline');
    const localTimeline = name + '.json';
    const timelinePath = join(output, localTimeline);
    writeFileSync(timelinePath, JSON.stringify(document, null, 2), {flag: 'wx'});
    const path = join(output, name + '.mp4');
    renderTimeline({root: output, timeline: localTimeline, timelineSha256: sha256(timelinePath), output: path, options});
    const qa = readJson(path + '.qa.json');
    assert(qa.cropdetect_rectangles.length === qa.sampled_frames.length &&
      qa.cropdetect_rectangles.every(rect => rect === '1080:1920:0:0'), 'Proof has sampled dark borders');
    results.push({name, path, bytes: statSync(path).size, sha256: qa.sha256, render_seconds: qa.render_seconds,
      total_seconds: qa.total_seconds, frames: qa.streams[0].nb_frames});
  }
  const comparison = await compare(sharp, options.ffmpeg, results.map(result => result.path));
  assert(sha256(timeline) === sourceHash, 'Historical timeline changed during proof');
  const evidence = {review: 'pending', audio: 'silent', historical_timeline_sha256: sourceHash,
    historical_images: images.map(({id, sha256}) => ({id, sha256})), contacts, comparison,
    preparation_seconds: preparation, total_seconds: (performance.now() - started) / 1000, results};
  writeFileSync(join(output, 'comparison.json'), JSON.stringify(evidence, null, 2), {flag: 'wx'});
  console.log(JSON.stringify(evidence));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv.slice(2));
}
