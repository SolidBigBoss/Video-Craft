# Windows Code Integrity — 01/12/2026

Consulta somente leitura aos eventos 3077/3033 em Microsoft-Windows-CodeIntegrity/Operational. Eventos do ciclo 014 às 11:23:54, 11:24:06, 11:27:10 e 11:29:45 apontam para Rasterizer.exe compilado em fixtures pilot-005-smoke. Último evento encontrado às 11:29:45; consulta às 13:16. O alerta informa requisitos de assinatura/integridade não atendidos, não comprova presença ou ausência de malware.

Decisão: retirar o backend Windows legado da execução. CLI e wrapper Python falham antes de criar artefatos ou executar binário. Dois testes reais do rasterizador ficam explicitamente desativados; contratos e guardas continuam testáveis. A produção atual usa o adaptador static-ffmpeg e Sharp instalado para SVG. Não modificar Smart App Control, política de execução, exclusões ou privilégios. A migração de recursos animados legados é pendência; o adaptador estático não substitui todas as capacidades do motor antigo.

Novas tarefas devem registrar bloqueios, parar a operação bloqueada e usar somente caminhos já verificados e permitidos. Nenhuma configuração de segurança foi modificada.
