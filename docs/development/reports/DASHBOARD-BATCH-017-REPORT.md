# Dashboard 017 · QA do pipeline reutilizável

**02/12/2026 · `feature/reusable-pipeline-qa-017` · base `112927e`.**

## Candidatos registrados para revisão

As duas entregas completas 016 seguem como candidatos do checklist 017. A auditoria leu a mídia no worktree Render, em `tools/render-batch-016/`, e conferiu os 16 hashes do manifesto. O FFmpeg decodificou todos os streams com `-xerror` e reproduziu os sidecars framehash, com PTS contínuos a 30 fps. Os cortes, as legendas e o hash do AAC dos episódios conferiram com as referências 015.

| Arquivo | Uso | Quadros sinalizados / lidos | SHA-256 do MP4 |
| --- | --- | ---: | --- |
| `episode-pt-BR.mp4` | Candidato PT-BR, 36,4 s | 0 / 1.092 | `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff` |
| `episode-en-US.mp4` | Candidato EN-US, 38,6 s | 0 / 1.158 | `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263` |
| `motion-proof.mp4` | Prova visual muda | 0 / 360 | `9c2ec7e7b990578d2d6f196b8e065fead211fb7259433d8fda1d177ea232bd1e` |
| `proof-caption-hold/motion-proof.mp4` | Prova visual muda com legenda sustentada | 0 / 360 | `40a8a7bc37f894347aa438f5d5fba8a61de28b35480afdccf0ae3330ed1d3f10` |

Os planos coincidiram com os JSONs incorporados nos recibos 016. O validador de movimento verificou cinco planos por idioma, cobrindo 367 quadros PT-BR (SHA-256 do plano `63ade94845baa19c4531ba25367fd0ae8e18a388fb4be43b11a1e11ce65ece50`) e 380 EN-US (`44a36dddc188e3244d7a2caa9293a64dcf127f40f4d5e6b2d9cf09ff0b3a556e`).

A triagem de cobertura examinou os 2.970 quadros 016 em 108 × 192 por luma, com os limiares de céu, componentes escuros e borda do [relatório 016](DASHBOARD-BATCH-016-REPORT.md). Faixas finas, falhas pequenas e regiões acima do limiar podem escapar. O próximo passo é reproduzir os dois candidatos integralmente em celular e registrar por locale o ritmo, o apoio dos personagens, os cues de áudio, a legibilidade e as áreas seguras. Fatos, direitos, revisão humana e rubrica comercial seguem pendentes. [Gate comercial v1](../../../Production/styles/commercial-quality-gate-v1.md)

## Gate configurável

`Production/engines/adapters/pipeline-qa.mjs` usa o contrato de timeline e o renderizador FFmpeg existentes. A configuração JSON v1 recebe `kind` (`replay` ou `candidate`), `timeline` e, opcionalmente, `motionPlan`. Os caminhos de entrada são relativos e contidos na pasta da configuração. Os assets continuam relativos à pasta da timeline. Para `candidate`, a timeline precisa estar `ready`, em 1080 × 1920 a 30 fps, com áudio e legendas. O plano opcional segue o contrato de movimento 016.

`render` reserva um diretório novo com pai existente. O adaptador exige imagem a opacidade unitária durante todo o plano e rejeita assets ausentes, hashes divergentes e mídia indecodificável. Não há geração de placeholder em caso de falha. Um placeholder fornecido como asset válido ainda requer julgamento humano. A checagem técnica conta os quadros decodificados, verifica duração, dimensões, taxa e formato, e exige decode integral de vídeo e áudio presentes. O recibo grava hashes da configuração, timeline, plano, assets, executáveis, fonte e MP4. `verify` reaplica a validação e a decodificação, confere hashes e recusa alterações nos campos do recibo. Um diretório reservado durante falha de render pode permanecer vazio. O recibo é evidência local e mantém `release: blocked`, com revisão humana, fatos e direitos pendentes. A triagem visual de cobertura 016 foi executada pelo auditor de mídia independente do novo gate.

