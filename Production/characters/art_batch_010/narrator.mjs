import { drawing, poses as baseline, svg } from '../limited_art/art.mjs';

const gloves = {
  relaxed: [
    'M-7 -16 Q2 -21 14 -18 C24 -25 37 -29 44 -24 Q49 -21 45 -15 C59 -19 69 -11 72 -4 Q76 4 70 11 C77 19 72 27 65 29 C65 36 58 41 50 39 C44 46 36 44 29 38 Q17 32 12 20 Q0 21 -7 14 Z',
    'M13 -17 Q21 -4 15 19 M45 -15 Q39 -13 35 -7 M70 11 Q58 10 52 19 M65 29 Q55 25 49 29 M50 39 Q43 34 41 34',
    'M20 19 Q38 28 66 23 Q65 31 58 31 Q53 40 47 37 Q31 42 20 19 Z',
    'M22 -16 Q31 -23 39 -22',
  ],
  open: [
    'M-8 -17 Q2 -23 16 -19 Q26 -26 35 -42 C43 -54 58 -45 51 -33 Q47 -26 45 -22 Q64 -27 82 -23 C97 -19 97 -7 85 -5 Q75 -3 65 -4 C83 -3 100 1 98 11 C97 19 88 21 79 19 L60 16 C75 19 88 24 83 33 C79 42 69 39 61 36 L45 30 Q28 32 14 19 Q0 22 -8 15 Z',
    'M15 -18 Q21 -2 14 18 M45 -22 Q39 -14 31 -12 M65 -4 Q55 -5 49 -1 M60 16 Q52 13 46 13 M32 -5 Q41 1 38 11',
    'M17 16 Q31 24 47 24 L70 33 Q77 36 81 31 Q82 40 66 36 L45 29 Q29 32 17 16 Z',
    'M53 -18 Q68 -21 81 -18',
  ],
  splayed: [
    'M-8 -17 Q3 -22 14 -18 Q29 -24 30 -43 C32 -53 40 -58 46 -53 Q54 -49 49 -39 L47 -25 C56 -38 75 -47 83 -41 C91 -36 88 -30 81 -25 L64 -13 C75 -19 88 -20 95 -15 C105 -8 101 0 92 3 Q81 6 68 8 C80 8 89 13 91 18 C94 27 88 33 79 30 Q64 28 53 26 Q29 34 14 19 Q1 23 -8 15 Z',
    'M14 -17 Q20 1 14 19 M47 -25 Q43 -14 35 -10 M64 -13 L53 -7 M68 8 L57 10 M32 1 Q43 5 42 15',
    'M17 16 Q32 24 51 20 Q67 21 87 25 Q84 31 76 29 L53 25 Q33 33 17 16 Z',
    'M72 -33 Q77 -37 81 -36',
  ],
  thumb: [
    'M-8 -17 Q4 -23 15 -18 Q24 -23 34 -23 C32 -34 35 -39 35 -48 C34 -57 38 -63 46 -63 C56 -63 61 -51 60 -41 Q59 -31 56 -25 C74 -28 83 -20 78 -10 C85 -5 85 5 78 10 C80 18 74 24 67 25 C63 35 46 37 32 31 Q22 28 14 19 Q1 23 -8 15 Z',
    'M15 -18 Q21 -1 14 19 M56 -25 Q44 -22 43 -13 Q42 -7 49 -5 M78 -10 Q63 -15 51 -10 M78 10 Q62 4 52 9 M67 25 Q56 21 49 23',
    'M18 17 Q33 25 48 27 Q59 29 68 23 Q62 34 47 33 Q30 32 18 17 Z',
    'M41 -48 Q40 -57 46 -57 M61 -20 Q69 -21 74 -17',
  ],
  fist: [
    'M-8 -17 Q3 -22 15 -18 Q22 -22 31 -23 C36 -33 53 -35 60 -27 C68 -29 77 -23 76 -14 C88 -10 88 3 81 9 C86 18 77 28 67 28 C61 36 47 38 35 31 Q22 27 14 19 Q1 23 -8 15 Z',
    'M15 -18 Q20 1 14 19 M31 -23 Q45 -25 49 -14 Q53 -5 42 0 M60 -27 Q62 -20 59 -14 M76 -14 Q65 -17 59 -14 M81 9 Q69 5 60 10 M67 28 Q58 23 52 25',
    'M19 17 Q39 27 57 26 Q72 25 79 18 Q78 26 67 28 Q59 36 46 33 Q29 31 19 17 Z',
    'M48 -28 Q54 -28 57 -25',
  ],
  point: [
    'M-8 -17 Q3 -22 15 -18 Q26 -25 42 -22 C61 -28 87 -29 103 -26 C118 -24 118 -9 104 -8 Q85 -7 64 -7 C76 -6 80 4 75 12 C81 20 72 28 64 28 Q56 41 40 35 Q23 30 14 19 Q1 23 -8 15 Z',
    'M15 -18 Q21 1 14 19 M64 -7 Q52 -10 48 -5 M75 12 Q61 8 55 13 M64 28 Q55 24 49 26 M34 -14 Q50 -13 48 -2 Q46 4 36 6',
    'M19 17 Q36 30 54 28 L64 25 Q61 35 50 35 Q34 35 19 17 Z',
    'M74 -23 Q91 -25 104 -22',
  ],
};

