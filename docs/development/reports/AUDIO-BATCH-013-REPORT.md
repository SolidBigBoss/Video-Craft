# AUDIO-BATCH-013 · Narração e desenho sonoro históricos

**01/12/2026 · `feature/historical-sound-013` · base `4e6d923`**
Handoff PT-BR validado na cena de três planos. Mix e stems decodificados integralmente. Planos A/B do lip-sync 012 conferidos com a mesma arte. Escuta, render A/B e revisão de direitos pendentes.

## Handoff para o backend

O descritor está em `Video Craft Audio/outputs/audio-batch-013/voice-pt-BR/manifest.json`, SHA-256 `2c61d4f37e6b842013dc75b1dfb68bdb2cf46ae9544ee6f51a82f5559b679e00`. Passe o caminho como terceiro argumento de `historical-scene-012.mjs`. O descritor referencia a cópia byte a byte do Faber aprovado provisoriamente em 01/12 e registra sua origem e licença. O pacote fica no worktree de áudio.

| Take 012 · PCM16 mono a 48 kHz | Amostras | Duração (s) | SHA-256 |
| --- | ---: | ---: | --- |
| PT-BR · Faber | 293.686 | 6,118458 | `4736035f3b2d7240cad1ed00f89d66bf07acb30ed639c63fe69f17cb7ca91dbf` |
| EN-US · John | 382.851 | 7,976063 | `c01dd8a0a7f295b795dfc7f621cd4b388f1e250783f6bb8b3328336b150298f1` |

Os dois WAVs conferem com o manifesto 012 fixado em `21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f`. FFprobe verificou formato, canais, taxa e duração. FFmpeg decodificou integralmente ambos. Faber registra gravações CC0 e base Hi-Fi TTS de Cori Samuel, CC BY 4.0, com ajuste pela OHF Voice. John registra gravações LibriVox em domínio público e ajuste a partir de Kristin por Bryce Beattie. Os dados de direitos são os do manifesto de origem. A revisão da cadeia de direitos permanece pendente.

| Legenda original | Intervalo em amostras, fim exclusivo |
| --- | ---: |
| Em mil novecentos e trinta e dois, | [13.617, 88.800) |
| agricultores do oeste da Austrália | [88.800, 170.400) |
| viram emus aparecer nas plantações de trigo. | [170.400, 281.347) |

As fronteiras internas de 1,850 s e 3,550 s são estimativas editoriais e servem também aos dois cortes de imagem. Os limites externos foram estimados com `silencedetect=n=-38dB:d=0.075`, que encontrou sinal abaixo do limiar até 0,283687 s e a partir de 5,861396 s. A pausa interna medida em 5,335354–5,423292 s também fica registrada como evidência acústica. A associação dessas fronteiras às palavras requer escuta. O SRT arredonda os limites a milissegundos e tem SHA-256 `caf2e5bcb1d83ed06b3e96be0abbf3291ccd2e28a5cba57270700118a510326d`.

## Mix PT-BR

`outputs/audio-batch-013/mix-pt-BR/manifest.json` registra os stems, seus hashes, os cues e a licença. A fala entra na primeira amostra do relógio, com ganho constante de −2 dB aplicado apenas no mix. O vento rural usa ruído filtrado e o Foley sintetiza dois contatos de solo nos quadros 62 e 69 a 30 fps. A trilha fica em silêncio intencional para deixar espaço à fala. Vento e Foley são originais para Video Craft, com direitos reservados ao projeto. O mix deriva também do take Piper/Faber e carrega sua atribuição. Os candidatos e mixes do lote 012 foram preservados.

| Arquivo | LUFS-I | dBTP | SHA-256 |
| --- | ---: | ---: | --- |
| `ambience.wav` | −54,18 | −42,81 | `b265eae32481bb48f835df1d483a3f4da7f6ab3cede8977aea4c94d19b8aa82e` |
| `foley.wav` | −46,99 | −34,15 | `d32d3847dd82d08fe074f4c5fd12a8e86394b2b17116ff83065c08880484657e` |
| `mix.wav` | −15,10 | −1,99 | `259903b79712442bf036890fd76c289fa6e332474c94c173ca02083f16f54e7a` |

Medição por FFmpeg `loudnorm=print_format=json`, campos `input_i` e `input_tp`. Os três WAVs são PCM16 estéreo com canais idênticos, 48 kHz e 293.686 amostras por canal. O encoder PCM rejeitou overflow. O pico verdadeiro do master tem 1,99 dB de margem. Revisar em escuta a fala, as fronteiras do SRT e a relação dos passos com os planos.

## Montagem A/B para o compositor

O A/B é o ensaio de sincronização do narrador 012 com os takes curtos da demo 008. A cena histórica de três planos tem seu próprio relógio de 184 quadros e usa o take histórico Faber.

