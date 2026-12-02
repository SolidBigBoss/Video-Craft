import { glove, poses } from '../art_batch_012/narrator.mjs';
import { armWidth, gradients, ink, legWidth } from '../production_rig/art.mjs';

export const size = [420, 720];
export const ground = 676;
const path = (d, fill, width = 5.5, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (d, width = 3, stroke = ink) => path(d, 'none', width, stroke);
const tint = (d, fill) => path(d, fill, 0);
const paint = id => `url(#${id})`;
const move = (x, y, art) => `<g transform="translate(${x} ${y})">${art}</g>`;
const layer = (id, art) => `<g id="${id}">${art}</g>`;
const gradient = (id, top, bottom) =>
  `<linearGradient id="${id}" x2="0.24" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
const colors = [
  ['denim', '#6a9ca3', '#37636d'], ['wheat', '#ffdf8d', '#cf8a39'],
  ['shirt', '#e9a16a', '#b6533e'], ['leather', '#a86a4a', '#613b32'],
  ['khaki', '#cec282', '#8c8053'], ['cap', '#a7a476', '#646a49'],
  ['feather', '#94837a', '#51474b'], ['wing', '#82736d', '#554950'],
  ['neck', '#a09b99', '#625d66'], ['bill', '#e6bc83', '#ae7959'],
].map(values => gradient(...values)).join('');

function eye(x, y, scale, angle) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">` +
    tint('M-13 4 C-18 -11 -12 -28 -2 -29 C11 -31 17 -13 17 2 C17 25 8 32 -2 27 Q-9 24 -13 15 L-4 7 Z', ink) + '</g>';
}

function boot(x, mirror, color) {
  return `<g transform="translate(${x} 0) scale(${mirror} 1)">` +
    path('M-30 635 C-50 643 -51 666 -26 671 C-5 675 39 674 60 668 Q75 663 70 648 Z', paint('cream')) +
    path('M-29 590 Q-25 575 20 581 Q30 584 26 602 C25 617 61 614 69 634 C80 657 52 662 26 662 C0 665 -33 660 -39 648 Q-46 633 -31 617 Z', paint(color)) +
    path('M-31 591 Q-32 579 -23 578 Q-1 584 25 574 Q33 574 32 588 Q12 603 -31 591 Z', paint(color), 4) +
    tint('M32 627 C46 619 59 628 62 635 Q62 640 54 637 Q45 632 32 632 Q26 632 32 627 Z', '#f3cf9b') +
    line('M-15 610 Q-6 614 3 610 M-11 617 Q-1 620 8 616', 2.5) + '</g>';
}

function humanHands(id, positions) {
  const pose = { ...poses.find(pose => pose.id === id), hands: positions.map(wrist => ({ wrist })) };
  return positions.map((_, side) => glove(pose, side)).join('');
}

