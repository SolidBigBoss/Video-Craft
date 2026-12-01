// Read-only audit of the coordinator's fixed local delivery paths.
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {assert, readJson, sha256, validateScene} from '../../Production/contracts/scene-timeline.mjs';
import {containedFile} from '../../Production/engines/limited-animation/contract.mjs';
import {deliveryFile, optionalDelivery} from './audit_delivery_files.mjs';

const rate = 48000;
const samplesPerFrame = 1600;
const beats = ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button'];
const locales = ['pt-BR', 'en-US'];
const [studioArgument] = process.argv.slice(2);
assert(studioArgument, 'Usage: node Dashboard/tests/audit_episode_014.mjs <Studio root>');
const studio = resolve(studioArgument);
const source = join(studio, 'Video Craft');
const audio = join(studio, 'Video Craft Audio/outputs');
const render = join(studio, 'Video Craft Render/tools');
const bin = join(source, 'tools/ffmpeg-9.1-essentials_build/bin');
const mixHashes014 = {
  'pt-BR': '817f351d23924eff3ac0c9188d8fdc81ce8b930ac0dbb894b3698d232b419e1c',
  'en-US': '66595637d7d3e0dc2e7090796c95ba5f9cbe0049ee7cd84fd0272a00daf0e232',
};

function run(tool, args, encoding = 'utf8') {
  const result = spawnSync(join(bin, tool + '.exe'), args, {
    encoding, maxBuffer: 32 * 1024 * 1024, timeout: 120_000, windowsHide: true,
  });
  assert(result.status === 0, tool + ' failed: ' + (result.error?.message ?? String(result.stderr).slice(-1000)));
  return result.stdout;
}

function wav(path, mono = false) {
  const {streams: [stream]} = JSON.parse(run('ffprobe', [
    '-v', 'error', '-select_streams', 'a:0', '-show_streams', '-of', 'json', path,
  ]));
  assert(stream?.codec_name === 'pcm_s16le' && Number(stream.sample_rate) === rate &&
    (!mono || stream.channels === 1), 'Unexpected WAV format');
  return run('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', path, '-map', '0:a:0',
    '-f', 's16le', '-'], 'buffer');
}

function asset(root, path, expected) {
  const file = containedFile(realpathSync(root), path);
  assert(sha256(file) === expected, 'SHA-256 mismatch: ' + path);
  return file;
}

