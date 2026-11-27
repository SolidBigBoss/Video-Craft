# Batch 003 · Prévia editorial de Guerra dos Emus

27 de novembro de 2026 · `feature/pilot-production`

## Material para revisão

A [prévia audiovisual de 6 segundos](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/wheatbelt-review.mp4) reutiliza a imagem nativa do Huashu do Batch 002 e acrescenta vento, farfalhar e um passo sintetizados localmente. O fluxo de vídeo H.264 foi copiado e seu hash de fluxo coincide com o original. A prévia tem 1080 × 1920, 30 fps, 180 quadros decodificados e AAC estéreo a 48 kHz. Os efeitos estão disponíveis separadamente. A voz permanece pendente.

| Arquivo local | SHA-256 |
| --- | --- |
| [Prévia MP4](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/wheatbelt-review.mp4) | `8ad579703720d6df9f47586d71723cda60ffd3af001770c18160eaf9fd14c093` |
| [Efeitos WAV](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/field-foley.wav) | `0efeaf78e02988b1d1dde0181d33f336413f7346bde4e2c3bb9bdc0056a7ba5c` |
| [Prancha dos três planos](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/shot-board.png) | `440ac2d6271e262f6d040da6b330748c606bd5260504e2ccedde9e9c4c6b97ee` |

O diretório de revisão inclui [FFprobe](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/ffprobe.json), [manifesto de evidências](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review/evidence.json) e [log de verificações](Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-003/review-checks.log). A inspeção dos frames 18, 65 e 120 mostrou close, geral e acompanhamento lateral. No close, uma ave secundária compete com a cabeça da protagonista. A composição revisada ajusta esse enquadramento, escalona a dispersão e redesenha o ciclo de passada, mas esses ajustes permanecem somente no código. Após renderizá-los, conferir leitura da cabeça e do olhar, estabilidade do apoio dos pés, profundidade do campo, continuidade nos cortes e sincronismo dos efeitos. A escuta humana e a reprodução editorial independente a 1× permanecem pendentes.

## Roteiro e continuidade

O [corte editorial en-US de 42 segundos](Production/engines/huashu/emu-pilot-003.md) consolida narração, seis cenas, direção visual e plano de bindings originais nas janelas do tratamento 002. O texto esclarece a operação de controle na terceira cena. As três fontes da pesquisa foram consultadas diretamente. Elas sustentam o dano ao trigo, a operação militar, a dispersão, a segunda tentativa e o encerramento. Como os relatos divergem nas contagens, o roteiro evita números. [National Archives of Australia](https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past) · [ABC News](https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238) · [Australian Geographic](https://www.australiangeographic.com.au/nature-wildlife/2016/10/australias-emu-wars/)

O en-US é o idioma editorial principal do rascunho. O brief pt-BR continua com SHA-256 `5064eec832168025f2f0f4fc68702f0a9a4371e529a4a0853a21a9854b67b9c6`, igual à dependência gravada na pesquisa 0.2. Uma eventual mudança oficial de idioma no brief exige migração explícita com revalidação. O worktree de áudio foi consultado em leitura.

## Bloqueios observados

- **Stickman B6.** A consulta nativa `workflow --style B6 --ratio 9:16` respondeu e um frame de Eiffel V44 foi extraído e inspecionado como referência. A validação no scaffold existente parou antes de carregar o projeto, com código 103 e `No Python at ...Python312\python.exe`. A API instalada também exige dois braços e duas pernas estáticas de apoio por vista. A abertura escolhida exige bindings próprios de ave e poses de corrida. A matriz de 35 verificações, a amostra B6 e o `review-pack` nativo ficam pendentes.
- **Piper.** O ONNX LJ Speech do worktree de áudio bateu com `6f52a751e2349abe7a76735eb09dc1875298c77ea2342ffd2fef79ff81b87f22` e a configuração com `141d612cc0a95ed7efc1ca936b845c2364967f2e9217c5dbfcf69fc4d6c65860`. A venv do Piper retornou a mesma falha de Python. Nenhuma narração foi sintetizada. [Revisão de origem](https://huggingface.co/rhasspy/piper-voices/tree/bae641dcb5a608cff81ccaf7ff018baaca1a33e1/en/en_US/ljspeech/medium)
- **Huashu.** A CLI instalada retornou conexão CDP encerrada com código 1006 no `check` com Chrome, no `check` e `render` com Edge e no `check` com temporários dentro do worktree. O pacote disponível usa o render preservado, SHA-256 `6e5f62577e3ae781d4847c3b5a46f6a75e92eccf5d2c23ea1f644d3b17162016`. A tentativa e os diagnósticos estão sob `outputs/pilot-batch-003`.

## Reprodução e testes

Na raiz, abra o MP4 em um player local, em velocidade 1× e com áudio. Para refazer o pacote em um diretório novo com o Node e o FFmpeg instalados:

```powershell
$o = 'Production/channels/canal-historia/episodes/guerra-dos-emus/outputs'
& ./tools/node-v26.13.1-win-x64/node.exe Production/engines/huashu/prepare-pilot-review.mjs "$o/huashu-sample-04/assets/wheatbelt-sample.mp4" "$o/pilot-batch-003/repeat-review"
```

- `node --check` aprovou o empacotador e o JavaScript extraído da composição. Duas execuções produziram os mesmos hashes de MP4, WAV e prancha. A entrada com trilha de áudio e o destino existente foram recusados. O FFprobe contou 180 quadros e o FFmpeg decodificou integralmente a prévia com `-xerror`. O SHA-256 do fluxo de vídeo coincide nas duas versões, `b7d5afaa18e748c233e8db56cda6d634985769ef19e6aa16e416cf61bdce5ec5`.
- Em `Production`, `../tools/b6-venv/Scripts/python.exe -m unittest discover -s tests -v` retornou 103 antes da descoberta. `-m orchestrator.main status canal-historia guerra-dos-emus` e `-m engines.diagnostics --probe` também pararam no iniciador da venv. O executável base apontado pela venv retornou acesso negado/indisponível na sessão.
- `git diff --check` retornou 0. A branch segue disponível para revisão local.

Com o Python acessível, repetir a suíte, o diagnóstico B6 e a síntese apenas do gancho com LJ Speech para medir sua duração. Com captura local do Huashu funcional, renderizar a composição revisada em destino novo e rever os planos e efeitos. A trilha B6 requer arte e bindings executáveis, preflight, prévia de 5–10 segundos e `review-pack` com comparação em movimento. Registrar aprovação explícita da amostra antes de qualquer render B6 completo. O pacote atual permanece em rascunho.
