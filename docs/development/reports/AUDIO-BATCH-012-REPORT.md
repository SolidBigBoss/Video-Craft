# AUDIO-BATCH-012 · Sincronização e edição sonora

30/11/2026 · branch feature/real-lipsync-012 · base 42b3634

## Entrega A/B

Os candidatos locais ficam em **outputs/audio-batch-012/rms/** e **outputs/audio-batch-012/rhubarb/**. Ambos têm manifesto v1 com revisão pendente, timeline 008 e dois mixes de 300 frames a 30 fps. Cada mix é idêntico ao arquivo 008 correspondente. Ambos usam as mesmas legendas SRT e JSON por frase, com hashes no manifesto e intervalos PCM exatos no JSON. A única diferença nos arquivos usados para o comparativo A/B é a faixa de boca.

Os WAVs dos takes, a timeline, os mixes e as bocas RMS foram conferidos contra o manifesto 008 fixado. Os dois arquivos Rhubarb raw do worktree de áudio foram conferidos contra os SHA-256 registrados no código. A partir do raw, do WAV e do RMS, a rotina recalculou e comparou os objetos de alinhamento e comparação do 010. O registro de legenda do 010 também foi reconstituído a partir do WAV. Os hashes dos quatro JSON de cada idioma estão nos manifestos 012.

| Idioma | Cobertura Rhubarb em amostras | Cauda em amostras | Mudanças mapeadas Rhubarb / RMS no intervalo comum | Mudanças Rhubarb após projeção |
|---|---:|---:|---:|---:|
| PT-BR · phonetic | 119.520 / 119.770 | 250 | 14 / 5 | 11 |
| EN-US · pocketSphinx | 95.040 / 95.249 | 209 | 9 / 6 | 8 |

O adaptador soma a sobreposição de cada forma dentro de cada frame. As amostras descobertas votam em repouso. Em empate, a forma mantida tem preferência. Uma transição precisa vencer dois frames consecutivos e começa no primeiro deles. A boca volta a repouso no fim da cobertura em frames ou no limite da janela editorial, o que vier primeiro. O RMS preserva integralmente os holds de origem. As contagens descrevem os métodos e o efeito da projeção. Precisão fonética e playback A/B com imagem seguem pendentes.

O formato de holds é o mesmo do 008, com entradas por frame e IDs da boca. O teste de integração carregou o candidato RMS pelo loadAudio existente e passou os cues Rhubarb ao planFrames do 008 com poses de fixture. O loadAudio atual exige o método RMS e três formas. Para o A/B, o consumidor pode usar o mix e a timeline do candidato e passar os cues Rhubarb do manifesto ao planFrames, com a arte compatível e os blinks resolvidos. Nenhuma mudança no compositor, na arte ou no QA faz parte desta entrega.

| Locale | Texto do take | Intervalo na timeline em amostras, fim exclusivo |
|---|---|---|
| PT-BR | Pronto? | [120.002, 165.137) |
| PT-BR | Vamos descobrir! | [172.340, 239.769) |
| EN-US | Ready? | [120.000, 149.542) |
| EN-US | Let's find out! | [156.723, 215.249) |

As frases foram editadas a partir do texto original e separadas nas pausas internas de PCM zero de 7.203 e 7.181 amostras. O SRT arredonda os limites ao milissegundo. A medição usa o envelope e a pausa em cada take. A revisão auditiva das fronteiras segue pendente.

| Arquivo | SHA-256 |
|---|---|
| rms/manifest.json | c9af81a152fde41c1fe924afb793943c71592cb17baa84bff0dc84e131dabcdd |
| rhubarb/manifest.json | 935d7d5de2d242f35b6b253533363563052a29637e5d732ad051d889467c3941 |
| mix-pt-BR.wav (ambos) | 4a33b0cc7dc587bc6ff11ef90c09a656741b2cf4f23a248b63e95b075f3ec7fc |
| mix-en-US.wav (ambos) | a992e674b7f26d49b14a34c6cc7f6fa3d96fb34e242879f5448a53fd1571aba2 |

## Narração histórica

As duas falas autorais derivam do relato de emus na região tritícola da Austrália Ocidental em 1932. A cena é uma reconstituição editorial. [Emu: National Symbols and Ecological Limits, p. 255, consultado em 30/11/2026](https://openresearch-repository.anu.edu.au/bitstreams/c76f8ca1-5e83-4be7-981a-c7e9e2689bd0/download)

- **PT-BR · Faber** — “Em mil novecentos e trinta e dois, agricultores do oeste da Austrália viram emus aparecer nas plantações de trigo.” O registro local da revisão identifica gravações Faber CC0 e base Hi-Fi TTS de Cori Samuel, CC BY 4.0, com ajuste pela OHF Voice. [Revisão Faber](https://huggingface.co/rhasspy/piper-voices/tree/2f358b6a560e3a913ebf509b2f3344f20b367f94/pt/pt_BR/faber/medium)
- **EN-US · John** — “In nineteen thirty-two, farmers in Western Australia faced an unusual problem in their wheat fields: emus had moved in.” O registro local da revisão identifica gravações LibriVox em domínio público e ajuste a partir de Kristin por Bryce Beattie. Esse registro descreve as fontes do modelo. A revisão completa da cadeia de direitos permanece pendente. [Revisão John](https://huggingface.co/rhasspy/piper-voices/tree/e70533d22ac02da609b7427dd1a8bd5349295e98/en/en_US/john/medium)

O modo check conferiu os hashes dos dois ONNX e dos dois arquivos de configuração locais. O build tentou iniciar o Piper instalado e recebeu status 103 porque o Python 3.12 referenciado pela venv está ausente. WAV, duração e intervalos medidos da narração inédita seguem pendentes. O comando de retomada passa o roteiro UTF-8 ao Piper com length-scale 1.0, converte para PCM16 mono a 48 kHz e aceita somente takes medidos entre 6 e 10 s. Um build bem-sucedido grava WAVs e manifesto com texto, proveniência, hashes, duração e intervalos em outputs/audio-batch-012-narration/.

    node Production/localization/audio-batch-012-narration.mjs check
    $piper = '../Video Craft/tools/piper-venv/Scripts/piper.exe'
    $ffmpeg = '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
    node Production/localization/audio-batch-012-narration.mjs build $piper $ffmpeg

O coordenador pode substituir o caminho de Piper por um executável local funcional e auditado. Se uma fala cair fora da janela medida, editar o texto e sintetizar novamente em ritmo natural. A duração-alvo ainda precisa ser confirmada com as vozes reais.

## Execução e evidências

    node Production/localization/audio-batch-012.mjs build
    node Production/localization/audio-batch-012.mjs verify
    $bin = (Resolve-Path '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin').Path
    $env:Path = "$bin;$env:Path"
    $env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $bin ffmpeg.exe
    $files = @(rg --files Production Dashboard | Where-Object { $_ -match '(\.test\.(mjs|cjs)|test-pilot-004\.mjs)$' })
    node --test --test-reporter=tap @files
    $py = '../Video Craft/tools/piper-venv/Scripts/python.exe'
    & $py -B -m unittest discover -s Production/tests -v
    & $py -B -m unittest discover -s Dashboard/tests -v

- Build e verificação do candidato passaram. A repetição do build retornou 1 e preservou o hash do manifesto RMS. A criação em tools recebeu EPERM. O candidato ficou no diretório ignorado outputs do próprio worktree.
- FFmpeg decodificou integralmente os quatro mixes com status 0. O FFprobe identificou em todos PCM16 estéreo, 48 kHz e 480.000 amostras.
- A execução focada após as últimas mudanças passou 12/12, sem skips, com `node --test --test-reporter=tap Production/tests/audio-batch-012.test.mjs Production/tests/audio-batch-010.test.mjs Production/tests/portable-alignment.test.mjs Production/tests/audio-batch-008.test.mjs` e `VIDEO_CRAFT_AUDIO_FFMPEG` conforme acima.
- A execução geral com Node v24.22.3 contou 71 testes, com 36 aprovados, 23 falhas e 12 skips. Os três testes 012 passaram. As falhas incluíram EPERM em diretórios de fixtures e logs, ENOENT em ferramentas e assets de rig e a dependência ausente ajv/dist/2020. Os skips dependeram de configurações e candidatos locais de arte. O TAP ficou em %TEMP%/video-craft-audio-012-node.tap porque o diretório Production/logs/tests recusou gravação.
- As descobertas Python de Production e Dashboard retornaram 103 antes da execução dos testes.

## Próxima revisão

Executar Piper em ambiente local funcional e medir ambos os takes históricos. Comparar os candidatos lado a lado em playback com a arte compatível do 008 e revisar o timing das legendas nos WAVs reais. O lote ficou disponível para revisão na branch de áudio, sem commit, push ou publicação.
