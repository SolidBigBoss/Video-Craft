import assert from 'node:assert/strict';
import { readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { containedFile, hash } from '../../engines/limited-animation/contract.mjs';
import { svg } from '../limited_art/art.mjs';
import { beginPackage, bounds, decode, record, renderVectors } from './build.mjs';

const charcoal = '#352c28';
const path = (d, fill, stroke = charcoal, width = 4) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const fill = (d, color) => path(d, color, 'none');
const line = (d, color = charcoal, width = 3) => path(d, 'none', color, width);
const rect = (x, y, width, height, color) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}"/>`;
const place = (x, y, scale, art) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const text = (x, y, label) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI" font-size="20" fill="${charcoal}">${label}</text>`;

const sky = rect(0, 0, 540, 960, '#ead3a5')
  + fill('M0 0 H540 V295 C362 268 195 322 0 309 Z', '#b2c0ab')
  + fill('M0 266 C145 253 280 283 540 233 V340 C315 366 151 337 0 360 Z', '#c8c9a9')
  + fill('M458 251 C410 251 408 177 455 172 C505 167 512 247 458 251 Z', '#fae8b5')
  + fill('M30 181 Q88 153 143 179 Q178 166 208 183 Q188 192 153 191 Q118 199 80 192 Q45 196 30 181 Z', '#e0d9b7')
  + fill('M236 271 Q283 242 332 266 Q363 259 384 270 Q353 281 236 271 Z', '#e9d9b0');

const gum = fill('M-8 4 Q-2 -20 0 -74 L-31 -107 L-24 -111 L2 -87 L5 -125 L12 -127 L10 -71 L39 -105 L47 -108 L12 -52 L12 3 Z', '#595849')
  + fill('M-64 -110 Q-71 -124 -51 -134 Q-48 -157 -22 -158 Q-7 -176 13 -161 Q29 -170 47 -147 Q77 -145 72 -125 Q87 -112 66 -100 Q42 -85 21 -103 Q4 -91 -15 -109 Q-41 -93 -64 -110 Z', '#64765d')
  + fill('M-52 -124 Q-48 -143 -24 -140 Q-6 -162 15 -148 Q36 -152 47 -136 Q64 -137 65 -125 Q44 -116 24 -127 Q3 -114 -15 -126 Q-33 -116 -52 -124 Z', '#829276');

const distance = fill('M0 518 Q99 448 145 454 Q200 451 258 497 Q326 485 374 456 Q433 435 540 485 V960 H0 Z', '#8f9272')
  + fill('M0 555 Q81 515 125 524 Q189 500 258 545 Q333 509 383 513 Q463 484 540 533 V960 H0 Z', '#a8a379')
  + place(432, 551, 0.46, gum) + place(479, 543, 0.31, gum) + place(63, 565, 0.42, gum)
  + fill('M0 584 Q144 553 272 577 Q402 553 540 574 V960 H0 Z', '#bd9e6d')
  + line('M0 625 Q168 580 306 609 Q448 595 540 601 M10 656 Q206 617 347 632 M420 645 Q480 633 540 637', '#a88658', 2);

const grass = line('M0 0 Q-1 -25 -12 -39 M1 0 Q1 -19 9 -31 M-1 0 Q-8 -12 -18 -15 M2 0 Q9 -11 17 -15', '#7f7351', 2.4)
  + line('M-8 -32 L-14 -42 M9 -30 L12 -38', '#ceb587', 2.4);
const field = fill('M0 710 Q184 672 306 708 Q418 723 540 675 V960 H0 Z', '#b88958')
  + fill('M0 785 Q139 748 285 769 Q384 789 540 739 V960 H0 Z', '#a9784e')
  + fill('M263 710 Q244 735 224 766 Q186 817 172 960 H420 Q345 911 305 845 Q256 767 278 710 Z', '#c59a6b')
  + line('M239 796 Q221 827 210 867 M326 875 Q350 913 373 932 M0 854 Q59 838 124 841 M445 912 Q486 890 540 888', '#8d664d', 2)
  + [[38, 746, 0.65], [81, 789, 0.85], [24, 871, 1.25], [145, 898, 0.9],
    [501, 758, 0.65], [472, 833, 0.88], [511, 924, 1.2], [411, 884, 0.95], [91, 943, 1.1]]
    .map(p => place(...p, grass)).join('');

