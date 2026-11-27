import { createContext, runInContext } from 'node:vm';
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';

export async function captureCommands(project, frames, sources, output) {
  const stream = createWriteStream(output, {flag: 'wx'});
  let commands = [];
  const record = op => (...args) => commands.push([op, ...args].join(' '));
  const canvas = Object.fromEntries([
    'save', 'restore', 'translate', 'scale', 'rotate', 'beginPath', 'closePath', 'moveTo',
    'lineTo', 'bezierCurveTo', 'ellipse',
  ].map(op => [op, record(op)]));
  canvas.fill = () => record('fill')(canvas.fillStyle);
  canvas.stroke = () => record('stroke')(canvas.strokeStyle, canvas.lineWidth, canvas.lineCap ?? 'butt');
  canvas.createLinearGradient = (x, y, x2, y2) => {
    const stops = [];
    return {stops, gradient: [x, y, x2, y2], addColorStop: (offset, color) => stops.push(offset, color)};
  };
  canvas.fillRect = (x, y, w, h) => {
    const {gradient, stops} = canvas.fillStyle;
    record('gradient')(x, y, w, h, ...gradient, ...stops);
  };
  let draw;
  const context = createContext({
    document: {querySelector: () => ({getContext: () => canvas})},
    gsap: {timeline: () => ({})}, OM: {clock: (timeline, callback) => { draw = callback; }},
    window: {},
  });
  try {
    for (const source of sources) runInContext(source, context, {filename: project, timeout: 1000});
    for (let frame = 0; frame < frames; frame++) {
      commands = [];
      draw(frame / 30);
      if (!stream.write(commands.join('\n') + '\nframe\n')) await once(stream, 'drain');
    }
  } finally {
    stream.end();
    await once(stream, 'finish');
  }
}
