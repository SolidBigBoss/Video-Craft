import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assert, readJson, sha256} from '../../contracts/scene-timeline.mjs';
import {containedFile} from '../limited-animation/contract.mjs';
import {renderStatic, validateStatic} from './static-ffmpeg.mjs';

const locales = ['pt-BR', 'en-US'];
const beats = ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button'];
const samplesPerFrame = 1600;

export function media(exe, args, binary = false) {
  const result = spawnSync(exe, args, {
    encoding: binary ? null : 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  assert(result.status === 0, 'Media process failed: ' + String(result.stderr).slice(-1400));
  return result;
}

function pcm(path, {ffmpeg, ffprobe}, channels = 1) {
  const {streams} = JSON.parse(media(ffprobe, ['-v', 'error', '-protocol_whitelist', 'file',
    '-f', 'wav', '-show_streams', '-of', 'json', path]).stdout);
  const [stream] = streams;
  assert(streams.length === 1 && stream.codec_name === 'pcm_s16le' &&
    stream.channels === channels && stream.sample_rate === '48000', 'Unexpected PCM16 channel count or sample rate');
  return media(ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-protocol_whitelist', 'file',
    '-f', 'wav', '-i', path, '-f', 's16le', '-'], true).stdout;
}

export function voiceGrid(takes) {
  assert(Array.isArray(takes) && takes.length === beats.length, 'Expected six voice beats');
  let frame = 0;
  return takes.map((take, i) => {
    assert(take.id === beats[i] && Number.isSafeInteger(take.samples) &&
      take.samples > 0 && take.samples <= 55 * 48000, 'Invalid voice beat or sample count');
    const spokenEnd = frame + Math.ceil(take.samples / samplesPerFrame);
    const end = spokenEnd + (take.id === 'button' ? 18 : 12);
    const row = {...take, start: frame, end, spokenEnd, offset_samples: frame * samplesPerFrame,
      padding_samples: (end - frame) * samplesPerFrame - take.samples};
    frame = end;
    return row;
  });
}

function nonzero(buffer) {
  let first = 0;
  let end = buffer.length / 2;
  while (first < end && buffer.readInt16LE(first * 2) === 0) first++;
  assert(first < end, 'Voice take is silent');
  while (buffer.readInt16LE((end - 1) * 2) === 0) end--;
  return [first, end];
}

export function loadVoices(manifest, options) {
  const source = readJson(manifest);
  assert(source.schema_version === 1 && source.status === 'candidate' &&
    source.sample_rate === 48000 && source.interval_end === 'exclusive', 'Invalid voice manifest');
  const plans = {};
  for (const locale of locales) {
    const pack = source.locales[locale];
    const grid = voiceGrid(pack.takes).map(take => {
      assert(take.path === locale + '/' + take.id + '.wav' && take.length_scale === 1 &&
        typeof take.text === 'string' && take.text.trim(), 'Invalid voice take metadata');
      const path = containedFile(dirname(manifest), take.path);
      assert(sha256(path) === take.sha256, 'Voice hash mismatch for ' + take.path);
      const data = pcm(path, options);
      assert(data.length === take.samples * 2, 'Voice sample count mismatch for ' + take.path);
      const [first, end] = nonzero(data);
      assert(first === take.nonzero_interval[0] && end === take.nonzero_interval[1],
        'Voice external zeros differ from manifest');
      return {...take, data, leading_zero_samples: first, trailing_zero_samples: take.samples - end};
    });
    assert(grid.reduce((sum, take) => sum + take.samples, 0) === pack.total_samples,
      'Voice total differs from manifest');
    plans[locale] = grid;
  }
  return plans;
}

const normalize = text => text.trim().replace(/\s+/gu, ' ');

function voiceBed(grid) {
  const expected = Buffer.alloc(grid.at(-1).end * samplesPerFrame * 2);
  for (const beat of grid) beat.data.copy(expected, beat.offset_samples * 2);
  return expected;
}

function checkedRecord(root, record, name) {
  assert(record.path === name, 'Unexpected mix package path');
  const file = containedFile(root, name);
  assert(sha256(file) === record.sha256, 'Mix package hash mismatch: ' + name);
  return file;
}

export function validateMix(root, locale, grid, voiceManifest, options) {
  const path = containedFile(root, 'manifest.json');
  const doc = readJson(path);
  const frames = grid.at(-1).end;
  const voice = readJson(voiceManifest);
  assert(doc.schema_version === 1 && doc.locale === locale && doc.status === 'candidate' &&
    doc.stage === 'mixed' && doc.review === 'pending' && doc.sample_rate === 48000 &&
    doc.fps === 30 && doc.interval_end === 'exclusive' && doc.samples_per_frame === samplesPerFrame &&
    doc.frames === frames && doc.samples === frames * samplesPerFrame &&
    doc.voice_manifest_sha256 === sha256(voiceManifest) &&
    doc.setup_manifest_sha256 === voice.setup_manifest_sha256 && doc.voice.license &&
    Object.entries(doc.voice).every(([key, value]) => value === voice.locales[locale][key]) &&
    doc.sound_design.credits && doc.beats.length === grid.length, 'Invalid mix provenance or duration');
  for (const [i, beat] of grid.entries()) {
    const row = doc.beats[i];
    assert(row.id === beat.id && row.start_frame === beat.start && row.end_frame_exclusive === beat.end &&
      row.start_sample === beat.offset_samples && row.end_sample_exclusive === beat.end * samplesPerFrame &&
      row.voice_end_sample_exclusive === beat.offset_samples + beat.samples &&
      row.source_samples === beat.samples && row.source_sha256 === beat.sha256 &&
      row.zero_padding_samples === beat.padding_samples, 'Mix beat does not match frozen voice grid');
  }
  const narration = checkedRecord(root, doc.narration, 'narration.wav');
  assert(pcm(narration, options).equals(voiceBed(grid)), 'Mix package narration differs from frozen PCM');
  const mix = checkedRecord(root, doc.mix, 'mix.wav');
  assert(pcm(mix, options, 2).length === doc.samples * 4, 'Mix WAV sample count mismatch');
  return {manifest_sha256: sha256(path), mix_sha256: doc.mix.sha256, samples: doc.samples,
    frames, voice: doc.voice, sound_design_credits: doc.sound_design.credits,
    picture_sync: doc.picture_sync, independent_qa: doc.independent_qa,
    beats: doc.beats.map(({id, measured_leading_samples, measured_trailing_samples}) =>
      ({id, measured_leading_samples, measured_trailing_samples}))};
}

export function validateEpisode(doc, root, locale, grid, options, mix) {
  const {files} = validateStatic(doc, root);
  const frames = grid.at(-1).end;
  assert(doc.status === 'draft' && doc.locale === locale && doc.duration_frames === frames &&
    doc.dimensions.width === 1080 && doc.dimensions.height === 1920 &&
    doc.fps.numerator === 30 && doc.fps.denominator === 1 && frames >= 1050 && frames <= 1650,
  'Expected a localized 35-55 second 1080x1920 draft on the measured 30 fps grid');

  const captions = [...doc.captions].sort((a, b) => a.interval.start - b.interval.start);
  validateCaptions(captions, grid, files);
  if (mix) {
    const [cue] = doc.audio;
    assert(doc.audio.length === 1 && cue.source_start === 0 && cue.gain === 1 &&
      cue.interval.start === 0 && cue.interval.end === frames &&
      sha256(files.get(cue.asset)) === mix.mix_sha256, 'Timeline does not contain the validated mix');
    return;
  }

  // Accept untouched WAV cues or a preassembled, byte-equivalent voice bed.
  const actual = Buffer.alloc(frames * samplesPerFrame * 2);
  const cues = [...doc.audio].sort((a, b) => a.interval.start - b.interval.start);
  let end = 0;
  for (const cue of cues) {
    assert(cue.source_start === 0 && cue.gain === 1 && cue.interval.start >= end,
      'Voice-only handoff requires unchanged, nonoverlapping audio cues');
    const data = pcm(files.get(cue.asset), options);
    assert(data.length <= (cue.interval.end - cue.interval.start) * samplesPerFrame * 2,
      'Audio cue would truncate voice');
    data.copy(actual, cue.interval.start * samplesPerFrame * 2);
    end = cue.interval.end;
  }
  assert(actual.equals(voiceBed(grid)), 'Timeline PCM differs from the frozen takes or their zero padding');
}

function validateCaptions(captions, grid, files) {
  const used = new Set();
  for (const beat of grid) {
    const rows = captions.filter(cue => cue.interval.start >= beat.start && cue.interval.end <= beat.end);
    let previous = beat.start;
    const words = rows.map(cue => {
      assert(cue.interval.start >= previous, 'Overlapping captions');
      previous = cue.interval.end;
      used.add(cue);
      return new TextDecoder('utf-8', {fatal: true}).decode(readFileSync(files.get(cue.asset)));
    });
    assert(normalize(words.join(' ')) === normalize(beat.text), 'Caption text differs at ' + beat.id);
  }
  assert(used.size === captions.length, 'Caption crosses beat boundary');
}

function audit(output, doc, {ffmpeg, ffprobe}) {
  const probe = JSON.parse(media(ffprobe, ['-v', 'error', '-show_streams', '-show_frames',
    '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate,time_base,duration_ts,sample_rate:frame=media_type,pts,nb_samples',
    '-of', 'json', output]).stdout);
  const [video, audio] = probe.streams;
  const frames = probe.frames.filter(frame => frame.media_type === 'video');
  const audioFrames = probe.frames.filter(frame => frame.media_type === 'audio');
  const [num, den] = video.time_base.split('/').map(Number);
  assert(probe.streams.length === 2 && video.codec_name === 'h264' && audio.codec_name === 'aac' &&
    audio.sample_rate === '48000' && audio.time_base === '1/48000' && video.avg_frame_rate === '30/1' &&
    video.width === 1080 && video.height === 1920 && frames.length === doc.duration_frames &&
    frames.every(({pts}, i) => pts * num * 30 === i * den) &&
    video.duration_ts * num * 30 === frames.length * den &&
    audio.duration_ts === frames.length * samplesPerFrame, 'Unexpected output streams or timestamps');
  let samples = 0;
  for (const frame of audioFrames) {
    assert(frame.pts === samples, 'Decoded AAC timestamps are discontinuous');
    samples += frame.nb_samples;
  }
  assert(samples >= audio.duration_ts && samples - audio.duration_ts < 1024,
    'Unexpected decoded AAC length');
  media(ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-i', output,
    '-map', '0:v', '-map', '0:a', '-f', 'null', '-']);
  const filterLog = media(ffmpeg, ['-hide_banner', '-nostdin', '-i', output, '-vn',
    '-af', 'silencedetect=n=-45dB:d=0.1,volumedetect,ebur128=peak=true', '-f', 'null', '-']).stderr;
  const volume = filterLog.split(/\r?\n/u).map(line => line.trim()).filter(line =>
    /silence_(start|end):|(?:mean|max)_volume:|^I:\s|^Peak:\s/u.test(line));
  const shots = doc.scenes.flatMap(scene => scene.shots);
  const selected = [...new Set([...shots.flatMap(({interval}) => [interval.start, interval.end - 1]),
    ...doc.captions.map(({interval}) => Math.floor((interval.start + interval.end) / 2))])].sort((a, b) => a - b);
  // Use a fixed-size batch to keep the FFmpeg filter and contact sheets bounded.
  for (let i = 0; i < selected.length; i += 12) {
    const page = selected.slice(i, i + 12);
    media(ffmpeg, ['-v', 'error', '-xerror', '-nostdin', '-n', '-i', output, '-an',
      '-vf', "select='" + page.map(frame => 'eq(n,' + frame + ')').join('+') +
      "',scale=270:480,tile=4x" + Math.ceil(page.length / 4),
      '-frames:v', '1', output + '.sheet-' + (i / 12 + 1) + '.png']);
  }
  return {streams: probe.streams, full_decode: true, decoded_audio_samples: samples, volume,
    cuts: shots.map(({id, interval}) => ({id, interval})), caption_intervals: doc.captions.map(cue => cue.interval),
    sheet_frames: selected, sha256: sha256(output)};
}

