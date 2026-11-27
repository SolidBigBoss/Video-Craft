# DASHBOARD-BATCH-002 · Relatório de implementação

26/11/2026 · VC-005 · `feature/local-dashboard`

## Entrega

- O painel em pt-BR reúne Desenvolvimento, Produção audiovisual, Planejamento e Impedimentos. Inclui os itens VC-001 a VC-010 do roadmap de 26/11/2026, glossário, horários no fuso do navegador, navegação por teclado e atualização automática. O resumo audiovisual conta apenas os estágios cuja entrega foi validada.
- Desenvolvimento exibe a tarefa prevista, a branch registrada, o horário e o PID do agente, a leitura do log e as evidências disponíveis. Os repositórios da fonte e do painel exibem o HEAD observado e contagens de alterações. A atribuição de um commit ou teste a uma entrega exige evidência própria. O painel mostra a presença e a data dos relatórios fixos de backend e dashboard. O resultado dos testes deve ser consultado no relatório. Para áudio, o relatório e os testes ficam desconhecidos porque seu worktree fica fora da fonte de leitura do painel.
- A coleta usa os três logs fixos do lote 002 e, quando presentes, os logs anteriores de backend e dashboard. A API projeta níveis reconhecidos, tipos de evento, horários e estados, sem repassar mensagens livres ou caminhos de arquivos. O último marcador `CODEX_EXIT=<código>` completo no fim do log indica encerramento registrado. Sua leitura é independente da evidência de entrega.
- O JSONL do coordenador aceita apenas os seis campos previstos, os identificadores e nomes do lote 002, PID inteiro positivo e horário ISO com fuso. Registros incompletos, ambíguos ou inválidos são sinalizados. O estado observado de um agente requer que o PID exista e que seu horário de início esteja a até dois segundos do registro. A opção `--process-pid` com `--process-exe` continua exigindo correspondência com o caminho da imagem daquele PID.
- O coletor valida o contrato 0.2 em código do dashboard. Verifica identidade, tipo e completude das entregas, hashes de dependências e de mídia e duração da locução WAV. O aceite de QA exige revisão de reprodução vinculada ao hash do render atual. Os formatos legados `0.1` e `1` inteiro preservam rascunhos e outros estados pendentes com dependências vigentes. Um manifesto legado que declara prontidão requer migração e aparece como inválido.
- No Windows, o teste usa o executável base para conferir o PID do interpretador e, quando há redirecionamento do venv, verifica também o PID do lançador. O teste exige a rejeição do caminho do lançador para o PID do interpretador.

## Comandos e resultados

Executei a partir de `D:\Video Craft Dashboard`, com Python 3.12.10 nativo e o venv B6 existente.

```powershell
$nativePython = 'C:\Users\gusta\AppData\Local\Programs\Python\Python312\python.exe'
$venvPython = 'D:\Video Craft\tools\b6-venv\Scripts\python.exe'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'

& $nativePython -B -m unittest discover -s Dashboard/tests -v
& $venvPython -B -m unittest discover -s Dashboard/tests -v

Push-Location -LiteralPath Production
try { & $nativePython -B -m unittest discover -s tests -v }
finally { Pop-Location }

node --check Dashboard/static/dashboard.js
node --check Dashboard/tests/smoke_browser.cjs
node Dashboard/tests/smoke_browser.cjs $nativePython $chrome
git diff --check
```

| Verificação | Resultado |
| --- | --- |
| Suíte do dashboard, Python nativo | 12 passaram |
| Suíte do dashboard, venv B6 | 12 passaram |
| Regressão de Production deste worktree, Python nativo | 4 passaram |
| Sintaxe JavaScript e `git diff --check` | Passaram |
| Smoke test com fonte real e Chrome headless | HTTP 200 em porta efêmera, renderização em 1280 e 360 px sem rolagem horizontal, atalhos de foco por teclado, glossário e preservação da última consulta exibida após falha |

A suíte verificou manifesto ausente, inválido e desatualizado, mídia adulterada ou ausente, tentativa de travessia de diretório, vínculo do QA ao vídeo, links ou junções, ocultação de texto livre, validação do JSONL, PID e executável, Host e origem incompatíveis, rotas fora da lista e método de escrita recusado. A primeira tentativa de descobrir os testes de Production a partir da raiz falhou na importação de `orchestrator`. A execução no diretório `Production` passou.

Os smoke tests abriram `127.0.0.1:60769` e `127.0.0.1:55525`. A fonte mostrou pesquisa pronta segundo o contrato 0.2, roteiro em rascunho e sete estágios em espera. Os três logs do lote estavam disponíveis. O registro de áudio tinha marcador final 0 e PID sem processo ativo. Backend e dashboard tinham PIDs observados nessas consultas. A segunda execução também verificou os impedimentos e a indicação do relatório no painel. Cada teste encerrou seu servidor e confirmou que a porta temporária parou de responder. O servidor em 8765 fica reservado para o coordenador.

## Limites da observação

- O roadmap está incorporado como uma revisão datada. Alterações futuras no arquivo da fonte exigem atualizar esse conteúdo da interface.
- O isolamento permite ler somente os manifestos selecionados, os arquivos da lista fixa e a mídia validada sob `assets/` do episódio. Manifestos têm limite de 1 MiB, logs e JSONL usam até 64 KiB e a verificação usa um orçamento de 128 MiB para mídias por episódio. Mídias acima do orçamento não obtêm confirmação de prontidão pelo painel.
- A verificação de mídia comprova os requisitos do contrato e a integridade dos arquivos. A qualidade editorial e a reprodução real dependem da revisão independente registrada no QA. O estado do PID do coordenador depende do acesso ao Windows e dos horários registrados.
- A cobertura de acessibilidade executada inclui idioma, estrutura, região de estado, teclado e layout em duas larguras. Leitores de tela e auditoria WCAG completa ficam fora da cobertura executada.

O trabalho foi feito no worktree do dashboard. Usei a fonte real em leitura para os contratos, o roadmap e as consultas ao estado. O smoke test usou loopback e um perfil temporário do navegador. Backend, áudio, fonte e servidor existente não foram alterados por este trabalho. Não houve commit ou push.
