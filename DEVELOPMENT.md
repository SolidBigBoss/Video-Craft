# Production stabilization

## 2026-11-26 · Development batch 001

- Standardized worker input and output on UTF-8, including redirected Python streams on Windows and the existing Codex adapter. The runner records JSONL start, retry, result and failure events. Diagnostics hold fixed reason codes, exit status and byte counts. Captured subprocess text is temporary and excluded from events and the production log. Stdout responses are limited to 1 MiB before decoding.
- Added a retry budget from 0 to 5, default 0. Set `retries` in the provider config or override it with `--retries`. A worker timeout or explicit exit 75 can retry with bounded backoff. Workers must reserve exit 75 for temporary failures, such as brief local resource contention. Other nonzero exits, invalid manifests and terminal results such as `blocked` get no retry. Failures leave the last submitted manifest intact, and the CLI can continue to an independent stage.
- Declared direct inputs for each stage and fingerprinted the exact JSON sent to workers. A changed input prevents submission. Missing or modified assets invalidate their stage and make downstream stages wait. The storyboard waits for ready narration to support synchronization. Use `python -m orchestrator.main plan CHANNEL EPISODE` from `Production` to list actionable stages. After a ready script, art direction and narration can run independently. The runner still executes sequentially. External concurrent writers and process-tree cleanup after timeouts have not been implemented.
- Added read-only engine discovery and native doctor probes. The Piper worker runs the installed executable with the installed Faber pt-BR model and config and measures the generated PCM WAV. Its ready output represents the narration track. Music, effects, cues, and listening review remain pending.

### Manifest and worker protocol

Schema 0.2 keeps the common identity and status fields, plus string lists for `inputs`, `outputs`, `blockers`, and `notes`. Ready results require an output description, no blockers, and all fields in the corresponding row. A draft can carry partial deliverables. The stage and episode ID must match the request.

| Stage | Required ready deliverable |
| --- | --- |
| Content research | `deliverable.findings` |
| Script | `deliverable.narration` |
| Art direction | `deliverable.style_guide` |
| Character design | `deliverable.character_guide` and one or more `character` image assets |
| Audio | One `narration` WAV with measured `duration_seconds` |
| Storyboard | `deliverable.scene_plan` |
| Rendering | One `video` MP4 |
| QA | `deliverable.reviewer`, `deliverable.review`, `verdict: "pass"`, `playback_reviewed: true`, and `reviewed_sha256` matching the current render |
| Publishing | `deliverable.title`, `deliverable.description`, and `deliverable.thumbnail_brief` |

A configured trusted worker reads UTF-8 JSON from stdin, uses `episode_root` to locate input assets and writes output assets into its private working directory. Asset records specify a `role`, a portable `assets/…` path, and a SHA-256 hash. The runner checks containment, file size, hash, and role-specific extension, validates WAV duration, and installs assets under `assets/STAGE/HASH.EXT`. Manual submission references assets already inside the episode. Image and video checks cover file identity and expected extension. Media integrity and creative acceptance still require real playback and independent review. Ready QA is accepted only through manual submission after that review.

Legacy 0.1 ready manifests appear invalid until re-submitted with populated 0.2 fields and verified assets. Legacy non-ready results remain readable. No episode-wide conversion runs automatically. When explicitly replacing a legacy manifest, the prior data is stored in that episode’s `manifest-history` directory.

To use Piper when episode synthesis is authorized, point the provider config’s `commands.audio-engine` argv to the installed Python executable and the absolute path to `Production/engines/piper_worker.py`. Run `python -m orchestrator.agent_runner CHANNEL EPISODE --stage audio-engine --config CONFIG` from `Production`. A ready script and a `pt-BR` brief are required. There is no automatic provider.

### Verification

Used the configured approval mechanism for the existing workspace Python interpreter, version **3.12.10**. From `Production` in PowerShell:

```powershell
$env:PYTHONUTF8 = '1'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:VIDEO_CRAFT_PIPER_SMOKE = '1'
& '..\tools\piper-venv\Scripts\python.exe' -m unittest discover -s tests -v
& '..\tools\piper-venv\Scripts\python.exe' -m engines.diagnostics --probe --b6-python '..\tools\piper-venv\Scripts\python.exe'
```

