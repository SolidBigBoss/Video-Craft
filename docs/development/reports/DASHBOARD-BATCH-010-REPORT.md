# Dashboard e QA comercial · lote 010

2026-11-29 · `feature/commercial-qa-010` · base `ee8f04f`

## Entrega

- Agent Deck usa os cinco papéis do registro existente e correlaciona execução, tarefa do launcher e relatório por agente e lote. A exceção histórica “Arte e rigging” do cartão Dashboard fica restrita ao lote 003. O resumo atual conta ativos observados, finalizados (inclui falhas) e execuções sem confirmação. Estado editorial, disponibilidade de relatório e resultado do processo permanecem visíveis separadamente.
- `Production/quality_assurance/commercial.py` implementa o gate v1. A avaliação usa os estados e hashes da leitura normal do pipeline, a lista canônica de etapas do orquestrador e as proteções de caminho e JSON da revisão de pacote. Cada domínio tem checks obrigatórios. A nota exige média ponderada de pelo menos 8,5 e piso 7 por dimensão. A autorização humana depende do SHA-256 exato do manifesto comercial, que referencia a revisão atual e vincula os quatro relatórios de evidência.
- `GET /api/status` inclui `episode.commercial_gate` quando o briefing é legível. O painel mostra estado, nota, vereditos por domínio e motivos de bloqueio. A projeção contém metadados limitados. O gate roda em leitura, sem promoção de etapas de produção ou publicação. CSP e histórico de lotes seguem o fluxo existente.
- As fixtures de QA ficam em diretórios temporários. Os testes cobrem aprovação e rejeição, ausência de evidência, limites e tipos da rubric, hashes divergentes, mudança no render, manifesto inválido, tentativa de caminho arbitrário e correlação dos cinco agentes. A documentação do formato fica em `Production/quality_assurance/README.md`.

## Evidência de execução

Comandos executados no worktree Monitor, em PowerShell, com ferramentas existentes.

| Comando | Resultado observado |
|---|---|
| `node --check Dashboard/static/dashboard.js` | Código 0. |
| `node --test Dashboard/tests/agent_status.test.cjs` | 8 testes passaram, 0 falharam. Inclui contagem dos cinco papéis, rótulo histórico, correlação de tarefa e nota com autorização pendente. |
| `& '../Video Craft/tools/b6-venv/Scripts/python.exe' -B -m unittest discover -s Dashboard/tests -v` | Código 103 antes da descoberta. O executável Python 3.12 base da venv está indisponível na sessão isolada. |
| `& '../Video Craft/tools/piper-venv/Scripts/python.exe' -B -m unittest discover -s Production/tests -v` | Mesmo erro e código 103 antes da descoberta. Nenhum teste Python teve resultado verificável nesta sessão. |
| `node Dashboard/tests/smoke_browser.cjs '../Video Craft/tools/b6-venv/Scripts/python.exe' 'C:/Program Files/Google/Chrome/Application/chrome.exe'` | Código 1. O servidor encerrou com 103 antes de ouvir. |
| `node Dashboard/tests/smoke_browser.cjs --fixture 'C:/Program Files/Google/Chrome/Application/chrome.exe'` | O servidor fixture respondeu HTTP 200 em loopback. O Chromium iniciou a navegação com diagnóstico de GPU e restrição de acesso ou sandbox. A chamada CDP `Runtime.evaluate` expirou e o teste saiu com código 1. |
| `git diff --check` | Código 0. |

A tentativa de salvar a saída em `Production/logs/tests/dashboard-batch-010-*.log` recebeu acesso negado. Os resultados acima vêm das execuções repetidas com captura direta.

## Limites e próximo passo

Os resultados técnicos, revisão factual, direitos, escuta e reprodução em celular dependem das evidências preenchidas pelos revisores. O gate verifica a estrutura, a correspondência de versão e as decisões registradas. A identidade humana é declarada no registro local. O lote não produziu mídia e não há aceite real de episódio associado a estas fixtures.

No ambiente autorizado com Python 3.12 acessível, executar novamente as duas suítes e o smoke HTTP/Chromium e salvar os logs no diretório previsto. Para a primeira revisão comercial real, reunir as evidências do episódio com o pipeline pronto, registrar o manifesto da revisão e submeter o conjunto à revisão humana independente. O Agent Deck lê os relatórios da raiz configurada do coordenador, com fallback histórico do próprio Monitor para Dashboard. A correlação com relatórios dos worktrees irmãos depende da consolidação nessa raiz.

Marco de 2026-11-29. Gate comercial v1 e observabilidade dos cinco papéis disponíveis para revisão local. O checkout ficou na branch do lote, sem commit, push ou publicação.
