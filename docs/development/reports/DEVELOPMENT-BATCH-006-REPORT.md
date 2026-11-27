# Desenvolvimento 006 · animação por sprites RGBA

27/11/2026 · `feature/asset-based-animation` · worktree raiz `D:/Video Craft`.

O motor local em `Production/engines/asset-rig/` lê sprites RGBA com anchors e SHA-256, interpola poses e deforma membros numa malha Bézier texturizada. A referência oficial loira continua ausente da raiz e do Monitor. O Monitor entregou um sprite sintético de extração, que o adaptador leu e verificou em seu pacote original. A demo produzida usa uma carta de textura técnica. A fidelidade ao narrador, a sincronização com narração real e o QA humano aguardam insumos e revisão.

## Engines avaliadas

Notas de adequação de 0 a 5 para o lote. O total aplica os pesos solicitados. As notas de fidelidade e expressividade avaliam capacidade do método e custo de preservar a arte. O desempenho é uma estimativa operacional, pois os testes executados usam cenas diferentes. Nenhuma nota representa aprovação visual.

| Engine | Fidelidade 30% | Expressividade 25% | Automação 20% | Reuso 10% | Licença/custo 10% | Performance 5% | Total / 5 | Evidência |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Rubber Hose 005 · System.Drawing | 1 | 4 | 5 | 3 | 4 | 3 | 3,15 | Teste 005 executado, com 11 quadros codificados e decodificados. Desenha o rig provisório por primitivas; fundamenta o movimento, mas a composição teria de ser adaptada para os pixels oficiais. |
| Canvas 2D / SVG · sprites e malha própria | 5 | 4 | 3 | 4 | 5 | 3 | 4,15 | Canvas permite âncoras e transforms por sprite. A malha precisaria de lógica de triangulação ou GPU. SVG suporta PNG embutido. O probe Canvas com Chrome headless terminou com código 2147483651 antes de confirmar os pixels. SVG e desempenho sem teste. |
| Blender 2D · Grease Pencil e planos texturizados | 4 | 5 | 4 | 4 | 5 | 2 | 4,25 | Grease Pencil oferece camadas e animação 2D, planos texturizados podem preservar sprites e o CLI permite renderizar em background. Sem instalação detectada e sem teste prático. |
| Godot · Polygon2D e Skeleton2D | 5 | 5 | 3 | 4 | 5 | 3 | 4,40 | Polígonos texturizados e pesos dão uma rota para o rig 2D. A automação exigiria uma cena e uma captura dedicadas. Sem CLI disponível no PATH e sem teste prático. |
| Node e FFmpeg · rasterizador RGBA 006 | 5 | 4 | 5 | 4 | 5 | 4 | 4,60 | Demo técnica de 450 quadros em 7,891 s, incluindo encode, probe, decode e prancha. Composição em CPU, sem instalação. O tempo da arte oficial permanece desconhecido. |

