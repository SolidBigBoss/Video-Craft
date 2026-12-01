# Render 014 — prévias locais de Guerra dos Emus

**Marco 2026-12-01.** Renderizadas as duas timelines reais do backend, primeiro PT-BR e depois EN-US, com voz original e com mix candidato. Os quatro MP4 passaram na verificação técnica. A revisão editorial, factual, de sincronismo do Foley e de direitos permanece pendente.

## Entrega

As entradas vieram de `../Video Craft/tools/episode-batch-014/{pt-BR,en-US}/timeline.json`. A pasta gravável deste lote é o worktree Render. Os binários e as evidências estão no `tools/render-batch-014/` ignorado desse worktree.

| Artefato relativo a `tools/render-batch-014/` | Quadros | Duração | Amostras AAC a 48 kHz | LUFS-I | Pico medido |
| --- | ---: | ---: | ---: | ---: | ---: |
| `episode-pt-BR.mp4` · voz | 1.092 | 36,400 s | 1.747.200 | −16,9 | −3,0 dBFS |
| `episode-en-US.mp4` · voz | 1.158 | 38,600 s | 1.852.800 | −17,8 | −3,0 dBFS |
| `mix/episode-pt-BR.mp4` · mix candidato | 1.092 | 36,400 s | 1.747.200 | −15,6 | −6,4 dBFS |
| `mix/episode-en-US.mp4` · mix candidato | 1.158 | 38,600 s | 1.852.800 | −15,4 | −5,3 dBFS |

Cada MP4 014 tem 15 planos, 16 cues de legenda, quatro pranchas com painéis de 270 × 480 e um `*.mp4.qa.json` com PTS verificados, duração, cortes, janelas de legenda, intervalos de silêncio medidos, níveis e hashes. O FFprobe confirmou H.264 1080 × 1920 a 30 fps e AAC estéreo a 48 kHz. O FFmpeg decodificou vídeo e áudio integralmente com `-xerror`. Os PTS de vídeo partiram de zero e seguiram a grade uniforme. Os PTS de áudio foram contínuos e o total decodificado coincidiu com o total previsto em todos os arquivos.

| MP4 | SHA-256 |
| --- | --- |
| PT-BR voz | `c4195c56f086142a7c3303ee3f62271c0cd3e49f85d1137eb7c8d7c6ef8f2346` |
| EN-US voz | `d3e0118860638de8cd0326f43ac0243dd98fdf5ca19e5df53b6743f83de9f162` |
| PT-BR mix | `817f351d23924eff3ac0c9188d8fdc81ce8b930ac0dbb894b3698d232b419e1c` |
| EN-US mix | `66595637d7d3e0dc2e7090796c95ba5f9cbe0049ee7cd84fd0272a00daf0e232` |

## Grade, legendas e proveniência

O [CLI do lote](../../../Production/engines/adapters/render-batch-014.mjs) reutiliza o adaptador estático e seu validador. Conferiu os 12 hashes e os comprimentos reais dos WAVs PCM16, além dos limites de zeros exatos, registrados em `voice-grid.json`. O SHA-256 do manifesto congelado é `7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e`. O manifesto 012 e os dois WAVs de setup 012 conferem com os hashes registrados em 014. O texto de escalada dos dois idiomas omite o ano repetido.

| Beat | PT-BR [início, fim) | EN-US [início, fim) |
| --- | ---: | ---: |
| Hook | [0, 98) | [0, 105) |
| Setup | [98, 294) | [105, 357) |
| Escalada | [294, 467) | [357, 523) |
| Virada | [467, 694) | [523, 737) |
| Revelação | [694, 971) | [737, 1020) |
| Button | [971, 1092) | [1020, 1158) |

A grade reserva 12 quadros após arredondar cada voz para cima e 18 para o button. A comparação byte a byte confirmou as vozes no primeiro sample de cada beat e zeros até a próxima fronteira, antes do encode AAC. As legendas da timeline reproduzem a fala, sem sobreposição nem cruzamento de beat. O áudio forneceu segmentação editorial por frases com tempos internos ponderados por letras e limites externos medidos em janelas RMS de 10 ms a −40 dBFS. Esses limites representam atividade sonora. As pausas medidas no início/fim dos takes variaram entre 240–280 ms e 248–320 ms em PT-BR, e 40–60 ms e 131–236 ms em EN-US. Os valores individuais estão em `mix-grid.json`.