const revisedRight = [
  'M177 419 C169 454 140 476 132 497 Q132 500 132 503',
  'M177 419 C168 444 116 477 114 497 L114 503',
  'M175 420 C169 449 124 479 121 497 L121 503',
  'M163 426 C143 453 109 476 107 497 L107 503',
];
export const initial = baseline.map((pose, index) => ({
  ...pose, legs: [revisedRight[index], pose.legs[1]], blink: pose.id !== 'P06',
  hands: pose.id === 'P06' ? [{ ...pose.hands[0], wrist: [34, 300] }, pose.hands[1]] : pose.hands,
}));

const stroke = (d, width = 4) =>
  `<path d="${d}" fill="none" stroke="#151211" stroke-width="${width}"/>`;
const pupils = (left, right) =>
  `<path d="M${left} c-8 -4 -10 7 -5 15 l7 2 -4 5 c5 7 13 9 14 0 c1 -8 -5 -19 -12 -22 Z M${right} c-7 -3 -8 6 -4 13 l6 2 -4 4 c4 6 11 8 12 0 c1 -6 -4 -16 -10 -19 Z" fill="#151211" stroke="none" stroke-width="0"/>`;
const hand = (side, wrist, angle, gesture, bend, mirror = side === 0) => ({
  start: side === 0 ? [101, 316] : [273, 328], wrist, angle, gesture, bend, mirror,
});
function extra(id, title, emotion, hands, { stance = 0, ...face } = {}) {
  return {
    id, title, emotion, hands, ...face,
    legs: [
      `M177 419 C170 451 ${131 - stance} 474 ${131 - stance} 503`,
      `M248 419 C252 455 ${251 + stance} 476 ${251 + stance} 503`,
    ],
    boots: [8 - stance, 9 + stance],
  };
}

export const joinha = extra('P15', 'Joinha', 'confident', [
  hand(0, [99, 389], 6, 'fist', [56, 376], false),
  hand(1, [341, 306], -19, 'thumb', [314, 365]),
], { stance: 5, blink: true });
export const expansion = [
  extra('P04', 'Apontar', 'determined', [
    hand(0, [70, 398], 88, 'relaxed', [56, 343], false),
    hand(1, [334, 313], -3, 'point', [306, 323]),
  ], { stance: 9, faceEyes: stroke('M179 134 Q192 122 207 127 M239 126 Q257 115 268 123')
    + pupils('212 143', '258 136') }),
  extra('P05', 'Pensativo', 'thinking', [
    hand(0, [117, 365], -4, 'relaxed', [65, 365], true),
    hand(1, [247, 303], -112, 'fist', [315, 369]),
  ], { stance: -5, head: [-4, 2], faceEyes: stroke('M179 139 Q190 123 209 131 M238 125 Q251 107 264 117')
    + pupils('204 138', '248 130') }),
  extra('P07', 'Bravo', 'angry', [
    hand(0, [53, 374], 107, 'fist', [45, 337], false),
    hand(1, [325, 373], 70, 'fist', [326, 335], true),
  ], { stance: 18, head: [7, 9], faceEyes: stroke('M183 133 Q196 132 220 147 M240 141 Q249 130 266 126', 5)
    + pupils('204 149', '250 142'), faceMouth: stroke('M194 224 Q221 202 254 211') }),
  extra('P08', 'Assustado', 'fear', [
    hand(0, [90, 343], -62, 'splayed', [51, 360], true),
    hand(1, [306, 349], -111, 'splayed', [344, 370]),
  ], { stance: -6, head: [-7, 4], faceEyes: 'eyes-surprise',
    faceMouth: stroke('M194 216 Q200 204 208 215 Q217 224 225 213 Q235 203 252 216') }),
  extra('P09', 'Comemorar', 'excited', [
    hand(0, [34, 252], -112, 'fist', [40, 327], true),
    hand(1, [350, 252], -66, 'fist', [333, 344]),
  ], { stance: 15, faceMouth: 'smile-open', faceEyes: 'eyes-surprise' }),
  extra('P10', 'Triste', 'sad', [
    hand(0, [86, 427], 80, 'relaxed', [71, 352], false),
    hand(1, [302, 429], 100, 'relaxed', [310, 362], true),
  ], { stance: -7, head: [3, 12], faceEyes: stroke('M180 141 Q194 136 204 124 M241 118 Q253 131 264 130')
    + pupils('199 152', '247 146'), faceMouth: stroke('M196 219 Q224 201 253 219') }),
];

