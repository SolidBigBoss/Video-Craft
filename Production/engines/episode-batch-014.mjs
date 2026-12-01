import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson} from '../contracts/scene-timeline.mjs';
import {pcmEnvelope} from '../localization/audio-batch-012.mjs';
import {buildTimeline} from '../orchestrator/editorial-timeline.mjs';
import {renderStatic, validateStatic} from './adapters/static-ffmpeg.mjs';
import {beats, captions, edit} from './episode-batch-014-edit.mjs';
import {edition015} from './episode-batch-015-edit.mjs';
import {containedFile} from './limited-animation/contract.mjs';

const artHash = '11945e5904075563a47269ca8c24faf396cb60b7e96c883dd17cfc37aa3fe8b5';
const voiceHash = '7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e';
const setupHash = '21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f';
const rate = 48000;
const grid = 1600;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function verified(root, path, expected) {
  const bytes = readFileSync(containedFile(realpathSync(root), path));
  assert(hash(bytes) === expected, 'SHA-256 mismatch: ' + path);
  return bytes;
}

function monoPcm(wav, count) {
  // pcmEnvelope validates the complete RIFF container before we read the data chunk.
  for (let offset = 12; offset < wav.length;) {
    const length = wav.readUInt32LE(offset + 4);
    if (wav.toString('ascii', offset, offset + 4) === 'data') {
      assert(length === count * 2, 'Expected mono PCM16 voice');
      return wav.subarray(offset + 8, offset + 8 + length);
    }
    offset += 8 + length + length % 2;
  }
  throw new Error('Missing PCM data');
}

function activity(pcm) {
  let first, last;
  for (let start = 0; start < pcm.length / 2; start += 480) {
    const end = Math.min(start + 480, pcm.length / 2);
    let energy = 0;
    for (let i = start; i < end; i++) energy += (pcm.readInt16LE(2 * i) / 32768) ** 2;
    if (energy / (end - start) >= 0.0001) {
      first ??= start;
      last = end;
    }
  }
  assert(last !== undefined, 'No measurable voice activity');
  return [first, last];
}

