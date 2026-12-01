import { artById, path, place } from '../art_batch_013/art.mjs';

const ink = '#38322b';
const arrival = path('M96 74 Q108 68 124 79 L132 115 L150 132 Q157 140 151 149 Q143 153 135 146 L117 134 L119 154 L140 186 L161 216 Q179 216 181 226 L150 229 L127 206 L107 178 L91 205 L71 227 L44 227 Q41 217 58 213 L74 192 L88 151 L81 116 L70 143 Q65 150 57 145 Q53 140 57 131 L70 96 Q76 83 96 74 Z', ink)
  + path('M91 49 L123 50 L127 60 L135 66 L124 70 Q122 81 109 80 Q94 78 91 67 Z', ink)
  + path('M70 53 Q73 47 83 46 L92 29 Q98 24 107 29 L118 28 Q123 29 128 43 L147 45 Q152 49 143 54 L108 58 Q78 64 70 53 Z', ink);
const departure = path('M99 73 Q125 72 138 92 L150 121 L161 143 Q160 153 150 152 L134 131 L126 115 L128 150 L151 188 L158 217 Q172 221 169 230 L142 230 L128 195 L106 176 L87 190 L71 214 Q65 224 49 220 Q41 216 47 208 L63 199 L73 171 L89 149 L86 118 L74 130 L55 148 Q46 151 43 142 L60 119 L75 91 Q85 81 99 73 Z', '#474037')
  + path('M87 52 Q102 44 128 52 L126 69 Q121 82 104 81 Q90 77 87 65 Z', '#474037')
  + path('M67 51 L84 46 L89 31 Q103 24 121 31 L132 45 Q148 49 144 54 Q112 62 80 59 Q67 57 67 51 Z', '#474037');
const wheat = place(12, 18, 1.02, artById.get('wheat-fallen').art)
  + place(155, 37, .94, artById.get('wheat-fallen').art)
  + path('M35 145 L52 123 L62 131 M311 146 L300 119 L286 126 M158 151 L149 139 M171 145 L183 133',
    'none', '#754d31', 5)
  + path('M93 149 l8 -4 m17 7 l6 -6 m87 4 l6 -3 m15 -1 l6 3 m13 -8 l5 -3',
    'none', '#e4b977', 5);

export const additions = [
  { id: 'detachment-arrival', role: 'person', size: [220, 250], anchor: [108, 230], art: arrival },
  { id: 'detachment-departure', role: 'person', size: [220, 250], anchor: [105, 232], art: departure },
  { id: 'wheat-damage-detail', role: 'prop', size: [400, 175], anchor: [200, 153], art: wheat },
];

const field = [['sky', 0, 0, 1], ['distant-paddock', 0, 0, 1], ['wheat-field-wide', 0, 0, 1]];
const wheatGap = [...field, ['farm-fence', 365, 650, .51],
  ['wheat-standing', 87, 910, 1.2], ['wheat-standing', 463, 911, 1.2]];
export const concepts = [
  { id: 'hook', title: 'Hook · entrada na lavoura', layers: wheatGap },
  { id: 'escalation-damage', beat: 'escalation', title: 'Escalada · trigo danificado', layers: [
    ['sky', 0, -400, 1.5], ['distant-paddock', 0, -400, 1.5], ['wheat-field-detail', 0, -400, 1.5], ['wheat-damage-detail', 272, 696, 1.18],
    ['wheat-standing', 475, 740, 1.13], ['wheat-damage-detail', 246, 909, 1.32],
  ] },
  { id: 'escalation-arrival', beat: 'escalation', title: 'Escalada · chegada', layers: [
    ...field, ['farm-fence', 150, 635, .36], ['detachment-arrival', 341, 714, .64],
    ['farm-worker', 129, 837, .69], ['wheat-standing', 470, 908, 1.12],
  ] },
  { id: 'scatter', title: 'Virada · dispersão', layers: [
    ...field, ['emu-alert', 135, 640, .31], ['emu-stride', 353, 718, .40],
    ['emu-low', 152, 814, .47], ['wheat-standing', 469, 913, 1.01],
  ] },
  { id: 'closure', title: 'Fecho · saída e retorno ao campo', layers: [
    ...wheatGap.slice(0, 4), ['detachment-departure', 339, 707, .43],
    ['farm-worker', 152, 813, .66], ...wheatGap.slice(4),
  ] },
];
