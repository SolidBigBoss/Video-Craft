import assert from 'node:assert/strict';
import { fiveMouths } from './compare-mouth-cues.mjs';

/** Convert contiguous, take-relative sample intervals to 008 frame holds. */
export function frameMouthCues(intervals, { fps, frames, sampleRate, offset, durationSamples,
  startFrame = 0, endFrame = frames, minHold = 2 }) {
  const frameSamples = sampleRate / fps;
  assert([frames, frameSamples, durationSamples, minHold].every(n => Number.isSafeInteger(n) && n > 0)
    && [offset, startFrame, endFrame].every(n => Number.isSafeInteger(n) && n >= 0)
    && Number.isSafeInteger(frames * frameSamples)
    && startFrame < endFrame && endFrame <= frames
    && offset + durationSamples <= frames * frameSamples, 'Invalid frame timebase');
  let covered = 0;
  assert(intervals.length > 0, 'Missing mapped cues');
  for (const { start, end, label } of intervals) {
    assert(start === covered && Number.isSafeInteger(end) && end > start && end <= durationSamples
      && Object.values(fiveMouths).includes(label), 'Invalid mapped interval');
    covered = end;
  }
  const cues = [];
  let current = 'closed';
  let pending = null;
  let count = 0;
  let intervalIndex = 0;
  const coverageEndFrame = Math.min(endFrame, Math.ceil((offset + covered) / frameSamples));
  const coverageStartFrame = Math.max(startFrame, Math.floor(offset / frameSamples));

  for (let frame = coverageStartFrame; frame < coverageEndFrame; frame++) {
    const start = frame * frameSamples - offset;
    const end = start + frameSamples;
    // Uncovered samples, including the truncated tail, vote closed.
    const weights = new Map([['closed', Math.max(0, -start) + Math.max(0, end - covered)]]);
    while (intervals[intervalIndex]?.end <= start) intervalIndex++;
    for (let i = intervalIndex; intervals[i]?.start < end; i++) {
      const cue = intervals[i];
      const overlap = Math.min(end, cue.end) - Math.max(start, cue.start);
      weights.set(cue.label, (weights.get(cue.label) ?? 0) + overlap);
    }
    // Prefer the current hold in a tie.
    let target = current;
    for (const [shape, weight] of weights) {
      if (weight > (weights.get(target) ?? 0)) target = shape;
    }
    count = target === pending ? count + 1 : 1;
    pending = target;
    if (target !== current && count === minHold) {
      current = target;
      cues.push({ frame: frame - minHold + 1, id: current });
    }
  }
  if (current !== 'closed' && coverageEndFrame < frames) {
    cues.push({ frame: coverageEndFrame, id: 'closed' });
  }
  if (cues[0]?.frame !== 0) cues.unshift({ frame: 0, id: 'closed' });
  return cues;
}
