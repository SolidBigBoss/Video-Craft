import { readFileSync } from 'node:fs';

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
}

const rigs = new Map([
  ['provisional-narrator-v1', new URL('../../characters/rubber-hose-narrator.js', import.meta.url)],
]);
const actions = ['walk', 'reaction', 'gesture', 'pause'];
const slug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);

export function validatePlan(plan) {
  if (!plan || plan.schema_version !== 1 || !slug(plan.episode_id) || !plan.characters || typeof plan.characters !== 'object' ||
      Array.isArray(plan.characters) || !Array.isArray(plan.scenes) || !plan.scenes.length || plan.scenes.length > 24) {
    throw new Error('Expected episode_id, character registry and scene list');
  }
  for (const [id, character] of Object.entries(plan.characters)) {
    if (!slug(id) || !rigs.has(character?.rig)) throw new Error('Unknown character rig');
  }
  const ids = new Set();
  for (const scene of plan.scenes) {
    if (!slug(scene?.id) || ids.has(scene.id) || !Number.isInteger(scene.frames) ||
        scene.frames < 1 || scene.frames > 300 || !Array.isArray(scene.cues)) {
      throw new Error('Invalid scene ID, duration or cue list');
    }
    ids.add(scene.id);
    if (scene.narrator != null && (!slug(scene.narrator) || !Object.hasOwn(plan.characters, scene.narrator))) {
      throw new Error('Scene narrator must refer to the character registry');
    }
    let previous = 0;
    const used = new Set();
    for (const cue of scene.cues) {
      if (!cue) throw new Error('Invalid cue');
      const { action, start_frame: start, peak_frame: peak, end_frame: end } = cue;
      if (!actions.includes(action) || used.has(action) || ![start, peak, end].every(Number.isInteger) ||
          start < previous || !(start < peak && peak < end && end <= scene.frames)) {
        throw new Error('Invalid cue order, action or frame range');
      }
      previous = end;
      used.add(action);
    }
  }
  return plan;
}

export function rigSource(character) {
  return readFileSync(rigs.get(character.rig), 'utf8');
}

export function cueManifest(plan) {
  return {
    schema_version: 1,
    episode_id: plan.episode_id,
    fps: 30,
    scenes: plan.scenes.map(scene => ({
      id: scene.id,
      narrator: scene.narrator ?? null,
      frames: scene.frames,
      seconds: scene.frames / 30,
      cues: scene.cues.map(cue => ({
        action: cue.action,
        start_frame: cue.start_frame,
        peak_frame: cue.peak_frame,
        end_frame: cue.end_frame,
        start_seconds: cue.start_frame / 30,
        peak_seconds: cue.peak_frame / 30,
        end_seconds: cue.end_frame / 30,
      })),
    })),
  };
}
