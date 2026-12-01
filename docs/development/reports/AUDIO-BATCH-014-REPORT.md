# AUDIO-BATCH-014 · Mix completo de Guerra dos Emus

**2026-12-01 · Candidato local · base `4062144` · branch `feature/episode-audio-014`**

PT-BR foi entregue primeiro em cada etapa. Os artefatos de ambos os idiomas estão em `outputs/episode-batch-014-audio/{pt-BR,en-US}/`. Cada pasta contém `manifest.json`, `narration.wav`, `mix.wav`, quatro stems (`dialogue.wav`, `music.wav`, `ambience.wav`, `foley.wav`) e `captions.srt` / `captions.json`. O handoff antecipado para o backend está em `outputs/episode-batch-014-audio-handoff/`, com os mesmos offsets, locução e legendas. A timeline do backend permanece sob responsabilidade do coordenador.

| Locale | Duração | Quadros | Amostras | LUFS-I | True peak | Legendas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PT-BR | 36,400 s | 1.092 | 1.747.200 | −15,50 | −6,47 dBTP | 17 |
| EN-US | 38,600 s | 1.158 | 1.852.800 | −15,51 | −5,32 dBTP | 18 |

## Handoff e edição

| Beat | PT-BR, quadros [início, fim) | EN-US, quadros [início, fim) |
| --- | --- | --- |
| Hook | 0–98 | 0–105 |
| Setup | 98–294 | 105–357 |
| Escalada | 294–467 | 357–523 |
| Virada | 467–694 | 523–737 |
| Revelação | 694–971 | 737–1020 |
| Button | 971–1092 | 1020–1158 |

A grade usa 48 kHz e 30 fps, com 1.600 amostras por quadro. Cada take entra, com as amostras preservadas, na primeira amostra do beat. A reserva é o teto da duração em quadros mais 12 quadros, ou mais 18 no button. O preenchimento da locução é zero digital. Os manifests registram os offsets em quadros e amostras, o fim exclusivo da voz e o SHA-256 de cada arquivo. O manifesto de origem foi fixado por SHA-256 (`7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e`). As doze gravações foram conferidas e os dois setups conferidos contra os arquivos e o manifesto 012. A escalada usa o texto congelado sem a repetição do ano.

Os intervalos externos das legendas usam janelas RMS de 10 ms a −40 dBFS e o JSON explicita os limites exclusivos em amostras. Nos takes, a pausa inicial medida foi de 240–280 ms em PT-BR e 40–60 ms em EN-US. A pausa final antes da reserva foi de aproximadamente 248–320 ms e 131–236 ms, respectivamente. Os cortes internos seguem grupos editoriais do texto falado, com tempos estimados proporcionalmente ao número de letras. O SRT arredonda para milissegundos. Conferir cada mudança de legenda em escuta com imagem antes de fechar.

## Trilha, Foley e créditos

Piano e clarinete aditivos originais do projeto com o sintetizador `retro-score`. A pulsação acelera na escalada e na virada e desacelera no retorno ao campo. Vento rural de ruído filtrado e texturas de trigo seco na cerca, na borda da lavoura, na dispersão e no retorno ao campo. A virada inclui um passo seco sintetizado. Os quatro cues ficam na reserva após a locução, sem depender de um frame de contato ou ação específica. A trilha e os ambientes acompanham fades de entrada e saída. Música e efeitos são síntese local do Video Craft, com direitos reservados ao projeto, sem amostras externas.

O stem de diálogo aplica compressão suave de pico. O envelope da voz controla ducking com ataque de 8 ms e release de 210 ms, com reduções máximas de 73% na música, 34% no vento e 50% no Foley em amplitude linear. O ganho global foi de −0,70 dB em PT-BR e +0,41 dB em EN-US. Cada stem inclui o ganho final. Os valores de loudness medidos são do WAV estéreo entregue.

Créditos e fontes de voz conforme o pacote local fixado, com hashes de modelo e configuração nos manifests. **PT-BR:** Piper Faber, ajuste pela OHF Voice, gravações Faber declaradas CC0. Base Hi-Fi Multi-Speaker English TTS, leitora 92 Cori Samuel, CC BY 4.0. **EN-US:** Piper John, treinado por Bryce Beattie a partir de gravações LibriVox declaradas de domínio público, com ajuste a partir de Kristin. A revisão comercial da cadeia de direitos permanece pendente.

## Evidências e limitações

- Node v24.22.3 e FFmpeg local 9.1. Rodados `node outputs/audio-batch-014.mjs handoff <ffmpeg>`, `node outputs/audio-batch-014.mjs mix <ffmpeg>` e `node outputs/verify-audio-batch-014.mjs <ffmpeg>`. Usado o binário em `D:/Video Craft Studio/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe`.
- O verificador decodificou integralmente os WAVs, comparou os 12 trechos PCM com as fontes, verificou padding zero, SHA-256, continuidade de quadros, texto e limites de captions, posição dos cues dentro da reserva e remedição do master. Os stems reconstroem cada master com erro máximo de uma unidade PCM16. A tentativa de repetir o handoff rejeitou a sobrescrita e preservou o hash do manifesto já entregue. Logs `outputs/audio-batch-014-verification.log` e `outputs/audio-batch-014-overwrite.log`.
- Suíte JavaScript, `node --test` com os caminhos `*.test.mjs` e `*.test.cjs` listados por `rg --files`. Resultado de 82 testes, com 36 aprovados, 25 falhas e 21 pulados. Entre as falhas registradas estão dependência ausente, caminhos locais de FFmpeg/fixtures indisponíveis e permissões de escrita. A execução focada em `retro-audio.test.mjs` e `audio-batch-013.test.mjs` teve 3 aprovados, 1 falha `EPERM` ao criar fixture em `tools/audio-batch-005` e 1 pulado. Logs `outputs/audio-batch-014-node.log` e `outputs/audio-batch-014-focused.log`. O diretório `Production/logs/tests/` recusou a escrita neste ambiente.
- A suíte Python ficou bloqueada. O interpretador do venv Piper retornou `No Python at` para a instalação base do Python 3.12 e `python` / `py` não estavam disponíveis no PATH. Scripts de geração e verificação ficam no `outputs/` ignorado, conforme o isolamento do lote.
- Revisão factual, direitos, pronúncia, naturalidade, sincronismo com imagem, inteligibilidade em celular e QA independente seguem pendentes. A prova A/B opcional do narrador visual 012 fica para a comparação sobre o corte de imagem, preservando a versão 012. Nenhuma mídia foi publicada ou transferida.

**Marco de 2026-12-01.** Handoff bilíngue disponibilizado e mixes completos verificados localmente. O próximo passo é integrar cada grade ao corte do mesmo idioma e revisar imagem, voz e legendas em reprodução.