function verifyAudioPackage(root, locale, timing, takes, frames) {
  const path = join(root, 'manifest.json');
  const doc = readJson(path);
  assert(doc.locale === locale && doc.status === 'candidate' && doc.review === 'pending' &&
    doc.independent_qa === 'pending' && doc.picture_sync === 'pending' &&
    doc.voice_manifest_sha256 === sha256(voicePath) &&
    doc.setup_manifest_sha256 === voice.setup_manifest_sha256 &&
    doc.frames === frames && doc.fps === 30 && doc.sample_rate === rate &&
    doc.samples_per_frame === samplesPerFrame && doc.samples === frames * samplesPerFrame,
  'Unexpected audio manifest contract');
  const records = [doc.narration, doc.mix, doc.captions.json, doc.captions.srt, ...Object.values(doc.stems)];
  for (const record of records) asset(root, record.path, record.sha256);
  assert(doc.narration.path === 'narration.wav' && doc.mix.path === 'mix.wav' &&
    doc.captions.json.path === 'captions.json' && doc.captions.srt.path === 'captions.srt',
  'Audio package paths changed');
  const captions = readJson(join(root, 'captions.json'));
  assert(captions.sample_rate === rate && captions.interval_end === 'exclusive' &&
    captions.review === 'pending' && captions.method, 'Missing editorial segmentation metadata');
  const srt = readFileSync(join(root, 'captions.srt'), 'utf8').trim().split(/\r?\n\r?\n/);
  assert(srt.length === captions.cues.length, 'Different SRT cue count');
  const timestamp = sample => new Date(Math.round(sample * 1000 / rate)).toISOString().slice(11, 23).replace('.', ',');
  for (const [index, cue] of captions.cues.entries()) {
    const lines = srt[index].split(/\r?\n/);
    assert(lines[0] === String(index + 1) &&
      lines[1] === timestamp(cue.start_sample) + ' --> ' + timestamp(cue.end_sample_exclusive) &&
      lines.slice(2).join(' ') === cue.text, 'SRT differs from sample cues');
  }
  assert(doc.beats.length === timing.length, 'Wrong audio beat count');
  let cueCount = 0;
  for (const [index, beat] of timing.entries()) {
    const declared = doc.beats[index];
    const [first, last] = declared.activity_interval_relative;
    const cues = captions.cues.filter(cue => cue.beat === beat.id);
    assert(declared.id === beat.id && declared.start_frame === beat.start &&
      declared.end_frame_exclusive === beat.end && declared.start_sample === beat.sampleStart &&
      declared.end_sample_exclusive === beat.end * samplesPerFrame &&
      declared.voice_end_sample_exclusive === beat.sampleStart + beat.samples &&
      declared.source_sha256 === beat.sha256 && declared.zero_padding_samples === beat.padding &&
      first >= 0 && first < last && last <= beat.samples &&
      declared.measured_leading_samples === first && declared.measured_trailing_samples === beat.samples - last,
    'Audio handoff differs from frozen beat: ' + beat.id);
    let previous = beat.sampleStart + first;
    for (const cue of cues) {
      assert(cue.start_sample === previous && Number.isInteger(cue.end_sample_exclusive) &&
        cue.end_sample_exclusive > previous, 'Unordered caption cue');
      previous = cue.end_sample_exclusive;
    }
    assert(previous === beat.sampleStart + last &&
      cues.map(cue => cue.text).join(' ') === takes[index].text, 'Captions differ: ' + beat.id);
    cueCount += cues.length;
  }
  assert(cueCount === captions.cues.length, 'Unknown caption beat');
  console.log(JSON.stringify({locale, audioManifest: sha256(path), mix: doc.mix, cueCount,
    captionMethod: captions.method, externalPauses: doc.beats.map(beat =>
      [beat.measured_leading_samples, beat.measured_trailing_samples])}));
}

function verifyRender(path, frames, stereo = false) {
  const {streams} = JSON.parse(run('ffprobe', [
    '-v', 'error', '-count_frames', '-show_streams', '-of', 'json', path,
  ]));
  const video = streams.find(stream => stream.codec_type === 'video');
  const track = streams.find(stream => stream.codec_type === 'audio');
  assert(video?.codec_name === 'h264' && video.width === 1080 && video.height === 1920 &&
    video.r_frame_rate === '30/1' && video.avg_frame_rate === '30/1' &&
    Number(video.nb_read_frames) === frames, 'Unexpected video stream');
  assert(track?.codec_name === 'aac' && Number(track.sample_rate) === rate &&
    track.time_base === '1/48000' && Number(track.duration_ts) === frames * samplesPerFrame &&
    (!stereo || track.channels === 2),
  'Unexpected audio stream');
  run('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', path, '-map', '0:v:0',
    '-map', '0:a:0', '-f', 'null', '-']);
  return {sha256: sha256(path), video: 'H.264 1080x1920 30 fps', audio: 'AAC 48 kHz',
    frames, seconds: frames / 30, decoded: true};
}

