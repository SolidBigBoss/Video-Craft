// Providers implement synthesize({ text, locale, output }) and return provenance.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const locales = { 'en-US': 'en_US', 'pt-BR': 'pt_BR' };
const root = fileURLToPath(new URL('../../tools/', import.meta.url));
const registry = {
  'pt-BR': { ...json('./example-voices.json')['pt-BR'], directory: 'audio-batch-002' },
  'en-US': { ...json('./pilot-004-male-voices.json').norman,
    directory: 'audio-batch-004/male-voices/norman' },
};

export function digest(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function run(executable, args, input) {
  const result = spawnSync(executable, args, { input, timeout: 120000,
    maxBuffer: 16 * 1024 * 1024, windowsHide: true,
    env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' } });
  if (result.status !== 0) {
    const message = result.stderr?.toString().includes('No Python at')
      ? ' (Python base referenced by the virtual environment is unavailable)' : '';
    throw new Error(`Local tool failed: ${result.error?.code ?? result.status}${message}`);
  }
  return result;
}

export function verifyVoice(locale, directory, spec) {
  if (!Object.hasOwn(locales, locale) || !spec.license?.trim()
      || !spec.source?.startsWith('https://') || spec.config !== spec.model + '.json'
      || !/^[\w-]+\.onnx$/.test(spec.model)) throw new Error('Invalid voice provenance');
  const model = resolve(directory, spec.model);
  const config = resolve(directory, spec.config);
  if (realpathSync(model) !== model || realpathSync(config) !== config
      || digest(readFileSync(model)) !== spec.model_sha256
      || digest(readFileSync(config)) !== spec.config_sha256)
    throw new Error('Voice model/config integrity mismatch');
  if (JSON.parse(readFileSync(config, 'utf8')).language?.code !== locales[locale])
    throw new Error('Voice config locale mismatch');
  return { model, config, model_sha256: spec.model_sha256, config_sha256: spec.config_sha256,
    source: spec.source, license: spec.license, ...(spec.credit ? { credit: spec.credit } : {}) };
}

export function localVoice(locale, candidate) {
  if (!Object.hasOwn(registry, locale)) throw new Error('Inactive voice locale');
  if (locale === 'en-US' && candidate === 'john') {
    return verifyVoice(locale, join(root, 'audio-batch-004/male-voices/john'),
      json('./pilot-004-male-voices.json').john);
  }
  if (candidate !== undefined && candidate !== (locale === 'en-US' ? 'norman' : 'faber'))
    throw new Error('Invalid local voice candidate');
  const spec = registry[locale];
  return verifyVoice(locale, join(root, spec.directory), spec);
}

export function piperProvider(executable, { candidate, lengthScale = 1.06 } = {}) {
  return {
    synthesize({ locale, text, output }) {
      const { model, config, ...provenance } = localVoice(locale, candidate);
      const prosody = { length_scale: lengthScale, noise_scale: .32, noise_w_scale: .25, sentence_silence: .15 };
      run(executable, ['--model', model, '--config', config, '--output-file', output,
        ...Object.entries(prosody).flatMap(([key, value]) => ['--' + key.replaceAll('_', '-'), String(value)]),
        '--volume', '0.7'], Buffer.from(text + '\n', 'utf8'));
      return { provider: 'piper', ...provenance, prosody };
    },
  };
}
