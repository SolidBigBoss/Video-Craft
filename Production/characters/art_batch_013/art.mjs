import { scene } from '../art_batch_010/history.mjs';

const ink = '#352c28';
export const path = (d, fill, stroke = ink, width = 3) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const rect = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
export const place = (x, y, scale, art) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const fill = (d, color) => path(d, color, 'none');
const line = (d, color, width) => path(d, 'none', color, width);
const asset = (id, role, size, anchor, art) => ({ id, role, size, anchor, art });

const plumage = path('M61 208 Q112 154 206 168 Q267 172 299 211 Q279 259 217 269 Q142 287 85 240 L48 227 L65 222 L40 207 Z', '#675e55', ink, 4)
  + fill('M67 215 Q111 174 186 177 Q232 176 255 193 Q195 183 151 212 L174 209 Q129 237 99 229 Z', '#91785f')
  + fill('M112 241 Q181 258 224 222 L209 245 Q249 232 272 216 Q258 253 208 260 Q150 277 112 241 Z', '#786858')
  + line('M104 211 Q128 193 156 192 M133 218 Q154 203 193 199 M177 232 Q211 215 230 217 M224 242 L247 228', '#ae9375', 2.5);
const head = path('M-25 11 Q-36 -9 -16 -20 Q6 -34 28 -17 Q43 -8 32 10 Q24 25 3 26 Q-20 29 -25 11 Z', '#756d64')
  + fill('M-15 4 Q-5 -13 19 -14 Q35 -13 31 1 Q14 -1 -15 4 Z', '#a8a8a0')
  + path('M23 4 Q46 2 57 13 Q47 22 25 17 Z', '#a48974', ink, 2)
  + path('M10 -9 Q24 -13 27 -2 Q25 8 14 7 Q8 3 10 -9 Z', '#f1c07a', ink, 2)
  + fill('M20 -7 Q28 -5 23 4 Q17 7 17 1 Z', ink)
  + line('M-21 -13 L-33 -24 M-10 -21 L-16 -31 M36 13 L53 14', ink, 2);
const legs = (far, near) => line(far, '#675747', 14) + line(far, '#806c54', 8)
  + line(near, '#705d4c', 16) + line(near, '#ad8b67', 10);
const stride = legs('M209 242 Q197 290 141 326 L85 365 M85 365 L102 377 M85 365 L68 367',
  'M182 243 Q187 280 225 313 L290 373 M290 373 L321 373 M290 373 L282 383 M305 373 L314 381')
  + path('M248 191 Q272 161 288 120 Q299 87 327 63 L349 82 Q332 122 326 153 Q317 204 285 231 Z', '#746c63', ink, 4)
  + line('M273 185 Q298 157 305 123 Q313 100 329 84', '#a69a8c', 4)
  + plumage + place(347, 70, 1, head);
const forage = legs('M219 255 Q233 302 222 346 L213 390 M213 390 L248 393 M213 390 L201 399',
  'M163 249 Q156 294 174 335 L159 395 M159 395 L188 396 M159 395 L145 405 M176 396 L185 404')
  + path('M242 188 Q293 178 316 227 Q340 267 329 307 Q323 327 347 346 L328 372 Q291 354 294 319 Q304 281 282 257 Q268 242 250 238 Z', '#746c63', ink, 4)
  + line('M276 206 Q313 230 317 271 Q318 292 310 312 Q304 335 329 354', '#a69a8c', 4)
  + plumage + `<g transform="translate(342 365) rotate(35)">${head}</g>`;

const ear = fill('M0 3 Q-13 -2 -11 -12 Q-5 -13 -5 -8 Q-14 -19 -7 -22 L-3 -17 Q-9 -30 0 -35 Q8 -29 3 -17 L7 -23 Q15 -18 6 -9 Q14 -16 13 -7 Q11 0 0 3 Z', '#e4b977')
  + line('M0 2 L0 -27 M-1 -5 L-9 -12 M1 -11 L8 -18 M-8 -21 L-13 -30 M6 -23 L11 -32', '#b08251', 1.4);
