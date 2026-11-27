import {canvas, masks} from './contract.mjs';
import {add, cubicPoint, distance, pose} from './motion.mjs';

export const scale = 2;
export const width = canvas.width * scale;
export const height = canvas.height * scale;
export const backgrounds = {light: [239, 235, 221], dark: [37, 42, 53]};

function capsule(rgb, a, b, radius, color) {
  const [ax, ay] = a.map(v => v * scale);
  const [bx, by] = b.map(v => v * scale);
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy;
  const r = radius * scale;
  const left = Math.max(0, Math.floor(Math.min(ax, bx) - r));
  const right = Math.min(width, Math.ceil(Math.max(ax, bx) + r));
  const bottom = Math.min(height, Math.ceil(Math.max(ay, by) + r));
  for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const px = x + .5 - ax;
      const py = y + .5 - ay;
      const t = length2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / length2)) : 0;
      if ((px - t * dx) ** 2 + (py - t * dy) ** 2 <= r * r) {
        const off = (y * width + x) * 3;
        rgb[off] = color[0];
        rgb[off + 1] = color[1];
        rgb[off + 2] = color[2];
      }
    }
  }
}

export function paintHose(rgb, {points, width: diameter}, color, from = 0) {
  const length = points.slice(1).reduce((sum, p, i) => sum + distance(p, points[i]), 0);
  const segments = Math.max(12, Math.ceil(length / 7));
  let previous = cubicPoint(points, from);
  for (let i = 1; i <= segments; i++) {
    const next = cubicPoint(points, from + (1 - from) * i / segments);
    capsule(rgb, previous, next, diameter / 2, color);
    previous = next;
  }
}

function paintSprite(rgb, sprite, motion) {
  // The package uses stage-pixel sprites. Resampling only places them on the 2x grid.
  const origin = add(sprite.at, motion).map((value, i) => value - sprite.anchor[i]);
  const [left, top] = origin.map(value => Math.floor(value * scale));
  const right = Math.min(width, Math.ceil((origin[0] + sprite.width) * scale));
  const bottom = Math.min(height, Math.ceil((origin[1] + sprite.height) * scale));
  for (let y = Math.max(0, top); y < bottom; y++) {
    const sy = (y + .5) / scale - origin[1] - .5;
    const y0 = Math.floor(sy);
    const fy = sy - y0;
    for (let x = Math.max(0, left); x < right; x++) {
      const sx = (x + .5) / scale - origin[0] - .5;
      const x0 = Math.floor(sx);
      const fx = sx - x0;
      let alpha = 0, red = 0, green = 0, blue = 0;
      for (let iy = 0; iy <= 1; iy++) {
        const row = y0 + iy;
        if (row < 0 || row >= sprite.height) continue;
        for (let ix = 0; ix <= 1; ix++) {
          const column = x0 + ix;
          if (column < 0 || column >= sprite.width) continue;
          const offset = (row * sprite.width + column) * 4;
          const weight = (ix ? fx : 1 - fx) * (iy ? fy : 1 - fy) * sprite.rgba[offset + 3] / 255;
          alpha += weight;
          red += weight * sprite.rgba[offset];
          green += weight * sprite.rgba[offset + 1];
          blue += weight * sprite.rgba[offset + 2];
        }
      }
      const offset = (y * width + x) * 3;
      rgb[offset] = Math.round(red + (1 - alpha) * rgb[offset]);
      rgb[offset + 1] = Math.round(green + (1 - alpha) * rgb[offset + 1]);
      rgb[offset + 2] = Math.round(blue + (1 - alpha) * rgb[offset + 2]);
    }
  }
}

export function renderFrame(rig, frame, background) {
  const current = pose(rig, frame);
  const rgb = Buffer.alloc(width * height * 3, Buffer.from(background));
  const color = rig.style.color.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  const draw = id => {
    const layer = rig.layers.get(id);
    if (layer) paintSprite(rgb, layer, current.mounts[id]);
  };
  for (const limb of current.limbs) paintHose(rgb, limb, color);
  draw('torso');
  for (const limb of current.limbs.filter(part => part.front)) paintHose(rgb, limb, color, .25);
  for (const id of ['boot-left', 'boot-right', 'glove-left', 'glove-right', 'head']) draw(id);
  for (const id of masks) draw(id);
  const face = rig.faces[current.expression];
  if (typeof face === 'object') {
    draw(face.eyes);
    draw(face.mouth);
  } else {
    draw(current.expression === 'blink' ? rig.faces.blink : 'eyes');
    draw(rig.faces[current.expression === 'blink' ? 'closed' : current.expression]);
  }
  return rgb;
}
