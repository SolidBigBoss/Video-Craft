# QA integrada e entregas · lote 013

2026-12-01 · `feature/production-readiness-013` · base `4e6d923`

A aba **Entregas** agrupa os artefatos dos ciclos 012 e 013 por tarefa e mostra disponibilidade e caminhos copiáveis a partir do Studio. A opção `--include-studio-deliveries` habilita as consultas entre worktrees a partir da raiz do coordenador. O painel consulta metadados de uma lista fixa. A API mantém as mesmas rotas, a mesma CSP e o acesso em loopback. A aba usa texto e âncoras internas.

## Evidência audiovisual

| Artefato local, relativo ao Studio | SHA-256 |
| --- | --- |
| `Video Craft Art/tools/rig-batch-012/narrator-candidate/manifest.json` | `64dca78054c6dc16be7286b1714e4d573f3db0549d7dee75cd9807d60a108f02` |
| `Video Craft Art/tools/rig-batch-012/narrator-candidate/foot-preservation.json` | `7df58318bd0a1135aca294cba28062f027a22988109c146f984f39701f239790` |
| `Video Craft Audio/outputs/audio-batch-012-narration/manifest.json` | `21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f` |
| `Video Craft Audio/outputs/audio-batch-012-narration/voice-pt-BR.wav` | `4736035f3b2d7240cad1ed00f89d66bf07acb30ed639c63fe69f17cb7ca91dbf` |
| `Video Craft Audio/outputs/audio-batch-012-narration/voice-en-US.wav` | `c01dd8a0a7f295b795dfc7f621cd4b388f1e250783f6bb8b3328336b150298f1` |
| `Video Craft/tools/scene-batch-013/pt-BR/timeline.json` | `7166e0e6a11cf528e195eb763d3a7a69968326b5fc1ff1c2614edba18209a934` |
| `Video Craft/tools/scene-batch-013/pt-BR/handoff.json` | `6879f52f68648fe25ac9a1f6299af03c24498cdbc1ed81e0a861a87b01dd6f9f` |
| `Video Craft/tools/scene-batch-013/pt-BR/storyboard.json` | `cf68f8895f5ce67b4bc2640c2b2fb303c5a6d303e0eeec2bd50e1d15dd5720e` |
| `Video Craft Render/tools/render-batch-013/preview-pt-BR.mp4` | `b24b0a072a8a976571d39affc0bd9ffbe7e0da1e64b950dbd63981d42b4468dd` |

- **Arte.** O hash do manifesto do narrador confere com o relatório 012. O narrador permanece congelado sob o aceite provisório registrado pelo usuário em 01/12. O manifesto declara `candidate` e `review: pending`, com liberação externa sujeita à revisão de direitos. A timeline histórica referencia o inventário de arte histórica 010.
- **Locução.** Os dois WAVs conferem com o manifesto. Ambos são PCM s16le mono a 48 kHz e decodificaram integralmente. Faber PT-BR tem 293.686 amostras, 6,118458 s e volume médio de −16,0 dB no filtro `volumedetect`. John EN-US tem 382.851 amostras, 7,976062 s e −16,8 dB. O pico de ambos arredondou para 0,0 dB no filtro. Medição de true peak e escuta seguem pendentes.
- **Cena.** `validateScene(timeline, root)` aceitou a timeline PT-BR com Ajv instalado e verificou paths e hashes de 13 assets. O WAV tem o mesmo hash da locução PT-BR 012. O handoff declara voz candidata, arte e direitos pendentes e janelas de legenda estimadas. Os três planos ocupam os quadros `[0,48)`, `[48,114)` e `[114,184)`. Os quatro intervalos de legenda cobrem `[0,48)`, `[48,102)`, `[102,141)` e `[141,184)`.
- **Render.** FFprobe mediu 184 quadros H.264, 1080 × 1920, 9:16, 30 fps, 6,133333 s, com AAC estéreo a 48 kHz. FFmpeg decodificou vídeo e áudio integralmente com `-xerror` e código 0. A trilha apresentou média de −19,0 dB e pico de −3,0 dB no filtro. `scdet=threshold=1` acusou mudanças em 1,6 e 3,8 s, pontos previstos de corte, e em 3,4 e 4,7 s, pontos de troca de legenda. A leitura das legendas no quadro e a vinculação do MP4 ao hash exato da timeline ainda precisam de confirmação.

## Checklist de cena

