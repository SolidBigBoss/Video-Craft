import { gradients, ink, sprites } from '../production_rig/art.mjs';

const art = Object.fromEntries(sprites.map(({ id, art }) => [id, art]));
const path = (d, fill, stroke = ink, width = 5.5) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (d, width = 2.8, color = ink) => path(d, 'none', color, width);
const group = (x, y, scale, content) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const rect = (x, y, width, height, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const label = (x, y, content, size = 16) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="${size}" fill="#251f1a">${content}</text>`;
export const stage = [60, 150];
export const canvas = { width: 1080, height: 1920, fps: 30 };
export const mouthBox = [185, 194, 79, 52];
const light = '#f6e6ca';
const dark = '#303d46';

export function svg(box, content, scale = 2) {
  const [, , width, height] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="${box.join(' ')}" stroke-linecap="round" stroke-linejoin="round"><defs>${gradients}</defs>${content}</svg>\n`;
}

export const mouths = {
  closed: line('M191 203 Q216 225 256 208', 3.5) + line('M189 205 Q190 200 195 199', 2.2),
  'small-open': path('M195 203 Q227 218 258 206 Q239 224 219 221 Q206 217 195 203 Z', ink, ink, 2.5),
  open: path('M201 202 C216 210 239 212 254 204 C254 223 244 239 229 239 C215 239 205 224 201 202 Z', ink, ink, 3)
    + path('M211 226 Q227 220 243 231 Q230 245 217 232 Z', '#e84b34', 'none'),
  'round-o': art['mouth-surprise'],
  'smile-open': path('M190 199 Q222 218 259 201 C251 229 243 241 226 239 C210 238 198 224 190 199 Z', ink, ink, 2.8)
    + path('M195 202 Q224 216 256 203 Q244 220 215 215 Q203 211 195 202 Z', '#fff8e9', 'none')
    + path('M209 225 Q227 221 239 235 Q224 243 209 225 Z', '#e84b34', 'none'),
};

// Glove drawings use a wrist at (0,0), with the palm growing along +x.
// Each placement fixes both the cuff center and the terminal tangent of the arm.
const handDrawings = {
  relaxed: [
    'M-7 -16 Q2 -21 14 -18 Q25 -27 39 -25 Q48 -23 45 -15 Q62 -17 70 -6 Q77 2 71 11 Q76 23 65 29 Q63 39 50 39 Q42 46 30 38 Q18 33 12 20 Q0 21 -7 14 Z',
    'M13 -17 Q21 -4 15 19 M45 -15 Q39 -13 35 -7 M71 11 Q58 10 52 19 M65 29 Q55 25 49 29 M50 39 Q43 34 41 34',
    'M20 19 Q38 28 66 23 Q65 31 58 31 Q53 40 47 37 Q31 42 20 19 Z',
  ],
  open: [
    'M-8 -17 Q2 -23 16 -19 Q26 -26 35 -42 C43 -54 58 -45 51 -33 L45 -22 Q64 -27 82 -23 Q96 -20 93 -11 Q91 -5 82 -4 L65 -4 Q100 -1 98 10 Q97 20 81 19 L60 16 Q87 23 83 33 Q79 43 61 36 L45 30 Q28 32 14 19 Q0 22 -8 15 Z',
    'M15 -18 Q21 -2 14 18 M45 -22 Q39 -14 31 -12 M65 -4 Q55 -5 49 -1 M60 16 Q52 13 46 13 M32 -5 Q41 1 38 11',
    'M17 16 Q31 24 47 24 L70 33 Q77 36 81 31 Q82 40 66 36 L45 29 Q29 32 17 16 Z',
  ],
  splayed: [
    'M-8 -17 Q3 -22 14 -18 Q30 -24 30 -43 Q34 -57 46 -53 Q54 -49 49 -39 L47 -25 Q56 -38 70 -42 Q82 -46 87 -37 Q90 -31 81 -25 L64 -13 Q83 -22 95 -15 Q106 -9 97 0 Q91 5 68 8 Q88 9 91 18 Q94 29 81 31 Q65 28 53 26 Q29 34 14 19 Q1 23 -8 15 Z',
    'M14 -17 Q20 1 14 19 M47 -25 Q43 -14 35 -10 M64 -13 L53 -7 M68 8 L57 10 M32 1 Q43 5 42 15',
    'M17 16 Q32 24 51 20 Q67 21 87 25 Q84 31 76 29 L53 25 Q33 33 17 16 Z',
  ],
};

function arm({ start, bend, wrist, angle, mirror = false, gesture }, style) {
  const radians = angle * Math.PI / 180;
  const dx = Math.cos(radians);
  const dy = Math.sin(radians);
  const [x, y] = wrist;
  const point = (a, b) => `${a.toFixed(3)} ${b.toFixed(3)}`;
  const place = drawing => drawing.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => {
    const side = mirror ? -Number(b) : Number(b);
    const length = style ? Number(a) * (a > 0 ? 1.1 : 1) : Number(a);
    const breadth = style ? side * 1.09 : side;
    return point(x + length * dx - breadth * dy, y + length * dy + breadth * dx);
  });
  const [outline, detail, shadow, glint] = (style?.[gesture] ?? handDrawings[gesture]).map(place);
  return {
    limb: line(`M${start.join(' ')} C${bend.join(' ')} ${point(x - 36 * dx, y - 36 * dy)} ${point(x + 3 * dx, y + 3 * dy)}`, 29),
    glove: path(outline, 'url(#white)') + path(shadow, '#e2cfaf', 'none') + line(detail)
      + (glint ? line(glint, 2.2, '#fffef8') : ''),
  };
}