function verifyEdition015(locale, timing, takes, frames, mix) {
  const episode = join(source, 'tools/episode-batch-015', locale);
  const timeline = optionalDelivery(episode, 'timeline.json');
  const output = join(render, 'render-batch-015');
  const name = 'episode-' + locale + '.mp4';
  const video = optionalDelivery(output, name);
  const missing = [];
  let timelineHash;
  if (timeline) {
    const doc = readJson(timeline);
    validateScene(doc, episode);
    assert(doc.locale === locale && doc.duration_frames === frames &&
      doc.fps.numerator === 30 && doc.fps.denominator === 1 &&
      doc.scenes.length === timing.length && doc.scenes.every((scene, i) =>
        scene.id === timing[i].id && scene.interval.start === timing[i].start &&
        scene.interval.end === timing[i].end), '015 timeline differs from frozen grid');
    const [track] = doc.audio;
    const entry = track && doc.assets.find(item => item.id === track.asset);
    assert(doc.audio.length === 1 && track.interval.start === 0 && track.interval.end === frames &&
      track.source_start === 0 && track.gain === 1 && entry, 'Expected one integral 015 mix cue');
    deliveryFile(episode, entry.path, entry.sha256);
    if (mix) assert(entry.sha256 === sha256(mix), '015 timeline differs from the retained 014 mix');
    else missing.push('014 reference mix');
    verifyCaptionText(doc, episode, timing, takes);
    timelineHash = sha256(timeline);
    console.log(JSON.stringify({edition: '015', locale, timelineSha256: timelineHash,
      audioSha256: entry.sha256, captions: doc.captions.length,
      shots: doc.scenes.reduce((count, beat) => count + beat.shots.length, 0)}));
  } else missing.push('015 timeline');

  if (video) {
    const result = verifyRender(video, frames, true);
    const qa = optionalDelivery(output, name + '.qa.json');
    if (qa) {
      const evidence = readJson(qa);
      assert(evidence.locale === locale && evidence.sha256 === result.sha256 &&
        evidence.frames === frames && evidence.decoded_audio_samples === frames * samplesPerFrame &&
        evidence.review === 'pending', '015 sidecar differs from MP4 or review contract');
      if (timelineHash && evidence.timeline_sha256 !== timelineHash) {
        missing.push('015 exact render timeline');
        console.log(JSON.stringify({edition: '015', locale, auditedTimelineSha256: timelineHash,
          renderTimelineSha256: evidence.timeline_sha256, provenance: 'timeline mismatch'}));
      }
    } else missing.push('015 render provenance');
    console.log(JSON.stringify({edition: '015', locale, episode: result}));
  } else missing.push('015 episode MP4');
  console.log(JSON.stringify({edition: '015', locale, missing, editorialReview: 'pending'}));
}

function verifyCaptionText(doc, root, timing, takes) {
  const normalize = text => text.trim().replace(/\s+/gu, ' ');
  let count = 0;
  for (const [index, beat] of timing.entries()) {
    const cues = doc.captions.filter(cue => cue.interval.start >= beat.start && cue.interval.end <= beat.end);
    assert(cues.length > 0 && normalize(cues.map(cue => {
      const entry = doc.assets.find(item => item.id === cue.asset);
      return readFileSync(deliveryFile(root, entry.path, entry.sha256), 'utf8');
    }).join(' ')) === normalize(takes[index].text), 'Timeline captions differ: ' + beat.id);
    count += cues.length;
  }
  assert(count === doc.captions.length, 'A caption crosses a beat boundary');
}

const voiceRoot = join(audio, 'episode-batch-014-voices');
const setupRoot = join(audio, 'audio-batch-012-narration');
const voicePath = join(voiceRoot, 'manifest.json');
const voice = readJson(voicePath);
const setup = readJson(asset(setupRoot, 'manifest.json', voice.setup_manifest_sha256));
assert(voice.schema_version === 1 && voice.status === 'candidate' && voice.review === 'pending' &&
  voice.sample_rate === rate && voice.interval_end === 'exclusive', 'Unexpected frozen package contract');
console.log(JSON.stringify({voiceManifest: sha256(voicePath), review: voice.review}));

const artRoot = join(studio, 'Video Craft Art/tools/outputs/art-batch-014/history-candidate');
const artPath = optionalDelivery(artRoot, 'manifest.json',
  'c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0');
if (artPath) {
  const art = readJson(artPath);
  const prior = readJson(deliveryFile(join(studio, 'Video Craft Art/tools/art-batch-013/history-candidate'),
    'manifest.json', art.baseline.manifest_sha256));
  assert(art.status === 'candidate' && art.review === 'pending', 'Unexpected art review status');
  const images = new Map(art.assets.map(entry => [entry.id, entry]));
  assert(images.size === art.assets.length, 'Duplicate art ID');
  const missing = [];
  let verifiedFiles = 0;
  for (const entry of art.assets) {
    assert(art.asset_provenance[entry.id]?.license, 'Missing art provenance');
    for (const record of [entry.png, entry.svg]) {
      if (optionalDelivery(artRoot, record.path, record.sha256)) verifiedFiles++;
      else missing.push(record.path);
    }
  }
  for (const entry of prior.assets) {
    const next = images.get(entry.id);
    assert(next?.png.sha256 === entry.png.sha256 && next.svg.sha256 === entry.svg.sha256,
      'Baseline art changed: ' + entry.id);
  }
  console.log(JSON.stringify({artManifest: sha256(artPath), assets: images.size,
    matchingBaselineRecords: prior.assets.length, verifiedFiles, missingFiles: missing, review: art.review}));
} else console.log(JSON.stringify({missing: ['014 art manifest']}));