function farmer() {
  return layer('legs', line('M159 482 C162 529 132 549 126 588 M233 480 C241 523 269 550 267 588', legWidth)
    + boot(126, -1, 'leather') + boot(267, 1, 'leather')) +
    layer('arms', line('M135 344 C89 368 55 403 61 447 M238 344 C289 364 320 391 315 434', armWidth)) +
    layer('clothing',
      path('M131 337 Q149 313 180 315 Q218 307 245 331 Q273 338 284 377 Q272 396 252 398 L250 468 Q195 492 133 465 L126 395 Q102 404 87 380 Q93 351 131 337 Z', paint('shirt')) +
      path('M138 337 L154 331 L170 383 Q193 376 222 379 L226 325 L242 331 L241 408 Q258 431 253 485 Q209 508 137 487 Q126 454 143 417 Z', paint('denim')) +
      path('M168 404 Q196 410 221 402 L221 428 Q201 451 172 433 Z', '#588890', 3) +
      tint('M141 457 Q181 488 249 471 L249 483 Q204 504 141 485 Z', '#325962') +
      tint('M152 379 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M227 374 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0', '#f3d394') +
      line('M95 367 Q107 386 126 388 M252 385 Q267 378 274 368', 3, '#874438')) +
    layer('head',
      path('M104 169 C90 131 129 112 179 119 C232 108 274 141 277 194 Q281 231 256 258 L132 269 Q97 246 104 169 Z', paint('leather')) +
      path('M119 218 C114 176 151 146 188 147 C227 141 256 167 266 199 C290 187 305 201 296 217 Q290 229 271 232 C273 291 244 323 201 332 Q156 340 129 302 C103 315 84 289 91 265 Q96 246 117 249 Z', paint('skin')) +
      tint('M133 291 Q185 353 242 305 Q259 287 267 265 Q263 313 218 327 Q167 343 133 291 Z', '#e4a16d') +
      path('M110 223 Q89 187 122 156 L167 152 Q159 166 176 176 Q155 186 138 178 Q142 201 119 212 L123 241 Q113 238 110 223 Z', paint('leather'), 4) +
      line('M102 273 Q108 259 121 272', 3, '#ab6245') +
      eye(187, 205, 1, -20) + eye(237, 195, 0.83, -19) +
      tint('M165 180 Q165 159 195 165 Q202 168 204 173 Q183 170 165 180 Z M220 169 Q226 150 247 159 L252 167 Q234 161 220 169 Z', ink) +
      path('M159 255 C176 251 189 231 209 244 C226 228 246 250 257 240 C257 259 228 271 209 258 C189 275 171 268 159 255 Z', '#734736', 3.5) +
      line('M195 280 Q225 291 242 273', 3.5) +
      move(0, -10, path('M109 154 Q112 93 147 83 Q169 80 189 97 Q219 74 246 95 Q264 115 263 147 Z', paint('wheat')) +
      path('M107 137 Q182 147 262 125 L266 145 Q207 178 110 159 Z', '#8d5140', 4) +
      path('M107 147 Q190 162 275 132 Q303 119 319 134 C339 155 272 182 196 185 C112 192 64 179 67 163 Q67 152 107 147 Z', paint('wheat')) +
      line('M83 163 Q161 181 246 155 M128 124 Q135 96 155 96', 3, '#fff1bc'))) +
    layer('gloves', humanHands('P01', [[61, 447], [315, 434]]));
}

function soldier() {
  return layer('legs', line('M162 472 C163 525 139 557 139 588 M230 470 C237 523 260 548 260 588', legWidth)
    + boot(139, -1, 'leather') + boot(260, 1, 'leather')) +
    layer('arms', line('M138 341 C96 359 68 412 70 452 M249 333 C295 346 323 329 320 284', armWidth)) +
    layer('uniform',
      path('M138 333 Q168 302 206 305 Q237 307 258 329 Q286 331 303 351 Q296 373 279 389 L261 377 Q248 409 258 476 Q205 502 140 479 Q145 425 130 395 L111 409 Q85 401 90 373 Q112 340 138 333 Z', paint('khaki')) +
      tint('M145 455 Q196 478 252 453 L255 474 Q207 497 144 476 Z', '#766744') +
      path('M150 328 L177 313 L190 349 L170 366 Z M200 348 L214 311 L243 326 L221 363 Z', paint('cap'), 4) +
      line('M196 350 Q194 407 201 473', 3.5, '#63543e') +
      path('M143 382 L177 379 L179 402 Q164 409 146 406 Z M217 377 L248 370 L250 394 Q237 404 220 400 Z', '#afa06c', 3) +
      path('M143 436 Q193 447 252 431 L254 447 Q201 466 144 453 Z', '#704837', 3.5) +
      path('M190 436 L213 434 L214 454 L191 456 Z', '#e5bf79', 3) +
      tint('M198 442 L207 441 L207 449 L198 450 Z', '#704837')) +
    layer('head',
      path('M115 189 C116 143 158 121 205 130 C242 130 265 147 275 187 Q289 216 268 245 L135 254 Z', '#47312d') +
      path('M135 193 Q149 159 201 154 Q246 153 261 196 L265 217 Q287 212 295 225 Q292 242 267 246 C267 298 242 328 194 327 Q151 327 128 298 C109 308 88 294 92 271 Q93 251 119 253 Z', paint('skin')) +
      tint('M133 284 Q154 319 198 319 Q240 320 260 283 Q251 325 199 324 Q157 330 133 294 Z', '#e6a471') +
      tint('M116 252 L117 191 Q133 151 190 154 Q174 182 143 189 L135 245 Q128 258 116 252 Z', '#513630') +
      line('M102 276 Q109 265 119 276 M211 279 Q232 267 246 279 M215 288 Q224 292 230 289', 3.5) +
      eye(185, 220, 0.92, -11) + eye(236, 215, 0.76, -12) +
      line('M165 190 Q180 181 202 191 M221 192 Q234 181 246 186', 6) +
      path('M108 174 Q100 153 116 115 C136 79 210 72 249 105 Q273 121 276 148 L261 172 Z', paint('cap')) +
      path('M108 163 Q175 163 252 141 Q267 136 278 144 L290 159 Q218 192 113 179 Z', paint('khaki'), 4) +
      path('M184 174 Q251 159 275 147 Q324 144 323 161 C311 176 253 193 216 190 Z', '#605842', 4) +
      line('M128 123 Q166 91 216 100', 3, '#d6cb95')) +
    layer('gloves', humanHands('P03', [[70, 452], [320, 284]]));
}

