# Dashboard 016 · Gate visual e prontidão de movimento

**Marco de 2026-12-01.** Inventário fixo corrigido para os candidatos `mix-015-review` e ampliado com os planos, episódios e provas 016 encontrados no Studio. A leitura dos worktrees continua condicionada a `--include-studio-deliveries`. Auditoria local em `feature/motion-quality-016`, base `bcfa521`. Os masters permanecem candidatos à revisão independente. G0 e G4 seguem pendentes e a rubrica comercial está sem nota.

## Procedência e decodificação do mix-015-review

Os MP4s estão em `Video Craft Render/tools/render-batch-015/mix-015-review`. Cada sidecar conferiu com o MP4 candidato, o MP4 base 015 e o snapshot de timeline desse master. A timeline `Video Craft/tools/episode-batch-015/{locale}-mix015-review/timeline.json` conferiu com o sidecar e preserva cenas, cortes, dimensões, fps, duração e os 17 cues de legenda gravada por idioma. O manifesto do mix e o WAV copiados na timeline conferiram com os originais em `Video Craft Audio/outputs/episode-batch-015-audio/{locale}`. O cue consome o WAV integral a ganho unitário. A segmentação gravada continua sendo a do corte visual 015. O pacote de áudio tem 18 cues no SRT EN-US.

FFmpeg 9.1 confirmou igualdade do stream H.264, incluindo extradata, entre o candidato e o base 015. O hash do AAC em cada candidato foi reproduzido codificando o WAV 015 com AAC a 192 kb/s. Os dois candidatos decodificaram integralmente com `-xerror`. FFprobe mediu 1080 × 1920 a 30 fps e AAC estéreo a 48 kHz.

| Locale | Quadros · duração | SHA-256 H.264 | SHA-256 AAC |
| --- | --- | --- | --- |
| PT-BR | 1.092 · 36,4 s | `4ed7445dd1b0cce29c7521692440d3a2d49816534830d71b70c047e512341564` | `1297ad81e23635369f670795e34974f9b1732c47b40d08882144b28c645da223` |
| EN-US | 1.158 · 38,6 s | `8ac2e59345ec7119b77caa38a884633fa6151636b7e0752bfb949989e5137209` | `87616792cef79da51076699bc17c56a21ab73ff4099bf1e188cf70d7b771c148` |

## Cobertura visual

A análise aplicou redução por área para 108 × 192 e uma máscara de luma em escala de cinza de faixa completa, com limiar ≤16 de 255. Os critérios foram pelo menos 352 pixels mascarados na ROI do céu (x em [10,98), y em [8,48)), 1.037 pixels num componente de quatro vizinhos ou 208 pixels num componente que toca a borda. Esses limiares priorizam buracos extensos. Faixas mais estreitas, manchas pequenas e fundos fora do limiar podem escapar. A classificação de regiões escuras depende da composição.

Nos dois `mix-015-review`, a máscara sinalizou **0 de 2.250 quadros**. Como controle positivo real, o mesmo filtro aplicado ao mix 014 marcou 654 de 1.092 quadros PT-BR e 651 de 1.158 EN-US, com primeiras ocorrências nos quadros 49 e 48. Nos 015, foram inspecionados primeiro, meio e último quadro de cada um dos 30 planos, totalizando 90 amostras. Caixas de legenda, contornos e silhuetas escuras fazem parte da composição. Nenhum vazio preto foi observado nas amostras.

| Plano | Observação nas pranchas PT-BR e EN-US |
| --- | --- |
| `wheat-gap` | Céu preenchido, emu sobre a cerca e aviso de reconstituição visível. Legenda próxima aos pés na abertura. |
| `field-question` | Cerca vazia e trigo sobre fundo contínuo. A segunda parte da pergunta atravessa o corte. |
| `wheatbelt` | Horizonte contínuo e trigo em escala menor. |
| `farmers` | Legenda cobre parcialmente caixa ou sacos em alguns quadros. Conferir margem junto às botas. |
| `emus-arrive` | Duas aves em profundidades distintas. A legenda pode cobrir os pés da ave próxima. |
| `damaged-wheat` | Trigo quebrado acima da legenda e fundo preenchido. A menção à convocação começa antes do corte seguinte. |
| `field-edge` | Silhueta intencional de chegada separada da cerca. |
| `birds-scatter` | Pose de passada. O cue EN-US de três linhas cobre parte das pernas. |
| `separate-depths` | Duas aves sobre campo contínuo. A caixa encobre a parte inferior da ave próxima em amostras. |
| `rural-response` | Agricultor em primeiro plano, silhueta ao fundo. A caixa pode encobrir botas. |
| `second-attempt` | Ave e silhueta separadas em escala e posição. |
| `quiet-field` | Silhueta de saída atravessa a cerca na composição, com trigo caído em primeiro plano. |
| `field-return` | Retorno ao detalhe do trigo. O terreno abaixo do detalhe recebe a legenda. |
| `last-look` | Ave isolada e início da frase final antes do último corte. |
| `open-field` | Cerca volta ao quadro sem figuras. A legenda final sai antes do fim. |

