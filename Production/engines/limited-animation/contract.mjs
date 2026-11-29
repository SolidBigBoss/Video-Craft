import {createHash} from 'node:crypto';
import {readFileSync, realpathSync, statSync} from 'node:fs';
import {isAbsolute, join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const repo = fileURLToPath(new URL('../../../', import.meta.url));
export const width = 1080, height = 1920, fps = 30, frames = 300;
export const sampleRate = 48000, samples = 480000;
export const locales = ['pt-BR', 'en-US'];
export const variants = ['closed', 'small-open', 'open', 'round-o', 'smile-open'];
export const sourceHash = 'f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16';
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const slug = value => typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value);
const poseId = value => typeof value === 'string' && /^P\d{2}$/.test(value);
const tuple = (value, size) => Array.isArray(value) && value.length === size && value.every(Number.isInteger);
const inFrame = value => Number.isInteger(value) && value >= 0 && value < frames;
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function containedFile(root, path) {
  check(typeof path === 'string' && path.split('/').every(part =>
    part && part !== '.' && part !== '..' && !/[<>:"\\|?*\x00-\x1f]/.test(part) &&
    !/[. ]$/.test(part) && !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part)),
  'Invalid relative asset path');
  const file = realpathSync(join(root, path));
  const local = relative(root, file);
  check(local && local !== '..' && !local.startsWith('..' + sep) && !isAbsolute(local),
    'Asset resolves outside package');
  check(statSync(file).isFile(), 'Expected regular asset file');
  return file;
}

function asset(root, record) {
  check(typeof record?.sha256 === 'string' && /^[0-9a-f]{64}$/.test(record.sha256),
    'Invalid asset SHA-256');
  const bytes = readFileSync(containedFile(root, record.path));
  check(hash(bytes) === record.sha256, 'Asset hash mismatch: ' + record.path);
  return bytes;
}

function manifest(root) {
  const bytes = readFileSync(containedFile(root, 'manifest.json'));
  const data = json(bytes);
  check(data?.schema_version === 1 && data.status === 'candidate' && data.review === 'pending',
    'Expected candidate manifest schema 1 with pending review');
  return {data, sha256: hash(bytes)};
}

function json(bytes) {
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}

function indexed(rows, validId, label) {
  check(Array.isArray(rows), 'Expected array: ' + label);
  const result = new Map();
  for (const row of rows) {
    check(validId(row?.id) && !result.has(row.id), 'Invalid or duplicate ID: ' + label);
    result.set(row.id, row);
  }
  return result;
}

function rectangle(rect) {
  check(tuple(rect, 4) && rect[0] >= 0 && rect[1] >= 0 && rect[2] > 0 && rect[3] > 0 &&
    rect[0] + rect[2] <= width && rect[1] + rect[3] <= height, 'Invalid overlay rectangle');
  return rect;
}

function png(root, record, w, h) {
  check(record?.width === w && record.height === h, 'Invalid declared PNG dimensions');
  const bytes = asset(root, record);
  check(bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
    bytes.readUInt32BE(16) === w && bytes.readUInt32BE(20) === h &&
    [8, 16].includes(bytes[24]) && bytes[25] === 6, 'Expected PNG RGBA with declared dimensions');
  return {bytes, width: w, height: h};
}

export function loadArt(directory) {
  const root = realpathSync(directory);
  const {data, sha256} = manifest(root);
  check(data.character === 'narrator-v1' && data.source_sha256 === sourceHash &&
    hash(readFileSync(join(repo, 'Production/characters/references/narrator-v1.png'))) === sourceHash,
  'Invalid narrator source');
  check(data.canvas?.width === width && data.canvas.height === height && data.canvas.fps === fps,
    'Invalid art canvas');
  const poses = indexed(data.poses, poseId, 'poses');
  const sets = indexed(data.mouth_sets, slug, 'mouth sets');
  for (const id of ['P01', 'P02', 'P03', 'P06']) check(poses.has(id), 'Missing pose ' + id);
  const ground = poses.get('P01').ground;
  check(tuple(ground, 2) && ground[0] >= 0 && ground[0] < width &&
    ground[1] >= 0 && ground[1] <= height, 'Invalid ground anchor');
  for (const pose of poses.values()) {
    check(same(pose.ground, ground) && slug(pose.view) && slug(pose.emotion) &&
      (pose.mouth_set === null || sets.has(pose.mouth_set)), 'Invalid pose metadata: ' + pose.id);
    pose.image = png(root, pose, width, height);
    if (pose.blink !== null) {
      const [, , w, h] = rectangle(pose.blink?.rect);
      pose.blink.image = png(root, pose.blink, w, h);
    }
  }
  check(poses.get('P02').mouth_set && poses.get('P03').mouth_set &&
    poses.get('P06').mouth_set === null, 'Invalid speaking or surprise pose configuration');
  for (const set of sets.values()) {
    const [, , w, h] = rectangle(set.rect);
    const compatible = [...poses.values()].filter(pose => pose.mouth_set === set.id);
    check(compatible.length > 0 && Array.isArray(set.compatible_poses) &&
      same([...set.compatible_poses].sort(), compatible.map(pose => pose.id).sort()) &&
      new Set(compatible.map(pose => pose.view)).size === 1, 'Incompatible mouth set: ' + set.id);
    for (const {blink} of compatible) {
      if (!blink) continue;
      const [bx, by, bw, bh] = blink.rect;
      const [mx, my, mw, mh] = set.rect;
      check(bx + bw <= mx || mx + mw <= bx || by + bh <= my || my + mh <= by,
        'Blink and mouth rectangles overlap');
    }
    set.images = indexed(set.variants, id => variants.includes(id), 'mouth variants');
    check(set.images.size === variants.length, 'Missing mouth variants');
    for (const [id, record] of set.images) set.images.set(id, png(root, record, w, h));
  }
  return {poses, sets, sha256};
}

