# PILOT-BATCH-008 — integração local de animação por poses

Data: 2026-11-27. Branch: `feature/limited-animation-controller`. Status dos previews: candidato, revisão pendente.

O controlador Node em `Production/engines/limited-animation/` usa PNGs RGBA de corpo inteiro e compõe apenas as regiões registradas de boca e olhos. As poses e as bocas são mantidas até o cue seguinte. Há cache limitado de PNGs decodificados, fundos com pose e estados compostos. Os previews usam fundo cinza claro e a escala original da arte. As inscrições de piscada são opcionais via `timeline.blinks`, com janelas `{frame, end_frame_exclusive}` e overlay já registrado na pose. O demo usa poses fixas, sem translação ou escala global.

A validação cobre SHA-256 da referência local e dos inputs consumidos, UTF-8, schemas, dimensões e decodificação de PNGs, âncoras, compatibilidade de vista, caixas, ordem dos cues, contenção de caminhos inclusive através de junções e contagem real das amostras do mix. O modo `verify` só lê os pacotes. O render cria os candidatos em diretório temporário adjacente e renomeia o diretório completo depois de validar os vídeos e gravar o manifesto. Execuções com o mesmo nome são recusadas. A codificação AAC usa `fast` após reprodução de um travamento do codificador padrão com o tom mono da fixture. A mesma entrada terminou com `fast`. Os subprocessos de mídia têm limite de 120 s por invocação.

## Integração real

Os dois manifestos inicialmente ausentes ficaram disponíveis durante o lote. `verify` e a renderização completa passaram com os dois pacotes nos caminhos contratados. O resultado com o ajuste AAC está em `outputs/pilot-batch-008/local-integration-002/`.

- `silent.mp4`, `preview-pt-BR.mp4` e `preview-en-US.mp4` foram decodificados pelo FFmpeg. O FFprobe contou 300 quadros H.264 de 1080 × 1920 a 30 fps em cada vídeo. Todos começam em 0,000000 s e duram 10,000000 s. As duas faixas AAC têm 48 kHz, início em 0,000000 s e duração de 10,000000 s.
- Os seis hashes de vídeo e prancha foram recalculados e conferem com o manifesto. SHA-256 do manifesto do render: `448021b9f49b4222fc156fa24097250b9c4c7b67d6e4406c8db5711d18623132`.
- A inspeção do manifesto registra 13 quadros da versão muda, 23 da pt-BR e 25 da en-US. No corte P02→P03 (119→120), pt-BR mantém `open` e en-US mantém `small-open`. No quadro 150 as duas bocas estão fechadas. A partir de 225, P06 conserva a expressão desenhada.
- A prancha muda foi inspecionada na primeira integração local, com a mesma imagem de vídeo. A escuta, a revisão editorial em playback e a confirmação dos detalhes dos punhos a 100% seguem pendentes. O pacote integrado contém P01, P02, P03 e P06. A pose específica de joinha P15 está fora desse manifesto e sua correção visual isolada não foi demonstrada pelo clipe. Nenhuma das quatro poses reais traz overlay de piscada. A piscada foi exercitada pela fixture técnica.
- A janela editorial tem 2,5 s. Os intervalos de tomadas declarados pelo produtor correspondem a cerca de 2,495 s em pt-BR e 1,984 s em en-US, aquém do mínimo textual de 2,5 s para a frase. O render consumiu os mixes recebidos, sem esticar ou substituir as tomadas. Sincronia labial por RMS permanece aproximada.

Evidências locais em `Production/logs/diagnostics/pilot-batch-008-verify.log`, `Production/logs/diagnostics/pilot-batch-008-real-media-final.log` e `Production/logs/development/backend/pilot-batch-008-render-final.log`.

## Reprodução

A partir de `D:/Video Craft`, com Node e FFmpeg local em `tools/ffmpeg-9.1-essentials_build/bin`:

```powershell
$a = 'D:/Video Craft Monitor/tools/rig-batch-008/narrator-limited-v1'
$b = 'D:/Video Craft Audio/tools/audio-batch-008/limited-demo'
node Production/engines/limited-animation/render.mjs verify $a $b
node Production/engines/limited-animation/render.mjs $a $b local-integration-003
```

Use um nome de execução novo caso o destino já exista. Cada prancha segue a ordem de `inspection_frames` do respectivo vídeo, da esquerda para a direita, de cima para baixo.

## Testes

```powershell
node --test Production/engines/limited-animation/render.test.mjs

$env:VIDEO_CRAFT_AUDIO_FFMPEG = (Resolve-Path 'tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe').Path
$env:Path = (Split-Path $env:VIDEO_CRAFT_AUDIO_FFMPEG) + ';' + $env:Path
$env:VC_ART_007_FFMPEG = $env:VIDEO_CRAFT_AUDIO_FFMPEG
$env:VC_ART_007_SOURCE = (Resolve-Path 'Production/characters/references/narrator-v1.png').Path
$env:VC_ART_007_CANDIDATE = 'D:/Video Craft Monitor/tools/rig-batch-007/narrator-candidate'
$tests = rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'
node --test --test-concurrency=2 @tests
```

- Fixture técnica: seis testes aprovados, com recortes de pixels dos vídeos decodificados nos cortes, nas trocas de boca e nas piscadas, e verificação dos timestamps de todos os quadros. Os retângulos e tons sintetizados para teste são removidos do diretório temporário ao fim. Logs `pilot-batch-008-node-targeted-final.log` e `pilot-batch-008-node-full-final.log` em `Production/logs/tests/`.
- O teste legado de arte 007 agora aceita `VC_ART_007_CANDIDATE` e mantém o caminho anterior por padrão. Com a configuração acima, os três testes 007 passaram lendo o candidato no Monitor. O caminho do Rubber Hose 005 já aponta para o FFmpeg compartilhado.
- Python: em cada diretório `Production` e `Dashboard`, `../tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v` retornou 103 antes da descoberta porque o executável-base Python 3.12 está indisponível nesta sessão. O executável do ambiente B6 também não localizou a base. Logs `pilot-batch-008-python-Production.log` e `pilot-batch-008-python-Dashboard.log` em `Production/logs/tests/`.

A suíte Node completa registrou **37 de 41**, sem testes pulados. As quatro falhas legadas retornaram `ENOENT` nos caminhos de insumos locais:

| Caminho dentro de `tools/` | Testes afetados |
| --- | --- |
| `audio-batch-004/male-voices` | Áudio 006 e Retro Audio |
| `audio-batch-006/demo-voice-review` | Verificação do pacote 007 |
| `audio-batch-007/microtest` | Teste de adulteração do pacote 007 |

O encode do Rubber Hose 005 passou com o FFmpeg compartilhado. Os consumidores legados de áudio continuam com seus caminhos históricos. Para repetir esses testes, será necessário disponibilizar os três insumos esperados no ambiente da suíte. Para concluir a revisão do 008, conferir os previews em playback, os punhos em tamanho integral e a duração das tomadas com os responsáveis de arte e áudio.
