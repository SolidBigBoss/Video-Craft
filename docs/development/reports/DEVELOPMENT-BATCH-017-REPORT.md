# Engine 017 · Pipeline reutilizável de episódios

**02/12/2026 · `feature/reusable-production-017` · base `112927e`**

O comando `episode-production.mjs` recebe um projeto versionado e produz um pacote local por idioma. O manifesto vincula a configuração, a timeline e seus assets, as ferramentas, o plano de movimento e o master de áudio quando aplicáveis. Cada etapa registra dependências, estado e SHA-256 de seus produtos. A exportação fica em `candidate` e a revisão independente fica em `pending`.

## Mapa dos componentes

| Componente | Participação no lote |
| --- | --- |
| `Production/orchestrator/editorial-timeline.mjs` | Converte roteiro técnico com marcações em amostras e WAV PCM16 medido em uma timeline de quadros. |
| `Production/contracts/scene-timeline.mjs` | Valida a timeline v1, formatos, intervalos, referências e hashes dos assets. |
| `Production/engines/episode-batch-016-motion.mjs` | Autor e validador geométrico do plano histórico. Pode reconstruir os dois planos congelados. |
| `Production/engines/adapters/controlled-motion.mjs` | Valida o plano entregue contra os planos da timeline, o idioma, o hash e os limites de transformação. |
| `Production/engines/adapters/static-ffmpeg.mjs` | Compositor já usado para planos estáticos e pelo render controlado. |
| `Production/engines/adapters/render-batch-016.mjs` | Exporta a entrada parametrizada para o render controlado, reaproveitando a montagem do AAC por cópia e a auditoria de streams, quadros e cobertura. O CLI histórico mantém seus perfis e dimensões esperados. |
| `Production/engines/episode-production.mjs` | Preflight, resolução das entradas, cópia isolada, execução sequencial, manifesto e verificação do pacote. |

O orquestrador Python continua responsável pelo fluxo de agentes. Este CLI usa Node por chamar diretamente os contratos e adaptadores existentes em JavaScript. As regras de composição, o narrador 012, a arte e o áudio de origem permanecem nos respectivos componentes e pacotes.

## Contrato e handoff

- O JSON de entrada declara `schemaVersion: 1`, `project`, `episode`, `episodeVersion` e `variants`. Cada variante tem `locale`, `source`, `renderer` e `inputs`. Cada referência tem `path` relativo à raiz de insumos e `sha256` sobre os bytes exatos. Os assets da timeline ficam em `assets/` ao lado da entrada editorial ou congelada.
- `editorial + static` compila a entrada `editorial-1` e renderiza com o áudio PCM da timeline. `frozen + static` reaproveita a timeline pronta para o compositor. `frozen + controlled` também exige `motion`, `audioMaster` e `audioReceipt`. O recibo vincula idioma, quadros, SHA-256 da timeline, WAV integral e MP4 de origem. O adaptador confere a igualdade do AAC com esse master e gera a auditoria técnica.
- As variantes são validadas antes de criar o destino. Os caminhos resolvidos precisam permanecer dentro da raiz de origem. O preflight verifica os hashes dos arquivos declarados e dos assets. O CLI copia os insumos e verifica os hashes das cópias. Cada execução exige um diretório novo com pai existente.
- O pacote contém `project.json`, `manifest.json` e pastas por idioma. O render recebe `timeline.json`, `assets/` e, no perfil controlado, `motion-plan.json`, `audio-master.mp4` e `audio-receipt.json`. Para QA, usar `episode.mp4` e `decode.json` no perfil estático ou os sidecars `.qa.json`, `.framehash` e `.sheet.png` no controlado.
- `verify` verifica os vínculos, reconstrói a timeline editorial para compará-la quando aplicável, recalcula hashes, valida o grafo e retorna o SHA-256 do manifesto. A comparação com um SHA-256 guardado externamente identifica alterações do manifesto. `rerun` verifica um pacote anterior do mesmo projeto/episódio, registra a referência ao manifesto anterior e executa todas as etapas num destino novo com o projeto explicitamente fornecido. A verificação não faz novo encode. Uma falha de execução pode deixar produtos parciais no próprio destino. Ausência de manifesto final identifica esse estado. Use outro destino para uma nova tentativa.
- A criação de roteiro, arte, narração e planos de movimento para novos episódios permanece uma etapa de autoria. O plano controlado continua sujeito ao perfil existente de 1080 × 1920 a 30 fps. A fixture genérica comprova o perfil estático a 640 × 360 e 24 fps.

## Reprodução local

Na raiz do repositório, com Node 24.22.3, Ajv local e FFmpeg/FFprobe 9.1 instalados. Use nomes novos a cada tentativa.

