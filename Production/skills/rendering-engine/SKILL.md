---
name: rendering-engine
description: Compor e renderizar o plano aprovado com o motor selecionado.
---
# rendering-engine

## Missão
Adaptar o plano aprovado ao motor de vídeo.

## Entradas
brief.json, style.json, characters.json, storyboard.json, audio.json

## Saídas
render.json e MP4

## Procedimento
Valide assets, fontes, faixas, enquadramento e timeline antes do render. Consulte o adaptador selecionado e preserve upstream. Gere rascunho, verifique quadros críticos e valide o export completo. Para composição por timeline, use as [práticas de verificação](references/composition.md), incluindo consistência do mesmo instante após saltos quando o motor oferecer busca temporal. Encaminhe o MP4 ao QA.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Preserve o manifesto v0.2 e os campos informados pelo orquestrador. Use caminhos de assets relativos ao episódio na entrega e inclua os hashes previstos no contrato. Status: draft, ready, needs-repair, blocked. Use ready somente com os entregáveis reais e as verificações exigidas pela etapa. Devolva bloqueios ao orquestrador.
