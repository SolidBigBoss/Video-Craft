export const caption = { x: 108, y: 1460, width: 788, height: 210 };
const sky = ['sky', -54, 0, 1.1];
const hills = ['distant-paddock', -54, -100, 1.1];
const wide = ['wheat-field-wide', -54, -64, 1.1];

export const concepts = [
  {
    id: 'hook-trigo-e-emu', beat: 'hook', shot_014: 'wheat-gap',
    intent: 'Close baixo: o olho do emu acima do trigo apresenta o conflito no primeiro quadro.',
    caption_pt_BR: ['Como uma lavoura', 'de trigo'],
    focal: [660, 390],
    layers: [['sky', -86, -125, 1.16], hills, wide, ['farm-fence', 360, 1100, .64],
      ['emu-alert', 495, 1750, 1.55], ['wheat-standing', 173, 1450, 1.95],
      ['wheat-standing', 938, 1570, 1.55]],
  },
  {
    id: 'hook-campo-aberto', beat: 'hook', shot_014: 'field-question',
    intent: 'Alternativa de abertura: a cerca guia o olhar até a silhueta distante enquanto a pergunta termina.',
    caption_pt_BR: ['acabou chamando', 'o Exército?'],
    focal: [853, 930],
    layers: [sky, hills, wide, ['detachment-arrival', 853, 1090, .39],
      ['farm-fence', 356, 1170, .91], ['wheat-standing', 103, 1380, 1.42],
      ['wheat-standing', 960, 1560, 1.38]],
  },
  {
    id: 'virada-dispersao', beat: 'virada', shot_014: 'birds-scatter',
    intent: 'Três profundidades: passada grande à esquerda, perfil baixo no meio e ave alerta no fundo.',
    caption_pt_BR: ['Quando as aves', 'se espalhavam,'],
    focal: [417, 749],
    layers: [sky, hills, wide, ['emu-alert', 783, 1040, .32],
      ['emu-low', 604, 1180, .42], ['emu-stride', 397, 1380, .87],
      ['wheat-standing', 997, 1590, 1.3]],
  },
  {
    id: 'virada-novo-pedido', beat: 'virada', shot_014: 'rural-response',
    intent: 'Plano médio da reação rural, com figura distante na abertura à direita.',
    caption_pt_BR: ['Os agricultores pediram', 'ajuda de novo,'],
    focal: [440, 560],
    layers: [sky, hills, ['dry-field', -54, -75, 1.1],
      ['detachment-arrival', 797, 1150, .41], ['farm-fence', 82, 1170, .62],
      ['farm-worker-reacting', 435, 1780, 1.35], ['farm-crate', 103, 1480, .52]],
  },
  {
    id: 'revelacao-campo-quieto', beat: 'revelacao', shot_014: 'field-return',
    intent: 'A saída pequena no horizonte dá lugar ao trigo caído em primeiro plano, fechando a operação.',
    caption_pt_BR: ['que ficou conhecida', 'como Guerra dos Emus.'],
    focal: [505, 1230],
    layers: [sky, hills, ['wheat-field-detail', -100, -280, 1.24],
      ['detachment-departure', 724, 1070, .34], ['wheat-damage-detail', 520, 1370, 1.05],
      ['wheat-standing', 30, 1400, 1.14]],
  },
];
