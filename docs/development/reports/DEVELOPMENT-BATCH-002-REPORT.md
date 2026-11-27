# Batch 002 · VC-001 a VC-004

## 2026-11-26 · Estabilização e amostra local

Trabalho no worktree principal, em `feature/production-stabilization`, disponível para revisão. O Batch 001 permanece registrado em `DEVELOPMENT.md`.

### VC-001 · Contratos e pesquisa

- `orchestrator.main migrate-research` aceita a pesquisa legada pronta com texto e hashes do brief atual. Copia o texto integral para `deliverable.findings`, preserva campos e observações e arquiva os bytes originais antes de publicar a revisão 0.2 local. A operação é idempotente e recusa pesquisa com hashes divergentes.
- No episódio `canal-historia/guerra-dos-emus`, a pesquisa ficou `ready`. Seu arquivo histórico `manifest-history/research-88dfce479a9ada04494ab1e4ce92cb7888583d9cb05b58ab59541737ed6ef9e5.json` teve SHA-256 conferido. As três fontes, seus resumos, ressalvas de confiança e a anotação sobre consulta indireta vieram do material existente.
- O [roteiro manual em inglês](../../../Production/engines/huashu/emu-script-draft.json) foi submetido como `draft`. O brief real continua `pt-BR` e os estágios dependentes estão `waiting`.
- O runner valida configuração antes da execução e aceita tokens explícitos para o Python atual e os adaptadores do repositório. Listas de argumentos literais continuam aceitas. O smoke Codex usa apenas uma fixture sintética em diretório temporário, passa pelo runner e confere os termos em UTF-8. O coordenador pode executá-lo em sessão autônoma autorizada, a partir de `Production`:

  ```powershell
  & '..\tools\b6-venv\Scripts\python.exe' -m orchestrator.codex_smoke --execute-authorized-standalone
  ```

- Limites revisados do contrato 0.2. A verificação padrão de vídeo cobre caminho, extensão, tamanho e hash. O adaptador do estudo acrescenta verificação de decodificação. A declaração manual de QA vincula a avaliação ao hash atual e depende de inspeção humana independente. As escritas de manifesto são atômicas por arquivo. Rodadas simultâneas no mesmo episódio continuam fora deste fluxo.

### VC-002 · Stickman B6

A chamada nativa `scripts/autopilot.mjs workflow --style B6 --ratio 9:16` retornou o fluxo de produção e aprovação. Foram consultados o `SKILL.md` e a referência instalada `b6-installed-production.md`. O workflow identifica Eiffel V44 portrait como referência primária e requer as 35 verificações da amostra.

Foi criada `tools/b6-venv` com o Python 3.12 local e instalados wheels do PyPI oficial em venv isolada. A execução do Python base exigiu o mecanismo de aprovação do ambiente.

| Pacote | Versão | Licença indicada pelo wheel |
| --- | --- | --- |
| Pillow | 11.3.0 | MIT-CMU |
| opencv-python-headless | 4.12.0.88 | Apache 2.0 |
| NumPy | 2.2.6 | BSD, com avisos de componentes no wheel |

`python -m engines.diagnostics --probe`, usando a nova venv a partir de `Production`, devolveu código 0 e todas as verificações verdadeiras para Stickman B6 e Huashu. Os pontos de entrada reais são `Stickman-Video-Director/stickman-video-director-main/skills/directing-stickman-videos/scripts/autopilot.mjs` e `Huashu-Motion/huashu-motion-main/cli/om.js`, executados com o Node de `tools/node-v26.13.1-win-x64`. O FFmpeg e o FFprobe vêm de `tools/ffmpeg-9.1-essentials_build/bin`.

O `init --style B6 --ratio 9:16` criou `outputs/stickman-b6-portrait` no episódio. O SHA-256 da cópia de Eiffel V44 corresponde ao `quality-target.json` (`b0047f5889a7ca1fd47097d8c8b3db054ef412e2f4a7297d3fe04fc1083e5d79`). O `run.py validate … --ratio 9:16` devolveu código 1 e apontou a ausência de história, arte, cenas nativas e áudio autorados. O pacote executável está disponível. O caminho de produção B6 ainda precisa de pinturas próprias, bindings calibrados, voz aprovada e captions alinhadas. O estudo mudo seguiu pelo Huashu.

### VC-003 · Tratamento e adaptador

O [tratamento de 42 segundos](../../../Production/engines/huashu/emu-treatment.md) contém narração de referência, gancho, composição vertical por plano e marcações para futura edição de áudio. O master previsto é 1080×1920 a 30 fps, com legendas externas. O crédito nativo do Huashu permanece no estudo interno.

O adaptador `Production/engines/huashu_sample.py` prepara a composição original em diretório novo. Usa GSAP e o runtime local do Huashu para renderizar por Chrome e FFmpeg. Verifica o MP4 com FFprobe, calcula SHA-256 e grava o argv exato quando executado com `--sample`. A configuração do runner envia o MP4 como asset `video` com status `draft` e usa as dependências normais do estágio. A interface e os comandos estão no [README do adaptador](../../../Production/engines/huashu/README.md).

