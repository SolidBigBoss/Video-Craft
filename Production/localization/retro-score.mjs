// Original MIDI-note arrangements rendered with additive synthesis.
export const rate = 48000;
export const fps = 30;
export const frame = rate / fps;
export const duration = 10 * rate;
const tau = 2 * Math.PI;
const timbres = {
  piano: [1, .37, .18, .08],
  clarinet: [1, 0, .38, 0, .14],
  trumpet: [1, .63, .43, .23, .13],
  xylophone: [1, 0, 0, .42],
};

const arrangements = {
  ragtime: {
    beat: .55, offbeat: .5, lead: 'xylophone',
    chords: [[48, 60, 64, 67], [45, 60, 64, 69], [50, 62, 65, 69],
      [43, 59, 62, 65], [48, 60, 64, 67], [41, 60, 65, 69],
      [43, 59, 62, 65], [48, 60, 64, 67]],
    melody: [[76, 79, 75, 72], [null, 69, 72, 76], [77, 81, 76, 74],
      [null, 71, 74, 77], [76, 79, 84, 82], [81, null, 77, 72],
      [74, 77, 71, 74], [72, 67, 64, 72]],
  },
  swing: {
    beat: .57, offbeat: 2 / 3, lead: 'clarinet',
    chords: [[46, 58, 62, 65], [43, 58, 62, 67], [48, 60, 63, 67],
      [41, 57, 60, 63], [46, 58, 62, 65], [44, 58, 61, 65],
      [41, 57, 60, 63], [46, 58, 62, 65]],
    melody: [[null, 70, 73, 74], [77, 79, null, 74], [75, 72, 67, 70],
      [69, null, 72, 75], [74, 77, 82, 81], [80, 77, null, 73],
      [72, 75, 69, 65], [70, null, 74, 70]],
  },
};

export function note(track, start, length, midi, instrument, gain) {
  const offset = Math.round(start * rate);
  const count = Math.round(length * rate);
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const struck = ['piano', 'xylophone'].includes(instrument);
  for (let i = 0; i < count && offset + i < track.length; i++) {
    const t = i / rate;
    const envelope = Math.min(1, t / (struck ? .006 : .035), (length - t) / .045)
      * Math.exp(-t * (struck ? 5 : 1));
    const phase = tau * hz * t + (struck ? 0 : .16 * Math.sin(tau * 5 * t));
    const value = timbres[instrument].reduce((sum, weight, harmonic) =>
      sum + weight * Math.sin((harmonic + 1) * phase), 0);
    track[offset + i] += gain * envelope * value;
  }
}

export function score(style) {
  if (style === 'narrator') {
    const track = new Float64Array(2 * rate);
    [67, 73, 71, 64, 67].forEach((midi, i) =>
      note(track, i * .31, i === 4 ? .65 : .28, midi, 'clarinet', .19));
    note(track, 1.24, .64, 48, 'piano', .13);
    return track;
  }
  const track = new Float64Array(duration);
  const { beat, offbeat, lead, chords, melody } = arrangements[style];
  for (const [bar, [bass, ...chord]] of chords.entries()) {
    const start = bar * 2 * beat;
    for (const pulse of [0, 1]) {
      note(track, start + pulse * beat, beat * .82, bass + 7 * pulse, 'piano', .12);
      for (const midi of chord)
        note(track, start + (pulse + offbeat) * beat, beat * .32, midi, 'piano', .04);
    }
    melody[bar].forEach((midi, i) => {
      if (midi === null) return;
      const at = start + (Math.floor(i / 2) + (i % 2) * offbeat) * beat;
      const length = beat * (bar === 7 && i === 3 ? 1.3 : .42);
      note(track, at, length, midi, lead, .15);
      if (style === 'swing' && bar % 3 === 1)
        note(track, at, length, midi - 12, 'trumpet', .047);
    });
  }
  return track;
}

const effects = {
  boing: (t, phase) => Math.sin(phase + 2 * Math.exp(-9 * t) * Math.sin(tau * 15 * t)),
  glissando: (t, phase) => Math.sin(phase) + .23 * Math.sin(2 * phase),
  step: (t, phase, noise) => .72 * Math.sin(phase) + .28 * noise,
  surprise: (t, phase, noise) => .62 * Math.sin(phase) + .2 * Math.sin(1.48 * phase) + .18 * noise,
  idea: (t, phase) => Math.sin(phase) + .34 * Math.sin(3.98 * phase),
};
const sweeps = { boing: [330, -360], glissando: [390, 1380], step: [88, -110],
  surprise: [580, -920], idea: [987.77, 0] };
export const cues = [
  ['spring', 'boing', 25, 32, 23, 'Saltar após antecipação'],
  ['slide', 'glissando', 66, 77, 26, 'Escorregar e recuperar o equilíbrio'],
  ['foot-left', 'step', 105, 107, 9, 'Apoiar o pé esquerdo'],
  ['foot-right', 'step', 117, 119, 9, 'Apoiar o pé direito'],
  ['take', 'surprise', 146, 150, 16, 'Recuar com olhos arregalados'],
  ['lightbulb', 'idea', 186, 190, 28, 'Erguer o dedo ao ter uma ideia'],
  ['emu', 'emu-grunt', 232, 240, 18, 'Abrir o bico e grunhir'],
].map(([id, asset, onset_frame, peak_frame, duration_frames, action]) =>
  ({ id, asset, onset_frame, peak_frame, duration_frames, action }));

export function validateCues(list) {
  const ids = new Set();
  for (const cue of list) {
    const { id, asset, onset_frame: start, peak_frame: peak, duration_frames: length, action } = cue;
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id)
        || !(Object.hasOwn(effects, asset) || asset === 'emu-grunt')
        || ![start, peak, length].every(Number.isInteger) || start < 0
        || peak <= start || peak >= start + length || start + length > duration / frame
        || typeof action !== 'string' || !action.trim()) throw new Error('Invalid Foley cue');
    ids.add(id);
  }
}

function noiseGenerator() {
  let seed = 1932;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 31 - 1;
  };
}

export function foley(cue) {
  const count = cue.duration_frames * frame;
  const peak = (cue.peak_frame - cue.onset_frame) * frame;
  const [hz, glide] = sweeps[cue.asset];
  const noise = noiseGenerator();
  return Float64Array.from({ length: count }, (_, i) => {
    const t = i / rate;
    const progress = i <= peak ? i / peak : (count - i) / (count - peak);
    const envelope = Math.sin(progress * Math.PI / 2) ** 4;
    return .30 * envelope * effects[cue.asset](t, tau * t * (hz + glide * t / 2), noise());
  });
}

export function ambience(length = duration) {
  const noise = noiseGenerator();
  let air = 0;
  return Float64Array.from({ length }, (_, i) => {
    air = .98 * air + .02 * noise();
    return .12 * air * Math.min(1, i / 9600, (length - i) / 9600);
  });
}