```powershell
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$bin = (Resolve-Path tools/ffmpeg-9.1-essentials_build/bin).Path
$media = @("$bin/ffmpeg.exe", "$bin/ffprobe.exe", 'C:/Windows/Fonts/arialbd.ttf')
$cli = 'Production/engines/episode-production.mjs'
$frozen = 'Production/orchestrator/fixtures/frozen-episode-016.json'
node $cli run $frozen (Resolve-Path ..).Path tools/replay-017-local @media
node $cli verify tools/replay-017-local

$fixture = 'tools/lighthouse-017-local-input'
node Production/contracts/fixtures/benchmark/lighthouse-fixture.mjs $fixture
node $cli run "$fixture/project.json" $fixture tools/lighthouse-017-local @media
node $cli rerun "$fixture/project.json" $fixture tools/lighthouse-017-local-rerun @media tools/lighthouse-017-local
node $cli verify tools/lighthouse-017-local-rerun

$env:VIDEO_CRAFT_AUDIO_FFMPEG = $media[0]
$env:VC_PRODUCTION_FFPROBE = $media[1]
$env:VC_STATIC_FONT = $media[2]
$env:VC_RENDER_016_ARTIFACTS = (Resolve-Path '../Video Craft Render/tools/render-batch-016').Path
node --test --test-reporter=tap Production/tests/episode-production.test.mjs Production/tests/render-batch-016.test.mjs
```

## Evidências de execução

O replay final ficou em `tools/replay-017-final-20261202-110953/`. FFmpeg decodificou vídeo e áudio integralmente. Os `.framehash` coincidiram com os do 016. Os SHA-256 dos novos MP4s coincidiram com os originais preservados e com o relatório do Render 016. O log também registra os hashes dos streams AAC copiados do mix congelado. [Relatório do Render 016](RENDER-BATCH-016-REPORT.md)

| Idioma | Quadros | SHA-256 do MP4 original e do replay |
| --- | ---: | --- |
| PT-BR | 1.092 | `1bb2c2ab6561b99bf81db40dffc9bb2b0d18554e6a908bd15b5a949fa6f9a0ff` |
| EN-US | 1.158 | `1a94f2735ab04ab6649e2b6e94a96f9479ad0dd78c9fa5bc2602f821abfb0263` |

- `verify` retornou `65063d2312dadffd1c6e11bbfc70b03e62eb57e48c2abfed34c2ea39b8c1e282` para o manifesto final. Em outro diretório novo, o comando histórico `episode-batch-016-motion.mjs build` com Sharp local reconstruiu os dois planos com os mesmos SHA-256 de origem. Validou cinco planos e 367 quadros PT-BR, cinco planos e 380 quadros EN-US. Log `engine-batch-017-replay-final.log`.
- A fixture do farol passou por `run`, `rerun` e `verify`. Os dois pacotes foram criados em `tools/lighthouse-017-{output,rerun}-20261202-110845/`. O FFprobe confirmou H.264 640 × 360, 24 fps, 12 quadros e AAC a 48 kHz. A entrada contém uma legenda UTF-8 e um tom PCM16 de 4.000 amostras a 8 kHz. Logs `engine-batch-017-lighthouse.log` e `engine-batch-017-lighthouse-probe.log`.
- Suíte focada Node **10 passaram, zero falhas e zero pulos**. Incluiu encode e decodificação reais, reexecução, colisão de destino, grafo e hashes do pacote adulterados, versão inválida, entrada e asset alterados, travessia de caminho, junção fora da raiz e vínculos obsoletos de movimento e áudio. Log `engine-batch-017-focused.log`.
- Suíte completa de Production e Dashboard executada em dois espelhos criados com `git archive HEAD`. A árvore final recebeu apenas os arquivos da implementação e testes. A descoberta usou `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`, seguida de `node --test --test-reporter=tap --test-concurrency=2 @tests`. A base teve **136 testes, 92 passaram, 19 falharam e 25 foram pulados**. A árvore final teve **141 testes, 97 passaram, 19 falharam e 25 foram pulados**. Os 19 nomes de falha coincidem. Os logs incluem fixtures legadas ausentes nos espelhos e erros `ENOENT` de geração de PNG. Logs `engine-batch-017-full-baseline.log`, `engine-batch-017-full-final.log` e `engine-batch-017-regression.log`.
- `tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v`, executado a partir de Production e Dashboard, retornou **103** antes de descobrir os testes. O launcher informou que o executável Python 3.12 base estava indisponível. Logs `engine-batch-017-python-{Production,Dashboard}.log`.

Os logs estão em `Production/logs/tests/`. A execução ficou na branch de trabalho, sem commit, push ou publicação. O rasterizador legado permaneceu fora da execução.

## Limites e próxima revisão

Reproduzir os dois candidatos completos em celular com áudio e registrar jitter, apoios, legendas, área segura, inteligibilidade e sincronismo com os marcadores de áudio do 016. A validação técnica funciona em arquivos locais. A revisão humana independente, factual, de direitos e comercial segue pendente. [Gate comercial v1](../../../Production/styles/commercial-quality-gate-v1.md) · [Protocolo de revisão 016](DASHBOARD-BATCH-016-REPORT.md)

## Marco de desenvolvimento

- **02/12/2026** · CLI versionado, replay 016 bilíngue com igualdade de bytes e prova editorial do farol com reexecução isolada. Evidências técnicas entregues para revisão.
