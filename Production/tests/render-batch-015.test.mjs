import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';

const cli = fileURLToPath(new URL('../engines/adapters/render-batch-015.mjs', import.meta.url));

test('missing backend handoffs are reported by locale without touching the destination', () => {
  const root = mkdtempSync(join(tmpdir(), 'render-015-'));
  try {
    const destination = join(root, 'output');
    const result = spawnSync(process.execPath, [cli, 'episode', 'ffmpeg', 'ffprobe', 'font.ttf',
      join(root, 'backend'), destination, join(root, 'absent-voice-manifest.json')], {encoding: 'utf8'});
    assert.ifError(result.error);
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /Missing backend timeline: .*pt-BR[/\\]timeline\.json/u);
    assert.match(result.stderr, /Missing backend timeline: .*en-US[/\\]timeline\.json/u);
    assert.equal(existsSync(destination), false);
  } finally {
    rmdirSync(root);
  }
});