function narrationWav(tracks) {
  const pcm = Buffer.concat(tracks.flatMap(({pcm, padding}) => [pcm, Buffer.alloc(padding * 2)]));
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function srtTime(frame) {
  const ms = Math.round(frame * 1000 / 30);
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map(value => String(value).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

function optionsForMix(root, locale, timing, narration) {
  const manifest = readFileSync(containedFile(realpathSync(root), 'manifest.json'));
  const {locale: mixLocale, stage, status, review, voice_manifest_sha256, setup_manifest_sha256, sample_rate,
    fps, samples_per_frame, samples, beats: mixBeats, mix, narration: original, sound_design} = JSON.parse(manifest);
  assert(stage === 'mixed' && status === 'candidate' && review === 'pending' &&
    mixLocale === locale && voice_manifest_sha256 === voiceHash &&
    setup_manifest_sha256 === setupHash && sample_rate === rate && fps === 30 &&
    samples_per_frame === grid && samples === timing.at(-1).end_sample_exclusive &&
    Array.isArray(mixBeats) && mixBeats.length === beats.length, 'Mix manifest does not match episode');
  for (const [i, beat] of timing.entries()) {
    assert(['id', 'start_sample', 'end_sample_exclusive', 'voice_end_sample_exclusive', 'source_sha256']
      .every(key => beat[key] === mixBeats[i]?.[key]), 'Mix beat timing mismatch');
  }
  assert(verified(root, original.path, original.sha256).equals(narration), 'Mix source narration differs');
  const bytes = verified(root, mix.path, mix.sha256);
  const {timebase} = pcmEnvelope(bytes);
  assert(timebase.sampleRate === rate && timebase.durationSamples === samples, 'Mix WAV timing mismatch');
  assert(typeof sound_design?.credits === 'string' && sound_design.credits.trim(), 'Missing mix credits');
  return {bytes, manifest, credits: sound_design.credits};
}

export function prepareEpisode({art, voice, setup, output, locale, mix, edition = '014'}) {
  assert(Object.hasOwn(captions, locale), 'Unsupported episode locale');
  assert(edition === '014' || edition === '015', 'Unsupported episode edition');
  const polish = edition === '015';
  assert(!polish || mix, 'Edition 015 requires the batch 014 mix');
  const profile = polish ? edition015 : {artHash, imageCount: 16, edit};
  const artManifest = verified(art, 'manifest.json', profile.artHash);
  const catalog = JSON.parse(artManifest);
  assert(catalog.assets.length === profile.imageCount, 'Unexpected historical PNG inventory');
  const artwork = catalog.assets.map(row => ({
    ...row, bytes: verified(art, row.png.path, row.png.sha256),
  }));
  const voiceManifest = verified(voice, 'manifest.json', voiceHash);
  const source = JSON.parse(voiceManifest);
  const frozenSetup = JSON.parse(verified(setup, 'manifest.json', setupHash)).locales[locale];
  const {takes, total_samples, ...voiceCredit} = source.locales[locale];
  assert(source.sample_rate === rate && source.setup_manifest_sha256 === setupHash &&
    takes.length === beats.length && takes.reduce((sum, take) => sum + take.samples, 0) === total_samples,
  'Unexpected voice manifest');
  let offset = 0;
  const timing = [];
  const tracks = takes.map((take, i) => {
    assert(take.id === beats[i] && take.length_scale === 1, 'Unexpected voice take');
    const wav = verified(voice, take.path, take.sha256);
    if (take.id === 'setup') {
      assert(take.text === frozenSetup.text && take.sha256 === frozenSetup.wav.sha256 &&
        wav.equals(verified(setup, frozenSetup.wav.path, frozenSetup.wav.sha256)), 'Setup differs from batch 012');
    }
    const {timebase, first, end} = pcmEnvelope(wav);
    assert(timebase.sampleRate === rate && timebase.durationSamples === take.samples &&
      first === take.nonzero_interval[0] && end === take.nonzero_interval[1], 'Voice timing mismatch');
    const pcm = monoPcm(wav, take.samples);
    const [onset, tail] = activity(pcm);
    const length = (Math.ceil(take.samples / grid) + (take.id === 'button' ? 18 : 12)) * grid;
    const padding = length - take.samples;
    timing.push({
      id: take.id, start_sample: offset, end_sample_exclusive: offset + length,
      voice_end_sample_exclusive: offset + take.samples, source_sha256: take.sha256,
      source_samples: take.samples, zero_padding_samples: padding,
      activity_interval_relative: [onset, tail],
      measured_leading_samples: onset, measured_trailing_samples: take.samples - tail,
    });
    offset += length;
    return {pcm, padding};
  });
  assert(offset >= rate * 35 && offset <= rate * 55, 'Episode outside Compact duration');
  const narration = narrationWav(tracks);
  const mixed = mix && optionsForMix(mix, locale, timing, narration);
  const root = resolve(output);
  const parent = dirname(root);
  assert(relative(parent, realpathSync(parent)) === '', 'Output parent redirects');
  mkdirSync(root);
  mkdirSync(join(root, 'assets'));
  const write = (path, bytes) => writeFileSync(join(root, path), bytes, {flag: 'wx'});
  const json = (path, document) => write(path, JSON.stringify(document, null, 2) + '\n');
  const assets = [];
  function asset(id, type, format, bytes, origin, license) {
    const path = 'assets/' + id + '.' + format;
    write(path, bytes);
    assets.push({id, type, format, path, origin, license, sha256: hash(bytes)});
    return id;
  }
  for (const {id, bytes} of artwork) {
    const {origin, license} = catalog.asset_provenance[id];
    asset(id, 'image', 'png', bytes, origin, license);
  }
  const voiceLicense = [voiceCredit.license, voiceCredit.credit].filter(Boolean).join(' ');
  asset('narration', 'audio', 'wav', narration, 'Piper / ' + voiceCredit.source, voiceLicense);
  const timingAudio = mixed ?
    asset('mix', 'audio', 'wav', mixed.bytes, mixed.credits,
      'Uso interno. Termos e créditos da voz no asset narration e no manifesto de voz.') : 'narration';
  const text = (id, content) => asset(id, 'text', 'txt', content,
    'Montagem editorial Video Craft ' + edition, 'Uso interno, revisão pendente');
  const disclosure = locale === 'pt-BR' ? 'Reconstituição ilustrada' : 'Illustrated reenactment';
  text('disclosure', disclosure);
  const byId = new Map(artwork.map(row => [row.id, row]));
  const purposes = {};
  const scenes = timing.map((beat, i) => ({
    id: beat.id,
    shots: profile.edit[i].map(([id, pt, en, [x, y, zoom], layers, purpose], index) => {
      purposes[id] = purpose;
      const fraction = locale === 'pt-BR' ? pt : en;
      const end_sample = fraction === 1 ? beat.end_sample_exclusive :
        beat.start_sample + Math.round(beat.source_samples * fraction / grid) * grid;
      const composition = layers.map(([key, x, y, scale = 1], z) => {
        const {png: {width, height}, anchor} = byId.get(key);
        return {id: key, asset: key, z, position: {x, y}, size: {width, height},
          anchor: {x: anchor[0] / width, y: anchor[1] / height}, scale, rotation: 0, opacity: 1};
      });
      if (i === 0 && index === 0) {
        composition.push({id: 'disclosure', asset: 'disclosure', z: composition.length,
          position: {x: 112, y: 220}, size: {width: 1600, height: 180},
          anchor: {x: 0, y: 0}, scale: 0.48, rotation: 0, opacity: 1});
      }
      return {id, camera: {position: {x, y}, zoom}, layers: composition, actions: [], end_sample};
    }),
  }));
  const captionPlan = timing.flatMap((beat, i) => {
    const cues = captions[locale][i];
    assert(cues.join(' ').replaceAll('|', ' ') === takes[i].text, 'Caption transcript mismatch: ' + beat.id);
    const weights = cues.map(cue => [...cue.replace(/[^\p{L}\p{N}]/gu, '')].length);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const [first, last] = beat.activity_interval_relative;
    let consumed = 0;
    const boundary = () => beat.start_sample + first + Math.round((last - first) * consumed / total);
    return cues.map((cue, index) => {
      const lines = cue.split('|');
      assert(lines.length <= 2 && lines.every(line => [...line].length <= 28), 'Caption line exceeds limit');
      const start_sample = boundary();
      consumed += weights[index];
      return {asset: text('caption-' + beat.id + '-' + (index + 1), lines.join('\n')),
        start_sample, end_sample: boundary()};
    });
  });
  const storyboard = {
    schema_version: 'editorial-1', project: 'video-craft', episode: 'guerra-dos-emus',
    version: profile.version ?? (mixed ? '1.1.1' : '1.0.1'), status: 'draft',
    dimensions: {width: 1080, height: 1920}, fps: {numerator: 30, denominator: 1}, locale,
    style_profile: {id: 'historical-illustration', version: '1.0.0'},
    engine_profile: {id: 'static-composition', version: '1.0.0'},
    requires: ['image', 'cut', 'camera', 'transform', 'text', 'captions', 'audio'],
    timing_audio: timingAudio, placeholder_assets: [], assets, actions: [], scenes, audio: [], captions: captionPlan,
  };
  const timeline = buildTimeline(storyboard, root);
  validateStatic(timeline, root);
  write('art-manifest.json', artManifest);
  write('voice-manifest.json', voiceManifest);
  if (mixed) write('mix-manifest.json', mixed.manifest);
  json('storyboard.json', storyboard);
  json('handoff.json', {
    locale, status: 'candidate', independent_qa: 'pending', factual_review: 'pending', rights_review: 'pending',
    art_manifest_sha256: profile.artHash, voice_manifest_sha256: voiceHash, setup_manifest_sha256: setupHash,
    ...(polish && {editorial_batch: edition, timing_and_mix_batch: '014',
      renderer: 'static-ffmpeg', animation: 'none'}),
    audio: {asset: timingAudio, source_narration: 'narration', sample_rate: rate, samples_per_frame: grid,
      samples: offset, ...(mixed && {mix_manifest_sha256: hash(mixed.manifest)})},
    beats: timing, interval_end: 'exclusive',
    captions: {method: 'Editorial divisions weighted by letters and digits within measured external activity bounds. No word alignment.',
      activity_detector: '10 ms PCM RMS windows at -40 dBFS', review: 'pending', file: 'captions.srt'},
    disclosure, shot_purposes: purposes,
    sources: 'docs/development/reports/DEVELOPMENT-BATCH-014-REPORT.md',
  });
  write('captions.srt', timeline.captions.map(({asset, interval}, i) =>
    `${i + 1}\n${srtTime(interval.start)} --> ${srtTime(interval.end)}\n${readFileSync(join(root, 'assets', asset + '.txt'), 'utf8')}\n`
  ).join('\n'));
  json('timeline.json', timeline);
  return timeline;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [command, ...args] = process.argv.slice(2);
    if ((command === 'prepare' && [5, 6].includes(args.length)) ||
        (command === 'prepare-015' && args.length === 6)) {
      const [art, voice, setup, output, locale, mix] = args;
      const edition = command === 'prepare-015' ? '015' : '014';
      const timeline = prepareEpisode({art, voice, setup, output, locale, mix, edition});
      console.log(JSON.stringify({locale, frames: timeline.duration_frames, status: timeline.status}));
    } else if (command === 'render' && args.length === 5) {
      const [timeline, output, ffmpeg, ffprobe, font] = args;
      console.log(JSON.stringify(renderStatic(readJson(timeline), dirname(resolve(timeline)), {
        ffmpeg, ffprobe, font, output, captionBottom: 0.80,
      })));
    } else {
      throw new Error('Usage: prepare ART VOICES SETUP NEW_ROOT LOCALE [MIX_LOCALE_ROOT] | prepare-015 ART VOICES SETUP NEW_ROOT LOCALE MIX_LOCALE_ROOT | render TIMELINE NEW_MP4 FFMPEG FFPROBE FONT');
    }
  } catch (error) {
    console.error(error.code ? 'Local operation failed (' + error.code + ')' : error.message.slice(0, 400));
    process.exitCode = 1;
  }
}