## Saídas 016

Auditados os dois episódios em `Video Craft Render/tools/render-batch-016` e as provas `motion-proof.mp4` e `proof-caption-hold/motion-proof.mp4`. Conferiram os 16 hashes de `SHA256SUMS.txt`. A auditoria reproduziu cada `framehash` a partir do decode, confirmou 30 fps com PTS consecutivos na grade de 1/30 e decodificou todos os streams. Nos episódios, os hashes dos planos locais, da timeline de referência e do master 015 conferiram com os sidecars. Cortes, intervalos de legenda e AAC equivalem aos do candidato 015, e os keyframes declarados estão dentro dos respectivos planos.

| Arquivo 016 | Quadros · duração | Quadros sinalizados | SHA-256 do MP4 |
| --- | --- | ---: | --- |
| `episode-pt-BR.mp4` | 1.092 · 36,4 s | 0 | `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff` |
| `episode-en-US.mp4` | 1.158 · 38,6 s | 0 | `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263` |
| `motion-proof.mp4` | 360 · 12 s · sem áudio | 0 | `9c2ec7e7b990578d2d6f196b8e065fead211fb7259433d8fda1d177ea232bd1e` |
| `proof-caption-hold/motion-proof.mp4` | 360 · 12 s · sem áudio | 0 | `40a8a7bc37f894347aa438f5d5fba8a61de28b35480afdccf0ae3330ed1d3f10` |

As pranchas 016 mostram reenquadramento sutil no episódio, mais evidente nas provas. As duas células pretas à direita da última linha nas pranchas dos episódios são preenchimento da grade de 5 colunas com 48 amostras. O decode e a máscara foram feitos sobre os MP4s. Na primeira prova, dois cues perto dos cortes duram 20 e 2 quadros. Na variante sustentada, cada um dos três planos tem um cue de 96 quadros, com leitura contínua nas amostras centrais. A variante é uma prova visual silenciosa. Sua duração de legenda não foi testada contra a fala.

## Checklist para revisão independente

- [ ] **Jitter e apoio.** Reproduzir primeiro a 1× e depois avançar quadro a quadro em torno dos keyframes e cortes. Verificar saltos na cerca e no horizonte, oscilação de contorno e deslizamento de pés em relação ao terreno. A contagem de hashes distintos também varia em planos estáticos por legenda e compressão.
- [ ] **Cobertura.** Rever extremos de câmera e rotação do trigo. Ampliar bordas e ROI de céu em resolução integral onde houver suspeita. A máscara é uma triagem de regiões pretas.
- [ ] **Legibilidade e área segura.** Em celular, sobrepor a interface de destino e verificar aviso de reconstituição, cue EN-US de três linhas, bordas e contato da caixa com pés, botas e objetos.
- [ ] **Sincronismo.** Assistir aos dois episódios completos com áudio. Conferir palavras, cortes, entradas e saídas de legenda e os cues de ambiente/Foley em `field-question`, `field-edge`, `rural-response` e `open-field`. Confirmar pronúncia, pausas e inteligibilidade no alto-falante. A igualdade dos streams de áudio mantém a grade e o mix.
- [ ] **Função do movimento.** Comparar 015 e 016 em celular. Verificar se a aproximação ao emu e ao trigo partido e o reenquadramento da chegada e dispersão ajudam a leitura. Em `open-field`, conferir se a inclinação do trigo sustenta a pausa. Registrar plano, quadro, observação e decisão para cada cue. Retirar movimentos percebidos como artificiais ou sem função editorial.
- [ ] **Fatos e direitos.** Confirmar com fontes independentes a segunda solicitação de ajuda, o sentido de “mais resultado” e o enquadramento do campo único. Fechar o inventário de origem, versão/hash, licença comercial e atribuições de arte, trilha, efeitos, fonte e cadeia de modelos e dados Faber/John, incluindo Cori Samuel, Bryce Beattie e Kristin. Conferir indicação de reconstituição e classificação/políticas aplicáveis antes de liberar.

