import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const script = 'Production/localization/pilot-004.mjs';
const cache = 'tools/audio-batch-004';

test('real FFmpeg build, deterministic handoff and rejection of unsafe or altered packages',
  { skip: !ffmpeg && 'Set VIDEO_CRAFT_AUDIO_FFMPEG to the installed binary' }, () => {
    const invoke = (mode, path) => spawnSync(process.execPath, [script, mode, path, ffmpeg],
      { encoding: 'utf8', timeout: 30000, windowsHide: true });
    const passes = result => assert.equal(result.status, 0, result.stderr);
    const fails = (result, message) => {
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, message);
    };
    const id = randomUUID();
    const a = join(cache, `qa-${id}-a`);
    const b = join(cache, `qa-${id}-b`);
    passes(invoke('build', a));
    passes(invoke('build', b));
    passes(invoke('verify', a));
    assert.deepEqual(readFileSync(join(a, 'handoff.json')), readFileSync(join(b, 'handoff.json')));
    const manifest = JSON.parse(readFileSync(join(b, 'manifest.json')));
    assert.deepEqual(Object.keys(manifest.locales).sort(), ['en-US', 'pt-BR']);
    for (const locale of ['pt-BR', 'en-US']) assert.equal(manifest.locales[locale].status, 'pending');
    assert.equal(manifest.independent_qa, 'pending');
    fails(invoke('build', a), /EEXIST/);
    fails(invoke('build', join(cache, '..', 'outside-pilot-004')), /direct child/);
    const cue = join(a, 'cue.json');
    const original = readFileSync(cue, 'utf8');
    writeFileSync(cue, original.replace('"peak_frame": 23', '"peak_frame": 24'));
    fails(invoke('verify', a), /asset hash mismatch/);
    writeFileSync(cue, original);
    passes(invoke('verify', a));
  });
