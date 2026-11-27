# Revisão local do piloto 004

O pacote usa os arquivos existentes de Guerra dos Emus em `D:/Video Craft/Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-004/`. Cada caminho abaixo é relativo a esse diretório. A ferramenta lê um inventário fixo e emite JSON em stdout. O relatório usa um esquema de evidências próprio, separado do manifesto `qa.json` consumido pelo orquestrador.

```powershell
$bin = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin'
python -m Production.quality_assurance.package 'D:/Video Craft' --ffprobe "$bin/ffprobe.exe" --ffmpeg "$bin/ffmpeg.exe"
```

Execute a partir do worktree do Monitor. Com as ferramentas no PATH, os argumentos explícitos são opcionais. Saída 0 significa conferência técnica integral dentro deste perfil. Saída 1 identifica dados inválidos ou falha de ferramenta. Saída 2 indica medição parcial ou episódio inacessível. A revisão editorial permanece pendente em todos os resultados.

Para atualizar o Agent Deck, salve o JSON em UTF-8 no caminho local ignorado `Production/logs/diagnostics/dashboard-batch-005-review.json` do worktree que serve o painel. O painel consulta os ativos do piloto por caminhos fixos em `--source-root` e revalida os hashes. Os nomes, hashes, textos e diagnósticos individuais ficam no arquivo local.

## Inventário de revisão

| Diretório | Arquivos | Finalidade |
| --- | --- | --- |
| `visual/` | `wheatbelt-visual-42s.mp4` | Master visual neutro de 42 s, silencioso |
| `visual/{alert,wheat,control,scatter,withdraw,nickname}/` | `scene.mp4` | Seis planos fonte. `alert/scene.mp4` é a amostra de abertura de 6 s |
| `visual/` | `opening-board.png`, `scene-board.png`, `cut-board.png` | Pranchas de abertura, continuidade e transições |
| `visual/` | `evidence.json`, `cues.json`, `ffprobe.json`, `opening-qa.json`, `master-qa.json` | Registro dos hashes, grade, diagnósticos anteriores |
| `speech-lines/` | `opening-speech-lines.mp4`, `wheatbelt-visual-42s-speech-lines.mp4` e seus `.speech-lines.json` | Intermediários silenciosos com traços de fala. O de 42 s alimenta as versões localizadas |
| `integrated-review/` | `guerra-dos-emus-pt-BR.mp4` | Versão PT-BR de 42 s com Faber |
| `integrated-review/` | `emu-war-en-US-john.mp4`, `emu-war-en-US-norman.mp4` | Alternativas EN-US de 42 s. Escolha editorial pendente |
| `integrated-review/` | `.srt`, `.vtt` e `.json` com os mesmos nomes-base das três versões acima | Legendas externas, voz declarada, hashes, cue e dados de integração |
| `integrated-review/` | `opening-pt-BR.mp4`, `opening-pt-BR-flow.mp4`, `opening-pt-BR-narrative.mp4`, `opening-en-US-john.mp4`, `opening-en-US-norman.mp4`, e respectivos `.json` | Amostras de voz de 6 s para comparação |
| `integrated-review/` | `speech-lines-board.png` | Prancha do efeito de fala |

## Checklist editorial independente

Registre o hash da versão reproduzida, revisor, data, idioma e resultado de cada item. Para reparos, anote timecode, severidade, evidência e agente responsável. Preserve o estado pendente quando faltar fonte, licença, reprodução ou escuta. Use as pranchas para localizar trechos e reproduza cada versão completa a 1× com som e legendas.

| Item | Conferência humana | Ponto de partida | Responsável pelo reparo |
| --- | --- | --- | --- |
| Fontes e fatos | Confrontar narrações com fontes primárias disponíveis e a matriz de pesquisa, conferir 1932, danos ao trigo, retomada e abandono. Identificar dramatização visual e o uso figurativo de “guerra” | `research.json` na raiz do episódio. 0:00–0:42 em ambos os idiomas | Pesquisa e roteiro |
| Direitos | Conferir origem, licenças, atribuições e condições de uso comercial do visual, música, Foley, fontes tipográficas e cada voz. Registrar créditos completos da voz selecionada. Os manifests declaram procedência e atribuição | Metadados das versões, documentação dos fornecedores e inventário de fontes de cada faixa | Produção, arte e áudio |
| EN-US e PT-BR | Comparar John e Norman com o sentido do roteiro PT-BR. Ouvir dicção, prosódia, naturalidade, emoção e inteligibilidade nas três versões. Conferir tradução, leitura e sincronismo das legendas | Amostras 0:00–0:06 para comparação e versões 0:00–0:42 para decisão | Localização e áudio |
| Continuidade | Conferir proporções, marcas, posição e direção de movimento de Emu A e dos humanos através dos seis planos. Se o narrador recorrente for usado, conferir seu modelo com a direção de arte | Transições em 0:06, 0:12, 0:19, 0:27 e 0:35 | Personagem e storyboard |
| Pose e silhueta | Conferir antecipação, ação e leitura do contorno, apoio do pé e separação entre aves, fundo e humanos | 0:00–0:06 e corrida em 0:19–0:27 | Animação |
| Expressões | Conferir abertura e fechamento do bico e reação do agricultor conforme a ação. Avaliar clareza e intenção em reprodução | 0:00,500–0:01,100 e 0:19–0:27 | Animação |
| Hierarquia cromática | Conferir contraste entre foco, fundo e acentos, legibilidade em tela pequena e continuidade de ardósia, cobre e ocre | Prancha de seis cenas e reprodução completa | Direção de arte |
| Cues e mixagem | Conferir coincidência entre bico, traços e Foley, nível contra a narração e transições. A grade usa frames 15, 23 e limite exclusivo 33 a 30 fps. Ouvir também a trilha e o ambiente em cada versão | 0:00,500–0:01,100, com pico visual em 0:00,767 | Animação e áudio |
| Entrega técnica | Conferir reprodução de ponta a ponta e alternar áudio e legendas. Comparar o hash com o relatório técnico e anexar os resultados da revisão | Master, três versões, relatórios e pares SRT/VTT | Renderização e localização |

Os stems de entrada não fazem parte deste inventário. O SHA-256 de entrada de áudio é uma declaração do manifesto e a ferramenta confere seu formato. A sincronização entre áudio percebido, imagem e legendas continua pendente, assim como licenças e aprovação criativa.

## Configuração manual de exportação e YouTube MLA

| Campo | Configuração de preparação |
| --- | --- |
| Master de referência | MP4/H.264, 1080 × 1920, 30 fps, 42 s. Manter o master silencioso como referência de imagem |
| Vídeo com áudio principal | Selecionar a versão de 42 s aprovada no idioma principal a definir. Manter H.264 e áudio AAC estéreo a 48 kHz, com duração de 42 s |
| Áudio adicional | Preparar arquivo somente de áudio com o mix completo do segundo idioma, incluindo música, efeitos e ambiente, no mesmo corte de 42 s. Definir a voz EN-US antes de preparar essa versão |
| Legendas e créditos | Associar SRT/VTT ao idioma e à versão aprovados. Preparar título, descrição, créditos e atribuições nos dois idiomas |
| MLA manual | Em uma etapa futura autorizada, confirmar a disponibilidade do recurso no YouTube Studio, em **Idiomas**, e associar a faixa de dublagem separada ao idioma alternativo. O pacote atual contém MP4 de revisão e legendas externas. A exportação final de áudio isolado permanece pendente. [Ajuda oficial do YouTube](https://support.google.com/youtube/answer/13338784?hl=en) |
