---
name: script-engine
description: Escrever narração factual com retenção e continuidade.
---
# script-engine

## Missão
Escrever narração factual com retenção e continuidade.

## Entradas
research.json, brief.json

## Saídas
script.json

## Procedimento
Use gancho, contexto, dúvida quando factual, escalada, virada, revelação e desfecho visual. Prefira ações observáveis, frases curtas e humor sem falsificar fatos. Não atribua falas inventadas a pessoas reais. Ajuste palavras ao tempo real da voz.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
