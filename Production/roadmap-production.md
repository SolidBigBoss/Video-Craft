# Roadmap de producao e internacionalizacao — 2026-11-26

Decisao proposta: um canal por nicho, master visual neutro, en-US principal, pt-BR e es-419 adicionais. Validar Advanced features/MLA na conta. Se indisponivel, iniciar no idioma principal. Nenhuma publicacao autorizada por este documento.

## P0 — piloto de qualidade
- VC-001 Revisar as branches batch 001, corrigir teste de identidade de processo em venv, integrar com testes e commits separados; preservar main.
- VC-002 Migrar pesquisa legada 0.1 do episodio guerra-dos-emus para 0.2 com evidencia e historico. Validar worker Codex real; resolver Pillow/OpenCV de Stickman B6 em ambiente isolado.
- VC-003 Identidade editorial, roteiro por cena, personagens originais, storyboard, composicao, ritmo, animacao, mixagem, captions e licencas. Criar amostra representativa para revisao.
- VC-004 Adaptador real do motor selecionado, render vertical 9:16 1080x1920 30fps 30–60s; QA tecnico/editorial independente em playback, fatos, direitos, continuidade, inteligibilidade e safe zones.
- VC-005 Dashboard: rotulos pt-BR, glossario e dicas, separar desenvolvimento de producao, tarefa atual, pendencias, bloqueios, ultima atualizacao, progresso por entregaveis, ambos os logs/processos. Corrigir venv e compatibilidade schema 0.2; testar.

## P1 — internacionalizacao VC-006
- Idiomas configuraveis en-US, pt-BR, es-419; roteiro por scene_id com fatos invariantes, adaptacao cultural, pronuncia e duracao.
- Master visual sem texto fixo traduzivel; narrações por idioma, musica/efeitos separados, mix completo por idioma sincronizado. SRT/VTT, titulos e descricoes localizados; variantes visuais opcionais.
- Verificar origem, hash, versao e cadeia de licencas de cada voz e asset. Faber legado deriva de Lessac com restricoes; versao atual retreinada. Nao aprovar voz local so por nome ou CC0 do dataset. Selecionar vozes en-US e espanhol latino com qualidade e uso comercial.
- Benchmark de vozes, QA por idioma e audicao humana: pronuncia, fatos, energia, sincronismo, loudness, clipping. Rejeitar trilhas inadequadas.
- Entregar MP4 principal + arquivos de audio alternativos aceitos pelo Studio + captions e metadata + manifesto de duracoes/hashes. Nao presumir que MP4 multitrack ativa MLA. API publica documenta upload e localizations, mas nao foi identificado endpoint publico para audio adicional. Studio manual inicialmente; teste nao listado quando autorizado.
- Comparar auto dubbing YouTube vs TTS proprio. Confirmar acesso a recursos avancados.
- Aceite: piloto com 3 mixes sincronizados, audicao completa, metadata/captions revisados, verificacao de upload nao listado quando autorizado.

## P2 — operacao e crescimento
- VC-007 Serializar estado/eventos, concorrencia segura, idempotencia, recuperacao, testes, fila, logs por tarefa e limites; revisao humana antes da publicacao.
- VC-008 Catalogo editorial, fila de pesquisa, verificacao factual, antirrepeticao, direitos e proveniencia. Originalidade antes de volume.
- VC-009 Piloto de 10–20 Shorts, avaliar engaged views, stayed to watch, retencao, inscritos, tempo por idioma, geografia, RPM quando elegivel, custo/horas por episodio. Reavaliar apos 30–60 dias ou amostra suficiente; sem assumir causalidade. Considerar long-form.
- VC-010 Exportacao/publicacao assistida e Analytics; acoes externas somente autorizadas e por meios oficiais.

## Fontes consultadas
- https://support.google.com/youtube/answer/13338784 — MLA em Shorts, Advanced features, upload separado, analytics por idioma.
- https://blog.youtube/news-and-events/multi-language-audio/ — mais de 25% do watch time em idioma nao principal entre criadores que adicionaram audio; nao aumento causal garantido.
- https://blog.youtube/news-and-events/youtube-auto-dubbing-expressive-speech/ — auto dubbing 27 idiomas.
- https://support.google.com/youtube/answer/6070467 — canais globais.
- https://support.google.com/youtube/answer/12504220 — receita Shorts por pais; mudanca anunciada para 2027-02-01 com 10M views qualificadas/90 dias para receita mensal.
- https://support.google.com/youtube/answer/72851 — YPP.
- https://support.google.com/youtube/answer/1311392 — originalidade.
- https://support.google.com/youtube/answer/2801973 — spam e producao repetitiva.
- https://support.google.com/youtube/answer/14328491 — disclosure IA.
- https://developers.google.com/youtube/data/reference/rest/v3/videos — metadata.
- https://developers.google.com/youtube/data/reference/rest — endpoints.
- https://datareportal.com/essential-youtube-stats — alcance publicitario, nao usuarios ativos.
- https://air.io/en/monetization/what-rpm-can-you-expect-from-shorts-in-2026 — benchmark nao oficial.
- https://air.io/en/air-data-findings/youtube-shorts-rpm-vs-long-form-how-much-do-shorts-earn-in-2026 — comparacao amostral.
- https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md — licencas.
- https://huggingface.co/rhasspy/piper-voices/blob/4ddc3e5fe132918785d98c0c8c7d6ca295c0034c/pt/pt_BR/faber/medium/MODEL_CARD — Faber legado.

## Estado observado
Dashboard HTTP 200; dois agentes encerrados exit 0; 25 testes passaram com Python nativo (9 dashboard + 16 backend); teste de identidade de processo falha em venv. Branches sem commits das entregas. Episodio piloto pesquisa invalid apos migracao de contrato; demais waiting. Apenas Faber pt-BR instalado. Render e QA de ponta a ponta nao realizados.
