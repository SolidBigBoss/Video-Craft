# ART-BATCH-016 · Direção de arte para movimento limitado

**01/12/2026 · `feature/motion-ready-compositions-016` · base `bcfa521` · prova técnica local**

## Entrega

- [Prancha 9:16 a 360 px](../../../tools/outputs/art-batch-016/scene-concepts.png) — três composições neutras com guia de ação, legenda estática PT-BR e identificação ilustrada na abertura.
- [Separação em três planos](../../../tools/outputs/art-batch-016/layer-separation.png) — cada linha tem fundo, meio e frente. As nove placas RGBA originais de 1280 × 2240 acompanham o manifesto.
- [Extremos da câmera](../../../tools/outputs/art-batch-016/camera-extremes.png) — linhas na ordem da prancha de conceitos. Cada linha contém o neutro e os quatro cantos de pan a zoom 1,00×, 1,03× e 1,08×. TL/TR/BL/BR indicam o quadrante amostrado pela câmera. Cada caso tem PNG limpo de 1080 × 1920 e PNG de prova de 360 × 640.
- [Manifesto de camadas](../../../tools/outputs/art-batch-016/layer-manifest.json) — âncoras 014, coordenadas e escala por camada, hash por PNG, contatos das patas, recortes por plano, zonas seguras e cues de câmera. Os caminhos dos PNGs são relativos ao manifesto.

| Arquivo | SHA-256 final |
| --- | --- |
| `scene-concepts.png` | `dfe24d7a5b735961aeda438f633661362c25091f5540de0889063e26b4eddce4` |
| `layer-separation.png` | `1ccd5ed69ed756d10dd5f39b173a020ac34ba413451632a67a81994f2fe7663e` |
| `camera-extremes.png` | `ea75a48b8d67b499b0120a765372bc50eee6ae158e30e0f2540a424955e98c0c` |
| `layer-manifest.json` | `186d6847f22c67ae04546bb96fb50ef86d86b60da804643d5eeedf25bec7ee08` |

Conferi os 19 PNGs e 19 SVGs do manifesto 014 e comparei a prancha de conceitos 015 com seis quadros extraídos dos masters 015. Os dois MP4 conferem com os hashes do [relatório de render 015](RENDER-BATCH-015-REPORT.md). Os frames amostrados foram 24/329/497 em PT-BR e 24/394/557 em EN-US. Os PNGs de referência e o log de extração ficam em `Production/logs/diagnostics/`. Reutilizei os sprites 014 e ajustei enquadramento e sombras de contato na composição. O narrador 012 e os pacotes 014/015 foram lidos somente quando necessários. Os PNGs 016 ficam em área ignorada pelo Git.

## Handoff para backend e render

| Plano 015 | PT-BR / EN-US, quadros a 30 fps | Cue 016 em quadros locais | Direção |
| --- | --- | --- | --- |
| `wheat-gap` | [0,49) / [0,48) | 5–39, 1,00× a 1,05×, pan (0,0) a (+32,−32) | Abrir com o olho do emu acima da cerca e usar o trigo nas laterais. Manter a pose alerta e a identificação da reconstituição em espaço de tela. |
| `damaged-wheat` | [294,365) / [357,431) | 4–39, 1,00× a 1,03×, pan (0,0) a (0,+33) | Aproximar do trigo quebrado. Manter o feixe acima da legenda e usar trigo em pé nas laterais para separar a profundidade. |
| `birds-scatter` | [467,527) / [523,592) | 0–44, 1,08× a 1,00×, pan (−48,+30) a (0,0) | Abrir o quadro sobre três poses fixas. O contraste de escalas e direções das silhuetas comunica a dispersão. Usar o corte seguinte para mudar a ação. |

