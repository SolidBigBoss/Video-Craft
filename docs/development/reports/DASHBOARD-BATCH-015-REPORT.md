# Guerra dos Emus · revisão do painel 015

2026-12-01 · `feature/production-quality-015` · base `1cbc2e9`

O painel lista a raiz real da arte 014 e as entregas fixas 015, incluindo timeline, handoff, SRT, propostas de arte, master e manifesto do mix opcional. A consulta aos worktrees requer `--include-studio-deliveries`. O painel mostra o bloqueio documentado do rasterizador Windows legado. O endpoint fornece uma mensagem fixa, sem consultar eventos ou devolver dados do log do Windows.

## Medições locais

- Arte 014 em `Video Craft Art/tools/outputs/art-batch-014/history-candidate`. Manifesto `c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0`. Os 38 PNGs/SVGs de 19 registros conferiram por SHA-256, com 16 registros coincidentes com o manifesto 013. A correção resolve a ausência apontada na auditoria 014. Os MP4 014 com mix permanecem vinculados à arte histórica 013.
- Os quatro masters com mix abaixo decodificaram integralmente com FFmpeg `-xerror`. FFprobe confirmou H.264 1080 × 1920 a 30 fps e AAC estéreo a 48 kHz, com 1.747.200 amostras por canal em PT-BR e 1.852.800 em EN-US. O SHA-256 dos dois masters 014 confere com os valores aprovados para a auditoria. Os sidecars de todos os quatro conferem com os bytes dos respectivos MP4s.

| Master | Quadros · duração | LUFS-I · dBTP do AAC decodificado | SHA-256 |
| --- | --- | --- | --- |
| 014 mix PT-BR | 1092 · 36,4 s | −15,52 · −6,44 | `817f351d23924eff3ac0c9188d8fdc81ce8b930ac0dbb894b3698d232b419e1c` |
| 014 mix EN-US | 1158 · 38,6 s | −15,51 · −5,32 | `66595637d7d3e0dc2e7090796c95ba5f9cbe0049ee7cd84fd0272a00daf0e232` |
| 015 PT-BR | 1092 · 36,4 s | −15,52 · −6,44 | `92bc32840344d2d1d39be3443080f15387b3afc7047d7f836509257850cf2289` |
| 015 EN-US | 1158 · 38,6 s | −15,51 · −5,32 | `9a7b8255104f7954dad0c9a4de7a847fbde5238bb396d8586ae0f479c1057303` |

As timelines dos masters 014 com mix conferem com os respectivos sidecars. As duas variantes 014 só de voz também decodificaram. Seus sidecars apontam para timelines anteriores às disponíveis nos caminhos fixos. A prévia 013 `mix-review-v2` decodificou em 184 quadros.

### Procedência 015

As duas timelines atuais validaram os assets, a grade de seis beats, o mix 014 por hash e o texto das 17 legendas por idioma. Ambas têm 15 planos. Os masters auditados foram gerados de revisões anteriores. A comparação visual abaixo refere-se às pranchas desses MP4s.

| Locale | SHA-256 da timeline atual | SHA-256 da timeline no sidecar do master |
| --- | --- | --- |
| PT-BR | `3f356db628ff59cd0a4df6794b2b80304662d30b60e32e8014c6a9bb824a9f6c` | `e9d806e2761be1625469c1748a59bdf87261225782c504570b83bd92911a73df` |
| EN-US | `7243f5e2176ffe618992465cdafc323db35060a00ca2c0c9c907426ed69fe239` | `eac2d4291ad5a9b6f2c38a31df4f4c71e97a8cb67e1a415cbcf1cf45a1179a04` |

O hash PT-BR do sidecar também confere com a cópia histórica em `pt-BR-first-pass/timeline.json`. Para fechar G4 na edição atual, o coordenador precisa vincular cada MP4 à timeline escolhida ou renderizar a edição atual em destino novo e repetir a auditoria. A auditoria registra a divergência como pendência e segue verificando os outros masters. A saída zero indica que terminou a coleta técnica.

## Revisão crítica das pranchas

Inspeção amostral em `Video Craft Render/tools/render-batch-014/mix/` (PT-BR pranchas 1, 2 e 4, EN-US prancha 1) e `Video Craft Render/tools/render-batch-015/` (PT-BR pranchas 1 e 2, EN-US prancha 4). Painéis de 270 × 480.

