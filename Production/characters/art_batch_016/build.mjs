import assert from 'node:assert/strict';
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { beginPackage } from '../art_batch_010/build.mjs';
import { loadAssets } from '../art_batch_015/build.mjs';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { viewport, plate, safe, factors, pan, cameraCases, shots } from './scenes.mjs';

const groups = Object.keys(factors);
const transparent = '#00000000';
const empty = (sharp, { width, height }, background = transparent) =>
  sharp({ create: { width, height, channels: 4, background } });
const overlay = (input, left = 0, top = 0) => ({ input, left, top });
const svg = (width, height, body) => Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' + body + '</svg>');
const rect = ([x, y, right, bottom], attrs) =>
  '<rect x="' + x + '" y="' + y + '" width="' + (right - x) + '" height="' + (bottom - y) + '" ' + attrs + '/>';

export function cropFor(camera, group) {
  const { width, height } = viewport;
  assert.ok(Object.hasOwn(factors, group) && Number.isFinite(camera.zoom) &&
    camera.zoom >= 1 && camera.zoom <= 1.08 && Math.abs(camera.x) <= pan[0] &&
    Math.abs(camera.y) <= pan[1], 'Camera outside supported envelope');
  const w = Math.round(plate.width * camera.zoom);
  const h = Math.round(plate.height * camera.zoom);
  const left = Math.round((w - width) / 2 + camera.x * factors[group]);
  const top = Math.round((h - height) / 2 + camera.y * factors[group]);
  assert.ok(left >= 0 && top >= 0 && left + width <= w && top + height <= h);
  return { resized: [w, h], crop: { left, top, width, height } };
}

export function project([x, y], transform) {
  return [x * transform.resized[0] / plate.width - transform.crop.left,
    y * transform.resized[1] / plate.height - transform.crop.top];
}

function boxFor(asset, [id, x, y, scaleOrWidth, explicitHeight]) {
  const width = explicitHeight ? scaleOrWidth : Math.round(asset.png.width * scaleOrWidth);
  const height = explicitHeight ?? Math.round(asset.png.height * scaleOrWidth);
  const scale = [width / asset.png.width, height / asset.png.height];
  const left = Math.round(x + plate.offset[0] - asset.anchor[0] * scale[0]);
  const top = Math.round(y + plate.offset[1] - asset.anchor[1] * scale[1]);
  return { id, source_anchor: asset.anchor, source_sha256: asset.png.sha256, scale,
    box: { left, top, width, height }, anchor: [left + asset.anchor[0] * scale[0], top + asset.anchor[1] * scale[1]] };
}

async function place(sharp, asset, layer) {
  const { left, top, width, height } = layer.box;
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  const crop = { left: x - left, top: y - top, width: Math.min(left + width, plate.width) - x,
    height: Math.min(top + height, plate.height) - y };
  const input = await sharp(asset.bytes).resize(width, height, { fit: 'fill' }).extract(crop).png().toBuffer();
  return overlay(input, x, y);
}

export async function renderFrame(sharp, plates, transforms) {
  const layers = await Promise.all(groups.map(async group => {
    const { resized, crop } = transforms[group];
    return overlay(await sharp(plates[group]).resize(...resized, { fit: 'fill' }).extract(crop).png().toBuffer());
  }));
  return empty(sharp, viewport).composite(layers).png().toBuffer();
}

function proofGuide(shot) {
  const bounds = rect(safe.action, 'fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="16 14"');
  const disclosure = shot.id === 'wheat-gap'
    ? rect(safe.disclosure, 'fill="#241a14" fill-opacity=".86" rx="14"') +
      '<text x="135" y="241" font-size="40">Reconstituição ilustrada</text>' : '';
  return svg(viewport.width, viewport.height, '<g fill="#fff8e9" font-family="Arial">' + bounds + disclosure +
    rect(safe.caption, 'fill="#201b16" fill-opacity=".94" rx="18"') +
    shot.caption.map((line, index) => '<text x="502" y="' + (1540 + index * 68) +
      '" text-anchor="middle" font-size="54" font-weight="bold">' + line + '</text>').join('') + '</g>');
}

