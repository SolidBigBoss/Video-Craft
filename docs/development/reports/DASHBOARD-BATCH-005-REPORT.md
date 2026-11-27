# DASHBOARD-BATCH-005 · QA editorial e pacote de revisão

27/11/2026 · `feature/production-review-gates` · `D:/Video Craft Monitor`

O pacote local referencia a mídia existente do piloto 004 no worktree `D:/Video Craft`. FFprobe e FFmpeg mediram e decodificaram 17 MP4. Uma conferência independente verificou os hashes de 42 itens, os encadeamentos declarados de vídeo, a grade do cue e os pares SRT/VTT. QA editorial, escuta integrada, direitos e seleção de voz EN-US permanecem pendentes.

## Entrega

- CLI read-only em `Production/quality_assurance/package.py`. A ferramenta valida o perfil do piloto 004, limita o inventário a caminhos fixos e emite JSON com resultados técnicos e pendências. O relatório tem contrato próprio e convive com o manifesto do orquestrador.
- Inventário de revisão, checklist editorial com pontos de reprodução e responsáveis, e configuração manual de exportação e MLA. [Pacote de revisão](../../../Production/quality_assurance/README.md)
- Agent Deck projeta um resumo técnico do lote 004 a partir do JSON local do Monitor e revalida hashes em `--source-root`. A projeção aceita somente os caminhos previstos e campos resumidos. Lotes anteriores continuam usando seus dados existentes. A porta 8765 ficou fora da execução deste lote.

## Medições do acervo existente

| Arquivo no piloto 004 | Resultado | SHA-256 |
| --- | --- | --- |
| `visual/wheatbelt-visual-42s.mp4` | H.264 silencioso, 42 s, 1080 × 1920, 30 fps, 1.260 quadros | `0617333cc53fc93ed79971fbc0cf421fd8a7bb271b58e761d3719ddf0e510167` |
| `integrated-review/guerra-dos-emus-pt-BR.mp4` | Faber, 42 s, AAC estéreo a 48 kHz, 10 cues equivalentes em SRT/VTT | `08978251d7b4dece3f593e23f48620a32919284e1edbf4da40c2ce6662d8c6df` |
| `integrated-review/emu-war-en-US-john.mp4` | John, 42 s, AAC estéreo a 48 kHz, 10 cues equivalentes em SRT/VTT | `4b0b5017f19c26e8f68ba5ed554007748c66e516a1a0515f5e9442077809d242` |
| `integrated-review/emu-war-en-US-norman.mp4` | Norman, 42 s, AAC estéreo a 48 kHz, 10 cues equivalentes em SRT/VTT | `0c302e7eaf5fc55b33993fa89ab7a06f65ca53c9521a3468a764b4fb0601b050` |

As três versões completas conservaram o perfil de vídeo do master. Também foram medidos seis planos fonte, dois intermediários silenciosos e cinco amostras localizadas de 6 s. O cue declarado coincidiu entre a grade visual e os manifests de integração. O SHA-256 de áudio de entrada é uma declaração dos manifests. A confirmação de sincronismo percebido depende da reprodução a 1×.

## Comandos e evidências

| Execução | Resultado observado | Evidência local em `Production/logs/` |
| --- | --- | --- |
| FFprobe 9.1, `-f mov -count_frames -show_entries … -of json`, e FFmpeg 9.1, `-xerror -f mov -i <arquivo> -map 0:v -map 0:a? -f null -`, para cada MP4 | 17/17 com código 0 em ambos. Hash conferido após decodificação | `diagnostics/dashboard-batch-005-native-probe.json` |
| `node Production/logs/diagnostics/dashboard-batch-005-verify.cjs` | 42 arquivos, 17 perfis de vídeo e três pares de legendas conferidos. O JSON para o Deck foi produzido por esta verificação local e pelos executáveis nativos | `diagnostics/dashboard-batch-005-review.json` |
| `node --test Production/tests/pilot-004.test.mjs Production/engines/huashu/test-pilot-004.mjs`, com `VIDEO_CRAFT_AUDIO_FFMPEG` apontando para FFmpeg local | 3/3, incluindo fixture de áudio, hash determinístico e rejeição de handoff alterado. As fixtures foram geradas no cache ignorado do Monitor | `tests/dashboard-batch-005-node.log` |
| `node --check Dashboard/static/dashboard.js` e `git diff --check` | Código 0 | Execução no worktree |
| Venv B6, `-m unittest discover -s Dashboard/tests -v`, e da pasta Production, `-m unittest discover -s tests -v` | Código 103 antes de iniciar a descoberta de testes. A venv depende do Python 3.12 base, cujo acesso foi negado no isolamento atual | `tests/dashboard-batch-005-dashboard.log` e `tests/dashboard-batch-005-production.log` |
| Venv B6, `-m Production.quality_assurance.package 'D:/Video Craft'` e `-m Dashboard --port 0 --source-root 'D:/Video Craft'` | Código 103 antes de importar os módulos. O smoke HTTP e o CLI Python permanecem sem execução verificada | `tests/dashboard-batch-005-validator.log` e `tests/dashboard-batch-005-http.log` |

Os testes novos cobrem hashes alterados, paths inválidos, hardlinks, manifests malformados, legendas divergentes, falha de decodificação, projeção restrita, evidência desatualizada e HTTP em loopback com porta 0. Próximo passo técnico é executá-los e rodar o CLI diretamente com Python 3.12 acessível no isolamento. Próximo passo editorial é reproduzir as três versões, decidir a voz EN-US, registrar fatos e direitos e confirmar os cues antes de gerar as saídas de publicação. O lote encerrou sem re-render do piloto, upload, commit ou push.
