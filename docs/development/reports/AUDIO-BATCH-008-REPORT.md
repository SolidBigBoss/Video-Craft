# AUDIO-BATCH-008 · Áudio para poses inteiras

27/11/2026 · `feature/limited-animation-audio`

O candidato local está em `tools/audio-batch-008/limited-demo`. O manifesto v1 está com `status: candidate` e `review: pending`. SHA-256 do manifesto: `e2f040c125428f8de0a1b4c238f03fe67951149148f158a1dbd62dcdb0db7f45`.

## Entrega e medições

A demo contém dois mixes, voz e música com ducking por idioma, trilha swing original do projeto, Foley sintetizado e ambiência. Os nove WAVs têm 480.000 amostras por canal, PCM16 estéreo a 48 kHz, ou 10 s a 30 fps. O FFmpeg mediu um máximo de −2,84 dBTP entre todos os WAVs. O build inicial acusou separação insuficiente entre voz e música PT-BR. A trilha foi reduzida a 40% da amplitude do arranjo e recebe ducking adicional até 15% da amplitude do stem de música durante cada tomada, com rampas de três quadros. A margem mínima adotada foi 6 LU, medida nos stems completos.

| Idioma | Voz | Intervalo da tomada, fim exclusivo | Intervalo PCM não nulo, fim exclusivo | Mix LUFS-I | Mix dBTP | Voz − música com ducking |
| --- | --- | --- | --- | ---: | ---: | ---: |
| pt-BR | Faber · Pronto? Vamos descobrir! | [120.000, 239.770) | [120.002, 239.769) | −23,08 | −2,97 | 8,88 LU |
| en-US | John · Ready? Let's find out! | [120.000, 215.249) | [120.000, 215.249) | −23,52 | −2,85 | 7,21 LU |

As posições em amostras preservam inclusive o silêncio de entrada e as pausas das tomadas. Os limites PCM não nulo são indicadores do primeiro e do último valor diferente de zero. Os testes compararam byte a byte os trechos de voz com as tomadas padrão do 006, sem mudança de velocidade. A janela editorial vai de 2,5 s inclusive até 5 s exclusive, ou [120.000, 240.000) amostras.

| Quadro | Pose | Evento de áudio | Amostra do evento |
| ---: | --- | --- | ---: |
| 0 | P01 | — | — |
| 60 | P02 | Gesto | 96.000 |
| 120 | P03 | Explicação | 192.000 |
| 225 | P06 | Surpresa | 360.000 |

Os eventos de boca são holds com histerese e duração mínima de três quadros, nos estados `closed`, `small-open` e `open`. A saída fica fechada fora da fala e o quadro 120 mantém a forma em curso, `open` em PT-BR e `small-open` em EN-US. A amplitude serve como aproximação de abertura, sem informação fonética. No consumo da timeline, aplicar boca somente às poses com `mouth_set` compatível. P06 usa a expressão desenhada na pose. A referência oficial no worktree compartilhado conferiu com o SHA-256 previsto no escopo. Escuta independente e encaixe dos overlays com a arte seguem pendentes.

O build valida o inventário, PCM, JSON, níveis e hashes antes de escrever o manifesto. Um rename no mesmo diretório pai disponibiliza o candidato completo. O verificador reconstitui a timeline e os sinais, confere hashes e mede novamente o pacote com FFmpeg. Uma nova tentativa de build sobre o destino existente retornou 1 e preservou o manifesto byte a byte, conforme SHA-256.

## Comandos e evidências

Executados da raiz do worktree de áudio, usando Node v26.13.1 e FFmpeg/FFprobe compartilhados.

```powershell
$node = 'D:/Video Craft/tools/node-v26.13.1-win-x64/node.exe'
$bin = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin'
$env:Path = "$bin;$env:Path"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $bin 'ffmpeg.exe'
& $node Production/localization/audio-batch-008.mjs build $env:VIDEO_CRAFT_AUDIO_FFMPEG
& $node Production/localization/audio-batch-008.mjs verify $env:VIDEO_CRAFT_AUDIO_FFMPEG
$files = @(rg --files Production Dashboard | Where-Object { $_ -match '(\.test\.(mjs|cjs)|test-pilot-004\.mjs)$' })
& $node --test @files
$python = 'D:/Video Craft/tools/piper-venv/Scripts/python.exe'
& $python -m unittest discover -s Production/tests -v
& $python -m unittest discover -s Dashboard/tests -v
```

Os logs locais ficam em `Production/logs/tests/audio-batch-008-*.log`. Build, verificação separada e inspeção FFprobe passaram. A suíte Node teve 33 aprovações em 36 e zero skips, incluindo os três testes do 008. Eles cobrem janela, histerese e holds, tomadas originais, cues de pose, boca e Foley, PCM corrompido, cue adulterado e caminho com travessia no manifesto.

### Bloqueios legados

- `Production/characters/production_rig/candidate.test.mjs` exige o manifesto de arte 007 dentro do worktree de áudio e recebeu `ENOENT`.
- O teste de montagem estática do rig 007 procura `Production/characters/references/narrator-v1.png` dentro deste worktree e recebeu `ENOENT`. A referência verificada está no worktree compartilhado.
- O teste de encode do Rubber Hose 005 aponta para o FFmpeg dentro do worktree de áudio e falhou com `ENOENT`, mesmo com o executável compartilhado no PATH.
- As duas descobertas Python retornaram 103 antes de executar testes. A venv compartilhada aponta para um Python 3.12 ausente.

## Próxima etapa

Quando a arte 008 estiver disponível, verificar o manifesto e os hashes, compor a timeline quadro a quadro e assistir aos dois idiomas. Conferir o registro dos overlays na troca P02 → P03 e a expressão estática de P06. Registrar a revisão separadamente do candidato de áudio.

Para uma automação futura de roteiro, atribuir IDs a falas e beats editoriais, gerar a janela a partir da duração medida da tomada e permitir cues autorais de gesto e expressão na grade de frames. Validar comprimento, idioma, limites, IDs de pose e compatibilidade com os conjuntos de boca na exportação. Usar RMS para os três estados básicos; reservar `round-o` e `smile-open` para direção editorial explícita ou alinhamento verificado.
