import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { test } from 'node:test';
import { synthesizeVoice } from '../localization/retro-audio.mjs';
import { cues, validateCues } from '../localization/retro-score.mjs';
import { digest, localVoice, verifyVoice } from '../localization/retro-voice.mjs';

const ffmpeg = process.env.VIDEO_CRAFT_AUDIO_FFMPEG;
const cli = 'Production/localization/retro-audio.mjs';
const cache = 'tools/audio-batch-005';

function invoke(...args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 120000 });
}

test('Foley rejects duplicate IDs, traversal and invalid frame bounds', () => {
  validateCues(cues);
  for (const updates of [{ asset: '../voice.wav' }, { onset_frame: -1 },
    { peak_frame: 300 }, { duration_frames: 500 }, { action: '' }])
    assert.throws(() => validateCues([{ ...cues[0], ...updates }]), /Invalid Foley cue/);
  assert.throws(() => validateCues([cues[0], cues[0]]), /Invalid Foley cue/);
});

test('voice manifests require license, pinned adjacent files and language', () => {
  const directory = join(cache, 'test-' + randomUUID());
  mkdirSync(directory, { recursive: true });
  try {
    const model = Buffer.from('test');
    const config = Buffer.from('{"language":{"code":"en_US"}}');
    const spec = { model: 'test.onnx', config: 'test.onnx.json', model_sha256: digest(model),
      config_sha256: digest(config), source: 'https://example.test', license: 'fixture' };
    writeFileSync(join(directory, spec.model), model);
    writeFileSync(join(directory, spec.config), config);
    verifyVoice('en-US', directory, spec);
    assert.throws(() => verifyVoice('es-419', directory, spec), /provenance/);
    assert.throws(() => verifyVoice('en-US', directory, { ...spec, license: '' }), /provenance/);
    assert.throws(() => verifyVoice('pt-BR', directory, spec), /locale mismatch/);
    assert.throws(() => verifyVoice('en-US', directory, { ...spec, model_sha256: '0'.repeat(64) }), /integrity/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

function power(buffer, from, to) {
  let sum = 0;
  for (let i = from * 48000; i < to * 48000; i++) sum += buffer.readInt16LE(44 + 4 * i) ** 2;
  return sum;
}

test('build verifies real audio, archived voices, ducking and integrity', { skip: !ffmpeg }, () => {
  const name = 'test-' + randomUUID();
  const root = join(cache, name);
  const clip = join(cache, name + '.wav');
  try {
    for (const locale of ['en-US', 'pt-BR']) assert.ok(localVoice(locale).license);
    const result = invoke('build', name, ffmpeg);
    assert.equal(result.status, 0, result.stderr);
    const manifest = JSON.parse(result.stdout);
    const read = file => readFileSync(join(root, file));
    for (const locale of ['en-US', 'pt-BR']) {
      const mix = manifest.assets[`demo-mix-${locale}.wav`];
      assert.equal(mix.seconds, 10);
      assert.ok(Math.abs(mix.lufs + 16) <= 1 && mix.dbtp <= -1);
      const dry = read('swing.wav');
      const ducked = read(`music-${locale}-ducked.wav`);
      assert.ok(power(ducked, 1, 4) < power(dry, 1, 4) * .85);
      assert.ok(Math.abs(power(ducked, 7, 9) / power(dry, 7, 9) - 1) < .04);
    }
    const voice = synthesizeVoice({
      synthesize({ text, locale, output }) {
        assert.equal(locale, 'pt-BR');
        assert.match(text, /atenção/);
        copyFileSync(join(root, 'voice-pt-BR-archive.wav'), output);
        return { provider: 'test-archive' };
      },
    }, 'pt-BR', clip, ffmpeg);
    assert.equal(voice.metrics.seconds, 10);
    assert.equal(voice.provenance.provider, 'test-archive');
    assert.equal(invoke('build', name, ffmpeg).status, 1);
    assert.equal(invoke('build', '../escape', ffmpeg).status, 1);
    assert.equal(invoke('verify', name, ffmpeg).status, 0);
    const cuePath = join(root, 'cues.json');
    const timeline = JSON.parse(read('cues.json'));
    timeline.cues[0].peak_frame += 1;
    writeFileSync(cuePath, JSON.stringify(timeline));
    assert.match(invoke('verify', name, ffmpeg).stderr, /Changed demo asset/);
  } finally {
    if (existsSync(root)) rmSync(root, { recursive: true, force: true });
    rmSync(clip, { force: true });
  }
});
