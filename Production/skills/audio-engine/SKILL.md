---
name: audio-engine
description: Produzir narração, música, efeitos e sincronização para os idiomas solicitados.
---
# audio-engine

## Missão
Produzir narração, música, efeitos e sincronização.

## Entradas
script.json, brief.json, storyboard.json preliminar quando disponível

## Saídas
audio.json e arquivos de áudio

## Procedimento
Adapte a fala idiomaticamente por locale e mantenha identidade vocal consistente. Meça cada take antes de congelar o timing. Separe voz, música, ambiente e efeitos. Confira pronúncia, prosódia, inteligibilidade e clipping em escuta e registre os direitos. Entregue cues de boca e legendas separadamente quando solicitados. Leia [alinhamento portátil](../../localization/portable_alignment/README.md) quando precisar importar visemas. Consulte o [perfil de voz](../profiles.md) quando selecionado.

## Contrato
Leia apenas os artefatos necessários do episódio e as regras compartilhadas. Escreva somente os entregáveis da sua camada na pasta do episódio; não sobrescreva entregáveis de outros agentes. Preserve o manifesto v0.2 e os campos informados pelo orquestrador. Use caminhos de assets relativos ao episódio na entrega e inclua os hashes previstos no contrato. Status: draft, ready, needs-repair, blocked. Use ready somente com os entregáveis reais e as verificações exigidas pela etapa. Devolva bloqueios ao orquestrador.