- The final suite reported **16 tests in 3.016 s, OK**. It exercised UTF-8, invalid and oversized responses, timeouts and explicit temporary failures, deliberate blocked results, invalidation and resumption, traversal, legacy preservation, monitoring, mocked Codex protocol, and a real Piper asset handoff. The final short Piper fixture measured **2.601 s**, with its duration and SHA-256 validated. The actual Codex CLI was not invoked.
- Huashu doctor reported exit **0**. Node, FFmpeg/FFprobe, encoders, and Chrome were detected.
- Stickman B6 doctor reported exit **1**. Its other checks passed, but the probe interpreter has NumPy and lacks Pillow and OpenCV. The probe uses the Python running diagnostics by default. Pass `--b6-python PATH` to check B6 with a separately verified installed interpreter.

### Remaining work

- Locate a compatible installed B6 Python and rerun its doctor with `--b6-python`, or address the missing dependencies in an authorized follow-up.
- For a selected, authorized project, implement the engine-specific render handoff and run the local style workflow. Huashu can proceed to its documented project checks with a real composition. No project was rendered or played during this batch. Independent QA therefore remains pending.
- Add serialized event and manifest writes and test concurrent processes before enabling execution of multiple stages at once.

Existing episodes and installations were left in place. Work is available for review on `feature/production-stabilization`.

## 2026-11-26 · VC-006 · AUDIO-BATCH-002

Na branch `feature/multilingual-audio`, o novo pacote `Production/localization` usa timeline compartilhada, referências factuais estáveis, roteiros e cues localizados, stems WAV separados e manifesto verificável. A integração 0.2 foi desenhada como um handoff opcional do stem primário.

O build e a verificação reais produziram três mixes de 8 s, com Piper LJ Speech en-US, Faber pt-BR identificado pelo hash do modelo retreinado e tom de teste es-419. O FFprobe verificou o master visual de teste em 1080 × 1920 a 30 fps. A suíte final coletou 22 testes, aprovou 21 e ignorou o smoke legado opt-in. Voz es-419 com cadeia verificada, playback humano e teste autorizado no Studio continuam pendentes. [Relatório com comandos, auditoria e métricas](docs/development/reports/AUDIO-BATCH-002-REPORT.md)


Dashboard initial development report: [Dashboard/DEVELOPMENT-BATCH-001.md](docs/development/reports/DASHBOARD-BATCH-001-REPORT.md).

## 2026-11-27 · VC-003 · PILOT-BATCH-003

O roteiro en-US de 42 s mantém os seis intervalos do tratamento 002. As fontes foram verificadas diretamente e o hash do brief pt-BR continua compatível com a pesquisa migrada. A abertura de 6 s recebeu efeitos originais sobre o render Huashu preservado. Duas gerações do pacote tiveram hashes idênticos, o FFprobe contou 180 quadros e o FFmpeg completou a decodificação.

O Python inacessível impediu a suíte, o Piper e a validação B6. A conexão CDP do Huashu encerrou com código 1006 e a composição revisada ficou aguardando render. A revisão independente permanece pendente. O relatório registra os arquivos locais, comandos, critérios de revisão e próximos passos. [PILOT-BATCH-003-REPORT.md](PILOT-BATCH-003-REPORT.md)

## 2026-11-27 · AUDIO-BATCH-003

Na branch `feature/pilot-localization`, roteiro em seis cenas e pacote local de 42 s em en-US e pt-BR, com Piper LJ Speech e Faber verificados, M&E original, stems, mixes, SRT/VTT, metadados e handoff com hashes. O pacote permanece em rascunho. O es-419 segue pendente após pesquisa de licenças.

Production teve 29 testes aprovados e um smoke legado opt-in ignorado. Dashboard teve 12 aprovados. Os dois mixes decodificaram integralmente. O handoff aceitou a fixture técnica de 42 s e rejeitou a prévia real de 6 s. Vincular o master editorial completo quando disponível e fazer escuta humana com revisão de cortes, legendas e créditos. [Relatório e comandos](docs/development/reports/AUDIO-BATCH-003-REPORT.md)

## 2026-11-27 · VC-005 · DASHBOARD-BATCH-003

O painel passou a projetar o lote atual e o histórico a partir do JSONL do coordenador, com nomes fixos por agente, horários, marcador de saída e verificação de leitura dos relatórios. A atualização do roadmap aparece como metadados. Para Guerra dos Emus, o painel distingue o corte editorial de 42 s, a prévia de 6 s verificada por hash e o QA independente pendente.

