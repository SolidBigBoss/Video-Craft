# ART-BATCH-012 — luvas clássicas do narrador

30/11/2026 · `feature/classic-gloves-012` · base `42b3634` · revisão artística pendente.

## Candidato local

O [manifesto 012](../../../tools/rig-batch-012/narrator-candidate/manifest.json) reúne P01–P10 e P15 no contrato de 008/011. São 11 poses em PNG RGBA de 1080 × 1920, com SVGs editáveis, cinco bocas e quatro piscadas com os mesmos hashes e registros de 011. O desenho substitui somente as duas luvas na saída vetorial de 011. Braços, rosto, moletom, pernas, botas e âncora [540, 1575] vêm da arte existente.

A família usa palmas cheias e combina contornos próprios para direita e esquerda em cada pose, com desenho de palma ou dorso conforme a vista. A abertura entre os dedos aumenta nos gestos abertos e se reduz quando eles se dobram. Em P05, o polegar aparece como dobra interna da palma, com três articulações arredondadas sob o queixo. O punho continua sobre o antebraço de 011. Após a primeira inspeção ampliada, encurtei as pontas próximas ao sorriso para recuperar a folga entre os dois contornos.

- [Prancha geral a 270 px por quadro](../../../tools/rig-batch-012/narrator-candidate/contact-sheet.png) e [luvas em escala maior, direita e esquerda anatômicas](../../../tools/rig-batch-012/narrator-candidate/gloves-sheet.png).
- [Mãos e braços nas 11 poses](../../../tools/rig-batch-012/narrator-candidate/closeup-hands-all.png).
- [P05 em escala nativa](../../../tools/rig-batch-012/narrator-candidate/before-after-P05.png) e [comparação das 11 poses](../../../tools/rig-batch-012/narrator-candidate/before-after-hands.png). A coluna esquerda é 011 e a direita é 012. As linhas seguem P01–P10 e P15. As duas colunas de cada linha usam o mesmo recorte, escala e fundo.
- [Evidência por pose](../../../tools/rig-batch-012/narrator-candidate/foot-preservation.json). Em todas as poses, o ROI dos pés, linhas 1314–1919 na largura completa, tem zero pixels RGBA diferentes e hashes iguais. A faixa comparativa a partir de Y=1200 registra diferenças em P01, P03, P04, P07 e P10, onde contornos das luvas entram abaixo da barra. P10 chega à linha 1313. A verificação vetorial compara todo o conteúdo fora das luvas, incluindo a geometria das botas acima do ROI.

## Referências consultadas

- O registro do Smithsonian descreve seis vistas do model chart de Pica-Pau de 1940. Conferi a ficha e a presença da reprodução. Usei a ideia de comparar silhuetas e volumes entre vistas. [Smithsonian, National Museum of American History](https://www.americanhistory.si.edu/collections/object/nmah_672786)
- Para Pernalonga, conferi a lista do MoMA com desenhos de produção e model sheets. A ficha da Library of Congress apareceu no índice da busca e retornou 403 ao abrir. [Catálogo do MoMA](https://assets.moma.org/documents/moma_master-checklist_350766.pdf) · [Library of Congress](https://www.loc.gov/pictures/item/2010646435/)
- A descrição indexada do tutorial de Julina Mae confirma três maneiras de desenhar mãos Rubber Hose. A abertura direta do vídeo falhou. O texto público de Stan Prokopenko descreve palma e dedos arredondados, três dedos mais polegar e a ligação com o punho. Usei esses princípios na construção original. [Julina Mae Animations](https://www.youtube.com/watch?v=P3QwrVUnZog) · [Proko](https://www.proko.com/course-lesson/how-to-draw-cartoon-hands-comic-cartoon-and-mickey-mouse)
- Localizei o fac-símile da primeira edição de Preston Blair. O acesso à prancha pelo PDF esbarrou no limite de tamanho do leitor. Consultei também o catálogo de animação silenciosa da Library of Congress para contexto de época. Nenhum quadro de filme, arte de referência ou identidade de personagem foi incorporado aos assets. [Advanced Animation](https://uploads.animationresources.org/pics06/refpack021-advancedanimation.pdf) · [Catálogo de animação silenciosa](https://wwws.loc.gov/rr/mopic/findaid/animate.html)

## Reprodução local

Na raiz da worktree em PowerShell, use Node, o rasterizador WPF existente e o FFmpeg local. Use `verify` no pacote entregue. `build` exige um destino livre.

```powershell
$shared = (Resolve-Path '../Video Craft').Path
$source = "$shared/Production/characters/references/narrator-v1.png"
$ffmpeg = "$shared/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe"
$prior = "$shared/tools/vc009-suite/tools/rig-batch-008/narrator-limited-v1"
$baseline = 'tools/rig-batch-011/narrator-candidate'
node Production/characters/art_batch_012/build.mjs verify $source $ffmpeg $prior $baseline
```

## Testes e evidências

- `build` e `verify` finalizaram com código 0 para o pacote final. SHA-256 do manifesto: `64dca78054c6dc16be7286b1714e4d573f3db0549d7dee75cd9807d60a108f02`. Logs `art-batch-012-final-build-1.log` e `art-batch-012-verify.log`. Durante o desenvolvimento, as primeiras tentativas revelaram recorte lateral, suporte limitado a transformações SVG no WPF e interferência da luva antiga de P10 no recorte amplo. Houve falhas intermitentes ao iniciar o rasterizador WPF, seguidas de execução bem-sucedida. O teste `art-batch-012-overwrite.log` confirma que o build recusou sobrescrever o candidato e que o hash do manifesto permaneceu igual.
- A suíte Node da branch passou **88/88**, sem falhas ou pulos, em 76,162 s. Foi executada no espelho isolado `tools/rig-batch-012/suite`, com o código atual da branch e as fixtures locais do espelho 011. A seleção foi `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2` com os arquivos selecionados. Os testes 012 verificaram as duas camadas substituídas, o carregamento de 11 poses, os pixels e hashes dos pés e a sequência P02 com boca e piscada, P05 e P15. Log `art-batch-012-node-current.log`.
- O compositor existente renderizou e decodificou três vídeos locais de 300 quadros, 1080 × 1920, a 30 fps, com trilhas AAC a 48 kHz nas versões PT-BR e EN-US. A fixture 008 exercita P01, P02, P03 e P06. P05 e P15 passaram no teste de planejamento e registro. Inspecionei a prancha de quadros do encode PT-BR e as pranchas estáticas. [Manifesto do compositor](../../../tools/rig-batch-012/compositor-012-final/manifest.json) · [Prancha do vídeo PT-BR](../../../tools/rig-batch-012/compositor-012-final/contact-sheet-pt-BR.png). Log `art-batch-012-compositor-final.log`.
- A descoberta Python `python.exe -m unittest discover -s tests -v` retornou **103** em Production e Dashboard. O venv compartilhado aponta para um Python 3.12 ausente. Logs `art-batch-012-python-Production.log` e `art-batch-012-python-Dashboard.log`.

Os logs citados ficam em `Production/logs/tests/`. Os manifestos 008, 010, 011 e de arte histórica 010 conferem com os hashes registrados nos ciclos anteriores. A branch ficou disponível para revisão. Nenhum commit, push ou publicação foi realizado.

A aprovação artística e a prova em aparelho físico seguem pendentes. Para a revisão, abra primeiro o comparativo ampliado de P05 e a prancha de 270 px por quadro.
