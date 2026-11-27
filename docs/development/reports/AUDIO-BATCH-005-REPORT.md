# AUDIO-BATCH-005 — música e Foley retro

27 de novembro de 2026 · `feature/retro-audio-engine`

O pacote local está em `tools/audio-batch-005/demo/`. O manifesto identifica os mixes como demonstrações de áudio e mantém a sincronização com imagem e o QA independente pendentes. As amostras usam PCM estéreo de 16 bits a 48 kHz.

| Arquivo no diretório da demo | Finalidade | Duração |
| --- | --- | ---: |
| `ragtime.wav` | Piano em baixo e contratempos, com melodia de xilofone | 10 s |
| `swing.wav` | Swing com clarinete, piano e respostas de trompete. Base dos mixes | 10 s |
| `narrator.wav` | Tema curto de abertura ou identificação do narrador | 2 s |
| `foley-spring.wav` | Boing de salto | 23 quadros |
| `foley-slide.wav` | Glissando de escorregão | 26 quadros |
| `foley-foot-left.wav`, `foley-foot-right.wav` | Passos isolados | 9 quadros cada |
| `foley-take.wav` | Acento de surpresa | 16 quadros |
| `foley-lightbulb.wav` | Stinger de ideia | 28 quadros |
| `foley-emu.wav` | Grunhido sintético do piloto 004, conferido contra SHA-256 e reempacotado em estéreo | 18 quadros |
| `voice-pt-BR-archive.wav`, `voice-en-US-archive.wav` | Aberturas Faber e Norman do piloto 004, com 6 s da fonte e preenchimento até o fim da demo | 10 s cada |
| `music-pt-BR-ducked.wav`, `music-en-US-ducked.wav` | Swing com redução de ganho comandada pela voz de cada idioma | 10 s cada |
| `sfx.wav`, `ambience.wav` | Foley posicionado na timeline e stem de ambiente sintetizado | 10 s cada |
| `demo-mix-pt-BR.wav`, `demo-mix-en-US.wav` | Voz, música com ducking, efeitos e ambiente para revisão de áudio | 10 s cada |
| `cues.json`, `manifest.json` | Grade de cues, atribuição, métricas e SHA-256 por arquivo | — |

Composição original em notas MIDI renderizadas por síntese aditiva local. Piano, clarinete, trompete e xilofone são timbres sintetizados. Música, ambiente e Foley originais são atribuídos ao projeto Video Craft, com direitos reservados e sem bancos de áudio ou gravações de terceiros. O grunhido tem proveniência no Foley sintético do lote 004. O manifesto contém os hashes das vozes arquivadas, dos pesos e das configurações, além da atribuição dos modelos. [Piloto 004 integrado](PILOT-BATCH-004-INTEGRATION.md)

A grade usa 1.600 amostras por quadro a 30 fps. Cada cue registra ID, ação, onset, pico planejado e duração em quadros, com fim exclusivo em onset + duração. O verificador mede o pico como centro do bloco RMS de 10 ms de maior energia, aceita até um quadro de diferença e reconstrói o stem SFX a partir dos trechos isolados. A maior diferença medida foi 1.520 amostras, cerca de 31,7 ms. Os passos de 300 ms têm pico verdadeiro registrado e LUFS integrado indisponível na janela do medidor.

| Artefato | LUFS-I | dBTP |
| --- | ---: | ---: |
| `ragtime.wav` | −19,77 | −9,31 |
| `swing.wav` | −17,96 | −9,34 |
| `narrator.wav` | −16,59 | −10,34 |
| `demo-mix-pt-BR.wav` | −16,00 | −2,39 |
| `demo-mix-en-US.wav` | −16,01 | −1,41 |

O mix usa sidechain somente na música, com ataque de 12 ms e release de 220 ms. A verificação usa −16 ± 1 LUFS-I e teto de −1 dBTP. O teste mediu redução de energia da música durante a fala e retorno próximo ao nível original após a fala. A aparência da grade, os níveis e os hashes são evidência técnica. A naturalidade, a inteligibilidade, o equilíbrio percebido, a adequação do grunhido e a coincidência com um rig aguardam reprodução humana. O SHA-256 do manifesto entregue é `410be8036ea151ec2af0556e05ecf92aec63ceae6634865ec973bfd1b01f4d41`.

## Voz e idiomas

O contrato local `synthesize({ text, locale, output })` permite trocar o provedor. Piper é o adaptador de produção disponível no código. O contrato foi exercitado com um provedor de teste e WAV real do arquivo do piloto. O código confere a atribuição registrada, a revisão, os dois hashes, a configuração adjacente e o idioma. Norman usa gravações LibriVox em domínio público, conforme o `MODEL_CARD` local. Faber usa gravações CC0 e ajuste da OHF Voice sobre Hi-Fi TTS, leitora 92 Cori Samuel, CC BY 4.0, conforme a auditoria 004. [Auditoria e atribuição Faber](AUDIO-BATCH-004-REPORT.md)

Foram feitas duas tentativas reais de síntese, uma por idioma, após a verificação dos modelos locais. O executável do Piper retornou 103 em ambas porque a venv referencia um Python 3.12 indisponível. Os parâmetros de pausa, ruído e velocidade estão definidos para a próxima execução. Novas amostras e comparação perceptual de prosódia continuam pendentes. A demo usa as vozes existentes do piloto 004.

Novos pacotes de localização geram apenas idiomas ativos presentes no projeto e exigem primário ativo. Os parsers e verificadores v1 ainda aceitam espanhol histórico. O verificador do handoff Python aceita o marcador histórico pendente e o verificador JavaScript foi testado sobre o pacote 004 existente.

## Reprodução e evidências

Execute a partir da raiz. Use um nome livre para cada build ou tentativa de voz.

```powershell
$ff = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$piper = 'D:/Video Craft/tools/piper-venv/Scripts/piper.exe'
$python = 'D:/Video Craft/tools/b6-venv/Scripts/python.exe'
$cli = 'Production/localization/retro-audio.mjs'
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $ff
node $cli build demo-repeat $ff
node $cli verify demo $ff
node Production/localization/pilot-004.mjs verify tools/audio-batch-004/pilot $ff
node --test Production/tests/*.test.mjs Production/engines/huashu/test-pilot-004.mjs
node $cli voice voice-pt-br $ff $piper pt-BR
node $cli voice voice-en-us $ff $piper en-US
Push-Location Production
try { & $python -m unittest discover -s tests -v } finally { Pop-Location }
& $python -m unittest discover -s Dashboard/tests -v
```

- Node 24.22.3 e FFmpeg 9.1 essentials. A suíte JavaScript completa passou com 6 testes, 0 falhas e 0 pulados. Build e verificação da demo concluídos. Logs em `Production/logs/tests/audio-batch-005-full-node.log`, `audio-batch-005-build.log` e `audio-batch-005-verify.log`.
- A primeira execução Node detectou uma expectativa antiga de espanhol pendente no teste do piloto 004. A asserção passou a verificar somente os idiomas ativos em builds novos. O pacote histórico passou no comando de verificação, com registro em `audio-batch-005-legacy.log`.
- As suítes Python de Production e Dashboard encerraram com código 103 antes da descoberta. Os registros estão em `audio-batch-005-python-production.log` e `audio-batch-005-python-dashboard.log`. As tentativas de Piper estão em `Production/logs/diagnostics/audio-batch-005-pt-BR.log` e `audio-batch-005-en-US.log`.
- Com um Python 3.12 local acessível às venvs, repetir as duas suítes e os comandos curtos de voz. Depois, comparar a prosódia por escuta e rever os cues com o corte visual aprovado.
