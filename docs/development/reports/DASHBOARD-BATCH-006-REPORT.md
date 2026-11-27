# 2026-11-27 · ART-BATCH-006

O importador, o contrato de máscaras e o verificador estão em `Production/characters/asset_rig`, na branch `feature/narrator-art-rig`. O fluxo local usa Node.js 24.22.3 e o FFmpeg 9.1 instalado. O guia descreve as máscaras manuais, os pivôs, a comparação da identidade e o recibo de revisão vinculado ao manifesto. [Guia do pipeline](../../../Production/characters/asset_rig/README.md)

O caminho aprovado para a prancha, `D:/Video Craft/Production/characters/references/narrator-v1.png`, retornou `ENOENT` no próprio importador. O modelo textual oficial foi lido. A separação artística de cabeça, cabelo, olhos, nariz, boca, torso, luvas e botas, a cobertura de vistas e expressões e a aprovação visual do rig estão pendentes. Assim que a prancha exata estiver disponível, use o comando oficial do guia com a seleção manual. Partes ocluídas, pivôs e visemas precisam de revisão humana antes de liberar o rig à engenharia.

## Artefato local para testar

- Diretório `tools/rig-batch-006/fixture-86825ac26885/`, com `manifest.json`, `contact.png` e `sprites/fixture-mouth.png`.
- Entradas `tools/rig-batch-006/fixture-inputs-BF37ke/`, com `selection.json`, `synthetic-source.png` e `masks/fixture-mouth.png`. A fonte de 6 × 4 é um bloco de cor sintético. A folha de contato foi aberta e inspecionada como demonstração da composição do alpha.
- Manifesto verificado com SHA-256 `49131a1dcd268a259c063eb8e49bee4c5e45ce3f26b5d1bb93716d38a38b9ddd`. O único sprite de 3 × 3 tem quatro pixels visíveis, quatro translúcidos e quatro de contorno. O PNG e a folha de contato carregam hashes próprios no manifesto.

```powershell
$env:RIG_FFMPEG = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$sample = 'tools/rig-batch-006/fixture-inputs-BF37ke'
node Production/characters/asset_rig/rig.mjs verify fixture-86825ac26885 "$sample/selection.json" "$sample/synthetic-source.png"
```

## Testes e evidências

- `node --test Production/characters/asset_rig/rig.test.mjs` passou 5/5 após as últimas mudanças. Cobriu reprodução determinística, RGB/alpha, metadados, hashes, entradas inválidas, traversal, arquivo alterado e recibo indevido. Consulte `Production/logs/tests/art-batch-006-rig-final.log`. A chamada oficial retornou 1 por fonte ausente. Consulte `Production/logs/tests/art-batch-006-official.log`.
- `node --test Production/tests/*.test.mjs Production/characters/asset_rig/rig.test.mjs`, com `VIDEO_CRAFT_AUDIO_FFMPEG` e `RIG_FFMPEG`, teve 11 aprovados e 2 falhas antes da última rodada focada. A integração FFmpeg do piloto 004 passou. A integração retro-audio parou por ausência de `tools/audio-batch-004/male-voices`. O smoke Rubber Hose parou por ausência de FFmpeg no caminho fixo `tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe` dentro do Monitor. Consulte `Production/logs/tests/art-batch-006-node-configured.log`.
- As descobertas `python -m unittest discover -s Production/tests` e `python -m unittest discover -s Dashboard/tests`, via `D:/Video Craft/tools/b6-venv/Scripts/python.exe`, retornaram 103 antes de rodar testes. O Python 3.12 referenciado pela venv está ausente. Consulte `Production/logs/tests/art-batch-006-python.log`.

O pacote e os logs ficaram no worktree local, em diretórios ignorados. O handoff está especificado no manifesto. O código de integração das engines, localização, orchestrator e Dashboard ficou fora do lote.