const featherBody = path('M83 231 C114 180 198 173 267 215 Q286 228 300 251 C286 294 249 319 193 323 C145 333 110 303 85 277 L36 259 L60 249 L31 231 Q55 226 83 231 Z', '#675e55')
  + fill('M89 240 C132 201 198 191 249 219 Q206 208 133 253 Q159 258 192 245 Q153 278 104 267 L68 249 Z', '#8a7661')
  + fill('M103 278 Q157 300 222 263 Q202 284 182 292 Q207 300 258 279 Q218 320 168 311 Q125 309 103 278 Z', '#776655')
  + line('M109 240 Q135 221 162 217 M130 250 Q169 224 204 224 M147 264 Q178 249 208 247 M220 241 Q244 234 261 241 M208 282 Q237 266 252 269', '#ac9274', 2.6);
const legs = (far, near) => path(far, 'none', '#746554', 10) + path(near, 'none', '#a48461', 12)
  + line('M190 329 L198 342 M198 344 L206 356', '#c2a077', 2);
const head = (alert) =>
  path('M-16 26 C-44 11 -35 -22 -14 -28 Q11 -43 33 -22 Q44 -12 37 10 Q28 25 13 29 Z', '#756d64')
  + fill('M-20 7 Q-16 -10 7 -17 Q24 -21 34 -11 Q36 1 29 10 Q7 4 -20 7 Z', '#a9a8a0')
  + path('M25 3 Q47 1 62 14 Q44 23 26 17 Z', '#a48974', charcoal, 2.6)
  + line('M39 13 Q50 12 61 14', '#60534b', 1.8)
  + path(alert ? 'M10 -10 C24 -15 30 -1 24 7 C15 13 5 4 10 -10 Z' : 'M9 -4 Q18 -8 27 -1 Q23 9 15 7 Q9 5 9 -4 Z',
    '#f6cb7e', charcoal, 2.4)
  + fill(alert ? 'M22 -7 Q29 -1 23 5 Q16 7 17 0 Z' : 'M24 -3 Q27 3 21 6 Q16 4 18 0 Z', charcoal)
  + line(alert ? 'M6 -17 Q18 -24 27 -16 M-28 -19 L-39 -31 M-19 -27 L-23 -39' :
    'M8 -11 Q18 -12 29 -5 M-27 -21 L-38 -27', charcoal, 3);
const alertEmu = legs('M228 302 Q231 367 268 422 L252 458 M252 458 L289 458 M252 458 L241 468',
  'M185 300 Q184 348 209 386 L188 460 M188 460 L224 461 M188 460 L173 471 M209 462 L217 470')
  + path('M232 226 Q257 183 254 120 Q250 84 270 64 L299 75 Q282 102 286 156 Q297 213 297 253 Q265 278 232 226 Z', '#716b65')
  + line('M267 94 Q259 112 265 147 Q270 183 256 212 M274 172 Q280 196 276 214', '#aca298', 4)
  + featherBody + place(282, 71, 1, head(true));
const lowEmu = legs('M231 306 Q263 347 306 369 L309 419 M309 419 L348 418 M310 419 L298 429',
  'M193 309 Q191 355 153 388 L118 457 M118 457 L151 465 M118 457 L103 468 M140 463 L146 474')
  + path('M240 220 Q309 204 330 243 Q349 271 390 287 L374 316 Q316 310 291 271 Q277 265 255 271 Z', '#716b65')
  + line('M286 229 Q320 226 333 255 Q352 283 378 293', '#a89b90', 4)
  + featherBody + place(390, 304, 0.94, head(false));

