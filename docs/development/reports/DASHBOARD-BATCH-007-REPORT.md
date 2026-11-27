# ART-BATCH-007 · Candidato vetorial do narrador

27/11/2026 · Worktree Monitor · branch `feature/narrator-production-art`

O pacote local está em [narrator-candidate](<D:/Video Craft Monitor/tools/rig-batch-007/narrator-candidate>). O [manifesto v1](<D:/Video Craft Monitor/tools/rig-batch-007/narrator-candidate/manifest.json>) declara `stage-px`, nove juntas, espessuras dos membros em pixels de palco, 13 sprites PNG RGBA com âncoras e hashes, e `review: pending`. As variantes closed, slightly-open, open, blink e surprise usam o mesmo alinhamento do rosto. As sobrancelhas acompanham os sprites de olhos. Topete, mechas traseiras, orelha e nariz fazem parte de head.

A prancha oficial foi conferida com SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`, vista inteira e com [recorte em escala nativa](<D:/Video Craft Monitor/tools/rig-batch-007/reference-detail.png>). Consultei a folha de contato e o motion-board de `D:/Video Craft/outputs/pilot-batch-006/official-art-preview-01/`. As peças do 007 são novos caminhos Bézier desenhados com referência à pose principal. O torso é preenchido atrás do capuz e nas junções, e punhos e canos cobrem as extremidades das curvas. O desenho preserva os traços do modelo com sombreamento vetorial simplificado.

## Entregas e evidências

| Arquivo no candidato | SHA-256 |
| --- | --- |
| `manifest.json` | `83babaec3bf846196379faada1c9d9d46b416ac51753d918e0301ec8abbf0dbe` |
| `base-pose.png` | `770313bf6dc245c692628c89a1b591bfc7857d06bc19c013df5c67bfe0a13ba7` |
| `contact-sheet.png` | `545149c2770c1442ed2d366cc1dd486a1f3b1b7870842dcdc2e9645f71e48bdb` |
| `base-light.png` | `46478443480af30e1c8fe0fd2a2f6a5bddfdda7f56871e6e8acac5ccdd2d0d82` |
| `base-dark.png` | `5d23eadc4fa18efb93be78e6635112ae62b43fc94285ac13c4a13944b825682a` |

As quatro pranchas têm 1080 × 1920. Os SVGs editáveis estão em `sprite-svg/` e `proof-svg/`. O código-fonte está em [production_rig](../../../Production/characters/production_rig). Usei o WPF do Windows e o compilador .NET Framework já instalados, com rasterização a 2× e redução Fant. O Chrome headless falhou ao inicializar a GPU no ambiente isolado, e a política local bloqueou o primeiro protótipo PowerShell. A versão entregue usa o rasterizador C# com as configurações de segurança existentes.

Inspecionei os recortes `detail-{light,dark}-{joins,boots}.png` em escala nativa. A revisão levou a remover uma faixa lateral indevida, simplificar a linha sob o queixo e corrigir a entrada das pernas nos canos. A profundidade estática, medida desde o pivô na direção da tangente até cruzar o alpha 128, ficou entre 13 e 19 px nos dez lados medidos. Em fundo escuro, a leitura dos membros depende do contraste com a cena. A revisão em movimento deve conferir o encontro da luva levantada com o braço e a leitura das curvas quando os punhos ou tornozelos girarem.

## Execuções

```powershell
$ref = 'D:/Video Craft/Production/characters/references/narrator-v1.png'
$ff = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$rig = 'Production/characters/production_rig'

node "$rig/candidate.mjs" render $ref $ff
node "$rig/candidate.mjs" handoff $ref $ff
node "$rig/candidate.mjs" verify $ref $ff

$env:VC_ART_007_SOURCE = $ref
$env:VC_ART_007_FFMPEG = $ff
node --test "$rig/candidate.test.mjs"

$env:RIG_FFMPEG = $ff
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $ff
node --test Production/tests/*.test.mjs Production/characters/asset_rig/rig.test.mjs Dashboard/tests/*.test.cjs

$python = 'D:/Video Craft/tools/b6-venv/Scripts/python.exe'
& $python -m unittest discover -s Production/tests
& $python -m unittest discover -s Dashboard/tests
```

`render` grava um diretório de prova e um manifesto temporário após validar a referência, dimensões, RGBA, bordas, pivôs e cobertura da composição. `handoff` revalida os arquivos, renomeia o manifesto no staging e promove o diretório por rename no mesmo volume. A entrega existente pode ser conferida diretamente com `verify`. Os dois comandos de geração reservam os respectivos nomes de saída e recusam sobrescrita.

| Execução | Resultado | Log em `Production/logs/tests/` |
| --- | --- | --- |
| Render, handoff e verificação | Os três comandos passaram. FFmpeg decodificou os 13 sprites e as quatro pranchas. | `art-batch-007-render.log`, `art-batch-007-handoff.log`, `art-batch-007-verify.log` |
| Testes do candidato | 3/3. Verificaram composição e encaixes, e rejeitaram um PNG adulterado, dimensões, pivô, caminho, expressão e status inválidos. | `art-batch-007-candidate.log` |
| Suíte Node de Production e Dashboard | 20/23, sem pulados. Dois testes de áudio encontraram ausência dos modelos `tools/audio-batch-004/male-voices`. O teste Rubber Hose 005 falhou com `ENOENT` no caminho local fixo do FFmpeg. | `art-batch-007-node.log` |
| Python Production e Dashboard | Código 103 em ambas as chamadas antes da descoberta. A venv aponta para um Python 3.12 ausente. | `art-batch-007-python-Production.log`, `art-batch-007-python-Dashboard.log` |

A pose estática de três quartos e as cinco expressões estão disponíveis para integração. A validação de rotação, deformação, vistas adicionais e sincronização de fala segue pendente, assim como a aprovação visual humana. O próximo passo é carregar o manifesto na prova de animação, conferir a ordem das camadas, os encaixes em movimento e as substituições olhos/boca a 1× nos dois fundos. O lote ficou local no Monitor, sem publicação, commit ou push.
