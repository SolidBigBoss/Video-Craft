# ENGINE-BATCH-014 · Guerra dos Emus

01/12/2026 · `feature/full-episode-timeline-014` · base `4062144`

## Handoff local

| Raiz em `tools/episode-batch-014/` | Edição | Quadros · duração | SHA-256 da timeline |
| --- | --- | --- | --- |
| `pt-BR/` | 1.0.1 · voz congelada | 1092 · 36,4 s | `9442834bb009bb064bda0ef30ec8bd2c73783cb1db29924d74c15b9105488d82` |
| `en-US/` | 1.0.1 · voz congelada | 1158 · 38,6 s | `6f0c639822ce081fff889f881419f197e52f3d27704fb35b8b7b4642e8ea33c1` |
| `pt-BR-mix/` | 1.1.1 · mix sincronizado | 1092 · 36,4 s | `7b605e2c76705bfb1fe7cee76ca00c557b66fe1918dd8c7d1568ccccefb02f6b` |
| `en-US-mix/` | 1.1.1 · mix sincronizado | 1158 · 38,6 s | `556abb87e43660d30e363a30eaa1958cc9658b62ec334aec83c750921c946848` |

Cada diretório contém `storyboard.json` editorial-1, `timeline.json` v1, `handoff.json`, `captions.srt`, os manifestos de entrada correspondentes e assets com caminhos contidos e SHA-256. Os diretórios `*-first-pass` preservam as primeiras tentativas. O render 1.1.0 em inglês parou na validação porque os créditos de voz excederam o limite do campo de licença do mix. A versão 1.1.1 conserva os termos completos no asset de narração e no manifesto de voz.

- **Arte.** O manifesto congelado 013 tem SHA-256 `11945e5904075563a47269ca8c24faf396cb60b7e96c883dd17cfc37aa3fe8b5`. Todos os 16 PNGs reais aparecem na composição. O corte durante a menção aos soldados mantém a lavoura vazia. As aves se dispersam pela alternância de poses, distâncias e cortes estáticos. A correção da primeira inspeção compõe céu e horizonte por trás dos PNGs transparentes de trigo, reenquadra a ave do setup e divide a pergunta inicial em duas legendas. A indicação de reconstituição aparece no primeiro plano. A arte 014 fica fora desta edição.
- **Voz.** O manifesto congelado tem SHA-256 `7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e`. Os setups igualam texto e bytes do pacote 012, cujo manifesto tem SHA-256 `21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f`. A narração PCM16 mono a 48 kHz começa na primeira amostra de cada beat e preserva todas as amostras do take. O preenchimento em zeros se estende até `ceil(take/1600) + 12` quadros, com reserva de 18 quadros no button.
- **Mix.** A edição 1.1.1 usa o mix de `../Video Craft Audio/outputs/episode-batch-014-audio/<locale>/` e conserva o PCM de narração como evidência. A CLI confere os limites por beat, a identidade da narração byte a byte, o hash e a duração do mix. O manifesto PT-BR tem SHA-256 `65560dcf1ed30880175d52e24794f398ab088c763fa3aa19d290840e5deb72d0` e o EN-US `6b27e4eafb6392eadc4e04f6b0b3c7dff3326da03441998ca42b6f78a664893a`. Créditos e termos declarados acompanham os arquivos.
- **Legendas.** As divisões de texto são editoriais, com até 28 caracteres por linha de origem. Os limites externos vêm da atividade RMS em janelas de 10 ms a −40 dBFS. Os limites internos são estimados pelo comprimento das frases e projetados na grade do vídeo. O handoff registra os intervalos em amostras e o SRT acompanha os quadros do render. O rodapé da caixa fica a 80% da altura pelo perfil 014. A aprovação do sincronismo e da legibilidade no celular depende de playback.

