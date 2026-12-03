import assert from 'node:assert/strict';

// Match the start of an original path and fail if the 018 drawing changes.
function editPath(svg, start, edit) {
  const matches = [...svg.matchAll(/<path d="([^"]+)"[^>]*\/>/g)]
    .filter(([, d]) => d.startsWith(start));
  assert.equal(matches.length, 1, start);
  const [element, d] = matches[0];
  return svg.replace(element, edit(element, d));
}

function replace(svg, from, to) {
  assert.ok(svg.includes(from), from);
  return svg.replace(from, to);
}

const detail = d => `<path d="${d}" fill="none" stroke="#92563e" stroke-width="3.4"/>`;
const reshape = (svg, start, next) => editPath(svg, start, (element, d) => element.replace(d, next));

function farmer(svg) {
  svg = reshape(svg, 'M119 218',
    'M119 218 C114 176 151 146 188 147 C227 141 253 167 265 196 C281 193 293 201 289 214 Q285 226 270 231 C271 282 252 319 201 330 Q158 338 129 302 C103 315 84 289 91 265 Q96 246 117 249 Z');
  svg = replace(svg, 'translate(187 205) rotate(-20)', 'translate(183 211) rotate(-16)');
  svg = replace(svg, 'translate(237 195) rotate(-19)', 'translate(235 201) rotate(-16)');
  svg = reshape(svg, 'M165 180',
    'M162 183 Q166 165 191 170 Q199 173 201 178 Q180 174 162 183 Z M220 174 Q228 158 244 164 L250 172 Q233 165 220 174 Z');
  svg = editPath(svg, 'M159 255', element =>
    detail('M213 211 Q216 222 227 226 C240 232 233 240 223 239') + element);
  return reshape(svg, 'M195 280', 'M199 279 Q222 289 239 273');
}

function camouflage(svg, start, id, patches) {
  return editPath(svg, start, (element, d) => {
    const marks = patches.map(([fill, shape]) => `<path d="${shape}" fill="${fill}"/>`).join('');
    const outline = element.replace(/fill="[^"]+"/, 'fill="none"');
    return element + `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>` +
      `<g clip-path="url(#${id})">${marks}</g>` + outline;
  });
}

function soldier(svg) {
  for (const [oldColor, color] of [
    ['#cec282', '#536446'], ['#8c8053', '#344739'], ['#a7a476', '#687752'],
    ['#646a49', '#414f38'], ['#766744', '#304336'], ['#63543e', '#26392e'],
    ['#afa06c', '#53674b'], ['#605842', '#354539'], ['#d6cb95', '#a3ac78'],
  ]) svg = replace(svg, oldColor, color);

  svg = camouflage(svg, 'M138 333', 'jacket-camo', [
    ['#778056', 'M82 347 Q114 331 135 345 C166 364 126 370 145 391 Q158 410 119 411 L83 405Z'],
    ['#283e33', 'M238 320 Q262 331 271 347 C277 359 309 349 308 368 Q305 391 273 394 C247 387 251 371 225 367 Q207 357 238 320Z'],
    ['#78855c', 'M260 403 Q236 391 218 410 C208 420 229 433 210 447 Q199 460 224 470 L271 467Z'],
    ['#2b4034', 'M136 414 Q161 405 179 424 C192 435 173 446 190 457 Q200 471 179 488 L132 488Z'],
  ]);
  svg = camouflage(svg, 'M108 174', 'cap-camo', [
    ['#839067', 'M100 104 Q137 90 154 103 C176 119 151 127 172 137 Q187 149 156 157 Q134 162 103 143Z'],
    ['#293f34', 'M207 85 Q229 86 254 106 Q277 121 281 146 Q257 153 236 141 C221 131 243 123 219 114 Q188 107 207 85Z'],
  ]);
  svg = reshape(svg, 'M135 193',
    'M135 193 Q149 159 201 154 Q246 153 261 196 L265 215 Q284 213 291 225 Q291 238 266 246 C263 291 244 325 197 326 Q155 328 128 298 C109 308 88 294 92 271 Q93 251 119 253 Z');
  svg = replace(svg, 'translate(185 220) rotate(-11)', 'translate(184 221) rotate(-14)');
  svg = replace(svg, 'translate(236 215) rotate(-12)', 'translate(235 211) rotate(-14)');
  svg = reshape(svg, 'M165 190', 'M164 191 Q180 181 201 190 M220 184 Q232 175 245 181');
  return editPath(svg, 'M102 276', (element, d) =>
    element.replace(d, 'M102 276 Q109 265 119 276 M198 278 Q222 265 243 272 M209 285 Q218 291 229 286') +
    detail('M215 220 Q218 231 230 236 C242 242 235 251 224 249'));
}

export const refinements = { fazendeiro: farmer, soldado: soldier };
