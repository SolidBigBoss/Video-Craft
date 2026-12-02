# ART-BATCH-017 · Passada de emu para animação limitada

**02/12/2026 · `feature/reusable-art-017` · base `112927e` · prova técnica local**

## Revisão do 016

Extraí e inspecionei cinco quadros de cada master a 30 fps. PT-BR usou os quadros 12, 36, 314, 473 e 515. EN-US usou 12, 36, 380, 529 e 580. As duas pranchas de amostragem estão em `Production/logs/diagnostics/art-batch-017-016-*.png`. Consultei os relatórios de Arte, Render e Desenvolvimento 016 e o gate comercial v1.

- Na abertura, repetem-se o pescoço vertical e a silhueta alerta entre as duas amostras. O enquadramento muda enquanto a pose se mantém. A perna próxima chega rente à caixa PT-BR.
- No detalhe do trigo, a ação é atribuída à ave pelo texto. A amostra mostra o trigo quebrado e o campo, com o movimento editorial concentrado no reenquadramento.
- Na dispersão, a ave dianteira tem pescoço inclinado e pernas bem abertas. Ao fundo, a ave menor repete o perfil ereto da abertura. A diferença de escala estabelece profundidade, mas reduz a leitura das patas ao fundo. A pose dianteira mantém a abertura das pernas nas duas amostras por idioma. Em EN-US, a legenda de três linhas encobre parte do apoio nas duas amostras da dispersão.

## Pacote para Render

Da raiz do Studio, abra `Video Craft Art/tools/outputs/art-batch-017/`. O pacote já está disponível localmente para consumo somente leitura no workspace de Render.

| Arquivo | Conteúdo | SHA-256 |
| --- | --- | --- |
| [manifest.json](../../../tools/outputs/art-batch-017/manifest.json) | Proveniência, caminhos relativos, hashes, âncoras e intervalos | `c8c140f3df12374f064caca4b6e452da5e8e60e962ddc0752dbe4cd430dc34c3` |
| [pose-sheet.png](../../../tools/outputs/art-batch-017/pose-sheet.png) | Cinco poses em ordem, com intervalos | `63eb84cd64fbe0f4595422bbe179013e853922cac73d64d91abf6fbed013b153` |
| [motion-proof-360.mp4](../../../tools/outputs/art-batch-017/motion-proof-360.mp4) | Prova muda a 360 × 640, 30 qps, 1 s | `ed9a6af46a420d6513fb21c075baf73f54104cc9200b0b57da8471b1f284e8e3` |

Cada pose tem um SVG editável com grupos de pernas, tronco e cabeça, um PNG transparente de 920 × 860 e uma prévia de 360 × 640. Preservei os vetores de peito, pescoço, penas, bico e olho do `emu-stride.svg` de Arte 014, verificado pelo hash do manifesto de origem. Redesenhei as duas pernas mantendo o comprimento dos segmentos nas cinco poses. O tronco avança 68 px no canvas do sprite com uma pequena oscilação e a cabeça gira entre −3° e +2°. A ave olha para a direita.

1. Use a mesma origem de sprite em todas as poses e aplique um único fator de escala aos dois eixos. Alinhe o solo a `ground_y = 764`. As âncoras usam origem no canto superior esquerdo, em pixels do PNG. Se a câmera se mover, transforme ave, solo e sombras pelo mesmo plano.
2. A 30 qps, segure cada pose pelo intervalo semiaberto do manifesto. Carga [0,7), elevação [7,12), passagem [12,16), pouso [16,21) e acomodação [21,30). O pé próximo segue apoiado em (450,764) durante a sequência. O distante começa em (280,764), se eleva nos quadros 7–15 e pousa em (602,764) no quadro 16. As sombras da prova acompanham os contatos marcados.
3. Encerre a ação na acomodação ou corte para outro plano. Para uma ação mais longa, será preciso desenhar a transferência seguinte e conferir o apoio na emenda. Em uma composição com legenda, reserve espaço para as patas e revise a quebra em ambos os idiomas.

## Evidências

- Node 24.22.3, Sharp 0.35.6 e FFmpeg/FFprobe 9.1 locais. O build retornou 0. Fontconfig alertou sobre o cache sem permissão de escrita. Inspecionei a prancha final de cinco poses. A leitura das patas na fase de passagem envolve sobreposição parcial entre as pernas.
- Testes focados **2/2**. Verificaram hashes, equivalência raster de SVG/PNG, cinco poses distintas, origem e intervalos, comprimento das pernas, contato no raster, transparência abaixo do solo, margens, dimensões e decodificação completa com FFmpeg `-xerror`. O FFprobe confirmou um stream H.264, 360 × 640, 30 qps, 30 quadros e 1,000 s. No primeiro teste, a amostra do pé em balanço leu pixels do pé de apoio sobreposto. O teste final isola a perna em balanço ao conferir essa condição.
- Suíte Node **122 testes, 60 passaram, 23 falharam e 39 foram pulados**. Rodada de referência excluindo os dois testes 017 **120 testes, 58 passaram, 23 falharam e 39 foram pulados**. A comparação por nome encontrou as mesmas 23 falhas nas duas rodadas.
- O Python da venv Piper retornou **103** em Production e Dashboard antes da descoberta. Seu Python 3.12 base estava indisponível. Logs em `Production/logs/tests/art-batch-017-*.log`; log do build em `Production/logs/diagnostics/art-batch-017-build.log`.
- Os hashes dos masters 016 coincidiram com o relatório de Render antes e depois da revisão: PT-BR `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff` e EN-US `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263`. O narrador 012 ficou fora da execução. Nenhum uso do rasterizador legado, download, commit, push ou publicação.

A prova técnica isola uma passada em fundo neutro, com cortes discretos entre poses. A avaliação de ritmo e apoio percebido em reprodução no celular, a integração com composição e legendas, a QA humana independente e as revisões factual, de direitos e comercial seguem pendentes.

## Reprodução

Execute na raiz da branch de Arte. Use um destino novo para reconstruir e aponte os testes ao pacote a verificar.

```powershell
$shared = (Resolve-Path '../Video Craft/tools').Path
$env:VC_ART_017_SHARP = "$shared/hyperframes-runtime-013/node_modules/sharp"
$env:VC_ART_017_FFMPEG = "$shared/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe"
$proof = 'tools/outputs/art-batch-017-recheck'
node Production/characters/art_batch_017/build.mjs $proof tools/outputs/art-batch-014/history-candidate $env:VC_ART_017_SHARP $env:VC_ART_017_FFMPEG
$env:VC_ART_017_ROOT = (Resolve-Path $proof).Path
node --test --test-reporter=tap Production/characters/art_batch_017/build.test.mjs
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
```

## Marco de desenvolvimento

- **02/12/2026** · Cinco poses editáveis com apoio registrado e prova de 1 s disponíveis para o Render local. Validação técnica executada e pendências de integração registradas.
