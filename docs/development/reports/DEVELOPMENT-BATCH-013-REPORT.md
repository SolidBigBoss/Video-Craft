# ENGINE-BATCH-013 · Cena histórica com voz real

01/12/2026 · `feature/episode-production-013` · base `4e6d923`

## Handoff local

Cada raiz contém `timeline.json` v1, `storyboard.json` editorial-1, `handoff.json`, o manifesto original de arte e `assets/` com oito PNGs, WAV e captions UTF-8. As três timelines são rascunhos tecnicamente validados e têm apenas `narration` na faixa de áudio, com o take Piper original byte a byte. A composição usa 1080 × 1920 a 30 fps.

| Raiz em `tools/scene-batch-013/` | Voz medida a 48 kHz | Cortes em quadros, fim exclusivo | SHA-256 da timeline |
| --- | --- | --- | --- |
| `pt-BR/` · primeira entrega | 293.686 amostras · 6,118458333 s · 184 quadros de imagem | 48, 114 | `7166e0e6a11cf528e195eb763d3a7a69968326b5fc1ff1c2614edba18209a934` |
| `pt-BR-audio013/` · versão preferida para revisão | 293.686 amostras · 6,118458333 s · 184 quadros de imagem | 56, 107 | `3cb9a701581b7f6ba808b1cd1219c5b8bedcc97afcc498e1f4a976503dd4fb7b` |
| `en-US/` · edição localizada | 382.851 amostras · 7,9760625 s · 240 quadros de imagem | 42, 195 | `39e6d315da37856a6b2d118c9613e21adc55cc8eb9aacb5a47768031d64eda52` |

- Fonte inicial de voz em `../Video Craft Audio/outputs/audio-batch-012-narration/`. Manifesto SHA-256 `21eef2170b775898f3b086812c87b2b446748dfb71f5dd34818d0e7f4d74840f`. WAV PT-BR `4736035f3b2d7240cad1ed00f89d66bf07acb30ed639c63fe69f17cb7ca91dbf`. WAV EN-US `c01dd8a0a7f295b795dfc7f621cd4b388f1e250783f6bb8b3328336b150298f1`. Os descritores iniciais ficam ao lado das raízes em `pt-BR-take/` e `en-US-take/`.
- O descritor de áudio revisado está em `../Video Craft Audio/outputs/audio-batch-013/voice-pt-BR/manifest.json` com SHA-256 `2c61d4f37e6b842013dc75b1dfb68bdb2cf46ae9544ee6f51a82f5559b679e00`. O pacote `pt-BR-audio013-take/` preserva o original e o SRT e acrescenta `take.json` com o perfil editorial e os metadados de evidência para o compilador. A revisão mantém o texto e o hash do WAV 012.
- Os cortes são decisões editoriais, independentes de qualquer alinhamento de palavra. As legendas iniciais usam janelas estimadas pela cadência do texto. Na revisão PT-BR, o descritor de áudio usa limiar de sinal para os limites externos `[13617, 281347)` e estima as divisões internas em `88800` e `170400`. Os intervalos amostrais têm fim exclusivo. A timeline os projeta na grade de quadros, e o handoff conserva as amostras de origem. Escuta e sincronismo ainda aguardam revisão.

## Montagem e legendas

A abertura usa o plano amplo do lote 012 e retira a ave distante para reservar a revelação ao último plano. A figura rural e os sacos apresentam os agricultores. O último corte revela as duas poses de emu no campo. A edição EN-US segura o plano rural por mais tempo porque a menção aos emus fecha a fala. Os três planos usam enquadramentos estáticos e as camadas originais do pacote em `../Video Craft Art/tools/art-batch-010/history-candidate/`. O manifesto de arte tem SHA-256 `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe`.

Os arquivos de legenda preservam as palavras e a pontuação do descritor. A primeira linha é uma identificação visual da reconstituição no idioma do take. Para a versão legendada de revisão, quebrar entre palavras, mirar até 26 caracteres por linha de fala e acomodar até duas linhas de fala. Medir também a largura real da fonte. Na última legenda PT-BR revisada, a quebra proposta é “viram emus aparecer” / “nas plantações de trigo.” O adaptador HyperFrames padrão usa quebra CSS responsiva com largura de 84%, recuo lateral de 8% e base a 8% do rodapé. O perfil de revisão para celular deve reservar o quinto inferior para interface e manter texto e ação essencial na zona interna, aproximadamente `x=108–900` e `y=192–1536` em 1080 × 1920. Ajustar o estilo de saída se a plataforma invadir esse espaço e conferir legibilidade e sobreposição em playback. A timeline v1 transporta texto e intervalos. A zona de segurança e a tipografia final dependem do renderer e da inspeção do vídeo.