1. Use o canvas de saída de 1080 × 1920 px. O quadro neutro começa em (100,160) nas placas. A margem em cada lado é de 100 px e em cima e embaixo de 160 px. A câmera aceita pan de até ±86,4 px na horizontal e ±153,6 px na vertical, equivalentes a 8% do quadro em cada eixo.
2. Para cada placa, redimensione pelas dimensões arredondadas de `placa × zoom`. Em cada eixo, a origem do recorte é `round((dimensão redimensionada − dimensão do quadro)/2 + pan × fator)`. Use fatores 0,35/0,72/1,00 na ordem fundo/meio/frente e compose nessa ordem. Pan positivo amostra à direita e abaixo. Para reproduzir a prova use resize Sharp com o kernel padrão Lanczos3. Os recortes inteiros já estão no manifesto para os 39 casos.
3. Aplique smoothstep nos cues dentro da janela local e segure a pose de câmera dos extremos fora dela. Aves, sombra e solo próximo compartilham a transformação do plano médio. Cada contato no manifesto se projeta junto com o solo. Mantenha os sprites fixos entre cortes para preservar esse apoio.
4. Aplique as legendas e a identificação ilustrada em espaço de tela depois da câmera. Os retângulos internos em coordenadas esquerda/topo/direita/base são ação (88,120,928,1440), legenda (108,1460,896,1670) e identificação (108,180,650,275). O tracejado é um guia editorial. Nas provas de estresse, partes das silhuetas menores cruzam esse guia lateral sem sair do quadro. Use os cues e textos temporizados de cada idioma na montagem. No frame EN-US 557 do master 015, o cue ocupa três linhas e cobre parte das patas da ave dianteira. Conferir a quebra de linhas desse cue na caixa 016 durante a integração.

## Verificação e limites

- Node 24.22.3 e Sharp local geraram o pacote. Fontconfig relatou que o cache não tinha diretório gravável, com build retornando 0. Conferi a prancha neutra, a separação e os extremos, com amostras individuais a 360 px. A primeira composição dispersava as aves com sobreposição das patas da ave distante. Reposicionei as três silhuetas e fixei a sombra ao mesmo plano de apoio. As passagens intermediárias ficaram na área local ignorada.
- FFmpeg decodificou os 90 PNGs com `-nostdin -v error -xerror -i ARQUIVO -f null NUL`. Após ajustar os rótulos da prancha de extremos, seu PNG foi decodificado novamente e os 89 demais hashes permaneceram iguais. Log `art-batch-016-decode.log`.
- Testes focados **2/2**. Conferiram limites da câmera, travessia de diretórios, hash inválido, canais alfa das placas, reprodução integral dos 39 quadros limpos por hash, dimensões 360 × 640, céu preenchido, silhuetas dentro do quadro e acima da legenda, pontos de contato sobre solo opaco e ausência de primeiro plano sobre esses pontos. Log `art-batch-016-focused.log`. A rodada final da suíte repetiu ambos os testes com o pacote definitivo.
- Suíte Node completa **105 testes, 50 passaram, 23 falharam e 32 foram pulados**. A referência sem os dois testes 016 registrou 103 testes, 48 aprovações, 23 falhas e 32 pulos. A comparação encontrou os mesmos 23 nomes de falha. Os logs incluem FFmpeg fora do PATH dos testes legados, fixtures ausentes e Ajv indisponível no caminho padrão. Logs `art-batch-016-node-baseline.log`, `art-batch-016-node-full.log` e `art-batch-016-regression.log`.
- A venv local com `-B -m unittest discover -s tests -v` em Production e Dashboard retornou 103 antes da descoberta por indisponibilidade do Python 3.12 base. Logs `art-batch-016-python-Production.log` e `art-batch-016-python-Dashboard.log`.
- As evidências cobrem composições estáticas e coordenadas de câmera. A avaliação temporal de deslizamento aparente, judder, ritmo, legendas nos dois idiomas e sobreposição com a interface de celular depende do próximo encode de integração e da revisão independente em playback. Revisões de fatos e direitos e aceite comercial continuam pendentes. O rasterizador Windows legado ficou fora da execução conforme o [registro de integridade](WINDOWS-INTEGRITY-2026-12-01.md). O lote ficou na branch de trabalho sem alterações no índice, envio ou publicação.

## Reprodução

A partir da raiz, escolha um destino novo para a reconstrução. Os logs dos testes ficam em `Production/logs/tests/`.

```powershell
$shared = (Resolve-Path '../Video Craft/tools').Path
$sharp = "$shared/hyperframes-runtime-013/node_modules/sharp"
$assets = 'tools/outputs/art-batch-014/history-candidate'
$concepts = 'tools/outputs/art-batch-015'
$masters = '../Video Craft Render/tools/render-batch-015'
$proof = 'tools/outputs/art-batch-016-recheck'
node Production/characters/art_batch_016/build.mjs $proof $assets $concepts $masters $sharp
$env:VC_ART_016_ROOT = (Resolve-Path $proof).Path
$env:VC_ART_016_SHARP = $sharp
node --test Production/characters/art_batch_016/build.test.mjs
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
```

## Marco de desenvolvimento

- **01/12/2026** · Três planos 9:16 recompostos para movimento limitado. Nove placas, 39 provas de câmera a 360 px e manifesto entregues para integração local e revisão.
