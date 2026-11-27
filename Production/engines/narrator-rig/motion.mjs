import {canvas, frameCount, phases} from './contract.mjs';

export const add = ([x, y], [dx, dy]) => [x + dx, y + dy];
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const sides = ['left', 'right'];
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const tau = 2 * Math.PI;

function envelope(t, keys) {
  const i = keys.findIndex(([end]) => end >= t);
  if (i <= 0) return keys[i < 0 ? keys.length - 1 : 0][1];
  const [from, a] = keys[i - 1];
  const [to, b] = keys[i];
  return mix(a, b, ease((t - from) / (to - from)));
}

export function cubicPoint([a, b, c, d], t) {
  const u = 1 - t;
  return a.map((start, i) => u ** 3 * start + 3 * u * u * t * b[i] +
    3 * u * t * t * c[i] + t ** 3 * d[i]);
}

export function hose(start, end, kind, bend, width) {
  // Extend under the cuff while keeping the wrist/ankle on the centerline.
  const [dx, dy] = end.map((value, i) => value - start[i]);
  const length = Math.hypot(dx, dy);
  const tangent = length > 1e-6 ? [dx / length, dy / length] : [0, 1];
  return {
    width,
    points: [start, add(start, [dx * 0.28 + bend, dy * 0.28]),
      add(end, [-tangent[0] * length * 0.27, -tangent[1] * length * 0.27]), end],
    kind, end,
  };
}

function travel(rig) {
  const right = Math.max(...[...rig.layers.values()].map(layer =>
    layer.at[0] + layer.width - layer.anchor[0]), ...Object.values(rig.joints).map(([x]) => x));
  const leg = Math.min(...sides.map(side => distance(rig.joints['hip_' + side], rig.joints['ankle_' + side])));
  return Math.max(0, Math.min(leg * 0.12, (canvas.width - right - 24) / 3, 38));
}

function walkingFoot(side, local, stride, lift) {
  const landings = side === 'left' ? [[0, 22, 1], [44, 66, 3]] :
    [[22, 44, 2], [66, 89, 3]];
  let previous = 0;
  for (const [start, end, step] of landings) {
    if (local <= start) break;
    if (local < end) {
      const t = (local - start) / (end - start);
      return [mix(previous, step, ease(t)) * stride, -lift * Math.sin(Math.PI * t) ** 2];
    }
    previous = step;
  }
  return [previous * stride, 0];
}

export function pose(rig, frame) {
  const phase = phases[Math.floor(frame / frameCount)];
  if (!Number.isInteger(frame) || !phase) throw new RangeError('Frame outside the pilot');
  const local = frame % frameCount;
  const t = local / (frameCount - 1);
  const stride = travel(rig);
  const amplitude = Math.min(1, distance(rig.joints.shoulder_right, rig.joints.wrist_right) / 175);
  const gesture = phase === 'present' ? envelope(t, [[0, 0], [.18, -.17], [.49, 1],
    [.65, .86], [.78, .98], [1, 0]]) : 0;
  const reaction = phase === 'surprise' ? envelope(t, [[0, 0], [.19, -.24],
    [.34, 1], [.56, .84], [.82, -.09], [1, 0]]) : 0;
  const walk = phase === 'walk';
  const bounce = phase === 'idle' ? -7 * (1 - Math.cos(tau * 2 * t)) / 2 :
    walk ? -10 * Math.sin(tau * 2 * t) ** 2 : 0;
  const body = [walk ? 3 * stride * ease(t) : phase === 'surprise' ? 3 * stride : 0,
    bounce - 12 * reaction + 6 * gesture];
  const head = add(body, [0, -3 * gesture - 5 * reaction]);
  const limbs = [];
  const mounts = {};
  for (const id of ['head', 'eyes', 'mouth', 'hair', 'nose', 'brows', ...Object.values(rig.faces).flatMap(value => typeof value === 'string' ? [value] : Object.values(value))]) {
    mounts[id] = head;
  }
  mounts.torso = body;
  const neck = add(rig.joints.neck, body);
  for (const side of sides) {
    const sign = rig.joints['shoulder_' + side][0] < rig.joints.neck[0] ? -1 : 1;
    const lead = side === 'right' ? gesture : 0;
    const swing = walk ? sign * Math.sin(tau * 2 * t) * 26 : 0;
    const wrist = add(add(rig.joints['wrist_' + side], body),
      [amplitude * (sign * (100 * lead + 37 * reaction) + swing),
        amplitude * (-132 * lead - 58 * reaction)]);
    const foot = walk ? walkingFoot(side, local, stride, Math.max(14, stride * 1.15)) : [body[0], 0];
    const ankle = add(rig.joints['ankle_' + side], foot);
    const shoulder = add(rig.joints['shoulder_' + side], body);
    const hip = add(rig.joints['hip_' + side], body);
    limbs.push(
      {...hose(shoulder, wrist, 'arm', sign * (12 + 25 * lead), rig.style.arm_width),
        side, front: lead > .2 || reaction > .55},
      {...hose(hip, ankle, 'leg', -sign * 8, rig.style.leg_width), side, front: false},
    );
    mounts['glove-' + side] = wrist.map((value, i) => value - rig.joints['wrist_' + side][i]);
    mounts['boot-' + side] = foot;
  }
  return {mounts, limbs, neck, expression: reaction > .48 ? 'surprise' :
    phase === 'idle' && (Math.abs(local - 26) <= 2 || Math.abs(local - 68) <= 1) ? 'blink' :
      leadExpression(gesture)};
}

function leadExpression(gesture) {
  if (gesture > .8) return 'open';
  return gesture > .26 ? 'slightly-open' : 'closed';
}