async function buildShot(sharp, shot, assets, sourceConcept, write) {
  const plates = {};
  const planes = {};
  for (const group of groups) {
    const layers = shot[group].map(spec => boxFor(assets.get(spec[0]), spec));
    const parts = await Promise.all(layers.map(layer => place(sharp, assets.get(layer.id), layer)));
    if (group === 'middle') {
      for (const { layer, source } of [...shot.contacts].reverse()) {
        const { box, scale } = layers[layer];
        const x = box.left + source[0] * scale[0];
        const y = box.top + source[1] * scale[1];
        const shadow = svg(plate.width, plate.height, '<ellipse cx="' + x + '" cy="' + (y + 5) +
          '" rx="' + (65 * scale[0]) + '" ry="' + (12 * scale[1]) + '" fill="#5b4835" fill-opacity=".24"/>');
        parts.splice(layer, 0, overlay(shadow));
      }
    }
    plates[group] = await empty(sharp, plate).composite(parts).png().toBuffer();
    planes[group] = { ...write(shot.id + '-' + group + '.png', plates[group]),
      pan_factor: factors[group], layers };
  }
  const { channels } = await sharp(plates.background).stats();
  assert.equal(channels[3].min, 255, 'Background must cover all overscan');
  const contacts = shot.contacts.map(({ layer, source }) => {
    const item = planes.middle.layers[layer];
    return { layer, asset: item.id, source, plate: [
      item.box.left + source[0] * item.scale[0], item.box.top + source[1] * item.scale[1]],
      support: 'middle', motion: 'locked' };
  });
  const frames = [];
  const previews = [];
  for (const camera of cameraCases) {
    const transforms = Object.fromEntries(groups.map(group => [group, cropFor(camera, group)]));
    const clean = await renderFrame(sharp, plates, transforms);
    const mobile = await sharp(await sharp(clean).composite([overlay(proofGuide(shot))]).png().toBuffer())
      .resize(360, 640).png().toBuffer();
    frames.push({ camera, transforms, contacts: contacts.map(contact => project(contact.plate, transforms.middle)),
      clean: write(shot.id + '-' + camera.id + '.png', clean),
      mobile: write(shot.id + '-' + camera.id + '-360.png', mobile) });
    previews.push(mobile);
  }
  return { scene: { id: shot.id, master_frames: shot.masterFrames, concept_015: sourceConcept.id,
    focal_015: sourceConcept.focal, edit: shot.edit, cue: shot.cue, planes, contacts, frames }, previews };
}

async function sheet(sharp, cells, columns, panelWidth, panelHeight) {
  const gap = 12;
  const rowHeight = panelHeight + 40;
  const size = { width: columns * (panelWidth + gap) + gap, height: Math.ceil(cells.length / columns) * rowHeight + gap };
  const overlays = [];
  const labels = [];
  for (const [index, { input, label }] of cells.entries()) {
    const left = gap + index % columns * (panelWidth + gap);
    const top = gap + Math.floor(index / columns) * rowHeight;
    overlays.push(overlay(await sharp(input).resize(panelWidth, panelHeight).png().toBuffer(), left, top));
    labels.push('<text x="' + left + '" y="' + (top + panelHeight + 24) + '">' + label + '</text>');
  }
  return empty(sharp, size, '#28241d').composite([...overlays, overlay(svg(size.width, size.height,
    '<g fill="#fff4db" font-family="Arial" font-size="17">' + labels.join('') + '</g>'))]).png().toBuffer();
}

