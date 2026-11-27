import { canvas, cues, phases } from './contract.mjs';

const interpolate = (a, b, t) => a + (b - a) * t;
const pair = (a, b, t) => a.map((n, i) => interpolate(n, b[i], t));
const attached = new Map([['glove-left', 'arm-left'], ['glove-right', 'arm-right'],
  ['boot-left', 'leg-left'], ['boot-right', 'leg-right']]);
const radians = angle => angle * Math.PI / 180;
const offset = (t, bend) => 3 * t * (1 - t) * ((1 - t) * bend[0] + t * bend[1]);

export function placements(rig, frame, cueManifest) {
  const local = frame % 90;
  const keys = rig.poses[phases[Math.floor(frame / 90)]];
  const end = keys.findIndex(key => key.frame > local);
  const before = keys.at(end < 0 ? -1 : end - 1);
  const after = end < 0 ? before : keys[end];
  const t = before === after ? 0 : (local - before.frame) / (after.frame - before.frame);
  const viseme = cueManifest.visemes.find(cue => frame >= cue.start_frame && frame < cue.end_frame);
  const layers = rig.layers.map(role => {
    const a = before.layers[role];
    const b = after.layers[role];
    let id = a.sprite;
    if (role === 'eyes' && Math.abs(frame - cues.blink) <= 1 && rig.blink_sprite) id = rig.blink_sprite;
    if (role === 'mouth' && viseme) id = rig.visemes[viseme.id];
    return {
      sprite: rig.textures.get(id),
      at: pair(a.at, b.at, t),
      scale: pair(a.scale, b.scale, t),
      angle: interpolate(a.angle, b.angle, t),
      bend: pair(a.bend ?? [0, 0], b.bend ?? [0, 0], t),
    };
  });
  for (const [accessory, limb] of attached) {
    const layer = layers[rig.layers.indexOf(accessory)];
    const parent = layers[rig.layers.indexOf(limb)];
    if (!layer || !parent) continue;
    const length = parent.sprite.height * parent.scale[1];
    const angle = radians(parent.angle);
    layer.at[0] += parent.at[0] - length * Math.sin(angle);
    layer.at[1] += parent.at[1] + length * Math.cos(angle);
  }
  return layers;
}

function paintTriangle(rgb, stamps, stamp, sprite, a, b, c) {
  const {width, height} = canvas;
  const [ax, ay, au, av] = a;
  const [bx, by, bu, bv] = b;
  const [cx, cy, cu, cv] = c;
  const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(det) < 1e-8) return;
  const right = Math.min(width, Math.ceil(Math.max(ax, bx, cx)));
  const bottom = Math.min(height, Math.ceil(Math.max(ay, by, cy)));
  const left = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const pixel = y * width + x;
      if (stamps[pixel] === stamp) continue;
      const dx = x + 0.5 - ax;
      const dy = y + 0.5 - ay;
      const p = (dx * (cy - ay) - dy * (cx - ax)) / det;
      const q = ((bx - ax) * dy - (by - ay) * dx) / det;
      if (p < -1e-9 || q < -1e-9 || p + q > 1 + 1e-9) continue;
      stamps[pixel] = stamp;
      const u = Math.min(sprite.width - 1, Math.max(0, Math.floor(au + p * (bu - au) + q * (cu - au))));
      const v = Math.min(sprite.height - 1, Math.max(0, Math.floor(av + p * (bv - av) + q * (cv - av))));
      const sample = (v * sprite.width + u) * 4;
      const alpha = sprite.rgba[sample + 3] / 255;
      for (let channel = 0; channel < 3; channel++) {
        const out = pixel * 3 + channel;
        rgb[out] = Math.round(interpolate(rgb[out], sprite.rgba[sample + channel], alpha));
      }
    }
  }
}

export function rasterizer() {
  const stamps = new Uint32Array(canvas.width * canvas.height);
  let stamp = 0;
  return layers => {
    const rgb = Buffer.alloc(canvas.width * canvas.height * 3, 28);
    for (const {sprite, at, scale, angle, bend} of layers) {
      const sin = Math.sin(radians(angle));
      const cos = Math.cos(radians(angle));
      const strips = bend.some(n => n !== 0) ? 24 : 1;
      const anchorOffset = offset(sprite.anchor[1] / sprite.height, bend);
      const vertex = (u, v) => {
        const t = v / sprite.height;
        // Cubic Bézier offsets keep the first and last rows at their authored anchors.
        const x = (u - sprite.anchor[0] + (offset(t, bend) - anchorOffset) * sprite.height) * scale[0];
        const y = (v - sprite.anchor[1]) * scale[1];
        return [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos, u, v];
      };
      stamp++;
      let a = vertex(0, 0);
      let b = vertex(sprite.width, 0);
      for (let row = 1; row <= strips; row++) {
        const v = sprite.height * row / strips;
        const c = vertex(0, v);
        const d = vertex(sprite.width, v);
        paintTriangle(rgb, stamps, stamp, sprite, a, b, c);
        paintTriangle(rgb, stamps, stamp, sprite, b, d, c);
        a = c;
        b = d;
      }
    }
    return rgb;
  };
}
