# Edição visual 015

**2026-12-01 · `feature/editorial-polish-015` · base `1cbc2e9`**

Entrega local para revisão em `tools/episode-batch-015/{pt-BR,en-US}/`. Cada raiz contém `timeline.json`, `storyboard.json`, `handoff.json`, `captions.srt`, manifestos de origem, assets com caminhos relativos, `review.mp4` e `shot-review.png`. As prévias são candidatas internas. Revisões independente, factual e de direitos seguem pendentes.

| Idioma | Duração | Quadros | SHA-256 da timeline | SHA-256 do MP4 |
| --- | ---: | ---: | --- | --- |
| PT-BR | 36,4 s | 1.092 | `3f356db628ff59cd0a4df6794b2b80304662d30b60e32e8014c6a9bb824a9f6c` | `1476250f599ab4bd82229a2a1b0e77c1aba4e7014f12832fa96ee9f644596282` |
| EN-US | 38,6 s | 1.158 | `7243f5e2176ffe618992465cdafc323db35060a00ca2c0c9c907426ed69fe239` | `5c6579640744d3540c2f6dd7a85fd7d82c132f6075f831dead840d745a77b88e` |

## Montagem

A opção `prepare-015` do motor 014 usa as mesmas grades de beats e de cortes, com 15 planos por idioma. A abertura coloca o emu em primeiro plano junto ao trigo e à cerca. A escalada corta do detalhe `wheat-damage-detail` para `detachment-arrival`. O agricultor aparece com grãos e caixa no setup e tem silhueta, escala e posição distintas do destacamento na virada. A saída usa `detachment-departure` quando a voz explica o fim da operação. O fechamento volta à cerca e ao trigo com o campo vazio. As composições usam o canvas vertical inteiro e planos estáticos. [Cues opcionais para um adaptador futuro](ENGINE-BATCH-015-ANIMATION-PLAN.md)

O pacote de arte tem 19 entradas e manifesto SHA-256 `c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0`. Foram conferidos os hashes dos 19 PNGs e dos 19 SVGs contra o manifesto. O motor ingere os PNGs e os associa à proveniência e licença do pacote. A voz e o mix vieram dos pacotes 014 existentes. Os WAVs de mix coincidem com os do Render 014, SHA-256 `f25098d439a024b9c51d396619e26429eee4637a48bab416a755dadc9f9f8d73` em PT-BR e `897b34cf8be6216bbb3655e3367252b71a688ff5a1affb9547abd876bed69cfe` em EN-US.

As legendas mantêm os tempos e textos do Engine 014, que divide a pergunta de abertura em dois cues. A prévia do Render 014 unia a pergunta em um cue. A prancha EN-US ainda mostra três linhas no cue “When the birds scattered, the job got harder.” devido à quebra automática do render.

## Evidências

- A validação via `node Production/orchestrator/editorial-timeline.mjs validate TIMELINE RAIZ` passou para as duas timelines. FFprobe confirmou H.264 1080 × 1920 a 30 fps, AAC estéreo 48 kHz e PTS de vídeo contínuos. FFmpeg decodificou integralmente áudio e vídeo com `-xerror`. Os logs são `Production/logs/tests/engine-batch-015-media.log` e `engine-batch-015-timeline.log`.
- Foram inspecionadas as pranchas dos dois idiomas, com o quadro inicial e o ponto médio de todos os planos. Nos quadros amostrados o céu preenche o fundo e o trigo quebrado aparece acima da legenda. A primeira renderização foi preservada nas pastas `*-first-pass`. Falta revisar os vídeos em reprodução integral e em celular.
- `node --test --test-reporter=tap Production/tests/episode-batch-015.test.mjs` passou 3/3. A comparação usa as timelines do Render 014 para os cortes e hashes de mix e as do Engine 014 para as legendas. A primeira rodada usou a referência de legendas do Render e revelou a diferença na abertura.
- A regressão que executa os testes de episódio 014 e 015 juntos passou 6/6. Log `Production/logs/tests/engine-batch-015-focused.log`.
- A suíte Node completa no espelho `Production/logs/tests/engine-batch-015-suite/` passou 112/113, com zero falhas e um pulo explícito do encode no rasterizador Windows aposentado. A descoberta usou `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e `node --test --test-reporter=tap --test-concurrency=2 @tests`. A primeira rodada na raiz registrou 80 aprovações, 11 falhas e 16 pulos com fixtures legadas ausentes, caminhos locais sem escrita ou variáveis de integração incompletas. A primeira rodada no espelho teve 103 aprovações, nove falhas de insumos e um pulo. O reteste incluiu o pacote 013, a pasta de saída de arte e as cópias dos executáveis FFmpeg/FFprobe já verificados nos caminhos esperados pelos testes. Logs `engine-batch-015-full.log`, `engine-batch-015-full-isolated.log` e `engine-batch-015-full-isolated-retry.log`.
- `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` retornou 103 antes da descoberta em Production às 13:22:46 −03:00 e em Dashboard no mesmo segundo. A venv informou que o Python 3.12 base estava indisponível, e a consulta ao caminho nativo retornou acesso negado. Logs `Production/logs/tests/engine-batch-015-python-{Production,Dashboard}.log`. O coordenador pode executar a descoberta no Python 3.12 nativo.

O lote ficou na branch de trabalho com alterações disponíveis para revisão. Nenhum arquivo foi colocado no índice, enviado ou publicado.

## Reprodução local

A partir da raiz, use o Node e o FFmpeg já instalados. A raiz de destino de cada idioma deve ser nova e o diretório pai deve existir.

```powershell
$node = (Resolve-Path tools/node-v26.13.1-win-x64/node.exe).Path
$bin = (Resolve-Path tools/ffmpeg-9.1-essentials_build/bin).Path
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$cli = 'Production/engines/episode-batch-014.mjs'
$art = '../Video Craft Art/tools/outputs/art-batch-014/history-candidate'
$audio = '../Video Craft Audio/outputs'
$locale = 'pt-BR' # repetir com en-US
$root = "tools/episode-batch-015/replay-$locale"
& $node $cli prepare-015 $art "$audio/episode-batch-014-voices" "$audio/audio-batch-012-narration" $root $locale "$audio/episode-batch-014-audio/$locale"
& $node $cli render "$root/timeline.json" "$root/review.mp4" "$bin/ffmpeg.exe" "$bin/ffprobe.exe" C:/Windows/Fonts/arialbd.ttf
```
