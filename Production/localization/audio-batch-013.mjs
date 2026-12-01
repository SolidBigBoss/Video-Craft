import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { atomicCandidate, json, outputRoot, pcmEnvelope } from './audio-batch-012.mjs';
import { decode, measure, safeRead, samples, wav } from './retro-audio.mjs';
import { ambience, foley, fps, frame, rate } from './retro-score.mjs';
import { digest } from './retro-voice.mjs';

const source = join(outputRoot, 'audio-batch-012-narration');
const destination = join(outputRoot, 'audio-batch-013');
const locale = 'pt-BR';
const sourceHash = '21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f';

function sources(ffmpeg) {
  const bytes = safeRead(join(source, 'manifest.json'));
  assert.equal(digest(bytes), sourceHash, 'Unexpected narration manifest');
  const manifest = JSON.parse(bytes);
  return Object.fromEntries([locale, 'en-US'].map(language => {
    const take = manifest.locales[language];
    const path = join(source, take.wav.path);
    const audio = safeRead(path);
    assert.equal(digest(audio), take.wav.sha256, 'Narration hash mismatch');
    const { timebase } = pcmEnvelope(audio);
    const pcm = decode(ffmpeg, path);
    assert.equal(timebase.sampleRate, rate);
    assert.equal(timebase.durationSamples, take.samples);
    assert.equal(pcm.length, take.samples * 2);
    return [language, { take, audio, pcm }];
  }));
}

function timecode(sample) {
  const ms = Math.round(sample * 1000 / rate);
  return '00:00:' + String(Math.floor(ms / 1000)).padStart(2, '0')
    + ',' + String(ms % 1000).padStart(3, '0');
}

function subtitles({ captions }) {
  return Buffer.from(captions.map(({ start, end, label }, i) =>
    `${i + 1}\n${timecode(start)} --> ${timecode(end)}\n${label}\n`).join('\n'));
}

export function voiceHandoff(take) {
  const labels = [
    'Em mil novecentos e trinta e dois,',
    'agricultores do oeste da Austrália',
    'viram emus aparecer nas plantações de trigo.',
  ];
  assert.equal(labels.join(' '), take.text, 'Unexpected transcription');
  const cuts = [Math.round(1.85 * rate), Math.round(3.55 * rate)];
  const starts = [13617, ...cuts];
  const ends = [...cuts, 281347];
  assert(ends.at(-1) <= take.samples);
  return { locale, path: take.wav.path, sha256: take.wav.sha256,
    origin: 'Piper · Faber · take congelado AUDIO-BATCH-012 · ' + take.source,
    license: take.license, cuts,
    captions: labels.map((label, index) => ({ start: starts[index], end: ends[index], label })),
    caption_timing: 'Estimativa editorial; limites externos por limiar de sinal, com escuta pendente.',
    sample_rate: rate, samples: take.samples, source_manifest_sha256: sourceHash };
}

function buildVoice(inputs) {
  const { take, audio } = inputs[locale];
  const metadata = voiceHandoff(take);
  atomicCandidate(destination, root => {
    const directory = join(root, 'voice-pt-BR');
    mkdirSync(directory);
    writeFileSync(join(directory, metadata.path), audio, { flag: 'wx' });
    writeFileSync(join(directory, 'captions.srt'), subtitles(metadata), { flag: 'wx' });
    writeFileSync(join(directory, 'manifest.json'), json(metadata), { flag: 'wx' });
  });
}

export function compose(voice) {
  const wind = ambience(voice.length).map(value => value * .24);
  const steps = new Float64Array(voice.length);
  const cues = [62, 69].map(onset_frame =>
    ({ onset_frame, peak_frame: onset_frame + 2, duration_frames: 6, asset: 'step' }));
  for (const cue of cues) {
    const offset = cue.onset_frame * frame;
    assert(offset + cue.duration_frames * frame <= voice.length, 'Foley exceeds take');
    foley(cue).forEach((value, i) => { steps[offset + i] += .06 * value; });
  }
  const voiceGainDb = -2;
  const gain = 10 ** (voiceGainDb / 20);
  const mix = voice.map((value, i) => gain * value + wind[i] + steps[i]);
  return { wind, steps, mix, cues, voiceGainDb };
}

function buildMix(inputs, ffmpeg) {
  const { pcm, audio, take } = inputs[locale];
  const handoff = join(destination, 'voice-pt-BR');
  const metadata = voiceHandoff(take);
  const srt = subtitles(metadata);
  assert.equal(realpathSync(destination), destination);
  assert.deepEqual(safeRead(join(handoff, take.wav.path)), audio, 'Handoff WAV differs');
  assert.deepEqual(safeRead(join(handoff, 'manifest.json')), json(metadata));
  assert.deepEqual(safeRead(join(handoff, 'captions.srt')), srt);
  const output = join(destination, 'mix-pt-BR');
  assert(!existsSync(output), 'Candidate already exists');
  const staging = mkdtempSync(join(destination, '.mix-'));
  try {
    const { wind, steps, mix, cues, voiceGainDb } = compose(samples(pcm));
    const rights = 'Síntese original para Video Craft. Direitos reservados ao projeto.';
    function render(path, track, origin) {
      const file = join(staging, path);
      wav(file, track);
      const stats = measure(ffmpeg, file);
      assert.equal(stats.seconds, pcm.length / (2 * rate));
      return { path, origin, license: rights, sha256: digest(safeRead(file)), ...stats };
    }
    const ambienceTrack = render('ambience.wav', wind, 'Vento rural · ruído filtrado da biblioteca retro-score');
    const foleyTrack = render('foley.wav', steps, 'Dois passos em solo seco · síntese retro-score');
    const master = render('mix.wav', mix, 'Montagem 013 · voz Piper/Faber, vento e dois passos sintetizados');
    master.license = rights + ' Voz: ' + take.license;
    const mixManifest = { schema_version: 1, status: 'candidate', review: 'pending', locale,
      sample_rate: rate, samples: take.samples, fps,
      narration: { directory: '../voice-pt-BR', path: take.wav.path, sha256: take.wav.sha256,
        gain_db: voiceGainDb, start_sample: 0, end_sample_exclusive: take.samples,
        origin: metadata.origin, license: take.license },
      captions: { directory: '../voice-pt-BR', path: 'captions.srt',
        sha256: digest(srt) },
      ambience: ambienceTrack, foley: { ...foleyTrack, cues }, mix: master,
      score: 'Ausência intencional de trilha musical para manter o foco na fala e no campo.' };
    writeFileSync(join(staging, 'manifest.json'), json(mixManifest), { flag: 'wx' });
    renameSync(staging, output);
  } finally {
    if (existsSync(staging)) rmSync(staging, { recursive: true });
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [mode, ffmpeg] = process.argv.slice(2);
    assert(['handoff', 'mix'].includes(mode) && ffmpeg && process.argv.length === 4,
      'Usage: audio-batch-013.mjs handoff|mix FFMPEG');
    const inputs = sources(ffmpeg);
    if (mode === 'handoff') buildVoice(inputs);
    else buildMix(inputs, ffmpeg);
    console.log(JSON.stringify({ mode, verified_samples: Object.fromEntries(
      Object.entries(inputs).map(([language, { take }]) => [language, take.samples])) }));
  } catch (error) {
    console.error(error.code && typeof error.code === 'string' && error.code !== 'ERR_ASSERTION'
      ? error.code : error.message);
    process.exitCode = 1;
  }
}
