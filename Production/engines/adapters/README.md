
# Adaptadores de cena

Um adaptador declara `capabilities` e oferece estas operações:

| Operação | Evidência esperada |
|---|---|
| `validate(document, episodeRoot)` | Capacidades pedidas e aceitas, referências e arquivos verificados. |
| `compile(document, episodeRoot, outputDir)` | Projeto compilado para um novo diretório, com hashes relativos e parâmetros esperados. |
| `preview(document, episodeRoot, outputDir)` | Artefato de prévia ou bloqueio explícito. |
| `render(document, episodeRoot, outputDir)` | Mídia renderizada ou bloqueio explícito. |
| `inspect(artifactDir)` | Evidência do artefato disponível. Arquivos compilados admitem conferência de hashes. Mídia admite inspeção de dimensões, taxa, quadros e decodificação. |

As respostas contêm `adapter`, `operation`, `status`, `artifacts` (caminho relativo e SHA-256), `logs` (mensagens públicas curtas) e `evidence`. Os estados de sucesso progridem por operação (`validated`, `compiled`, `previewed`, `rendered`, `inspected`). `blocked` descreve uma capacidade ou runtime indisponível. Entradas inválidas lançam erro ou retornam saída CLI diferente de zero. Aprovação editorial permanece com QA.

`hyperframes.mjs` compila composições estáticas temporizadas em HTML local para a sintaxe documentada na v0.9.94. O pacote tem assets renomeados por ID, texto escapado, mídia local, cortes e câmera estática por tomada. Ações são rejeitadas por capacidade. A renderização e a prévia retornam bloqueio explícito até que haja um runtime local auditado. Tenha o diretório pai do destino preparado antes de compilar. Os nomes de pasta abaixo são exemplos, cada execução requer um destino novo.

```powershell
# Use Ajv 8 já disponível no Node ou informe a raiz absoluta do pacote local.
$env:VC_SCENE_AJV_ROOT = '<raiz-local-do-ajv>'
$fixtures = 'Production/contracts/fixtures/benchmark'
New-Item -ItemType Directory -Force tools/engine-batch-009 | Out-Null
node Production/engines/adapters/hyperframes.mjs compile "$fixtures/paper-and-ink.json" $fixtures tools/engine-batch-009/paper-run
node Production/engines/adapters/benchmark-008.mjs inspect tools/engine-batch-009/baseline-008/preview-pt-BR.mp4
```
