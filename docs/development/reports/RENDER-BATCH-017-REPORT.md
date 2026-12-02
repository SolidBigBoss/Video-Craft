# RENDER-BATCH-017 · Render reutilizável e prova de poses

**02/12/2026 · `feature/reusable-motion-render-017` · base `112927e`**

O compositor e a auditoria do 016 agora são reutilizáveis em `Production/engines/adapters/motion-render.mjs`. A prova muda PT-BR usa os 19 PNGs históricos, seis planos e 240 quadros a 30 fps. O plano principal alterna alerta, abaixamento, bicada e retorno ao alerta, com câmera fixa, sombra de contato e a mesma âncora de apoio em (600, 1350).

## Handoff para backend

`renderTimeline` é a entrada do coordenador. `renderCapabilities` declara composição estática com camadas temporizadas, texto e legendas fixas, mix PCM WAV e movimento v1 com câmera e rotação de camada. O render auditado opera em 1080 × 1920 a 30 fps, até dez minutos, com AAC estéreo a 48 kHz quando há áudio. A composição estática de baixo nível ainda oferece as demais dimensões e taxas já atendidas pelo adaptador `static-ffmpeg.mjs`.

`root` e os campos opcionais `plan.root` e `reviewedAudio.root` definem as raízes de entrada autorizadas pelo chamador. Os caminhos de entrada são relativos, e `assets/` fica junto da timeline. A entrada de áudio revisado aceita um MP4 já vinculado à timeline pelo backend ou por um recibo anterior. O renderer confere o hash desse master, verifica duração e copia o stream. O coordenador deve fornecer o destino MP4 novo dentro da sua área de execução.

```js
import {renderTimeline} from './Production/engines/adapters/motion-render.mjs';

const receipt = renderTimeline({
  root: timelineRoot,
  timeline: 'timeline.json',
  timelineSha256: timelineHash,
  plan: {root: motionRoot, path: 'motion-plan.json', sha256: motionHash},
  reviewedAudio: {root: masterRoot, path: 'episode-pt-BR.mp4', sha256: masterHash},
  options: {ffmpeg, ffprobe, font},
  output: newOutputMp4,
});
```

Com `plan` omitido, o renderer usa a composição estática. Um plano fornecido exige SHA-256, UTF-8 JSON válido, versão 1, locale, hash da timeline, alvos válidos e keyframes dentro dos limites do perfil 016. Qualquer falha explícita interrompe o encode. Com `reviewedAudio` omitido, os cues da timeline determinam o mix PCM WAV. Uma timeline sem cues gera vídeo mudo.

O renderer valida caminhos, arquivos e hashes dos assets com o contrato de timeline existente. Ele reaplica as verificações de integridade antes de disponibilizar o MP4 e os sidecars. O recibo inclui hashes da mídia, plano e fontes aplicáveis, verificação de decodificação, grade de frames, intervalos de legendas e amostras de cobertura. Para AAC, a auditoria confere PTS contíguos, priming, padding final e hash do stream copiado. As legendas entram após a composição e ficam fixas em espaço de tela, com base a 80% da altura.

O contrato JSON do backend permanece na v1. A prova representa as trocas com intervalos de camadas do schema de timeline v1, sem novos campos de movimento. O escopo adjacente `ENGINE-BATCH-017` pode consumir a entrada acima. A integração no coordenador do backend segue pendente de revisão no checkout correspondente.

## Prova e comparação A/B

| Arquivo em `tools/render-batch-017/pose-study-final/` | Quadros | Tamanho | Render | Total auditado |
| --- | ---: | ---: | ---: | ---: |
| [sprite-proof.mp4](../../../tools/render-batch-017/pose-study-final/sprite-proof.mp4) | 240 | 316.130 bytes | 5,56 s | 8,67 s |
| [static-reference.mp4](../../../tools/render-batch-017/pose-study-final/static-reference.mp4) | 240 | 287.629 bytes | 5,47 s | 8,68 s |

- SHA-256 da prova `750028cc0f985c37e5b703c9d7491890f63978d2965f42b143d85d343e5ad06e`. SHA-256 da referência `62f0f384e5f69fb366f8047066981e15d4e703f7064265312d9d8914411564ae`. O [comparativo JSON](../../../tools/render-batch-017/pose-study-final/comparison.json) registra hashes dos 19 PNGs, pontos de contato, métricas e tempos. Os MP4 e sidecars são locais e ignorados pelo Git.
- Ambas as versões têm os mesmos cortes, legenda, cenário, sombra e câmera. A referência segura a pose alerta. Na prova, o emu abaixa o pescoço e bica, com trocas nos frames 56, 74 e 98, sem deslocar a âncora. O ponto opaco mais próximo da âncora fica a 1,4–11,7 px e o último pixel opaco das poses fica entre y=1357 e y=1360. Essas medidas descrevem o apoio geométrico com tolerância aos traços das patas.
- Na [prancha da prova](../../../tools/render-batch-017/pose-study-final/sprite-proof.mp4.sheet.png), a silhueta muda de postura e a legenda conserva a posição abaixo das patas. As quatro amostras decodificadas deram erro absoluto médio de 0,35 nível de cinza na região da legenda, arredondado, e 9,44/9,72 na região do emu nas duas poses alternativas. O `cropdetect` registrou quadro integral nas 18 amostras da prova e nas 12 da referência.
- O script completo levou 19,41 s, com 0,30 s de preparação. A prova ocupou 9,9% mais bytes e os tempos auditados ficaram praticamente iguais nessa única medição. São tempos locais com Node 24.22.3, Sharp 0.35.6 e FFmpeg/FFprobe 9.1. As poses permanecem estáticas entre trocas. A aparência das transições em playback, a legibilidade em celular e a avaliação independente continuam pendentes. A prova é muda. O mix revisado foi verificado nos replays 016.

