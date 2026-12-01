import assert from 'node:assert/strict';
import { draw as draw011, glove as glove011, poses } from '../art_batch_011/narrator.mjs';
import { ink } from '../production_rig/art.mjs';

export { poses };

// Local x follows the wrist. Signed y is authored for each view of the hand.
const shapes = {
  hangPalm: [
    'M8 -17 C19 -28 29 -46 44 -42 C56 -39 55 -27 45 -19 C61 -26 79 -24 83 -13 C86 -4 79 2 71 4 C91 2 94 24 76 29 L66 30 C77 37 74 49 61 51 C43 54 20 39 8 17 Z',
    'M45 -19 Q35 -12 34 -3 M71 4 Q60 5 53 9 M66 30 Q58 27 50 30',
  ],
  hangBack: [
    'M8 -17 C21 -33 43 -47 60 -45 C74 -43 78 -30 67 -23 C85 -28 96 -14 86 -4 Q80 1 73 2 C88 2 90 19 74 26 Q65 29 49 23 C57 33 50 46 39 43 C25 40 20 26 8 17 Z',
    'M67 -23 Q59 -21 51 -21 M73 2 Q64 1 57 -2 M49 23 Q42 19 39 13',
    'M32 -17 Q36 -20 40 -20 M37 -7 Q41 -11 46 -11',
  ],
  offerIn: [
    'M8 -17 C21 -33 42 -53 64 -57 C80 -60 87 -46 76 -37 L58 -26 C83 -39 109 -44 117 -32 C126 -18 105 -10 80 -3 C105 -10 125 -3 124 10 C123 24 98 24 76 24 C88 34 80 50 66 50 C51 50 44 38 38 31 C24 30 16 25 8 17 Z',
    'M58 -26 Q50 -24 45 -20 M80 -3 Q71 0 66 4 M38 31 Q34 18 46 12 Q53 9 60 14',
  ],
  offerOut: [
    'M8 -17 C17 -29 19 -49 32 -58 C46 -69 58 -54 52 -42 L44 -27 C59 -38 79 -46 94 -42 C110 -38 107 -23 93 -17 L76 -10 C99 -18 124 -17 127 -4 C130 11 107 17 83 17 C100 19 109 29 104 42 C98 57 73 53 53 44 C32 44 16 32 8 17 Z',
    'M44 -27 Q35 -18 29 -15 M76 -10 Q67 -6 60 -3 M83 17 Q72 14 65 17 M45 3 Q51 14 42 22',
  ],
  fanIn: [
    'M8 -17 C22 -40 39 -55 50 -66 C61 -77 76 -67 72 -54 Q67 -43 54 -30 C75 -46 99 -57 110 -47 C123 -35 99 -17 79 -8 C112 -22 133 -20 135 -5 C136 10 105 21 81 21 C99 29 98 47 85 53 C68 61 49 43 44 34 C27 34 17 28 8 17 Z',
    'M54 -30 Q50 -24 44 -21 M79 -8 Q69 -3 64 2 M44 34 C38 19 48 11 61 15',
  ],
  fanOut: [
    'M8 -17 C21 -31 13 -54 24 -67 C35 -80 54 -69 52 -53 L48 -33 C57 -50 72 -66 88 -63 C106 -60 103 -43 89 -30 L71 -13 C92 -29 116 -36 128 -25 C142 -11 111 7 87 12 C110 8 131 17 128 32 C125 49 97 47 71 39 C46 47 20 35 8 17 Z',
    'M48 -33 Q41 -21 34 -15 M71 -13 Q62 -8 57 -2 M87 12 Q76 12 69 16 M42 6 Q51 16 45 25',
  ],
  fistPalm: [
    'M8 -17 C18 -29 34 -41 50 -41 C61 -44 74 -38 77 -29 C93 -30 103 -16 96 -5 C110 1 108 21 95 26 C94 43 78 49 65 45 C47 55 20 36 8 17 Z',
    'M50 -41 C65 -34 66 -18 56 -12 Q49 -7 39 -13 M96 -5 Q82 -12 70 -7 M95 26 Q81 18 68 22',
  ],
  fistBack: [
    'M8 -17 C21 -35 47 -50 66 -46 C76 -44 81 -39 83 -33 C97 -32 105 -23 101 -12 C114 -4 111 13 100 19 C103 33 90 44 73 40 C65 51 48 51 39 41 C24 38 15 27 8 17 Z',
    'M83 -33 Q73 -35 65 -29 M101 -12 Q87 -17 76 -13 M100 19 Q87 14 77 18',
    'M42 -20 Q46 -25 52 -26 M47 -8 Q51 -13 57 -14',
  ],
  point: [
    'M8 -17 C20 -31 41 -38 58 -31 C87 -34 116 -37 118 -33 C134 -30 133 -11 116 -9 L79 -8 C100 -6 103 10 94 19 C98 33 85 43 72 40 C59 53 25 40 8 17 Z',
    'M79 -8 Q70 -14 61 -11 M94 19 Q83 13 71 17 M33 -20 C54 -27 69 -11 59 1 Q53 8 42 5',
  ],
  thumbUp: [
    'M8 -17 C18 -30 32 -35 43 -35 C39 -49 45 -65 44 -76 C43 -93 64 -98 73 -81 C81 -65 71 -46 63 -35 C86 -41 103 -34 101 -20 C115 -14 113 4 103 9 C109 23 95 37 84 36 C70 55 30 39 8 17 Z',
    'M63 -35 C50 -28 48 -15 56 -10 Q63 -7 69 -13 M101 -20 Q87 -26 78 -18 M103 9 Q89 2 78 10',
  ],
  chin: [
    'M8 -17 C19 -29 37 -33 51 -30 C60 -35 76 -32 78 -23 Q79 -17 74 -13 C86 -12 88 1 80 8 C85 17 79 28 69 28 C58 39 29 37 8 17 Z',
    'M74 -13 Q65 -15 59 -11 M80 8 Q72 5 65 8 M41 23 C39 11 48 4 60 6 Q67 9 65 15 Q61 21 55 19',
  ],
  hip: [
    'M8 -17 C23 -32 49 -41 66 -35 C77 -32 81 -23 74 -17 C95 -17 103 -3 94 8 Q89 15 79 14 C91 19 86 34 74 37 C65 52 28 40 8 17 Z',
    'M74 -17 Q64 -22 55 -17 M79 14 Q68 11 59 15 M72 36 C62 39 48 31 45 21 Q44 14 50 12',
  ],
  restPalm: [
    'M8 -17 C16 -30 25 -42 37 -43 C51 -44 55 -32 45 -23 C59 -29 66 -19 63 -9 C74 -8 76 7 67 13 C74 25 65 39 52 39 C34 47 19 32 8 17 Z',
    'M45 -23 Q33 -15 32 -7 M63 -9 Q53 -11 46 -7 M67 13 Q56 9 49 15',
  ],
  restBack: [
    'M8 -17 C19 -34 36 -46 50 -43 C60 -42 66 -32 60 -25 C75 -25 79 -9 69 -3 C80 6 73 20 61 21 C64 37 49 44 39 35 C25 33 17 26 8 17 Z',
    'M60 -25 Q52 -27 44 -22 M69 -3 Q61 -7 53 -2 M61 21 Q52 18 48 13',
    'M31 -17 Q35 -22 39 -23 M33 -6 Q38 -12 44 -13',
  ],
};