const stalk = (x, y, dx, h) => line(`M${x} ${y} Q${x + dx / 3} ${y - h / 2} ${x + dx} ${y - h}`, '#a97745', 2.5)
  + line(`M${x + dx / 3} ${y - h / 3} q-8 -14 -19 -19 M${x + dx / 2} ${y - h / 2} q6 -11 17 -15`, '#c59758', 2)
  + place(x + dx, y - h, 1, ear);
const standing = [[38, 166, -17, 83], [47, 170, -9, 112], [51, 168, 4, 126], [59, 168, 10, 105],
  [65, 172, 25, 87], [88, 166, 11, 109], [103, 170, 20, 92], [78, 168, 2, 78]]
  .map(args => stalk(...args)).join('');
const fallen = line('M17 95 Q74 85 181 41 M22 97 Q123 92 171 75 M27 99 Q105 105 165 99 M19 93 Q97 74 140 29 M35 97 Q104 70 140 61', '#ad7e4e', 2.5)
  + [[181, 41, 68], [171, 75, 80], [165, 99, 95], [140, 29, 54], [140, 61, 72]]
    .map(([x, y, angle]) => `<g transform="translate(${x} ${y}) rotate(${angle})">${ear}</g>`).join('');

const wide = fill('M0 571 Q124 549 269 569 Q404 550 540 561 V960 H0 Z', '#c8a26c')
  + fill('M0 651 Q212 575 540 586 V613 Q205 629 0 709 Z M0 810 Q245 682 540 648 V695 Q251 759 0 917 Z', '#d9b27b')
  + fill('M0 742 Q236 642 540 625 V638 Q203 677 0 784 Z M78 960 Q273 819 540 721 V746 Q305 855 157 960 Z', '#b28b59')
  + line('M0 633 Q191 579 413 577 M0 723 Q244 641 493 619 M0 844 Q231 721 540 674 M160 950 Q344 820 540 760', '#b9915d', 2)
  + [[18, 854, .56], [72, 818, .42], [466, 704, .32], [488, 780, .48], [13, 795, .83], [407, 793, .94]]
    .map(args => place(...args, standing)).join('');
const detail = fill('M0 565 Q137 528 269 567 Q406 597 540 541 V960 H0 Z', '#bc8d5f')
  + fill('M0 686 Q156 610 254 658 Q420 734 540 624 V748 Q407 792 284 732 Q134 681 0 776 Z', '#d6a675')
  + fill('M0 877 Q129 805 314 824 Q433 839 540 772 V960 H0 Z', '#aa7953')
  + line('M12 780 Q78 760 137 764 M356 777 Q443 777 521 728 M58 881 Q170 824 283 851 M319 909 Q409 917 483 871', '#8d664d', 2.5);

const reaction = path('M89 299 L144 310 L139 416 L123 504 L80 504 L86 409 Z M139 311 L199 295 L210 407 L228 499 L181 503 L156 427 Z', '#807052')
  + path('M81 487 L126 489 L129 511 Q156 515 154 529 Q111 537 76 528 Z M181 491 L225 484 L234 508 Q258 506 260 524 Q223 537 183 529 Z', '#57483c')
  + path('M104 143 Q139 128 164 138 L193 150 Q219 210 201 304 Q170 335 79 313 Q87 253 79 189 Z', '#bda17b')
  + fill('M96 218 Q109 257 98 306 Q118 318 186 311 L197 298 Q138 307 117 285 Z', '#a08662')
  + path('M188 155 Q205 157 213 175 L231 210 L262 187 Q279 179 285 197 L248 245 Q234 259 218 248 L180 219 Z', '#b59a71')
  + path('M256 195 Q256 182 268 174 L275 157 Q280 151 283 158 L281 168 L299 153 Q307 152 307 158 L297 171 L311 162 Q319 163 316 170 L298 190 Q289 202 278 204 Z', '#c58c65')
  + path('M103 149 Q80 151 63 174 L52 206 L33 181 Q24 173 14 182 Q6 192 18 209 L39 241 Q54 262 71 242 L109 199', '#c2a580')
  + path('M32 187 Q20 187 15 176 L9 158 Q9 151 15 152 L24 165 L26 151 Q29 141 35 147 L37 163 Q47 168 45 178 Z', '#c58c65')
  + line('M140 175 L143 303 M156 218 L180 218 L179 242 L159 245 Z', '#78654f', 2.5)
  + path('M112 112 L113 148 L139 170 L160 150 L159 119 Z', '#bd855f')
  + path('M102 74 Q127 48 157 62 Q179 69 178 91 L190 103 L178 111 Q178 142 150 145 Q127 143 112 126 Q94 125 96 111 Q96 103 106 103 Z', '#c88e68')
  + path('M150 92 Q160 84 170 91 Q170 105 158 103 Q151 102 150 92 Z', '#eed9b5', ink, 2)
  + fill('M162 92 Q171 93 167 100 Q160 105 160 97 Z', ink)
  + path('M151 122 Q162 112 174 120 Q171 132 161 132 Q154 131 151 122 Z', '#69433a', ink, 2)
  + line('M148 85 Q157 78 168 82 M103 111 L111 115', ink, 2.5)
  + path('M79 87 Q58 85 73 72 Q82 65 99 63 L109 28 Q135 20 163 34 L175 62 Q201 62 204 72 Q211 84 175 86 Q117 95 79 87 Z', '#806b51')
  + fill('M99 59 Q133 65 173 56 L177 66 Q143 78 96 69 Z', '#55493e');
