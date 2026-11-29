# ART-BATCH-008 — poses integrais do narrador

Entrega local na branch `feature/narrator-limited-poses`, com `status: candidate` e `review: pending`. O [manifesto](../../../tools/rig-batch-008/narrator-limited-v1/manifest.json) tem SHA-256 `47d6a1ba09ae153522ac1f3f73d2fd474db5a224cff19ced9c833a3ebea1b339`. A referência oficial foi lida em `D:/Video Craft/Production/characters/references/narrator-v1.png` e o SHA-256 confere com o escopo.

## Arte e verificação

- P01 tem mãos relaxadas. P02 abre os braços e oferece as palmas. P03 mantém uma mão baixa e apresenta a outra em diagonal. P06 desloca a cabeça e o torso para trás, abre as mãos e mantém a boca de surpresa no desenho. Os desenhos reaproveitam os traçados do rosto, do moletom e das botas do 007. Cada braço termina na tangente da respectiva luva. As poses saem rasterizadas por inteiro.
- A [prancha das poses](../../../tools/rig-batch-008/narrator-limited-v1/contact-sheet.png) mostra as quatro silhuetas em fundo claro e escuro. Comparei com a referência oficial e com a pose 007, ampliando a mão levantada e a mão da cintura do 007 em resolução original. Inspecionei `closeup-P01.png`, `closeup-P02.png`, `closeup-P03.png` e `closeup-P06.png` em escala nativa. Conferi a continuidade braço–punho, os dedos, a silhueta, o triângulo e a linha do chão. A margem mínima lateral foi de 18 px em P06. A separação dos braços escuros depende do contraste do fundo.
- As quatro poses são PNG RGBA de 1080 × 1920, com antialias e chão em `[540,1575]`. Limites alfa inclusivos `[xMin,yMin,xMax,yMax]`: P01 `[171,324,830,1575]`, P02 `[31,324,1025,1575]`, P03 `[149,324,974,1575]`, P06 `[18,334,985,1575]`.
- P02 e P03 compartilham `talk-front` em `[490,688,158,104]` na vista de três quartos. Cada variante tem uma área opaca de pele. A primeira tentativa de rasterizar só a caixa produziu pequenas diferenças de RGB. A versão entregue recorta o render integral após rasterização. A variante fechada é idêntica pixel a pixel à região de ambas as poses, e todas têm a mesma borda RGBA. Revisei a [prancha das cinco bocas](../../../tools/rig-batch-008/narrator-limited-v1/mouths-sheet.png) após ajustar a escala e a forma semiaberta.
- Os SVGs editáveis estão em `sprite-svg/` e `proof-svg/` no pacote local. O gerador em [limited_art](../../../Production/characters/limited_art) usa somente seus SVGs gerados, o rasterizador WPF/C# do 007 a 2× com redução Fant e o FFmpeg compartilhado. O manifesto pendente é escrito após as verificações. O handoff revalida os dados, renomeia o manifesto e promove o diretório no mesmo volume.

## Testes executados

```powershell
$n = 'D:/Video Craft/tools/node-v26.13.1-win-x64/node.exe'
$f = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$r = 'D:/Video Craft/Production/characters/references/narrator-v1.png'
$b = 'Production/characters/limited_art/build.mjs'
$t = 'Production/characters/limited_art/build.test.mjs'

# Render e handoff são executados com o destino final disponível para criação.
$proof = & $n $b render $r $f
& $n $b handoff $r $f $proof[0]
& $n $b verify $r $f
$env:VC_ART_008_FFMPEG = $f
& $n --test $t

$env:VC_ART_007_FFMPEG = $f
$env:VC_ART_007_SOURCE = $r
$env:RIG_FFMPEG = $f
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $f
$files = @(git ls-files '*test.mjs' '*.test.cjs') + $t
& $n --test @files

$python = 'D:/Video Craft/tools/b6-venv/Scripts/python.exe'
& $python -m unittest discover -s Production/tests
& $python -m unittest discover -s Dashboard/tests
```

| Execução | Resultado | Logs em `Production/logs/tests/` |
| --- | --- | --- |
| Render, handoff e verificação | 3/3. Dimensões, decodificação, hashes, alfa, limites, chão, regiões e compatibilidade passaram. | `art-batch-008-validation.log` |
| Pranchas e recortes | 6/6 decodificados com FFmpeg `-v error -xerror`. | `art-batch-008-proofs.log` |
| Testes do candidato | 8/8. Inclui adulteração de PNG e rejeição de caminho, dimensões, região, compatibilidade, chão e aprovação inválidos. | `art-batch-008-candidate.log` |
| Suíte Node | 35/41, zero pulados. As seis falhas legadas foram quatro de áudio por vozes/mixes locais ausentes, uma do rig 007 pela referência ausente no caminho relativo ao Monitor e uma do Rubber Hose 005 pelo FFmpeg ausente no caminho fixo. | `art-batch-008-node.log` |
| Suítes Python | As duas chamadas retornaram 103 antes da descoberta. A venv alternativa do Piper também aponta para o Python 3.12 ausente. O smoke do navegador depende desse interpretador. | `art-batch-008-python-Production.log`, `art-batch-008-python-Dashboard.log` |

## Gate

A piscada opcional ficou com `blink: null`. O próximo passo é carregar o pacote na prova de 300 quadros e conferir a troca P02 → P03 durante a fala, a leitura do P06 e a reprodução pt-BR/en-US. A inspeção de arte foi estática. Reprodução integrada, QA independente e aprovação humana seguem pendentes. As seis poses P0 restantes aguardam o gate humano. A entrega permaneceu local na branch de trabalho, sem commit ou push.