function emu() {
  return layer('legs',
    line('M157 446 C161 506 127 526 142 573 Q153 616 114 652 M216 446 C231 502 263 522 247 565 Q230 611 264 652', 24) +
    path('M121 638 Q107 644 94 650 Q66 647 53 655 C41 664 56 672 78 669 Q52 681 89 672 Q110 668 133 668 Q152 660 139 648 Z', paint('bill')) +
    path('M248 638 Q268 633 279 646 Q291 651 316 648 Q338 650 330 659 Q325 664 310 664 C331 669 316 680 285 670 Q265 677 252 666 Q246 662 248 638 Z', paint('bill')) +
    line('M77 669 Q90 662 104 662 M309 664 Q294 658 282 659', 3)) +
    layer('neck',
      path('M187 373 C233 327 228 271 238 223 Q241 196 258 170 L309 187 C272 230 285 286 281 328 Q277 384 251 412 Z', paint('neck')) +
      tint('M207 359 C249 319 231 244 266 197 L275 201 C251 255 264 318 233 363 Z', '#a59b94')) +
    layer('plumage',
      path('M97 362 Q84 353 62 332 Q91 332 118 344 C162 307 243 326 271 375 C304 433 254 485 189 488 C113 496 71 439 77 415 Q56 408 49 386 Q66 390 78 385 Q54 377 44 350 Q77 364 97 362 Z', paint('feather')) +
      tint('M82 415 Q132 478 190 465 Q248 471 274 430 C267 470 222 485 186 485 Q113 491 82 415 Z', '#4d4045') +
      path('M224 384 C196 353 147 355 117 386 L100 403 Q108 418 133 413 Q113 424 124 433 Q138 445 166 433 Q157 449 176 451 C207 447 231 412 224 384 Z', paint('wing'), 4.5) +
      line('M132 413 Q152 406 164 398 M166 433 Q182 426 194 412', 3) +
      line('M101 375 Q139 345 183 350', 4, '#b6a394')) +
    layer('head',
      path('M226 190 C201 157 212 126 232 112 Q221 96 230 79 Q239 100 253 104 Q245 82 262 69 Q261 87 278 100 Q290 82 309 85 L302 105 C335 109 353 136 349 171 C346 207 315 227 275 220 C253 221 235 208 226 190 Z', paint('feather')) +
      path('M242 165 C237 140 258 122 283 130 Q296 117 321 129 Q345 142 341 169 C336 201 313 211 279 207 Q252 207 242 165 Z', paint('cream'), 4) +
      eye(267, 160, 0.87, -19) + eye(312, 152, 0.73, -16) +
      line('M248 135 Q261 125 275 132 M299 127 Q310 117 321 125', 4.5) +
      path('M301 170 C324 153 350 154 377 166 Q393 173 390 182 C385 196 343 201 319 195 Q305 191 301 170 Z', paint('bill'), 4.5) +
      line('M318 181 Q352 187 380 178', 3) +
      tint('M340 164 Q353 160 352 167 Q347 171 340 168 Z', '#765342'));
}

export const cast = [
  { id: 'fazendeiro', label: 'Fazendeiro', feet: [[112, ground], [285, ground]], draw: farmer },
  { id: 'soldado', label: 'Soldado · 1932', feet: [[125, ground], [278, ground]], draw: soldier },
  { id: 'emu', label: 'Emu', feet: [[88, ground], [297, ground]], draw: emu },
];

export function characterSvg(character) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}" viewBox="0 0 ${size.join(' ')}" stroke-linecap="round" stroke-linejoin="round"><title>${character.label}</title><defs>${gradients}${colors}</defs>${character.draw()}</svg>`;
}
