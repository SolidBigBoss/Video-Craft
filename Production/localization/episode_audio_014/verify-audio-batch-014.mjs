import assert from 'node:assert/strict';
import { join } from 'node:path';
import { outputRoot } from '../audio-batch-012.mjs';
import { decode, ff, measure, safeRead } from '../retro-audio.mjs';
import { digest } from '../retro-voice.mjs';

const [executable, mixName = 'episode-batch-014-audio',
  handoffName = 'episode-batch-014-audio-handoff'] = process.argv.slice(2);
const replayName = /^episode-batch-014-audio(?:-[a-z0-9]+)*$/;
assert(executable && process.argv.length <= 5 && replayName.test(handoffName) &&
  (replayName.test(mixName) || mixName === 'episode-batch-015-audio'),
  'Usage: node verify-audio-batch-014.mjs FFMPEG [MIX_DIRECTORY [HANDOFF_DIRECTORY]]');
const read = path => JSON.parse(safeRead(path));
const frozen = join(outputRoot, 'episode-batch-014-voices');
const input = read(join(frozen, 'manifest.json'));
const root = join(outputRoot, mixName);
for (const [locale, voice] of Object.entries(input.locales)) {
  const dir = join(root, locale);
  const m = read(join(dir, 'manifest.json'));
  assert.match(locale, /^(pt-BR|en-US)$/);
  const early = join(outputRoot, handoffName, locale);
  const handoff = read(join(early, 'manifest.json'));
  assert.equal(m.status, 'candidate');
  assert.equal(m.independent_qa, 'pending');
  assert.equal(digest(safeRead(join(frozen, 'manifest.json'))), m.voice_manifest_sha256);
  assert.deepEqual(m.beats, handoff.beats);
  assert.deepEqual(m.captions, handoff.captions);
  assert.deepEqual(m.narration, handoff.narration);
  const asset = ({ path, sha256 }) => {
    assert.match(path, /^[a-z]+\.(wav|json|srt)$/);
    const file = join(dir, path);
    assert.equal(digest(safeRead(file)), sha256);
    return file;
  };
  const narration = decode(executable, asset(m.narration));
  assert.equal(narration.length, m.samples * 2);
  const captions = read(asset(m.captions.json)).cues;
  const srt = safeRead(asset(m.captions.srt)).toString();
  assert.equal(srt.trim().split('\n\n').length, captions.length);
  for (const [index, block] of srt.trim().split('\n\n').entries())
    assert.equal(block.split('\n')[2], captions[index].text);
  let start = 0;
  for (const [i, beat] of m.beats.entries()) {
    const take = voice.takes[i];
    const end = start + (Math.ceil(take.samples / 1600) + (i === 5 ? 18 : 12)) * 1600;
    assert.equal(beat.id, take.id);
    assert.equal(beat.start_sample, start);
    assert.equal(beat.end_sample_exclusive, end);
    assert.equal(beat.start_frame, start / 1600);
    assert.equal(beat.end_frame_exclusive, end / 1600);
    assert.equal(beat.voice_end_sample_exclusive, start + take.samples);
    const file = join(frozen, locale, take.id + '.wav');
    assert.equal(digest(safeRead(file)), take.sha256);
    assert(narration.subarray(start * 2, (start + take.samples) * 2).equals(decode(executable, file)));
    assert(narration.subarray((start + take.samples) * 2, end * 2).every(byte => byte === 0));
    const cues = captions.filter(cue => cue.beat === beat.id);
    assert(cues.length >= 2);
    assert.equal(cues.map(cue => cue.text).join(' '), take.text);
    assert.equal(cues[0].start_sample, start + beat.measured_leading_samples);
    assert.equal(cues.at(-1).end_sample_exclusive, start + take.samples - beat.measured_trailing_samples);
    assert(cues.every((cue, index) => cue.start_sample < cue.end_sample_exclusive &&
      (!index || cue.start_sample === cues[index-1].end_sample_exclusive)));
    start = end;
  }
  assert.equal(start, m.samples);
  assert.equal(m.frames * 1600, m.samples);
  const mix = asset(m.mix);
  const { seconds, lufs, dbtp } = measure(executable, mix);
  assert.deepEqual({ seconds, lufs, dbtp }, { seconds: m.seconds, lufs: m.mix.lufs, dbtp: m.mix.dbtp });
  assert(lufs >= -16 && lufs <= -14 && dbtp <= -1);
  const stereo = file => ff(executable, '-v', 'error', '-i', file, '-f', 's16le', '-').stdout;
  const tracks = Object.values(m.stems).map(stem => stereo(asset(stem)));
  const master = stereo(mix);
  assert.equal(master.length, m.samples * 4);
  for (const track of tracks) assert.equal(track.length, master.length);
  let maxDelta = 0;
  for (let i = 0; i < master.length; i += 2) {
    let sum = 0;
    for (const track of tracks) sum += track.readInt16LE(i);
    maxDelta = Math.max(maxDelta, Math.abs(sum - master.readInt16LE(i)));
  }
  assert(maxDelta <= 2, 'Stems must reconstruct master within PCM rounding');
  for (const cue of m.sound_design.cues) {
    const beat = m.beats.find(beat => beat.id === cue.beat);
    assert(cue.start_sample >= beat.voice_end_sample_exclusive);
    assert(cue.end_sample_exclusive <= beat.end_sample_exclusive);
  }
  console.log(JSON.stringify({ locale, verified_beats: m.beats.length, captions: captions.length,
    seconds, frames: m.frames, lufs, dbtp, stem_sum_max_error_pcm16: maxDelta }));
}
