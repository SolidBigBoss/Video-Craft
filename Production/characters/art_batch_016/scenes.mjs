export const viewport = { width: 1080, height: 1920 };
export const plate = { width: 1280, height: 2240, offset: [100, 160] };
export const safe = {
  action: [88, 120, 928, 1440],
  caption: [108, 1460, 896, 1670],
  disclosure: [108, 180, 650, 275],
};
export const factors = { background: .35, middle: .72, foreground: 1 };
export const pan = [86.4, 153.6];

export const cameraCases = [{ id: 'neutral', zoom: 1, x: 0, y: 0 }];
for (const zoom of [1, 1.03, 1.08]) {
  for (const [suffix, sx, sy] of [['TL', -1, -1], ['TR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]]) {
    cameraCases.push({ id: (zoom * 100).toFixed(0) + '-' + suffix, zoom, x: sx * pan[0], y: sy * pan[1] });
  }
}

const background = [['sky', -100, -160, 1280, 2240],
  ['distant-paddock', -100, -305, 1280, 2460]];
const wide = ['wheat-field-wide', -100, -640, 1280, 2800];
const fieldDetail = ['wheat-field-detail', -100, -640, 1280, 2800];

// Layer positions use the neutral viewport origin. A fifth value denotes an
// explicit scenic rectangle. Sprite positions use the 014 source anchor.
export const shots = [
  {
    id: 'wheat-gap', label: 'Gancho com emu', reference: 'hook-trigo-e-emu',
    masterFrames: { 'pt-BR': [0, 49], 'en-US': [0, 48] },
    caption: ['Como uma lavoura', 'de trigo'],
    edit: 'Aproximar do olho com zoom de 1,00 a 1,05 e pan +32/-32. Segurar a pose alerta.',
    background, middle: [wide, ['farm-fence', 535, 1105, .91], ['emu-alert', 451, 1260, .92]],
    foreground: [['wheat-standing', 110, 1490, 1.7], ['wheat-standing', 1004, 1510, 1.42]],
    cue: { frames: [5, 39], from: [1, 0, 0], to: [1.05, 32, -32] },
    contacts: [{ layer: 2, source: [376, 920] }],
  },
  {
    id: 'damaged-wheat', label: 'Trigo danificado', reference: 'revelacao-campo-quieto',
    masterFrames: { 'pt-BR': [294, 365], 'en-US': [357, 431] },
    caption: ['As aves danificavam', 'as plantações.'],
    edit: 'Começar com palha em silhueta lateral e aproximar do trigo quebrado com zoom de 1,00 a 1,03 e pan 0/+33.',
    background, middle: [fieldDetail, ['wheat-damage-detail', 520, 1280, .87]],
    foreground: [['wheat-standing', 95, 1460, 1.38], ['wheat-standing', 1020, 1550, 1.36]],
    cue: { frames: [4, 39], from: [1, 0, 0], to: [1.03, 0, 33] },
    contacts: [],
  },
  {
    id: 'birds-scatter', label: 'Dispersão', reference: 'virada-dispersao',
    masterFrames: { 'pt-BR': [467, 527], 'en-US': [523, 592] },
    caption: ['Quando as aves', 'se espalhavam,'],
    edit: 'Abrir a leitura das silhuetas com zoom 1,08 a 1,00 e pan de -48/+30 a 0/0. Usar as passadas como poses fixas e cortar para o plano seguinte.',
    background, middle: [wide, ['emu-alert', 235, 1095, .22],
      ['emu-low', 683, 1165, .27], ['emu-stride', 594, 1290, .63]],
    foreground: [['wheat-standing', 45, 1625, 1.24], ['wheat-standing', 1042, 1590, 1.24]],
    cue: { frames: [0, 44], from: [1.08, -48, 30], to: [1, 0, 0] },
    contacts: [{ layer: 1, source: [376, 920] }, { layer: 2, source: [236, 914] },
      { layer: 3, source: [580, 746] }],
  },
];
