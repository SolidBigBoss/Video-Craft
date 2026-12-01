# Agent Deck

Inicie na raiz do worktree com Python 3.12. Aponte `--source-root` para o diretório do coordenador que contém `docs/development/` e `Production/`.

```powershell
py -3.12 -B -m Dashboard --source-root 'D:\Video Craft' --port 8765
```

Abra `http://127.0.0.1:8765/`. A Visão geral mostra as etapas e as dependências do episódio. Agentes mostra o lote atual, o histórico consultado e os eventos públicos disponíveis. Conversas e decisões e Backlog e roadmap exibem os registros mantidos manualmente pelo coordenador.

A aba Entregas apresenta caminhos copiáveis e disponibilidade por ciclo e tarefa. Use `--include-studio-deliveries` com `--source-root 'D:\Video Craft Studio\Video Craft'` para consultar os artefatos previstos nos worktrees do Studio. A consulta usa metadados dos caminhos fixos e o relatório de QA local. A presença do arquivo indica apenas disponibilidade.

- `GET /api/status` consulta os estados operacionais, os manifestos e o registro de execuções.
- `GET /api/planning` lê exclusivamente `docs/development/decisions.json` e `docs/development/roadmap.json` em `--source-root`. O envelope por fonte informa `available`, `stale`, `missing`, `invalid` ou `unknown`. As duas rotas aceitam também `HEAD`.

Cada documento de planejamento aceita até 128 KiB em UTF-8, esquema versão 1 e até 100 registros por coleção principal. Tarefas podem incluir `depends_on` com IDs de tarefas e `inputs`, `outputs` e `blockers` com listas de textos. Campos ausentes aparecem como sem registro. O coordenador controla os estados editoriais e os resumos públicos. A idade usa `as_of` no roadmap e a data da entrada mais recente no diário, em UTC. Ajuste o limite com `--planning-stale-days`, cujo padrão é 7. O tempo de alteração do arquivo é exibido separadamente.

As referências das fontes aparecem como texto. Caminhos relativos compatíveis podem ser copiados para consulta local. A navegação usa âncoras internas. O estado de execução acompanha a evidência do launcher e um término com código zero exige evidência própria de aceite técnico e humano.

```powershell
py -3.12 -B -m unittest discover -s Dashboard/tests -v
node --test Dashboard/tests/agent_status.test.cjs
node Dashboard/tests/smoke_browser.cjs $python $chromium 'D:\Video Craft'
node Dashboard/tests/smoke_browser.cjs --fixture $chromium
```

O smoke integrado requer os caminhos de um Python e Chromium instalados. O modo `--fixture` usa um servidor Node temporário em loopback com dados de teste para verificar a interface.

## Relatórios de arte 011 e 012

A seção Agentes mostra os dois nomes fixos e a disponibilidade local, inclusive quando a execução não aparece no histórico. Para consultar também os relatórios ainda no worktree de arte, inicie o servidor a partir do checkout Monitor com `python -B -m Dashboard --source-root '../Video Craft' --include-art-worktree`. A raiz de consulta tem precedência. A opção procura somente os relatórios 011 e 012 em `Video Craft Art/docs/development/reports/`, ao lado de `Video Craft`. A API retorna nome, localização lógica, data e estado. Abra o Markdown diretamente no checkout indicado pelo painel.
