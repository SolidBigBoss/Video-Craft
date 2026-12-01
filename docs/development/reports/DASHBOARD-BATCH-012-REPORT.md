# Integração e QA comercial · lote 012

2026-11-30 · `feature/integration-qa-012` · base `42b3634`

O painel mantém os estados do processo e o histórico de lotes do Agent Deck. Os dois relatórios de arte têm uma seção consultável mesmo sem execução registrada. A disponibilidade de um relatório indica leitura local do arquivo. O gate comercial exibe a revisão e o SHA-256 vinculados à decisão humana, junto com os resultados por domínio e os impedimentos. Roadmap e decisões continuam sob controle do coordenador.

## Registro das revisões

| Pacote | Revisão inspecionada | Evidência e impedimento |
| --- | --- | --- |
| 008 · preview integrado | Manifesto `448021b9f49b4222fc156fa24097250b9c4c7b67d6e4406c8db5711d18623132` | Os três vídeos e as três pranchas conferem com o inventário. Os três MP4 decodificaram até o fim. Cada vídeo tem 300 quadros H.264, 1080 × 1920, 30 fps e 10 s. PT-BR e EN-US têm AAC a 48 kHz e 10 s. O manifesto declara `candidate`, `review: pending`. Escuta, sincronização percebida e aceite pendentes. |
| 010 · inventário histórico | Manifesto `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe` | 8 assets. O campo fica em `provenance.license` e diz “Internal Video Craft project artwork. External release pending rights review.” O manifesto declara `candidate`, `review: pending`. |
| 011 · arte do narrador | Manifesto `41794a3e8bc288732e0414c1c5924d2e45d085adab3baed422b1dc284c8b8ef5` | Relatório integrado. Manifesto `candidate`, `review: pending`. O escopo de arte 012 registra aceite parcial de pernas/botas para preservar a geometria e pedido aberto de correção das mãos. |
| 012 · arte do narrador | Manifesto `dd9149364ff048e3f89acda8e408fa18299fca398cc727dc873b74844edaedfc`; `foot-preservation.json` `a79005bdbc04c6b08a0bb83591179501ed04e3ed85ec44fc933f0effe9ac6dcd` | Manifesto local registra 11 poses, `candidate`, `review: pending`. O Markdown 012 ainda estava ausente na última consulta. O aceite das mãos e de P05 segue pendente. |
| 012 · cena histórica | Timeline `724f3697fd2d748a804bb312e048ec3d28014c236a1b6429c98b7017a0124163`; handoff `437e8fbf78826e38e078d7223187695cf604fce7232db8cb7d97af9de083d167` | Contrato e 12 assets validados em leitura. PT-BR, 248 quadros a 30 fps, três planos. Timeline `draft`, áudio `timing-only`, arte e direitos `pending`. Há HTML compilado. A reprodução completa com voz final está pendente. |

## Checklist para revisão humana

- [ ] **008.** Reproduzir os três MP4 locais e ouvir PT-BR e EN-US em celular. Conferir troca P02→P03 nos quadros 119–120, fechamento no quadro 150, expressão P06 no quadro 225 e a duração percebida da fala. Anotar versão, timestamp e hash do clipe para cada observação.
- [ ] **011.** Abrir as pranchas antes/depois e os detalhes de P05, P01 e das 11 poses em fundos claro e escuro. Inspecionar a continuidade do braço até o punho, a relação entre as pernas e as botas e os contatos com o chão. Registrar separadamente o retorno sobre botas e o retorno sobre as mãos.
- [ ] **012 · mãos.** Comparar com os PNGs e SVGs 011. Conferir volume, silhueta, palma/dorso e orientação anatômica à escala de celular. Verificar o polegar dobrado e a junção do braço em P05. Conferir o relatório de preservação da região dos pés nas 11 poses e os hashes das bocas e piscadas. Registrar a versão inspecionada e o retorno do revisor.
- [ ] **012 · cena histórica.** Conferir fonte por afirmação e por plano para campo de trigo, emus e reação rural. Identificar a reconstituição estilizada, revisar época e legibilidade das legendas, avaliar foco e continuidade dos cortes e substituir o áudio de marcação por voz final autorizada. Decodificar o MP4 de ponta a ponta e ouvir a mixagem final em celular. Registrar licenças e atribuições por asset, texto e voz. Na timeline inspecionada, os valores de `assets[].license` indicam arte com revisão de direitos pendente, redação interna com revisão pendente e uso interno.
- [ ] **Gate.** Guardar o inventário de arquivos e os hashes de mídia, briefing, etapas e evidências. Arquivar cada revisão anterior com o próprio manifesto e eventual decisão. Antes de emitir uma nova decisão, comparar o SHA-256 do manifesto e dos artefatos com o conjunto que a pessoa efetivamente revisou. Registrar achados separados por técnica, fatos, direitos e editorial. A nota e a autorização ficam pendentes até a avaliação humana. [Formato do gate](../../../Production/quality_assurance/README.md)