export const design = {
  P01: [['hangPalm', 83], ['hangBack', 102]],
  P02: [['offerIn', -115], ['offerOut', -42]],
  P03: [['hangPalm', 76], ['offerOut', -54]],
  P04: [['hangPalm', 88], ['point', -6]],
  P05: [['hip', 2], ['chin', -108]],
  P06: [['fanIn', -103], ['fanOut', -88]],
  P07: [['fistPalm', 118], ['fistBack', 63]],
  P08: [['fanIn', -65], ['fanOut', -115]],
  P09: [['fistBack', -121], ['fistPalm', -58]],
  P10: [['restPalm', 48], ['restBack', 137]],
  P15: [['hip', 2], ['thumbUp', -9]],
};

const path = (d, fill, width = 4.5, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

export function glove(pose, side) {
  const [shape, angle] = design[pose.id][side];
  const [x, y] = pose.hands[side].wrist;
  const [silhouette, folds, back] = shapes[shape];
  const radians = angle * Math.PI / 180;
  const cos = Math.cos(radians), sin = Math.sin(radians);
  const rotate = drawing => drawing.replace(/(-?\d+) (-?\d+)/g, (_, a, b) =>
    `${(Number(a) * cos - Number(b) * sin).toFixed(3)} ${(Number(a) * sin + Number(b) * cos).toFixed(3)}`);
  return `<g id="${pose.id}-glove-${side ? 'left' : 'right'}" transform="translate(${x} ${y})">`
    + path(rotate(silhouette), 'url(#white)') + path(rotate(folds), 'none', 2.6)
    + (back ? path(rotate(back), 'none', 2.2, '#a68e73') : '')
    + path(rotate('M-15 -17 Q-9 -24 12 -21 C23 -19 24 16 13 21 Q-6 25 -14 19 Q-20 1 -15 -17 Z'), '#f4e5cc')
    + path(rotate('M-11 -13 Q-14 0 -10 13'), 'none', 1.8, '#fff9ec') + '</g>';
}

export function draw(pose, mouth, blink) {
  const original = draw011(pose, mouth, blink);
  const oldGloves = pose.hands.map(glove011).join('');
  assert.ok(original.endsWith(oldGloves), pose.id + ' 011 glove layer');
  return original.slice(0, -oldGloves.length) + pose.hands.map((_, side) => glove(pose, side)).join('');
}