export const poses = [
  {
    id: 'P01', title: 'Repouso', emotion: 'neutral',
    hands: [
      { start: [102, 316], bend: [69, 342], wrist: [68, 403], angle: 86, gesture: 'relaxed' },
      { start: [272, 329], bend: [308, 350], wrist: [317, 398], angle: 99, mirror: true, gesture: 'relaxed' },
    ],
    legs: ['M177 419 C170 449 160 472 143 503', 'M246 419 C248 449 242 479 237 503'],
    boots: [9, -5],
  },
  {
    id: 'P02', title: 'Apresentacao', emotion: 'happy', speaking: true,
    hands: [
      { start: [100, 312], bend: [68, 322], wrist: [52, 302], angle: -155, mirror: true, gesture: 'open' },
      { start: [273, 327], bend: [315, 363], wrist: [354, 332], angle: -19, gesture: 'open' },
    ],
    legs: ['M177 419 C167 450 140 465 125 503', 'M248 419 C256 449 262 474 262 503'],
    boots: [-9, 20],
  },
  {
    id: 'P03', title: 'Explicacao', emotion: 'confident', speaking: true,
    hands: [
      { start: [102, 315], bend: [61, 342], wrist: [66, 393], angle: 75, gesture: 'relaxed' },
      { start: [274, 327], bend: [322, 383], wrist: [346, 315], angle: -52, gesture: 'open' },
    ],
    legs: ['M175 420 C169 449 152 481 132 503', 'M250 418 C263 446 246 474 250 503'],
    boots: [-2, 8],
  },
  {
    id: 'P06', title: 'Surpresa', emotion: 'surprise', head: [-27, 5], torso: [-12, 7],
    hands: [
      { start: [88, 321], bend: [36, 369], wrist: [23, 300], angle: -122, mirror: true, gesture: 'splayed' },
      { start: [260, 335], bend: [333, 391], wrist: [357, 300], angle: -56, gesture: 'splayed' },
    ],
    legs: ['M163 426 C143 454 150 476 118 503', 'M238 424 C232 449 272 465 270 503'],
    boots: [-16, 28],
  },
];

export function face(mouth, eyes = 'eyes') {
  return art.head + (art[eyes] ?? eyes) + (mouths[mouth] ?? mouth);
}

export function drawing(pose, mouth = 'closed', eyes = 'eyes', style) {
  const hands = pose.hands.map(hand => arm(hand, style));
  return pose.legs.map(d => line(d, 31)).join('')
    + group(pose.boots[0], 0, 1, art['boot-left'])
    + group(pose.boots[1], 0, 1, art['boot-right'])
    + hands.map(({ limb }) => limb).join('')
    + group(...(pose.torso ?? [0, 0]), 1, art.torso)
    + group(...(pose.head ?? [0, 0]), 1,
      face(pose.faceMouth ?? (pose.id === 'P06' ? 'round-o' : mouth),
        eyes === 'eyes' ? (pose.faceEyes ?? (pose.id === 'P06' ? 'eyes-surprise' : eyes)) : eyes))
    + hands.map(({ glove }) => glove).join('');
}

export function proofs() {
  const poseGrid = [light, dark].map((background, row) => poses.map((pose, index) => {
    const x = 16 + index * 278;
    const y = 56 + row * 370;
    return rect(x, y, 266, 352, background)
      + group(x + 47, y + 16, 0.49, drawing(pose))
      + label(x + 12, y - 7, `${pose.id} / ${pose.title}`);
  }).join('')).join('');
  const mouthGrid = Object.keys(mouths).map((id, index) => {
    const x = 17 + index * 223;
    return rect(x, 55, 211, 261, index % 2 ? dark : light)
      + group(x - 10, 76, 0.68, face(id))
      + label(x + 9, 338, id, 17);
  }).join('');
  return {
    'contact-sheet': svg([0, 0, 1132, 796], rect(0, 0, 1132, 796, '#fcf4e7')
      + label(16, 25, 'Narrador v1 / quatro poses integrais', 21) + poseGrid, 1),
    'mouths-sheet': svg([0, 0, 1132, 370], rect(0, 0, 1132, 370, '#fcf4e7')
      + label(17, 31, 'P02 + P03 / cinco formas de boca', 21) + mouthGrid, 1),
    ...Object.fromEntries(poses.map((pose, index) => {
      const box = [-59, 179, 532, 309];
      return [`closeup-${pose.id}`, svg(box, rect(...box, index % 2 ? dark : light) + drawing(pose))];
    })),
  };
}