const crate = path('M18 39 L62 18 L211 26 L243 50 L228 127 L79 141 L21 111 Z', '#ad865e')
  + path('M18 39 L79 64 L243 50 L211 26 L62 18 Z', '#cfab7b')
  + path('M79 64 L243 50 L228 127 L79 141 Z', '#b48b62')
  + line('M23 67 L78 90 L236 75 M25 90 L78 115 L232 101 M47 34 L102 56 M90 24 L151 53 M142 26 L195 48', '#735941', 2.5)
  + path('M88 65 L103 63 L101 137 L86 138 Z M211 55 L226 53 L214 128 L199 130 Z', '#c7a276')
  + line('M94 74 l2 0 M94 126 l2 0 M214 64 l2 0 M207 120 l2 0', '#5e5042', 3);

export const additions = [
  asset('emu-stride', 'animal', [420, 430], [290, 383], stride),
  asset('emu-forage', 'animal', [440, 440], [159, 405], forage),
  asset('wheat-standing', 'prop', [150, 185], [67, 172], standing),
  asset('wheat-fallen', 'prop', [230, 140], [27, 124], place(0, 12, 1, fallen)),
  asset('wheat-field-wide', 'middle-ground', [540, 960], [0, 0], wide),
  asset('wheat-field-detail', 'foreground', [540, 960], [0, 0], detail),
  asset('farm-worker-reacting', 'person', [330, 560], [164, 533], reaction),
  asset('farm-crate', 'prop', [265, 160], [146, 136], crate),
];

export const artById = new Map([...scene, ...additions].map(item => [item.id, item]));
// Asset ID, ground point in the 540 × 960 composition, and scale. Array order is depth order.
export const concepts = [
  { id: 'lavoura-ampla', title: 'Lavoura ampla', layers: [
    ['sky', 0, 0, 1], ['distant-paddock', 0, 0, 1], ['wheat-field-wide', 0, 0, 1],
    ['farm-fence', 425, 635, .36], ['emu-alert', 123, 650, .27],
    ['emu-stride', 324, 695, .38], ['emu-low', 106, 759, .30],
    ['wheat-standing', 71, 908, 1.02], ['wheat-standing', 466, 913, 1.02],
  ] },
  { id: 'detalhe-trigo', title: 'Trigo em detalhe', layers: [
    ['sky', 0, 0, 1], ['distant-paddock', 0, 0, 1], ['wheat-field-detail', 0, 0, 1],
    ['wheat-standing', 472, 690, .82], ['emu-forage', 205, 743, .98],
    ['wheat-fallen', 335, 766, .82], ['wheat-standing', 88, 876, 1.34],
  ] },
  { id: 'reacao-rural', title: 'Reação rural', layers: [
    ['sky', 0, 0, 1], ['distant-paddock', 0, 0, 1], ['dry-field', 0, 0, 1],
    ['farm-fence', 333, 641, .54], ['grain-sacks', 382, 833, .55],
    ['farm-worker-reacting', 278, 823, 1.19], ['farm-crate', 125, 848, .62],
    ['wheat-fallen', 369, 862, .55],
  ] },
];
