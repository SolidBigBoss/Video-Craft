# Render 015 · Guerra dos Emus

**Marco de 2026-12-01.** Render estático local das timelines do backend e prova isolada de movimento com arte 014. Revisão independente, factual, de direitos e aprovação comercial seguem pendentes.

## Entrega e auditoria

Os MP4, as pranchas e os arquivos de QA ficam em `tools/render-batch-015/`, ignorado pelo Git. As timelines vieram de `../Video Craft/tools/episode-batch-015/{pt-BR,en-US}/timeline.json`. Durante a execução, o backend revisou a timeline PT-BR. O primeiro par foi preservado em `first-pass/`. A auditoria final usa a cópia local em `handoff-snapshot/`, com os hashes dos assets conferidos na cópia.

| MP4 | Quadros | Duração | Amostras AAC por canal | LUFS-I | Pico medido |
| --- | ---: | ---: | ---: | ---: | ---: |
| `episode-pt-BR.mp4` | 1.092 | 36,400 s | 1.747.200 | −15,6 | −6,4 dBFS |
| `episode-en-US.mp4` | 1.158 | 38,600 s | 1.852.800 | −15,4 | −5,3 dBFS |

| Locale | SHA-256 da timeline revisada | SHA-256 do MP4 final |
| --- | --- | --- |
| PT-BR | `3f356db628ff59cd0a4df6794b2b80304662d30b60e32e8014c6a9bb824a9f6c` | `1476250f599ab4bd82229a2a1b0e77c1aba4e7014f12832fa96ee9f644596282` |
| EN-US | `7243f5e2176ffe618992465cdafc323db35060a00ca2c0c9c907426ed69fe239` | `5c6579640744d3540c2f6dd7a85fd7d82c132f6075f831dead840d745a77b88e` |

`SHA256SUMS.txt` cobre os dois MP4, a prova de movimento, os QA e as pranchas. O `streamhash` confirmou AAC idêntico ao master mix 014 de cada idioma. A conferência dos hashes do handoff e do AAC ficou em `render-batch-015-provenance.log`.

O adaptador valida o contrato e os hashes de todos os assets. A auditoria conferiu H.264 1080 × 1920 a 30 fps, PTS de vídeo na grade uniforme desde zero, AAC estéreo a 48 kHz com PTS contínuos e decodificação integral de ambos os streams com FFmpeg `-xerror`. Cada arquivo tem 15 planos, 17 cues e quatro pranchas com painéis de 270 × 480. Os arquivos `*.mp4.qa.json` registram os intervalos, frames amostrados, hashes da timeline, do MP4 e da fonte, silêncio medido e metadados do mix.

O mix e a narração em WAV e as cópias dos manifestos foram confrontados com o pacote candidato 014. O validador conferiu a narração congelada por amostras, as fronteiras dos seis beats, os limites e o texto das legendas e o cue integral de mix com ganho unitário. O SHA-256 do manifesto de vozes é `7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e`. Os quatro MP4 014 conferem com os hashes do [relatório 014](RENDER-BATCH-014-REPORT.md).

### Legendas e safe area

A base das legendas fica a 80% da altura, com texto centralizado e fundo escuro. O compositor mede os glifos com a fonte usada no encode e pode redividir linhas para caber em 84% da largura. A abertura ocupa até duas linhas por cue nas amostras. As pranchas mostram o céu preenchido nos planos de campo amostrados. Subir a legenda reserva a parte inferior para elementos da interface, mas aproxima a caixa dos pés do agricultor e das caixas de madeira em alguns quadros. A checagem de sobreposição com a interface de cada plataforma, a reprodução integral em celular e a escuta do mix permanecem pendentes.

## Prova de movimento

`motion-field-014.mp4` usa `field-question` da timeline PT-BR 014. O adaptador estático compõe um quadro com céu, pasto distante e campo. O filtro FFmpeg `zoompan` aplica zoom central de 1,00× a 1,08×, com easing cosseno e reamostragem 4× antes do recorte para reduzir os saltos de coordenadas. São 4,000 s, H.264 1080 × 1920, 30 fps, sem faixa de áudio. O `framehash` confirmou 120 quadros decodificados distintos e PTS consecutivos em base 1/30. A prancha mostra os frames 0, 30, 60, 90 e 119. O zoom recorta bordas e move a composição inteira. A prova não inclui animação independente de sprites, trocas de pose ou parallax.

SHA-256 do MP4 `c2101e5c700a6f84359360f8d14af8cc4703050dfb030913eb8d92b04d3415af`. O QA registra a expressão do filtro, a composição de origem, os hashes dos assets e da prancha. O modo separado preserva o contrato e as capacidades do adaptador estático.

## Testes e limitações

- Node v24.22.3 e FFmpeg/FFprobe 9.1 locais. `node --test Production/tests/render-batch-015.test.mjs Production/tests/render-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs` com Ajv, FFmpeg e fonte locais. Seis passaram.
- Suíte Node com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e `node --test --test-reporter=tap --test-concurrency=2`. 109 testes, 75 passaram, 15 falharam e 19 foram pulados. A primeira rodada, anterior à inclusão do teste 015, registrou as mesmas 15 falhas. Os logs apontam fixtures legadas ausentes, erros ENOENT na geração técnica de PNG e dependências locais indisponíveis.
- O acesso direto de leitura ao caminho do Python 3.12 base retornou `Acesso negado` às 13:20 BRT. Às 13:22 BRT o launcher já instalado `../Video Craft/tools/piper-venv/Scripts/python.exe`, com `-B -m unittest discover -s tests -v` em Production e Dashboard, retornou 103 antes da descoberta, com `No Python at ...Python312\python.exe`. A suíte Node e a auditoria real com FFmpeg forneceram cobertura para este lote.
- HyperFrames 0.9.94 confirmado no `package.json` instalado. O README local descreve render de composição HTML e diagnóstico de Chrome, FFmpeg e Node. A integração e o benchmark de render permanecem pendentes. O lote usou o static-ffmpeg instalado e o zoompan como prova isolada.
- Logs locais em `Production/logs/tests/render-batch-015-*.log`. A entrega ficou na branch de render, sem commit, push ou publicação.

## Reprodução

Use um destino novo para cada execução. O primeiro comando usa as timelines 015 com o mix candidato já apontado pelos cues. O segundo usa apenas a composição de origem da prova.

~~~powershell
$shared = (Resolve-Path '../Video Craft').Path
$audio = (Resolve-Path '../Video Craft Audio/outputs').Path
$bin = "$shared/tools/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
$media = @("$bin/ffmpeg.exe", "$bin/ffprobe.exe", 'C:/Windows/Fonts/arialbd.ttf')
$cli = 'Production/engines/adapters/render-batch-015.mjs'
$voices = "$audio/episode-batch-014-voices/manifest.json"
$mix = "$audio/episode-batch-014-audio"
$snapshot = 'tools/render-batch-015/handoff-snapshot'
node $cli episode @media $snapshot tools/render-batch-015-recheck $voices $mix
node $cli motion @media "$shared/tools/episode-batch-014/pt-BR/timeline.json" tools/render-batch-015-recheck
~~~
