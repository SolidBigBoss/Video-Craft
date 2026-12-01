import assert from 'node:assert/strict';
import { join } from 'node:path';
import { safeRead } from '../retro-audio.mjs';
import { digest } from '../retro-voice.mjs';

export const roles = ['dialogue', 'music', 'ambience', 'foley'];
export const locales = ['pt-BR', 'en-US'];
const rate = 48000;
const frame = 1600;

export function pcm(bytes, channels, count) {
  assert.equal(bytes.length, 44 + count * channels * 2, 'Unexpected WAV length');
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(bytes.toString('ascii', 36, 40), 'data');
  assert.deepEqual([bytes.readUInt32LE(4), bytes.readUInt32LE(16), bytes.readUInt16LE(20),
    bytes.readUInt16LE(22), bytes.readUInt32LE(24), bytes.readUInt32LE(28),
    bytes.readUInt16LE(32), bytes.readUInt16LE(34), bytes.readUInt32LE(40)],
  [bytes.length - 8, 16, 1, channels, rate, rate * channels * 2, channels * 2, 16, bytes.length - 44]);
  return Float64Array.from({ length: count }, (_, i) => {
    const offset = 44 + i * channels * 2;
    const value = bytes.readInt16LE(offset);
    if (channels === 2) assert.equal(bytes.readInt16LE(offset + 2), value, 'Expected dual mono');
    return value / 32768;
  });
}

export function loadMix(directory, locale) {
  const bytes = safeRead(join(directory, 'manifest.json'));
  const manifest = JSON.parse(bytes);
  const { samples, frames, beats } = manifest;
  assert(locales.includes(locale));
  assert.equal(manifest.locale, locale);
  assert.equal(manifest.schema_version, 1);
  assert.equal(manifest.stage, 'mixed');
  assert.deepEqual([manifest.sample_rate, manifest.fps, manifest.samples_per_frame], [rate, 30, frame]);
  assert(Number.isSafeInteger(frames) && frames > 0);
  assert.equal(samples, frames * frame);
  assert.equal(manifest.seconds, samples / rate);
  let next = 0;
  assert.deepEqual(beats.map(beat => beat.id), ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button']);
  for (const beat of beats) {
    const { start_sample: start, end_sample_exclusive: end, voice_end_sample_exclusive: voiceEnd,
      activity_interval_relative: [onset, offset] } = beat;
    assert.deepEqual([start, start / frame, end / frame], [next, beat.start_frame, beat.end_frame_exclusive]);
    assert([start, end, voiceEnd, onset, offset].every(Number.isSafeInteger) &&
      start <= voiceEnd && voiceEnd <= end && end <= samples && onset >= 0 && onset < offset &&
      start + offset <= voiceEnd && start % frame === 0 && end % frame === 0, 'Invalid beat interval');
    next = end;
  }
  assert.equal(next, samples);
  function asset(record, name) {
    assert.equal(record.path, name, 'Unexpected asset path');
    const data = safeRead(join(directory, name));
    assert.equal(digest(data), record.sha256, 'Asset hash mismatch: ' + name);
    return data;
  }
  const stems = Object.fromEntries(roles.map(role => [role, asset(manifest.stems[role], role + '.wav')]));
  const tracks = Object.fromEntries(roles.map(role => [role, pcm(stems[role], 2, samples)]));
  const master = pcm(asset(manifest.mix, 'mix.wav'), 2, samples);
  const narration = asset(manifest.narration, 'narration.wav');
  const voice = pcm(narration, 1, samples);
  let maxError = 0;
  for (let i = 0; i < samples; i++) {
    const sum = roles.reduce((total, role) => total + tracks[role][i], 0);
    maxError = Math.max(maxError, Math.abs(master[i] - sum) * 32768);
  }
  assert(maxError <= 2, 'Stems do not reconstruct master');
  return { manifest, manifestHash: digest(bytes), tracks, voice, maxError, stems, files: {
    'narration.wav': narration,
    'captions.json': asset(manifest.captions.json, 'captions.json'),
    'captions.srt': asset(manifest.captions.srt, 'captions.srt'),
  } };
}

export function distribution({ manifest, tracks, voice }) {
  const db = power => power > 0 ? Number((10 * Math.log10(power)).toFixed(2)) : null;
  const terms = [...roles, 'bed'];
  const group = () => ({ samples: 0, music_above_minus_40: 0,
    energy: Object.fromEntries(terms.map(role => [role, 0])) });
  const overall = { speech: group(), pause: group() };
  const accumulate = (group, energy, count) => {
    group.samples += count;
    if (energy.music / count >= .0001) group.music_above_minus_40 += count;
    for (const role of terms) group.energy[role] += energy[role];
  };
  const summarize = ({ samples, energy, music_above_minus_40 }) => ({
    seconds: samples / rate,
    rms_dbfs: Object.fromEntries(terms.map(role => [role, db(energy[role] / samples)])),
    dialogue_over_music_db: energy.music > 0 ? db(energy.dialogue / energy.music) : null,
    dialogue_over_bed_db: energy.bed > 0 ? db(energy.dialogue / energy.bed) : null,
    music_windows_above_minus_40_pct: samples ? Number((100 * music_above_minus_40 / samples).toFixed(1)) : null,
  });
  const beats = manifest.beats.map(beat => {
    const local = { speech: group(), pause: group() };
    let pause = 0;
    let maxPause = 0;
    for (let start = beat.start_sample; start < beat.end_sample_exclusive; start += 480) {
      const end = Math.min(start + 480, beat.end_sample_exclusive);
      const energy = Object.fromEntries(terms.map(role => [role, 0]));
      let voiceEnergy = 0;
      for (let i = start; i < end; i++) {
        voiceEnergy += voice[i] ** 2;
        for (const role of roles) energy[role] += tracks[role][i] ** 2;
        energy.bed += (tracks.music[i] + tracks.ambience[i] + tracks.foley[i]) ** 2;
      }
      const count = end - start;
      const kind = voiceEnergy / count >= .0001 ? 'speech' : 'pause';
      pause = kind === 'pause' ? pause + count : 0;
      maxPause = Math.max(pause, maxPause);
      accumulate(local[kind], energy, count);
      accumulate(overall[kind], energy, count);
    }
    return { id: beat.id, longest_pause_ms: maxPause / 48,
      speech: summarize(local.speech), pause: summarize(local.pause) };
  });
  return { speech: summarize(overall.speech), pause: summarize(overall.pause), beats };
}
