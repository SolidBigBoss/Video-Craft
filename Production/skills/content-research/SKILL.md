---
name: content-research
description: Pesquisar e verificar fatos para vídeos.
---
# content-research

## Missão
Pesquisar e verificar fatos para vídeos.

## Entradas
brief.json

## Saídas
research.json

## Procedimento
Registre cada afirmação com fonte, URL, data e grau de confiança. Diferencie fatos, hipóteses e dramatizações. Não invente fontes. Sinalize conflitos e bloqueie afirmações centrais não verificadas.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
