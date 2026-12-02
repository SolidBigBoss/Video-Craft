import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../scene-timeline.mjs';

export function prepareLighthouse(root) {
  mkdirSync(root);
  const assets = join(root, 'assets');
  mkdirSync(assets);
  const path = 'lighthouse-editorial.json';
  const timeline = join(root, path);
  copyFileSync(new URL(path, import.meta.url), timeline);
  copyFileSync(new URL('assets/signal.png', import.meta.url), join(assets, 'signal.png'));
  writeFileSync(join(assets, 'caption.txt'), 'The lighthouse flashes — café.\n', {flag: 'wx'});

  const samples = 4000;
  const sampleRate = 8000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index++) {
    wav.writeInt16LE(index % 40 < 20 ? 512 : -512, 44 + index * 2);
  }
  writeFileSync(join(assets, 'tone.wav'), wav, {flag: 'wx'});

  const document = readJson(timeline);
  const config = {
    schemaVersion: 1, project: document.project, episode: document.episode, episodeVersion: document.version,
    variants: [{locale: document.locale, source: 'editorial', renderer: 'static',
      inputs: {timeline: {path, sha256: sha256(timeline)}}}],
  };
  writeFileSync(join(root, 'project.json'), JSON.stringify(config, null, 2) + '\n', {flag: 'wx'});
  return config;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert(process.argv.length === 3, 'Usage: lighthouse-fixture.mjs NEW_INPUT_ROOT');
  prepareLighthouse(process.argv[2]);
}