function holds(cues, validId, label) {
  check(Array.isArray(cues) && cues[0]?.frame === 0, 'Missing initial ' + label + ' cue');
  let previous = -1;
  for (const cue of cues) {
    check(inFrame(cue?.frame) && cue.frame > previous && validId(cue.id), 'Invalid ' + label + ' cue');
    previous = cue.frame;
  }
}

export function loadAudio(directory, art) {
  const root = realpathSync(directory);
  const {data, sha256} = manifest(root);
  check(data.fps === fps && data.frames === frames && data.sample_rate === sampleRate &&
    data.samples === samples, 'Invalid audio timing');
  const timeline = json(asset(root, data.timeline));
  check(timeline?.fps === fps && timeline.frames === frames, 'Invalid timeline timing');
  holds(timeline.poses, id => art.poses.has(id), 'pose');
  const start = timeline.speech?.start_frame;
  const end = timeline.speech?.end_frame_exclusive;
  check(start === 75 && end === 150, 'Invalid batch 008 speech window');
  const events = indexed(timeline.events, slug, 'events');
  for (const event of events.values()) check(inFrame(event.frame), 'Invalid event frame');
  const expected = [[0, 'P01'], [60, 'P02'], [120, 'P03'], [225, 'P06']];
  check(same(timeline.poses.map(({frame, id}) => [frame, id]), expected) &&
    events.get('gesture')?.frame === 60 && events.get('explain')?.frame === 120 &&
    events.get('surprise')?.frame === 225, 'Invalid batch 008 storyboard');
  // Optional extension: explicit eye-overlay windows, held over [frame, end_frame_exclusive).
  const blinks = timeline.blinks ?? [];
  check(Array.isArray(blinks), 'Invalid blink windows');
  let previousEnd = 0;
  for (const blink of blinks) {
    const frame = blink?.frame;
    const endFrame = blink?.end_frame_exclusive;
    check(inFrame(frame) && frame >= previousEnd && Number.isInteger(endFrame) &&
      endFrame > frame && endFrame <= frames, 'Invalid blink window');
    previousEnd = endFrame;
  }
  check(data.locales && same(Object.keys(data.locales).sort(), [...locales].sort()), 'Invalid locale set');
  const tracks = new Map();
  for (const locale of locales) {
    const record = data.locales[locale];
    const mouth = json(asset(root, record?.mouth));
    check(mouth?.locale === locale && mouth.fps === fps && mouth.frames === frames &&
      mouth.method === 'rms-approximate', 'Invalid mouth track: ' + locale);
    holds(mouth.cues, id => variants.slice(0, 3).includes(id), 'mouth');
    const states = planFrames(art, {...timeline, blinks}, mouth.cues);
    check(states.every((state, frame) => frame >= start && frame < end ||
      state.cue === 'closed'), 'Mouth track opens outside speech');
    tracks.set(locale, {mix: asset(root, record.mix), states});
  }
  return {timeline: {...timeline, blinks}, tracks, sha256};
}

export function planFrames(art, timeline, cues = [{frame: 0, id: 'closed'}]) {
  let poseIndex = 0, mouthIndex = 0, blinkIndex = 0;
  return Array.from({length: frames}, (_, frame) => {
    if (timeline.poses[poseIndex + 1]?.frame === frame) poseIndex++;
    if (cues[mouthIndex + 1]?.frame === frame) mouthIndex++;
    if (timeline.blinks[blinkIndex]?.end_frame_exclusive === frame) blinkIndex++;
    const pose = art.poses.get(timeline.poses[poseIndex].id);
    const cue = cues[mouthIndex].id;
    const speaking = frame >= timeline.speech.start_frame && frame < timeline.speech.end_frame_exclusive;
    const blink = (timeline.blinks[blinkIndex]?.frame ?? Infinity) <= frame;
    check(!blink || pose.blink, 'Blink window crosses pose without an eye overlay');
    return {pose: pose.id, cue, mouth: pose.mouth_set ? (speaking ? cue : 'closed') : null, blink};
  });
}
