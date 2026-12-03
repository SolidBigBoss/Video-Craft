# ART-BATCH-020 — Ajustes estruturais do elenco

**2026-12-02 · Implementado e verificado localmente · Revisão editorial pendente**

Suavizei a transição do cabelo para a orelha à esquerda da imagem nos dois personagens. Os braços e pernas começam nas curvas das aberturas visíveis e terminam no centro dos punhos e canos. Modelei luvas com detalhes na perspectiva de cada mão e botas com solas distintas. Desloquei o punho erguido do soldado 7 px à direita para manter espaço entre a luva e o rosto. O bigode, as silhuetas de pele com nariz e orelha, o uniforme camuflado, o narrador, o emu, o fundo e as posições na cena foram preservados.

Conferi os pontos de contato e a ordem das camadas antes de rasterizar. Revisei os sprites de 420 × 720, os closes a 1:1, a comparação 019/020, a prancha e a cena. Fiz uma rodada de correção para recuperar volume das luvas e ampliar os recortes. No comparativo, a mão erguida do 019 ainda tangencia a borda do recorte. O close do 020 mostra a mão inteira.

- `node Production/characters/art_batch_020/build.mjs` gerou 14 arquivos SVG e PNG RGBA e o manifesto com Sharp local 0.35.6.
- `node --test Production/characters/art_batch_019/build.test.mjs Production/characters/art_batch_020/build.test.mjs` passou 7 de 7 testes. Registros locais em `Production/logs/tests/art-batch-020-build.log` e `Production/logs/tests/art-batch-019-020.log`.
- A primeira execução focal encontrou uma amostra de apoio no vão do solado militar. O teste final verifica a presença de apoio numa vizinhança de 17 px e a transparência abaixo da linha de apoio. O Fontconfig avisou sobre diretórios de cache sem permissão de escrita. O build e os testes finais saíram com código 0.

Pacote local em `tools/outputs/art-batch-020/structural-refinement`. SHA-256 do manifesto `6b4cb4d6a58a2678392067207a01a96687bf4489bc4df8c567bbbd7c01d9b0ae`. A regra para novos personagens está em `Production/characters/art_batch_020/structure-rules.md`.
