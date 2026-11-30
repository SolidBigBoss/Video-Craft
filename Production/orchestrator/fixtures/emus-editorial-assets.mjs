import {copyFileSync, mkdirSync, writeFileSync, constants} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export function prepareEmusAssets(root) {
  const assets = join(root, 'assets');
  mkdirSync(assets, {recursive: true});
  for (const name of ['paper', 'ink', 'signal']) {
    const source = new URL('../../contracts/fixtures/benchmark/assets/' + name + '.png', import.meta.url);
    copyFileSync(source, join(assets, name + '.png'), constants.COPYFILE_EXCL);
  }
  writeFileSync(join(assets, 'wheatbelt.txt'),
    'Em 1932, emus danificavam plantações de trigo na Austrália Ocidental.\n', {flag: 'wx'});
  const samples = 56000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  writeFileSync(join(assets, 'timing-placeholder.wav'), wav, {flag: 'wx'});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.length !== 3) throw new Error('Usage: emus-editorial-assets.mjs NEW_FIXTURE_ROOT');
  mkdirSync(process.argv[2]);
  prepareEmusAssets(process.argv[2]);
}
