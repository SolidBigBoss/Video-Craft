# AUDIO-BATCH-003 · Áudio do piloto

27 de novembro de 2026 · `feature/pilot-localization`

## Entrega

O pacote local `tools/audio-batch-003/pilot` contém narração Piper de todas as seis cenas em en-US e pt-BR, os 12 clipes, stems de voz, M&E original, mixes, SRT e WebVTT, título e descrição por idioma, `manifest.json` e `handoff.json`. Os mixes e stems montados são PCM16 estéreo a 48 kHz, com 2.016.000 frames de áudio cada. O roteiro localizado e a receita de M&E ficam versionáveis. Os arquivos gerados ficam no diretório ignorado `tools`. [Roteiro](../../../Production/localization/pilot.json) · [CLI e contrato](../../../Production/localization/pilot.py)

A adaptação partiu de `research.json` migrado e `script.json` do episódio `guerra-dos-emus` e de `Production/engines/huashu/emu-treatment.md`, lidos em `D:\Video Craft`. O handoff registra os SHA-256 exatos dessas três origens. O brief original usa pt-BR e o tratamento usa inglês como idioma primário da narração. O roteiro localizado mantém o dano às plantações, o controle militar em 1932, a dispersão, a retomada após pedidos de ajuda, o desempenho melhor na segunda tentativa e o abandono. Preserva a guerra como apelido. Os links no roteiro são a procedência registrada na pesquisa migrada.

| Cena | Intervalo | Clipe en-US | Clipe pt-BR |
| --- | --- | ---: | ---: |
| Gancho | 0–6 s | 3,483 s | 3,065 s |
| Trigo | 6–12 s | 3,646 s | 3,262 s |
| Controle militar | 12–19 s | 3,541 s | 3,878 s |
| Dispersão | 19–27 s | 3,866 s | 3,727 s |
| Retomada e abandono | 27–35 s | 5,155 s | 5,050 s |
| Apelido | 35–42 s | 2,961 s | 3,785 s |

A fala de esclarecimento termina até 15,878 s nos dois idiomas. A última fala termina até 38,885 s, com cauda para a imagem. As legendas usam uma janela por cena e aguardam ajuste fino com a imagem. O M&E usa música sintetizada, vento, farfalhar aos 1,450 s e uma pisada aos 2,120 s, criados para este piloto com fontes determinísticas do FFmpeg. O crédito é Video Craft, desenho sonoro *Wheatbelt*.

| Faixa (42,000 s) | LUFS-I | Pico real |
| --- | ---: | ---: |
| Mix en-US | −16,01 | −1,41 dBTP |
| Mix pt-BR | −16,00 | −3,80 dBTP |
| M&E isolado | −36,29 | −19,01 dBTP |

A primeira tentativa excedeu o teto de pico do mix. O ajuste preserva o ganho de loudness e aplica limitação sobremostrada quando a projeção excede −1 dBTP. A segunda tentativa revelou que a fala pt-BR de controle militar excedia a janela até 16 s. A frase foi condensada e o Piper usou escala de duração 0,87 e ruído de síntese zero na execução final. Naturalidade, pronúncia, inteligibilidade, balanço do M&E e sincronismo com imagem aguardam escuta humana.

## Proveniência e espanhol

