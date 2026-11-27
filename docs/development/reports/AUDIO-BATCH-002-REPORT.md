# AUDIO-BATCH-002 · VC-006

26 de novembro de 2026 · `feature/multilingual-audio`

## Entrega

A CLI em [Production/localization](../../../Production/localization/README.md) gera um pacote independente do orquestrador 0.2. O exemplo tem duas cenas de 4 s em uma timeline comum. Inclui três mixes PCM16 estéreo a 48 kHz, M&E sintético separado, narração separada, clipes por cena, SRT/VTT, título e descrição por idioma e manifesto com duração, níveis e SHA-256. Os arquivos gerados ficam em `tools/audio-batch-002/example/`, ignorado pelo Git. O espanhol contém tons de referência. O master visual de teste usa duas cores e o mix inglês. O pacote registra QA pendente.

O contrato v1 valida IDs de fatos referenciados por todas as variantes, localidade da voz, ordem, limites e sobreposição de cues, duração PCM, encaixe do clipe e níveis. O M&E preserva a duração da timeline. A CLI verifica novamente os hashes, as métricas e a posição em amostras de cada clipe no stem. O pacote mantém campos separados para texto editorial e pronúncia usada na síntese. A verificação semântica de fatos e traduções, alinhamento palavra a palavra e escuta com imagem ficam com QA. O exemplo usa apenas um roteiro de teste.

## Proveniência e candidatos

