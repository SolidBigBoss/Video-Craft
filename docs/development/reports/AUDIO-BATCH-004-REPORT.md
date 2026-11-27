# AUDIO-BATCH-004 · Direção de voz e Foley do piloto

27 de novembro de 2026 · `feature/pilot-voice-refinement`

O pacote local está em `D:\Video Craft Audio\tools\audio-batch-004\pilot`. A entrega contém M&E de 42 s, abertura de 6 s, duas versões isoladas do Foley, cue e handoff verificável. A geração de voz ficou bloqueada nos três idiomas. O pacote está em rascunho e a revisão independente com imagem está pendente.

## Arquivos para revisão

Abra os WAV do diretório indicado em um player local. A abertura é um recorte PCM exato do M&E.

| Arquivo | Finalidade |
| --- | --- |
| `me-opening.wav` | Candidato para integrar à abertura. Conferir entrada da vocalização, trigo e passos com a imagem, a 1×. |
| `me.wav` | Stem M&E completo. Avaliar a continuidade do vento e o espaço que sobra para a voz. |
| `emu-call-01.wav` | Variante grave selecionada. Avaliar o ataque, a ressonância e o decaimento isolados. |
| `emu-call-01-grunt.wav` | Variante com mais textura. Comparar com a selecionada no mesmo volume de escuta. |
| `cue.json` | Conferir frames editoriais e medições das duas variantes. |
| `manifest.json` e `handoff.json` | Conferir status por idioma e SHA-256 dos arquivos antes da ingestão. |

