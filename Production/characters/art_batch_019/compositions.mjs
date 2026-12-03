export function svg(width, height, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
}

export const rect = (x, y, width, height, fill, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" rx="${rx}"/>`;
const oval = (x, y, rx, ry, fill) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
export const label = (x, y, value, size, anchor = 'start') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, sans-serif" font-size="${size}" fill="#392e29">${value}</text>`;

export function viewport(sprite, key, x, y, scale, crop = [0, 0, ...sprite.size]) {
  const [left, top, width, height] = crop;
  const content = sprite.vector
    ? sprite.vector.replace(/^<svg[^>]*>|<\/svg>$/g, '')
      .replace(/(id="|url\(#)([\w-]+)/g, '$1' + key + '-$2')
    : `<image width="${sprite.size[0]}" height="${sprite.size[1]}" href="data:image/png;base64,${sprite.png.toString('base64')}"/>`;
  return `<svg x="${x}" y="${y}" width="${width * scale}" height="${height * scale}" viewBox="${[left, top, width, height].join(' ')}">${content}</svg>`;
}

export function place({ sprite, x, y, scale }) {
  return viewport(sprite, sprite.id, x - sprite.anchor[0] * scale, y - sprite.anchor[1] * scale, scale);
}

function cloud(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">` +
    shape('M0 43 C12 29 36 26 57 32 C64 4 109 -10 142 16 C165 9 196 20 204 34 Q238 33 254 48 Q105 61 3 53 Q-4 51 0 43Z', '#eff8db') +
    shape('M37 49 Q120 44 142 37 Q167 41 204 34 Q237 34 254 48 Q151 56 37 49Z', '#cce6d7') + '</g>';
}

function wheat(x, y, scale, flip) {
  return `<g transform="translate(${x} ${y}) scale(${scale * flip} ${scale})">` +
    '<path d="M2 2 Q8 -38 -10 -77 M29 1 Q28 -33 38 -62 M49 3 Q51 -23 64 -43" fill="none" stroke="#99603e" stroke-width="3.5"/>' +
    shape('M-10 -76 Q-29 -80 -27 -98 Q-10 -96 -10 -76 Q-11 -98 2 -105 Q11 -88 -10 -76Z M-4 -62 Q-27 -62 -27 -79 Q-12 -79 -4 -62 Q-2 -80 11 -82 Q15 -68 -4 -62Z M38 -62 Q23 -72 34 -85 Q46 -80 38 -62 Q51 -80 60 -74 Q58 -60 38 -62Z M34 -48 Q19 -54 24 -67 Q36 -64 34 -48 Q43 -63 52 -59 Q51 -46 34 -48Z M64 -43 Q58 -59 72 -64 Q82 -53 64 -43Z', '#9d613a') +
    shape('M-24 -94 Q-13 -93 -12 -80 Q-23 -84 -24 -94Z M1 -100 Q7 -92 -7 -81 Q-6 -95 1 -100Z M-22 -75 Q-11 -74 -7 -65 Q-21 -67 -22 -75Z M8 -78 Q8 -70 -1 -65 Q0 -74 8 -78Z M35 -81 Q42 -77 38 -68 Q31 -75 35 -81Z M55 -72 Q53 -64 42 -64 Q48 -71 55 -72Z M70 -59 Q75 -54 66 -47 Q65 -54 70 -59Z', '#ffd479') +
    '</g>';
}

const gradients = `<defs>
  <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#358bb6"/><stop offset=".42" stop-color="#72c9ce"/><stop offset=".72" stop-color="#d6ebca"/></linearGradient>
  <linearGradient id="field" x2="0" y2="1"><stop stop-color="#ead48a"/><stop offset="1" stop-color="#c98d48"/></linearGradient>
  <linearGradient id="stage" x2="0" y2="1"><stop stop-color="#f2d9a2"/><stop offset="1" stop-color="#d29858"/></linearGradient>
</defs>`;

const vertical = {
  clouds: [[-110, 355, 1.6], [625, 225, 1.35], [718, 523, 1.07]],
  sun: [258, 298, 92],
  hills: [
    'M0 711 Q163 535 389 668 Q467 708 559 685 Q805 490 1080 658 V1920H0Z',
    'M0 807 Q170 767 292 725 Q479 660 665 764 Q853 818 1080 704 V1920H0Z',
    'M0 894 Q236 764 426 809 Q646 849 748 811 Q909 754 1080 807 V1920H0Z',
  ],
  field: 'M0 916 Q345 817 597 875 Q900 927 1080 834 V1920 H0Z',
  furrows: [
    'M0 987 Q230 914 523 902 Q200 948 0 1022Z',
    'M1080 930 Q950 965 732 941 Q942 984 1080 967Z',
    'M0 1120 Q302 986 650 1009 Q303 1018 0 1161Z',
  ],
  stage: 'M0 1231 Q243 1115 572 1172 Q799 1212 1080 1049 V1920H0Z',
  near: 'M0 1720 Q170 1820 423 1784 Q740 1743 1080 1692 V1920H0Z',
  fence: 'M-18 930 Q125 887 247 874 M-18 952 Q111 908 247 896 M18 903V950 M110 876V920 M213 856V903',
  wheat: [[35, 1190, .66, 1], [1010, 1078, .69, -1], [39, 1769, 1.41, 1], [160, 1885, 1.13, -1], [970, 1803, 1.52, -1], [1048, 1900, 1.18, 1]],
};

const horizontal = {
  clouds: [[30, 155, 1.45], [736, 82, 1.22], [1534, 180, 1.76]],
  sun: [1422, 181, 89],
  hills: [
    'M0 432 Q222 239 477 363 Q615 417 793 355 Q1060 230 1251 353 Q1513 447 1920 285 V1080H0Z',
    'M0 436 Q243 369 482 418 Q778 473 1058 390 Q1291 336 1511 420 Q1771 459 1920 371 V1080H0Z',
    'M0 515 Q185 427 422 463 Q722 535 999 455 Q1324 377 1518 467 Q1765 496 1920 437 V1080H0Z',
  ],
  field: 'M0 534 Q239 463 493 493 Q807 541 1060 483 Q1382 406 1569 501 Q1756 547 1920 465 V1080H0Z',
  furrows: [
    'M0 604 Q201 532 494 522 Q230 554 0 636Z',
    'M1920 542 Q1726 600 1519 548 Q1726 622 1920 570Z',
    'M0 713 Q300 605 699 594 Q278 633 0 747Z',
  ],
  stage: 'M0 815 Q473 642 904 684 Q1296 714 1600 608 Q1769 559 1920 578 V1080H0Z',
  near: 'M0 961 Q491 1036 994 982 Q1517 930 1920 909 V1080H0Z',
  fence: 'M-23 576 Q135 530 310 532 M-23 599 Q164 550 310 551 M25 544V597 M139 523V566 M265 508V554',
  wheat: [[73, 734, .75, 1], [1835, 665, .8, -1], [75, 1024, 1.44, 1], [220, 1063, 1.14, -1], [1755, 1011, 1.55, 1], [1893, 1006, 1.34, -1]],
};

export function landscape(width, height, placements) {
  const art = width > height ? horizontal : vertical;
  const [sunX, sunY, radius] = art.sun;
  return svg(width, height, gradients + rect(0, 0, width, height, 'url(#sky)') +
    oval(sunX, sunY, radius * 1.16, radius * 1.16, '#c6e2bd') +
    oval(sunX, sunY, radius, radius, '#fff3bd') +
    art.clouds.map(args => cloud(...args)).join('') +
    art.hills.map((d, index) => shape(d, ['#8cb7a6', '#709681', '#557c64'][index])).join('') +
    shape(art.field, 'url(#field)') + art.furrows.map(d => shape(d, '#c49857')).join('') +
    `<path d="${art.fence}" fill="none" stroke="#7f654c" stroke-width="9"/>` +
    shape(art.stage, 'url(#stage)') + shape(art.near, '#c28b50') +
    art.wheat.slice(0, 2).map(args => wheat(...args)).join('') +
    placements.map(({ x, y, scale, sprite }) => {
      const unit = scale * (sprite.vector ? 1 : 2);
      return oval(x, y - 5, 155 * unit, 16 * unit, '#ad7e52');
    }).join('') + placements.map(place).join('') +
    art.wheat.slice(2).map(args => wheat(...args)).join(''));
}