### VC-004 · Evidência da amostra

Diretório base local de evidência: `Production/channels/canal-historia/episodes/guerra-dos-emus/outputs`.

A primeira versão, `huashu-sample-01/assets/wheatbelt-sample.mp4`, teve 6,000 s e 180 quadros decodificados, 1080×1920, 30 fps, H.264 e ausência de trilha de áudio. SHA-256 `71d624ff990be35ee6c3542558ffb11ce2ad7b8ba7fa18ad86fcb2b2adc55dff`. A folha de contato foi inspecionada. O Huashu apontou abertura plana e movimento médio baixo. Essa edição foi preservada para comparação.

A revisão da abertura introduziu close, plano geral e acompanhamento lateral. A execução em `huashu-sample-02` com dois workers saiu com código 1 após `Page.captureScreenshot timed out after 30000 ms`. Em `huashu-sample-03`, um único worker chegou a 150/180 quadros no log e atingiu o antigo limite do subprocesso, de 240 s. Os logs foram preservados. O adaptador usa um worker de captura e permite até 420 s para a etapa de codificação.

Comandos da rodada de correção a partir da raiz:

```powershell
$project = 'Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/huashu-sample-04'
& .\tools\b6-venv\Scripts\python.exe Production/engines/huashu_sample.py --sample $project
$env:PATH = "$PWD\tools\ffmpeg-9.1-essentials_build\bin;$env:PATH"
& .\tools\node-v26.13.1-win-x64\node.exe Huashu-Motion/huashu-motion-main/cli/om.js qa "$project/assets/wheatbelt-sample.mp4" --sheet 2
```

A rodada `huashu-sample-04` terminou com código 0. A [amostra local](../../../Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/huashu-sample-04/assets/wheatbelt-sample.mp4) é H.264, 1080×1920, 30 fps, 6,000 s, 180 quadros decodificados e um único stream de vídeo. SHA-256 `6e5f62577e3ae781d4847c3b5a46f6a75e92eccf5d2c23ea1f644d3b17162016`. No diretório do estudo, `ffprobe.json` contém a sonda completa, `sample-evidence.json` contém o argv e o hash, e `qa.log` contém a análise automatizada.

`om check` reportou zero erros e um aviso de ausência de mídia importada, coerente com a composição autoral em canvas. `om qa` identificou dois cortes (1,20 e 3,27 s) e nenhuma troca isolada de quadro ou trecho imóvel de um segundo. A série de movimento por segundo foi 2,5 · 1,3 · 0,8 · 5,2 · 4,8 · 1,7. Os alertas de ritmo da primeira versão desapareceram. Inspecionei a folha de contato em `assets/sheets/wheatbelt-sample-sheet1.jpg` e confirmei as três composições. Reprodução independente e QA editorial permanecem pendentes. O render completo e a publicação continuam sujeitos aos gates.

### Testes

Comandos da validação a partir de `Production`:

```powershell
$env:PYTHONUTF8 = '1'
$env:PYTHONDONTWRITEBYTECODE = '1'
& '..\tools\b6-venv\Scripts\python.exe' -m unittest discover -s tests -v
& '..\tools\b6-venv\Scripts\python.exe' -m engines.diagnostics --probe
& '..\tools\b6-venv\Scripts\python.exe' -m orchestrator.main status canal-historia guerra-dos-emus
```

Novos testes cobrem migração e arquivo byte a byte, recusa de pesquisa stale, propagação do estado stale, resolução e validação de argv, rejeição de áudio ou quadros ausentes no estudo e validação do handoff em draft. A chamada real ao motor segue a via standalone. O teste da integração do handoff usa uma fixture. A suíte existente cobre UTF-8, retries, falhas, eventos de monitoramento, caminho de assets, stale e protocolo Codex simulado. O smoke Piper opt-in ficou fora desta rodada de áudio.

A execução final teve 20 testes descobertos, 19 aprovados e um pulado em 2,919 s. `git diff --check` terminou com código 0. `orchestrator.codex_smoke --help` confirmou a interface do comando. O Codex real ficou para o coordenador.

### Próximos passos

1. O coordenador executa o smoke Codex real apenas no contexto autônomo autorizado.
2. Revisar a amostra em reprodução independente a 1×. Resolver as observações antes de usá-la como evidência editorial.
3. Para o B6, preparar arte original e bindings da cena, selecionar o áudio comercial aprovado, alinhar os cues, executar preflight e renderizar apenas a prévia nativa. Gerar o `review-pack` e inspecionar o MP4 e a referência antes de registrar a aprovação real com `approve`. O render completo depende dessa aprovação.

Depois de autorar o projeto B6, o comando nativo da prévia a partir da raiz é:

```powershell
$p = 'Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/stickman-b6-portrait'
$env:PATH = "$PWD\tools\ffmpeg-9.1-essentials_build\bin;$env:PATH"
& .\tools\b6-venv\Scripts\python.exe "$p/run.py" preview $p --ratio '9:16' --trusted-code --start 0 --seconds 6 --output outputs/preview-01
```
