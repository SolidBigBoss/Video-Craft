# RENDER-BATCH-013 — Prévia histórica com narração

**2026-12-01 · `feature/historical-render-013` · base `4e6d923`**

O adaptador FFmpeg renderizou a prévia vertical da Guerra dos Emus em PT-BR com a narração Faber do lote 012 e a prévia EN-US com John. As duas entradas estão em estado `draft` e usam arte interna de reconstituição. Os tempos das legendas vieram estimados no handoff. Revisão de arte, direitos, escuta independente e reprodução em aparelho físico permanecem pendentes.

## Entrega local e evidência

Os MP4 e as pranchas estão no diretório ignorado `tools/render-batch-013/` deste worktree. Os handoffs foram lidos de `D:/Video Craft Studio/Video Craft/tools/scene-batch-013/{pt-BR,en-US}/timeline.json`. As vozes congeladas foram lidas de `D:/Video Craft Studio/Video Craft Audio/outputs/audio-batch-012-narration/`.

| Saída local | Grade e duração | SHA-256 do MP4 |
| --- | --- | --- |
| `preview-pt-BR.mp4` e `contact-sheet.png` | 1080 × 1920, 184 quadros, 6,133333 s | `dd99c8803d6b6767a55b361b28d1d06b14a3ab68c1f39fdc85e6b53ad1fa484d` |
| `preview-en-US.mp4` e `contact-sheet-en-US.png` | 1080 × 1920, 240 quadros, 8,000000 s | `3011ec9cb06f6e816e31696347a93e42726b3269ec75b99ec32caac2a51c02c8` |
| `historical-012-timing-only.mp4` e `contact-sheet-012-timing-only.png` | 1080 × 1920, 248 quadros, 8,266667 s | `907c956abecc7763d1c3d0d2ddad922faabdac9ee204345188dde30543efbf16` |
| `fixture-009.mp4` e `contact-sheet-009.png` | 640 × 360, 180 quadros, 6,000000 s | `2da1a199e180793a58456f3a3d91df4ddf0b3c46d1623e407cc3bcefefff1a60` |
| `fixture-009-night.mp4` e `contact-sheet-009-night.png` | 640 × 360, 180 quadros, 6,000000 s | `2266ac7bd5623d70f6eb602aba42f74fdbb568830cce2bf5d6819bee3930ee69` |

- Todos os MP4 usaram H.264 a 30 fps e AAC estéreo a 48 kHz. O FFprobe conferiu contagem, dimensões, durações e o PTS de cada quadro de vídeo. O FFmpeg decodificou integralmente ambas as faixas de cada saída com `-xerror`, código 0. Os JSON `Production/logs/diagnostics/render-batch-013-*.json` contêm os probes, hashes das entradas, pranchas e saídas, intervalos, proveniência por asset e as métricas de áudio.
- PT-BR corta nos quadros 48 e 114 (1,600 e 3,800 s). Legendas trocam em 48, 102 e 141 (1,600, 3,400 e 4,700 s). A prancha PT-BR tem quadros de 360 × 640 e inclui os dois lados de cada transição. A caixa de legenda preserva palavras inteiras, margem inferior de aproximadamente 8% e pelo menos 8% nas laterais. A segunda ave toca a borda direita no plano final, conforme o enquadramento do handoff. A faixa de texto “Reconstituição ilustrada” segue integrada às legendas do backend.
- A prancha EN-US mostra cortes nos quadros 42 e 195 (1,400 e 6,500 s) e mudanças adicionais nas legendas em 96 e 141 (3,200 e 4,700 s). Ambos os handoffs 013 contêm um cue de voz. O teste automatizado de mix cobre sobreposição e ganho; nenhum mix editorial adicional chegou no handoff usado.
- O histórico 012 mantém a indicação “Rascunho · reconstituição ilustrada” em tela e usa o placeholder silencioso `draft-timing-only`. O silêncio medido cobre 0–8,266667 s. As duas fixtures 009 têm o tom sintético ativo de 3,000104 a 3,500 s pelo detector a −45 dB.
- PT-BR apresentou atividade acima do limiar entre cerca de 0,282 e 5,869 s, −16,1 LUFS integrados e true peak de −3,0 dBTP. EN-US apresentou −16,6 LUFS e −3,0 dBTP, com pausa medida em 1,336–1,838 s e trecho final abaixo do limiar a partir de 7,794 s. Usei `silencedetect=n=-45dB:d=0.1` e `ebur128=peak=true`. A escuta e o alinhamento fonético continuam pendentes.
- Os WAVs dos handoffs conferiram com os originais congelados: PT-BR `4736035f3b2d7240cad1ed00f89d66bf07acb30ed639c63fe69f17cb7ca91dbf`, EN-US `c01dd8a0a7f295b795dfc7f621cd4b388f1e250783f6bb8b3328336b150298f1`. Os WAVs têm 293.686 e 382.851 amostras. Os MP4 decodificam 294.400 e 384.000 amostras por canal. Sobre os comprimentos originais, a correlação em atraso zero entre a voz PCM original e a saída decodificada em mono foi 0,999984 e 0,999992. Os 714 e 1.149 samples finais completam o último quadro de cada timeline.