| Opção | Cadeia verificada e resultado |
| --- | --- |
| Piper 1.8.0 | `METADATA` da instalação declara GPL-3.0-or-later para o motor. Rodou localmente sem API. O motor e os modelos têm cadeias de licenciamento distintas. [Licenciamento do Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md) |
| Faber `pt_BR-faber-medium` | ONNX instalado com SHA-256 `75e913eb463db0b6ac7ddf68d3e4c9ac19ace36dc3b710a81039b448352b8ffc`, igual à revisão `2f358b6a560e3a913ebf509b2f3344f20b367f94`. Usa gravações Faber CC0 e base Hi-Fi TTS da leitora 92, Cori Samuel, sob CC BY 4.0. A versão antiga `4ddc3e5` usa Lessac, com restrições a uso comercial, e tem SHA-256 `858555e3a064209c57088fe6bd70c4c3dc54d03eaa00c45d5ecaf43a33f95aa7`. Preserve o crédito e a indicação de adaptação junto a qualquer entrega autorizada. [Revisão retreinada](https://huggingface.co/rhasspy/piper-voices/tree/2f358b6a560e3a913ebf509b2f3344f20b367f94/pt/pt_BR/faber/medium), [revisão antiga](https://huggingface.co/rhasspy/piper-voices/tree/4ddc3e5fe132918785d98c0c8c7d6ca295c0034c/pt/pt_BR/faber/medium), [OpenSLR Hi-Fi TTS](https://www.openslr.org/109/), [guia de uso comercial do Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) |
| LJ Speech `en_US-ljspeech-medium` | Bryce Beattie treinou a voz do zero com as gravações de domínio público do LJ Speech. Baixados o ONNX e sua configuração da revisão fixada `bae641dcb5a608cff81ccaf7ff018baaca1a33e1`. SHA-256 do ONNX conferido com o ponteiro oficial. [Artefatos fixados](https://huggingface.co/rhasspy/piper-voices/tree/bae641dcb5a608cff81ccaf7ff018baaca1a33e1/en/en_US/ljspeech/medium), [LJ Speech Dataset](https://keithito.com/LJ-Speech-Dataset/) |
| Piper `es_MX-ald-medium` | Na revisão `4a409e3`, o card aponta para a base rdh CC0 e dados Ald rotulados Unlicense. O mantenedor documenta que a autorização do locutor das gravações permanece sem comprovação. Os candidatos `es_MX-claude-high` e `es_AR-daniela-high` têm base de treinamento sem documentação suficiente. Esses modelos ficaram fora do cache e do benchmark. [Card de Ald](https://huggingface.co/rhasspy/piper-voices/blob/4a409e3cbfd0a189930b38f127a38e107677e8ac/es/es_MX/ald/medium/MODEL_CARD), [guia de uso comercial do Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) |
| Kokoro-82M v1.0 | Pesos Apache-2.0, com créditos CC BY no card. O catálogo lista inglês americano, português brasileiro e espanhol com G2P `es`. A localidade latino-americana e a cadeia de direitos por voz continuaram sem confirmação suficiente para este lote. O runtime local exigiria dependências adicionais. Sem download ou benchmark. [Card oficial](https://huggingface.co/hexgrad/Kokoro-82M), [catálogo oficial](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) |
| YouTube Auto Dubbing | Opção posterior na plataforma para vídeos elegíveis. Disponibilidade varia por vídeo e idioma, e a plataforma documenta erros de fala, sotaque e nomes. O Studio permite prévia e revisão de publicação. O Piper local permite controlar o texto, os cortes, os stems e a mixagem antes do Studio. [Dublagem automática](https://support.google.com/youtube/answer/15569972), [áudio multilíngue manual](https://support.google.com/youtube/answer/13338784) |
| ElevenLabs | TTS remoto. O plano gratuito lista TTS e o Starter pago inclui a licença comercial. Sem chamada, cadastro ou envio de texto. [Planos oficiais](https://elevenlabs.io/pricing) |

O SHA-256 da configuração Faber instalada é `6b6801319e5a70aa4d75c63343515f55d1cd671ecd1ac511586bc16216812261`. Comparando o JSON local com o oficial, difere o campo `phoneme_counts`. A síntese deste lote usou o ONNX local e a configuração oficial adjacente, baixada da revisão fixa, com SHA-256 `fa8a8fecb01ae198bc416381e368d3206f85bad1449a0f11e1f6a9edf85a32f1`. [Registro de origens e hashes completos](../../../Production/localization/example-voices.json)

## Benchmark técnico

Uma execução em Python 3.12.10, Piper 1.8.0 e FFmpeg 9.1 essentials. Os tempos de geração incluem a inicialização do processo por cena. Cada clipe começa em 250 ms dentro da cena com uma janela de 3,5 s. Os valores abaixo são do manifesto da execução. A síntese pode variar entre execuções.

| Idioma | Fonte | Duração dos clipes (s) | Tempo de geração (s) | Mix (s) | LUFS-I | dBTP |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| en-US | Piper LJ Speech | 1,498 / 1,521 | 5,429 / 5,250 | 8,000 | −16,00 | −4,08 |
| pt-BR | Piper Faber | 1,823 / 1,718 | 4,108 / 3,705 | 8,000 | −15,99 | −1,84 |
| es-419 | Tons de teste | 2,625 / 2,625 | 0,113 / 0,104 | 8,000 | −16,01 | −14,16 |

As medidas verificam consistência do pacote. Naturalidade, inteligibilidade, energia, sotaque e percepção de sincronismo continuam sem parecer de escuta humana.

## Execução e verificação

Na raiz do worktree, o cache `tools/audio-batch-002/` contém os modelos, as configurações com os nomes do registro e uma cópia de `Production/localization/example-voices.json` com o nome `voices.json`. Use um novo destino para repetir o build.

```powershell
$py = 'C:\Users\gusta\AppData\Local\Programs\Python\Python312\python.exe'
$bin = 'D:\Video Craft\tools\ffmpeg-9.1-essentials_build\bin'
$piper = 'D:\Video Craft\tools\piper-venv\Scripts\piper.exe'
$cache = 'tools/audio-batch-002'
$env:PYTHONUTF8 = '1'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:VIDEO_CRAFT_AUDIO_FFMPEG = "$bin\ffmpeg.exe"
$env:TEMP = (Resolve-Path $cache).Path
$env:TMP = $env:TEMP

Push-Location Production
& $py -m unittest discover -s tests -v
Pop-Location

& $py -m Production.localization --ffmpeg "$bin\ffmpeg.exe" build Production/localization/example.json "$cache/example-repeat" --fixture --piper $piper --voices "$cache/voices.json"
& $py -m Production.localization --ffmpeg "$bin\ffmpeg.exe" verify "$cache/example"

# Master local de teste com áudio primário
& "$bin\ffmpeg.exe" -nostdin -loglevel error -n -f lavfi -i 'color=c=0x213447:s=1080x1920:r=30:d=4' -f lavfi -i 'color=c=0x454863:s=1080x1920:r=30:d=4' -i "$cache/example/en-US/mix.wav" -filter_complex '[0:v][1:v]concat=n=2:v=1:a=0[v]' -map '[v]' -map '2:a:0' -c:v libx264 -preset fast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$cache/example-master-en-US.mp4"
& "$bin\ffprobe.exe" -v error -show_entries 'stream=codec_type,codec_name,width,height,r_frame_rate,duration,nb_frames:format=duration' -of json "$cache/example-master-en-US.mp4"
& "$bin\ffmpeg.exe" -nostdin -loglevel error -i "$cache/example-master-en-US.mp4" -f null -

# Master local de teste com áudio primário
& "$bin\ffmpeg.exe" -nostdin -loglevel error -n -f lavfi -i 'color=c=0x213447:s=1080x1920:r=30:d=4' -f lavfi -i 'color=c=0x454863:s=1080x1920:r=30:d=4' -i "$cache/example/en-US/mix.wav" -filter_complex '[0:v][1:v]concat=n=2:v=1:a=0[v]' -map '[v]' -map '2:a:0' -c:v libx264 -preset fast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$cache/example-master-en-US.mp4"
& "$bin\ffprobe.exe" -v error -show_entries 'stream=codec_type,codec_name,width,height,r_frame_rate,duration,nb_frames:format=duration' -of json "$cache/example-master-en-US.mp4"
& "$bin\ffmpeg.exe" -nostdin -loglevel error -i "$cache/example-master-en-US.mp4" -f null -

# Escuta local dos três mixes e da voz isolada por cena
foreach ($lang in 'en-US','pt-BR','es-419') {
  & "$bin\ffplay.exe" -autoexit "$cache/example/$lang/mix.wav"
  & "$bin\ffplay.exe" -autoexit "$cache/example/$lang/scenes/first-card.wav"
}
& "$bin\ffplay.exe" -autoexit "$cache/example-master-en-US.mp4"
```

- Suíte final em `Production`: **22 coletados, 21 passaram, 1 ignorado em 27,547 s**. O smoke legado do Piper é opt-in e pressupõe a instalação no próprio worktree. A amostra nova exercitou o executável instalado e produziu quatro clipes falados reais usando o CLI deste lote. Os seis testes novos cobrem invariantes, UTF-8, limites e sobreposição de cues, localidade, hash e traversal dos modelos, três mixes FFmpeg, manifesto inválido, conteúdo alterado, duração incorreta, áudio fraco/silencioso, clipping e loudness fora da faixa.
- A descoberta inicial a partir da raiz falhou ao importar o orquestrador. O comando final seguiu o diretório previsto pelo projeto. A primeira síntese mostrou que o Piper 1.8.0 carrega automaticamente o JSON adjacente ao ONNX. A CLI passou a verificar o caminho que o executável realmente lê. `build` e `verify` concluíram com código 0 na execução híbrida.
- A rede do sandbox recusou a conexão inicial ao Hugging Face e o Python instalado precisou da autorização configurada por comando. O download público dos arquivos verificados e a execução local concluíram por esse mecanismo. Cache, saídas e temporários ficaram no worktree de áudio.
- O FFprobe confirmou no master H.264 de 1080 × 1920, 30 fps, 240 quadros, uma única faixa AAC e duração de 8,000 s nas duas trilhas. O FFmpeg decodificou o arquivo inteiro com código 0. SHA-256 do MP4 `a7b68ba22560a6824ebe3bf83e7fbb1dbbdf09a2983d59e0d1c4ab5618b05c98`. SHA-256 de `example/manifest.json` `ee5d75cf3e3fdf601f5e6793d23bd86c9c88b43eaab4e4eaba2f2f6a485510e6`.
- O FFprobe confirmou no master H.264 de 1080 × 1920, 30 fps, 240 quadros, uma única faixa AAC e duração de 8,000 s nas duas trilhas. O FFmpeg decodificou o arquivo inteiro com código 0. SHA-256 do MP4 `a7b68ba22560a6824ebe3bf83e7fbb1dbbdf09a2983d59e0d1c4ab5618b05c98`. SHA-256 de `example/manifest.json` `ee5d75cf3e3fdf601f5e6793d23bd86c9c88b43eaab4e4eaba2f2f6a485510e6`.

## Pendências de aceite

- Selecionar uma voz es-419 com cadeia completa ou gravar uma faixa autorizada. Repetir o benchmark e trocar o tom pelo stem falado.
- Fazer QA bilíngue/trilíngue com playback de cada mix, conferindo pronúncia, fatos, cue a cue, inteligibilidade e créditos. Manter a amostra de duas cores como fixture.
- Integrar o handoff opcional 0.2 em outro lote e registrar o hash do master visual final. Acesso à conta, elegibilidade do canal e teste não listado permanecem pendentes de autorização. O [guia local](../../../Production/localization/README.md) descreve o fluxo manual de MLA.
