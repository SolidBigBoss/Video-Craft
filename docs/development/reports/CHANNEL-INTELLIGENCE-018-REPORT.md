# VC-018-INTEL · 2026-12-02

A skill `channel-intelligence`, o modelo e o schema JSON v1 documentam a comparação de 3 a 5 canais por nicho. O relatório inclui amostras recentes e de destaque, fontes datadas, normalização por idade e mediana recente, hipóteses e experimentos originais. A integração ao brief editorial está em `Production/README.md`.

## Evidência

Node v24.22.3 e Ajv 8 local já disponível. O teste passou 8/8, incluindo a fixture sintética com conferência de métricas e URLs de evidência, e sete casos inválidos.

```powershell
$env:VC_SCENE_AJV_ROOT = (Resolve-Path 'Production/logs/tests/engine-010-deps/node_modules/ajv').Path
node --test Production/tests/channel-intelligence-018.test.mjs
```

Log local em `Production/logs/tests/channel-intelligence-018.log`. A suíte global ficou fora do escopo aprovado.

## Limites e retomada

A fixture usa URLs reservadas e números fictícios. Para o primeiro benchmark observado, revisar a política de coleta e a arquitetura do agente, autorizar a pesquisa e usar o modelo por plataforma e formato. Datas de calendário, unicidade de URLs, cálculos e referências cruzadas exigem revisão semântica do relatório. O teste confere a consistência dos exemplos de métricas e evidências na fixture.