export const poses = [...initial, ...expansion, joinha].sort((a, b) => a.id.localeCompare(b.id));
export const draw = (pose, mouth, blink) => drawing(pose, mouth, blink ? 'eyes-blink' : 'eyes', gloves);

const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const label = (x, y, value) => `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="18" fill="#211b18">${value}</text>`;
const place = (x, y, scale, content) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const panel = (id, x, y, w, h, background, content) =>
  `<defs><clipPath id="${id}">${rect(x, y, w, h, background)}</clipPath></defs>`
  + rect(x, y, w, h, background) + `<g clip-path="url(#${id})">${content}</g>`;
const backgrounds = ['#f6e6ca', '#303d46'];

export function narratorProofs() {
  const compare = (pose, box, scale) => {
    const [left, top, width, height] = box;
    const w = width * scale, h = height * scale;
    const sheet = [0, 0, 2 * (w + 16) + 16, 2 * (h + 42) + 16];
    return svg(sheet, rect(...sheet, '#fcf4e7')
      + backgrounds.map((bg, row) => [drawing(baseline.find(p => p.id === pose.id)), draw(pose)]
        .map((art, col) => {
          const x = 16 + col * (w + 16), y = 40 + row * (h + 42);
          return label(x, y - 8, `${pose.id} / ${col ? '010' : '008'}`)
            + panel(`panel-${row}-${col}`, x, y, w, h, bg, place(x - left * scale, y - top * scale, scale, art));
        }).join('')).join(''), 1);
  };
  const gallery = svg([0, 0, 1200, 1200], rect(0, 0, 1200, 1200, '#fcf4e7')
    + poses.map((pose, index) => {
      const x = 12 + index % 4 * 298, y = 32 + Math.floor(index / 4) * 396;
      return label(x, y - 8, `${pose.id} / ${pose.title}`) + rect(x, y, 280, 356, backgrounds[index % 2])
        + place(x + 43, y + 12, 0.48, draw(pose));
    }).join(''), 1);
  return {
    'contact-sheet': gallery,
    ...Object.fromEntries(initial.flatMap(pose => [
      [`before-after-${pose.id}`, compare(pose, [-60, 0, 540, 660], 0.5)],
      [`closeup-hands-${pose.id}`, compare(pose, [-60, 188, 540, 332], 1)],
      [`closeup-support-${pose.id}`, compare(pose, [-12, 390, 400, 268], 1)],
    ])),
    'blink-and-mouths': svg([0, 0, 600, 340], rect(0, 0, 600, 340, '#fcf4e7')
      + label(12, 24, 'P02 / boca aberta, olhos abertos e piscada')
      + backgrounds.map((bg, index) => panel(`eyes-${index}`, 12 + 294 * index, 36, 282, 292, bg,
        place(-11 + 294 * index, 64, 0.93, draw(initial[1], 'open', index === 1)))).join(''), 1),
    'closeup-P15': svg([0, 0, 948, 286], rect(0, 0, 948, 286, '#fcf4e7')
      + label(12, 24, 'P15 / polegar e apoio do outro punho na cintura')
      + backgrounds.map((bg, index) => panel(`thumb-${index}`, 12 + 468 * index, 36, 456, 238, bg,
        place(2 + 468 * index, -175, 1, draw(joinha)))).join(''), 1),
  };
}
