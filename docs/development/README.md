# Organização do desenvolvimento

## Documentação versionada

- `docs/development/tasks/`: escopos e instruções específicas de cada lote.
- `docs/development/reports/`: relatórios de implementação, evidências e limitações.
- `DEVELOPMENT.md`: registro consolidado dos marcos.
- `AGENTS.md` e `README.md`: instruções e entrada do projeto, mantidos na raiz.
- `Production/roadmap-production.md`: planejamento editorial e técnico.

## Registros locais (fora do Git)

- `Production/logs/development/backend/`: engenharia e produção.
- `Production/logs/development/audio/`: localização e áudio.
- `Production/logs/development/dashboard/`: monitoramento.
- `Production/logs/development/development-runs.jsonl`: registro de execuções.
- `Production/logs/tests/`: execução de testes.
- `Production/logs/diagnostics/`: diagnósticos de ferramentas, permissões e stderr.

O painel lê primeiro os caminhos novos e usa os caminhos antigos apenas quando o arquivo novo está ausente. Não move logs de processos ativos. Os logs e o relatório de produção do lote 003 mantêm o caminho antigo temporariamente para preservar a compatibilidade com o monitoramento já configurado; as demais entregas de documentação são organizadas acima.

O Agent Deck mostra um recorte limitado de eventos operacionais e feedback público, não prompts completos, raciocínio privado ou stdout bruto. O código de saída indica encerramento do processo, não aprovação editorial. Para sessões antigas, somente marcadores reconhecidos são projetados.

## Iniciar um agente com eventos estruturados

A partir da raiz, com Python 3.12 e Git disponíveis, use o launcher do coordenador:

    python -m Production.orchestrator.development_launch --worktree "." --agent backend --batch 004 --task docs/development/tasks/EXEMPLO.md --task-id VC-004

Substitua o lote, agente, worktree e tarefa por valores reais. O launcher usa o modo JSONL do Codex, grava apenas eventos operacionais projetados e feedback público filtrado, e registra o encerramento e a contagem de bytes de stderr separadamente. Não grava comandos brutos, prompts completos ou itens de raciocínio. O registro de execução não aceita duplicatas de agente/lote.
