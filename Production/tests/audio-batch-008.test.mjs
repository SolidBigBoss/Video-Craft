import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { mouthCues, verify } from '../localization/audio-batch-008.mjs';

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const root = fileURLToPath(new URL('../../tools/audio-batch-008/limited-demo', import.meta.url));
const frameSamples = 1600;
const json = path => JSON.parse(readFileSync(path, 'utf8'));

test('RMS holds suppress spikes, use hysteresis and respect speech window edges', () => {
  const track = new Float64Array(480000);
  const fill = (start, end, amplitude) => track.fill(amplitude, start * frameSamples, end * frameSamples);
  assert.deepEqual(mouthCues(track), [{ frame: 0, id: 'closed' }]);
  fill(71, 75, 1);
  fill(79, 81, 1);
  fill(116, 120, .50);
  fill(120, 124, .40);
  fill(124, 128, .20);
  fill(146, 151, 1);
  assert.deepEqual(mouthCues(track), [
    { frame: 0, id: 'closed' }, { frame: 116, id: 'open' },
    { frame: 124, id: 'small-open' }, { frame: 128, id: 'closed' },
    { frame: 146, id: 'open' }, { frame: 150, id: 'closed' },
  ]);
});

test('real candidate preserves takes byte for byte and places pose, mouth and Foley cues', { skip: !ffmpeg }, () => {
  const manifest = verify(root, ffmpeg);
  assert.deepEqual(Object.keys(manifest.locales).sort(), ['en-US', 'pt-BR']);
  assert.deepEqual(json(join(root, manifest.timeline.path)), {
    fps: 30, frames: 300,
    poses: [{ frame: 0, id: 'P01' }, { frame: 60, id: 'P02' },
      { frame: 120, id: 'P03' }, { frame: 225, id: 'P06' }],
    speech: { start_frame: 75, end_frame_exclusive: 150 },
    events: [{ id: 'gesture', frame: 60 }, { id: 'explain', frame: 120 }, { id: 'surprise', frame: 225 }],
  });
  for (const [locale, refs] of Object.entries(manifest.locales)) {
    const take = manifest.narration[locale];
    const original = readFileSync(new URL(`../../tools/audio-batch-006/demo-voice-review/${take.file}`, import.meta.url));
    const voice = readFileSync(join(root, `voice-${locale}.wav`));
    const start = 44 + take.take_start_sample * 4;
    const end = 44 + take.take_end_sample_exclusive * 4;
    assert.equal(take.take_start_sample, 120000);
    assert(take.take_end_sample_exclusive <= 240000);
    assert.deepEqual(voice.subarray(start, end), original.subarray(44));
    assert(voice.subarray(44, start).every(byte => byte === 0));
    assert(voice.subarray(end).every(byte => byte === 0));
    const { cues } = json(join(root, refs.mouth.path));
    assert.deepEqual(cues[0], { frame: 0, id: 'closed' });
    assert.equal(cues.at(-1).id, 'closed');
    assert.equal(cues.some(cue => cue.frame === 120), false);
    for (let i = 1; i < cues.length; i++) {
      assert(cues[i].frame - cues[i - 1].frame >= 3);
      assert(cues[i].frame >= 75 && cues[i].frame <= 150);
      assert(['closed', 'small-open', 'open'].includes(cues[i].id));
    }
  }
  const sfx = readFileSync(join(root, 'sfx.wav'));
  for (const at of [60, 120, 225]) {
    const start = 44 + at * frameSamples * 4;
    assert(sfx.subarray(start - frameSamples * 4, start).every(byte => byte === 0));
    assert(sfx.subarray(start, start + frameSamples * 4).some(byte => byte !== 0));
  }
});

test('verifier rejects corrupt PCM, modified cues and path traversal in the manifest', { skip: !ffmpeg }, t => {
  const copy = mkdtempSync(join(realpathSync(tmpdir()), 'video-craft-008-'));
  t.after(() => {
    for (const file of readdirSync(copy)) unlinkSync(join(copy, file));
    rmdirSync(copy);
  });
  cpSync(root, copy, { recursive: true });
  const voice = join(copy, 'voice-en-US.wav');
  const original = readFileSync(voice);
  const changed = Buffer.from(original);
  changed[44] = 1;
  writeFileSync(voice, changed);
  assert.throws(() => verify(copy, ffmpeg), /PCM mismatch/);
  writeFileSync(voice, original);
  const cuePath = join(copy, 'mouth-en-US.json');
  const cueBytes = readFileSync(cuePath);
  const mouth = JSON.parse(cueBytes);
  mouth.cues[1].id = 'round-o';
  writeFileSync(cuePath, JSON.stringify(mouth));
  assert.throws(() => verify(copy, ffmpeg), /Changed JSON/);
  writeFileSync(cuePath, cueBytes);
  const manifestPath = join(copy, 'manifest.json');
  const manifest = json(manifestPath);
  manifest.locales['en-US'].mix.path = '../outside.wav';
  writeFileSync(manifestPath, JSON.stringify(manifest));
  assert.throws(() => verify(copy, ffmpeg), /Manifest mismatch/);
});
