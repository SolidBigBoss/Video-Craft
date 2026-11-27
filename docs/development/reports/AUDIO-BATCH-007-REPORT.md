# AUDIO-BATCH-007 · Microteste sonoro

27/11/2026 · `feature/narrator-microtest-audio`

O pacote local em `tools/audio-batch-007/microtest` contém dois mixes, stems separados de música, voz, Foley e ambiência, duas versões da música com ducking, cues, poses de boca e inventário SHA-256. Os nove WAVs são PCM de 16 bits, dois canais iguais, 48 kHz e 576.000 amostras por canal (12 s). Música instrumental e Foley foram sintetizados localmente a partir de composição e parâmetros originais do projeto. A composição usa piano e clarinete, com um stinger harmônico no stem de efeitos.

## Timeline e níveis verificados

| Fase | Quadros inclusivos | Cues (quadro → amostra) |
| --- | --- | --- |
| Idle | 0–89 | Respiração/piscada 45 → 72.000, marcador visual |
| Gesto | 90–179 | Acento e início da janela de fala 105 → 168.000 |
| Caminhada | 180–269 | Passos 195 → 312.000, 225 → 360.000 e 255 → 408.000 |
| Surpresa | 270–359 | Stinger 270 → 432.000, retorno 330 → 528.000 |

O início do arquivo de voz está na amostra 168.000 em ambos os idiomas. A janela termina antes da amostra 288.000, no quadro 180. Os testes compararam o PCM de cada tomada padrão do 006 com o stem correspondente byte a byte. As tomadas preservam velocidade, pausas e silêncio de entrada. A primeira abertura detectada por RMS ocorre depois do início da janela. Essas poses são aproximações de abertura, sem alinhamento fonético.

| Mix | Tomada e frase | Fim exclusivo da tomada | Quadros com primeira/última abertura RMS | LUFS-I | dBTP |
| --- | --- | ---: | --- | ---: | ---: |
| pt-BR | Faber · Pronto? Vamos descobrir! | 287.770 | 113 / 169 | −22,03 | −1,92 |
| en-US | John · Ready? Let's find out! | 263.249 | 107 / 159 | −22,46 | −1,79 |

A música cai até 72% em amplitude na janela da tomada, com rampas de três quadros. A diferença de loudness integrado entre voz e música com ducking foi de 8,54 LU em pt-BR e 6,89 LU em en-US. A checagem técnica exige pelo menos 6 LU e pico verdadeiro de no máximo −1 dBTP em cada WAV. A escuta independente permanece pendente.

O SHA-256 do manifesto é `407b9e941c6d61814581f2464f3faf93b97688b06851fbd06938b0fdb4c0be17`. O verificador recalcula os hashes e as métricas, compara as amostras dos stems e mixes com as fontes e a timeline calculada, e valida os JSONs. A referência oficial em `D:/Video Craft/Production/characters/references/narrator-v1.png` conferiu com o hash `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`.

## Comandos e evidências

Execute da raiz do worktree de áudio. O comando `build` cria o pacote em um destino novo e recusa sobrescrever uma entrega. `verify` lê a entrega existente.

```powershell
$bin = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin'
$env:Path = "$bin;$env:Path"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $bin 'ffmpeg.exe'
node Production/localization/audio-batch-007.mjs build $env:VIDEO_CRAFT_AUDIO_FFMPEG
node Production/localization/audio-batch-007.mjs verify $env:VIDEO_CRAFT_AUDIO_FFMPEG
$files = @(rg --files Production Dashboard | Where-Object { $_ -match '(\.test\.(mjs|cjs)|test-pilot-004\.mjs)$' })
node --test @files
```

O build e a verificação separada passaram. A primeira rodada Node teve 22 testes aprovados, incluindo os três do 007, e duas falhas ao executar FFmpeg. A repetição com o FFmpeg instalado no PATH teve 27 aprovados e uma falha legada. O renderizador Rubber Hose 005 procura o executável por caminho absoluto em `tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe` dentro do worktree de áudio, onde ele está ausente (`ENOENT`). As duas tentativas de `python -m unittest discover -s <Production|Dashboard>/tests -v` via `D:/Video Craft/tools/piper-venv/Scripts/python.exe` retornaram 103 antes da descoberta. A venv aponta para um Python 3.12 ausente. Evidências em `Production/logs/tests/audio-batch-007-{node,node-path,python-Production,python-Dashboard}.log`.

## Handoff para o mux

A inspeção separada com FFprobe confirmou `pcm_s16le,48000,2,576000` nos nove WAVs. Evidência em `Production/logs/tests/audio-batch-007-ffprobe.log`.

O pacote visual renderizado 007 ainda não estava disponível para validação. Para retomar, confira o hash do vídeo contra seu manifesto e confronte os marcadores de gesto, passos, surpresa e retorno com `timeline.json`. Se o manifesto visual não trouxer os marcadores, confira os quadros correspondentes no vídeo antes de seguir. Confirme por FFprobe 1080 × 1920, 30/1 fps, início em zero e 360 quadros decodificados. Verifique também que os timestamps de apresentação avançam em intervalos de 1/30 s.

Com o vídeo conferido em `$picture` e um destino novo neste worktree, o mux pode preservar o vídeo e o PCM em MOV. Execute uma vez por idioma.

```powershell
$probe = Join-Path $bin 'ffprobe.exe'
& $probe -v error -count_frames -select_streams v:0 -show_entries stream=width,height,r_frame_rate,avg_frame_rate,start_time,duration,nb_read_frames -of json $picture
& $probe -v error -select_streams v:0 -show_entries frame=best_effort_timestamp_time -of csv=p=0 $picture
$locale = 'pt-BR'  # ou en-US
$mix = "tools/audio-batch-007/microtest/mix-$locale.wav"
$review = "tools/audio-batch-007/review-$locale.mov"
& $env:VIDEO_CRAFT_AUDIO_FFMPEG -v error -xerror -n -i $picture -i $mix -map 0:v:0 -map 1:a:0 -c:v copy -c:a pcm_s16le $review
if ($LASTEXITCODE -ne 0) { throw 'Falha no mux' }
& $probe -v error -count_frames -show_entries stream=codec_type,width,height,r_frame_rate,sample_rate,time_base,start_time,duration,duration_ts,nb_read_frames -of json $review
& $env:VIDEO_CRAFT_AUDIO_FFMPEG -v error -xerror -i $review -map 0:v:0 -map 0:a:0 -f null -
```

No MOV, confira vídeo com os mesmos 360 quadros e áudio de 48 kHz com início em zero e duração de 12 s (576.000 amostras). A revisão independente deve conferir imagem e som em reprodução e os encaixes do rig a 100% sobre fundos claro e escuro. Sincronia audiovisual e aprovação artística seguem pendentes.