Direitos pendentes para liberação externa. O manifesto 010 traz a licença de uso interno da arte. Faber registra gravações CC0 e base CC BY 4.0 de Cori Samuel, com ajuste pela OHF Voice. John registra gravações LibriVox em domínio público, ajuste a partir de Kristin e crédito a Bryce Beattie. O handoff preserva origem e termos declarados. Conferir cadeia, créditos e uso comercial antes da liberação. A voz congelada é a única faixa incorporada nesta cena. Nenhum render foi produzido por este lote.

## Reprodução

Na raiz da worktree, com Node e Ajv locais, em um destino novo com pai existente.

```powershell
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$art = '../Video Craft Art/tools/art-batch-010/history-candidate'
$audio = '../Video Craft Audio/outputs/audio-batch-012-narration'
node Production/engines/historical-scene-013.mjs $art $audio tools/scene-batch-013/pt-BR-replay pt-BR
node Production/engines/historical-scene-013.mjs $art $audio tools/scene-batch-013/en-US-replay en-US
node Production/engines/historical-scene-012.mjs $art tools/scene-batch-013/pt-BR-audio013-replay tools/scene-batch-013/pt-BR-audio013-take/take.json
node Production/orchestrator/editorial-timeline.mjs validate tools/scene-batch-013/pt-BR-audio013-replay/timeline.json tools/scene-batch-013/pt-BR-audio013-replay
```

O gerador 013 exige um take de um dos dois idiomas com texto exato do manifesto e verifica o hash antes de copiar. O preparador 012 preserva o comportamento legado e só usa a nova montagem quando o descritor seleciona `wheatbelt-013`. Para preparar novamente o descritor revisado a partir do original, preservar `locale`, `path`, `sha256`, `origin`, `license`, `cuts` e `captions`. Acrescentar `edit: "wheatbelt-013"` e `timing_evidence` com `duration_samples` igual a `samples`, os hashes dos manifestos, `cut_basis: "editorial"`, `caption_basis: "estimated"` e o texto de `caption_timing` em `method`. Manter o WAV na mesma pasta do descritor. Em falha parcial, repetir em novos diretórios.

## Evidências e próximo passo

- As três chamadas de `editorial-timeline.mjs validate` retornaram código 0. Em cada raiz, os hashes de todos os assets corresponderam à timeline. FFmpeg local decodificou os oito PNGs e o WAV com `-v error -xerror -i <arquivo> -f null -`. FFprobe confirmou PCM16 mono de 48 kHz e a contagem de amostras de cada take. Log em `Production/logs/diagnostics/engine-batch-013-artifacts.log`.
- A repetição em destinos novos reproduziu os hashes de `timeline.json`, `storyboard.json`, `handoff.json` e `art-manifest.json` nas três variantes.
- Suíte Node completa de Production e Dashboard com Node v24.22.3. Descoberta por `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2 @tests`. Rodou no espelho isolado `Production/logs/tests/engine-batch-013-suite/`, com arquivos do lote, Ajv e FFmpeg locais e fixtures existentes dos worktrees de arte, áudio e monitor. A primeira execução teve 92 aprovados e duas falhas de configuração, por caminho incorreto do candidato 007 e ausência da fixture de áudio 010. Depois de apontar para `Video Craft Monitor/tools/rig-batch-007/narrator-candidate` e copiar `Video Craft Audio/tools/audio-batch-010` para o espelho, **96/96 passaram**, sem pulos, em 96,298 s. Logs `Production/logs/tests/engine-batch-013-full.log` e `engine-batch-013-full-retry.log`. A regressão 013 verifica os WAVs reais, texto íntegro nos dois idiomas, ordem dos planos, cortes, ausência de placeholder e recusa de sobrescrita.
- A descoberta Python `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v`, em Production e Dashboard, retornou 103 antes da descoberta. O interpretador Python 3.12 base referenciado pela venv está ausente. Logs `Production/logs/tests/engine-batch-013-python-{Production,Dashboard}.log`.
- O plano de 42 s por idioma está no [roteiro e storyboard bilíngue](EPISODE-BATCH-013-STORYBOARD.md). O próximo passo da cena é o renderer consumir a raiz PT-BR revisada e conferir escuta, corte, wrap e composição em 9:16. Para o episódio, preparar os assets faltantes e medir os takes novos antes de fechar a grade por idioma. Fontes, direitos e QA independente seguem pendentes.

**Marco em 01/12/2026** — Voz real validada com a arte 010 nos dois idiomas. A revisão PT-BR do áudio entrou em raiz própria, com os limites de legenda preservados em amostras.