export function render(timeline, output, options, verify = () => {}) {
  assert(!existsSync(output) && !existsSync(output + '.qa.json') &&
    !existsSync(output + '.sheet-1.png'), 'Choose a new output path: ' + output);
  const timeline_sha256 = sha256(timeline);
  const doc = readJson(timeline);
  verify(doc, dirname(timeline));
  const result = renderStatic(doc, dirname(timeline), {...options, output});
  const evidence = {...result, ...audit(output, doc, options), timeline_sha256,
    font_sha256: sha256(options.font)};
  assert(sha256(timeline) === timeline_sha256, 'Timeline changed during render: ' + timeline);
  return evidence;
}

function stageMixedTimeline(timeline, mixRoot, voiceManifest, dest, locale, grid, mix, options) {
  const doc = readJson(timeline);
  const root = dirname(timeline);
  validateEpisode(doc, root, locale, grid, options);
  const {files} = validateStatic(doc, root);
  const [cue] = doc.audio;
  assert(doc.audio.length === 1 && cue.interval.start === 0 && cue.interval.end === doc.duration_frames,
    'Mixed variant requires the backend single full-length narration cue');
  const packet = join(dest, 'timeline-' + locale);
  mkdirSync(packet);
  for (const asset of doc.assets) {
    const target = join(packet, asset.path);
    mkdirSync(dirname(target), {recursive: true});
    copyFileSync(files.get(asset.id), target);
  }
  const assetId = 'batch-014-candidate-mix';
  const assetPath = 'assets/' + assetId + '-' + mix.mix_sha256 + '.wav';
  copyFileSync(containedFile(mixRoot, 'mix.wav'), join(packet, assetPath));
  copyFileSync(timeline, join(packet, 'source-timeline.json'));
  copyFileSync(voiceManifest, join(packet, 'voice-manifest.json'));
  const mixManifest = join(packet, 'audio-source-manifest.json');
  copyFileSync(containedFile(mixRoot, 'manifest.json'), mixManifest);
  assert(sha256(mixManifest) === mix.manifest_sha256, 'Mix manifest changed during staging');
  doc.assets.push({id: assetId, path: assetPath, type: 'audio', format: 'wav',
    sha256: mix.mix_sha256, origin: 'Video Craft Audio candidate mix; see audio-source-manifest.json',
    license: 'Project audio rights reserved. Voice source, license and credits in audio-source-manifest.json. Rights review pending.'});
  cue.asset = assetId;
  const variant = join(packet, 'timeline.json');
  writeFileSync(variant, JSON.stringify(doc, null, 2), {flag: 'wx'});
  return variant;
}