Passaram 16 testes do painel e 25 de Production com FFmpeg existente. O smoke opt-in de Piper ficou desativado. O smoke Chrome validou a fonte real em porta efêmera e confirmou seu encerramento. Entregar o master e registrar a revisão independente continuam como próximos passos do piloto. [Relatório com comandos e limitações](docs/development/reports/DASHBOARD-BATCH-003-REPORT.md)

## 2026-11-27 — Agent Deck e organização

Dashboard com janelas por agente, launcher JSONL, estrutura de documentos e logs. 22 testes, smoke de navegador e Codex real aprovados. [Relatório](docs/development/reports/AGENT-DECK-IMPLEMENTATION.md).

## 2026-11-27 · PILOT-BATCH-004

Na branch `feature/pilot-visual-refinement`, o Huashu renderizou seis cenas e o master visual silencioso de 42 s. FFprobe e FFmpeg verificaram 1.260 quadros na grade, 1080 × 1920, 30 fps e decodificação integral. O validador de áudio classificou o master como `technical-match`. O cue `emu-call-01` foi conferido nas pranchas e comparado com o PCM da faixa independente, com desvios inferiores a um frame.

Production passou 30/30 com FFmpeg, fixture de handoff e smoke Piper. Dashboard passou 22/22, e os dois testes novos do Huashu passaram. A captura com quatro workers atingiu timeout no CDP. A captura serial concluiu o lote. QA editorial, reprodução integrada e aprovação humana seguem pendentes. [Relatório e evidências](docs/development/reports/PILOT-BATCH-004-REPORT.md)

## 2026-11-27 · AUDIO-BATCH-004

Na branch `feature/pilot-voice-refinement`, os roteiros pt-BR e en-US têm 97 palavras cada. O cache novo contém duas variantes originais de Foley grave, M&E de 42 s, recorte de 6 s e handoff verificado. O pico do cue escolhido foi medido em 0,775 s. O teste de integração Node e FFmpeg passou, com dois builds de hashes idênticos e rejeição de cue adulterado.

O Python da venv ficou indisponível, bloqueando Faber e a descoberta das suítes Python. O download de LibriTTS High falhou e o stem antigo retornou acesso negado. Permanecem pendentes as faixas de voz, a comparação de atividade e a revisão com imagem. [Relatório, artefatos e comandos](docs/development/reports/AUDIO-BATCH-004-REPORT.md)

## 2026-11-27 · PILOT-BATCH-005

O estudo Rubber Hose de 8 s foi renderizado localmente com System.Drawing e FFmpeg após erro CDP 1006 no Huashu. FFprobe confirmou 240 quadros a 30 fps em 1080 × 1920, e a decodificação integral e os cinco hashes passaram. A prancha levou à correção das ancoragens dos membros. O hash do master 004 permaneceu igual.

Os sete testes Node passaram. O Python 3.12 apontado pela venv está indisponível e bloqueou as duas suítes, inclusive o teste novo de handoff e retomada. Playback independente e aprovação editorial seguem pendentes. [Relatório e evidências](docs/development/reports/DEVELOPMENT-BATCH-005-REPORT.md)

## 2026-11-27 · AUDIO-BATCH-005

Na branch `feature/retro-audio-engine`, foram gerados e verificados dois instrumentais originais, o tema do narrador, sete cues Foley em grade de 30 fps e dois mixes de 10 s com stems separados e ducking. Os novos builds usam en-US e pt-BR, com leitura v1 do espanhol histórico preservada.

A suíte JavaScript passou 6/6 e o verificador aceitou o pacote histórico 004. O Python 3.12 referenciado pelas venvs está indisponível. As suítes Python e a síntese curta Piper retornaram 103 antes de executar. Os mixes usam voz arquivada do piloto 004. Repetir a síntese e as suítes após restaurar o runtime local. Escuta independente e sincronização com imagem seguem pendentes. [Relatório, inventário e comandos](docs/development/reports/AUDIO-BATCH-005-REPORT.md)

## 2026-11-27 · DASHBOARD-BATCH-005