| Beat | PT-BR, quadros | EN-US, quadros | Base factual consultada em 01/12/2026 |
| --- | --- | --- | --- |
| Hook | 0–98 | 0–105 | `wheat`, `control`. A lavoura da pergunta sintetiza o contexto regional de danos e pedido de intervenção. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) |
| Setup | 98–294 | 105–357 | `wheat`. O registro do 012 fixa o texto. As fontes situam o trigo, a chegada das aves e a intervenção em 1932 na Austrália Ocidental. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) |
| Escalada | 294–467 | 357–523 | `wheat`, `control`. Os relatos descrevem danos e assistência militar. A escalada usa a fala congelada que omite a repetição do ano. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) |
| Virada | 467–694 | 523–737 | `scatter`. O arquivo descreve a dispersão. A ABC atribui a reinstalação a pedidos do premier estadual e descreve agricultores que voltaram a precisar de ajuda. A formulação causal concisa do roteiro merece checagem específica. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) |
| Revelação | 694–971 | 737–1020 | `withdraw`, `nickname`. Dois relatos descrevem resultado maior na segunda tentativa. As estimativas numéricas publicadas divergem. A voz preserva a comparação qualitativa e usa o nome popular. [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) · [Australian Geographic](https://www.australiangeographic.com.au/nature-wildlife/2016/10/australias-emu-wars/) |
| Button | 971–1092 | 1020–1158 | `wheat`, `nickname`. O retorno visual à cerca e a menção no singular condensam o contexto regional. [ABC](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) · [Australian Geographic](https://www.australiangeographic.com.au/nature-wildlife/2016/10/australias-emu-wars/) |

Os intervalos têm fim exclusivo. Os IDs remetem ao [tratamento 003](../../../Production/engines/huashu/emu-pilot-003.md). A consulta é um registro para a revisão factual independente, que segue pendente com direitos e QA audiovisual.

## Reprodução

O comando aceita destinos novos com o pai existente. Para a edição de voz isolada, execute `prepare` sem o último argumento. Para EN-US, troque o locale e o diretório do mix.

```powershell
$node = (Resolve-Path tools/node-v26.13.1-win-x64/node.exe).Path
$bin = (Resolve-Path tools/ffmpeg-9.1-essentials_build/bin).Path
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$art = '../Video Craft Art/tools/art-batch-013/history-candidate'
$audio = '../Video Craft Audio/outputs'
$root = 'tools/episode-batch-014/pt-BR-mix-replay'
$cli = 'Production/engines/episode-batch-014.mjs'
& $node $cli prepare $art "$audio/episode-batch-014-voices" "$audio/audio-batch-012-narration" $root pt-BR "$audio/episode-batch-014-audio/pt-BR"
& $node $cli render "$root/timeline.json" "$root/review.mp4" "$bin/ffmpeg.exe" "$bin/ffprobe.exe" C:/Windows/Fonts/arialbd.ttf
& $node Production/orchestrator/editorial-timeline.mjs validate "$root/timeline.json" $root
& "$bin/ffmpeg.exe" -v error -xerror -i "$root/review.mp4" -f null -
```

## Verificação

Os logs locais ficam em `Production/logs/tests/` e `Production/logs/diagnostics/`. Node v26.13.1, Ajv local e FFmpeg 9.1 foram reutilizados. A descoberta Python `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` retornou 103 em Production e Dashboard antes de executar testes. O caminho do interpretador base 3.12 usado pela venv está indisponível.

- **Integração focada.** `node --test Production/tests/episode-batch-014.test.mjs Production/tests/static-ffmpeg-013.test.mjs Production/tests/editorial-timeline-010.test.mjs` passou **13/13**. Os testes decodificam os 16 PNGs por locale, comparam cada trecho da narração com o PCM decodificado do take congelado, conferem padding zero, texto das legendas, mix nos dois idiomas, recusa de manifesto alterado, travessia de diretórios e preservação de destino existente. Configure `VC_EPISODE_014_STUDIO` com a raiz absoluta do Studio, `VC_EPISODE_014_MIX` com a raiz do pacote de mix, `VIDEO_CRAFT_AUDIO_FFMPEG` com o executável absoluto e `VC_STATIC_FONT` com a fonte local. Log `engine-batch-014-final-focused.log`.
- **Suíte Node.** `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2 @tests`, em espelho ignorado `Production/logs/tests/engine-batch-014-suite/` com as fixtures 013 e o código 014. Primeira rodada, 98/99, com `rasterize failed: UNKNOWN` na inicialização do rasterizador legado Rubber Hose. Nova execução com a revisão final, **99/99** em 63,849 s, sem pulos. Logs `engine-batch-014-full.log` e `engine-batch-014-final-full.log`.
- **Mídia final.** As quatro timelines passaram na CLI de validação. Os dois arquivos `review.mp4` com mix passaram em decodificação integral e verificação de PTS contínuos com FFprobe. Ambos têm H.264 1080 × 1920 a 30 fps e AAC 48 kHz com duração igual ao vídeo. As pranchas `shot-review.png` mostram o ponto médio de cada um dos 15 planos. A inspeção visual amostral confirmou fundo preenchido, as duas aves inteiras no setup e posição das legendas. O renderer repartiu um cue EN-US da virada em três linhas na prancha. A inspeção não substitui playback integral nem revisão em dispositivo. Log `engine-batch-014-final-verification.log`. A fonte local Arial Bold usada no render tem SHA-256 `4d59199834e7439c67ea4949407639961060b21b173833f566eb60ac6fd8f5af`.

| Render entregue | SHA-256 do MP4 |
| --- | --- |
| `pt-BR-mix/review.mp4` | `eb3f7b1f4afd509b399307d058daf8a7d8a056ed50efb46edbd24d6f5f652bfe` |
| `en-US-mix/review.mp4` | `bd774111e61fb347dde3388beb2850340386869b64102ff88b8ad88db044b1ee` |

**Marco em 01/12/2026.** Handoff e render local bilíngue com voz congelada e mix candidato. Próxima etapa do coordenador é assistir e ouvir os dois MP4s, conferir legendas e sincronismo em celular e fechar a checagem factual e de direitos.
