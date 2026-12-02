# AUDIO-BATCH-016 · Revisão de áudio, legendas e movimento

**Marco de 2026-12-01 · `feature/episode-audio-motion-review-016` · base `bcfa521`.** A auditoria técnica manteve o mix 015 para revisão interna nos dois idiomas. Os quatro cues Foley de cada idioma cabem integralmente nos planos previstos e começam após a última amostra do take do respectivo beat. Os planos 016 preservam essa grade e suas janelas de movimento ativo ficam fora dos cues. A relação perceptiva entre gesto e som, a inteligibilidade em celular, o alinhamento das palavras e os gates independente, factual e de direitos seguem pendentes. Nenhuma mixagem nova foi gerada.

## Masters e proveniência

Foram lidos os MP4 estáticos `../Video Craft Render/tools/render-batch-015/mix-015-review/episode-{pt-BR,en-US}.mp4`, o snapshot de render 015 e as timelines revisadas `../Video Craft/tools/episode-batch-015/{pt-BR,en-US}-mix015-review/timeline.json`. Os seis beats, 15 cortes e intervalos de legenda permanecem iguais entre o snapshot e as timelines revisadas. O pacote de áudio conserva narração, diálogo, ambiente e os dois sidecars 014 pelos mesmos bytes. Os hashes das timelines 014 usadas no vínculo original dos cues também conferem com `manifest.source_timeline_sha256` no mix 015.

| Idioma | Duração / quadros | LUFS-I / dBTP do WAV 015 | SNR AAC decodificado × WAV |
| --- | --- | --- | --- |
| PT-BR | 36,400 s / 1.092 | −15,52 / −6,47 | 40,50 dB |
| EN-US | 38,600 s / 1.158 | −15,51 / −5,15 | 41,11 dB |

O FFmpeg decodificou integralmente os dois streams dos masters com `-xerror`. `framehash` com stream copy deu igualdade de pacotes, extradata e timestamps de vídeo com o render 015 anterior. O FFprobe confirmou H.264 1080 × 1920 a 30 fps e AAC estéreo 48 kHz, ambos com início zero e a duração esperada. A comparação PCM estéreo após decodificar o AAC usa a grade do WAV sem compensação de offset. O limiar técnico escolhido de 20 dB serve para detectar divergências do mux, sem avaliar qualidade percebida. O JSON local registra SHA-256 dos MP4, WAVs, timelines e planos de movimento e os intervalos exatos.

## Marcadores Foley e movimento

Quadros absolutos a 30 fps e amostras a 48 kHz, com fim exclusivo. Os stems contêm sinal em todos os cues e zero fora deles.

| Cue e ação para conferir | PT-BR · plano / cue (quadros) / cue (s) | EN-US · plano / cue (quadros) / cue (s) |
| --- | --- | --- |
| `field-question` · textura do trigo junto à cerca | 49–98 / 87–95 / 2,900–3,167 | 48–105 / 94–102 / 3,133–3,400 |
| `field-edge` · ruído seco na chegada ao campo | 365–467 / 456–464 / 15,200–15,467 | 431–523 / 512–520 / 17,067–17,333 |
| `rural-response` · vegetação e passo seco | 589–694 / 683–692 / 22,767–23,067 | 648–737 / 726–735 / 24,200–24,500 |
| `open-field` · retorno ao campo e trigo | 1007–1092 / 1075–1083 / 35,833–36,100 | 1061–1158 / 1141–1149 / 38,033–38,300 |

O validador do motor conferiu cinco planos com movimento por idioma, em 367 quadros PT-BR e 380 EN-US. O hash de cada plano vincula a timeline revisada. Em `field-edge`, o reenquadramento ativo vai de [374, 393) PT e [440, 459) EN. O Foley começa 63 e 53 quadros após esses limites, respectivamente. Em `open-field`, a oscilação ativa vai de [1013, 1031) PT e [1067, 1085) EN. O Foley começa 44 e 56 quadros depois. Os outros dois cues ficam em planos sem trilhas de movimento no plano 016. O deslocamento é compatível com Foley ambiente ou de cauda. Se a escuta com o corte animado indicar que o ruído precisa pontuar o gesto, registrar a ação, o quadro pretendido e o desvio antes de propor uma versão de mix. A prova isolada de 12 s do Render 016 tem somente vídeo e a revisão audiovisual segue vinculada a um futuro master animado com áudio.

## Pausas e captions

