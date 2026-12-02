# Render 016 · Movimento cinematográfico controlado

**Marco de 2026-12-01 · `feature/controlled-motion-016` · base `bcfa521`.** Prova local validada antes da codificação dos dois candidatos completos. Arte, tempos e mix vieram dos pacotes locais 015.

| Artefato em `tools/render-batch-016/` | Quadros | Duração | Amostras com cobertura integral | Render / total |
| --- | ---: | ---: | ---: | ---: |
| `proof-caption-hold/motion-proof.mp4` | 360 | 12,0 s | 15/15 | 28,08 / 34,51 s |
| `episode-pt-BR.mp4` | 1.092 | 36,4 s | 48/48 | 34,52 / 48,16 s |
| `episode-en-US.mp4` | 1.158 | 38,6 s | 48/48 | 51,05 / 69,41 s |

Tempos medidos localmente com Node 24.22.3 e FFmpeg/FFprobe 9.1. Render inclui validação e encode de vídeo. Total inclui auditoria de imagem, pranchas e, nos episódios, montagem e verificação de áudio. Os MP4 são H.264 1080 × 1920 a 30 fps. Cada arquivo tem `.qa.json`, `.framehash` e `.sheet.png`. `SHA256SUMS.txt` lista os hashes dos artefatos locais. A primeira prova também está preservada na raiz do lote.

| Artefato | SHA-256 do MP4 |
| --- | --- |
| Prova final | `40a8a7bc37f894347aa438f5d5fba8a61de28b35480afdccf0ae3330ed1d3f10` |
| PT-BR | `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff` |
| EN-US | `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263` |

## Implementação e evidências

- A prova usa três planos de quatro segundos: aproximação do emu com parallax, aproximação do trigo danificado com parallax e recuo sobre o campo. A câmera usa easing cosseno e reamostragem 4× a partir do compositor estático. O `framehash` registrou 120 quadros distintos por plano e PTS uniformes. Na prova final, cada plano exibe o cue com maior sobreposição na origem por 3,2 s para facilitar a inspeção. A prova é muda.
- Os episódios usam o plano entregue em `tools/episode-batch-016/{locale}/motion-plan.json` no workspace do backend. Por idioma, há quatro reenquadramentos e duas trilhas de rotação do trigo em cinco planos. As trilhas usam janelas relativas ao plano, easing cosseno e identidade nas extremidades. O renderer aplica a rotação ao redor da âncora do trigo. Títulos e legendas entram após o movimento, com a base das legendas a 80% da altura. A variação de hashes por plano com movimento foi 49/71/101/60/72 em PT-BR e 48/74/91/69/81 em EN-US, na ordem da timeline. Esses totais incluem quadros fora das janelas de movimento e mudanças de legenda.
- O adaptador aceita apenas o perfil JSON versionado, os alvos da timeline, quadros inteiros ordenados e transformações numéricas limitadas. O SHA-256 vincula o plano e o recibo do master à timeline 015 com mix revisado. O arquivo do plano fica contido na raiz de handoff. O compositor verifica cobertura geométrica e opacidade do fundo em planos com movimento. Sem plano, o comando 016 sinaliza a falta por idioma e o adaptador estático continua disponível pelo comando 015. Os destinos são novos e a gravação final recusa colisões.
- FFmpeg decodificou integralmente vídeo e áudio com `-xerror`. O `framehash` confirmou os PTS a partir de zero e os quadros imediatamente antes e depois dos cortes são distintos. A comparação com a origem conferiu os 15 planos e os 17 cues por idioma. O `cropdetect` retornou 1080 × 1920 com origem (0,0) em todos os quadros amostrados. A inspeção das três pranchas mostrou legendas legíveis nas amostras e posição estável dentro de um mesmo cue. Os painéis vazios no fim das pranchas dos episódios são preenchimento da grade.
- O AAC estéreo a 48 kHz foi copiado dos masters 015 com mix revisado. O `streamhash` coincidiu por idioma, e o FFprobe confirmou PTS contíguos e exatamente 1.747.200 / 1.852.800 amostras por canal. Os hashes AAC são `1297ad81e23635369f670795e34974f9b1732c47b40d08882144b28c645da223` (PT-BR) e `87616792cef79da51076699bc17c56a21ab73ff4099bf1e188cf70d7b771c148` (EN-US).
- A sondagem de continuidade acompanhou o maior componente da cor do sol nos 360 quadros da prova em uma região RGB reduzida à metade. Os maiores deslocamentos estimados entre quadros foram 5,10 / 6,32 / 5,10 px na escala do vídeo. A estimativa usa limiar de cor e é sensível à quantização e à compressão. A avaliação de jitter perceptível e a escuta do mix permanecem pendentes em reprodução integral no celular, junto com QA independente, fatos e direitos.

## Testes locais

- `node --test --test-reporter=tap Production/tests/render-batch-016.test.mjs Production/tests/render-batch-015.test.mjs Production/tests/render-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs` passou **11/11**, com FFmpeg, fonte, Ajv e artefatos 016. Cobre contrato, planos ausentes, recusa de sobrescrita, artefatos reais e regressão do encode estático.
- Descoberta com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2` com os arquivos encontrados. A primeira rodada registrou 84 aprovações, 17 falhas e 19 pulos. Após corrigir a raiz de áudio 015 e colocar o FFmpeg disponível no PATH do processo, o reteste registrou **92 aprovações, 15 falhas e 17 pulos**. As falhas restantes apontam para insumos legados ausentes nesta árvore e erros ENOENT de geração técnica de PNG. Os testes 016 passaram no reteste.
- O launcher Piper instalado retornou **103** em Production e Dashboard com `-B -m unittest discover -s tests -v`, antes da descoberta, pois o Python base referenciado estava indisponível no ambiente.
- Logs locais em `Production/logs/tests/render-batch-016-*.log`. A auditoria adicional de áudio e cortes está em `render-batch-016-grid-aac.log` e a sondagem de continuidade em `render-batch-016-jitter-recheck.log`. HyperFrames ficou fora deste lote, pois o runtime FFmpeg existente produziu os artefatos. O rasterizador legado bloqueado permaneceu desativado. Nenhum commit, push ou publicação foi feito.

## Reprodução local

Use destinos novos para repetir a prova e o render. Os planos continuam no workspace do backend.

```powershell
$shared = (Resolve-Path '../Video Craft').Path
$bin = "$shared/tools/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
$media = @("$bin/ffmpeg.exe", "$bin/ffprobe.exe", 'C:/Windows/Fonts/arialbd.ttf')
$cli = 'Production/engines/adapters/render-batch-016.mjs'
$source = "$shared/tools/episode-batch-015"
node $cli proof @media "$source/pt-BR-mix015-review/timeline.json" tools/render-batch-016-recheck/proof-caption-hold
node $cli episode @media $source tools/render-batch-016-recheck "$shared/tools/episode-batch-016" tools/render-batch-015/mix-015-review
$env:VC_RENDER_016_ARTIFACTS = (Resolve-Path 'tools/render-batch-016-recheck').Path
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $media[0]
$env:VC_STATIC_FONT = $media[2]
node --test Production/tests/render-batch-016.test.mjs Production/tests/render-batch-015.test.mjs Production/tests/render-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs
```
