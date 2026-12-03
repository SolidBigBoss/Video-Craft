# Video Craft

**Português (Brasil)** · [English](README.en.md)

O Video Craft é um estúdio local e modular de produção audiovisual. O projeto organiza pesquisa, roteiro, arte, áudio, renderização e controle de qualidade em etapas com entradas versionadas e entregas verificáveis. O objetivo é reutilizar essas etapas em canais, formatos, estilos e idiomas diferentes.

## Estado atual

O Studio está em desenvolvimento. O pipeline já exporta e verifica candidatos a episódio a partir de uma timeline e de mídias locais. Há um painel local, um molde de personagens rubber hose e uma prova curta que compara o mesmo corte com e sem reações de plateia. A geração de cenários por camadas e o fluxo de autoria completo ainda estão em desenvolvimento. A Guerra dos Emus é material experimental.

| Área | Onde encontrar |
| --- | --- |
| Orquestração, mapas de cena e contratos | [Production](Production/README.md) |
| Pesquisa e outras especializações | [Skills](Production/skills/) |
| Personagens e variações | [Molde de personagens](Production/characters/character_factory/README.md) |
| Render e verificação | [Pipeline de episódios](docs/development/reports/DEVELOPMENT-BATCH-017-REPORT.md) |
| Prova do canal de conhecimento | [Despertador](Production/proofs/despertador/) |
| Planejamento e trabalhos em andamento | [Roadmap](docs/development/roadmap.json) · [Histórico de desenvolvimento](DEVELOPMENT.md) |

## Começar

O orquestrador e o Agent Deck usam Python 3.12. Os módulos de arte e render usam Node.js. A renderização de mídia usa ferramentas locais como FFmpeg, FFprobe e, conforme a etapa, Sharp ou Piper. Consulte os requisitos de cada prova. Ferramentas instaladas, credenciais, modelos de voz, mídias geradas e episódios locais ficam fora do repositório.

Na raiz do projeto, em PowerShell:

```powershell
py -3.12 -B -m Dashboard --source-root "$PWD"
node --test Production/characters/character_factory/factory.test.mjs
node --test Production/proofs/despertador/v3/contact.test.mjs
```

O painel fica em <http://127.0.0.1:8765/>. Para reproduzir um render, consulte os [comandos do pipeline](docs/development/reports/DEVELOPMENT-BATCH-017-REPORT.md). Candidatos exportados passam por revisão editorial e técnica antes da publicação.
