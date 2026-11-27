# Rig por sprites RGBA · lote 006

O CLI lê a fonte, o pacote de sprites, o plano de poses e, opcionalmente, os cues de áudio. Gera um rascunho silencioso em `outputs/pilot-batch-006/<nome>`, exigindo um nome novo. O resultado inclui MP4, prancha, timestamps verificados e evidência com hashes. O modo `--fixture` identifica o resultado como `technical-fixture`. A execução permanece local e o QA editorial permanece pendente.

## Plano `rig.json`

| Campo | Contrato |
| --- | --- |
| `schema_version` | `1` |
| `source_sha256` | SHA-256 da fonte fixa em `Production/characters/references/narrator-v1.png` |
| `canvas` | `{"width":1080,"height":1920,"fps":30,"frames":450}` |
| `sprites` | Lista de `{id,path,sha256,width,height,anchor:[x,y]}`. PNG RGBA de 8 bits. Caminhos relativos ao pacote, com `/` como separador |
| `layers` | IDs das camadas em ordem de trás para frente |
| `poses` | Objeto com fases `idle`, `walk`, `present`, `surprise` e `celebrate`. Cada fase possui keyframes com a forma `{frame,layers:{<camada>:<posição>}}` e quadros locais de 0 a 89 em ordem crescente, incluindo os extremos |
| `blink_sprite` | ID do RGBA de olhos fechados usado nos quadros 44 a 46 |
| `visemes` | Objeto que associa IDs a sprites de boca. O rig oficial exige `closed`, `slightly-open` e `open` para ler as formas do pacote de áudio |

A posição tem a forma `{"sprite":"arm-a","at":[512,914],"scale":[1,1],"angle":0,"bend":[0.25,-0.15]}`. `at` posiciona o anchor do sprite no quadro. A rotação está em graus no sentido horário. `bend` é opcional e aceito nos quatro membros do rig oficial. Seus dois controles são deslocamentos horizontais relativos à altura original do membro. A malha usa 24 faixas trianguladas, com os extremos da curva preservados. Oriente os sprites de membro com o anchor proximal na borda superior e a articulação distal na borda inferior, na mesma coluna. Use `at` como um deslocamento em eixos do quadro a partir dessa ponta para as luvas e botas. A rotação dessas peças é independente.

Camadas obrigatórias da vista oficial `torso`, `head`, `hair`, `nose`, `eyes`, `mouth`, `arm-left`, `arm-right`, `leg-left`, `leg-right`, `glove-left`, `glove-right`, `boot-left`, `boot-right`. Use olhos pie-cut da referência para a pose base e troque olhos, bocas ou sobrancelhas conforme o quadro. Cabeça, cabelo e nariz se deslocam como grupo, com sprite, escala e ângulo fixos. Luvas e botas mantêm seus sprites. Dentro de cada fase, as transformações são interpoladas linearmente e as trocas de sprite ocorrem no próprio keyframe. Nas fronteiras, faça os keyframes corresponderem quando o movimento deve continuar sem corte. Os cues de movimento exigem keyframes explícitos no rig oficial.

Com `--art <pasta>`, deixe `sprites` fora de `rig.json`. O motor usa `manifest.json` do extrator do Monitor e verifica versão, origem, hash da referência e bytes de cada sprite. O plano de poses e a ordem das camadas são definidos em `rig.json`. A dimensão do canvas original no manifesto de extração se refere à prancha, e a dimensão em `rig.json` se refere ao vídeo.

## Cues

Com `--audio <pasta>`, o motor lê `cues.json` v1 com `fps:30`, `frames:450`, `events` ordenados como abaixo e `visemes` na forma `[{id,start_frame,end_frame}]`. Os intervalos são semiabertos, ordenados, sem sobreposição e dentro da janela 180–269. Quadros sem cue usam a boca da pose.

| ID | Quadro |
| --- | ---: |
| blink | 45 |
| step-left | 105 |
| step-right | 135 |
| step-final | 165 |
| speech | 180 |
| surprise | 270 |
| jump | 375 |
| land | 405 |
| close | 435 |

Com `--audio <pasta> --locale pt-BR` ou `en-US`, o motor lê a entrega do Audio 006. Verifica os hashes de `timeline.json` e `mouth-<idioma>.json` com o manifesto e confere a grade de 48 kHz, 1.600 amostras por quadro. A forma `pending-voice` deixa visemas pendentes. A forma `approximate-rms-mouth-opening` segue as três aberturas entregues por quadro, estimadas pela energia da voz. O MP4 continua silencioso e a escuta integrada permanece pendente.

Veja os [comandos e evidências do lote](../../../docs/development/reports/DEVELOPMENT-BATCH-006-REPORT.md).
