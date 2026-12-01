import assert from 'node:assert/strict';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { atomicCandidate, json, outputRoot, pcmEnvelope } from '../audio-batch-012.mjs';
import { decode, measure, safeRead, samples, wav } from '../retro-audio.mjs';
import { ambience, foley, fps, frame, note, rate } from '../retro-score.mjs';
import { digest } from '../retro-voice.mjs';

const source = join(outputRoot, 'episode-batch-014-voices');
const previous = join(outputRoot, 'audio-batch-012-narration');
const frozenHash = '7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e';
const ids = ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button'];
const splits = {
  'pt-BR': [
    ['Como uma lavoura de trigo'],
    ['Em mil novecentos e trinta e dois,', 'agricultores do oeste da Austrália'],
    ['As aves danificavam as plantações.'],
    ['Quando as aves se espalhavam,', 'o trabalho ficava mais difícil.', 'Os agricultores pediram ajuda de novo,'],
    ['A segunda tentativa teve mais resultado.', 'Mesmo assim, a operação acabou.', 'Foi essa campanha de controle'],
    ['O nome ficou.'],
  ],
  'en-US': [
    ['How did a wheat field'],
    ['In nineteen thirty-two,', 'farmers in Western Australia', 'faced an unusual problem in their wheat fields:'],
    ['The birds were damaging the crops.'],
    ['When the birds scattered,', 'the job got harder.', 'Farmers asked for help again,'],
    ['The second attempt did better.', 'Even so, the operation ended.', 'That effort to control the birds'],
    ['The name stuck.'],
  ],
};

function activity(pcm) {
  const block = 480;
  const active = [];
  for (let start = 0; start < pcm.length; start += block) {
    const end = Math.min(start + block, pcm.length);
    let power = 0;
    for (let i = start; i < end; i++) power += pcm[i] ** 2;
    if (Math.sqrt(power / (end - start)) >= .01) active.push([start, end]);
  }
  assert(active.length, 'No measurable speech activity');
  return [active[0][0], active.at(-1)[1]];
}

function captionsFor(text, prefixes, onset, end) {
  let remaining = text;
  const labels = prefixes.map(prefix => {
    assert(remaining.startsWith(prefix + ' '), 'Unexpected caption wording');
    remaining = remaining.slice(prefix.length + 1);
    return prefix;
  });
  labels.push(remaining);
  const weight = label => Array.from(label.replace(/[^\p{L}\p{N}]/gu, '')).length;
  const total = labels.reduce((sum, label) => sum + weight(label), 0);
  let start = onset;
  let consumed = 0;
  return labels.map(label => {
    consumed += weight(label);
    const next = onset + Math.round((end - onset) * consumed / total);
    const cue = { start_sample: start, end_sample_exclusive: next, text: label };
    start = next;
    return cue;
  });
}

function prepare(executable) {
  const input = safeRead(join(source, 'manifest.json'));
  assert.equal(digest(input), frozenHash, 'Unexpected frozen voice manifest');
  const manifest = JSON.parse(input);
  const original = safeRead(join(previous, 'manifest.json'));
  assert.equal(digest(original), manifest.setup_manifest_sha256, 'Unexpected 012 manifest');
  const originalLocales = JSON.parse(original).locales;
  return Object.entries(splits).map(([locale, phrases]) => {
    const { takes, total_samples, ...voice } = manifest.locales[locale];
    assert.deepEqual(takes.map(take => take.id), ids);
    assert.equal(takes.reduce((sum, take) => sum + take.samples, 0), total_samples);
    let offset = 0;
    const tracks = [];
    const captions = [];
    const beats = takes.map(({ id, path, text, sha256, samples: count, nonzero_interval }, i) => {
      assert.equal(path, locale + '/' + id + '.wav');
      const file = join(source, locale, id + '.wav');
      const bytes = safeRead(file);
      assert.equal(digest(bytes), sha256, 'Voice hash mismatch');
      if (id === 'setup') {
        assert.equal(sha256, originalLocales[locale].wav.sha256);
        assert.equal(text, originalLocales[locale].text);
      }
      const envelope = pcmEnvelope(bytes);
      assert.deepEqual([envelope.timebase.sampleRate, envelope.timebase.durationSamples,
        envelope.first, envelope.end], [rate, count, ...nonzero_interval]);
      const raw = decode(executable, file);
      assert.equal(raw.length, count * 2);
      const pcm = samples(raw);
      const [first, last] = activity(pcm);
      const paddingFrames = id === 'button' ? 18 : 12;
      const length = (Math.ceil(count / frame) + paddingFrames) * frame;
      const end = offset + length;
      const beat = { id, start_frame: offset / frame, end_frame_exclusive: end / frame,
        start_sample: offset, end_sample_exclusive: end, voice_end_sample_exclusive: offset + count,
        source_sha256: sha256, source_samples: count, zero_padding_samples: length - count,
        nonzero_interval, activity_interval_relative: [first, last],
        measured_leading_samples: first, measured_trailing_samples: count - last };
      tracks.push({ offset, raw, pcm });
      captions.push(...captionsFor(text, phrases[i], offset + first, offset + last).map(cue => ({ beat: id, ...cue })));
      offset = end;
      return beat;
    });
    assert(offset >= 35 * rate && offset <= 55 * rate);
    return { tracks, captions, metadata: { schema_version: 1, locale, status: 'candidate', review: 'pending',
      independent_qa: 'pending', picture_sync: 'pending', sample_rate: rate, fps, samples_per_frame: frame,
      samples: offset, frames: offset / frame, seconds: offset / rate, interval_end: 'exclusive',
      voice_manifest_sha256: frozenHash, setup_manifest_sha256: manifest.setup_manifest_sha256, voice, beats } };
  });
}

