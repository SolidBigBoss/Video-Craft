import assert from 'node:assert/strict';
import { unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { atomicCandidate, json, outputRoot, pcmEnvelope } from './audio-batch-012.mjs';
import { ff, safeRead } from './retro-audio.mjs';
import { digest, localVoice, run } from './retro-voice.mjs';

export const scripts = {
  'pt-BR': {
    voice: 'faber',
    text: 'Em mil novecentos e trinta e dois, agricultores do oeste da Austrália viram emus aparecer nas plantações de trigo.',
  },
  'en-US': {
    voice: 'john',
    text: 'In nineteen thirty-two, farmers in Western Australia faced an unusual problem in their wheat fields: emus had moved in.',
  },
};
const historicalSource = 'https://openresearch-repository.anu.edu.au/bitstreams/c76f8ca1-5e83-4be7-981a-c7e9e2689bd0/download';

export function narrationTiming(audio) {
  const { timebase, first, end } = pcmEnvelope(audio);
  const { sampleRate, durationSamples } = timebase;
  assert.equal(sampleRate, 48000);
  assert(durationSamples >= 6 * sampleRate && durationSamples <= 10 * sampleRate,
    'Narration falls outside 6–10 seconds at native pace');
  return { sample_rate: sampleRate, samples: durationSamples, seconds: durationSamples / sampleRate,
    take_interval: [0, durationSamples], nonzero_interval: [first, end] };
}

function main() {
  const [mode, piper, ffmpeg, ...extra] = process.argv.slice(2);
  assert((mode === 'check' && !piper) || (mode === 'build' && piper && ffmpeg && !extra.length),
    'Usage: audio-batch-012-narration.mjs check | build PIPER FFMPEG');
  const inputs = Object.entries(scripts).map(([locale, script]) =>
    ({ locale, ...script, ...localVoice(locale, script.voice) }));
  if (mode === 'check') {
    console.log(JSON.stringify(inputs.map(({ model, config, ...input }) => input), null, 2));
    return;
  }
  const executable = resolve(piper);
  const resampler = resolve(ffmpeg);
  run(executable, ['--help']);
  const output = join(outputRoot, 'audio-batch-012-narration');
  atomicCandidate(output, staging => {
    const locales = {};
    for (const { locale, text, model, config, ...provenance } of inputs) {
      const name = 'voice-' + locale + '.wav';
      const raw = join(staging, locale + '.native.wav');
      const path = join(staging, name);
      run(executable, ['--model', model, '--config', config, '--output-file', raw, '--length-scale', '1.0'],
        Buffer.from(text + '\n'));
      ff(resampler, '-n', '-i', raw, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', path);
      const rawSha256 = digest(safeRead(raw));
      const audio = safeRead(path);
      const timing = narrationTiming(audio);
      unlinkSync(raw);
      locales[locale] = { text, ...provenance, length_scale: 1, native_wav_sha256: rawSha256,
        wav: { path: name, sha256: digest(audio) }, ...timing };
    }
    writeFileSync(join(staging, 'manifest.json'), json({
      schema_version: 1, status: 'candidate', review: 'pending', historical_source: historicalSource,
      engine: 'Piper', interval_end: 'exclusive', locales,
    }), { flag: 'wx' });
  });
  console.log(output);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
