import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson} from '../contracts/scene-timeline.mjs';
import {align} from '../localization/portable_alignment/index.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';
import {containedFile} from './limited-animation/contract.mjs';

const manifestHash = '880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const source = 'Production/engines/huashu/emu-pilot-003.md';
const rate = 48000;
const narration = [
  'Austrália Ocidental, 1932.',
  'Emus chegavam aos campos de trigo.',
  'As aves danificavam as plantações.',
];

function readArt(directory) {
  const root = realpathSync(directory);
  const manifest = readFileSync(containedFile(root, 'manifest.json'));
  assert(hash(manifest) === manifestHash, 'Historical manifest hash mismatch');
  const catalog = JSON.parse(manifest);
  const art = catalog.assets.map(({id, anchor, png}) => {
    const bytes = readFileSync(containedFile(root, png.path));
    assert(hash(bytes) === png.sha256, 'Historical PNG hash mismatch: ' + id);
    return {id, anchor, png, bytes};
  });
  return {manifest, catalog, art};
}

function draftTiming() {
  const samples = 396000;
  const bytes = Buffer.alloc(44 + samples * 2);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples * 2, 40);
  return {
    bytes, samples, draft: true, cuts: [120000, 252000],
    captions: narration.map((label, index) => ({
      start: [0, 120000, 252000][index],
      end: [120000, 252000, samples][index], label,
    })),
    origin: 'Relógio PCM mudo para montagem interna',
    license: 'Uso interno',
  };
}

function hasSignal(bytes) {
  // align() has already validated the RIFF chunks and PCM format.
  for (let offset = 12; offset < bytes.length;) {
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (bytes.toString('ascii', offset, offset + 4) === 'data') {
      return bytes.subarray(start, start + size).some(byte => byte !== 0);
    }
    offset = start + size + size % 2;
  }
  return false;
}

function readVoice(manifestPath) {
  const metadata = readJson(manifestPath);
  const {locale, path, sha256, origin, license, cuts, captions, edit, timing_evidence} = metadata;
  assert(edit === undefined || edit === 'wheatbelt-013', 'Unknown historical edit');
  assert((locale === 'pt-BR' || (edit === 'wheatbelt-013' && locale === 'en-US')) &&
    typeof origin === 'string' && origin.trim() &&
    typeof license === 'string' && license.trim(), 'Expected supported locale and voice provenance');
  const file = containedFile(realpathSync(dirname(resolve(manifestPath))), path);
  assert(statSync(file).size <= 3 * 1024 * 1024, 'Voice file exceeds size limit');
  const bytes = readFileSync(file);
  assert(hash(bytes) === sha256, 'Voice SHA-256 mismatch');
  assert(Array.isArray(captions) && captions.length >= 1 && captions.length <= 8 &&
    captions.every(cue => typeof cue?.label === 'string' && cue.label.trim() && cue.label.length <= 90),
  'Expected timed voice captions');
  const measured = align({audio: bytes, locale, transcript: captions.map(cue => cue.label).join(' ')}, () => ({
    method: 'audio-handoff', limitations: ['Producer-supplied phrase intervals'],
    words: [], phonemes: [], visemes: [],
    captions: captions.map(({start, end, label}) => ({start, end, label, confidence: null})),
  }));
  const {sampleRate, durationSamples: samples} = measured.timebase;
  assert(sampleRate === rate && samples >= 6 * rate && samples <= 10 * rate && hasSignal(bytes),
    'Expected a 6–10 s PCM16 voice take at 48 kHz with signal');
  assert(Array.isArray(cuts) && cuts.length === 2 && cuts.every(Number.isSafeInteger) &&
    cuts[0] > 0 && cuts[0] < cuts[1] && cuts[1] < samples, 'Invalid voice cut samples');
  if (edit === 'wheatbelt-013') {
    assert(timing_evidence?.duration_samples === samples &&
      timing_evidence.cut_basis === 'editorial' &&
      ['estimated', 'measured'].includes(timing_evidence.caption_basis), 'Invalid timing evidence');
  }
  return {bytes, samples, draft: false, cuts, captions: measured.captions, origin, license,
    locale, edit, timing_evidence};
}

function shots(art, timing) {
  const byId = new Map(art.map(asset => [asset.id, asset]));
  function layer(id, asset, z, x, y, scale = 1) {
    const {png, anchor} = byId.get(asset);
    return {id, asset, z, position: {x, y}, size: {width: png.width, height: png.height},
      anchor: {x: anchor[0] / png.width, y: anchor[1] / png.height}, scale, rotation: 0, opacity: 1};
  }
  const landscape = () => [layer('ceu', 'sky', 0, 0, 0), layer('campo', 'distant-paddock', 1, 0, 0),
    layer('solo', 'dry-field', 2, 0, 0)];
  const plans = [
    {id: 'campo-de-trigo', x: 0, y: 0, zoom: 1, layers: [...landscape(),
      layer('cerca', 'farm-fence', 3, 522, 1140, 0.83),
      layer('emu-distante', 'emu-alert', 4, 668, 1085, 0.32)]},
    {id: 'emus-no-campo', x: 85, y: 115, zoom: 1.2, layers: [...landscape(),
      layer('ave-atenta', 'emu-alert', 3, 300, 1160, 0.61),
      layer('ave-baixa', 'emu-low', 4, 620, 1260, 0.69)]},
    {id: 'reacao-rural', x: 42, y: 55, zoom: 1.11, layers: [...landscape(),
      layer('cerca', 'farm-fence', 3, 600, 1250, 0.83),
      layer('trabalhador', 'farm-worker', 4, 472, 1410, 0.89),
      layer('sacos', 'grain-sacks', 5, 715, 1440, 0.74)]},
  ];
  if (timing.edit === 'wheatbelt-013') {
    plans[0].layers.pop();
    return [plans[0], plans[2], plans[1]].map(shot);
  }
  return plans.map(shot);
  function shot({id, x, y, zoom, layers}, index) {
    return {id, camera: {position: {x, y}, zoom}, layers, actions: [],
      end_sample: [...timing.cuts, timing.samples][index]};
  }
}

