# Batch 004 · Guerra dos Emus

27 de novembro de 2026 · `feature/pilot-visual-refinement` · `D:\Video Craft`

## Decisões de imagem

A composição Huashu deriva da abertura aprovada e usa o [tratamento de 42 segundos](../../../Production/engines/huashu/emu-treatment.md), o [corte editorial](../../../Production/engines/huashu/emu-pilot-003.md) e a pesquisa migrada do episódio. A paleta de ardósia, cobre e ocre liga os seis planos. A abertura mantém os cortes nos frames 36 e 98. O plano de detalhe retira a segunda ave do enquadramento para dar leitura ao bico de Emu A.

O cue `emu-call-01` começa no frame 15 (0,500 s), atinge o pico no 23 (0,767 s arredondados) e termina antes do 33 (1,100 s). São 18 frames e 0,600 s. A mandíbula articula a partir do encaixe do bico. A cabeça sobe discretamente e a garganta acompanha o mesmo envelope. O JSON serve de referência para a faixa independente. A coincidência com som gravado ou sintetizado depende de uma validação audiovisual posterior.

| Frames | Cena | Ação |
| --- | --- | --- |
| 0–179 | `alert` | Detalhe de Emu A, revelação do bando e acompanhamento lateral |
| 180–359 | `wheat` | Agricultor examina um talo sobre as fileiras danificadas |
| 360–569 | `control` | Agricultor aponta o campo para a dupla do destacamento, com ave ao fundo |
| 570–809 | `scatter` | Aves tomam rotas independentes enquanto o agricultor vira a cabeça |
| 810–1049 | `withdraw` | Destacamento recua em direção à estrada |
| 1050–1259 | `nickname` | Silhueta atravessa a abertura e o trigo retoma o primeiro plano |

As ações e os percursos são dramatizados. A composição não contém texto fixo.

## Preflight e testes

- No isolamento padrão, o acesso ao Python base retornou `Acesso negado` e as duas venvs retornaram 103. Com o mecanismo de aprovação, o Python base e a venv Piper responderam `Python 3.12.10` com saída 0. A venv B6 executou a suíte a partir de `Production`. O registro inicial está em `Production/logs/diagnostics/pilot-batch-004-preflight.log`.
- Chrome 158.0.8127.88 e Edge 158.0.4370.45 executaram o comando nativo `om check <outputs/huashu-sample-04> --json`, cada um selecionado pelo caminho do executável em `OM_CHROME`. Ambos retornaram 0 após amostrar 24 frames e comparar quatro frames alcançados por dois percursos. O aviso `no-real-material` é esperado para ilustração original em canvas. Registro em `Production/logs/diagnostics/pilot-batch-004-browser.log`.
- Em `Production`, `../tools/b6-venv/Scripts/python.exe -m engines.diagnostics --probe` retornou 0. Os diagnósticos nativos Huashu e Stickman B6 passaram, incluindo o Python de pintura e o pacote completo do B6. O gate editorial do B6 permanece separado. Registro em `Production/logs/diagnostics/pilot-batch-004-engines.json`.
- `node --test Production/engines/huashu/test-pilot-004.mjs` passou 2/2. Cobre limites das seis cenas, cortes, grade do cue, envelope e presença da mandíbula articulada somente na janela em buscas diretas. Registro em `Production/logs/tests/pilot-batch-004-huashu.log`.
- `node --check Production/engines/huashu/render-pilot-004.mjs` retornou 0. O modo `opening` recusou o destino já existente com `EEXIST` e saída 1. Registro da proteção em `Production/logs/tests/pilot-batch-004-output-guard.log`.
- `tools/b6-venv/Scripts/python.exe -m unittest discover -s Dashboard/tests -v` passou 22/22. Registro em `Production/logs/tests/pilot-batch-004-dashboard.log`.
- Em `Production`, `../tools/b6-venv/Scripts/python.exe -m unittest discover -s tests -v` passou 30/30 em 41,134 s com o FFmpeg local, `VIDEO_CRAFT_PIPER_SMOKE=1` e `VIDEO_CRAFT_AUDIO_PILOT` apontado para a fixture do lote 003 do worktree de áudio. O smoke Piper produziu uma frase de 2,554 s. Registro em `Production/logs/tests/pilot-batch-004-production-full.log`.
- O MP4 de revisão 003 manteve SHA-256 `8ad579703720d6df9f47586d71723cda60ffd3af001770c18160eaf9fd14c093`.

## Faixa independente

Em leitura, `D:\Video Craft Audio\tools\audio-batch-004\pilot\cue.json` declarou a mesma grade. Os hashes de `cue.json` e `emu-call-01.wav` conferiram com o handoff. Uma decodificação independente em PCM mono a 48 kHz confirmou 28.800 amostras e reproduziu as medições do pacote. O cálculo usa as amostras não nulas nas pontas e o centro da janela RMS de 10 ms mais forte. Os desvios foram +1,90 ms no início, +8,33 ms no pico e −3,96 ms no fim em relação à grade de imagem. Todos ficam dentro de um frame de 33,33 ms. A faixa ficou separada e sem deslocamento. Os registros estão em `Production/logs/diagnostics/pilot-batch-004-audio-cue.json` e `Production/logs/diagnostics/pilot-batch-004-audio-pcm.json`. A escuta sincronizada a 1× continua pendente.

## Tentativas de captura

