# Ciclo 010 · Arquitetura e integração editorial

**2026-11-29 · `feature/scene-production-010` · base `ee8f04f`**

- [Gerador e CLI](../../../Production/orchestrator/editorial-timeline.mjs), [contrato de handoff](../../../Production/orchestrator/EDITORIAL-TIMELINE.md) e [testes](../../../Production/tests/editorial-timeline-010.test.mjs).
- [Storyboard de exemplo](../../../Production/orchestrator/fixtures/emus-editorial.json) e [preparação dos assets técnicos](../../../Production/orchestrator/fixtures/emus-editorial-assets.mjs).

O sidecar `editorial-1` usa JSON Schema 2020-12 com as definições compartilhadas de v1. A CLI mede o WAV PCM16 e converte os limites em amostras para a grade racional de quadros. Ela aplica o validador existente antes de gravar a saída. A validação cobre IDs, continuidade, referências, capacidades declaradas, contenção e SHA-256. A definição dos perfis, a checagem de suas capacidades no motor e a decodificação de mídia secundária cabem ao consumidor. O fluxo 0.2 mantém seu manifesto, texto livre, fingerprints e histórico. `fromStage02` continua disponível para importar metadados validados de mídia existente.

## Evidências locais

| Execução | Resultado | Registro em `Production/logs/tests/` |
|---|---|---|
| CLI `generate` e `validate`, com FFprobe independente no WAV | 210 quadros a 30 fps, corte no quadro 105. FFprobe leu PCM16 a 8 kHz, 56.000 amostras e 7,000 s. Timeline em rascunho. | `engine-010-emus.log`, `engine-010-emus/timeline.json` |
| Node focado em 009 e 010 | 15 de 15, sem pulos. | `engine-010-node-targeted.log` |
| Primeira execução completa do Node | 70 aprovados, uma falha, zero pulos. O teste legado do rig chama `ffmpeg` por nome e saiu com `ENOENT`. | `engine-010-node-full.log` |
| Node completo com `PATH` corrigido | 75 de 75, sem pulos, em 78,033 s. O arquivo de teste do rig executou cinco casos após encontrar o FFmpeg. | `engine-010-node-full-configured.log` |
| Python de produção | Código 103 antes da descoberta. O executável base Python 3.12 referenciado pela venv está indisponível nesta sessão isolada. | `engine-010-python-production.log` |

O SHA-256 da timeline gerada foi `97944395bf79c62182ebcbac90bd44c0d3dc1afafde698e267bc3058b30bbfcc`. O WAV contém silêncio técnico. Os PNGs são formas do benchmark 009 e o texto segue o tratamento editorial local 003. Playback, avaliação visual e revisão editorial continuam pendentes.

## Reprodução

O teste focado foi executado com Node 24.22.3 e Ajv 8.20.0. A árvore `tools/vc009-suite` tinha os insumos legados e o FFmpeg, mas não a distribuição do Ajv. Foram usadas as cópias locais dos tarballs do cache npm, extraídas em `Production/logs/tests/engine-010-deps/node_modules`. Além de Ajv, foram extraídos `fast-deep-equal@3.1.3`, `fast-uri@3.1.9`, `json-schema-traverse@1.0.0` e `require-from-string@2.0.2`. A leitura do cache foi offline e a extração foi local.

```powershell
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
node --test --test-reporter=tap Production/tests/editorial-timeline-010.test.mjs Production/tests/scene-timeline-009.test.mjs
Push-Location Production
& ../tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v
Pop-Location
```

A suíte completa foi configurada em `Production/logs/tests/engine-010-suite` com cópias dos arquivos rastreados de `Production` e `Dashboard`, dos quatro arquivos novos de execução/teste do ciclo 010, da pasta `tools` do espelho 009 e de seu `Production/characters/references/narrator-v1.png`. Rode da raiz dessa cópia, pois alguns testes legados resolvem os insumos a partir do diretório de trabalho. O candidato 007 foi lido pelo caminho absoluto no worktree irmão atual. A correção para o rig legado foi antepor o diretório do FFmpeg local ao `PATH` do processo, além das variáveis usadas pelos outros testes.

```powershell
$repo = (Get-Location).Path
$suite = Join-Path $repo 'Production/logs/tests/engine-010-suite'
$bin = Join-Path $suite 'tools/ffmpeg-9.1-essentials_build/bin'
$env:Path = "$bin;$env:Path"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $bin 'ffmpeg.exe'
$env:VC_ART_007_FFMPEG = $env:VIDEO_CRAFT_AUDIO_FFMPEG
$env:VC_ART_008_FFMPEG = $env:VIDEO_CRAFT_AUDIO_FFMPEG
$env:VC_ART_007_SOURCE = Join-Path $suite 'Production/characters/references/narrator-v1.png'
$env:VC_ART_007_CANDIDATE = (Resolve-Path '../Video Craft Monitor/tools/rig-batch-007/narrator-candidate').Path
Push-Location $suite
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
node --test --test-reporter=tap --test-concurrency=2 @tests
Pop-Location
```

## Próxima execução

Substituir os placeholders por arte registrada e um WAV medido, preservando os IDs lógicos. Atualizar origem, licença, SHA-256 e revisão, revisar os cortes e gerar a timeline para o consumidor resolver os perfis. Com Python 3.12 disponível no ambiente isolado, repetir a suíte Python para verificar a integração legada.

**Marco 2026-11-29** — Ponte editorial v1 validada com fixture de 7 s e regressões de esquema, tempo, dependências, integridade e CLI. Revisão de mídia aguarda ativos reais e playback.