| Dimensão | Evidência e questão para revisão |
| --- | --- |
| Abertura | O 014 apresenta a cerca e a indicação de reconstituição. O 015 põe a ave em primeiro plano desde a abertura PT-BR e mantém a indicação. O primeiro corte está no quadro 49 PT-BR (1,63 s) e 48 EN-US (1,60 s) nos dois lotes. Em playback, conferir em que momento a pergunta fica inteligível e se a primeira imagem sustenta a curiosidade. |
| Clareza do conflito | No 014, a legenda da convocação militar coincide com a imagem da cerca vazia. No 015, o detalhe de trigo danificado seguido da silhueta de chegada torna visíveis a perda da lavoura e a intervenção. A figura rural e a silhueta são distinguíveis pela composição e pelo tratamento. Conferir se a figura de saída e a legenda comunicam a retirada antes da volta à cerca. |
| Variedade e ritmo | Ambos os cortes têm 15 planos em 36,4 s e 38,6 s, médias de 2,43 s e 2,57 s por plano. No 014, os fundos pretos acima do campo quebram a continuidade nos quadros observados. No 015, céu e horizonte recompõem o fundo. A escala das aves e o detalhe do trigo variam, ainda com repetição de horizonte, cerca e paleta. As pranchas mostram poses e enquadramentos amostrados. A sensação de ritmo e a duração percebida das imagens dependem da reprodução. |
| Legibilidade | As caixas escuras contrastam com a fonte clara. Na abertura 014, a pergunta ocupa quatro linhas PT-BR e três EN-US na amostra. A prancha PT-BR 015 mostra divisão em dois cues de duas linhas e caixas mais altas. No EN-US 015, a caixa cobre parte do detalhe de trigo no fechamento. Validar áreas seguras e leitura com a interface da plataforma em celular. |
| Sincronismo | Grade e duração dos streams conferem. Nas timelines atuais 015, os textos por beat conferem com a voz congelada. Os limites internos de legenda são editoriais, estimados, como registrado no 014. Comparar o SRT da revisão escolhida com o texto gravado no MP4 e verificar entradas de sílabas, cortes e legendas em playback. |
| Som | As medições nos quatro MP4s estão na faixa inicial de G3, incluindo margem de true peak. Os dois 015 repetem as medidas de seus pares 014 e as timelines atuais referenciam o mesmo WAV por hash. Avaliar pronúncia, pausas entre beats, inteligibilidade no alto-falante do celular e equilíbrio percebido entre voz, trilha, vento e Foley com reprodução humana. |
| Direitos | Os relatórios 014 registram arte, trilha e efeitos internos. Conferir origem, licença, hash e atribuição da fonte tipográfica e dos modelos e dados das vozes Faber/John, incluindo Cori Samuel, Bryce Beattie e a base Kristin. Conferir atribuições e a indicação de reconstituição nos masters escolhidos. [Áudio 014](AUDIO-BATCH-014-REPORT.md) · [Arte 014](ART-BATCH-014-REPORT.md) |

G0 e G4 continuam pendentes de revisão factual independente, fechamento de direitos e reprodução completa nos dois idiomas. Conferir sobretudo a simplificação do novo pedido de ajuda e a metáfora do campo único. A rubrica comercial segue sem nota e sem aceite. [QA factual 014](DASHBOARD-BATCH-014-REPORT.md) · [Gate comercial v1](../../../Production/styles/commercial-quality-gate-v1.md)

## Code Integrity

Consulta somente leitura às 13:23:10 BRT de 01/12/2026. O canal `Microsoft-Windows-CodeIntegrity/Operational` retornou os pares 3077/3033 às 11:23:54, 11:24:06, 11:27:10 e 11:29:45 BRT. O relatório do coordenador associa o ciclo ao rasterizador legado. Foram registrados apenas IDs e horários. A guarda da CLI foi confirmada com Node e destino temporário, antes de iniciar qualquer rasterizador. O destino permaneceu ausente. A alternativa usada na auditoria foi FFmpeg instalado, sem alteração de segurança. [Registro do coordenador](WINDOWS-INTEGRITY-2026-12-01.md)

## Testes e reprodução

- `node --test Dashboard/tests/agent_status.test.cjs Dashboard/tests/audit_delivery_files.test.mjs` passou **12/12**. Cobre o aviso público e a distinção entre ausência, arquivo vazio, caminho inválido, hash divergente e hard link.
- `node Dashboard/tests/audit_episode_014.mjs 'D:/Video Craft Studio'` terminou com código **0**, com as pendências de procedência acima. Usou Node 24.22.3, FFmpeg/FFprobe 9.1 do Studio e o Ajv local, com `VC_SCENE_AJV_ROOT` apontando para `%LOCALAPPDATA%/npm-cache/_npx/4b4c857f6efdfb61/node_modules/ajv`. Para loudness do AAC, usar `ffmpeg -nostdin -hide_banner -xerror -i <master> -vn -af loudnorm=print_format=json -f null -` e ler `input_i` e `input_tp`.
- No checkout, a tentativa adicional com `Production/tests/scene-timeline-009.test.mjs` registrou 14 aprovados e 5 falhas de fixtures com `Empty or changed asset`. A tentativa com `Production/tests/rubber-hose-005.test.mjs` registrou 14 aprovados, 1 falha de criação de diretório (`EPERM`) e 1 smoke legado pulado. Em cópia isolada de `Production` extraída de `git archive HEAD Production` em `%TEMP%`, os mesmos dois arquivos de testes passaram com **12 aprovados**, zero falhas e 1 smoke legado pulado. A verificação separada da guarda da CLI em `%TEMP%` também passou. Os dois smokes antigos continuam desativados.
- `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest Dashboard.tests.test_deliveries Dashboard.tests.test_dashboard -v` retornou **103** antes da descoberta, pois o interpretador base 3.12 está indisponível pelo launcher neste ambiente. O coordenador pode repetir o comando com Python 3.12 nativo.
- A gravação em `Production/logs/tests/` foi recusada. Evidências locais em `%TEMP%/dashboard-015-{audit-final,dashboard-node,node,node-focused,contract-clean,python,loudness,guard,integrity}.log`. `git diff --check` passou.

**Marco de 2026-12-01.** Inventário corrigido, 38 arquivos de arte conferidos e quatro masters bilíngues com mix medidos e decodificados. Restam a vinculação da revisão 015 escolhida aos MP4s, o teste Python nativo e a revisão audiovisual e de direitos. Nenhuma publicação, commit ou push.
