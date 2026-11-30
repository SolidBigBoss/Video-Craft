# ART-BATCH-011 — revisão do narrador

2026-11-29 · `feature/narrator-junction-refinement-011` · candidato local, revisão artística pendente.

## Entrega

O [manifesto local](../../../tools/rig-batch-011/narrator-candidate/manifest.json) registra 11 poses editáveis em SVG e em PNG RGBA 1080 × 1920, quatro piscadas e cinco bocas. SHA-256 do manifesto `41794a3e8bc288732e0414c1c5924d2e45d085adab3baed422b1dc284c8b8ef5`. A fonte oficial foi verificada pelo SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`.

- P05 ganhou um antebraço à frente do moletom, com trajetória contínua do cotovelo até o punho, uma luva de gesto pensativo e um punho apoiado na cintura. A inspeção em claro e escuro incluiu o contorno do cotovelo, a sobreposição na manga e o contato da luva com o queixo. [Comparação P05](../../../tools/rig-batch-011/narrator-candidate/before-after-P05.png) · [Braços P05 em detalhe](../../../tools/rig-batch-011/narrator-candidate/closeup-arm-P05.png)
- As duas pernas entram pelo centro de aberturas com interior em vermelho escuro e borda frontal sobreposta. A tangente se aproxima da vertical no encaixe. A direita anatômica está à esquerda da tela. As solas e os deslocamentos das botas vieram do 010. [Comparação P01](../../../tools/rig-batch-011/narrator-candidate/before-after-boots-P01.png) · [Botas nas 11 poses](../../../tools/rig-batch-011/narrator-candidate/closeup-boots-all.png)
- A prancha prioritária reuniu sete gestos antes da geração completa. Cada mão usa silhueta própria com palma larga, dedos arredondados, punho creme e até três traços internos na palma. A inspeção incluiu as duas luvas de cada pose e a leitura reduzida em painéis de cerca de 227 px de largura. [Prancha de luvas](../../../tools/rig-batch-011/narrator-candidate/gloves-sheet.png) · [Mãos nas 11 poses](../../../tools/rig-batch-011/narrator-candidate/closeup-hands-all.png) · [Prancha geral em claro e escuro](../../../tools/rig-batch-011/narrator-candidate/contact-sheet.png)

As comparações compõem recortes de PNGs originais do 010 e do 011, pixel a pixel, na mesma escala e sobre os mesmos fundos. Os SVGs editáveis das poses ficam em `sprite-svg/`. Os manifestos dos três pacotes anteriores conferem com os hashes registrados no lote 010: 008 `47d6a1ba09ae153522ac1f3f73d2fd474db5a224cff19ced9c833a3ebea1b339`, narrador 010 `8e55a2fceb9e2880c2eed3ce3712d4a61d6bf539338f7ff97f2be2570c9d755f` e cena histórica 010 `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe`.

## Reprodução e evidências

Execute na raiz da worktree em PowerShell, com Node, FFmpeg e WPF locais. Os modos `proof` e `build` exigem caminhos de saída livres. Use `verify` para validar o candidato existente.

```powershell
$shared = 'D:/Video Craft Studio/Video Craft'
$source = "$shared/Production/characters/references/narrator-v1.png"
$ffmpeg = "$shared/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe"
$prior = "$shared/tools/vc009-suite/tools/rig-batch-008/narrator-limited-v1"
$previous = 'tools/rig-batch-010/narrator-candidate'
node Production/characters/art_batch_011/build.mjs proof $source $ffmpeg $prior $previous
node Production/characters/art_batch_011/build.mjs build $source $ffmpeg $prior $previous
node Production/characters/art_batch_011/build.mjs verify $source $ffmpeg $prior $previous
```

- WPF e FFmpeg geraram e verificaram o pacote final. As 11 poses passaram nas verificações de RGBA, limites, hashes, pulso, pixel de chão Y 1575 e amostras das duas pernas, bordas frontais e solas. As cinco bocas coincidem byte a byte com 008 e 010. As quatro piscadas preservam retângulos e hashes do 010. A primeira prova do pacote revelou a ponta preta abaixo da borda frontal da bota. Encurtei o vetor dentro da faixa de oclusão e inspecionei o resultado no PNG. Logs `art-batch-011-{proof,build,build-final,verify}.log`.
- O teste focado passou 2/2 no espelho isolado. O primeiro teste direto na worktree obteve 1/2 porque o leitor procura a referência oficial num caminho relativo ao repositório. O espelho contém a referência, os arquivos de código da branch e as fixtures locais. O teste abriu a arte pelo compositor e verificou boca aberta, piscada e transição para P05. Logs `art-batch-011-focused.log` e `art-batch-011-focused-isolated.log`.
- A suíte Node completa passou 75/75, sem falhas ou pulos, em 63,417 s. Log `art-batch-011-node-full.log`.
- A descoberta Python em Production e Dashboard terminou com código 103 em ambos os diretórios. Os ambientes Piper e b6 referenciam uma instalação Python 3.12 ausente. Logs `art-batch-011-python-{Production,Dashboard}.log`.

Os logs ficam em `Production/logs/tests/`. A suíte Node foi executada em `tools/rig-batch-011/suite` com os caminhos absolutos em `VC_ART_011_CANDIDATE`, `VC_ART_010_FFMPEG`, `VC_ART_010_PRIOR`, `VC_ART_010_NARRATOR` e `VC_ART_010_HISTORY`. A execução ampla também usa `VIDEO_CRAFT_AUDIO_FFMPEG`, `VC_ART_007_FFMPEG`, `VC_ART_007_SOURCE`, `VC_ART_007_CANDIDATE`, `VC_ART_008_FFMPEG`, FFmpeg no PATH e `VC_SCENE_AJV_ROOT` apontado para o Ajv do cache local.

```powershell
node --test --test-reporter=tap Production/characters/art_batch_011/build.test.mjs
$tests = rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'
node --test --test-reporter=tap --test-concurrency=2 @tests
```

A revisão artística independente e a inspeção em um aparelho físico seguem pendentes. O próximo passo é revisar as comparações P05 e P01 e as duas pranchas de detalhes com o coordenador.
