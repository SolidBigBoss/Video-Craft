import assert from 'node:assert/strict';

// Artistic approximation for the 008 five-mouth profile. Preserve source shapes
// in the normalized alignment so another character can use a different mapping.
export const fiveMouths = Object.freeze({
  A: 'closed', B: 'small-open', C: 'smile-open', D: 'open', E: 'round-o',
  F: 'round-o', G: 'small-open', H: 'open', X: 'closed',
});

function changes(cues) {
  return cues.slice(1).filter((cue, index) => cue.label !== cues[index].label).length;
}

export function compareMouthCues(alignment, rms, offset) {
  const { sampleRate, durationSamples } = alignment.timebase;
  const visemes = alignment.cues.visemes;
  const coveredSamples = visemes.at(-1).end;
  const frameSamples = sampleRate / rms.fps;
  assert(Number.isSafeInteger(frameSamples) && frameSamples > 0
    && rms.locale === alignment.locale && rms.method === 'rms-approximate'
    && Number.isSafeInteger(rms.frames) && rms.frames > 0
    && Number.isSafeInteger(offset) && offset >= 0
    && offset + durationSamples <= rms.frames * frameSamples, 'Incompatible RMS timeline');
  assert(rms.cues[0]?.frame === 0 && rms.cues.every(({ frame, id }, index) =>
    Number.isSafeInteger(frame) && frame >= 0 && frame < rms.frames
    && (!index || frame > rms.cues[index - 1].frame)
    && ['closed', 'small-open', 'open'].includes(id)), 'Invalid RMS cues');

  const mapped = [];
  for (const { start, end, label } of visemes) {
    const shape = fiveMouths[label];
    assert(shape, 'Unknown Rhubarb shape');
    const last = mapped.at(-1);
    if (last?.label === shape) last.end = end;
    else mapped.push({ start, end, label: shape });
  }

  // Compare both methods over their common interval, including partial frames.
  const rmsIntervals = rms.cues.flatMap(({ frame, id }, index) => {
    const start = Math.max(0, frame * frameSamples - offset);
    const end = Math.min(coveredSamples, (rms.cues[index + 1]?.frame ?? rms.frames) * frameSamples - offset);
    return end > start ? [{ start, end, label: id }] : [];
  });
  let agreementSamples = 0;
  let rhubarbActiveSamples = 0;
  let rmsActiveSamples = 0;
  let rmsIndex = 0;
  for (const cue of mapped) {
    const active = cue.label !== 'closed';
    if (active) rhubarbActiveSamples += cue.end - cue.start;
    while (rmsIndex < rmsIntervals.length && rmsIntervals[rmsIndex].start < cue.end) {
      const interval = rmsIntervals[rmsIndex];
      const overlap = Math.min(cue.end, interval.end) - Math.max(cue.start, interval.start);
      const rmsActive = interval.label !== 'closed';
      if (rmsActive) rmsActiveSamples += overlap;
      if (active === rmsActive) agreementSamples += overlap;
      if (interval.end > cue.end) break;
      rmsIndex++;
    }
  }
  return {
    map: fiveMouths, cues: mapped,
    comparison: {
      offset, frameSamples, durationSamples, coveredSamples,
      uncoveredTailSamples: durationSamples - coveredSamples,
      sourceChanges: changes(visemes), mappedChanges: changes(mapped), rmsChanges: changes(rmsIntervals),
      rhubarbActiveSamples, rmsActiveSamples, agreementSamples,
    },
  };
}
