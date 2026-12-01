import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { wav } from '../localization/retro-audio.mjs';
import { digest } from '../localization/retro-voice.mjs';
import { shotCues } from '../localization/episode_audio_014/audio-batch-015.mjs';
import { distribution, loadMix, locales, roles } from '../localization/episode_audio_014/acoustics.mjs';

const frame = 1600;
const ids = ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button'];
const shots = { hook: 'field-question', escalada: 'field-edge', virada: 'rural-response', button: 'open-field' };

function fixture(t) {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'audio-015-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const frames = ids.length * 3;
  const count = frames * frame;
  const beats = ids.map((id, index) => {
    const start = index * 3 * frame;
    return { id, start_frame: index * 3, end_frame_exclusive: (index + 1) * 3,
      start_sample: start, end_sample_exclusive: start + 3 * frame,
      voice_end_sample_exclusive: start + 480, activity_interval_relative: [0, 480] };
  });
  const voice = Float64Array.from({ length: count }, (_, i) => i % (3 * frame) < 480 ? .125 : 0);
  const music = new Float64Array(count).fill(.03125);
  const silence = new Float64Array(count);
  const asset = (name, bytes) => {
    writeFileSync(join(directory, name), bytes);
    return { path: name, sha256: digest(bytes) };
  };
  const track = (name, data) => {
    wav(join(directory, name), data);
    return { path: name, sha256: digest(readFileSync(join(directory, name))) };
  };
  const dialogue = track('dialogue.wav', voice);
  const stereo = readFileSync(join(directory, dialogue.path));
  const mono = Buffer.concat([stereo.subarray(0, 44), Buffer.alloc(count * 2)]);
  mono.writeUInt32LE(mono.length - 8, 4);
  mono.writeUInt16LE(1, 22);
  mono.writeUInt32LE(96000, 28);
  mono.writeUInt16LE(2, 32);
  mono.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) mono.writeInt16LE(stereo.readInt16LE(44 + i * 4), 44 + i * 2);
  const manifest = { schema_version: 1, stage: 'mixed', locale: 'pt-BR', sample_rate: 48000, fps: 30,
    samples_per_frame: frame, frames, samples: count, seconds: count / 48000, beats,
    stems: { dialogue, music: track('music.wav', music), ambience: track('ambience.wav', silence),
      foley: track('foley.wav', silence) },
    mix: track('mix.wav', voice.map((sample, i) => sample + music[i])),
    narration: asset('narration.wav', mono),
    captions: { json: asset('captions.json', '{}'), srt: asset('captions.srt', 'Áudio\n') },
    sound_design: { cues: beats.filter(beat => shots[beat.id]).map(beat => ({ beat: beat.id,
      start_sample: beat.start_sample + frame, end_sample_exclusive: beat.end_sample_exclusive })) } };
  const save = () => asset('manifest.json', JSON.stringify(manifest));
  save();
  const timeline = { locale: 'pt-BR', fps: { numerator: 30, denominator: 1 }, duration_frames: frames,
    audio: [{ asset: 'mix', interval: { start: 0, end: frames }, source_start: 0, gain: 1 }],
    assets: [{ id: 'mix', sha256: manifest.mix.sha256 }],
    scenes: beats.map(beat => ({ id: beat.id, interval: { start: beat.start_frame, end: beat.end_frame_exclusive },
      shots: [{ id: shots[beat.id], interval: { start: beat.start_frame + 1, end: beat.end_frame_exclusive } }] })) };
  return { directory, manifest, timeline, save };
}

test('measures segmented PCM energy and retains UTF-8 captions', t => {
  const { directory } = fixture(t);
  const input = loadMix(directory, 'pt-BR');
  const result = distribution(input);
  assert.equal(input.files['captions.srt'].toString(), 'Áudio\n');
  assert.equal(result.speech.seconds, .06);
  assert.equal(result.pause.seconds, .54);
  assert.equal(result.speech.dialogue_over_music_db, 12.04);
  assert.equal(result.pause.music_windows_above_minus_40_pct, 100);
  assert(result.beats.every(beat => beat.longest_pause_ms === 90));
});

test('rejects changed hashes, path traversal, and stale timeline or Foley intervals', t => {
  const { directory, manifest, timeline, save } = fixture(t);
  assert.deepEqual(shotCues(manifest, timeline).map(cue => cue.shot), Object.values(shots));
  timeline.assets[0].sha256 = 'stale';
  assert.throws(() => shotCues(manifest, timeline), /Timeline mix hash mismatch/);
  timeline.assets[0].sha256 = manifest.mix.sha256;
  timeline.scenes[0].shots[0].interval.start++;
  assert.throws(() => shotCues(manifest, timeline), /outside intended shot/);
  manifest.stems.music.path = '../music.wav';
  save();
  assert.throws(() => loadMix(directory, 'pt-BR'), /Unexpected asset path/);
  manifest.stems.music.path = 'music.wav';
  manifest.stems.music.sha256 = 'stale';
  save();
  assert.throws(() => loadMix(directory, 'pt-BR'), /Asset hash mismatch/);
});

const real = process.env.VC_AUDIO_015_ARTIFACTS;
test('real bilingual packages preserve the beat grid, dialogue, captions and narration', { skip: !real }, () => {
  for (const locale of locales) {
    const original = loadMix(resolve(real, 'episode-batch-014-audio', locale), locale);
    const candidate = loadMix(resolve(real, 'episode-batch-015-audio', locale), locale);
    assert.deepEqual(candidate.manifest.beats, original.manifest.beats);
    assert.equal(candidate.manifest.independent_qa, 'pending');
    assert.equal(candidate.manifest.source_mix_manifest_sha256, original.manifestHash);
    assert.deepEqual(candidate.files, original.files);
    for (const role of ['dialogue', 'ambience']) assert.deepEqual(candidate.stems[role], original.stems[role]);
    for (const role of roles) assert.equal(candidate.tracks[role].length, original.manifest.samples);
    const before = distribution(original);
    const after = distribution(candidate);
    assert(after.speech.rms_dbfs.music >= before.speech.rms_dbfs.music + 7);
    assert(after.beats.every(beat => beat.speech.dialogue_over_bed_db >= 18));
  }
});