Na branch `feature/production-review-gates`, foi implementado o validador read-only do piloto 004 e a projeção técnica do Agent Deck. A conferência local com FFprobe, FFmpeg e Node verificou 42 arquivos, decodificou 17 MP4 e conferiu os pares SRT/VTT das três versões completas. Os três testes Node passaram. O Python 3.12 da venv retornou código 103 antes de iniciar as suítes, o CLI e o smoke HTTP em porta efêmera. Revisão editorial, direitos e escolha EN-US permanecem pendentes. [Relatório e localização das evidências](docs/development/reports/DASHBOARD-BATCH-005-REPORT.md)

## 2026-11-27 · PILOT-BATCH-006

O motor local passou a compor sprites PNG RGBA verificados por SHA-256 e deformar membros com malha Bézier. O lote produziu duas amostras técnicas silenciosas de 450 quadros em 1080 × 1920 a 30 fps. A conferência independente repetiu a decodificação e recalculou os hashes. A grade real PT-BR foi validada em leitura, com voz pendente. O Monitor forneceu uma fixture de extração. A arte oficial, o plano de poses oficial e o QA humano continuam pendentes.

A suíte Node registrou 15 sucessos, incluindo os 6 testes novos, e uma falha legada por ausência local dos modelos de voz 004. As duas suítes Python encerraram com 103 porque a venv aponta para um Python 3.12 indisponível. [Relatório, evidências e comando de retomada](docs/development/reports/DEVELOPMENT-BATCH-006-REPORT.md)

## 2026-11-27 · AUDIO-BATCH-006

Na branch `feature/narrator-sound-sync`, a demo original de 15 s foi construída e verificada a 30 fps e 48 kHz, com stems, cues, métricas e hashes. Os três modelos locais passaram na verificação de integridade. Seis tentativas Piper retornaram 103, deixando fala, abertura de boca da tomada, escuta e sincronização com o rig pendentes. A suíte completa Node passou 11/12, com um bloqueio de caminho do FFmpeg no teste visual. As duas suítes Python encerraram antes da descoberta. [Relatório, inventário e comandos](docs/development/reports/AUDIO-BATCH-006-REPORT.md)

## 2026-11-27 · ART-BATCH-006

Na branch `feature/narrator-art-rig`, a preparação RGBA ganhou máscaras manuais com hashes, manifesto para engenharia, folha de contato e recibo de revisão ligado ao manifesto. A prancha oficial retornou `ENOENT`. A fixture sintética foi gerada e verificada localmente. A arte oficial, os visemas e a aprovação visual aguardam a prancha exata e as máscaras revisadas.

Os cinco testes próprios passaram. A rodada Node mais ampla teve 11 aprovados e duas falhas por dependências locais ausentes. As suítes Python retornaram 103 antes de iniciar. [Relatório, comandos e evidências](docs/development/reports/DASHBOARD-BATCH-006-REPORT.md)

## 2026-11-27 · PILOT-BATCH-007

O motor recebeu um contrato separado para o pacote do narrador oficial, membros cúbicos, encaixes registrados nas extremidades e quatro microtestes a 30 fps. A composição geométrica em 1080 × 1920 nos dois fundos e o smoke de codec passaram com FFmpeg local. A suíte Node registrou 23 de 25, incluindo 4 de 4 do rig. Dois testes legados dependem de vozes locais ausentes. As duas suítes Python retornaram 103 antes da descoberta. [Relatório e retomada](docs/development/reports/DEVELOPMENT-BATCH-007-REPORT.md)

O caminho contratado de arte retornou `ENOENT`. Montagem do personagem, clipes e inspeção das pranchas aguardam o pacote completo.

## 2026-11-27 · AUDIO-BATCH-007

Na branch `feature/narrator-microtest-audio`, o microteste local de 12 s entrega trilha e Foley originais, stems, mixes pt-BR e en-US, timeline a 30 fps e poses de boca aproximadas por RMS. As tomadas Faber e John do 006 foram preservadas byte a byte dentro dos stems, a partir da amostra 168.000. O FFmpeg verificou duração, níveis e picos, e os hashes conferiram.

Os três testes próprios passaram. A rodada Node com FFmpeg no PATH teve 27 sucessos e uma falha legada por caminho fixo do FFmpeg no Rubber Hose 005. As duas suítes Python retornaram 103 antes da descoberta. O mux aguarda o vídeo 007 e a conferência dos cues. Escuta e aprovação visual seguem pendentes. [Relatório e evidências](docs/development/reports/AUDIO-BATCH-007-REPORT.md)