Execução com Python 3.12.10, Piper 1.8.0 e FFmpeg 9.1 essentials. Os quatro arquivos ONNX e JSON foram conferidos com SHA-256 antes da síntese. LJ Speech usa gravações de domínio público e treinamento de Bryce Beattie. Faber usa gravações CC0 e a versão retreinada sobre Hi-Fi Multi-Speaker English TTS, leitora 92 Cori Samuel, CC BY 4.0. O handoff preserva o crédito, o ajuste por OHF Voice e a indicação de adaptação para narração sintética, edição e mix. [Revisões e hashes fixados](../../../Production/localization/example-voices.json) · [Licenciamento do Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) · [Hi-Fi TTS](https://www.openslr.org/109/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Candidato | Resultado |
| --- | --- |
| Piper `es_MX-ald-medium` | A revisão retreinada usa a base rdh CC0 e o conjunto Ald rotulado Unlicense. O mantenedor registra a falta de comprovação da autorização da pessoa gravada. [Card Ald](https://huggingface.co/rhasspy/piper-voices/blob/4a409e3cbfd0a189930b38f127a38e107677e8ac/es/es_MX/ald/medium/MODEL_CARD) · [OHF Voice](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) |
| Piper `es_MX-claude-high` | O card indica Apache 2.0 para os dados e aponta para um Space de demonstração. A documentação consultada deixa em aberto a origem das gravações, a autorização do locutor e a base de treinamento. [Card Claude](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/claude/high/MODEL_CARD) · [Space indicado](https://huggingface.co/spaces/HirCoir/Piper-TTS-Spanish) |
| Piper `es_AR-daniela-high` | A parte argentina usa OpenSLR 61, CC BY-SA 4.0. O card identifica Lessac de alta qualidade como base e a cadeia comercial segue sem comprovação. [Card Daniela](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_AR/daniela/high/MODEL_CARD) · [OpenSLR 61](https://www.openslr.org/61/) · [OHF Voice](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md) |
| Kokoro-82M | Os pesos têm licença Apache 2.0. O catálogo usa o código genérico `es` e a documentação consultada deixa em aberto a localidade latino-americana e a cadeia de direitos de cada voz. [Card](https://huggingface.co/hexgrad/Kokoro-82M) · [Catálogo](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) |
| LatinX-TTS | Os pesos estão sob CC BY-NC 4.0, para pesquisa e uso não comercial. [Card dos autores](https://huggingface.co/LuisChary/LatinX-TTS) |

O es-419 permanece `pending`, sem faixa de áudio. Para um fluxo futuro no YouTube, após autorização, conferir elegibilidade e disponibilidade de espanhol no vídeo, habilitar revisão manual e usar a prévia em **Conteúdo → Idiomas**. Revisar variante regional, tradução, fatos, nomes e sincronismo antes de qualquer aprovação. O YouTube lista espanhol para originais em inglês, com disponibilidade por vídeo e sem garantia da variante regional. [Ajuda do YouTube](https://support.google.com/youtube/answer/15569972?hl=pt-BR)

## Handoff e verificação

O backend pode chamar `Production.localization.pilot.handoff` ou consumir o JSON UTF-8 emitido por `verify`. Resolver caminhos dos assets a partir da raiz do pacote. Aceitar apenas a lista validada e conferir seus hashes na ingestão. O verificador confere a reprodução da receita do M&E, os mixes recompostos a partir dos stems, o alinhamento PCM dos clipes, metadados, legendas, níveis e proveniência. `verify` também compara o `handoff.json` persistido com o handoff recalculado. O contrato é um sidecar independente.

| Arquivo | SHA-256 |
| --- | --- |
| `manifest.json` | `226a43d75c718c31fe66cebcea2483483601a42142cf34d36a2c7a7c7b619489` |
| `handoff.json` | `52a4640ef3a302f5b02f7fc0ddf76de9ccd16ba930c50bd22b28977dc19cd438` |
| `me.wav` | `a9ad7ada87509ff0e7f028b9c42084245e0abac6449abe9cda2b98b1a7059053` |
| `en-US/mix.wav` | `169b1f899c3524c13ac07ed03055aabad4f2c42fb1c14ec5ab5be26d4fc1c6d3` |
| `pt-BR/mix.wav` | `9a830fff9adb9610000f39538c8c68b6dc5dab54366ce0bacba9fcc9f58adacb` |

O pacote fica `draft`, com escuta e QA pendentes. O master do episódio permanece `pending`. A prévia Huashu 04 tem 6,000 s. O backend pode fornecer o master editorial neutro para validar 42 s exatos, um único stream de vídeo, 1080×1920, 30 fps, 1.260 quadros com timestamps na grade e hash. `technical-match` descreve a compatibilidade técnica do arquivo fornecido. A correspondência dos cortes e da imagem com o tratamento exige revisão humana.

### Reprodução e testes

Na raiz do worktree, pelo PowerShell, com o Python e os binários já instalados:

```powershell
$py = 'C:\Users\gusta\AppData\Local\Programs\Python\Python312\python.exe'
$bin = 'D:\Video Craft\tools\ffmpeg-9.1-essentials_build\bin'
$piper = 'D:\Video Craft\tools\piper-venv\Scripts\piper.exe'
$root = 'tools/audio-batch-003/pilot'
$env:PYTHONUTF8 = '1'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:VIDEO_CRAFT_AUDIO_FFMPEG = "$bin\ffmpeg.exe"
$env:VIDEO_CRAFT_AUDIO_PILOT = (Resolve-Path $root).Path
$env:TEMP = (Resolve-Path 'tools/audio-batch-003').Path
$env:TMP = $env:TEMP

# Repetir em destino novo
& $py -m Production.localization.pilot --ffmpeg "$bin\ffmpeg.exe" build tools/audio-batch-003/pilot-repeat --piper $piper --voices tools/audio-batch-002/voices.json
& $py -m Production.localization.pilot --ffmpeg "$bin\ffmpeg.exe" verify $root

# Quando o master editorial estiver disponível, substituir o caminho abaixo
& $py -m Production.localization.pilot --ffmpeg "$bin\ffmpeg.exe" verify $root --master 'caminho/do/master.mp4' --ffprobe "$bin\ffprobe.exe"

foreach ($lang in 'en-US','pt-BR') {
  & "$bin\ffplay.exe" -autoexit "$root/$lang/mix.wav"
  & "$bin\ffplay.exe" -autoexit "$root/$lang/voice.wav"
}
& "$bin\ffplay.exe" -autoexit "$root/me.wav"

Push-Location Production
& $py -m unittest discover -s tests -v
Pop-Location
& $py -m unittest discover -s Dashboard/tests -v
```

- Production coletou **30 testes**, com **29 aprovados e 1 ignorado** em 35,704 s. O único skip foi o smoke nativo legado opt-in. O novo teste usou o pacote real, verificou os assets e rejeitou legenda alterada mesmo com atualização do hash no manifesto. A suíte também testou a receita determinística de M&E e rejeitou timestamps deslocados.
- Dashboard aprovou **12 de 12** em 2,939 s. A implementação preservou os módulos do Dashboard e do orquestrador.
- O FFmpeg decodificou os dois mixes até o fim com `-xerror`, ambos com código 0. O handoff aceitou uma fixture técnica de tela preta de 42 s, SHA-256 `9bb05e6c63c19be4e1c16957a334bd600090c2c5e843a9d85e97dc6fe4a8f6b9`, e rejeitou a prévia Huashu de 6 s com código 1. A fixture e o JSON do teste ficaram separados do pacote `pilot`. O master no handoff persistido continua pendente.
- A execução do Python instalado exigiu o mecanismo de aprovação já configurado no ambiente. A sessão autorizada gerou os arquivos e leu as métricas. A conta isolada usada nas chamadas padrão recebeu acesso negado ao tentar ler o pacote gerado. As ACLs foram preservadas.