export function prepareHistoricalScene(artRoot, output, voiceManifest) {
  const {art, catalog, manifest} = readArt(artRoot);
  const timing = voiceManifest ? readVoice(voiceManifest) : draftTiming();
  const root = resolve(output);
  // Reserve a fresh directory. No path supplied by either manifest is used for writes.
  const parent = dirname(root);
  assert(relative(parent, realpathSync(parent)) === '', 'Output parent redirects');
  mkdirSync(root);
  mkdirSync(join(root, 'assets'));
  const write = (path, data) => writeFileSync(join(root, path), data, {flag: 'wx'});
  const json = (path, data) => write(path, JSON.stringify(data, null, 2) + '\n');
  function asset(id, type, format, bytes, origin, license) {
    const sha256 = hash(bytes);
    const path = 'assets/' + id + '-' + sha256 + '.' + format;
    write(path, bytes);
    return {id, type, format, path, origin, license, sha256};
  }
  const assets = art.map(({id, bytes}) =>
    asset(id, 'image', 'png', bytes, catalog.provenance.origin, catalog.provenance.license));
  const timingId = timing.draft ? 'draft-timing-only' : 'narration';
  assets.push(asset(timingId, 'audio', 'wav', timing.bytes, timing.origin, timing.license));
  const captions = timing.captions.map(({start, end, label}, index) => {
    const id = 'legenda-' + (index + 1);
    const disclosure = timing.locale === 'en-US' ? 'Illustrated reenactment' :
      timing.draft ? 'Rascunho · reconstituição ilustrada' : 'Reconstituição ilustrada';
    assets.push(asset(id, 'text', 'txt', disclosure + '\n' + label, source, 'Redação interna, revisão pendente'));
    return {asset: id, start_sample: start, end_sample: end};
  });
  const scene = {
    schema_version: 'editorial-1', project: 'video-craft', episode: 'guerra-dos-emus', version: '1.0.0',
    status: 'draft', dimensions: {width: 1080, height: 1920}, fps: {numerator: 30, denominator: 1},
    locale: timing.locale ?? 'pt-BR', style_profile: {id: 'historical-illustration', version: '1.0.0'},
    engine_profile: {id: 'static-composition', version: '1.0.0'},
    requires: ['image', 'cut', 'camera', 'transform', 'text', 'captions', 'audio'],
    timing_audio: timingId, placeholder_assets: timing.draft ? [timingId] : [],
    assets, actions: [], scenes: [{id: 'wheatbelt', shots: shots(art, timing)}], audio: [], captions,
  };
  const timeline = buildTimeline(scene, root);
  write('art-manifest.json', manifest);
  json('storyboard.json', scene);
  const purposes = timing.edit === 'wheatbelt-013' ? {
    'campo-de-trigo': 'Situar a lavoura em plano aberto antes da revelação das aves.',
    'reacao-rural': 'Apresentar os agricultores por meio de uma figura rural composta.',
    'emus-no-campo': 'Revelar duas poses de emu entre as camadas da lavoura.',
  } : {
    'campo-de-trigo': 'Situar o Wheatbelt em vista ampla, com cerca e ave distante.',
    'emus-no-campo': 'Aproximar duas poses de emu e relacionar as aves à lavoura.',
    'reacao-rural': 'Mostrar o impacto rural por meio de uma figura composta e sacos de grãos.',
  };
  json('handoff.json', {
    art_manifest_sha256: manifestHash, art_review: catalog.review, rights_review: 'pending',
    audio: {asset: timingId, status: timing.draft ? 'timing-only' : 'voice-candidate',
      sample_rate: rate, samples: timing.samples},
    ...(timing.edit && {timing: {...timing.timing_evidence, cuts: timing.cuts, captions: timing.captions}}),
    sources: [{path: source, beats: ['wheat', 'control']}],
    shots: scene.scenes[0].shots.map(({id}) => ({id, purpose: purposes[id]})),
  });
  // Written last so a failed preparation cannot be mistaken for a usable fixture.
  json('timeline.json', timeline);
  return timeline;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [artRoot, output, voiceManifest] = process.argv.slice(2);
    assert(artRoot && output && process.argv.length <= 5,
      'Usage: historical-scene-012.mjs ART_ROOT NEW_EPISODE_ROOT [VOICE_MANIFEST]');
    const timeline = prepareHistoricalScene(artRoot, output, voiceManifest);
    console.log(JSON.stringify({status: timeline.status, duration_frames: timeline.duration_frames}));
  } catch (error) {
    console.error(error.code ? 'Local operation failed (' + error.code + ')' :
      error instanceof SyntaxError ? 'Invalid JSON document' : error.message.slice(0, 300));
    process.exitCode = 1;
  }
}
