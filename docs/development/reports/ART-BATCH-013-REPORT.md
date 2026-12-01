# ART-BATCH-013 — Biblioteca histórica do Wheatbelt

**1º de dezembro de 2026 · `feature/historical-art-expansion-013` · base `4e6d923`**

O candidato reúne 16 assets, cada um com PNG RGBA e SVG editável. Os oito registros originais do 010 continuam na mesma ordem e os 16 arquivos correspondentes têm os SHA-256 originais. O manifesto conserva o contrato v1 e acrescenta proveniência por ID, referência ao manifesto 010 e inventário das pranchas. A exceção no `.gitignore` torna apenas o pacote final em `tools/art-batch-013` elegível para versionamento. Logs, cópias de trabalho e provas de execução ficam locais. [Manifesto do candidato](../../../tools/art-batch-013/history-candidate/manifest.json)

## Arte e planos

- **Lavoura ampla.** O plano situa três emus em profundidades distintas, com silhuetas de alerta, passada longa e cabeça baixa. As linhas da lavoura acompanham a perspectiva e os tufos delimitam a frente do quadro.
- **Trigo em detalhe.** A quarta pose mostra um emu com o bico junto ao solo. Tufos verticais e hastes deitadas dão formas distintas aos dois estados do trigo. O campo próximo funciona como camada independente.
- **Reação rural.** A figura de chapéu, olhos abertos e mãos erguidas funciona como reação genérica. A caixa de madeira complementa os sacos e a cerca do 010.

Os novos SVGs são desenhos originais deste lote, com a paleta ocres, carvão e verdes do 010. A origem e os termos de uso interno constam no manifesto para cada asset. Chapéu, roupa, utensílios, trajetórias e gestos são escolhas de encenação. O tratamento editorial 003 contextualiza o trigo e o Wheatbelt. Legendas das pranchas identificam a reconstituição ilustrada. A revisão histórica da ambientação e a liberação externa dos direitos seguem pendentes. [Tratamento 003](../../../Production/engines/huashu/emu-pilot-003.md) · [Prancha de assets](../../../tools/art-batch-013/history-candidate/contact-sheet.png) · [Prancha de cenas](../../../tools/art-batch-013/history-candidate/scene-concepts.png)

A inspeção das pranchas e dos três quadros em escala de 360 px confirmou que os emus do plano amplo têm contornos separáveis, que trigo caído e em pé têm direções distintas e que o gesto permanece visível. A primeira prova visual revelou trigo transbordando sob a margem do plano amplo. O ajuste reposicionou os tufos e separou a ave de cabeça baixa do emu em passada. A avaliação em aparelho e com legendas fica para a revisão editorial.

## Reprodução e evidências

Com Node v24.22.3, FFmpeg e Ajv já presentes no Studio, a geração usou Sharp 0.35.6 (Apache-2.0) e librsvg 2.63.4 do runtime local. O Controle de Aplicativo do Windows bloqueou o executável WPF recém-compilado, e a tentativa via arquivo PowerShell esbarrou na política de scripts. O build final usou somente a dependência instalada e concluiu com aviso de cache de fontes sem escrita. Os rótulos aparecem nas duas pranchas geradas. Em uma worktree com o candidato entregue, use `verify`. O modo `build` exige destino livre e ambos leem o histórico 010 local.

```powershell
$shared = (Resolve-Path '../Video Craft').Path
$ffmpeg = "$shared/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe"
$sharp = "$shared/tools/hyperframes-runtime-013/node_modules/sharp"
$env:VC_SCENE_AJV_ROOT = "$shared/Production/logs/tests/engine-010-deps/node_modules/ajv"
node Production/characters/art_batch_013/build.mjs build $ffmpeg $sharp
node Production/characters/art_batch_013/build.mjs verify $ffmpeg
node Production/characters/art_batch_013/proof.mjs tools/art-batch-013/history-candidate tools/art-batch-013/replay $sharp
```

- **Build e verificação independente** saíram com código 0. O verificador comparou o SHA-256 do manifesto-base, os registros dos oito originais, a contenção de caminhos, dimensões, RGBA decodificado, limites de alfa, âncoras e hashes dos 16 pares e das duas pranchas. O manifesto 013 tem SHA-256 `11945e5904075563a47269ca8c24faf396cb60b7e96c883dd17cfc37aa3fe8b5`. Logs locais `Production/logs/tests/art-batch-013-build.log` e `art-batch-013-verify.log`.
- **Ingestão v1** saiu com código 0. O storyboard `editorial-1` gerou uma timeline v1 de 90 frames. O teste rejeitou um hash adulterado e um caminho PNG que escapava da raiz de episódio. O adaptador compilou o HTML para HyperFrames. A prova estática rasterizou as camadas dos PNGs a partir das posições, escalas, âncoras e ordem da timeline. O relógio PCM mudo é um placeholder. A CLI histórica 012 fixa o hash do 010 e permanece vinculada àquele manifesto. Log local `Production/logs/tests/art-batch-013-ingest.log`. [Evidência dos quadros](../../../tools/art-batch-013/ingest-proof-v1/evidence.json) · [Lavoura ampla](../../../tools/art-batch-013/ingest-proof-v1/lavoura-ampla.png) · [Trigo em detalhe](../../../tools/art-batch-013/ingest-proof-v1/detalhe-trigo.png) · [Reação rural](../../../tools/art-batch-013/ingest-proof-v1/reacao-rural.png)
- **Suíte Node na worktree** registrou 61 aprovações, 23 falhas e 9 pulos. Os erros incluíram referências e fixtures locais ausentes e divergência de hashes de fixtures de texto. A suíte foi repetida em um espelho ignorado, montado a partir dos arquivos rastreados desta worktree, das fixtures 002–008 do espelho validado 009 e dos candidatos locais 007, 010, 011 e 012. Os dois textos de benchmark vieram em LF do espelho 009. Comando `node --test --test-reporter=tap --test-concurrency=2 @tests`, com a lista de testes de Production e Dashboard obtida via `rg --files`. Logs `Production/logs/tests/art-batch-013-node-full.log` e `art-batch-013-node-isolated.log`.
- **Suíte Node isolada** executou 95 testes, com 90 aprovações, cinco falhas e nenhum pulo (82,95 s). Quatro falhas apontavam para caminhos de arte ou áudio fora do espelho. Com `VC_HISTORY_012_ART` apontado ao pacote 010 e a fixture `audio-batch-010/takes-008` copiada da worktree Audio, o reteste focado de cena e áudio 012 passou 6 de 6. A quinta falha da suíte isolada foi o teste legado de renderização rubber-hose, que parou ao iniciar o rasterizador compilado (`UNKNOWN`). Log do reteste `Production/logs/tests/art-batch-013-regression-012.log`.
- **Descoberta Python** foi tentada em Production e Dashboard com `tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v` a partir de cada diretório. Ambas encerraram com código 103 porque falta o interpretador Python 3.12 base do venv. Logs `Production/logs/tests/art-batch-013-python-Production.log` e `art-batch-013-python-Dashboard.log`.

## Próximo passo

Selecionar os planos com a revisão de arte, conferir enquadramento e legendas em celular e executar a revisão audiovisual independente quando o storyboard final tiver movimento e voz. A entrega atual está em `candidate` com `review: pending`.
