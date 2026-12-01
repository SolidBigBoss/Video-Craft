import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const { VC_ART_014_ROOT, VC_ART_014_FFMPEG } = process.env;
const script = fileURLToPath(new URL('./build.mjs', import.meta.url));
const snapshot = new URL('./history-candidate/', import.meta.url);
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const verify = root => {
  const result = spawnSync(process.execPath, [script, 'verify', root, VC_ART_014_FFMPEG],
    { encoding: 'utf8', windowsHide: true });
  assert.ifError(result.error);
  return result;
};

test('verifies the actual art, including the unchanged 013 bytes and the versioned handoff', {
  skip: !VC_ART_014_ROOT || !VC_ART_014_FFMPEG,
}, () => {
  const result = verify(VC_ART_014_ROOT);
  assert.equal(result.status, 0, result.stderr);
  const metadata = JSON.parse(result.stdout);
  assert.deepEqual([metadata.assets, metadata.preserved_files], [19, 32]);
  for (const name of ['manifest.json', 'scene-concepts.json']) {
    assert.deepEqual(json(join(VC_ART_014_ROOT, name)), json(new URL(name, snapshot)));
  }
});

test('rejects changed bytes, forged records and traversal against a disposable copy', {
  skip: !VC_ART_014_ROOT || !VC_ART_014_FFMPEG,
}, () => {
  const work = mkdtempSync(join(resolve('tools/outputs'), 'art-014-test-'));
  try {
    const root = join(work, 'candidate');
    cpSync(VC_ART_014_ROOT, root, { recursive: true });
    const file = join(root, 'manifest.json');
    const manifest = json(file);
    for (const mutate of [
      asset => { asset.png.sha256 = '0'.repeat(64); },
      asset => { asset.png.path = '../outside.png'; },
    ]) {
      const altered = structuredClone(manifest);
      mutate(altered.assets.at(-1));
      writeFileSync(file, JSON.stringify(altered));
      const result = verify(root);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Manifest records/);
    }
    writeFileSync(file, JSON.stringify(manifest));
    writeFileSync(join(root, manifest.assets[0].svg.path), '<svg/>');
    const result = verify(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /preserved bytes/);
  } finally {
    rmSync(work, { recursive: true });
  }
});
