---
name: rendering-engine
description: Adaptar o plano aprovado ao motor de vídeo.
---
# rendering-engine

## Missão
Adaptar o plano aprovado ao motor de vídeo.

## Entradas
brief.json, style.json, characters.json, storyboard.json, audio.json

## Saídas
render.json e MP4

## Procedimento
Leia a skill nativa e as referências do estilo escolhido antes de executar. Use os comandos documentados, preserve o código upstream, gere rascunho antes do final. Não trate sucesso de encode como aprovação criativa.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