## Execuções e reprodução

| Execução | Resultado observado |
| --- | --- |
| Coordenador na base integrada | `../Video Craft/Production/logs/tests/coordinator-012-commercial.log` registra **5/5** e `coordinator-012-dashboard.log` registra **33/33**. São evidências da base integrada. |
| Python no Monitor | `../Video Craft/tools/b6-venv/Scripts/python.exe -B -m unittest discover -s Dashboard/tests -v` e o equivalente para `Production/tests` encerraram com **103 antes da descoberta**. O Python 3.12 base do venv também não ficou acessível pelo caminho nativo nesta sessão. |
| Node focado | `node --check Dashboard/static/dashboard.js` e `node --check Dashboard/tests/smoke_browser.cjs` passaram. `node --test Dashboard/tests/agent_status.test.cjs` passou **9/9**. |
| Node completo | **87/87**, zero saltos, 101,3 s, em espelho temporário. A primeira tentativa direta de executar as fixtures de contrato falhou por resolução do Ajv. O espelho usa o Ajv 8.20.0 existente e os bytes LF do Git para as fixtures cujo SHA-256 é fixo. |
| Chromium com servidor Python | `node Dashboard/tests/smoke_browser.cjs $python $chromium '../Video Craft'` encerrou antes de ouvir em loopback, quando o Python retornou 103. |
| Chromium com fixture | `node Dashboard/tests/smoke_browser.cjs --fixture $chromium` recebeu HTTP 200 da fixture com os lotes 010 e 009, iniciou a navegação e expirou em `Runtime.evaluate`. O Chromium emitiu diagnósticos de GPU e restrição de acesso ou sandbox. |
| Mídia 008 | `ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,r_frame_rate,nb_read_frames,sample_rate,duration -of compact <mp4>` seguido de `ffmpeg -nostdin -v error -xerror -i <mp4> -map 0:v:0 -map "0:a?" -f null NUL` para cada vídeo em `../Video Craft/outputs/pilot-batch-008/local-integration-002/`. Todos os comandos saíram com 0. |
| Cena histórica 012 | `validateScene(readJson(root + '/timeline.json'), root)` do módulo `Production/contracts/scene-timeline.mjs`, com `root='../Video Craft/tools/scene-batch-012'` e Ajv 8.20.0 local. Resultado estrutural válido com paths e hashes dos 12 assets. |

Para validar a revisão atual no ambiente nativo do coordenador, execute os dois comandos de descoberta com o Python 3.12 nativo e o smoke integrado com o Chromium instalado. Execute a partir do Monitor para importar o código do lote. O servidor de teste escuta em loopback e escolhe uma porta efêmera. Use o caminho absoluto do Chrome e mantenha a sandbox ativa.

Para reproduzir o Node completo, extraia `git archive HEAD Dashboard Production docs/development` em um diretório temporário e sobreponha os arquivos alterados do dashboard. Copie os insumos de `../Video Craft/tools/vc009-suite/tools` para `tools` no espelho e o PNG `Production/characters/references/narrator-v1.png` desse mesmo espelho 009 para a posição correspondente. Use Node 26.13.1 em `../Video Craft/tools/node-v26.13.1-win-x64` e os seguintes caminhos absolutos nas variáveis do processo de teste.

| Variáveis | Caminho local usado |
| --- | --- |
| `VC_SCENE_AJV_ROOT` | `%LOCALAPPDATA%/npm-cache/_npx/4b4c857f6efdfb61/node_modules/ajv` |
| `VIDEO_CRAFT_AUDIO_FFMPEG`, `VC_ART_007_FFMPEG`, `VC_ART_008_FFMPEG`, `VC_ART_010_FFMPEG` | `../Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe`. Inclua também seu diretório em `PATH`. |
| `VC_ART_007_SOURCE`, `VC_ART_010_PRIOR` | Em `../Video Craft/tools/vc009-suite`, respectivamente `Production/characters/references/narrator-v1.png` e `tools/rig-batch-008/narrator-limited-v1`. |
| `VC_ART_007_CANDIDATE` | `tools/rig-batch-007/narrator-candidate` do Monitor. |
| `VC_ART_010_NARRATOR`, `VC_ART_010_HISTORY`, `VC_ART_011_CANDIDATE` | Em `../Video Craft Art/tools`, respectivamente `rig-batch-010/narrator-candidate`, `art-batch-010/history-candidate` e `rig-batch-011/narrator-candidate`. |

```powershell
$tests = rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'
& $node --test --test-reporter=tap --test-concurrency=2 @tests
```

O TAP desta execução ficou em `%TEMP%/vc-dashboard-012-378538feb03c4944bf322620601512c1/node-full.log`. A escrita em `Production/logs/tests/` retornou acesso negado. Os resultados capturados estão registrados neste relatório.

Marco de 2026-11-30. Evidências do gate, da mídia 008 e da timeline histórica reunidas no Monitor. A inspeção humana segue pendente. Nenhuma publicação efetuada.
