# ENGINE-BATCH-012 · Cena histórica com arte original

**30/11/2026 · `feature/historical-scene-pipeline-012` · base `42b3634`**

A CLI em [historical-scene-012.mjs](../../../Production/engines/historical-scene-012.mjs) preparou a fixture em `tools/scene-batch-012/`. Os oito PNGs do candidato histórico foram conferidos contra o manifesto fixado em `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe` e copiados com ID e SHA-256 no nome. O manifesto integral ficou junto à cena. A origem e os termos internos aparecem também nos registros de asset. As variantes SVG permanecem referenciadas no manifesto de origem.

A montagem PT-BR tem 1080 × 1920 a 30 fps. A sequência apresenta a lavoura, aproxima as aves e termina com uma figura rural genérica e sacos de grãos. Os cortes nos quadros 75 e 158 alternam enquadramentos estáticos. As camadas de céu, campo distante, solo e sprites dão profundidade. As legendas marcam o material como reconstituição ilustrada e remetem aos beats `wheat` e `control` do [tratamento histórico local](../../../Production/engines/huashu/emu-pilot-003.md).

O perfil de engine é `static-composition@1.0.0`, com as capacidades já aceitas pelo adaptador existente. A direção de arte recebeu o identificador local `historical-illustration@1.0.0`. A fixture compreende `storyboard.json` (`editorial-1`), `timeline.json` (v1), `handoff.json`, `art-manifest.json`, `assets/` e o projeto compilado em `hyperframes/`. O [README de handoff](../../../Production/engines/HISTORICAL-SCENE-012.md) registra os comandos e o descritor de voz.

## Evidências

| Execução | Resultado observado |
| --- | --- |
| CLI da cena, validação da timeline e `hyperframes.mjs compile` | Rascunho compilado, 248 quadros, duração de 8,267 s na grade. SHA-256 da timeline `724f3697fd2d748a804bb312e048ec3d28014c236a1b6429c98b7017a0124163`. SHA-256 de `index.html` `291b86e6ccb48aded2aecbf79f2c858aa1a7872405f1ebd65a5e9bebf937c1c8`. |
| FFmpeg `-v error -xerror -i <PNG> -f null -` e FFprobe | Oito PNGs decodificados com saída 0. Relógio PCM16 mono, 48 kHz, 396.000 amostras, 8,250 s. Registro em `Production/logs/diagnostics/engine-batch-012-artifacts.log`. |
| `node --test --test-reporter=tap Production/tests/historical-scene-012.test.mjs Production/tests/editorial-timeline-010.test.mjs Production/tests/scene-timeline-009.test.mjs` | 18/18, sem pulos. Exercita compilação real dos assets, UTF-8, saída existente, manifesto/PNG adulterados, travessia, hash, silêncio e limites amostrais. A entrada de teste com sinal PCM é sintética. Log `Production/logs/tests/engine-batch-012-focused.log`. |
| `node --test --test-reporter=tap --test-concurrency=2 @tests` | 89/89, sem pulos, em 98,689 s. Log `Production/logs/tests/engine-batch-012-full.log`. |
| `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` em Production e Dashboard | Código 103 nas duas áreas antes da descoberta. O Python 3.12 base referenciado pela venv está ausente. Logs `Production/logs/tests/engine-batch-012-python-{Production,Dashboard}.log`. |
| Operações `preview` e `render` do adaptador | Ambas retornaram `blocked` e solicitaram um runtime HyperFrames local auditado. Playback e QA independente permanecem pendentes. |

A suíte completa foi executada em `Production/logs/tests/engine-batch-012-suite/`, com cópias dos arquivos rastreados de Production e Dashboard, do novo gerador e teste, e dos insumos legados de `tools/vc009-suite`. Foi usada a descoberta `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`. A preparação reutilizou Ajv de `engine-010-deps`, Node 24.22.3 e FFmpeg local no PATH. As variáveis `VC_ART_007_*`, `VC_ART_008_FFMPEG`, `VC_ART_010_*`, `VC_ART_011_CANDIDATE`, `VIDEO_CRAFT_AUDIO_FFMPEG` e `VC_HISTORY_012_ART` apontaram aos candidatos, à referência, ao executável e ao pacote histórico locais. A primeira preparação do espelho parou na cópia da referência de narrador por falta da pasta de destino. A execução completa começou após a criação dessa pasta.

## Pendências

O take histórico PT-BR do agente de áudio estava indisponível no fechamento do lote. O WAV da prova é somente o relógio técnico marcado como placeholder. Assim que o take chegar, preparar o descritor com o hash, texto, intervalos reais, origem e licença, e recompilar em uma nova raiz. Com runtime local auditado, reproduzir a cena, revisar enquadramento e legibilidade em celular, escutar a narração e submeter a arte, as fontes e os direitos à revisão independente.

**Marco em 30/11/2026** — O pacote histórico de oito assets íntegros entrou na pipeline editorial e compilou com o adaptador existente. Voz final, playback e aprovações permanecem pendentes.