async function build(output, assetRoot, conceptRoot, masterRoot, sharpModule) {
  const sharp = createRequire(import.meta.url)(resolve(sharpModule));
  const assets = await loadAssets(sharp, realpathSync(assetRoot));
  const conceptBytes = readFileSync(containedFile(realpathSync(conceptRoot), 'concept-manifest.json'));
  assert.equal(hash(conceptBytes), '30d67ee537bf64167029a0f0ff9c3708b356a6371368f79be033a789c80f9504');
  const concepts = JSON.parse(conceptBytes).shots;
  const masters = {
    'pt-BR': '1476250f599ab4bd82229a2a1b0e77c1aba4e7014f12832fa96ee9f644596282',
    'en-US': '5c6579640744d3540c2f6dd7a85fd7d82c132f6075f831dead840d745a77b88e',
  };
  for (const [locale, masterHash] of Object.entries(masters)) {
    const path = relative => containedFile(realpathSync(masterRoot), relative);
    assert.equal(hash(readFileSync(path('episode-' + locale + '.mp4'))), masterHash);
    const timeline = JSON.parse(readFileSync(path('handoff-snapshot/' + locale + '/timeline.json')));
    const sourceShots = timeline.scenes.flatMap(scene => scene.shots);
    for (const shot of shots) {
      const { start, end } = sourceShots.find(source => source.id === shot.id).interval;
      assert.deepEqual([start, end], shot.masterFrames[locale], shot.id);
    }
  }
  const target = resolve(output);
  const root = beginPackage(target);
  const write = (path, bytes) => {
    writeFileSync(join(root, path), bytes, { flag: 'wx' });
    return { path, sha256: hash(bytes) };
  };
  const scenes = [];
  const neutral = [];
  const extremes = [];
  const layers = [];
  for (const shot of shots) {
    const { scene, previews } = await buildShot(sharp, shot, assets, concepts.find(c => c.id === shot.reference), write);
    scenes.push(scene);
    neutral.push({ input: previews[0], label: shot.label });
    for (const [index, camera] of cameraCases.entries()) {
      extremes.push({ input: previews[index], label: camera.id });
    }
    for (const group of groups) {
      layers.push({ input: join(root, scene.planes[group].path), label: shot.label + ' · ' + group });
    }
  }
  const evidence = {
    concepts: write('scene-concepts.png', await sheet(sharp, neutral, 3, 360, 640)),
    extremes: write('camera-extremes.png', await sheet(sharp, extremes, 13, 180, 320)),
    separation: write('layer-separation.png', await sheet(sharp, layers, 3, 256, 448)),
  };
  const manifest = {
    schema_version: 1, batch: '016', status: 'technical-proof', human_review: 'pending',
    source: { art_014_sha256: hash(readFileSync(join(assetRoot, 'manifest.json'))), verified_assets: assets.size,
      concept_015_sha256: hash(conceptBytes), master_015_sha256: masters },
    viewport, plate, origin: 'top-left', units: 'px', z_order: groups,
    frame_interval: '[start, end), 30 fps',
    safe_areas_ltrb: safe,
    cue_format: 'Frames relative to shot start, inclusive endpoints. Values [zoom, panX, panY]. Apply smoothstep 3t²−2t³ to normalized time and hold endpoint values outside the interval.',
    camera: { overscan_ltrb: [100, 160, 100, 160], zoom: [1, 1.08], max_abs_pan: pan, pan_factors: factors, pivot: [540, 960],
      transform: 'Resize plate to round(plate size * zoom). Crop origin = round((resized size - viewport size)/2 + pan * plane factor). Positive pan samples right/down. Composite cropped plates back to front. Keep screen overlays outside camera transform.' },
    evidence, scenes,
  };
  write('layer-manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));
  renameSync(root, target);
  console.log(JSON.stringify({ scenes: scenes.length, camera_cases_per_scene: cameraCases.length, evidence }));
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const args = process.argv.slice(2);
  assert.equal(args.length, 5, 'Usage: node build.mjs OUTPUT ASSETS_014 CONCEPTS_015 RENDER_015 SHARP_MODULE');
  await build(...args);
}
