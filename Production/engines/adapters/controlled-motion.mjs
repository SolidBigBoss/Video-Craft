import {assert} from '../../contracts/scene-timeline.mjs';

function keys(value, expected) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const fields = expected.split(',');
  return Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
}

export function validateMotion(plan, document, timelineHash, {proof = false} = {}) {
  assert(/^[a-f0-9]{64}$/u.test(timelineHash) && plan?.timeline_sha256 === timelineHash &&
    plan.locale === document.locale, 'Motion timeline binding mismatch');
  assert(document.dimensions.width === 1080 && document.dimensions.height === 1920 &&
    document.fps.numerator === 30 && document.fps.denominator === 1, 'Motion requires 1080x1920 at 30 fps');
  if (!proof) return validateBackend(plan, document);
  assert(keys(plan, 'cues,locale,timeline_sha256,version') && plan.version === 1 &&
    Array.isArray(plan.cues) && plan.cues.length === 3, 'Invalid proof motion plan');
  const shots = new Map(document.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot]));
  const assets = new Map(document.assets.map(asset => [asset.id, asset]));
  const cues = new Map();
  for (const cue of plan.cues) {
    assert(keys(cue, 'from,parallax_layers,shot,to') && typeof cue.shot === 'string' &&
      shots.has(cue.shot) && !cues.has(cue.shot), 'Invalid or duplicate motion shot');
    for (const pose of [cue.from, cue.to]) {
      assert(keys(pose, 'x,y,zoom') && [pose.x, pose.y, pose.zoom].every(Number.isFinite) &&
        Math.abs(pose.x) <= 0.5 && Math.abs(pose.y) <= 0.5 && pose.zoom >= 1 && pose.zoom <= 1.12,
      'Camera pose outside controlled profile');
    }
    assert(['x', 'y', 'zoom'].some(key => cue.from[key] !== cue.to[key]), 'Motion requires differing poses');
    const shot = shots.get(cue.shot);
    const frames = shot.interval.end - shot.interval.start;
    assert(frames >= 90 && frames <= 150, 'Unsupported proof shot duration');
    const layers = [...shot.layers].sort((a, b) => a.z - b.z);
    const images = layers.filter(layer => assets.get(layer.asset)?.type === 'image');
    assert(images.length && images.every(layer => layer.interval.start === shot.interval.start &&
      layer.interval.end === shot.interval.end) &&
      images.every((layer, index) => layer === layers[index]), 'Motion requires full-shot images below fixed text');
    assert(Array.isArray(cue.parallax_layers) && cue.parallax_layers.length < images.length &&
      cue.parallax_layers.every((id, index, ids) => id === images[images.length - ids.length + index].id),
    'Parallax layers must form the top image group');
    cues.set(cue.shot, cue);
  }
  return cues;
}

