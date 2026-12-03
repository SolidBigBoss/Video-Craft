import assert from 'node:assert/strict';
import { ink } from '../production_rig/art.mjs';

const add = ([x, y], [u, v], scale = 1) => [x + u * scale, y + v * scale];
const delta = ([x, y], [u, v]) => [x - u, y - v];
const unit = vector => vector.map(value => value / Math.hypot(...vector));
const fmt = point => point.map(value => Number(value.toFixed(3))).join(' ');

// Use the actual quadratic hem and its outward normal at the contact.
export function contact({ hem: [a, b, c], t, outward }) {
  const left = add(a, delta(b, a), t);
  const right = add(b, delta(c, b), t);
  const tangent = unit(delta(right, left));
  return {
    point: add(left, delta(right, left), t),
    normal: [-tangent[1] * outward, tangent[0] * outward],
  };
}

const joint = (hem, t, outward, end, tangent, reach, approach, mirror) =>
  ({ hem, t, outward, end, tangent, reach, approach, mirror });

export const anatomy = {
  fazendeiro: {
    arms: [
      joint([[126,395],[102,404],[87,380]], .47, -1, [61,447], [-3,20], 24, 18, 1),
      joint([[284,377],[272,396],[252,398]], .43, -1, [315,434], [2,20], 24, 17, -1),
    ],
    legs: [
      joint([[253,485],[209,508],[137,487]], .76, -1, [126,584], [0,1], 36, 26, -1),
      joint([[253,485],[209,508],[137,487]], .24, -1, [267,584], [0,1], 36, 26, 1),
    ],
  },
  soldado: {
    arms: [
      joint([[111,409],[85,401],[90,373]], .39, -1, [70,452], [-2,20], 22, 18, 1),
      joint([[303,351],[296,373],[279,389]], .46, -1, [327,284], [-2,-20], 36, 22, -1),
    ],
    legs: [
      joint([[258,476],[205,502],[140,479]], .78, -1, [139,567], [0,1], 32, 24, -1),
      joint([[258,476],[205,502],[140,479]], .20, -1, [260,567], [0,1], 32, 24, 1),
    ],
  },
};

const shape = (d, fill, width = 5, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const detail = (d, stroke = ink, width = 2.5) => shape(d, 'none', width, stroke);
const layer = (id, content) => `<g id="${id}">${content}</g>`;

function limb(joint, width) {
  const { point, normal } = contact(joint);
  const { end, tangent, reach, approach } = joint;
  const first = add(point, normal, reach);
  const last = add(end, unit(tangent), -approach);
  return `<path d="M${fmt(point)} C${fmt(first)} ${fmt(last)} ${fmt(end)}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="butt"/>`;
}

export const wristAngle = ({ tangent: [x, y] }) => Math.atan2(y, x) * 180 / Math.PI - 90;

function glove(joint, open) {
  const { end, mirror } = joint;
  const palm = open
    ? 'M-14 14 Q-30 10 -34 24 Q-37 34 -22 38 C-24 54 -15 66 -9 56 Q-8 72 0 67 Q6 66 7 53 C14 64 22 59 24 49 Q32 45 29 34 Q26 18 13 14 Z'
    : 'M-14 14 Q-29 17 -32 29 Q-33 38 -23 38 Q-26 57 -9 62 C4 67 24 59 28 46 Q33 29 16 15 Z';
  const folds = open
    ? 'M-21 36 Q-11 36 -9 45 M-7 29 Q2 26 8 29 M7 53 L8 42 M24 49 L23 40'
    : 'M-23 38 Q-15 32 -8 36 M-6 27 Q2 26 8 28 M-12 53 Q-10 58 -7 59 M1 55 Q3 60 6 60';
  return `<g transform="translate(${fmt(end)}) rotate(${wristAngle(joint)}) scale(${mirror} 1)">` +
    '<g transform="translate(0 15) scale(1.13 1.25) translate(0 -15)">' +
    shape(palm, 'url(#white)') + detail(folds) + '</g>' +
    shape('M-16 0 Q0 -4 16 0 Q19 8 17 18 Q0 24 -17 18 Q-19 8 -16 0 Z', '#f4e5cc') +
    detail('M-11 5 Q0 2 11 5', '#fff9ec', 2) + '</g>';
}

function boot({ end: [x, y], mirror }, military) {
  const work = shape('M-30 73 Q7 69 65 76 L65 83 Q61 89 49 89 H-22 Q-35 88 -34 81 Z', '#4a2c22', 5.5) +
    shape('M-21 0 Q0 -4 21 0 L19 37 Q23 47 44 48 C59 48 70 60 65 73 Q58 80 39 80 H-22 Q-37 77 -32 62 L-24 43 Z', '#9c5b38') +
    detail('M-23 9 Q0 14 20 9 M-20 46 Q-7 53 13 49 M31 56 Q50 51 59 62', '#e0a578') +
    detail('M-25 83 H54', '#b47d55');
  const service = shape('M-30 89 H61 L68 95 L66 105 H57 V108 H45 V105 H29 V108 H17 V105 H-6 V108 H-20 V105 H-30 Z', '#242827', 2.5) +
    shape('M-21 0 H21 L19 45 Q22 62 42 64 Q68 66 68 87 Q66 96 48 97 H-22 Q-34 96 -33 82 L-24 54 Z', '#343937') +
    detail('M-21 10 H20 M25 73 Q45 69 58 77 M-26 86 Q-14 90 1 88', '#737d71') +
    detail('M-15 19 L12 25 L-15 31 L12 37 L-15 43 L12 49', '#a6a896', 3);
  return `<g transform="translate(${x} ${y}) scale(${mirror} 1)">${military ? service : work}</g>`;
}

function replaceOnce(svg, original, revised) {
  assert.equal(svg.split(original).length, 2, original);
  return svg.replace(original, revised);
}

export function refine(id, svg) {
  const { arms, legs } = anatomy[id];
  const military = id === 'soldado';
  svg = replaceOnce(svg, /<g id="legs">.*?(?=<g id="arms">)/,
    layer('legs', legs.map(joint => limb(joint, 27)).join('') +
      legs.map(joint => boot(joint, military)).join('')));
  svg = replaceOnce(svg, /<g id="arms">.*?<\/g>/,
    layer('arms', arms.map(joint => limb(joint, 24)).join('')));
  svg = replaceOnce(svg, /<g id="gloves">.*?(?=<\/svg>$)/,
    layer('gloves', arms.map((joint, index) => glove(joint, military && index === 1)).join('')));

  // Smooth the hair-to-ear transition while retaining the skin silhouette.
  return military
    ? replaceOnce(svg, 'L135 245 Q128 258 116 252 Z', 'L135 236 Q132 249 116 252 Z')
    : replaceOnce(svg, 'Q142 201 119 212 L123 241 Q113 238 110 223 Z',
      'Q139 200 120 212 Q118 227 116 242 Q111 237 110 223 Z');
}