O manifesto de arte em ambos os handoffs conferiu com SHA-256 `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe`. O catálogo declara arte interna com direitos externos pendentes. O handoff declara gravações Faber CC0 e base Hi-Fi Multi-Speaker English TTS, leitura de Cori Samuel sob CC BY 4.0. Declara gravações LibriVox de domínio público para John. As declarações estão preservadas na evidência por asset. A fonte local Arial Bold, `C:/Windows/Fonts/arialbd.ttf`, tem SHA-256 `4d59199834e7439c67ea4949407639961060b21b173833f566eb60ac6fd8f5af`. A conferência de integridade e proveniência atende à revisão interna deste render. A revisão de direitos para distribuição segue pendente.

## Composição e reprodução

O [adaptador](../../../Production/engines/adapters/static-ffmpeg.mjs) aplica o schema v1, partições, referências, z-order, contenção e hashes do validador compartilhado. Generaliza o grafo FFmpeg do benchmark 012 e preserva sua entrada dedicada. Compõe PNG, JPEG, WebP, texto simples e legendas UTF-8, cortes, câmera fixa por tomada, escala, âncora, recorte pelo quadro, opacidade e janelas de visibilidade. As coordenadas são arredondadas para pixels inteiros. O texto de camada é recortado à caixa declarada. A legenda tem quebra em espaços, usa as métricas de glifos do FFmpeg para confirmar o encaixe e rejeita conteúdo que excede a área segura.

Os PTS de saída são fixados na grade racional após concatenar as tomadas. Os cues WAV PCM são aparados e deslocados na grade de 48 kHz, mixados em estéreo com ganhos lineares e completados até a duração do vídeo. O adaptador permite até um quadro de silêncio ao chegar a um limite arredondado do WAV. A soma é linear e cabe à especificação manter margem de pico. Rotações, vídeo como camada, fontes do manifesto, ações e outras capacidades fora do subconjunto geram erro. O canvas H.264 exige dimensões pares até 4096 px e taxa entre 1 e 240 fps. A publicação local do arquivo usa link exclusivo a partir de saída temporária no mesmo diretório, com limpeza do temporário em falha e preservação de destinos existentes.

Reprodução a partir da raiz deste worktree com Node 24.22.3, Ajv local e FFmpeg/FFprobe 9.1 Essentials. Use um destino novo.

~~~powershell
$shared = (Resolve-Path '../Video Craft').Path
$bin = "$shared/tools/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
$font = 'C:/Windows/Fonts/arialbd.ttf'
$dest = (New-Item -ItemType Directory tools/render-batch-013/replay).FullName
$timeline = "$shared/tools/scene-batch-013/pt-BR/timeline.json"
$mp4 = "$dest/preview-pt-BR.mp4"
node Production/engines/adapters/static-ffmpeg.mjs "$bin/ffmpeg.exe" "$bin/ffprobe.exe" $font $timeline $mp4
& "$bin/ffprobe.exe" -v error -count_frames -show_frames -show_streams -show_entries 'frame=media_type,pts:stream=codec_type,codec_name,width,height,avg_frame_rate,time_base,duration,nb_read_frames,sample_rate' -of json $mp4
& "$bin/ffmpeg.exe" -v error -xerror -i $mp4 -map 0:v -map 0:a -f null -
& "$bin/ffmpeg.exe" -hide_banner -i $mp4 -vn -af 'silencedetect=n=-45dB:d=0.1,volumedetect' -f null -
~~~

Os scripts locais de coleta são `tools/render-batch-013/verify.mjs` e `tools/render-batch-013/compare-audio.mjs`. A trilha HyperFrames continua secundária, conforme o [lote 012](RENDER-BATCH-012-REPORT.md). O próximo passo editorial é reproduzir os MP4 completos em celular, escutar as duas vozes e validar os cortes e as janelas de legenda estimadas com o áudio. A revisão de arte e direitos continua com o coordenador.

## Testes

- **Regressão do adaptador.** `node --test Production/tests/static-ffmpeg-013.test.mjs`, com `VC_SCENE_AJV_ROOT`, `VIDEO_CRAFT_AUDIO_FFMPEG` e `VC_STATIC_FONT` locais. O teste real usa 30000/1001, duas cenas, uma camada parcial, múltiplas legendas, três cues de áudio e fonte com offset. Confere PTS, sobreposição, efeito de ganho de +6 dB ao somar dois cues iguais, silêncio no intervalo planejado, rejeição de cue fora da fonte e preservação de arquivo existente.
- **Suíte Node.** 98/98 aprovados, sem pulos, em 81,724 s. Executei `node --test --test-reporter=tap --test-concurrency=2 @tests`, usando os testes descobertos por `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` no espelho local `tools/render-batch-013/suite`. A primeira rodada teve 97 aprovações e uma falha por ausência de `tools/audio-batch-010/takes-008`. O espelho recebeu a fixture local do worktree Audio para a repetição. Logs `Production/logs/tests/render-batch-013-node-full*.log`.
- **Python.** `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v`, com caminho absoluto e execução em `Production` e em `Dashboard`, retornou 103 nas duas áreas. O launcher da venv não conseguiu abrir o Python 3.12 base neste ambiente. Nenhum teste Python chegou à descoberta. Logs `Production/logs/tests/render-batch-013-python-{Production,Dashboard}.log`.

**Marco 2026-12-01** — Render estático integrado ao contrato v1. Prévias históricas PT-BR e EN-US produzidas e verificadas tecnicamente. O lote segue para revisão audiovisual e de direitos.
