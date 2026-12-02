# Movimento editorial 016

**Marco de 2026-12-01 · branch `feature/motion-editorial-016` · base `bcfa521`.** Dois arquivos candidatos para revisão interna, cada um com cinco planos selecionados e seis trilhas de transformação.

## Handoff local para Render

Na raiz `D:/Video Craft Studio`, cada locale usa estes três arquivos:

| Função | Caminho relativo ao Studio |
| --- | --- |
| Timeline e assets | `Video Craft/tools/episode-batch-015/<locale>-mix015-review/timeline.json` e `assets/` ao lado |
| Plano de movimento | `Video Craft/tools/episode-batch-016/<locale>/motion-plan.json` |
| Referência estática e fallback | `Video Craft Render/tools/render-batch-015/mix-015-review/episode-<locale>.mp4` |

| Locale | Duração | SHA-256 da timeline mix 015 | SHA-256 do plano 016 |
| --- | ---: | --- | --- |
| PT-BR | 1.092 quadros / 36,400 s | `9a9ae4912cfd3d2c81f60579f13f01ccc14d74d37be837ffbabe47df94820bf2` | `63ade94845baa19c4531ba25367fd0ae8e18a388fb4be43b11a1e11ce65ece50` |
| EN-US | 1.158 quadros / 38,600 s | `4859b04e6e85171c343e5aad451a430a1e258fa5a62f3516285b54ab68a24c36` | `44a36dddc188e3244d7a2caa9293a64dcf127f40f4d5e6b2d9cf09ff0b3a556e` |

O próximo passo em Render é validar o par timeline/plano e usar as transformações abaixo em um consumidor animado com composição por camada. Exportar para um destino novo, compor as legendas no mesmo espaço de tela do master e preservar o AAC do master mix 015 por cópia de stream. Conferir frames de corte e picos, contagem de frames, PTS, hash do áudio e reprodução integral em celular. O comando 016 integra a preparação e a validação ao pipeline como etapas explícitas. A execução animada depende de um consumidor no Render. O adaptador e o contrato estático v1 ficam fora desse handoff.

## Grade editorial

Cada janela usa início, pico e fim em quadros locais a 30 fps. O índice local zero coincide com `shot.interval.start`. As janelas valem nos dois idiomas e foram verificadas nos cortes de cada timeline.

| Plano | Janela de câmera | Janela de camada | Intenção |
| --- | --- | --- | --- |
| `wheat-gap` | 1 / 20 / 45, 1,04× em (600, 980) | 6 / 15 / 24, trigo +1,5° | Aproximar o emu, com o trigo em primeiro plano e a identificação da reconstituição legível. |
| `damaged-wheat` | 4 / 19 / 39, 1,03× em (465, 1200) | — | Dar atenção aos talos quebrados e aos grãos antes da chegada. |
| `field-edge` | 8 / 19 / 28, 1,025× em (660, 1050) | — | Guiar o olhar da cerca à chegada do destacamento. |
| `birds-scatter` | 4 / 27 / 55, 1,025× em (420, 1000) | — | Enfatizar a distância entre as aves com o reenquadramento da ave próxima. |
| `open-field` | — | 5 / 14 / 24, trigo +2° | Sustentar a pausa no campo vazio após uma oscilação leve. |

A edição aproveita as janelas de abertura, detalhe, chegada e encerramento da proposta 015. A chegada usa a câmera e a saída em `quiet-field` conserva o corte estático. As aves e as silhuetas mantêm as poses ancoradas. [Proposta de animação 015](ENGINE-BATCH-015-ANIMATION-PLAN.md)

## Convenção do plano JSON v1

- Raiz estrita com `version: 1`, `status: "candidate"`, `locale`, `timeline_sha256` calculado sobre os bytes da timeline e `shots`. Cada entrada tem `shot`, `purpose` e `tracks`. O validador fecha as chaves, identifica os cinco planos pelo ID original e exige os alvos previstos por plano.
- Cada trilha tem `target`, `easing: "cosine-in-out"` e três `keyframes` com `frame` e `value`. Interpolar cada componente com `(1 - cos(πt)) / 2` em cada segmento. Início, fim e qualquer quadro externo à janela usam identidade. Planos omitidos usam a composição estática.
- Para a camada, somar `degrees` à rotação original em torno da âncora local, com positivo no sentido horário em coordenadas de tela. Depois de posicionar as camadas, projetar as coordenadas do mundo com `screen = world * zoom + (x, y)`. `x` e `y` são deslocamentos em pixels de tela. Preservar ordem Z e opacidade. Compor as legendas por cima em coordenadas fixas de tela. Os cues de áudio e legendas vêm integralmente da timeline vinculada.
- A validação exige zoom de 1 a 1,05, translação de até 48 px horizontal e 80 px vertical e rotação de até 2°. A cobertura usa o PNG de céu inteiramente opaco atrás das camadas. A checagem por quadro usa o retângulo dos pixels com alfa positivo para as imagens focais e a caixa de layout para o aviso textual. A área focal é `x=32..1048, y=96..1430` e o trigo animado usa a faixa periférica `x=0..1080, y=96..1540`. São limites geométricos do lote. O espaço ocupado pelos glifos na reprodução e a interface de cada plataforma ainda exigem revisão.

