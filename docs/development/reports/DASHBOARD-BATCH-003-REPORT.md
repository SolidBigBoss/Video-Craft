# DASHBOARD-BATCH-003 · Relatório de implementação

27/11/2026 · VC-005 · `feature/live-dashboard-batches`

## Entrega

- O painel lê `Production/development-runs.jsonl` de `D:\Video Craft`. Os lotes 002 e 003 já estavam registrados pelo coordenador. O maior número registrado é o lote atual. O histórico mostra até 11 lotes anteriores na janela dos últimos 64 KiB. Registros incompletos e duplicatas do mesmo par lote/agente são sinalizados.
- O formato existente continua válido. Os lotes seguem a representação decimal canônica com três a seis dígitos, como `004` e `1000`. Os agentes aceitos são `backend`, `audio` e `dashboard`, com os prefixos de log fixos `codex-development`, `codex-audio` e `codex-dashboard`. Um registro futuro pode incluir `task_id` entre `VC-001` e `VC-010`. Os lotes 002/003 têm descrições locais por agente.
- O painel distingue horário de início, PID observado, marcador final com código e fim aproximado pela data de modificação do log. O marcador precisa estar completo e a modificação do log deve ser contemporânea ou posterior ao início registrado. Consultas de PID são feitas apenas para execuções do lote atual sem marcador atribuível.
- Relatórios fixos são verificados em leitura como arquivos UTF-8 não vazios e limitados a 64 KiB. Para backend o nome é `DEVELOPMENT-BATCH-<lote>-REPORT.md`, com `PILOT-BATCH-003-REPORT.md` para o lote 003. Para dashboard, usa-se `DASHBOARD-BATCH-<lote>-REPORT.md` no worktree do painel. O estado dos testes e o aceite das entregas exigem consulta às evidências correspondentes. O relatório do worktree de áudio aparece como indisponível.
- A API projeta metadados e estados. Logs, relatórios e roadmap ficam sem exposição de texto livre. Nomes de arquivo são derivados de identificadores validados. Links simbólicos, junções e hard links são recusados. O roadmap informa a revisão quando reconhecida no cabeçalho e a última alteração de `Production/roadmap-production.md`. O resumo em pt-BR continua vinculado à revisão de 26/11/2026.

## Evidência audiovisual

- O corte editorial en-US de Guerra dos Emus em `Production/engines/huashu/emu-pilot-003.md` tem seis intervalos e termina aos 42 s. O painel identifica esse documento pelo caminho fixo. A duração de 42 s fica como meta editorial do master, que ainda carece de entrega verificada. O QA independente continua pendente.
- O FFprobe instalado confirmou 6,000 s, 1080 × 1920, 30 fps e um fluxo de áudio para a prévia `outputs/pilot-batch-003/review/wheatbelt-review.mp4`. O painel confere o SHA-256 com `evidence.json` e exibe a medição de `ffprobe.json` depois de conferir o tamanho do vídeo e os metadados esperados. O aceite editorial depende do manifesto de revisão do render atual.

## Verificação executada

Comandos a partir de `D:\Video Craft Monitor`, com Python 3.12.10, Node v24.22.3 e Chrome headless já instalados.

```powershell
$python = 'C:\Users\gusta\AppData\Local\Programs\Python\Python312\python.exe'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$ffmpegBin = 'D:\Video Craft\tools\ffmpeg-9.1-essentials_build\bin'

& $python -B -m unittest discover -s Dashboard/tests -v
$env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $ffmpegBin 'ffmpeg.exe'
Push-Location -LiteralPath Production
try { & $python -B -m unittest discover -s tests -v }
finally { Pop-Location }

node --check Dashboard/static/dashboard.js
node --check Dashboard/tests/smoke_browser.cjs
node Dashboard/tests/smoke_browser.cjs $python $chrome

$video = 'D:\Video Craft\Production\channels\canal-historia\episodes\guerra-dos-emus\outputs\pilot-batch-003\review\wheatbelt-review.mp4'
& (Join-Path $ffmpegBin 'ffprobe.exe') -v error -show_entries 'stream=codec_type,width,height,r_frame_rate,duration:format=duration' -of json $video
git diff --check
```

| Verificação | Resultado |
| --- | --- |
| Dashboard | 16 testes passaram |
| Production com FFmpeg existente | 26 coletados, 25 passaram e o smoke opt-in do Piper ficou desativado |
| Sintaxe JavaScript e `git diff --check` | Passaram |
| Smoke real HTTP e Chrome | HTTP 200 em `127.0.0.1:56648`; lote 003 atual e 002 no histórico; prévia disponível e QA pendente; layout validado em 1280 e 360 px, foco por teclado, glossário e aviso mantendo a última leitura após desconexão. O teste encerrou o servidor e confirmou que a porta parou de responder. |

O smoke inicial obteve HTTP 200, mas o Windows bloqueou temporariamente a leitura de `DevToolsActivePort`. A espera agora trata `EBUSY` como transitório. A repetição passou.

## Limites e próximos passos

- O registro permite uma execução por par lote/agente. Uma nova execução deve usar outro número de lote ou ser conciliada pelo coordenador antes de entrar no registro. A data de modificação do log é uma estimativa do fim. Um marcador bem-sucedido atesta saída do processo. Testes, conteúdo dos relatórios e qualidade da entrega continuam exigindo evidência própria.
- Para confirmar produção e QA do piloto, é preciso entregar um master com manifesto válido e registrar a revisão independente vinculada ao hash do vídeo. A prévia comprova a disponibilidade de um artefato de revisão.
- A consulta ao roadmap atualiza data e revisão. Alterações nas descrições das tarefas exigem atualizar o resumo do painel.

As alterações ficaram no worktree `D:\Video Craft Monitor`, disponíveis para revisão na branch `feature/live-dashboard-batches`. A fonte foi consultada em leitura. O pipeline e o servidor existente na porta 8765 foram preservados.