for (const locale of locales) {
  const {takes, total_samples: totalSamples} = voice.locales[locale];
  assert(takes.map(take => take.id).join() === beats.join(), 'Unexpected take order');
  assert(takes.reduce((sum, take) => sum + take.samples, 0) === totalSamples, 'Wrong voice total');
  const frozen = setup.locales[locale];
  const originals = [];
  let frame = 0;
  const timing = takes.map(take => {
    assert(take.path === locale + '/' + take.id + '.wav' && take.length_scale === 1 &&
      typeof take.text === 'string' && take.text.trim(), 'Unexpected take metadata');
    const pcm = wav(asset(voiceRoot, take.path, take.sha256), true);
    assert(pcm.length === take.samples * 2, 'Sample count mismatch: ' + take.path);
    let first = 0, end = take.samples;
    while (first < end && pcm.readInt16LE(first * 2) === 0) first++;
    while (end > first && pcm.readInt16LE((end - 1) * 2) === 0) end--;
    assert(first < end && first === take.nonzero_interval[0] &&
      end === take.nonzero_interval[1], 'Unexpected external zero samples');
    if (take.id === 'setup') {
      asset(setupRoot, 'voice-' + locale + '.wav', frozen.wav.sha256);
      assert(take.sha256 === frozen.wav.sha256 && take.text === frozen.text &&
        take.source === 'frozen-012', 'Setup differs from 012');
    }
    if (take.id === 'escalada') {
      assert(!/1932|mil novecentos|nineteen thirty/i.test(take.text), 'Repeated year');
    }
    const start = frame;
    frame += Math.ceil(take.samples / samplesPerFrame) + (take.id === 'button' ? 18 : 12);
    const padding = (frame - start) * samplesPerFrame - take.samples;
    originals.push(pcm, Buffer.alloc(padding * 2));
    return {id: take.id, start, end: frame, sampleStart: start * samplesPerFrame,
      samples: take.samples, leadingZero: first, trailingZero: take.samples - end, padding, sha256: take.sha256};
  });
  assert(frame >= 35 * 30 && frame <= 55 * 30, 'Outside Compact duration');
  console.log(JSON.stringify({locale, timing, frames: frame, seconds: frame / 30}));

  const audioRoot = join(audio, 'episode-batch-014-audio', locale);
  const narration = join(audioRoot, 'narration.wav');
  const mix = join(audioRoot, 'mix.wav');
  const missing = [];
  if (existsSync(join(audioRoot, 'manifest.json'))) verifyAudioPackage(audioRoot, locale, timing, takes, frame);
  else missing.push('audio manifest and captions');
  if (existsSync(narration)) {
    assert(wav(narration, true).equals(Buffer.concat(originals)), 'Narration differs from frozen beats and zero padding');
  } else missing.push('narration.wav');
  if (existsSync(mix)) {
    // FFmpeg reports sample frames per channel independently of channel count.
    const duration = run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries',
      'stream=duration_ts,time_base,sample_rate', '-of', 'json', mix]);
    const {streams: [stream]} = JSON.parse(duration);
    assert(stream?.time_base === '1/48000' && Number(stream.duration_ts) === frame * samplesPerFrame &&
      wav(mix).length > 0, 'Mix does not match episode sample grid');
  } else missing.push('mix.wav');
  verifyEdition015(locale, timing, takes, frame, optionalDelivery(audioRoot, 'mix.wav'));
  for (const [variant, episode, output] of [
    ['voice-only', join(source, 'tools/episode-batch-014', locale), join(render, 'render-batch-014')],
    ['candidate-mix', join(render, 'render-batch-014/mix/timeline-' + locale), join(render, 'render-batch-014/mix')],
  ]) {
    const timeline = optionalDelivery(episode, 'timeline.json');
    const video = optionalDelivery(output, 'episode-' + locale + '.mp4',
      variant === 'candidate-mix' ? mixHashes014[locale] : undefined);
    let timelineHash;
    if (timeline) {
      const doc = readJson(timeline);
      validateScene(doc, episode);
      assert(doc.locale === locale && doc.duration_frames === frame &&
        doc.fps.numerator === 30 && doc.fps.denominator === 1, 'Timeline does not match locale grid');
      assert(doc.scenes.length === timing.length, 'Wrong timeline beat count');
      for (const [index, beat] of timing.entries()) {
        const scene = doc.scenes[index];
        assert(scene.id === beat.id && scene.interval.start === beat.start && scene.interval.end === beat.end,
          'Timeline cut differs from beat: ' + beat.id);
      }
      const track = doc.audio[0];
      assert(doc.audio.length === 1 && track.interval.start === 0 && track.interval.end === frame &&
        track.source_start === 0 && track.gain === 1, 'Expected one full-length episode audio cue');
      const entry = doc.assets.find(item => item.id === track.asset);
      const stagedAudio = asset(episode, entry.path, entry.sha256);
      assert(variant === 'candidate-mix' ? existsSync(mix) && sha256(mix) === entry.sha256 :
        wav(stagedAudio, true).equals(Buffer.concat(originals)),
        'Episode track differs from frozen narration and available mix');
      verifyCaptionText(doc, episode, timing, takes);
      timelineHash = sha256(timeline);
      console.log(JSON.stringify({locale, variant, timelineSha256: timelineHash, captions: doc.captions.length,
        shots: doc.scenes.reduce((count, beat) => count + beat.shots.length, 0), audioSha256: entry.sha256}));
    } else missing.push(variant + ' timeline');
    if (video) {
      const result = verifyRender(video, frame, variant === 'candidate-mix');
      const qa = optionalDelivery(output, 'episode-' + locale + '.mp4.qa.json');
      if (qa && timelineHash) {
        const evidence = readJson(qa);
        assert(evidence.locale === locale && evidence.sha256 === result.sha256 &&
          evidence.voice_manifest_sha256 === sha256(voicePath) &&
          evidence.decoded_audio_samples === frame * samplesPerFrame && evidence.review === 'pending' &&
          evidence.audio_kind === variant, 'Render provenance differs from timeline or frozen voice');
        if (evidence.timeline_sha256 !== timelineHash) {
          missing.push(variant + ' exact render timeline');
          console.log(JSON.stringify({locale, variant, auditedTimelineSha256: timelineHash,
            renderTimelineSha256: evidence.timeline_sha256, provenance: 'timeline mismatch'}));
        }
      } else missing.push(variant + ' render provenance');
      console.log(JSON.stringify({locale, variant, episode: result}));
    } else missing.push(variant + ' episode MP4');
  }
  console.log(JSON.stringify({locale, missing, editorialReview: 'pending'}));
}

const scene = join(source, 'tools/scene-batch-013/pt-BR-mix-review-v2');
const handoff = readJson(join(scene, 'handoff.json'));
assert(handoff.status === 'draft' && handoff.review === 'pending', 'Unexpected short scene review status');
const timeline = readJson(asset(scene, 'timeline.json', handoff.timeline_sha256));
const sound = readJson(asset(scene, 'audio-source-manifest.json', handoff.source_audio_manifest_sha256));
validateScene(timeline, scene);
const mix = timeline.assets.find(item => item.id === timeline.audio[0].asset);
assert(mix.sha256 === handoff.audio_mix_sha256 && mix.sha256 === sound.mix.sha256, 'Unlinked 013 mix');
const pcm = wav(asset(scene, mix.path, mix.sha256));
assert(pcm.length === sound.samples * 4, 'Incorrect 013 stereo mix length');
console.log(JSON.stringify({scene: '013 mix-review-v2', timeline: handoff.timeline_sha256,
  mix: mix.sha256, samples: sound.samples, captions: timeline.captions.map(cue => cue.interval),
  preview: verifyRender(join(render, 'render-batch-013/preview-pt-BR-mix-review-v2.mp4'), timeline.duration_frames)}));