const farmer = path('M84 322 L142 322 Q147 392 132 489 L135 525 L83 525 Q75 478 82 422 Z', '#716550')
  + path('M148 316 L200 313 L213 471 L230 519 L174 524 L158 466 L134 376 Z', '#867252')
  + path('M82 497 L135 497 L138 522 Q159 522 163 537 Q137 549 79 540 Z', '#59483d')
  + path('M168 497 L219 494 L227 520 Q250 522 251 537 Q222 548 175 540 Z', '#59483d')
  + path('M104 142 Q132 116 162 125 L186 150 Q210 200 211 312 Q166 350 76 329 L85 200 Z', '#c1a579')
  + fill('M102 153 Q122 180 106 215 L114 328 L88 326 L93 192 Z', '#a58a65')
  + path('M147 148 Q162 177 189 196 L211 209 L236 172 Q244 164 255 176 Q260 182 255 194 L229 248 Q220 263 206 254 L166 230', '#b69a70')
  + path('M236 177 Q238 164 244 160 L244 147 Q245 140 250 147 L252 155 Q267 143 272 155 Q277 165 263 178 L255 191 Z', '#bd855f')
  + path('M99 158 Q76 166 72 194 L54 258 L62 305 Q70 322 85 311 L90 291 L84 260 L112 208', '#bf9f75')
  + path('M64 295 Q65 316 70 330 Q76 342 85 328 L91 309 L87 293 Z', '#bd855f')
  + line('M140 168 L146 318 M117 234 L134 234 L132 258 L114 258 Z M155 238 L177 233 L180 255 L160 262 Z', '#796750', 3)
  + path('M109 116 L113 150 L139 173 L162 152 L159 112 Z', '#bd855f')
  + path('M101 74 Q112 47 147 50 Q171 52 180 84 L190 99 L178 106 Q176 133 150 141 Q128 140 110 121 Q92 122 95 103 Z', '#c88e68')
  + line('M156 90 L164 90 M155 118 Q167 119 174 114 M101 103 Q107 100 112 107', charcoal, 2.8)
  + path('M82 83 Q55 79 72 67 Q83 62 98 61 L111 27 Q132 18 165 31 L176 58 Q206 58 206 69 Q207 79 172 81 Q121 90 82 83 Z', '#806b51')
  + fill('M100 58 Q137 60 175 54 L178 64 Q146 74 97 68 Z', '#574b40')
  + line('M118 30 Q137 26 155 34 M79 71 Q98 76 122 73', '#b0946e');

const fence = path('M38 38 L60 31 L66 164 L39 170 Z M249 16 L272 13 L276 160 L250 165 Z M454 34 L478 41 L477 167 L454 164 Z',
  '#8f7556')
  + path('M54 67 Q159 71 260 53 Q363 55 465 69 L465 86 Q341 70 264 69 Q152 91 56 85 Z M57 110 Q157 116 265 98 Q364 105 465 110 L464 124 Q370 119 268 115 Q153 134 59 126 Z', '#ab8b62')
  + line('M45 53 L46 149 M258 34 L258 51 M260 75 L262 91 M264 125 L264 151 M460 47 L461 63', '#685542', 2.4);
const sacks = path('M38 134 Q30 103 45 78 Q58 61 77 49 L67 34 Q87 24 113 35 L108 50 Q141 73 151 109 Q159 134 135 148 Q73 166 38 134 Z', '#ba9366')
  + fill('M43 121 Q74 152 130 133 Q124 150 76 151 Q56 150 43 139 Z', '#93704e')
  + line('M75 51 Q92 58 111 50 M65 75 Q81 66 84 59 M106 62 Q130 74 138 99', '#6c553f', 3)
  + path('M160 145 Q131 140 141 105 Q154 77 178 72 L177 59 Q198 51 214 62 L206 76 Q228 94 239 119 Q253 151 220 154 Z', '#cea778')
  + line('M177 73 Q190 79 208 75 M212 85 Q225 100 230 114 M158 140 Q180 146 212 145', '#8f6f52', 2.6)
  + line('M74 95 Q85 84 96 87 M82 105 Q99 96 112 99 M176 111 L188 106', '#e1be89', 3);

const source = (id, role, size, anchor, art) => ({ id, role, size, anchor, art });
export const scene = [
  source('sky', 'background', [540, 960], [0, 0], sky),
  source('distant-paddock', 'middle-ground', [540, 960], [0, 0], distance),
  source('dry-field', 'foreground', [540, 960], [0, 0], field),
  source('emu-alert', 'animal', [500, 500], [189, 471], alertEmu),
  source('emu-low', 'animal', [500, 500], [119, 474], lowEmu),
  source('farm-worker', 'person', [300, 560], [156, 544], farmer),
  source('farm-fence', 'prop', [500, 200], [250, 163], fence),
  source('grain-sacks', 'prop', [270, 180], [137, 154], sacks),
];
const provenance = {
  origin: 'Original vector illustrations authored in Production/characters/art_batch_010/history.mjs',
  license: 'Internal Video Craft project artwork. External release pending rights review.',
  media: 'Stylized illustration for historical reconstruction',
};

