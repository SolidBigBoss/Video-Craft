# Agent Deck · ciclo 009

**2026-11-29** · Implementação local na branch `feature/development-visibility`, base `759a73b`. Revisão de integração pendente pelos bloqueios de ambiente descritos abaixo.

## Entregas

| Arquivos | Alteração |
| --- | --- |
| `Dashboard/planning.py`, `Dashboard/__main__.py` | `GET` e `HEAD /api/planning` leem dois caminhos fixos sob `--source-root`. As validações cobrem UTF-8, chaves duplicadas, esquema v1, tipos, IDs, datas, listas e limite de 128 KiB por arquivo. Cada documento tem estado próprio de disponibilidade. |
| `Dashboard/status.py` | `/api/status` mantém seus campos e acrescenta as dependências do pipeline e as referências de tarefas por execução. A associação de `VC-009-DASH`, `VC-009-ENGINE` e `VC-009-SKILLS` segue os agentes dashboard, backend e audio no lote 009. Os IDs do launcher legado, incluindo `VC-003`, `VC-004` e `VC-006`, utilizam o campo registrado. |
| `Dashboard/static/` | Quatro páginas por âncora com indicação da página atual e foco por teclado. Visão geral apresenta arquitetura, dependências e estados dos manifestos. Agentes preserva o histórico, a última atividade pública e a evidência de execução. Conversas e decisões apresenta os resumos do coordenador. Backlog e roadmap apresenta marcos, responsáveis, dependências, insumos, entregas previstas, critérios, bloqueios e execução observada. |
| `Dashboard/tests/`, `Dashboard/README.md` | Testes de projeção e correlação em Node, casos Python para leituras, validação e controles HTTP e smoke Chromium com opções de integração e fixture. Instruções de operação e reprodução. |

O servidor continua em IPv4 loopback, com a mesma verificação de Host, bloqueio de requisições cross-site e same-site, CSP e cache desativado. A API de planejamento reutiliza o leitor limitado que rejeita links, junções, hardlinks e arquivos não regulares. O navegador trata o conteúdo como texto. Referências inseguras ficam inertes e caminhos relativos compatíveis oferecem cópia sem requisição ao arquivo.

Os rótulos de execução são `running`, `finished`, `failed` e `unknown`. A confirmação de processo ativo preserva a regra existente do lote mais recente. O painel exibe a atividade somente quando há eventos públicos projetados. Aceite técnico e humano depende das evidências correspondentes. Os estados editoriais vêm exclusivamente do roadmap do coordenador, inclusive quando uma execução termina com código zero. Campos opcionais omissos aparecem como sem registro. O aviso de desatualização editorial usa as datas das fontes, com sete dias como padrão configurável e o horário de modificação mostrado separadamente.

## Evidências

Comandos executados a partir da raiz. Logs locais em `Production/logs/tests/`, com prefixo `dashboard-batch-009-`.

| Comando | Resultado |
| --- | --- |
| `node --check Dashboard/static/dashboard.js` e `node --check Dashboard/tests/smoke_browser.cjs` | Sintaxe aprovada em ambos. |
| `node --test Dashboard/tests/agent_status.test.cjs` | 5 de 5 passaram no Node 24.22.3. Cobertura dos quatro estados operacionais, aceite separado, referências seguras, correlação de execuções e projeção de texto inerte. Log `node.log`. |
| `& 'D:/Video Craft/tools/b6-venv/Scripts/python.exe' -B -m unittest discover -s Dashboard/tests -v` | Código 103 antes da descoberta. O Python 3.12 base está indisponível para a venv na sessão isolada. Log `dashboard.log`. |
| `& 'D:/Video Craft/tools/piper-venv/Scripts/python.exe' -B -m unittest discover -s Production/tests -v` | Código 103 antes da descoberta pelo mesmo motivo. Log `production.log`. |
| `node Dashboard/tests/smoke_browser.cjs $python $chrome`, com `$python` apontando para B6 | O processo Python saiu com 103 antes de abrir o servidor. Log `http-browser.log`. |
| `node Dashboard/tests/smoke_browser.cjs --fixture $chrome` | HTTP 200 do servidor Node temporário. O Chrome iniciou a navegação e registrou restrição de acesso ou sandbox e falha no processo GPU. A primeira avaliação do DOM por CDP expirou. Logs `fixture-browser.log` e `fixture-browser-chrome.log`. |
| `node Dashboard/tests/smoke_browser.cjs --fixture $edge` | HTTP 200 do servidor Node temporário. A navegação do Edge retornou `net::ERR_ABORTED`. Log `fixture-browser-edge.log`. |
| `git diff --check` | Código 0. O Git emitiu aviso de conversão de fim de linha em `Dashboard/status.py`. |

`$chrome` e `$edge` são os executáveis locais em `C:/Program Files/Google/Chrome/Application/chrome.exe` e `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`. Os navegadores foram executados com perfis temporários e sandbox ativo. A validação visual em 360 e 1280 px, o foco real por teclado e a integração HTTP com Python seguem pendentes. O smoke inclui as verificações para ambas as larguras e para a navegação por teclado.

## Próximo passo

Rodar as duas suítes Python com o executável nativo disponível e repetir o smoke integrado com Chromium funcional e `--source-root` apontando para a fonte do coordenador, conforme `Dashboard/README.md`. O diário, o roadmap e as entregas de outras frentes continuam sob controle do coordenador. A implementação está disponível localmente para revisão, sem commit ou publicação.
