# QA do episódio Guerra dos Emus · lote 014

2026-12-01 · `feature/episode-qa-014` · base `4062144`

A aba Entregas lista os caminhos fixos declarados nos escopos dos produtores e os masters com mix no subdiretório observado `mix/`. A consulta aos worktrees continua condicionada a `--include-studio-deliveries`. O estado informa a disponibilidade do arquivo. A completude e a procedência do pacote estão registradas abaixo.

## Evidência técnica

O manifesto congelado de voz tem SHA-256 `7ea02eeece64cfe1d5c08ac8a61c830db6e489397fb34912c8e5574159faad9e`. Os 12 hashes conferiram, e os 12 takes PCM mono de 16 bits decodificaram a 48 kHz com as contagens declaradas. Os dois setups são byte a byte os de 012. O texto da escalada exclui a repetição do ano. A auditoria comparou cada narração concatenada com os takes originais e o preenchimento zero byte a byte.

| Beat | Quadros PT-BR | Amostras PT-BR | Quadros EN-US | Amostras EN-US |
| --- | ---: | ---: | ---: | ---: |
| Hook | [0, 98) | 136.534 | [0, 105) | 147.679 |
| Setup | [98, 294) | 293.686 | [105, 357) | 382.851 |
| Escalada | [294, 467) | 256.906 | [357, 523) | 246.318 |
| Virada | [467, 694) | 342.727 | [523, 737) | 322.665 |
| Revelação | [694, 971) | 423.532 | [737, 1020) | 433.006 |
| Button | [971, 1092) | 164.398 | [1020, 1158) | 190.590 |

Cada beat começa na amostra `quadro inicial × 1600` e reserva `ceil(amostras / 1600) + 12` quadros, com 18 de reserva no button. Os mixes e as narrações ocupam 1.747.200 amostras por canal no PT-BR e 1.852.800 no EN-US. FFmpeg `loudnorm` confirmou −15,50 LUFS-I e −6,47 dBTP no mix WAV PT-BR, e −15,51 LUFS-I e −5,32 dBTP no EN-US.

O pacote de áudio usa limites externos detectados por RMS de 10 ms a −40 dBFS. Na ordem da tabela, os pares de entrada/saída em amostras são PT-BR `12960/13174, 13440/11926, 12000/14026, 11520/15367, 12000/14092, 12000/13678` e EN-US `1920/7519, 2400/11331, 2400/10638, 1920/7305, 2880/6766, 2400/6270`. A conferência validou a coerência desses limites com os cues e o manifesto. As divisões internas são editoriais, com tempos estimados pela extensão do texto. Os SRTs de áudio reproduzem os 17 cues PT-BR e os 18 EN-US em milissegundos. As timelines têm outra segmentação, de 16 cues em cada idioma. Os textos concatenados por beat conferem com a locução declarada nos dois conjuntos. A revisão no quadro deve usar a segmentação da timeline e do MP4 correspondente.

| MP4 em `Video Craft Render/tools/render-batch-014/` | Duração e quadros | SHA-256 |
| --- | --- | --- |
| `episode-pt-BR.mp4` | 36,4 s · 1092 | `c4195c56f086142a7c3303ee3f62271c0cd3e49f85d1137eb7c8d7c6ef8f2346` |
| `mix/episode-pt-BR.mp4` | 36,4 s · 1092 | `817f351d23924eff3ac0c9188d8fdc81ce8b930ac0dbb894b3698d232b419e1c` |
| `episode-en-US.mp4` | 38,6 s · 1158 | `d3e0118860638de8cd0326f43ac0243dd98fdf5ca19e5df53b6743f83de9f162` |
| `mix/episode-en-US.mp4` | 38,6 s · 1158 | `66595637d7d3e0dc2e7090796c95ba5f9cbe0049ee7cd84fd0272a00daf0e232` |

FFprobe contou os quadros de cada MP4. Todos são H.264 1080 × 1920 a 30 fps com AAC 48 kHz. Todos decodificaram integralmente com FFmpeg `-xerror`. Os quatro `.qa.json` vinculam os hashes do encode, timeline e pacote congelado de voz, e registram a contagem de amostras e revisão pendente. O contrato de cena validou os arquivos, hashes, intervalos e referências das quatro timelines. Cada versão tem 15 planos. A auditoria conferiu a faixa WAV de cada timeline com a narração congelada ou o mix candidato correspondente.

**Cena 013 mix-review-v2.** Timeline `092efa3b7ca02352df4f833f73b9b776612a9ce389568fce1085de9e00faf305`, mix estéreo de 293.686 amostras por canal `259903b79712442bf036890fd76c289fa6e332474c94c173ca02083f16f54e7a` e prévia `f1142baa9cb18bea5df15da07b05228981c37848ecfffc2a317510f2cae6a8de`. Os hashes de timeline, manifesto de áudio e cue do mix conferem com o handoff. Os cues de legenda ocupam [9, 56), [56, 107) e [107, 176). O MP4 decodificou integralmente com 184 quadros em 6,133 s, H.264 1080 × 1920 a 30 fps e AAC 48 kHz. A revisão da prévia e a cadeia de procedência de seu encode seguem pendentes.

**Arte.** O manifesto 014 `c322a2d90fa0b768f543bd4fc5d4153422e68192819b7fd636088e3013fb75a0` identifica 19 registros, com hashes declarados iguais aos 16 registros de base 013. Os 38 arquivos PNG/SVG declarados estavam ausentes no caminho do pacote durante a auditoria. Os masters inspecionados usam o pacote histórico 013, conforme o handoff da timeline. O teste de timeline verificou os bytes dos assets efetivamente referenciados.