export function verifyHistory(directory, manifest, ffmpeg) {
  const root = realpathSync(directory);
  assert.deepEqual([manifest.schema_version, manifest.status, manifest.review, manifest.provenance],
    [1, 'candidate', 'pending', provenance]);
  assert.deepEqual(manifest.assets.map(asset => asset.id), scene.map(asset => asset.id));
  const stats = {};
  for (const [index, asset] of manifest.assets.entries()) {
    const { id, role, size, anchor } = scene[index];
    const [w, h] = size.map(value => 2 * value);
    assert.deepEqual([asset.role, asset.anchor, asset.png.width, asset.png.height, asset.svg.width, asset.svg.height],
      [role, anchor.map(value => 2 * value), w, h, w, h]);
    assert.ok(asset.anchor.every((value, axis) => value >= 0 && value < [w, h][axis]), id);
    assert.deepEqual([asset.png.path, asset.svg.path], [`sprites/${id}.png`, `sprite-svg/${id}.svg`]);
    const vector = readFileSync(containedFile(root, asset.svg.path));
    assert.equal(hash(vector), asset.svg.sha256);
    assert.ok(vector.toString('utf8').startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"`));
    const raw = decode(root, asset.png, ffmpeg);
    const { box, partial } = bounds(raw, w, h);
    if (role === 'background') assert.deepEqual(box, [0, 0, w - 1, h - 1]);
    else {
      assert.equal(raw[3], 0, id + ' transparent corner');
      assert.ok(partial > 0 && box[2] > box[0], id + ' antialiased silhouette');
      if (index > 2) assert.ok(box[0] > 0 && box[1] > 0 && box[2] < w - 1 && box[3] < h - 1, id + ' clipped');
    }
    stats[id] = { box, partial };
  }
  return stats;
}

function contactSheet() {
  const art = Object.fromEntries(scene.map(({ id, art }) => [id, art]));
  const panel = [0, 0, 1040, 850];
  const tiles = scene.slice(3).map(({ id, size: [w, h], art }, i) => {
    const x = 480 + (i % 2) * 270;
    const y = 56 + Math.floor(i / 2) * 250;
    const zoom = Math.min(235 / w, 190 / h);
    return rect(x, y, 254, 214, i % 2 ? '#474840' : '#ead9b8')
      + place(x + (254 - w * zoom) / 2, y + (214 - h * zoom) / 2, zoom, art)
      + text(x + 4, y + 239, id);
  }).join('');
  const composition = art.sky + art['distant-paddock'] + place(307, 636, 0.46, art['farm-fence']) + art['dry-field']
    + place(345, 551, 0.49, art['farm-worker']) + place(69, 480, 0.72, art['emu-low'])
    + place(295, 783, 0.56, art['grain-sacks']);
  return svg(panel, rect(...panel, '#f7ebd6') + text(20, 31, 'Emus / estudos de cena e silhuetas')
    + place(20, 56, 0.8, composition) + tiles, 1);
}

function main([mode, ffmpeg]) {
  assert.ok(['build', 'verify'].includes(mode) && ffmpeg, 'Usage: node history.mjs <build|verify> <ffmpeg.exe>');
  const target = fileURLToPath(new URL('../../../tools/art-batch-010/history-candidate', import.meta.url));
  if (mode === 'verify') {
    console.log(JSON.stringify(verifyHistory(target, JSON.parse(readFileSync(join(target, 'manifest.json'), 'utf8')), ffmpeg)));
    return;
  }
  const root = beginPackage(target);
  console.log('Working directory:', root);
  renderVectors(root, Object.fromEntries(scene.map(({ id, size, art }) => [id, svg([0, 0, ...size], art)])),
    { 'contact-sheet': contactSheet() });
  const manifest = {
    schema_version: 1, status: 'candidate', review: 'pending', provenance,
    coordinates: 'PNG pixels, origin at top left. Anchors are placement points relative to each asset.',
    assets: scene.map(({ id, role, size, anchor }) => {
      const dimensions = size.map(value => 2 * value);
      return { id, role, anchor: anchor.map(value => 2 * value),
        png: record(root, `sprites/${id}.png`, ...dimensions),
        svg: record(root, `sprite-svg/${id}.svg`, ...dimensions) };
    }),
  };
  console.log(JSON.stringify(verifyHistory(root, manifest, ffmpeg)));
  writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  renameSync(root, target);
  console.log('Manifest SHA-256:', hash(readFileSync(join(target, 'manifest.json'))));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main(process.argv.slice(2));