O verificador mede a voz seca em janelas de 10 ms a −40 dBFS RMS, reiniciadas em cada beat. Os 10,36 s de pausa PT-BR e 10,05 s EN-US são iguais no 014 e no 015. A música durante essas janelas passou de −41,13 a −33,13 dBFS RMS em PT e de −41,91 a −33,91 em EN. O mix 015 traz 17 segmentos no sidecar PT e 18 no EN. A timeline usada pelo render estático tem 17 por idioma. Os limites externos do sidecar derivam da atividade RMS. Os cortes internos se baseiam na contagem de letras por frase. Os intervalos do render usam a grade de quadros.

| Beat | Maior pausa PT-BR (s) | Maior pausa EN-US (s) |
| --- | --- | --- |
| Hook | 2,570–3,267 | 2,920–3,500 |
| Setup | 9,137–9,800 | 11,240–11,900 |
| Escalada | 14,860–15,567 | 16,810–17,433 |
| Virada | 22,387–23,133 | 18,713–19,333 |
| Revelação | 31,663–32,367 | 27,047–27,617 |
| Button | 35,507–36,400 | 37,840–38,600 |

- **EN-US, virada.** Entre 18,713 e 19,333 s, a legenda do render exibe a frase inteira “When the birds scattered, the job got harder.” O sidecar troca de segmento em 19,294 s, dentro dessa pausa. Conferir antecipação da segunda oração e legibilidade a partir do quadro 524, inclusive a quebra produzida pelo render.
- **EN-US, revelação.** “Even so, the operation ended.” ocupa toda a pausa de 27,047 a 27,617 s nas duas versões. Conferir início e permanência entre os quadros 807 e 829.
- **Caudas.** A maior pausa de cada beat PT começa depois da atividade final. As legendas do render entram nessa cauda por até 13,3 ms em três beats PT e na abertura EN. A legenda já saiu durante os dois cues `open-field`. Conferir leitura e tempo de sustentação do payoff no intervalo final completo.

As inspeções locais cobriram FFmpeg/Node e os artefatos Rhubarb documentados no projeto. RMS localiza atividade e pausas. Rhubarb fornece visemas, sem fronteiras de palavras. A venv instalada do Piper é de síntese e sua inicialização Python retornou 103. O inventário inspecionado não revelou alinhador executável com modelos verificados para PT-BR e EN-US. O lote produziu marcadores de atividade e segmentação, deixando alinhamento lexical pendente e usando os WAVs congelados.

### Roteiro de revisão independente

1. Em celular, reproduzir os masters estáticos integralmente e depois repetir os oito marcadores com 1 s de contexto de cada lado. Fixar volume e saída de áudio. Comparar o 014 e o 015 pelo mesmo corte visual, usando os dois pares de MP4 na raiz de Render 015 e em `mix-015-review`. Registrar por idioma e marcador se voz, trilha e Foley são distinguíveis e se o som parece ligado à ação esperada.
2. Nos marcadores EN de legenda, repetir com fones e pausar quadro a quadro. Anotar o primeiro e o último quadro da frase falada em escuta, cue exibido, antecipação ou atraso em quadros, quebra visual e compreensão. Conferir também a cauda final nos dois idiomas.
3. Quando houver master animado vinculado às mesmas timelines, repetir `field-edge` e `open-field` com a variante 016. Registrar versão/hash, dispositivo, marcador, ação observada, desvio em quadros e decisão por item. Se houver incompatibilidade confirmada, definir o ajuste e registrar nova versão e comparação audível.

## Direitos e atribuições declaradas