function timecode(sample) {
  const ms = Math.round(sample * 1000 / rate);
  return [0, Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
    .map(unit => String(unit).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

function deliver(root, { tracks, captions, metadata }, executable, render) {
  const directory = join(root, metadata.locale);
  mkdirSync(directory);
  const save = (path, bytes) => {
    writeFileSync(join(directory, path), bytes, { flag: 'wx' });
    return { path, sha256: digest(bytes) };
  };
  const captionJson = save('captions.json', json({ sample_rate: rate, interval_end: 'exclusive',
    method: 'Editorial phrase splits with letter-weighted interior times. External bounds measured in 10 ms RMS windows at -40 dBFS.',
    review: 'pending', cues: captions }));
  const srt = save('captions.srt', Buffer.from(captions.map((cue, index) =>
    `${index + 1}\n${timecode(cue.start_sample)} --> ${timecode(cue.end_sample_exclusive)}\n${cue.text}\n`).join('\n')));
  // Copy the decoded s16 samples verbatim, including low-level tails.
  const pcm = Buffer.alloc(metadata.samples * 2);
  for (const track of tracks) track.raw.copy(pcm, track.offset * 2);
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  const narration = save('narration.wav', Buffer.concat([header, pcm]));
  assert(decode(executable, join(directory, narration.path)).equals(pcm), 'Narration PCM changed');
  const mix = render ? renderMix(directory, executable, samples(pcm), metadata) : {};
  save('manifest.json', json({ ...metadata, stage: render ? 'mixed' : 'timing_handoff',
    narration, captions: { json: captionJson, srt }, ...mix }));
}

function renderMix(directory, executable, voice, metadata) {
  const music = new Float64Array(voice.length);
  const wind = ambience(voice.length);
  const effects = new Float64Array(voice.length);
  const cues = [];
  const chords = [[48, 60, 63, 67], [45, 57, 60, 64], [41, 57, 60, 65],
    [43, 55, 59, 65], [48, 60, 64, 67], [48, 55, 60, 64]];
  for (const [index, beat] of metadata.beats.entries()) {
    const start = beat.start_sample / rate;
    const end = beat.end_sample_exclusive / rate;
    const [bass, ...chord] = chords[index];
    const pulse = [.70, .74, .61, .58, .77, .92][index];
    for (let tick = 0; start + tick * pulse + .48 < end; tick++) {
      const at = start + tick * pulse;
      note(music, at, .41, bass + (tick % 2) * 7, 'piano', .045);
      for (const midi of chord) note(music, at + .24, .22, midi, 'piano', .015);
      if (tick % 4 === 2) note(music, at, .42, chord[2] + 12, 'clarinet', .023);
    }
    if (!['hook', 'escalada', 'virada', 'button'].includes(beat.id)) continue;
    // Broad scene textures live in the cut reserve, independent of action frames.
    const from = Math.ceil(beat.voice_end_sample_exclusive / frame) + 1;
    const action = { hook: 'wheat at the fence', escalada: 'dry crop edge',
      virada: 'movement through dry vegetation', button: 'return to the open field' }[beat.id];
    const length = beat.id === 'virada' ? 9 : 8;
    assert(from + length <= beat.end_frame_exclusive);
    const offset = from * frame;
    if (beat.id === 'virada') {
      const step = foley({ asset: 'step', onset_frame: from, peak_frame: from + 2, duration_frames: length });
      step.forEach((sample, i) => { effects[offset + i] = sample * .020; });
    }
    for (let i = 0; i < length * frame; i++) {
      const progress = i / (length * frame);
      const envelope = Math.sin(Math.PI * progress) ** 2;
      const flutter = .65 + .35 * Math.sin(2 * Math.PI * i / rate * (index + 12));
      effects[offset + i] += (wind[offset + i] - wind[offset + i - 1]) * 4 * envelope * flutter;
    }
    cues.push({ beat: beat.id, action, start_sample: offset,
      end_sample_exclusive: offset + length * frame, picture_sync: 'pending' });
  }

  const attack = Math.exp(-1 / (.008 * rate));
  const release = Math.exp(-1 / (.21 * rate));
  let envelope = 0;
  const dialogue = voice.map((sample, i) => {
    const magnitude = Math.abs(sample);
    const alpha = magnitude > envelope ? attack : release;
    envelope = alpha * envelope + (1 - alpha) * magnitude;
    const presence = Math.min(1, envelope / .055);
    const fade = Math.min(1, i / (rate * .15), (voice.length - 1 - i) / (rate * .38));
    music[i] *= fade * (1 - .73 * presence);
    wind[i] *= fade * .74 * (1 - .34 * presence);
    effects[i] *= fade * (1 - .50 * presence);
    // Soft, symmetric dialogue peak compression without timing shifts.
    return .54 * Math.tanh(sample / .54);
  });
  const sum = dialogue.map((sample, i) => sample + music[i] + wind[i] + effects[i]);
  const file = name => join(directory, name);
  const sumFile = file('pre-master.wav');
  wav(sumFile, sum);
  const before = measure(executable, sumFile, Infinity);
  const gainDb = Math.min(-15.5 - before.lufs, -1.12 - before.dbtp);
  const gain = 10 ** (gainDb / 20);
  const stems = Object.fromEntries(Object.entries({ dialogue, music, ambience: wind, foley: effects }).map(([key, track]) => {
    const path = key + '.wav';
    wav(file(path), track.map(sample => sample * gain));
    assert.equal(decode(executable, file(path)).length, metadata.samples * 2);
    return [key, { path, sha256: digest(safeRead(file(path))) }];
  }));
  wav(file('mix.wav'), sum.map(sample => sample * gain));
  const metrics = measure(executable, file('mix.wav'));
  assert.equal(metrics.seconds, metadata.seconds);
  assert(metrics.lufs >= -16 && metrics.lufs <= -14, 'Outside integrated loudness range');
  unlinkSync(sumFile);
  return {
    mix: { path: 'mix.wav', sha256: digest(safeRead(file('mix.wav'))), ...metrics }, stems,
    sound_design: { cues, master_gain_db: gainDb, premaster: before,
      dialogue: 'Soft tanh peak compression at 0.54 linear amplitude',
      ducking: 'Dialogue envelope, 8 ms attack and 210 ms release, with maximum linear reductions of 73% music, 34% wind and 50% Foley',
      credits: 'Video Craft, original additive piano and clarinet arrangement, synthesized rural wind, wheat rustle and dry-step Foley using retro-score. Project rights reserved.' },
  };
}

const [mode, executable, candidate = mode === 'mix'
  ? 'episode-batch-014-audio' : 'episode-batch-014-audio-handoff'] = process.argv.slice(2);
assert(['handoff', 'mix'].includes(mode) && executable && process.argv.length <= 5 &&
  /^episode-batch-014-audio(?:-[a-z0-9]+)*$/.test(candidate) &&
  (mode === 'mix' || candidate !== 'episode-batch-014-audio') &&
  (mode === 'handoff' || candidate !== 'episode-batch-014-audio-handoff'),
  'Usage: node audio-batch-014.mjs handoff|mix FFMPEG [episode-batch-014-audio-SUFFIX]');
const destination = resolve(outputRoot, candidate);
const inputs = prepare(executable);
atomicCandidate(destination, root => {
  for (const input of inputs) deliver(root, input, executable, mode === 'mix');
});
for (const { metadata: { locale, frames, samples: count, seconds } } of inputs)
  console.log(JSON.stringify({ mode, locale, frames, samples: count, seconds }));
