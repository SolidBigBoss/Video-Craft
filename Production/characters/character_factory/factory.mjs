import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { draw, poses } from '../art_batch_012/narrator.mjs';
import { ankle, place } from '../art_batch_011/narrator.mjs';
import { face, mouths, svg } from '../limited_art/art.mjs';
import { ink, sprites } from '../production_rig/art.mjs';

const art = Object.fromEntries(sprites.map(part => [part.id, part.art]));
const poseById = new Map(poses.map(pose => [pose.id, pose]));
const defaultPoses = ['P01', 'P02', 'P04', 'P15'];
const box = [-60, -150, 540, 960];
const hash = content => createHash('sha256').update(content).digest('hex');
const path = (d, fill, stroke = ink, width = 5.5) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const palettes = {
  teal: ['#79b9ac', '#327671', '#265954', '#70ae9e'],
  plum: ['#af86bb', '#75517f', '#553755', '#aa83b3'],
  ochre: ['#edb967', '#aa692d', '#794323', '#d89450'],
};
const hair = {
  waves: path('M102 199 C72 201 56 175 68 151 C48 131 59 103 80 93 C65 70 90 46 120 51 C132 22 166 23 186 42 C210 19 241 31 254 53 C283 59 295 87 276 108 C288 129 276 146 263 157 L246 193 L113 220 Z', '#553735')
    + path('M80 119 C83 107 94 99 109 100 M105 77 C117 63 134 62 147 69 M169 53 C181 46 195 51 205 63 M222 64 C237 58 252 68 256 81', 'none', '#a87460', 5),
  sweep: path('M94 215 C61 192 67 155 77 133 C64 110 80 69 107 54 C143 29 181 38 209 53 Q247 37 267 57 Q292 89 265 115 L269 186 L122 231 Z', '#41383b')
    + path('M94 115 C104 76 151 52 191 62 M109 126 C122 94 155 74 183 76', 'none', '#906f69', 5),
};
const fringe = {
  waves: 'M103 181 C91 161 103 132 125 126 C126 105 146 89 170 93 C186 72 214 75 226 93 C251 90 265 102 269 121 Q267 111 260 101 C246 88 227 89 213 101 C196 92 180 101 168 120 Q155 148 151 169 C137 166 130 183 122 192 Q112 195 103 181 Z',
  sweep: 'M103 189 C93 161 107 125 132 107 C163 83 205 82 248 89 Q267 93 264 100 C233 88 201 91 176 103 C164 122 153 140 153 159 Q147 177 129 183 L119 195 Z',
};
const jaw = {
  round: 'C290 230 269 267 236 272 C203 277 172 252 154 229',
  square: 'C283 215 274 247 255 262 C240 278 219 276 198 270 Q170 255 154 229',
};

function checked(value, options, name) {
  assert.ok(Object.hasOwn(options, value), `Opção inválida para ${name}: ${value}`);
  return value;
}

function variantHead(style) {
  return hair[style.hair]
    + path(`M148 127 C164 91 199 83 230 89 C267 93 283 131 283 174 ${jaw[style.face]} C134 243 112 230 111 211 C109 192 126 184 142 192 Q142 155 148 127 Z`, 'url(#skin)')
    + path('M118 209 Q127 197 140 207', 'none', '#a65433', 2.8)
    + path('M246 166 C248 174 256 176 261 181 Q266 188 258 192 Q252 195 245 191', 'none', '#925033', 3.4)
    + path('M251 180 Q255 181 258 184', 'none', '#fff0d0', 2.2)
    + path(fringe[style.hair], style.hair === 'waves' ? '#553735' : '#41383b', ink, 4);
}

export function createCharacter(spec) {
  assert.match(spec.id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
  assert.ok(spec.id.length <= 64);
  const style = {
    hair: checked(spec.hair, hair, 'hair'),
    face: checked(spec.face, jaw, 'face'),
    palette: checked(spec.palette, palettes, 'palette'),
    shoes: checked(spec.shoes, palettes, 'shoes'),
  };
  const selected = spec.poses ?? defaultPoses;
  assert.ok(Array.isArray(selected) && selected.length > 0 && selected.length <= poses.length);
  assert.equal(new Set(selected).size, selected.length, 'Poses duplicadas');
  const vectors = new Map();
  for (const id of selected) {
    assert.ok(poseById.has(id), `Pose desconhecida: ${id}`);
    const pose = poseById.get(id);
    const eyes = pose.faceEyes ?? (id === 'P06' ? 'eyes-surprise' : 'eyes');
    const mouth = pose.faceMouth ?? (id === 'P06' ? 'round-o' : 'closed');
    const original = place(...(pose.head ?? [0, 0]), 1, face(mouth, eyes));
    const revised = place(...(pose.head ?? [0, 0]), 1,
      variantHead(style) + (art[eyes] ?? eyes) + (mouths[mouth] ?? mouth));
    const drawing = draw(pose);
    assert.equal(drawing.split(original).length, 2, `Camada da cabeça: ${id}`);
    const body = drawing.replace(original, revised)
      .replace(/<path d="M213 332 [^"]+"[^>]+\/>/, path('M216 332 H247 L244 356 Q231 368 218 356 Z', '#f5e2bd', ink, 2.8));
    const [shirtTop, shirtBottom, shirtShadow] = palettes[style.palette];
    const [shoeTop, shoeBottom, shoeShadow, cuff] = palettes[style.shoes];
    const vector = svg(box, body)
      .replaceAll('#ff482c', shirtTop).replaceAll('#bc190d', shirtBottom).replaceAll('#ab1a11', shirtShadow)
      .replaceAll('#fb3e24', shoeTop).replaceAll('#ae170e', shoeBottom)
      .replaceAll('#651e17', shoeShadow).replaceAll('#ff6544', cuff).replaceAll('#c92414', shoeBottom);
    vectors.set(id, { vector, wrist: pose.hands.map(hand => hand.wrist),
      ankles: pose.boots.map((_, index) => [ankle(pose, index), 502]) });
  }
  return { id: spec.id, style, vectors };
}

export async function writeCharacter(character, output, rasterize) {
  const entries = [];
  for (const [id, pose] of character.vectors) {
    const basename = id.toLowerCase();
    const vector = pose.vector;
    const png = rasterize ? await rasterize(Buffer.from(vector)) : undefined;
    entries.push({ id, vector, png, basename, wrist: pose.wrist, ankles: pose.ankles });
  }
  await mkdir(output);
  const manifest = {
    version: 1, id: character.id, template: 'rubber-hose-narrator-012',
    status: 'pending-human-review', style: character.style, canvas: [1080, 1920], viewBox: box,
    poses: [],
  };
  for (const { id, vector, png, basename, wrist, ankles } of entries) {
    const files = [{ name: basename + '.svg', sha256: hash(vector) }];
    await writeFile(join(output, files[0].name), vector);
    if (png) {
      files.push({ name: basename + '.png', sha256: hash(png) });
      await writeFile(join(output, files[1].name), png);
    }
    manifest.poses.push({ id, anchors: { wrist, ankles }, files });
  }
  await writeFile(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}
