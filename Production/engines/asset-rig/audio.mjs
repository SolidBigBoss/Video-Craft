import { realpathSync } from 'node:fs';
import { canvas, readJson, validateCues } from './contract.mjs';

const audioPhases = ['idle', 'walk', 'presentation', 'surprise', 'celebration'];
const aliases = new Map([['step-left-2', 'step-final'], ['landing', 'land'], ['ending', 'close']]);

function spanMatches(span, start, end) {
  return span?.start_frame === start && span.end_frame_exclusive === end &&
    span.start_sample === start * 1600 && span.end_sample_exclusive === end * 1600;
}

export function loadAudioTimeline(directory, locale, rig) {
  if (!['pt-BR', 'en-US'].includes(locale)) throw new Error('Unsupported cue locale');
  const root = realpathSync(directory);
  const manifest = readJson(root, 'manifest.json');
  const checked = name => {
    const hash = manifest.assets?.[name]?.sha256;
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) throw new Error('Missing cue hash');
    return readJson(root, name, hash);
  };
  const timeline = checked('timeline.json');
  if (timeline.fps !== 30 || timeline.sample_rate !== 48000 || timeline.samples_per_frame !== 1600 ||
      !spanMatches(timeline, 0, canvas.frames) ||
      !Array.isArray(timeline.phases) || timeline.phases.length !== audioPhases.length ||
      !audioPhases.every((id, i) =>
        timeline.phases[i]?.id === id && spanMatches(timeline.phases[i], i * 90, (i + 1) * 90)) ||
      !Array.isArray(timeline.cues)) throw new Error('Invalid audio timeline');
  const events = timeline.cues.map(cue => {
    const {id, start_frame: frame, end_frame_exclusive: end} = cue;
    if (!Number.isInteger(frame) || !Number.isInteger(end) || end < frame || end > canvas.frames ||
        !spanMatches(cue, frame, end)) throw new Error('Invalid audio cue span');
    return {id: aliases.get(id) ?? id, frame};
  });
  const mouth = checked(`mouth-${locale}.json`);
  let visemes;
  if (mouth.method === 'pending-voice' && Array.isArray(mouth.cues) && mouth.cues.length === 0) {
    visemes = [];
  } else if (mouth.method === 'approximate-rms-mouth-opening' &&
      manifest.narration?.[locale]?.selected === mouth.source && typeof mouth.source === 'string' &&
      Array.isArray(mouth.cues) && mouth.cues.length === 90) {
    visemes = mouth.cues.map((cue, i) => {
      const start = 180 + i;
      if (!spanMatches(cue, start, start + 1) || !['closed', 'slightly-open', 'open'].includes(cue.shape)) {
        throw new Error('Invalid RMS mouth cue');
      }
      return {id: cue.shape, start_frame: start, end_frame: start + 1};
    });
  } else {
    throw new Error('Unrecognized audio mouth cue contract');
  }
  return {...validateCues({schema_version: 1, fps: 30, frames: 450, events, visemes}, rig),
    method: mouth.method, locale};
}