- Na raiz de `outputs/pilot-batch-004/`, `alert/scene.mp4` e `opening-board.png` registram a primeira captura. O `opening-qa.json` detectou os cortes em 1,20 s e 3,27 s, sem quadros vazios ou saltos de um frame. O `commands.jsonl` registra a captura com um worker em 204 s e a assinatura automática nos 1,2 s finais. Esse arquivo serviu à inspeção da animação e dos cortes.
- Em `outputs/pilot-batch-004/review/`, a composição desliga a assinatura automática pelo atributo nativo. Com quatro workers a captura retornou 1 por `Page.captureScreenshot timed out after 30000 ms`; o comando e a falha estão em `review/commands.jsonl`. A captura seguinte usou um worker e um destino novo, `visual/`.

## Abertura verificada

A entrega local está em `D:\Video Craft\Production\channels\canal-historia\episodes\guerra-dos-emus\outputs\pilot-batch-004\visual`.

| Arquivo relativo | Verificação | SHA-256 |
| --- | --- | --- |
| `alert/scene.mp4` | Prévia visual de 6 s, H.264, 1080 × 1920, 30 fps, 180 quadros na grade, trilha única de vídeo e decodificação integral | `62b96564a5fd917fa2f537f0bd5b7d79e800cc03f6b535e7456c3f4b2db0b392` |
| `opening-board.png` | Frames 14, 15, 23, 32, 33, 35, 36, 97 e 98 para conferir a abertura, o fechamento do bico e os cortes | `7a8d5ed8d3ae183b6b1ff4e05b4cd7672ae9f2c22de1a1a8b254d2c5dd8fc32d` |
| `cues.json` | Grade de imagem e janela de entrega para o áudio | `1ba4e934e0ef1265c27a1e528fb910647422623525cb4a29bbec9c98f0e19b51` |
| `opening-qa.json` | QA nativo detectou os cortes em 1,20 e 3,27 s, sem saltos de um frame ou intervalos imóveis | `48248b181b26e369f5ee937062661f5e7ec4a987e0997e36f9e51eabc9e27956` |

`alert/ffprobe.json` registra a trilha e as dimensões. A inspeção de `opening-board.png` identificou a abertura da mandíbula no pico e a volta à pose fechada. A prancha nativa `alert/sheets/scene-sheet1.jpg` mostra que o texto automático ficou ausente nas amostras do último plano. O log nativo registra a assinatura desativada.

## Master visual de 42 segundos

O arquivo para reprodução é `wheatbelt-visual-42s.mp4` no diretório `visual/` acima. Ele contém uma trilha H.264, 1080 × 1920, 30 fps e 1.260 quadros decodificados em 42,000 s. Seu SHA-256 é `0617333cc53fc93ed79971fbc0cf421fd8a7bb271b58e761d3719ddf0e510167`.

| Arquivo relativo a `visual/` | Finalidade |
| --- | --- |
| `alert/scene.mp4`, `wheat/scene.mp4`, `control/scene.mp4`, `scatter/scene.mp4`, `withdraw/scene.mp4`, `nickname/scene.mp4` | Capturas nativas com 180, 180, 210, 240, 240 e 210 quadros |
| `concat.txt` | Ordem das seis cenas, unidas por cópia do fluxo de vídeo |
| `scene-board.png` | Prancha com um quadro de cada cena, em ordem |
| `cut-board.png` | Último e primeiro quadro de cada transição entre cenas |
| `ffprobe.json` | Trilha única de vídeo, formato, duração e contagem decodificada do master |
| `master-qa.json` | Métricas de movimento e detecção de cortes do Huashu |
| `sheets/wheatbelt-visual-42s-sheet1.jpg`, `sheets/wheatbelt-visual-42s-sheet2.jpg`, `sheets/wheatbelt-visual-42s-sheet3.jpg` | Pranchas nativas a 2 fps para 0–18, 18–36 e 36–42 s |
| `evidence.json` | SHA-256 de 14 arquivos, seleção dos frames das pranchas e estado editorial pendente |
| `commands.jsonl` | Comandos locais e códigos de saída, com 42 execuções bem-sucedidas |

Cada diretório de cena contém `index.html`, `timing.js`, `check.json`, `ffprobe.json` e os arquivos locais `vendor/om.js`, `vendor/gsap.min.js`, `vendor/GSAP-LICENSE.txt` e `vendor/GSAP-LICENSE.html`. O motor gera o registro `.om/renders.jsonl`. A renderização usou `om check` e `om render --silent --fps 30 --workers 1 --chunk 15 --format mp4` em cada composição. O FFmpeg terminou a decodificação com `-xerror` e o FFprobe confirmou os timestamps de apresentação a cada 1/30 s. A conferência independente reproduziu os 14 hashes e o validador `Production.localization.pilot.master_record` retornou `technical-match` com o mesmo hash. Registros em `Production/logs/tests/pilot-batch-004-hashes.log` e `Production/logs/tests/pilot-batch-004-visual-handoff.json`. Os comandos de reprodução estão no [README do Huashu](../../../Production/engines/huashu/README.md).

As pranchas inspecionadas mostram as seis ações e a continuidade da paisagem. O detector automático identificou cortes em 1,20, 3,27, 6 e 35 s. As transições de 12, 19 e 27 s, com o mesmo campo ao fundo, foram conferidas pelos pares de frames da prancha. O Huashu não sinalizou abertura vazia, saltos de um frame ou intervalos imóveis.

O pacote permanece em rascunho. QA editorial independente, reprodução integrada a 1× e aprovação humana seguem pendentes. A checagem de imagem em movimento deve avaliar a leitura das transições de enquadramento semelhante, o apoio dos pés na corrida e o cue junto à faixa independente. O lote 003 foi preservado.