## Compatibilidade e testes

- Os dois episódios refeitos com o CLI 016 em `tools/render-batch-017/compat-016-final/` são idênticos por SHA-256 aos originais. PT-BR tem 1.092 quadros e hash `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff`. EN-US tem 1.158 quadros e hash `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263`. A prova 016 de 360 quadros também deu o mesmo hash `40a8a7bc37f894347aa438f5d5fba8a61de28b35480afdccf0ae3330ed1d3f10`. O replay PT-BR via `renderTimeline`, com plano e master em raízes separadas, produziu o mesmo MP4 em `tools/render-batch-017/api-replay/`. Os logs `render-batch-017-compat-final.log`, `render-batch-017-compat-proof.log` e `render-batch-017-api-replay.log` estão em `Production/logs/diagnostics/`.
- A primeira execução de compatibilidade identificou que os últimos pacotes AAC dos masters têm duração integral no nível do codec. O FFprobe registra 768 e 640 amostras de padding final em PT-BR e EN-US, respectivamente. A versão final da auditoria valida o intervalo efetivo após o descarte sinalizado. Ambos os streams AAC copiados conferiram com os masters de origem.
- Testes focados Node **14/14**, sem pulos. Cobrem integridade de assets, travessia, SHA incorreto, UTF-8 inválido, versão não suportada, fallback estático com encode PCM/AAC real, retenção dos originais, artefatos e comparação A/B. Reteste dos módulos 016 e 017 apontando para os replays novos passou **8/8**. Logs `render-batch-017-focused-final.log` e `render-batch-017-replay-artifacts.log` em `Production/logs/tests/`.
- Suíte Node completa **139 testes, 95 passaram, 15 falharam, 29 foram pulados**. Os erros registrados envolvem insumos de rig, voz e referências legadas ausentes e falhas de execução de geração técnica de PNG (`ENOENT`). Os 017 passaram na suíte completa. O relatório 016 também registrou 15 falhas no reteste, com outra contagem total. Log `Production/logs/tests/render-batch-017-full-final.log`.
- A venv Piper local retornou **103** em Production e Dashboard ao rodar `-B -m unittest discover -s tests -v`. O Python 3.12 base referenciado estava indisponível e nenhum teste Python chegou à descoberta. Logs `render-batch-017-python-Production.log` e `render-batch-017-python-Dashboard.log` em `Production/logs/tests/`.
- O índice ficou vazio e os artefatos novos ficaram em área local ignorada. O rasterizador legado ficou fora da execução. Nenhum commit, push ou publicação foi feito.

## Reprodução local

Execute a partir do workspace de render e escolha um destino novo.

```powershell
$shared = (Resolve-Path '../Video Craft').Path
$bin = "$shared/tools/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
$media = @("$bin/ffmpeg.exe", "$bin/ffprobe.exe", 'C:/Windows/Fonts/arialbd.ttf')
$source = "$shared/tools/episode-batch-015"
$dest = 'tools/render-batch-017/recheck'
node Production/engines/adapters/render-batch-017.mjs @media "$source/pt-BR-mix015-review" "$dest/poses" "$shared/tools/hyperframes-runtime-013/node_modules/sharp"
node Production/engines/adapters/render-batch-016.mjs episode @media $source "$dest/compat" "$shared/tools/episode-batch-016" tools/render-batch-015/mix-015-review
node Production/engines/adapters/render-batch-016.mjs proof @media "$source/pt-BR-mix015-review/timeline.json" "$dest/compat/proof-caption-hold"
$env:VC_RENDER_016_ARTIFACTS = (Resolve-Path "$dest/compat").Path
$env:VC_RENDER_017_ARTIFACTS = (Resolve-Path "$dest/poses").Path
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $media[0]
$env:VC_STATIC_FONT = $media[2]
$env:Path = "$bin;$env:Path"
node --test --test-reporter=tap Production/tests/render-batch-017.test.mjs Production/tests/render-batch-016.test.mjs Production/tests/render-batch-015.test.mjs Production/tests/render-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
```

## Marco de desenvolvimento

- **02/12/2026** · Entrada reutilizável, replay do 016 e comparação A/B local de poses com os 19 assets históricos. Revisão humana, factual, de direitos e comercial pendentes.