O próximo passo do gate é registrar o playback independente dos dois idiomas por plano e fechar fatos e direitos antes de aplicar a rubrica. [Gate comercial v1](../../../Production/styles/commercial-quality-gate-v1.md) · [Áudio 015](AUDIO-BATCH-015-REPORT.md) · [Render 015](RENDER-BATCH-015-REPORT.md) · [Code Integrity](WINDOWS-INTEGRITY-2026-12-01.md)

## Reprodução e resultados de regressão

Na raiz do Monitor, com Node v24.22.3 e FFmpeg/FFprobe 9.1 locais, usar um destino novo. O parâmetro `--motion` inclui as quatro saídas 016. O script gera seis pranchas 015 e JSON com intervalos, máximos, quadros sinalizados e hashes por artefato.

```powershell
$dest = Join-Path $env:TEMP ('dashboard-016-' + [guid]::NewGuid().ToString('N'))
node Dashboard/tests/audit_motion_016.mjs .. $dest --motion
```

- Auditoria de mídia terminou com código 0. Evidência em `%TEMP%/dashboard-016-motion-8419d1a855a4493085bdcf922bf115ee`, incluindo os seis JSONs, seis pranchas 015, `checksums.log` e `focused.log`. O controle 014 fica em `%TEMP%/dashboard-016-ae0099248fd94708a7f016e38aa6fbf4/positive-control.log`. A criação do diretório do lote em `Production/logs/tests/` retornou acesso negado.
- Regressões focadas em cópia temporária extraída de `git archive HEAD Production Dashboard`, com os quatro arquivos de implementação/teste copiados. `node --test --test-reporter=tap` nos testes Dashboard `agent_status.test.cjs`, `audit_delivery_files.test.mjs`, `audit_motion_016.test.mjs` e Production `render-batch-015`, `render-batch-014`, `static-ffmpeg-013`, `scene-timeline-009` e `rubber-hose-005`. **33 passaram, zero falhas, 1 smoke legado pulado**. A rodada no checkout apontou 7 falhas de fixtures (`Empty or changed asset`) e 1 falha `EPERM` no diretório temporário da guarda. Todas essas verificações passaram no isolamento.
- A descoberta Node completa com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e `node --test --test-reporter=tap --test-concurrency=2` teve **74 aprovados, 20 falhas, 24 pulados** na cópia. A repetição com a lista de testes da base teve **71 aprovados, as mesmas 20 falhas por nome e 24 pulados**. Os logs registram fixtures e ferramentas fora do arquivo Git, sobretudo mídia em `tools/`, FFmpeg fora do PATH para testes que chamam o nome simples e PNGs locais. Logs em `%TEMP%/dashboard-016-ae0099248fd94708a7f016e38aa6fbf4/clean-{full,baseline}.log`.
- Para as rodadas Node, `VIDEO_CRAFT_AUDIO_FFMPEG` apontou ao binário instalado, `VC_STATIC_FONT` a `C:/Windows/Fonts/arialbd.ttf` e `VC_SCENE_AJV_ROOT` a `../Video Craft/Production/logs/tests/engine-010-deps/node_modules/ajv`.
- `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest Dashboard.tests.test_deliveries Dashboard.tests.test_dashboard -v` retornou **103** antes da descoberta porque o Python 3.12 base está inacessível por esse launcher. A regressão do inventário em Python aguarda uma execução nativa. Evidência em `%TEMP%/dashboard-016-ae0099248fd94708a7f016e38aa6fbf4/python.log`.

Mídia lida localmente. Artefatos históricos e narrador 012 preservados. Rasterizador Windows aposentado fora da execução. Nenhuma instalação, alteração de segurança, publicação, commit ou push.
