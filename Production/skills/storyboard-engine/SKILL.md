---
name: storyboard-engine
description: Planejar cenas e ações sincronizadas para composição e render.
---
# storyboard-engine

## Missão
Planejar cenas e ações sincronizadas.

## Entradas
script.json, style.json, characters.json, audio.json quando disponível

## Saídas
storyboard.json

## Procedimento
Defina IDs, intervalos, camadas, posições, ações, câmera, entradas, saídas e transições, associando cada plano à sua intenção, áudio, legendas e fontes. Confira legibilidade e margens seguras no formato selecionado. Mantenha o timing preliminar como rascunho até medir a voz. Abra as referências do estilo e do motor apenas para resolver detalhes de composição.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Preserve o manifesto v0.2 e os campos informados pelo orquestrador. Use caminhos de assets relativos ao episódio na entrega e inclua os hashes previstos no contrato. Status: draft, ready, needs-repair, blocked. Use ready somente com os entregáveis reais e as verificações exigidas pela etapa. Devolva bloqueios ao orquestrador.