Os mixes candidatos vieram de `../Video Craft Audio/outputs/episode-batch-014-audio/`. O CLI verificou manifesto, hashes, voz de origem, grade de todos os beats, igualdade da narração PCM e comprimento do mix estéreo. As variantes locais em `mix/timeline-{pt-BR,en-US}/` preservam a timeline original, o manifesto congelado de voz, o manifesto original do mix e as licenças e créditos registrados. A variante adiciona o asset de mix e redireciona o cue de áudio integral com ganho unitário. A comparação do bitstream H.264 por `streamhash` retornou o mesmo SHA-256 entre voz e mix em cada idioma, incluindo os mesmos parâmetros de vídeo.

## Revisão de imagem

As legendas inspecionadas nas pranchas ficaram legíveis a 270 × 480. A abertura PT-BR ocupa quatro linhas no exemplo renderizado. Os planos `field-question`, `wheatbelt`, `emus-arrive`, `damaged-wheat`, `field-edge`, `birds-scatter`, `separate-depths`, `second-attempt`, `quiet-field` e `last-look` usam arte de campo transparente sem céu na timeline, produzindo fundo preto acima do campo. A extração de alpha com FFmpeg confirmou cobertura de 806 px na parte inferior do asset amplo e cerca de 832 px no detalhe, em 1920 px de altura. O backend deve compor o preenchimento desses planos e emitir novas timelines antes da próxima revisão. O adaptador manteve a composição recebida. A escuta e a reprodução humanas completas em celular continuam pendentes.

## Testes executados

- Regressão com `scene-batch-013/pt-BR-mix-review-v2`. Conferidos os hashes da timeline, do mix e de seu manifesto contra o handoff. Replay real em `regression/replay-013-pt-BR.mp4`, 184 quadros, 294.400 amostras, −15,1 LUFS-I e pico de −2,0 dBFS. Decodificação integral, três planos e três janelas de legenda. SHA-256 `f1142baa9cb18bea5df15da07b05228981c37848ecfffc2a317510f2cae6a8de`.
- `node --test Production/tests/render-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs` com FFmpeg, fonte e Ajv locais. 5 passaram, zero falhas ou pulos.
- Suíte Node com arquivos descobertos por `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e executados por `node --test --test-reporter=tap --test-concurrency=2`, com FFmpeg também no PATH do processo. 102 testes, 73 passaram, 16 falharam e 13 foram pulados. As falhas registram dependências locais legadas ausentes, renderização técnica PNG com ENOENT e rasterização com UNKNOWN. Os testes direcionados do render passaram nessa rodada.
- `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v`, com caminho absoluto e executado separadamente em Production e Dashboard. Ambos retornaram 103 antes da descoberta, pois o launcher local não encontrou o Python 3.12 base.

Logs locais em `Production/logs/tests/render-batch-014-{targeted,node-full-path,python-Production,python-Dashboard}.log`. HyperFrames ficou fora desta rodada. A revisão independente, factual, comercial e de direitos continua pendente. Nenhum artefato foi publicado.

## Reprodução

Use Node 24.22.3, FFmpeg/FFprobe 9.1 e um diretório novo dentro de `tools/`. Os modos `episode` e `episode-mix` aceitam um locale opcional no último argumento. O modo `mixes` audita os pacotes de áudio sem renderizar. O modo `voices` escreve a grade verificada.

~~~powershell
$shared = (Resolve-Path '../Video Craft').Path
$audio = (Resolve-Path '../Video Craft Audio/outputs').Path
$bin = "$shared/tools/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = "$bin/ffmpeg.exe"
$env:VC_STATIC_FONT = 'C:/Windows/Fonts/arialbd.ttf'
$cli = 'Production/engines/adapters/render-batch-014.mjs'
$media = @("$bin/ffmpeg.exe", "$bin/ffprobe.exe", $env:VC_STATIC_FONT)
$voices = "$audio/episode-batch-014-voices/manifest.json"
$timelines = "$shared/tools/episode-batch-014"
$mixes = "$audio/episode-batch-014-audio"
$output = 'tools/render-batch-014-recheck'
node $cli voices @media $voices $output
node $cli mixes @media $mixes $output $voices
node $cli replay013 @media "$shared/tools/scene-batch-013/pt-BR-mix-review-v2/timeline.json" "$output/regression"
node $cli episode @media $timelines $output $voices
node $cli episode-mix @media $timelines "$output/mix" $voices $mixes
~~~
