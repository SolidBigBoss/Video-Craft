---
name: publishing
description: Preparar metadados e pacote de publicação.
---
# publishing

## Missão
Preparar metadados e pacote de publicação.

## Entradas
brief.json, research.json, script.json, qa.json, render.json

## Saídas
publishing.json

## Procedimento
Crie títulos, descrição, hashtags e proposta de thumbnail sem enganar. Não publique automaticamente. Só marque pronto se QA aprovado; inclua atribuições e fontes quando pertinentes.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