## Conferência factual por beat

Fontes do tratamento 003 consultadas em 2026-12-01. Certeza alta para a sequência geral. As fontes divergem em contagens de abate, omitidas dos takes.

| Beat | Evidência e ressalva |
| --- | --- |
| Hook | Lavouras afetadas motivaram solicitação de ajuda militar. A pergunta usa uma lavoura como síntese editorial do problema regional. [NAA][naa] · [ABC][abc] |
| Setup | A ABC situa a operação em 1932 no Wheatbelt da Austrália Ocidental e descreve emus migratórios chegando às propriedades, com danos a cercas e grãos. [ABC][abc] · [NAA][naa] |
| Escalada | O NAA relata consumo das culturas e pedido de apoio para controle. A ABC liga o pedido ao envio de soldados. [NAA][naa] · [ABC][abc] |
| Virada | O NAA relaciona a dispersão à dificuldade da operação. A ABC relata o retorno após nova demanda e intervenção do primeiro-ministro estadual James Mitchell. A locução resume a intermediação. [NAA][naa] · [ABC][abc] |
| Revelação | A ABC e a Australian Geographic descrevem a segunda tentativa como mais bem-sucedida e a retirada final. “Mais resultado” é uma comparação com a primeira tentativa, sem inferência de solução para os agricultores. Guerra dos Emus é o nome popular. [ABC][abc] · [Australian Geographic][ag] |
| Button | O nome persiste na cobertura histórica. “Tudo começou num campo” retoma o hook de forma figurada. As fontes descrevem várias propriedades e um contexto regional. [ABC][abc] · [Australian Geographic][ag] |

[naa]: https://www.naa.gov.au/blog/environmental-issues-not-so-distant-past
[abc]: https://www.abc.net.au/news/2022-12-10/great-emu-war-90-years-on-army-wheatbelt-battle-history/101752238
[ag]: https://www.australiangeographic.com.au/nature-wildlife/2016/10/australias-emu-wars/

## Gates e checklist de revisão

| Gate | Situação |
| --- | --- |
| Técnico | Verificações dos quatro masters e da prévia 013 concluídas. Entrega de fontes da arte 014 pendente. Regressão completa no ambiente isolado segue com falhas. |
| Factual | Afirmações confrontadas com as três fontes. Revisão humana do texto e da encenação pendente, sobretudo o novo pedido de ajuda e a metáfora do campo único. |
| Direitos | Pendentes. Os manifestos declaram arte, trilha e efeitos como internos. Faber declara gravações CC0 e base Hi-Fi sob CC BY 4.0 com atribuição a Cori Samuel. John declara gravações LibriVox em domínio público, origem Kristin e crédito a Bryce Beattie. Conferir termos de modelos, cadeia de treinamento, fontes tipográficas e créditos, vinculando os arquivos usados por versão e hash. |
| Artístico | Revisão humana independente pendente. Sem nota, aceite editorial ou autorização de publicação. |

- [ ] Reproduzir cada master com mix em celular. Conferir safe zones, contrastes, largura e leitura das legendas. Comparar SRT de distribuição com as legendas gravadas no vídeo e identificar a versão pelos hashes.
- [ ] Verificar o hook no primeiro plano, transições nos limites da tabela, identificação da reconstituição e diferença visual entre lavrador e militares. Conferir continuidade na dispersão e no retorno ao campo.
- [ ] Ouvir pronúncia e naturalidade das duas vozes, as pausas nos cortes, inteligibilidade em alto-falante de celular, ducking, vento, Foley e eventual truncamento. Conferir true peak do AAC e anotar timestamp e variante por ocorrência.
- [ ] Registrar a revisão humana na rubrica G4 e fechar licenças e atribuições antes de qualquer decisão de liberação. [Gate comercial](../../../Production/styles/commercial-quality-gate-v1.md)

## Execução e reprodução

- `node --test Dashboard/tests/agent_status.test.cjs` passou 10/10.
- `node Dashboard/tests/audit_episode_014.mjs 'D:/Video Craft Studio'` encerrou com código 0. A auditoria é de leitura e registra entregas ausentes como pendências. Usa Node local, FFmpeg/FFprobe 9.1 instalado no Studio e `VC_SCENE_AJV_ROOT` apontando para Ajv em `%LOCALAPPDATA%/npm-cache/_npx/4b4c857f6efdfb61/node_modules/ajv`.
- Regressão `node --test --test-reporter=tap --test-concurrency=2` com os `Production/tests/*.test.mjs`, Ajv e FFmpeg locais: 31 passaram, 22 falharam e 1 pulou. O TAP registra fixtures ausentes, diretórios de teste sem permissão de escrita e assets legados com hash divergente.
- As descobertas `python -B -m unittest discover -s Dashboard/tests -v` e `python -B -m unittest discover -s Production/tests -v` com o venv do Studio encerraram com 103 antes da descoberta. O interpretador base indicado pelo venv estava inacessível. O coordenador pode repetir ambas no Python 3.12 nativo, incluindo `Dashboard.tests.test_deliveries`.
- A gravação em `Production/logs/tests/` foi negada. Evidência desta execução em `%TEMP%/dashboard-014-audit.log` e `%TEMP%/dashboard-014-production-node.log`.

Marco de 2026-12-01. Entregas 014 e prévia 013 revisada incluídas no inventário fixo. Quatro masters completos e os mixes auditados localmente. Direitos, revisão em celular e completude do pacote de extensão da arte seguem pendentes.
