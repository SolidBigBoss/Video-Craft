export const beats = ['hook', 'setup', 'escalada', 'virada', 'revelacao', 'button'];

// Bars are intentional line breaks. Each entry is a separate editorial cue.
export const captions = {
  'pt-BR': [
    ['Como uma lavoura|de trigo', 'acabou chamando|o Exército?'],
    ['Em mil novecentos|e trinta e dois,', 'agricultores do oeste|da Austrália', 'viram emus aparecer|nas plantações de trigo.'],
    ['As aves danificavam|as plantações.', 'O Exército foi chamado|para controlar os emus.'],
    ['Quando as aves|se espalhavam,', 'o trabalho ficava|mais difícil.', 'Os agricultores pediram|ajuda de novo,', 'e o Exército voltou.'],
    ['A segunda tentativa|teve mais resultado.', 'Mesmo assim,|a operação acabou.', 'Foi essa campanha|de controle', 'que ficou conhecida|como Guerra dos Emus.'],
    ['O nome ficou.', 'E tudo começou|num campo de trigo.'],
  ],
  'en-US': [
    ['How did a wheat field', 'end up calling|in the army?'],
    ['In nineteen thirty-two,', 'farmers in|Western Australia', 'faced an unusual problem|in their wheat fields:', 'emus had moved in.'],
    ['The birds were damaging|the crops.', 'Soldiers were called in|to cull the emus.'],
    ['When the birds scattered,|the job got harder.', 'Farmers asked|for help again,', 'and the army returned.'],
    ['The second attempt|did better.', 'Even so,|the operation ended.', 'That effort|to control the birds', 'became known|as the Emu War.'],
    ['The name stuck.', 'And it all started|in a wheat field.'],
  ],
};

const sky = ['sky', 0, 0];
const paddock = ['distant-paddock', 0, 0];
const soil = ['dry-field', 0, 0];
const wide = [sky, paddock, ['wheat-field-wide', 0, 0]];
const detail = [sky, paddock, ['wheat-field-detail', 0, 0]];
const fence = ['farm-fence', 522, 1140, 0.83];

// In/out points are beat-relative fractions on each locale's measured voice span.
// Camera is a static crop. Layer order is back to front, with positions at the art anchors.
export const edit = [
  [
    ['wheat-gap', 0.57, 0.52, [0, 0, 1], [sky, paddock, soil, fence, ['wheat-standing', 180, 1220, 0.8]], 'Abrir na lavoura e na cerca'],
    ['field-question', 1, 1, [48, 52, 1.10], wide, 'Abrir a perspectiva ao fechar a pergunta'],
  ],
  [
    ['wheatbelt', 0.30, 0.23, [8, 22, 1.04], [...wide, fence], 'Situar a lavoura australiana'],
    ['farmers', 0.68, 0.80, [28, 82, 1.08], [sky, paddock, soil, ['farm-worker', 469, 1300, 0.84], ['grain-sacks', 677, 1350, 0.68], ['farm-crate', 278, 1330, 0.64]], 'Apresentar a figura rural e os grãos'],
    ['emus-arrive', 1, 1, [70, 90, 1.15], [...wide, ['emu-alert', 370, 1120, 0.46], ['emu-low', 566, 1260, 0.52]], 'Revelar as aves em duas profundidades'],
  ],
  [
    ['damaged-wheat', 0.44, 0.48, [25, 105, 1.10], [...detail, ['wheat-fallen', 387, 1290, 0.92], ['emu-forage', 715, 1110, 0.51]], 'Dar escala ao dano com trigo caído e ave forrageando'],
    ['field-edge', 1, 1, [27, 64, 1.06], [...wide, fence], 'Manter o campo vazio durante a menção aos soldados'],
  ],
  [
    ['birds-scatter', 0.28, 0.34, [39, 80, 1.08], [...wide, ['emu-alert', 810, 939, 0.28], ['emu-stride', 396, 1195, 0.69]], 'Sugerir dispersão com poses e profundidades distintas'],
    ['separate-depths', 0.57, 0.62, [70, 105, 1.15], [...wide, ['emu-low', 435, 1010, 0.41], ['emu-stride', 825, 1150, 0.52]], 'Mudar o eixo de atenção para outra ave'],
    ['rural-response', 1, 1, [12, 42, 1.05], [sky, paddock, soil, fence, ['farm-worker-reacting', 494, 1290, 0.83]], 'Voltar à reação rural no novo pedido de ajuda'],
  ],
  [
    ['second-attempt', 0.29, 0.25, [62, 36, 1.13], [...wide, ['emu-alert', 761, 1060, 0.32]], 'Retomar a escala aberta da campanha'],
    ['quiet-field', 0.56, 0.54, [45, 100, 1.12], [...detail, ['wheat-fallen', 420, 1210, 0.72]], 'Marcar o fim da operação no campo quieto'],
    ['field-return', 1, 1, [0, 0, 1], [sky, paddock, soil, fence, ['farm-worker', 590, 1280, 0.66]], 'Retomar a cerca enquanto a narração apresenta o nome'],
  ],
  [
    ['last-look', 0.35, 0.34, [80, 100, 1.18], [...wide, ['emu-alert', 550, 1160, 0.46]], 'Pontuar o nome com uma última vista da ave'],
    ['open-field', 1, 1, [0, 0, 1], [sky, paddock, soil, fence, ['wheat-standing', 180, 1220, 0.8]], 'Fechar no enquadramento inicial e sustentar a pausa'],
  ],
];
