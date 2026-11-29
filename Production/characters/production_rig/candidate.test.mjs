import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { verify } from './candidate.mjs';

const source = process.env.VC_ART_007_SOURCE;
const ffmpeg = process.env.VC_ART_007_FFMPEG;
const candidate = process.env.VC_ART_007_CANDIDATE ??
  fileURLToPath(new URL('../../../tools/rig-batch-007/narrator-candidate/', import.meta.url));
const manifest = JSON.parse(readFileSync(join(candidate, 'manifest.json'), 'utf8'));

test('verifies the published local PNGs and the static composition', () => {
  verify(candidate, manifest, source, ffmpeg);
});

test('rejects altered assets using their recorded SHA-256', () => {
  const directory = mkdtempSync(join(tmpdir(), 'video-craft-art-007-'));
  try {
    cpSync(join(candidate, 'sprites'), join(directory, 'sprites'), { recursive: true });
    appendFileSync(join(directory, manifest.layers[0].path), 'altered');
    assert.throws(() => verify(directory, manifest, source, ffmpeg), /Manifest differs/);
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test('rejects invalid pivots, dimensions, relative paths and review claims', () => {
  for (const change of [
    data => { data.layers[0].anchor = [-1, 10]; },
    data => { data.layers[0].width++; },
    data => { data.layers[0].path = '../head.png'; },
    data => { data.expressions.blink.eyes = 'missing'; },
    data => { data.review = 'approved'; },
  ]) {
    const data = structuredClone(manifest);
    change(data);
    assert.throws(() => verify(candidate, data, source, ffmpeg), /Manifest differs/);
  }
});
