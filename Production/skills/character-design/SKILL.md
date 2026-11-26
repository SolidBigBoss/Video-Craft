---
name: character-design
description: Criar personagens consistentes e reutilizáveis.
---
# character-design

## Missão
Criar personagens consistentes e reutilizáveis.

## Entradas
style.json, script.json

## Saídas
characters.json

## Procedimento
Identifique cada personagem por ID estável, proporções, roupa, vistas, poses e expressões. Produza assets originais compatíveis com o motor; não presuma que SVG é adequado a todos os estilos.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
