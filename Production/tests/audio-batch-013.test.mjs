import assert from 'node:assert/strict';
import test from 'node:test';
import { compose, voiceHandoff } from '../localization/audio-batch-013.mjs';
import { frame } from '../localization/retro-score.mjs';

test('historical captions preserve the frozen text and fit the sample clock', () => {
  const text = 'Em mil novecentos e trinta e dois, agricultores do oeste da Austrália viram emus aparecer nas plantações de trigo.';
  const take = { text, samples: 293686, wav: { path: 'voice-pt-BR.wav' } };
  const { cuts, captions, caption_timing } = voiceHandoff(take);
  assert.equal(captions.map(cue => cue.label).join(' '), text);
  assert.deepEqual(cuts, [captions[1].start, captions[2].start]);
  assert(captions.every(({ start, end, label }, i) =>
    start >= (captions[i - 1]?.end ?? 0) && end > start && end <= take.samples && label.length <= 90));
  assert.match(caption_timing, /Estimativa editorial/);
  assert.throws(() => voiceHandoff({ ...take, text: 'Alterado' }), /Unexpected transcription/);
  assert.throws(() => voiceHandoff({ ...take, samples: 200000 }));
});

test('mix keeps narration at its original sample offsets with a fixed gain', () => {
  const voice = new Float64Array(293686);
  voice[1000] = .9;
  voice[150000] = -.9;
  const { wind, steps, mix, cues, voiceGainDb } = compose(voice);
  const gain = 10 ** (voiceGainDb / 20);
  assert.equal(mix.length, voice.length);
  for (const offset of [0, 1000, 62 * frame + 1, 150000, voice.length - 1]) {
    assert.equal(mix[offset], gain * voice[offset] + wind[offset] + steps[offset]);
  }
  assert(steps.some(value => value !== 0));
  assert(!steps.subarray(0, cues[0].onset_frame * frame).some(Boolean));
  assert(!steps.subarray(75 * frame).some(Boolean));
  assert(mix.every(value => Math.abs(value) < 1));
  assert.throws(() => compose(voice.subarray(0, frame)), /Foley exceeds take/);
});
