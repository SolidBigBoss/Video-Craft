import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const idPattern = /^[a-z][a-z0-9-]{0,63}$/;
const stemPattern = /^[a-z][a-z0-9-]{0,63}\.wav$/;
const frameName = frame => String(frame).padStart(4, '0') + '.png';

export async function prepareKeyframeEditorial(source, output, plan) {
  const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'));
  const { fps, duration, frameSize, files } = manifest;
  const [width, height] = frameSize;
  const frames = fps * duration;
  assert.ok(Number.isSafeInteger(fps) && fps > 0 && 48000 % fps === 0);
  assert.ok(Number.isSafeInteger(frames) && frames > 0);
  assert.ok([width, height].every(value => Number.isSafeInteger(value) && value > 0));
  for (const id of [plan.project, plan.episode, plan.style]) assert.match(id, idPattern);
  assert.equal(plan.breakpoints[0], 0);
  for (const [index, frame] of plan.breakpoints.entries()) {
    assert.ok(Number.isSafeInteger(frame) && frame < frames && (index === 0 || frame > plan.breakpoints[index - 1]), 'Invalid keyframe grid');
  }
  const stems = [plan.timing, ...plan.stems];
  assert.equal(new Set(stems).size, stems.length, 'Duplicate stems');
  for (const name of stems) assert.match(name, stemPattern);

  const assets = [];
  const camera = { position: { x: 0, y: 0 }, zoom: 1 };
  const prepared = new Map();
  function asset(id, type, name, bytes) {
    const path = 'assets/' + name;
    prepared.set(path, bytes);
    assets.push({ id, type, format: type === 'image' ? 'png' : 'wav', path,
      origin: 'Video Craft, prova local', license: 'LicenseRef-Video-Craft-Internal', sha256: hash(bytes) });
  }
  const shots = [];
  for (const [index, frame] of plan.breakpoints.entries()) {
    const id = 'frame-' + frame;
    const name = frameName(frame);
    const bytes = await readFile(join(source, 'frames', name));
    assert.ok(bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
      bytes.readUInt32BE(16) === width && bytes.readUInt32BE(20) === height, 'Invalid PNG frame: ' + name);
    asset(id, 'image', name, bytes);
    shots.push({ id: 'shot-' + frame, end_sample: (plan.breakpoints[index + 1] ?? frames) * (48000 / fps),
      camera, actions: [], layers: [{ id: 'layer-' + frame, asset: id, z: 0,
        position: { x: 0, y: 0 }, size: { width, height }, anchor: { x: 0, y: 0 },
        scale: 1, rotation: 0, opacity: 1 }] });
  }
  for (const name of stems) {
    const bytes = await readFile(join(source, name));
    assert.equal(hash(bytes), files[name], 'Stem hash: ' + name);
    asset(name.slice(0, -4), 'audio', name, bytes);
  }
  const document = {
    schema_version: 'editorial-1', project: plan.project, episode: plan.episode, version: plan.version,
    status: 'draft', dimensions: { width, height }, fps: { numerator: fps, denominator: 1 }, locale: plan.locale,
    style_profile: { id: plan.style, version: '1.0.0' },
    engine_profile: { id: 'static-composition', version: '1.0.0' },
    requires: [], timing_audio: plan.timing.slice(0, -4), placeholder_assets: [], assets, actions: [],
    audio: plan.stems.map(name => ({ asset: name.slice(0, -4), interval: { start: 0, end: frames }, source_start: 0, gain: 1 })),
    scenes: [{ id: 'proof', shots }], captions: [],
  };
  const timeline = JSON.stringify(document, null, 2) + '\n';
  const config = { schemaVersion: 1, project: document.project, episode: document.episode, episodeVersion: document.version,
    variants: [{ locale: document.locale, source: 'editorial', renderer: 'static',
      inputs: { timeline: { path: 'editorial.json', sha256: hash(timeline) } } }] };
  await mkdir(output);
  await mkdir(join(output, 'assets'));
  for (const [path, bytes] of prepared) await writeFile(join(output, path), bytes);
  await writeFile(join(output, 'editorial.json'), timeline);
  await writeFile(join(output, 'project.json'), JSON.stringify(config, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.argv.length, 5, 'Usage: keyframe-editorial.mjs SOURCE PLAN.json NEW_INPUT_ROOT');
  const [, , source, plan, output] = process.argv;
  await prepareKeyframeEditorial(source, output, JSON.parse(await readFile(plan, 'utf8')));
}