Os efeitos são originais e sintetizados. A variante selecionada parte de 76 Hz, com segundo harmônico e ruído filtrado. A alternativa parte de 93 Hz, com mais textura. O critério de seleção foi a frequência inicial mais grave e o pico dentro da tolerância. A receita posiciona o clip a 0,500 s, acrescenta vento, trigo a 1,450 s e passos a 2,120 e 2,540 s. As descrições zoológicas orientaram o timbre. [Australian Museum](https://australian.museum/learn/animals/birds/emu/) · [NSW Environment and Heritage](https://www.environment.nsw.gov.au/topics/animals-and-plants/native-animals/birds/native-animal-facts/emus)

| `emu-call-01` | Início | Pico | Fim exclusivo |
| --- | ---: | ---: | ---: |
| Grade a 30 fps, frames 15 / 23 / 33 | 0,500 s | 0,7667 s | 1,100 s |
| Variante selecionada | 0,5019 s | 0,7750 s | 1,0960 s |
| Variante alternativa | 0,5019 s | 0,7650 s | 1,0954 s |

Início e fim medem as primeiras e últimas amostras PCM diferentes de zero, com a fronteira final exclusiva. O pico usa o centro do bloco RMS de 10 ms de maior energia. Na variante selecionada, os desvios da grade são +1,9 ms, +8,3 ms e −4,0 ms. O verificador aceita até 15 ms nas bordas e 20 ms no pico. As bordas refletem quantização do envelope. A percepção do ataque depende do nível de reprodução e da sobreposição com os outros elementos. A verificação reconstrói o M&E PCM com o cue inserido e confirma os 2.016.000 frames estéreo a 48 kHz. O M&E mediu **−40,20 LUFS-I** e **−19,15 dBTP**.

| Artefato | SHA-256 |
| --- | --- |
| `manifest.json` | `3d1b7e061602379c32345e1c6547ae438597a86cc56483b83b01fb958b9c8245` |
| `handoff.json` | `72a93dfa1960dd8f9ee28dbcb9ef0d73b54f66315fe3c815f56de0d1df00bfef` |
| `me.wav` | `af6585d782068bae320e061a69e1db92e5be67a9714b49353046f92bbc1e1dfe` |
| `me-opening.wav` | `043cca906885adf8f3507d6662878a8a725acb2adc0d4ee168b552df9165b749` |

## Roteiro e síntese

O novo roteiro tem 97 palavras escritas por idioma e preserva as seis janelas em 0, 6, 12, 19, 27, 35 e 42 s. A primeira frase da terceira janela dá o ano e identifica o controle militar dos emus. O limite de 16 s é aplicado à frase quando existe síntese. O roteiro conserva o dano ao trigo, a dispersão, a retomada após pedidos de ajuda, a melhora da segunda tentativa, o abandono da operação e a origem do apelido. [Roteiro 004](../../../Production/localization/pilot-004.json) · [Roteiro 003](../../../Production/localization/pilot.json)

- **pt-BR.** O ONNX local confere com `75e913eb463db0b6ac7ddf68d3e4c9ac19ace36dc3b710a81039b448352b8ffc` e a configuração com `fa8a8fecb01ae198bc416381e368d3206f85bad1449a0f11e1f6a9edf85a32f1`. Crédito da versão exata: gravações Faber CC0, ajuste por OHF Voice a partir de Hi-Fi Multi-Speaker English TTS, leitora 92 Cori Samuel, CC BY 4.0. O Piper instalado encerrou com código 103 antes da síntese. [Revisão Faber](https://huggingface.co/rhasspy/piper-voices/tree/2f358b6a560e3a913ebf509b2f3344f20b367f94/pt/pt_BR/faber/medium) · [Hi-Fi TTS](https://www.openslr.org/109/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **en-US.** O card de Ryan High documenta treinamento do zero com RyanSpeech sob CC BY-NC-SA 4.0. LibriTTS-R Medium usa Lessac Medium como base. LibriTTS High é o candidato multilocutor a verificar: card indica treino do zero em LibriTTS train-clean-360, corpus CC BY 4.0 de Heiga Zen e colaboradores derivado de LibriVox e Project Gutenberg. A revisão `9f800697ad9dfc9533f9e6191d04da0ecdd204f5` inclui card e configuração; o ponteiro oficial declara SHA-256 ONNX `9127a559e11603f10b366d1a20ac7426826081dbc521de4c2420c57728d73f0f`. A tentativa de acesso à configuração falhou com curl 7. Permanecem pendentes conferência local de pesos/configuração, identificação e crédito do locutor americano no corpus e síntese das variantes. [Ryan High](https://huggingface.co/rhasspy/piper-voices/blob/2f8dbe0bb0dde986411632bf014a13cdbe6596e7/en/en_US/ryan/high/MODEL_CARD) · [LibriTTS-R Medium](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/libritts_r/medium/MODEL_CARD) · [OHF Voice](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) · [LibriTTS High](https://huggingface.co/rhasspy/piper-voices/tree/9f800697ad9dfc9533f9e6191d04da0ecdd204f5/en/en_US/libritts/high) · [OpenSLR 60](https://www.openslr.org/60/)
- **es-419.** Voz continua pendente conforme a auditoria do lote 003. [Relatório 003](AUDIO-BATCH-003-REPORT.md)

O lote 003 reportou soma bruta de clipes de **22,767 s pt-BR** e **22,652 s en-US**, incluindo as pausas internas. O FFmpeg recebeu acesso negado para o stem antigo pt-BR. A comparação de atividade antes/depois ficou indisponível, assim como as medições de fala, prosódia e inteligibilidade do lote 004.

O caminho opcional de Faber foi preparado para testar `length_scale` entre 1,03 e 0,81 e `noise_scale` entre 0,42 e 0,12, por frase contínua. A seleção por encaixe prefere a primeira configuração que cabe. A pontuação, a pausa entre frases e o corte das bordas são ajustáveis. O método conta blocos RMS de 10 ms acima de −42 dBFS no stem, divide os blocos ativos por 42 s e usa as bordas de atividade para as legendas por frase. Consoantes fracas podem ficar abaixo do limiar. A medição não distingue fala de outros sons no stem. O mix aplica EQ e ducking do M&E com a voz como chave, com validação de −16 ±1 LUFS-I e teto de −1 dBTP. Síntese, ajustes e validação do mix com voz continuam por executar.

## Reprodução e evidências

Execute da raiz `D:\Video Craft Audio`. Use um diretório novo para repetir o build. O empacotador usa o Node já instalado porque o Python da venv está inacessível na sessão.

```powershell
$bin = 'D:\Video Craft\tools\ffmpeg-9.1-essentials_build\bin'
$env:VIDEO_CRAFT_AUDIO_FFMPEG = "$bin\ffmpeg.exe"
$piper = 'D:\Video Craft\tools\piper-venv\Scripts\piper.exe'
$cli = 'Production/localization/pilot-004.mjs'
node --check $cli
node --test Production/tests/pilot-004.test.mjs
node $cli verify tools/audio-batch-004/pilot "$bin\ffmpeg.exe"
node $cli build tools/audio-batch-004/pilot-repeat "$bin\ffmpeg.exe"
node $cli baseline tools/audio-batch-004/pilot "$bin\ffmpeg.exe"
# Executar quando o Piper local estiver acessível
node $cli build tools/audio-batch-004/pilot-faber "$bin\ffmpeg.exe" $piper
```

- Node 24.22.3 e FFmpeg 9.1 essentials. O teste de integração passou, com 1 teste executado e 0 falhas. Validou dois builds com handoffs idênticos, detecção de cue adulterado, bloqueio de destino existente e bloqueio de caminho fora do cache. O pacote entregue passou em `verify`, incluindo decodificação com `-xerror`, reprodução da receita, hashes, duração e loudness. Logs em `Production/logs/tests/audio-batch-004-node.log` e `audio-batch-004-package.log`.
- `python.exe -m unittest discover -s tests -v` em `Production` e `python.exe -m unittest discover -s Dashboard/tests -v` na raiz, ambos pela venv compartilhada, retornaram 103 antes da descoberta. O build opcional retornou 1 após o Piper retornar 103 no preflight. O baseline retornou 1 por acesso negado. Logs em `Production/logs/tests/audio-batch-004-python.log` e `Production/logs/diagnostics/audio-batch-004.log`.
- Quando o interpretador estiver disponível dentro das permissões da sessão, medir o stem 003, gerar o Faber em novo diretório e rever `pt-BR/mix.wav`, `pt-BR/mix-opening.wav`, `pt-BR/voice.wav` e `pt-BR/captions.srt` ou `pt-BR/captions.vtt`. Conferir a última sílaba da frase de esclarecimento até 16 s, a cobertura efetiva e a junção de frases antes de privilegiar a meta de 90–95%. Para inglês, obter os arquivos oficiais em cache isolado, verificar modelo e configuração, documentar os locutores e selecionar entre 2–3 amostras curtas. Depois, integrar a abertura de 6 s à imagem e fazer revisão independente a 1×.