function validateBackend(plan, document) {
  assert(keys(plan, 'locale,shots,status,timeline_sha256,version') && plan.version === 1 &&
    plan.status === 'candidate' && Array.isArray(plan.shots) && plan.shots.length >= 4 &&
    plan.shots.length <= 6, 'Invalid backend motion plan');
  const shots = new Map(document.scenes.flatMap(scene => scene.shots).map(shot => [shot.id, shot]));
  const assets = new Map(document.assets.map(asset => [asset.id, asset]));
  const cues = new Map();
  for (const entry of plan.shots) {
    assert(keys(entry, 'purpose,shot,tracks') && typeof entry.purpose === 'string' &&
      entry.purpose.trim() && entry.purpose.length <= 240 && shots.has(entry.shot) &&
      !cues.has(entry.shot) && Array.isArray(entry.tracks) && entry.tracks.length >= 1 &&
      entry.tracks.length <= 2, 'Invalid backend motion shot');
    const shot = shots.get(entry.shot);
    const frames = shot.interval.end - shot.interval.start;
    const ordered = [...shot.layers].sort((a, b) => a.z - b.z);
    const images = ordered.filter(layer => assets.get(layer.asset)?.type === 'image');
    assert(frames >= 24 && frames <= 150 && shot.camera.zoom === 1 &&
      shot.camera.position.x === 0 && shot.camera.position.y === 0 && images.length &&
      images.every((layer, index) => layer === ordered[index] &&
        layer.interval.start === shot.interval.start && layer.interval.end === shot.interval.end),
    'Unsupported backend shot geometry or duration');
    const transforms = {parallax_layers: []};
    const targets = new Set();
    for (const track of entry.tracks) {
      assert(keys(track, 'easing,keyframes,target') && track.easing === 'cosine-in-out' &&
        !targets.has(track.target) && Array.isArray(track.keyframes) && track.keyframes.length === 3,
      'Invalid backend motion track');
      const camera = track.target === 'camera';
      const layer = images.find(row => row.id === track.target);
      assert(camera || (!transforms.rotation && layer && layer !== images[0]), 'Unsupported motion target');
      let previous = -1;
      for (const [index, key] of track.keyframes.entries()) {
        assert(keys(key, 'frame,value') && Number.isInteger(key.frame) && key.frame > previous &&
          key.frame < frames && keys(key.value, camera ? 'x,y,zoom' : 'degrees') &&
          Object.values(key.value).every(Number.isFinite), 'Invalid backend motion keyframe');
        previous = key.frame;
        const {x, y, zoom, degrees} = key.value;
        if (camera) {
          assert(index === 1 ? zoom > 1 && zoom <= 1.05 && x <= 0 && y <= 0 &&
            x >= -48 && y >= -80 && 1080 * zoom + x >= 1080 && 1920 * zoom + y >= 1920 :
            zoom === 1 && x === 0 && y === 0, 'Backend camera exceeds coverage or endpoint limits');
        } else {
          assert(index === 1 ? Math.abs(degrees) > 0 && Math.abs(degrees) <= 2 : degrees === 0,
            'Backend rotation exceeds limits');
        }
      }
      targets.add(track.target);
      transforms[camera ? 'camera' : 'rotation'] = track;
    }
    cues.set(entry.shot, transforms);
  }
  return cues;
}

export function trackEnvelope(track, frame) {
  const [start, peak, end] = track.keyframes.map(key => key.frame);
  const ease = (left, right) => `(1-cos(PI*(${frame}-${left})/(${right - left})))/2`;
  return `if(between(${frame},${start},${peak}),${ease(start, peak)},` +
    `if(between(${frame},${peak},${end}),1-${ease(peak, end)},0))`;
}

export function cameraFilter(cue, frames, foreground) {
  const dynamic = Boolean(cue.rotation);
  const input = (dynamic ? '' : 'trim=end_frame=1,') + 'scale=4320:7680:flags=bicubic,format=yuva420p,';
  if (cue.camera) {
    const envelope = trackEnvelope(cue.camera, 'on');
    const {x, y, zoom} = cue.camera.keyframes[1].value;
    return input + `zoompan=z='1+${zoom - 1}*${envelope}':x='-4*(${x})*${envelope}/zoom':` +
      `y='-4*(${y})*${envelope}/zoom':d=${dynamic ? 1 : frames}:s=1080x1920:fps=30`;
  }
  const ease = `(1-cos(PI*on/${frames - 1}))/2`;
  const lerp = key => `(${cue.from[key]}+(${cue.to[key] - cue.from[key]})*${ease})`;
  // x/y are fractions of half the available crop margin. Depth increases pan
  // by 35%, while the validated limits keep both crops inside the image.
  const depth = foreground ? 1.35 : 1;
  const crop = (axis, dimension) => `(${dimension}-${dimension}/zoom)*(1+${depth}*${lerp(axis)})/2`;
  return input +
    `zoompan=z='${lerp('zoom')}':x='${crop('x', 'iw')}':y='${crop('y', 'ih')}':d=${frames}:s=1080x1920:fps=30`;
}
