# ART-BATCH-014 — Candidato de arte para a Guerra dos Emus

**2026-12-01 · `feature/episode-art-014` · base `4062144`**

O pacote local entrega 19 assets. Os 16 registros 013 foram preservados na ordem original e os 32 arquivos PNG/SVG correspondentes foram comparados byte a byte com a origem. O trabalho de arte não editou o narrador 012. Os três novos sprites têm SVG original, PNG RGBA, dimensões, âncora, linha de apoio, proveniência e SHA-256. O estado é `candidate` com revisão `pending`.

## Entrega para integração

- **Raiz de ingestão** `tools/outputs/art-batch-014/history-candidate`. Resolver `sprites/` e `sprite-svg/` a partir dessa raiz. SHA-256 do manifesto `c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0`.
- **Cópia local para consulta** `tools/art-batch-014/history-candidate`, contendo o manifesto antecipado e os conceitos. Os caminhos de mídia continuam relativos à raiz de ingestão.
- **Arquivos elegíveis ao Git** `Production/characters/art_batch_014`, com código de geração, testes e cópias do manifesto e dos conceitos em `history-candidate/`. A regra existente `/tools/` impede versionar o pacote no caminho nominal. Essa adaptação conserva o isolamento e deixa os binários gerados na área ignorada. [Manifesto para revisão](../../../Production/characters/art_batch_014/history-candidate/manifest.json) · [Composições e posições](../../../Production/characters/art_batch_014/history-candidate/scene-concepts.json)

| Beat | Conceito e indicação de montagem |
| --- | --- |
| `hook` | Abrir direto na cerca e nas margens de trigo, deixando a abertura do campo livre durante a pergunta. |
| `escalation` | Cortar para `wheat-damage-detail` e depois para `detachment-arrival` junto da figura rural. |
| `scatter` | Reusar `emu-alert`, `emu-stride` e `emu-low` em três profundidades. As poses existentes atendem esta prova estática e deixam o movimento para a montagem. |
| `closure` | Usar `detachment-departure` em segundo plano e voltar ao quadro da cerca no button. |

As silhuetas mostram figuras inteiras, chapéu de aba e roupa genérica, com mãos vazias. Posturas, posições e roupa são escolhas de reconstituição ilustrada. O National Archives of Australia contextualiza a lavoura e os danos. O Australian War Memorial fornece referência para o perfil geral do chapéu, inclusive mudanças entre guerras. A consulta em 2026-12-01 está registrada no manifesto. Nenhum material de arquivo foi incorporado aos vetores. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [Australian War Memorial](https://www.awm.gov.au/articles/encyclopedia/slouch/army)

## Provas locais

- Prancha dos 19 assets, 1081 × 753. SHA-256 `9a170dc8ac1ac990bc1626a095d135a55979aacabf1757753f962fec6d9a6063`. [contact-sheet.png](../../../tools/outputs/art-batch-014/history-candidate/contact-sheet.png)
- Prancha dos cinco planos, 1266 × 511. SHA-256 `adb88f903c2209d3c5dc0691de873cda91e8c7a1b7d4e7a4a99976f25dd52b7b`. [scene-concepts.png](../../../tools/outputs/art-batch-014/history-candidate/scene-concepts.png)
- Cinco quadros de 360 × 640, inspecionados como PNGs. A revisão local levou à aproximação do plano de trigo e ao deslocamento da silhueta de saída para o primeiro plano da cerca. O chapéu da figura de saída ainda tangencia uma travessa nesse enquadramento. [Hook](../../../tools/outputs/art-batch-014/scale-360/hook.png) · [Dano](../../../tools/outputs/art-batch-014/scale-360/escalation-damage.png) · [Chegada](../../../tools/outputs/art-batch-014/scale-360/escalation-arrival.png) · [Dispersão](../../../tools/outputs/art-batch-014/scale-360/scatter.png) · [Saída](../../../tools/outputs/art-batch-014/scale-360/closure.png) · [Hashes dos quadros](../../../tools/outputs/art-batch-014/scale-360/evidence.json)

## Execução e testes

Node v24.22.3, Sharp 0.35.6 e librsvg 2.63.4 do runtime local auditado. A primeira geração encontrou transparência cortada na margem inferior do trigo. A escala do tufo foi corrigida e a nova versão passou na decodificação FFmpeg e na verificação de limites. O Fontconfig avisou que o cache não era gravável durante as pranchas. As duas foram gravadas e os rótulos apareceram na inspeção.

```powershell
$s = (Resolve-Path '../Video Craft').Path
$f = "$s/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe"
$sharp = "$s/tools/hyperframes-runtime-013/node_modules/sharp"
$env:VC_SCENE_AJV_ROOT = "$s/Production/logs/tests/engine-010-deps/node_modules/ajv"
# Escolha destinos novos para reconstruir e preserve a entrega anterior.
$art = 'tools/outputs/art-batch-014/rebuild'
$proof = 'tools/outputs/art-batch-014/rebuild-360'
node Production/characters/art_batch_014/build.mjs build $art $f $sharp
node Production/characters/art_batch_013/proof.mjs $art $proof $sharp art-batch-014
node Production/characters/art_batch_014/sheets.mjs $art $proof $sharp
$env:VC_ART_014_FFMPEG = $f
$env:VC_ART_014_ROOT = (Resolve-Path $art).Path
node --test Production/characters/art_batch_014/build.test.mjs
$tests = @(rg --files Production Dashboard -g '*.test.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
```

- **Geração e verificação** concluíram com código 0. O verificador decodificou 19 PNGs RGBA e conferiu hashes, geometria, alfa dos novos sprites, âncoras e preservação da base. Os testes focados passaram **2/2**, comparando o manifesto elegível ao Git e rejeitando hash forjado, caminho de travessia e bytes alterados em cópia descartável. Logs `art-batch-014-build.log` e `art-batch-014-focused.log`.
- **Ingestão** compilou uma timeline de prova V1 para HyperFrames com 150 quadros, rejeitou adulteração e travessia na entrada e compôs cinco quadros estáticos com as camadas reais. A prova usa um relógio PCM mudo. A repetição com o 013 compilou 90 quadros e produziu três PNGs. Logs `art-batch-014-ingest.log`, `art-batch-014-sheets.log` e `art-batch-014-regression-013.log`.
- **Suíte Node em Production e Dashboard** executou 81 testes, com 42 aprovações, 18 falhas e 21 pulos. Entre as falhas registradas estão executáveis ou fixtures locais ausentes e hashes divergentes em fixtures legadas da timeline. Log `art-batch-014-node-full.log`.
- **Python**. A descoberta via `tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v` encerrou com código 103 tanto em Production quanto em Dashboard. O venv aponta para um Python 3.12 base indisponível nesta sessão. Logs `art-batch-014-python-Production.log` e `art-batch-014-python-Dashboard.log`.

Os logs ficam em `Production/logs/tests/`. O próximo passo do backend é carregar a raiz local do candidato e aplicar os planos ao corte PT-BR de 35–55 s, seguido do EN-US. A revisão humana de época, direitos, safe zones com legendas e playback do episódio segue pendente.