1. Execute `node Production/localization/audio-batch-012.mjs verify` no worktree de áudio. Use os manifestos em `outputs/audio-batch-012/{rms,rhubarb}` e a arte `tools/rig-batch-008/narrator-limited-v1` do espelho `Video Craft Render/tools/render-batch-012/suite`. Use o `contract.mjs` do espelho, que tem a imagem de referência exigida por `loadArt`.
2. Carregue a arte com `loadArt` e a variante RMS com `loadAudio(rmsDir, art)`. Use os estados de `audio.tracks.get(locale).states` para A. Confira o hash de `locales[locale].mouth` no manifesto Rhubarb e use seus `cues` em `planFrames(art, audio.timeline, cues)` para B. O carregador `loadAudio` aceita o método RMS. O planejador suporta as cinco formas da arte.
3. Renderize ambos com os mesmos PNGs, poses, piscadas, SRT, WAV, encoder e enquadramento, a 30 fps com 300 quadros. Varie somente a sequência de overlays de boca. Decodifique áudio e vídeo por inteiro com `ffmpeg -v error -xerror -i ARQUIVO -map 0:v -map 0:a -f null -` e cheque a cadência e contagem com `ffprobe -count_frames`. Faça a escuta lado a lado.

Os planos efetivos estão em `outputs/audio-batch-013/ab-012-frame-plans.json`, SHA-256 `941f1b02d1b122e349340c5ff35735faf9ef4559a48375d2a92721156d8710a9`, com a arte `47d6a1ba09ae153522ac1f3f73d2fd474db5a224cff19ced9c833a3ebea1b339`. A comparação confirmou timeline, WAV e SRT idênticos e poses e piscadas iguais nos 300 quadros. A boca mudou em 32 quadros PT-BR e 19 EN-US. O render dos MP4 fica com a coordenação de render. A contagem dos planos mede diferenças entre métodos.

## Paleta para episódio de 35–55 s

| Beat | Paleta proposta |
| --- | --- |
| Abertura, 0–2 s | Fala próxima, vento filtrado baixo e um único roçar seco de trigo sintetizado. |
| Contexto, 2–12 s | Vento contínuo modulado. Um contato de bota ou rangido de cerca por ação visível, com pausas para a locução. |
| Escalada, 12–30 s | Alternar respiração do campo, passos secos e batidas abafadas de saco de grãos. Usar a repetição só quando a montagem mostrar a mudança de escala. |
| Virada e desfecho, 30 s até o fim | Retirar a cama no instante da revelação. Em abertura de espaço na fala, testar um motivo original breve de clarinete e piano sintetizados. Fechar com vento leve ou silêncio. |

Posicionar os eventos a partir do storyboard e das vozes medidas em cada locale. Manter stems separados e revisar o equilíbrio em alto-falante de celular.

## Comandos e evidências

```powershell
$bin = (Resolve-Path '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin').Path
node Production/localization/audio-batch-013.mjs handoff "$bin/ffmpeg.exe"
node Production/localization/audio-batch-013.mjs mix "$bin/ffmpeg.exe"
node Production/localization/audio-batch-012.mjs verify
$env:VC_SCENE_AJV_ROOT = (Resolve-Path '../Video Craft/Production/logs/tests/engine-010-deps/node_modules/ajv').Path
node Production/engines/historical-scene-012.mjs '../Video Craft Art/tools/art-batch-010/history-candidate' outputs/audio-batch-013/scene-validation outputs/audio-batch-013/voice-pt-BR/manifest.json
$case = 'outputs/audio-batch-013/scene-validation'
node Production/orchestrator/editorial-timeline.mjs validate "$case/timeline.json" $case
node Production/engines/adapters/hyperframes.mjs compile "$case/timeline.json" $case "$case/hyperframes"
$env:Path = "$bin;$env:Path"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = "$bin/ffmpeg.exe"
node --test --test-reporter=tap Production/tests/audio-batch-013.test.mjs Production/tests/audio-batch-012.test.mjs Production/tests/audio-batch-010.test.mjs Production/tests/portable-alignment.test.mjs Production/tests/audio-batch-008.test.mjs
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
$py = '../Video Craft/tools/piper-venv/Scripts/python.exe'
& $py -B -m unittest discover -s Production/tests -v
& $py -B -m unittest discover -s Dashboard/tests -v
```

- Os sete arquivos de handoff e mix reproduziram os mesmos hashes em um espelho de execução dentro de `outputs/audio-batch-013/replay`. As tentativas em destinos já existentes retornaram 1 e preservaram os hashes dos manifestos. A verificação do A/B 012 retornou 0.
- O preparador histórico aceitou o descritor real e retornou `draft` com 184 quadros. A validação e a compilação HyperFrames retornaram 0 e o áudio compilado manteve o hash do take. SHA-256 da timeline `1de877665726c722045a789cda38131a94310419329a36675007f130ec0e11d9`. SHA-256 do HTML `f0323002ac56a5556da174496e5102d39c1a700d87cd8d1c362f70344a8f1e1b`.
- A suíte focada passou **14/14**, sem pulos. A execução geral com Node 24.22.3 teve **50 aprovações, 23 falhas e 13 pulos em 86 testes**. Os dois testes 013 passaram. O TAP registra falhas por acesso a fixtures e logs, executáveis ou referências de arte ausentes e validações de assets, além dos pulos por configuração de candidatos locais. O log está em `outputs/audio-batch-013/audio-batch-013-node.tap` após recusa de escrita em `Production/logs/tests`.
- As duas descobertas Python retornaram **103** antes de rodar testes. A venv referencia um Python 3.12 indisponível no sandbox. Os testes 013 e a geração usam Node e FFmpeg locais.
- A revisão técnica foi feita sobre arquivos locais. Escuta humana, render A/B e QA independente seguem pendentes. Nenhum commit, push ou publicação foi realizado.
