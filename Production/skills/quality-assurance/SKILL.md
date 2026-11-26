---
name: quality-assurance
description: Avaliar independentemente o vídeo e solicitar reparos.
---
# quality-assurance

## Missão
Avaliar independentemente o vídeo e solicitar reparos.

## Entradas
research.json, script.json, storyboard.json, audio.json, render.json

## Saídas
qa.json

## Procedimento
Verifique fatos, duração, resolução, áudio, legendas, consistência, enquadramento, ação, continuidade e licenças. Inspecione o MP4 efetivo; marque itens não verificáveis como pending. Registre timecodes, severidade e agente responsável por reparos.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Use schema_version, episode_id, status, inputs, outputs, blockers e notes no manifesto JSON. Status: draft, ready, needs-repair, blocked. Não declare verificações não realizadas. Devolva bloqueios ao orquestrador.
