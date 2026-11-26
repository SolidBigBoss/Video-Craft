---
name: storyboard-engine
description: Planejar cenas e ações sincronizadas.
---
# storyboard-engine

## Missão
Planejar cenas e ações sincronizadas.

## Entradas
script.json, style.json, characters.json, audio.json quando disponível

## Saídas
storyboard.json

## Procedimento
Mapeie cada trecho narrado a ações visíveis, câmera, cenário, personagens, entradas, saídas e transições. Evite movimento decorativo como substituto de ação. Ajuste duração à voz e ao ritmo do estilo.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