## Reprodução

Na raiz de Video Craft, com Node, Ajv e Sharp já instalados localmente:

```powershell
$node = (Resolve-Path tools/node-v26.13.1-win-x64/node.exe).Path
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$env:VC_MOTION_SHARP_ROOT = (Resolve-Path tools/hyperframes-runtime-013/node_modules/sharp).Path
$env:VC_MOTION_STUDIO = (Resolve-Path ..).Path
$cli = 'Production/engines/episode-batch-016-motion.mjs'
foreach ($locale in 'pt-BR','en-US') {
    $timeline = "tools/episode-batch-015/$locale-mix015-review/timeline.json"
    $plan = "tools/episode-batch-016/$locale/motion-plan.json"
    & $node $cli validate $timeline $plan
}
& $node --test --test-reporter=tap Production/tests/episode-batch-016.test.mjs
```

Use `build TIMELINE PLANO` em diretório de destino existente com um nome de arquivo novo. O comando grava UTF-8 e recusa sobrescrita. `tools/` permanece como armazenamento local ignorado. O código e esta especificação permitem reproduzir os dois JSONs.

## Evidências

- Node v26.13.1. O CLI confirmou os hashes vinculados e verificou 367 quadros PT-BR e 380 quadros EN-US nos planos selecionados. O reteste de `build` sobre cada destino existente retornou `EEXIST` e preservou o hash do arquivo. Log `Production/logs/tests/engine-batch-016-validation.log`.
- A suíte focada passou 5/5. Cobriu os artefatos bilíngues reais, equivalência dos cortes e cues com a edição 015, SHA-256 de mix, timeline e master, além de casos negativos de hash, versão, campos desconhecidos, alvo, easing, ordem, limites, identidade, cobertura, área focal, arquivo alterado e travessia de caminho. Na comparação dos catálogos, o único asset alterado entre a edição 015 e a revisão mix 015 foi `mix`, em ambos os idiomas. Log `Production/logs/tests/engine-batch-016-focused.log`.
- A regressão Node usou a descoberta `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e `node --test --test-reporter=tap --test-concurrency=2 @tests` no espelho `Production/logs/tests/engine-batch-016-suite/`. A primeira rodada teve 90 aprovados, 14 falhas e 16 pulos por configuração de fixtures e ferramentas legadas no espelho. Com os caminhos corrigidos, a segunda rodada teve 120 aprovados, uma falha e um pulo. A falha restante procurava `ffmpeg` no PATH do teste de rig. O reteste desse arquivo com `RIG_FFMPEG` explícito passou 5/5. Logs `engine-batch-016-full.log`, `engine-batch-016-full-retry.log` e `engine-batch-016-rig-retry.log` em `Production/logs/tests/`.
- A execução final da suíte completa com `RIG_FFMPEG` explícito terminou com **125 aprovados, zero falhas e um pulo**, em 89,1 s. O pulo foi o encode do rasterizador Windows aposentado. Log `Production/logs/tests/engine-batch-016-full-final.log`.
- FFprobe confirmou masters H.264 1080 × 1920 a 30 fps, AAC estéreo a 48 kHz e contagens de 1.092 e 1.158 quadros. FFmpeg 9.1 decodificou integralmente vídeo e áudio com `-xerror`. O `streamhash` do vídeo H.264 coincidiu com o da prévia estática original de cada idioma. Log `Production/logs/tests/engine-batch-016-masters-verified.log`.
- `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` retornou 103 antes da descoberta em Production e Dashboard. O launcher informou que o Python 3.12 base estava indisponível. Logs `Production/logs/tests/engine-batch-016-python-{Production,Dashboard}.log`.

Playback independente dos planos, comparação em celular, fatos, direitos e aceite editorial/comercial seguem pendentes. A auditoria de mídia cobre os masters estáticos que servem de referência.
