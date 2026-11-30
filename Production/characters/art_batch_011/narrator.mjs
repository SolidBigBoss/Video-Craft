import { poses as previous } from '../art_batch_010/narrator.mjs';
import { face, svg } from '../limited_art/art.mjs';
import { ink, sprites } from '../production_rig/art.mjs';

const art = Object.fromEntries(sprites.map(({ id, art }) => [id, art]));
const path = (d, fill, stroke = ink, width = 4.5) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (d, width, color = ink) => path(d, 'none', color, width);
export const place = (x, y, scale, content) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;

// Wrist origin, palm facing +x. Each silhouette is drawn for its own gesture.
export const gestures = {
  relaxed: [
    'M10 -15 C14 -24 27 -35 38 -30 C45 -27 44 -20 39 -15 C52 -21 67 -18 71 -9 C74 -3 71 2 67 5 C75 8 76 17 70 23 Q66 28 59 27 C61 35 53 41 45 39 C29 37 17 29 10 17 Z',
    'M39 -15 Q34 -12 31 -7 M67 5 Q59 2 52 5 M59 27 Q52 23 47 24',
  ],
  open: [
    'M10 -15 C17 -24 23 -27 28 -40 C33 -54 51 -51 50 -38 Q49 -31 44 -24 C53 -27 70 -32 81 -28 C93 -23 90 -10 78 -8 L64 -6 C81 -8 96 -5 97 6 C98 17 84 20 67 16 C79 20 86 27 83 35 C79 46 64 43 49 35 C32 37 19 28 10 17 Z',
    'M44 -24 Q41 -18 34 -14 M64 -6 Q58 -5 53 -2 M44 1 Q50 9 46 17',
  ],
  splayed: [
    'M10 -15 C17 -24 21 -28 21 -42 C20 -57 39 -61 43 -46 Q45 -37 42 -25 C49 -37 59 -49 70 -47 C82 -44 80 -32 70 -24 L59 -14 C75 -22 90 -24 95 -14 C101 -3 85 5 65 8 C79 8 94 14 92 25 C90 39 72 36 52 30 C32 36 20 28 10 17 Z',
    'M42 -25 Q39 -17 33 -13 M59 -14 L52 -9 M65 8 Q59 8 54 11',
  ],
  fist: [
    'M10 -15 Q21 -24 32 -24 C40 -36 55 -36 62 -28 C72 -30 82 -23 80 -13 C91 -9 91 5 82 10 C85 22 75 30 65 28 C57 41 35 38 23 29 L10 17 Z',
    'M32 -24 C45 -29 55 -22 52 -13 Q49 -7 40 -7 M80 -13 Q69 -17 60 -14 M82 10 Q72 6 62 9',
  ],
  point: [
    'M10 -15 Q23 -27 40 -23 C60 -26 87 -27 102 -23 C116 -20 115 -5 102 -3 L65 -4 C77 0 80 10 74 17 C77 26 68 33 60 32 C50 42 25 35 10 17 Z',
    'M65 -4 Q55 -8 48 -4 M74 17 Q65 12 57 15 M30 -14 C46 -20 56 -6 46 3 Q41 7 34 6',
  ],
  thumb: [
    'M10 -15 Q23 -24 34 -24 C32 -34 39 -44 37 -53 C36 -65 52 -70 60 -57 C65 -48 61 -32 55 -25 C69 -29 84 -23 82 -12 C90 -6 89 5 82 10 C84 19 77 26 68 25 C60 39 33 38 10 17 Z',
    'M55 -25 Q43 -22 42 -11 Q42 -5 48 -4 M82 -12 Q70 -17 58 -13 M82 10 Q70 5 58 10',
  ],
  think: [
    'M10 -15 C21 -25 35 -25 44 -21 C51 -23 58 -30 65 -27 C73 -24 72 -16 69 -10 C78 -10 82 -2 77 5 C84 11 77 22 69 22 C68 37 48 39 32 33 C23 30 16 24 10 17 Z',
    'M69 -10 Q62 -4 54 -5 M77 5 Q70 10 62 9 M33 24 C31 9 44 3 52 12',
  ],
};

const cuff = 'M-11 -15 Q-4 -22 13 -19 C20 -16 21 15 13 20 Q-3 23 -11 17 Q-16 1 -11 -15 Z';

export function glove({ wrist: [x, y], angle, gesture, mirror = false }) {
  const radians = angle * Math.PI / 180;
  const dx = Math.cos(radians), dy = Math.sin(radians);
  const rotate = drawing => drawing.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => {
    const depth = Number(b) * (mirror ? -1 : 1);
    return `${(x + a * dx - depth * dy).toFixed(3)} ${(y + a * dy + depth * dx).toFixed(3)}`;
  });
  const [silhouette, seams] = gestures[gesture];
  return path(rotate(silhouette), 'url(#white)') + line(rotate(seams), 2.5)
    + path(rotate(cuff), '#f4e5cc') + line(rotate('M-7 -12 Q-10 0 -7 12'), 1.8, '#fff9ec');
}

