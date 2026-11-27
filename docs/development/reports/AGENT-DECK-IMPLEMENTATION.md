# Agent Deck e organização do projeto

27/11/2026 — branch feature/agent-deck

## Entrega
- Janela por agente, com tarefa, estado do processo, última atividade, diário operacional com rolagem própria, testes, resultados e feedback público disponível. Atualização a cada cinco segundos após a consulta.
- Projeção limitada de logs históricos e eventos JSONL do Codex. O launcher novo grava apenas eventos operacionais projetados; raciocínio, prompts brutos, comandos completos e stdout arbitrário não aparecem no painel. Mensagens públicas recebem filtragem de padrões sensíveis; não é garantia de redaction perfeita.
- Diretórios docs/development/tasks, docs/development/reports e Production/logs/{development,tests,diagnostics}; logs separados por agente. Links relativos de documentos migrados atualizados. Logs antigos preservados por SHA-256 durante a mudança. Logs e registro local fora do Git.
- O dashboard lê caminhos novos e mantém fallback para antigos. O lote 003 permanece com três logs e o relatório de produção no local antigo por compatibilidade com a automação anteriormente configurada, cujo estado não pôde ser consultado (404). As demais referências de relatório estão disponíveis no repositório integrado.

## Verificação
- 22 testes automatizados de Dashboard, incluindo atividade, projeção, registro duplicado, caminhos e streaming: todos passaram.
- Node --check: dashboard.js e smoke_browser.cjs passaram.
- Smoke real HTTP e navegador em 1280 e 360 px: aprovado. Servidor temporário encerrado.
- Smoke real do launcher Codex com tarefa somente leitura: exit 0. Registrou feedback público, ações, saídas 0 e marcador final; sem alteração de arquivos pelo agente. Logs de teste em Production/logs/tests/deck-launch-smoke. Sem inclusão no registro de produção.
- Servidor definitivo reiniciado em 127.0.0.1:8765; HTTP 200. Lote 003 apresenta 16, 28 e 5 eventos reconhecidos para backend, áudio e dashboard, respectivamente. Todos encerrados. Estado de QA editorial permanece pendente.

## Limites
- Logs antigos não contêm o formato estruturado e exibem somente marcadores reconhecidos. O feedback público completo disponível em novos lotes depende do launcher e dos eventos emitidos pelo Codex; não mostrar raciocínio privado.
- Não confundir exit 0 com aprovação de vídeo ou conclusão integral de escopo.
- A prévia de seis segundos e os mixes de 42 segundos existem, mas não são um master audiovisual completo. Voz espanhola e revisão independente pendentes.