## 2026-11-27 · ART-BATCH-007

Na branch `feature/narrator-production-art`, a prancha oficial verificada orientou 13 sprites vetoriais rasterizados em RGBA e uma pose de três quartos em 1080 × 1920. A prova estática registrou sobreposições de 13–19 px nos encaixes e cinco expressões alinhadas. O manifesto foi entregue localmente por rename com revisão humana pendente.

Os três testes do candidato passaram. A suíte Node geral passou 20/23, com dependências legadas ausentes no Monitor. As duas suítes Python encerraram com 103 antes da descoberta. A validação em movimento e a aprovação visual seguem pendentes. [Relatório, artefatos e comandos](docs/development/reports/DASHBOARD-BATCH-007-REPORT.md)

## 2026-11-27 · PILOT-BATCH-008

O controlador Node está integrado aos pacotes reais de arte e áudio. O FFmpeg decodificou três candidatos locais de 10 s e 300 quadros, com continuidade da forma de boca no corte P02→P03. A suíte do controlador passou 6/6. A suíte Node completa passou 37/41, com quatro falhas legadas de caminhos de áudio. As suítes Python pararam com código 103 antes da descoberta. A revisão em playback, a confirmação visual dos punhos e a avaliação da duração das tomadas seguem pendentes. [Relatório, evidências e reprodução](docs/development/reports/DEVELOPMENT-BATCH-008-REPORT.md)

## 2026-11-27 · AUDIO-BATCH-008

Na branch `feature/limited-animation-audio`, o candidato local de 10 s preserva o PCM das tomadas Faber e John do 006 e inclui mixes, stems, timeline de quatro poses, cues RMS com histerese e manifesto atômico. O FFprobe confirmou 480.000 amostras por canal nos nove WAVs. Os mixes mediram −2,97 e −2,85 dBTP.

Build, verificação separada e os três testes do 008 passaram. A suíte Node registrou 33 de 36 com três falhas legadas por dependências visuais ausentes no worktree de áudio. As suítes Python retornaram 103 antes da descoberta. Escuta e conferência com a arte seguem pendentes. [Relatório, comandos e evidências](docs/development/reports/AUDIO-BATCH-008-REPORT.md)

## 2026-11-27 · ART-BATCH-008

A branch `feature/narrator-limited-poses` recebeu quatro desenhos integrais (P01, P02, P03, P06) e cinco variantes de boca registradas para P02/P03. A referência oficial, os nove PNGs e o manifesto local foram verificados. O piso coincide na linha 1575 e a boca fechada coincide pixel a pixel nas poses de fala. A piscada opcional, a integração em movimento e a aprovação humana seguem pendentes.

Os testes 008 passaram 8/8. A suíte Node registrou 35/41 com seis falhas de dependências legadas no Monitor. As duas suítes Python retornaram 103 antes da descoberta. [Artefatos, evidências e retomada](docs/development/reports/DASHBOARD-BATCH-008-REPORT.md)

## 2026-11-29 · ART-BATCH-011

A branch `feature/narrator-junction-refinement-011` recebeu o candidato local com 11 poses RGBA, encaixes redesenhados nas duas botas, novo braço para P05 e sete gestos de luva. As comparações P05 e P01 usam os PNGs originais do 010. As cinco bocas preservam os bytes anteriores e as quatro piscadas preservam registro e hashes.

A verificação do pacote, os testes focados 2/2 e a suíte Node isolada 75/75 passaram. As duas tentativas de descoberta Python encerraram com código 103 por ausência do interpretador 3.12. Revisão artística pendente. [Relatório, pranchas e comandos](docs/development/reports/ART-BATCH-011-REPORT.md)

## 2026-12-02 · VC-018-INTEL

Skill, modelo e schema v1 de inteligência editorial por nicho integrados ao brief por documentação. Os testes focados passaram 8/8 com Ajv local e uma fixture sintética. O primeiro benchmark observado depende de revisão da política de coleta e autorização de pesquisa. [Relatório e comando de teste](docs/development/reports/CHANNEL-INTELLIGENCE-018-REPORT.md)

## 2026-12-03 · Pesquisa editorial do canal de história