O MP4 de replay 017 foi gerado e verificado em diretório temporário. Tem 180 quadros, 640 × 360 a 30 fps, H.264 e AAC estéreo, com SHA-256 `2da1a199e180793a58456f3a3d91df4ddf0b3c46d1623e407cc3bcefefff1a60`. A fixture comprova a execução do circuito estático com áudio e legendas. Os candidatos bilíngues acima vêm da entrega real 016 e foram auditados em leitura. A execução do modo `candidate` do novo CLI com uma nova entrega completa permanece por testar.

```powershell
# Pela raiz, com VC_SCENE_AJV_ROOT apontando para o Ajv local.
# config.json deve ficar ao lado da timeline ou em diretório ancestral.
node Production/engines/adapters/pipeline-qa.mjs render $config $dest $ffmpeg $ffprobe $font
node Production/engines/adapters/pipeline-qa.mjs verify $config $dest $ffmpeg $ffprobe $font
$audit = Join-Path $env:TEMP ('dashboard-017-audit-' + [guid]::NewGuid().ToString('N'))
node Dashboard/tests/audit_motion_016.mjs .. $audit --motion
```

## Evidências e regressão

- Node 24.22.3 e FFmpeg/FFprobe 9.1 locais. Auditoria de mídia com saída 0. JSONs por arquivo e pranchas de referência 015 em `%TEMP%/dashboard-017-audit-faa0fe52fab141b1a6c801b266ee7fa5`.
- As rodadas Node usaram uma cópia temporária de `git archive HEAD Production Dashboard`, acrescida do adaptador e do teste 017. Foram definidos `VC_SCENE_AJV_ROOT`, `VC_MOTION_SHARP_ROOT`, `VC_MOTION_STUDIO`, `VC_RENDER_016_ARTIFACTS`, `VIDEO_CRAFT_AUDIO_FFMPEG`, `RIG_FFMPEG`, `VC_STATIC_FONT` e o PATH do processo com o binário documentado. Os logs ficam em `%TEMP%/dashboard-017-suite-00a88f184f0641f39c76c4b16d745857` porque a gravação em `Production/logs/tests/` retornou acesso negado. Nesse diretório também estão o replay, os hashes 016 e a saída dos dois validadores de plano.
- **14 passaram, zero falhas e zero pulos.** Comando `node --test --test-reporter=tap Production/tests/pipeline-qa-017.test.mjs Production/tests/render-batch-016.test.mjs Production/tests/episode-batch-016.test.mjs Dashboard/tests/audit_motion_016.test.mjs`. Inclui encode/decode reais, destino ocupado, invalidação da timeline, alteração do recibo e do MP4, travessia, plano desatualizado, imagem ausente do plano e PNG inválido mesmo com hash correspondente. Evidência em `focused.log`.
- **93 passaram, 19 falharam e 25 foram pulados.** Descoberta com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2 @tests`. A base, com a mesma lista excluindo o teste 017, registrou 92 passaram, as mesmas 19 falhas por nome e os mesmos 25 pulos por contagem. Os logs incluem fixtures locais ausentes e ENOENT na geração de PNG técnico. Evidência em `full.log`, `baseline.log` e `regression-comparison.log`.
- O launcher Piper local terminou com **103** em Production e Dashboard com `-B -m unittest discover -s tests -v`. O Python 3.12 base estava indisponível antes da descoberta. Evidência em `python-Production.log` e `python-Dashboard.log`.
- Consulta somente leitura ao Code Integrity/Operational, IDs 3033 e 3077, janela móvel de dois dias e filtro de caminhos associados ao projeto. Foram encontrados 22 eventos, sendo os mais recentes de 01/12/2026 às 11:29:45. O CSV local contém data, ID e identificador do evento, sem mensagens brutas. O rasterizador legado permaneceu desativado.

## Marco de desenvolvimento

- **02/12/2026** · Gate configurável com replay real e verificação por hash. Candidatos 016 conferidos em leitura e registrados para revisão 017. Narrador 012 e mídia anterior preservados. Branch deixada para revisão local, sem commit, push ou publicação.
