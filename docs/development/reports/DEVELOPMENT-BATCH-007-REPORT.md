# PILOT-BATCH-007 · Rig e movimento do narrador

Data 2026-11-27 · Branch `feature/narrator-organic-motion` · Revisão editorial pendente.

O motor local em `Production/engines/narrator-rig` usa a referência oficial com SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`. Ele valida o manifesto UTF-8, os IDs, as coordenadas, os limites de memória, a contenção dos caminhos e os hashes e dimensões dos PNGs RGBA antes de usar as peças. Os SVGs são fontes de arte para inspeção e não são executados pelo compositor. Cada membro usa uma curva cúbica contínua com largura constante e terminais redondos. O torso cobre a raiz dos membros e mãos e botas se deslocam com as extremidades. As peças da cabeça compartilham o movimento e mantêm suas dimensões no palco.

| Quadros | Microteste |
| --- | --- |
| 0–89 | Repouso com bounce e piscadas nos quadros 26 e 68. |
| 90–179 | Apresentação com antecipação em 106, extensão em 134 e desaceleração antes do retorno. |
| 180–269 | Dois ciclos com dois passos cada, alternando o pé plantado. Os movimentos de balanço podem ser conferidos em 191, 213, 235 e 257. |
| 270–359 | Antecipação, expressão de surpresa em 300 e retorno à expressão fechada em 359. |

## Reprodução local

```powershell
$candidate = 'D:/Video Craft Monitor/tools/rig-batch-007/narrator-candidate'
node Production/engines/narrator-rig/render.mjs $candidate static-02
# Abra rest-light.png e rest-dark.png a 100% e confira roupa, pescoço, punhos e canos.
node Production/engines/narrator-rig/render.mjs $candidate motion-02 outputs/pilot-batch-007/static-02
```

Use nomes novos para cada tentativa. O comando de movimento confere o manifesto e os hashes das duas imagens da montagem estática vinculadas ao mesmo pacote. Ele gera quatro clipes de 90 quadros e uma compilação de 360 quadros a 30 fps, verifica os timestamps e decodifica os vídeos com FFmpeg. A folha de contato mostra a sequência. Os PNGs dos quadros 26, 134, 191 e 300 em ambos os fundos permitem examinar as junções a 100%. A saída usa renderização 2× e redução Lanczos para 1080 × 1920.

## Entrega local e bloqueio

O manifesto de execução está em `outputs/pilot-batch-007/technical-01/manifest.json`. O caminho contratado do pacote de arte foi verificado em momentos distintos e o comando de montagem estática retornou `ENOENT` para `narrator-candidate` (código 1). O registro da tentativa está em `Production/logs/diagnostics/pilot-batch-007-candidate.log`. A montagem oficial, os quatro clipes, a compilação e a inspeção das pranchas continuam pendentes. Sem quadros do personagem, o acabamento, o enquadramento e a qualidade das junções em movimento permanecem sem avaliação. A fixture temporária foi removida pelos testes.

## Testes

- `node --test Production/tests/*.test.mjs Production/characters/asset_rig/rig.test.mjs` com `VIDEO_CRAFT_AUDIO_FFMPEG` e `RIG_FFMPEG` apontados para o FFmpeg instalado. A rodada final passou 23 de 25, incluindo os 4 do rig 007. Os dois testes de áudio em `audio-batch-006.test.mjs` e `retro-audio.test.mjs` retornaram `ENOENT` para `tools/audio-batch-004/male-voices`. Evidência em `Production/logs/tests/pilot-batch-007-node-final.log`.
- Os testes do rig cobrem registro de pivôs e extensão dos membros em todos os 360 quadros, continuidade e terminais, pés plantados, expressões, contratos inválidos, travessia de caminho, hashes incorretos, composição RGBA e antialias nos dois fundos. A fixture usa formas geométricas em diretório temporário e verifica também H.264, timestamps e decodificação com um trecho técnico de três quadros.
- `tools/b6-venv/Scripts/python.exe -m unittest discover -s tests -v` a partir de `Production` com caminho absoluto da venv, e `tools/b6-venv/Scripts/python.exe -m unittest discover -s Dashboard/tests -v` na raiz, retornaram 103 antes da descoberta. O Python 3.12 base da venv não iniciou. Logs em `Production/logs/tests/pilot-batch-007-python-production.log` e `Production/logs/tests/pilot-batch-007-python-dashboard.log`.

Sem áudio integrado. O lote usa uma grade de 12 s e a demo 006 documenta 15 s. Uma revisão de sincronização depende de uma grade compatível e comprovada para o pacote de áudio.