Escolhi o rasterizador em Node com FFmpeg instalado. O render em streaming dispensa navegador, pacote npm e centenas de PNG intermediários. A amostragem por vizinho mais próximo conserva amostras da textura na composição RGBA, com risco de serrilhado em escala e rotação. A versão H.264 usa subamostragem 4:2:0 e compressão com perdas. [System.Drawing.Graphics](https://learn.microsoft.com/en-us/dotnet/api/system.drawing.graphics), [Canvas HTML Standard](https://html.spec.whatwg.org/multipage/canvas.html), [Imagens no SVG 2](https://www.w3.org/TR/SVG/embedded.html), [Grease Pencil](https://docs.blender.org/manual/en/4.1/grease_pencil/introduction.html), [CLI Blender](https://docs.blender.org/manual/en/4.1/advanced/command_line/render.html), [GPL Blender Foundation](https://download.blender.org/foundation/Blender-Foundation-Annual-Report-2024-v2.pdf), [Godot e licença MIT](https://docs.godotengine.org/en/latest/about/list_of_features.html), [Rig 2D Godot](https://docs.godotengine.org/en/stable/tutorials/animation/2d_skeletons.html), [Licença FFmpeg e libx264](https://ffmpeg.org/legal.html).

## Arquivos verificados

Diretório local `D:/Video Craft/outputs/pilot-batch-006/`. Ambos os MP4 contêm um fluxo H.264 silencioso com 450 quadros em 15,000 s, 1080 × 1920, 30/1 fps e timestamps exatos. FFmpeg decodificou os dois fluxos completos com `-xerror`. Uma segunda conferência recalculou os oito hashes dos artefatos e o CLI recusou um nome já ocupado com `EEXIST`.

| Arquivo | Uso | SHA-256 |
| --- | --- | --- |
| `technical-v2/visual.mp4` | Carta de textura com cues técnicos e troca de sprite de boca entre 192 e 199 | `8afe3dc468dd5dda216ceed82f995d83213ba9fb9b56813b9261703f543d3adf` |
| `technical-v2/contact-sheet.png` | Prancha inspecionada visualmente | `a29f6c4ec05b6dbdb9ccb14ed87bab48a456a3c1603fbae67f35ddcaa3871185` |
| `technical-audio-grid-v2/visual.mp4` | Mesma carta, com as marcações reais do handoff PT-BR e voz pendente | `c34d6520fb2ec461abc257ae83dd7dd4397c6630c1665c8201a6796837827d66` |
| `technical-audio-grid-v2/cues.json` | Grade normalizada, `pending-voice`, zero intervalos de boca | `f2652f1680cf261dc7f61f6b614e029834d0b28cf903b348de82f9f981959c79` |

`evidence.json` lista também os hashes das duas pranchas, dos probes e dos cues. `commands.jsonl` contém as etapas e códigos de saída. A prancha técnica mostra a textura quadriculada seguindo a curvatura, troca da amostra superior no quadro 45, amostra inferior alterada no 194, elevação no 390 e retorno no 405. Os painéis cobrem repouso ativo (0–89), caminhada (90–179), apresentação (180–269), surpresa (270–359) e comemoração (360–449). O conteúdo da carta é sintético e sem texto fixo.

## Testes e retomada

O CLI é isolado da etapa existente de render do orquestrador. A leitura do Monitor e do Audio foi feita sem escrever nos worktrees irmãos. `Production/logs/diagnostics/pilot-batch-006-monitor-art.log` registra a verificação do `manifest.json` e do sprite `fixture-mouth` em `D:/Video Craft Monitor/tools/rig-batch-006/fixture-86825ac26885/`. O Audio 006 foi lido em `D:/Video Craft Audio/tools/audio-batch-006/demo/`, com hashes verificados dos arquivos `timeline.json` e `mouth-pt-BR.json`. A voz consta como pendente nesse pacote. Quando houver fala, as três classes de abertura RMS podem ser aplicadas a partir do manifesto. A junção com o mix e a revisão a 1× são etapas posteriores.

| Execução | Resultado e evidência |
| --- | --- |
| Suíte Node completa, Node 24.22.3 e FFmpeg 9.1 | 15 passaram, 1 falhou, 0 pulados. Os 6 testes novos passaram, incluindo path de junção externa, hard link, hash, tamanho PNG, âncoras, composição alfa, troca de sprites, encaixe de acessórios e cues de áudio incompletos ou alterados. O teste legado de `retro-audio` parou em `ENOENT` para `tools/audio-batch-004/male-voices`. Log `Production/logs/tests/pilot-batch-006-node.log`. |
| Python de Production e Dashboard | Ambos saíram com 103 antes de descobrir os testes. A venv refere-se a um Python 3.12 ausente no ambiente. Logs `Production/logs/tests/pilot-batch-006-python-production.log` e `pilot-batch-006-python-dashboard.log`. |
| Build, probe, decodificação independente e hashes | Código 0 para as duas demos v2. Logs `Production/logs/tests/pilot-batch-006-media.log` e `pilot-batch-006-timing.log`. |
| Probe Canvas no Chrome | `Production/logs/diagnostics/pilot-batch-006-canvas.html` testa `drawImage`, translação e alpha. Resultado `exit=2147483651` em `pilot-batch-006-canvas.log`. |

Reprodução a partir da raiz. Use novos nomes quando os diretórios já existirem.

```powershell
$env:VIDEO_CRAFT_AUDIO_FFMPEG = (Resolve-Path tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe).Path
node --test (Get-ChildItem Production/tests/*.test.mjs | ForEach-Object FullName) Production/engines/huashu/test-pilot-004.mjs
$fixture = 'Production/logs/tests/pilot-batch-006-fixture-repeat'
node Production/tests/asset-rig-fixture.mjs $fixture
node Production/engines/asset-rig/render.mjs $fixture technical-repeat --audio $fixture --fixture "$fixture/chart.png"
node Production/engines/asset-rig/render.mjs $fixture technical-grid-repeat --audio 'D:/Video Craft Audio/tools/audio-batch-006/demo' --locale pt-BR --fixture "$fixture/chart.png"
$run = 'outputs/pilot-batch-006/technical-repeat'
& tools/ffmpeg-9.1-essentials_build/bin/ffprobe.exe -v error -count_frames -show_entries stream=codec_name,width,height,avg_frame_rate,duration,nb_read_frames -of json "$run/visual.mp4"
& tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe -nostdin -v error -xerror -i "$run/visual.mp4" -f null -
Get-FileHash -Algorithm SHA256 "$run/visual.mp4"
$python = (Resolve-Path tools/b6-venv/Scripts/python.exe).Path
Push-Location Production
try { & $python -m unittest discover -s tests -v } finally { Pop-Location }
& $python -m unittest discover -s Dashboard/tests -v
```

Para retomar a demo oficial, disponibilize `Production/characters/references/narrator-v1.png` com SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`, o pacote de extração oficial com `manifest.json` e o plano com `rig.json`. Os detalhes de poses, anchors e IDs exigidos estão no [contrato do motor](../../../Production/engines/asset-rig/README.md).

```powershell
$art = 'D:/Video Craft Monitor/tools/rig-batch-006/<pacote-oficial>'
$plan = '<pasta-do-plano-com-rig.json>'
node Production/engines/asset-rig/render.mjs $plan official-review-01 --art $art --audio 'D:/Video Craft Audio/tools/audio-batch-006/demo' --locale pt-BR
```

O comando gera `outputs/pilot-batch-006/official-review-01/visual.mp4` e `contact-sheet.png`. Em seguida, revisar a vista, encaixes, leitura do movimento e arte oficial. Com voz verificada, reproduzir junto ao mix e conferir fala, Foley e cenas a 1×. A suíte legada depende dos modelos locais do lote 004 e as suítes Python dependem do runtime 3.12 da venv. Sem commit, push ou publicação.
