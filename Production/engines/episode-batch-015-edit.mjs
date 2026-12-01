import {edit} from './episode-batch-014-edit.mjs';

const field = [['sky', 0, 0], ['distant-paddock', 0, 0], ['wheat-field-wide', 0, 0]];
const detail = [['sky', 0, 0], ['distant-paddock', 0, 0], ['wheat-field-detail', 0, 0]];
const fence = ['farm-fence', 606, 1175, 0.67];
const foreground = ['wheat-standing', 180, 1490, 1.20];

// Preserve every cut boundary. Each composition uses the full vertical canvas.
const compositions = [
  [
    [[...field, fence, ['emu-alert', 600, 1360, 0.82], foreground],
      'Abrir com a silhueta da ave recortada contra o céu acima do trigo'],
    [[...field, ['farm-fence', 465, 1160, 0.85], ['wheat-standing', 860, 1450, 1.08]],
      'Passar da ave ao espaço da lavoura durante a pergunta'],
  ],
  [
    [[...field, ['wheat-standing', 820, 1450, 0.92]], 'Situar a lavoura e a extensão dos sulcos'],
    [[...field, ['farm-worker', 418, 1370, 0.91], ['farm-crate', 705, 1390, 0.75],
      ['grain-sacks', 789, 1455, 0.72]], 'Identificar o agricultor pelo trabalho e pelos grãos'],
    [[...field, ['emu-alert', 333, 1150, 0.43], ['emu-low', 570, 1430, 0.58]],
      'Revelar a segunda ave mais próxima, baixa sobre os sulcos'],
  ],
  [
    [[...detail, ['wheat-standing', 826, 1235, 0.85], ['wheat-damage-detail', 465, 1280, 1.08]],
      'Isolar os talos quebrados e os grãos no chão, abaixo do trigo em pé'],
    [[...field, ['farm-fence', 276, 1160, 0.52], ['detachment-arrival', 665, 1315, 0.92]],
      'Apresentar a chegada pela silhueta do destacamento junto à entrada'],
  ],
  [
    [[...field, ['emu-alert', 795, 1110, 0.31], ['emu-stride', 419, 1390, 0.74]],
      'Abrir distância entre a ave próxima e a ave ao fundo'],
    [[...detail, ['emu-stride', 793, 1175, 0.40], ['emu-low', 320, 1440, 0.72]],
      'Contrapor a pose baixa em primeiro plano à ave distante à direita'],
    [[...field, ['farm-fence', 550, 1175, 0.64], ['detachment-arrival', 785, 1200, 0.48],
      ['farm-worker-reacting', 345, 1440, 0.85]],
      'Mostrar o pedido do agricultor em primeiro plano e o retorno ao fundo'],
  ],
  [
    [[...field, ['detachment-arrival', 307, 1155, 0.48], ['emu-alert', 687, 1320, 0.58]],
      'Retomar a tentativa com o destacamento e a ave em lados distintos do campo'],
    [[...field, fence, ['detachment-departure', 740, 1300, 0.81], ['wheat-fallen', 222, 1435, 0.70]],
      'Marcar o fim com a silhueta de saída e a lavoura ainda danificada'],
    [[...detail, ['wheat-damage-detail', 520, 1280, 0.93]],
      'Voltar à consequência na lavoura enquanto a narração apresenta o nome'],
  ],
  [
    [[...field, ['emu-alert', 542, 1280, 0.52]], 'Pontuar o nome com uma última vista da ave'],
    [[...field, fence, foreground], 'Fechar na cerca e no trigo do primeiro plano, agora com o campo vazio'],
  ],
];

export const edition015 = {
  artHash: 'c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0',
  imageCount: 19,
  version: '1.2.0',
  edit: edit.map((shots, beat) => shots.map(([id, pt, en], index) =>
    [id, pt, en, [0, 0, 1], ...compositions[beat][index]])),
};