| Elemento | Declaração dos manifestos locais |
| --- | --- |
| Faber medium PT-BR | Gravações Faber CC0. Base Hi-Fi Multi-Speaker English TTS Dataset, leitor 92 Cori Samuel, CC BY 4.0, com ajuste Faber por OHF Voice. Creditar o dataset/base e o ajuste na revisão de atribuição. Modelo SHA-256 `75e913eb463db0b6ac7ddf68d3e4c9ac19ace36dc3b710a81039b448352b8ffc`. [Revisão registrada](https://huggingface.co/rhasspy/piper-voices/tree/2f358b6a560e3a913ebf509b2f3344f20b367f94/pt/pt_BR/faber/medium) |
| John medium EN-US | Gravações LibriVox declaradas em domínio público, ajuste a partir de Kristin, treinamento por Bryce Beattie. Modelo SHA-256 `789c6c875726e627ddee93d51d8727859abe9c091c3d141591f4b83c2072e988`. [Revisão registrada](https://huggingface.co/rhasspy/piper-voices/tree/e70533d22ac02da609b7427dd1a8bd5349295e98/en/en_US/john/medium) |
| Trilha, ambiente e Foley | Video Craft, arranjo aditivo original de piano e clarinete, vento rural, trigo e passo seco sintetizados por `retro-score`. Direitos declarados como reservados ao projeto. O 015 reaproveita os stems 014. |

Versões de modelo, hashes de configuração e texto de crédito constam no JSON de evidência. A revisão comercial deve confirmar cadeia de treinamento e termos de distribuição das vozes, titularidade da trilha e dos efeitos e o inventário de arte, fonte, fatos e reconstituição. [Gate comercial v1](../../../Production/styles/commercial-quality-gate-v1.md)

## Reprodução

Da raiz da branch, com Node 24.22.3 e FFmpeg/FFprobe 9.1 locais. Os únicos destinos deste bloco são os logs e a evidência, dentro do worktree de áudio.

```powershell
$bin = (Resolve-Path '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin').Path
$edit = '../Video Craft/tools/episode-batch-015'
$motion = '../Video Craft/tools/episode-batch-016'
$render = '../Video Craft Render/tools/render-batch-015'
$cli = 'Production/localization/episode_audio_014'
$env:VC_SCENE_AJV_ROOT = (Resolve-Path '../Video Craft/Production/logs/tests/engine-010-deps/node_modules/ajv').Path
$env:VC_MOTION_SHARP_ROOT = (Resolve-Path '../Video Craft/tools/hyperframes-runtime-013/node_modules/sharp').Path
foreach ($locale in 'pt-BR','en-US') {
  node '../Video Craft/Production/engines/episode-batch-016-motion.mjs' validate "$edit/$locale-mix015-review/timeline.json" "$motion/$locale/motion-plan.json"
  if ($LASTEXITCODE -ne 0) { throw "Plano inválido: $locale" }
  Get-FileHash "../Video Craft/tools/episode-batch-014/$locale-mix/timeline.json"
}
node "$cli/review-audio-batch-016.mjs" "$bin/ffmpeg.exe" "$bin/ffprobe.exe" outputs $edit $render $motion |
  Set-Content -Encoding UTF8 outputs/audio-batch-016-evidence.json
if ($LASTEXITCODE -ne 0) { throw 'Falha na auditoria de mídia' }
node "$cli/verify-audio-batch-014.mjs" "$bin/ffmpeg.exe" episode-batch-015-audio
$env:VC_AUDIO_015_ARTIFACTS = (Resolve-Path outputs).Path
node --test Production/tests/audio-batch-015.test.mjs Production/tests/audio-batch-016.test.mjs
```

- **Mídia real.** Auditoria e verificação do mix concluídas nos dois idiomas, com 12 beats, 35 cues de sidecar e erro máximo de reconstrução de uma unidade PCM16. Evidências locais `outputs/audio-batch-016-evidence.json`, `outputs/audio-batch-016-motion.log` e `outputs/audio-batch-016-verify-mix.log`.
- **Regressão focada.** 5 aprovados, zero falhas e zero pulos. Cobertura de estéreo PCM, UTF-8, hashes, caminhos, Foley fora do plano, grade e narração preservadas, última janela RMS truncada e plano de movimento obsoleto ou fora do corte. Log `outputs/audio-batch-016-focused.log`.
- **Suíte Node completa.** Espelho novo em `outputs/audio-batch-016-suite-*` com `git archive HEAD` e os dois arquivos novos. Descoberta com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e execução com `node --test --test-reporter=tap --test-concurrency=2 @tests`. As primeiras rodadas registraram 71 aprovações, 14 falhas e 31 pulos, depois 92 aprovações, 8 falhas e 17 pulos. Os retestes incorporaram fixtures locais do espelho Engine 015, o PNG de referência, FFmpeg/FFprobe nos caminhos fixos e no PATH do processo, e apontaram para os pacotes históricos locais 012–015 com as variáveis de integração. Resultado final de **121 testes, 103 aprovados, 1 falha e 17 pulos**. A falha foi `ENOENT` em `Production/characters/production_rig/candidate.test.mjs`, que requer o manifesto legado `tools/rig-batch-007/narrator-candidate/manifest.json`, ausente nos pacotes locais inspecionados. Os testes 016 passaram. Logs `outputs/audio-batch-016-node-full{,-recheck,-final}.log`.
- **Python.** `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` retornou 103 em Production e Dashboard antes da descoberta. O launcher informou a indisponibilidade do Python 3.12 base. Logs `outputs/audio-batch-016-python-{Production,Dashboard}.log`.
- **Isolamento.** A gravação em `Production/logs/tests/` retornou `UnauthorizedAccessException`. Os logs foram gravados em `outputs/`, ignorado pelo Git. O rasterizador legado ficou desativado. Nenhum artefato de mídia foi alterado, transferido ou publicado.