- [x] Registrar SHA-256, validar contrato, paths e hashes dos assets e conferir a referência ao WAV 012.
- [x] Conferir codec, proporção, fps, quadros, duração, decodificação integral e sinal da trilha.
- [x] Comparar os tempos de cortes e trocas de legenda previstos com as mudanças detectadas no MP4.
- [ ] Registrar evidência do encode que vincule o MP4 à timeline e à faixa de áudio por hash.
- [ ] Reproduzir do início ao fim em celular. Conferir enquadramento, safe zones, legibilidade, sincronia da fala com as quatro legendas, ritmo dos três planos, naturalidade e pronúncia. Anotar timestamp e SHA-256 da mídia por achado.
- [ ] Conferir data, região, trigo e presença de emus por afirmação. O handoff aponta para `Production/engines/huashu/emu-pilot-003.md` e o manifesto de áudio aponta para um registro da ANU. Verificar trechos e fontes independentes quando viável. Identificar a figura rural composta como reconstituição.
- [ ] Fechar inventário de arte, textos, fontes tipográficas, software e voz. Conferir a licença declarada para as gravações Faber (CC0), a atribuição da base Hi-Fi (CC BY 4.0, Cori Samuel) e os termos aplicáveis ao modelo usado. Para EN-US, conferir a cadeia John/Kristin, a origem LibriVox e os créditos. Oito imagens têm direitos externos pendentes e quatro textos têm revisão interna pendente.

## Checklist de episódio

- [ ] Repetir QA técnico no master completo por idioma e perfil. Verificar mix, true peak, ausência de truncamento, SRT, versão legendada e correspondência de hashes entre masters, manifesto e decisões.
- [ ] Fechar roteiro, rastreabilidade de fontes por beat, direitos e atribuições por asset. Revisar classificação do público e políticas aplicáveis antes de qualquer autorização.
- [ ] Obter revisão humana independente das duas versões completas em celular. Aplicar a rubrica G4 e registrar observações por revisão. Nota, aceite editorial e autorização permanecem pendentes. [Gate comercial](../../../Production/styles/commercial-quality-gate-v1.md)

## Regressão e reprodução

| Execução | Resultado observado |
| --- | --- |
| Node focado | `node --check` para o script do painel e o smoke. `node --test Dashboard/tests/agent_status.test.cjs` passou 10/10. |
| Node direto no Monitor | 43 passaram, 23 falharam e 20 foram pulados. O TAP registra paths de fixtures ausentes, permissões de escrita e bytes de fixtures com hash divergente. |
| Node em espelho isolado | Primeira rodada com fixtures locais passou 94/95, sem pulos. O único erro foi a ausência de `tools/audio-batch-010` no espelho. |
| Node em espelho isolado, final | Com a fixture de áudio 010 e os testes atuais do painel, 96/96 passaram, sem falhas ou pulos. Log `node-mirror-final.log`. |
| Python no Monitor | As descobertas de `Dashboard/tests` e `Production/tests` com o venv 3.12 do coordenador encerraram com 103 antes de descobrir testes. |
| Python do coordenador | Os logs `coordinator-013-dashboard.log` e `coordinator-013-commercial.log` registram 35/35 e 5/5. A execução do Dashboard precede os novos testes de entregas. |
| Chromium integrado | O smoke encerrou antes de abrir o servidor. Python retornou 103. |
| Chromium com fixture | HTTP disponível em loopback e navegação iniciada. O Chromium registrou restrição de acesso ou sandbox e `Runtime.evaluate` expirou. |

Os TAPs e logs de browser e Python desta execução ficaram em `%TEMP%/vc-dashboard-013-1796121724453/`. A gravação no diretório de testes do Monitor retornou acesso negado. O espelho contém o arquivo de `git archive HEAD Dashboard Production docs/development`, as alterações de Dashboard, as fixtures do espelho `tools/vc009-suite` e a fixture `tools/audio-batch-010` do worktree de áudio. Use a configuração Node/FFmpeg/Ajv do relatório 012 com `VC_HISTORY_012_ART` apontando para `art-batch-010/history-candidate` e `VC_ART_012_CANDIDATE` para `rig-batch-012/narrator-candidate`. [Ambiente de testes 012](DASHBOARD-BATCH-012-REPORT.md)

Com os binários FFmpeg locais, os comandos de verificação do MP4 foram:

```powershell
Get-FileHash $preview
& $ffprobe -v error -count_frames -show_entries 'stream=index,codec_type,codec_name,width,height,avg_frame_rate,nb_read_frames,sample_rate,channels,duration:format=duration' -of compact $preview
& $ffmpeg -nostdin -hide_banner -v info -xerror -i $preview -map 0:v:0 -map 0:a:0 -af volumedetect -f null NUL
& $ffmpeg -nostdin -hide_banner -v info -xerror -i $preview -an -vf scdet=threshold=1 -f null NUL
```

Para fechar a verificação nativa, executar a partir do Monitor com os binários locais do coordenador e guardar as saídas em `Production/logs/tests/` no ambiente nativo.

```powershell
& $python -B -m unittest discover -s Dashboard/tests -v
& $python -B -m unittest discover -s Production/tests -v
node Dashboard/tests/smoke_browser.cjs $python $chromium 'D:/Video Craft Studio/Video Craft'
node Dashboard/tests/smoke_browser.cjs --fixture $chromium
```

Marco de 2026-12-01. Entregas 012 e 013 reunidas no Agent Deck. Locução, timeline e prévia PT-BR inspecionadas localmente. Revisão independente, direitos e lançamento seguem pendentes.