Agente dedicado e skill para pesquisa pública no YouTube e TikTok, com tom familiar e handoff para verificação histórica. A triagem inicial documenta quatro referências e três hipóteses editoriais. O benchmark quantitativo e a amostra direta de TikTok seguem pendentes. [Triagem](docs/development/reports/HISTORY-MARKET-RESEARCH-2026-12-03.md)

## 2026-12-03 · Direção do canal de conhecimento

O canal passa a abordar conhecimento e cotidiano, com história como uma das séries possíveis. A voz em off conduz a explicação, o protagonista loiro reage sem diálogo e a plateia de sitcom entra como recurso pontual. A skill e o agente de pesquisa passam a seguir essa direção no YouTube e TikTok. [Brief](Production/styles/knowledge-channel-editorial-direction.md)

## 2026-12-03 · Prova A/B do despertador

Primeira prova local da direção do canal de conhecimento. O protótipo usa as poses P01, P04, P05 e P06 do loiro 012, voz em off Piper Faber pt-BR, legendas e Foley separado da reação sintética da plateia. Dois MP4 de 14 s em 720 × 1280 a 30 fps, com 420 quadros decodificados em cada versão e hash do vídeo codificado idêntico. A diferença está no áudio. A voz e a reação são provisórias e a avaliação de ritmo e humor segue pendente. O build dedicado roda com Node e os executáveis locais, fora da etapa automática de episódios.

Reproduzir com `node Production/proofs/despertador/build.mjs "D:/Video Craft Studio" "CAMINHO_ABSOLUTO_NOVO"`. O manifesto de referência fica ao lado do script.

## 2026-12-03 · Revisão visual da prova do despertador

O cenário do quarto passou a ter piso de madeira, cama ampliada com cabeceira, travesseiro e manta, criado-mudo de duas gavetas, abajur, retrato do loiro em P15, janela mais larga e neve nos picos. O céu muda de noite para dia, com descida da lua e subida do sol. O render mede o apoio pela transparência de cada pose e projeta a sombra em sentido oposto à janela. A linha escura na junção das mechas foi suavizada em cópias usadas pela prova. O 012 preserva seus arquivos de origem.

A pasta Production/proofs/despertador/v2 separa o desenho do quarto, o cálculo de apoio e a montagem A/B. O teste focado de apoio passou. Foram decodificados 420 quadros em cada corte com fluxo de vídeo idêntico. A revisão continua sendo uma prova com cenário ilustrado, reações sintéticas e animação por poses. A integração ao pipeline de episódios segue pendente.

## 2026-12-03 · Continuidade visual e apoio no quarto

A revisão v3 da prova usa os olhos pretos com recorte triangular do P01 nas poses da cena, incluindo o gesto de apontar. A linha da parede foi recuada para deixar os apoios sobre o piso, e a sombra oval sob as solas foi substituída por projeções laterais a partir dos contatos. O criado-mudo passou para junto da cama. O cenário ganhou acabamento na manta e cúpula azul-escura. O teste de apoio passou e os cortes A/B foram decodificados com 420 quadros e fluxo de vídeo idêntico.

## 2026-12-03 · Handoff de quadros-chave para o pipeline

Production/engines/adapters/keyframe-editorial.mjs prepara entradas editorial-1 a partir de frames escolhidos, stems WAV de 48 kHz e um plano JSON. O plano do despertador vive em Production/proofs/despertador/v3/keyframes.json. O pipeline principal exportou 420 quadros pt-BR e verificou o pacote candidato. A prova usa quadros mantidos e as legendas presentes nos PNGs de origem. A composição por camadas, o amanhecer contínuo e a ingestão direta do manifesto do molde seguem como próximas integrações.

## 2026-12-03 · Molde de personagens rubber hose

O diretório Production/characters/character_factory gera personagens por perfil JSON a partir das poses do narrador 012. O perfil guarda rosto, cabelo, paletas e poses. O manifesto registra SVGs, PNGs opcionais, SHA-256 e âncoras de punhos e calçados. A técnica de palco demonstrou quatro gestos. Os três testes focados passaram e os oito hashes do exemplo foram conferidos. A primeira versão entrega poses estáticas e usa a geometria de pernas e botas do 012. A revisão artística e a integração à renderização dos episódios seguem pendentes.
