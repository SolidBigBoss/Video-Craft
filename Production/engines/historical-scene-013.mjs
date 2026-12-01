import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../contracts/scene-timeline.mjs';
import {prepareHistoricalScene} from './historical-scene-012.mjs';
import {containedFile} from './limited-animation/contract.mjs';

const edits = {
  'pt-BR': {
    cuts: [76800, 182400],
    phrases: [
      [0, 'Em mil novecentos e trinta e dois,'],
      [76800, 'agricultores do oeste da Austrália'],
      [163200, 'viram emus aparecer'],
      [225600, 'nas plantações de trigo.'],
    ],
  },
  'en-US': {
    cuts: [67200, 312000],
    phrases: [
      [0, 'In nineteen thirty-two,'],
      [67200, 'farmers in Western Australia'],
      [153600, 'faced an unusual problem'],
      [225600, 'in their wheat fields:'],
      [312000, 'emus had moved in.'],
    ],
  },
};

export function prepareHistoricalTake(artRoot, audioRoot, output, locale) {
  assert(Object.hasOwn(edits, locale), 'Unsupported take locale');
  const {cuts, phrases} = edits[locale];
  const manifest = containedFile(audioRoot, 'manifest.json');
  const take = readJson(manifest).locales?.[locale];
  assert(take?.sample_rate === 48000, 'Expected a 48 kHz take manifest');
  assert(phrases.map(([, label]) => label).join(' ') === take.text, 'Editorial text differs from take');
  const wavPath = containedFile(audioRoot, take.wav.path);
  assert(statSync(wavPath).size <= 3 * 1024 * 1024, 'Voice file exceeds size limit');
  const wav = readFileSync(wavPath);
  assert(createHash('sha256').update(wav).digest('hex') === take.wav.sha256, 'Voice SHA-256 mismatch');
  const input = resolve(output + '-take');
  const parent = dirname(input);
  assert(relative(parent, realpathSync(parent)) === '', 'Output parent redirects');
  mkdirSync(input);
  writeFileSync(join(input, 'voice.wav'), wav, {flag: 'wx'});
  const descriptor = join(input, 'take.json');
  writeFileSync(descriptor, JSON.stringify({
    edit: 'wheatbelt-013',
    locale, path: 'voice.wav', sha256: take.wav.sha256,
    origin: 'Piper / ' + take.voice + ' / ' + take.source,
    license: [take.license, take.credit].filter(Boolean).join(' '),
    cuts,
    captions: phrases.map(([start, label], index) => ({
      start, end: phrases[index + 1]?.[0] ?? take.samples, label,
    })),
    timing_evidence: {
      duration_samples: take.samples,
      source_manifest_sha256: sha256(manifest),
      cut_basis: 'editorial',
      caption_basis: 'estimated',
      method: 'Manual phrase windows estimated from transcript cadence; no playback or word alignment',
    },
  }, null, 2) + '\n', {flag: 'wx'});
  return prepareHistoricalScene(artRoot, output, descriptor);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [art, audio, output, locale] = process.argv.slice(2);
  assert(process.argv.length === 6, 'Usage: historical-scene-013.mjs ART_ROOT AUDIO_ROOT NEW_EPISODE_ROOT LOCALE');
  const timeline = prepareHistoricalTake(resolve(art), resolve(audio), output, locale);
  console.log(JSON.stringify({status: timeline.status, duration_frames: timeline.duration_frames}));
}