function main([mode, ffmpeg, ffprobe, font, source, dest, manifest, optional, locale, ...extra]) {
  const mixRoot = mode === 'episode-mix' ? optional : undefined;
  const selection = mixRoot ? locale : optional;
  const needsManifest = ['episode', 'mixes', 'episode-mix'].includes(mode);
  assert(['voices', 'replay013', 'episode', 'mixes', 'episode-mix'].includes(mode) &&
    dest && !extra.length && Boolean(manifest) === needsManifest &&
    (mode !== 'episode-mix' || mixRoot) &&
    (!selection || (['episode', 'episode-mix'].includes(mode) && locales.includes(selection))) &&
    (mixRoot || !locale),
  'Usage: render-batch-014.mjs <voices|replay013|episode|mixes|episode-mix> <ffmpeg> <ffprobe> <font> <source> <destination> [voice-manifest] [mix-root for episode-mix] [locale]');
  const options = {ffmpeg, ffprobe, font};
  mkdirSync(dest, {recursive: true});
  if (mode === 'replay013') {
    const output = join(dest, 'replay-013-pt-BR.mp4');
    writeFileSync(output + '.qa.json', JSON.stringify(render(source, output, options), null, 2), {flag: 'wx'});
    return;
  }
  const voiceManifest = mode === 'voices' ? source : manifest;
  const grid = loadVoices(voiceManifest, options);
  const voice_manifest_sha256 = sha256(voiceManifest);
  if (mode === 'voices') {
    const localized = Object.fromEntries(locales.map(locale => [
      locale, grid[locale].map(({data, text, ...row}) => row),
    ]));
    writeFileSync(join(dest, 'voice-grid.json'), JSON.stringify({voice_manifest_sha256, localized}, null, 2),
      {flag: 'wx'});
    return;
  }
  if (mode === 'mixes') {
    const mixes = Object.fromEntries(locales.map(key =>
      [key, validateMix(join(source, key), key, grid[key], voiceManifest, options)]));
    writeFileSync(join(dest, 'mix-grid.json'), JSON.stringify({voice_manifest_sha256, mixes}, null, 2),
      {flag: 'wx'});
    return;
  }
  let missing = false;
  for (const key of selection ? [selection] : locales) {
    const timeline = join(source, key, 'timeline.json');
    if (!existsSync(timeline)) {
      console.error('Missing backend timeline: ' + timeline);
      missing = true;
      continue;
    }
    const mixPackage = mixRoot && join(mixRoot, key);
    const mix = mixPackage && validateMix(mixPackage, key, grid[key], voiceManifest, options);
    const output = join(dest, 'episode-' + key + '.mp4');
    const input = mix ? stageMixedTimeline(timeline, mixPackage, voiceManifest, dest, key, grid[key], mix, options) : timeline;
    const evidence = render(input, output, options,
      (doc, root) => validateEpisode(doc, root, key, grid[key], options, mix));
    writeFileSync(output + '.qa.json', JSON.stringify({...evidence, voice_manifest_sha256,
      source_timeline_sha256: sha256(timeline),
      audio_kind: mix ? 'candidate-mix' : 'voice-only', mix, review: 'pending'}, null, 2), {flag: 'wx'});
  }
  if (missing) process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