const openings = [121, 240];
export const ankle = (pose, index) => openings[index] + pose.boots[index];
const bootBodies = ['boot-left', 'boot-right'].map(id => art[id]
  .replace(/<path d="M(?:78 532|198 526|114 491|227 494|86 510|208 513)[^"]*"[^>]*\/>/g, '')
  .replace(/M76 535 .*?152 544/, 'M76 535 C100 541 125 545 152 544')
  .replace(/M208 542 .*?278 534/, 'M208 542 C231 547 257 545 278 534'));

function boot(pose, index) {
  const x = ankle(pose, index);
  const opening = path('M-44 14 C-45 -3 -19 -15 4 -14 C32 -14 46 -4 45 13 C44 34 21 46 -4 44 C-26 43 -43 32 -44 14 Z', 'url(#cuff)', ink, 3.4)
    + path('M-31 10 C-29 2 -12 -5 3 -5 C22 -5 33 2 32 10 C32 20 17 27 0 27 C-16 27 -33 20 -31 10 Z', '#651e17', ink, 2.8);
  const lip = path('M-33 13 C-28 23 -16 27 0 27 C16 27 28 21 33 13 Q39 13 39 20 C33 32 17 38 -2 37 C-19 36 -32 29 -38 20 Q-39 15 -33 13 Z', 'url(#cuff)', 'none')
    + line('M-33 13 C-28 23 -16 27 0 27 C16 27 28 21 33 13', 2.8)
    + line('M-32 23 Q-25 30 -13 32', 2.6, '#ffc490');
  return {
    back: place(pose.boots[index], 0, 1, bootBodies[index]) + place(x, 502, 1, opening),
    front: place(x, 502, 1, lip),
  };
}

export const poses = previous.map(pose => ({
  ...pose,
  hands: pose.id === 'P05' ? [
    { ...pose.hands[0], wrist: [107, 363], angle: 4, gesture: 'relaxed' },
    { ...pose.hands[1], wrist: [246, 307], angle: -113, gesture: 'think', foreground: true },
  ] : pose.hands,
}));

function arm({ start, bend, wrist: [x, y], angle, foreground }) {
  const dx = Math.cos(angle * Math.PI / 180), dy = Math.sin(angle * Math.PI / 180);
  const end = `${x + 5 * dx} ${y + 5 * dy}`;
  if (foreground) {
    return {
      back: line('M273 322 C291 327 310 341 302 353', 26),
      front: line(`M302 353 C295 365 271 355 ${x - 39 * dx} ${y - 39 * dy} Q${x - 18 * dx} ${y - 18 * dy} ${end}`, 26),
    };
  }
  return { back: line(`M${start.join(' ')} C${bend.join(' ')} ${x - 36 * dx} ${y - 36 * dy} ${end}`, 28), front: '' };
}

export function draw(pose, mouth = 'closed', blink = false) {
  const boots = pose.boots.map((_, index) => boot(pose, index));
  const legs = pose.legs.map((d, index) => {
    const [hx, hy, cx, cy] = d.match(/-?\d+/g).map(Number);
    const x = ankle(pose, index);
    return line(`M${hx} ${hy} C${cx} ${cy} ${x} 469 ${x} 521`, 28);
  });
  const arms = pose.hands.map(arm);
  const eyes = blink ? 'eyes-blink' : pose.faceEyes ?? (pose.id === 'P06' ? 'eyes-surprise' : 'eyes');
  return boots.map(({ back }) => back).join('') + legs.join('')
    + boots.map(({ front }) => front).join('')
    + arms.map(({ back }) => back).join('')
    + place(...(pose.torso ?? [0, 0]), 1, art.torso)
    + arms.map(({ front }) => front).join('')
    + place(...(pose.head ?? [0, 0]), 1, face(pose.faceMouth ?? (pose.id === 'P06' ? 'round-o' : mouth), eyes))
    + pose.hands.map(glove).join('');
}

export const paper = '#fcf4e7';
export const backgrounds = ['#f6e6ca', '#303d46'];
export const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
export const label = (x, y, text) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="18" fill="#211b18">${text}</text>`;
export const sheet = (w, h, content) => svg([0, 0, w, h], rect(0, 0, w, h, paper) + content, 1);

export function glovesSheet() {
  return sheet(1136, 520, Object.keys(gestures).map((gesture, i) => {
    const x = 12 + i % 4 * 280, y = 30 + Math.floor(i / 4) * 253;
    return label(x, y - 7, gesture) + rect(x, y, 266, 226, backgrounds[Math.floor(i / 4)])
      + place(x + 77, y + 120, 1.6, line('M-37 0 L0 0', 28)
        + glove({ wrist: [0, 0], angle: 0, gesture }));
  }).join(''));
}
