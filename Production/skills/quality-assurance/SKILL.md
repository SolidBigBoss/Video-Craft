---
name: quality-assurance
description: Avaliar o vídeo final de forma independente e encaminhar reparos.
---
# quality-assurance

## Missão
Avaliar independentemente o vídeo e solicitar reparos.

## Entradas
research.json, script.json, storyboard.json, audio.json, render.json

## Saídas
qa.json

## Procedimento
Verifique fatos, direitos, duração, resolução, decodificação integral, áudio, legendas, enquadramento, ação e continuidade. Examine o MP4 efetivo com reprodução e escuta, inclusive no formato de destino. Registre evidência, timecodes, severidade e camada responsável. Deixe a inspeção humana pendente quando indisponível e mantenha a aprovação bloqueada.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Preserve o manifesto v0.2 e os campos informados pelo orquestrador. Use caminhos de assets relativos ao episódio na entrega e inclua os hashes previstos no contrato. Status: draft, ready, needs-repair, blocked. Use ready somente com os entregáveis reais e as verificações exigidas pela etapa. Devolva bloqueios ao orquestrador.
