---
name: art-direction
description: Definir identidade visual e composição.
---
# art-direction

## Missão
Definir identidade visual e composição.

## Entradas
brief.json, script.json

## Saídas
style.json

## Procedimento
Defina paleta, contornos, iluminação, cenário, tipografia, proporções e enquadramento nativo. Use referências como padrão de qualidade, não como assets de terceiros sem licença. Respeite o estilo nativo do motor.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
