# ART-BATCH-010 — narrador e cena dos Emus

2026-11-29. Branch `feature/narrator-and-history-art-010`, base `ee8f04f`. Entrega local para revisão. Os manifestos usam `status: candidate` e `review: pending`.

## Narrador

O [manifesto local](../../../tools/rig-batch-010/narrator-candidate/manifest.json) inclui P01–P10 e P15, com fontes SVG editáveis, poses completas de 1080 × 1920 em PNG RGBA, cinco bocas e quatro piscadas. O pacote mantém a geometria, os IDs, os hashes e os bytes das cinco bocas do 008. P02/P03 compartilham o retângulo `[490, 688, 158, 104]`. Todas as poses conservam a âncora de composição `[540, 1575]` e atingem a linha das solas no pixel Y 1575. A referência oficial foi verificada antes da geração pelo SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`.

- P01/P02/P03/P06 receberam luvas com volume ampliado em relação ao punho, pontas arredondadas, sombra creme e brilho discreto. Em coordenadas da arte, a luva cresce 10% para além do punho e 9% na largura. O vetor do braço termina na tangente da luva.
- A perna direita anatômica está à esquerda da imagem nesta vista de três quartos. A curva termina no centro da abertura da bota à esquerda da tela. A bota, a perna oposta e o apoio no chão mantêm a posição do 008 nas quatro poses prioritárias. A mão à esquerda da tela em P06 ganhou 22 px de margem adicional.
- P15 levanta a mão à direita da imagem e apoia a outra na cintura, com fonte e enquadramento próprios. P04/P05/P07/P08/P09/P10 completam a biblioteca P0 como poses estáticas de expressão própria.
- P01/P02/P03/P15 têm piscadas registradas. O overlay só substitui pixels de olho com alfa opaco. O ensaio da piscada de P06 modificou a borda semitransparente perto da sobrancelha. P06 usa a expressão de surpresa integral.

Pranchas em PNG e SVG incluem comparação 008/010 das quatro poses, close-ups de mãos e apoio em fundo claro e escuro, P15 e uma demonstração de piscada junto com boca aberta. As pranchas 008 foram reconstruídas a partir do vetor da versão compatível. Conferência visual local das pranchas incluiu silhuetas, recorte dos painéis e contato com o chão. A revisão artística independente de anatomia, expressão e estilo segue pendente. [Prancha geral](../../../tools/rig-batch-010/narrator-candidate/contact-sheet.png) · [Apoio P06](../../../tools/rig-batch-010/narrator-candidate/closeup-support-P06.png) · [Punhos P15](../../../tools/rig-batch-010/narrator-candidate/closeup-P15.png) · [Olhos e boca](../../../tools/rig-batch-010/narrator-candidate/blink-and-mouths.png)

SHA-256 do manifesto `8e55a2fceb9e2880c2eed3ce3712d4a61d6bf539338f7ff97f2be2570c9d755f`.

## Emus

O segundo pacote contém oito assets vetoriais originais com PNG RGBA e SVG separados. Céu, campo distante com eucaliptos e solo seco são camadas de 1080 × 1920. Dois emus de 1000 × 1000 mostram vigilância e avanço com cabeça baixa. A figura rural genérica mede 600 × 1120. A cerca mede 1000 × 400 e os sacos de grãos, 540 × 360. O inventário informa função, caminhos relativos, dimensões, âncoras em pixels, hashes e registro de origem e licença. A prancha reúne uma composição de referência e as silhuetas individuais. A ambientação e a roupa são estilizadas e aguardam revisão de arte e de época. A licença registrada indica uso interno e revisão de direitos antes de liberação externa. [Manifesto](../../../tools/art-batch-010/history-candidate/manifest.json) · [Prancha](../../../tools/art-batch-010/history-candidate/contact-sheet.png)

SHA-256 do manifesto `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe`.

## Reprodução e evidências

Executado em PowerShell na raiz da worktree, com Node v24.22.3, compilador .NET Framework e WPF instalados no Windows e FFmpeg local. A etapa `core` verificou os quatro desenhos prioritários antes do empacotamento final. O build usa diretório intermediário dentro de `tools/` e recusa sobrescrever um pacote existente. Em uma worktree com os candidatos já presentes, use as verificações.

```powershell
$base = 'D:/Video Craft Studio/Video Craft'
$source = Join-Path $base 'Production/characters/references/narrator-v1.png'
$ffmpeg = Join-Path $base 'tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$prior = 'D:/Video Craft Studio/Video Craft Monitor/tools/rig-batch-008/narrator-limited-v1'
node Production/characters/art_batch_010/build.mjs core $source $ffmpeg $prior
node Production/characters/art_batch_010/build.mjs narrator $source $ffmpeg $prior
node Production/characters/art_batch_010/build.mjs verify $source $ffmpeg $prior
node Production/characters/art_batch_010/history.mjs build $ffmpeg
node Production/characters/art_batch_010/history.mjs verify $ffmpeg
```

- As duas verificações independentes finalizaram com código 0. Validaram o formato e a decodificação de PNGs, contenção de caminhos, hashes de PNG/SVG, dimensões, silhuetas e registro de overlays. Logs em `Production/logs/tests/art-batch-010-{narrator,history}-verify.log`.
- O teste focado passou 5 de 5. Verificou também leitura pelo compositor 008, janelas de piscada e rejeição de travessia, hash e geometria adulterados. Log `Production/logs/tests/art-batch-010-focused.log`.
- A primeira execução ampla obteve 57 aprovações e três falhas de configuração, com FFmpeg ausente no PATH para um teste antigo, pacote 007 apontado para o caminho errado e Ajv fora da resolução do Node. Log `Production/logs/tests/art-batch-010-node-full.log`.
- A segunda execução obteve 68 aprovações e cinco falhas ligadas aos hashes de `title.txt` e `caption.txt` na fixture de timeline. O checkout local usa CRLF nesses dois arquivos e os manifestos esperam os bytes LF. Os arquivos LF do espelho 009 foram conferidos pelos hashes e copiados somente para o espelho de teste 010. Log `Production/logs/tests/art-batch-010-node-full-final.log`.
- A execução final isolada passou **73 de 73 testes**, sem falhas ou pulos, em 58,831 s. Log `Production/logs/tests/art-batch-010-node-full-isolated.log`.
- A descoberta Python de Production e Dashboard pelo `tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v` encerrou com código 103 nas duas pastas. O interpretador Python 3.12 de base do venv está ausente. Logs `Production/logs/tests/art-batch-010-python-Production.log` e `art-batch-010-python-Dashboard.log`.

A suíte Node foi executada no espelho local ignorado `tools/art-batch-010/suite`, com código desta worktree, referência oficial e fixtures 002–008 do espelho validado `tools/vc009-suite` do coordenador. A execução de novos testes usa `VC_ART_010_FFMPEG`, `VC_ART_010_PRIOR`, `VC_ART_010_NARRATOR` e `VC_ART_010_HISTORY` com caminhos absolutos para o executável e os três pacotes. A suíte ampla também usa `VIDEO_CRAFT_AUDIO_FFMPEG`, `VC_ART_007_FFMPEG`, `VC_ART_007_SOURCE`, `VC_ART_007_CANDIDATE` apontado ao pacote 007 do Monitor, `VC_ART_008_FFMPEG`, o binário FFmpeg no PATH e `VC_SCENE_AJV_ROOT` apontado ao Ajv local do cache.

```powershell
node --test --test-reporter=tap Production/characters/art_batch_010/build.test.mjs
$tests = rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'
node --test --test-reporter=tap --test-concurrency=2 @tests
```

## Próximo passo

Revisar as pranchas com o coordenador e decidir quais poses e assets entram no storyboard da cena. Confirmar a leitura das poses em escala de celular, a escolha das janelas de piscada em movimento e a ambientação histórica antes do piloto. O lote entrega arte estática e overlays, com compatibilidade do leitor testada.

Os pacotes e logs ficam nos diretórios locais ignorados pelo Git. O hash do manifesto 008 do Monitor foi conferido antes e depois e permaneceu `47d6a1ba09ae153522ac1f3f73d2fd474db5a224cff19ced9c833a3ebea1b339`.
