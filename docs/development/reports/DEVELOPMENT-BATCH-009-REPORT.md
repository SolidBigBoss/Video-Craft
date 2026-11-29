
# ENGINE-BATCH-009 — contrato de cena e avaliação de motores

**2026-11-29 · `feature/portable-scene-contract` · base `759a73b`**

O schema JSON 2020-12 descreve cenas em quadros inteiros com FPS racional. O validador verifica a partição temporal, referências, tipos, caminhos portáveis sob `assets/` e SHA-256. O adaptador HyperFrames gera HTML local e um inventário de arquivos com hashes. As duas variantes da fixture usam a mesma estrutura de cena com perfis visuais de papel e tinta e de sinal noturno. A ponte de metadados v0.2 é opt-in e conserva a semântica de estado, dependências e QA do orquestrador. [Contrato e migração](../../../Production/contracts/README.md) · [Interface de adaptadores](../../../Production/engines/adapters/README.md).

Reaproveitei Node 24.22.3, a cópia local MIT do Ajv 8.20.0 e a distribuição FFmpeg 9.1 Essentials. Ajv resolve JSON Schema. O código próprio verifica apenas invariantes relacionais e arquivos. O helper de contenção foi reaproveitado do lote 008. A fixture tem PNGs, texto UTF-8 e 0,5 s de tom original. O `.gitignore` dentro da fixture permite apenas esse WAV de teste. A saída local fica em `tools/`, com evidências operacionais em `Production/logs/`.

## Evidência por motor

| Motor | Resultado | Medidas e revisão |
|---|---|---|
| Limited Animation 008 | Nova execução real com arte e áudio locais. Três MP4 e pranchas criados pelo fluxo existente. | 11,140 s de parede para a execução completa. Pico de RSS do processo Node de 168.212 KiB. CPU e memória dos filhos sem amostragem. O MP4 pt-BR foi decodificado novamente em 893 ms, com H.264 de 1080 × 1920, 300 quadros a 30/1, AAC de 48 kHz e ambas as faixas com 10 s. |
| HyperFrames 0.9.94 | Compilação local da projeção do 008 e das duas variantes neutras, com hashes. | A projeção contém os cortes 60, 120 e 225, a imagem já composta do clipe pt-BR e o WAV original. As variantes neutras incluem duas tomadas, câmera, duas formas, título, áudio e legenda. Runtime ausente. Render, decode da saída, consumo de recursos e revisão visual comparativa pendentes. |
| Motion Canvas 3.17.2 | Avaliação documental. | Runtime local indisponível. Desempenho, fidelidade, layout e legibilidade pendentes. |

Na prancha pt-BR inspecionada, as quatro poses se distinguem com enquadramento central e fundo uniforme. A referência 008 não oferece título ou legenda para avaliar legibilidade. A inspeção da prancha é estática. Escuta, playback editorial e revisão comercial permanecem pendentes.

A projeção 008 isola reprodução, cortes e mix de áudio. Ela reutiliza H.264 já composto pelo motor 008. Uma comparação desse arquivo com um render do HyperFrames avaliaria o percurso de reprodução, sem isolar a qualidade de composição das duas engines. Para comparar composição, ambas precisam consumir a mesma fixture neutra e os mesmos assets. O renderer 008 atual recebe pacotes de pose, boca e áudio específicos e não importa a fixture neutra. Nenhum motor alternativo recebeu pontuação.

| Artefato em `tools/engine-batch-009/` | SHA-256 |
|---|---|
| `baseline-008/manifest.json` | `448021b9f49b4222fc156fa24097250b9c4c7b67d6e4406c8db5711d18623132` |
| `baseline-008/preview-pt-BR.mp4` | `e508d304ed72ce688940ae234f5dbecb33710d3e59f86786fec98b4c1fe30b9d` |
| `projected-008-v2/hyperframes/index.html` | `89ad32d96d1dd0d33af4ac3ae8fcc12ef557f3b30f2765b7600dc710a6beb308` |
| `paper-and-ink-v2/index.html` | `e839ed15c24add7ae0938ae86580eeefb4ef0be1d5dace5cd2bf70bd3f12bfee` |
| `night-signal-v2/index.html` | `6576e21c1c656cdefd182d5d5bf77aec5c487678162d9c66654db773622c1fd2` |

A prancha reduzida está em `tools/engine-batch-009/inspection-pt-br.png`. Os arquivos `engine-batch-009-{baseline,projection,paper-and-ink,night-signal}.log` em `Production/logs/diagnostics/` trazem os tempos, inventários e resultados de inspeção.

## Pesquisa de candidatos

- **HyperFrames v0.9.94 (`28d16a3`)**. Apache-2.0 e Node ≥22. A CLI declara Puppeteer Core e Puppeteer Browsers para Chrome, esbuild e sharp opcional, entre outras dependências. Puppeteer usa Apache-2.0 e esbuild usa MIT nos upstreams consultados. A licença do projeto não cobre automaticamente binários, fontes ou a árvore transitiva efetivamente resolvida. Node, Chrome e FFmpeg estavam disponíveis. O pacote HyperFrames não foi localizado no workspace nem no cache local sondado. A documentação confirma telemetria e opt-out por `HYPERFRAMES_NO_TELEMETRY=1` ou `DO_NOT_TRACK=1`. A auditoria de uma distribuição precisa incluir lock e integridade, dependências nativas, scripts e comportamento de rede do modo local. [Release](https://github.com/heygen-com/hyperframes/releases/tag/v0.9.94) · [Licença](https://raw.githubusercontent.com/heygen-com/hyperframes/v0.9.94/LICENSE) · [Manifesto da CLI](https://raw.githubusercontent.com/heygen-com/hyperframes/v0.9.94/packages/cli/package.json) · [Referência da CLI](https://raw.githubusercontent.com/heygen-com/hyperframes/v0.9.94/docs/packages/cli.mdx) · [Puppeteer](https://raw.githubusercontent.com/puppeteer/puppeteer/main/LICENSE) · [esbuild](https://raw.githubusercontent.com/evanw/esbuild/main/LICENSE).
- **Motion Canvas v3.17.2 (`e735a99`)**. MIT. O runtime usa `chroma-js` 2.4.2 e o plugin admite Vite 4 ou 5. O exportador de vídeo via FFmpeg é um pacote adicional. A revisão de licenças transitivas, binários, comportamento de rede e telemetria depende dos pacotes efetivamente fixados. As páginas consultadas não demonstram ausência de telemetria. [Release](https://github.com/motion-canvas/motion-canvas/releases/tag/v3.17.2) · [Licença](https://raw.githubusercontent.com/motion-canvas/motion-canvas/v3.17.2/LICENSE) · [Core](https://raw.githubusercontent.com/motion-canvas/motion-canvas/v3.17.2/packages/core/package.json) · [Plugin Vite](https://raw.githubusercontent.com/motion-canvas/motion-canvas/v3.17.2/packages/vite-plugin/package.json) · [Exportação](https://motion-canvas.io/docs/rendering/).
- **FFmpeg e OpenTimelineIO**. FFmpeg executou mux, contagem e decode. A distribuição local com libx264 requer revisão dos termos GPL caso o binário seja distribuído. OpenTimelineIO é candidato para exportar cortes, trilhas, referências e offsets em `TimeRange`/`RationalTime`. Câmera, composição, tipografia e ações exigiriam metadados específicos ou mídia pré-composta. Mantive OTIO como possibilidade de intercâmbio. [Licença do FFmpeg](https://ffmpeg.org/legal.html) · [Estrutura de timeline OTIO](https://opentimelineio.readthedocs.io/en/latest/tutorials/otio-timeline-structure.html).

A compilação segue os atributos de composição estática, clipes e offsets de mídia documentados no upstream fixado. Uma execução futura deve usar a CLI de uma instalação local auditada, sem downloads automáticos ou fallback para cloud. A ausência do pacote e de uma árvore transitiva auditada bloqueou essa execução. Nenhuma ferramenta foi instalada. [Formato HTML v0.9.94](https://raw.githubusercontent.com/heygen-com/hyperframes/v0.9.94/docs/reference/html-schema.mdx).

## Reprodução e testes

```powershell
$env:VC_SCENE_AJV_ROOT = '<raiz absoluta do pacote Ajv 8 já disponível>'
$a = 'D:/Video Craft Monitor/tools/rig-batch-008/narrator-limited-v1'
$b = 'D:/Video Craft Audio/tools/audio-batch-008/limited-demo'
New-Item -ItemType Directory -Force tools/engine-batch-009 | Out-Null
node --input-type=module -e "import {render} from './Production/engines/limited-animation/render.mjs'; const t=performance.now(); await render(process.argv[1],process.argv[2],'baseline-replay','tools/engine-batch-009'); console.log({wall_ms:Math.round(performance.now()-t),node_peak_rss_kib:process.resourceUsage().maxRSS})" $a $b
node Production/engines/adapters/benchmark-008.mjs project tools/engine-batch-009/baseline-replay $b tools/engine-batch-009/projection-replay
$fixtures = 'Production/contracts/fixtures/benchmark'
foreach ($style in @('paper-and-ink','night-signal')) {
  node Production/engines/adapters/hyperframes.mjs compile "$fixtures/$style.json" $fixtures "tools/engine-batch-009/$style-replay"
}
node --test --test-reporter=tap Production/tests/scene-timeline-009.test.mjs
```

- **Node focal**. Oito testes passaram, incluindo SHA-256, junções e caminhos Windows, rejeição de schema e referências, FPS racional, escape/UTF-8, parada por capacidade, reversão de compilação inválida e importação 0.2. Log `engine-batch-009-node-targeted.log`.
- **Node completo**. A execução final passou em **60 de 60 testes**, sem pulos, em 53,651 s. A primeira execução na raiz teve 45 aprovados, seis falhas de insumos locais ausentes e oito pulados pela configuração de arte 008. A execução isolada usa `tools/vc009-suite/`, cópias dos arquivos de código e mídia necessária, FFmpeg/FFprobe local e os testes descobertos por `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'`. Com `VIDEO_CRAFT_AUDIO_FFMPEG`, `VC_ART_007_FFMPEG`, `VC_ART_007_SOURCE`, `VC_ART_007_CANDIDATE`, `VC_ART_008_FFMPEG` e Ajv configurados, o comando é `node --test --test-reporter=tap --test-concurrency=2 @tests`. O espelho recebeu os pacotes de arte 008, vozes e áudio arquivado 004, voz de referência 002, áudio 006–008 e o PNG local de referência. Log `engine-batch-009-node-full-final.log`.
- **Python**. `../tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v`, executado de `Production` e `Dashboard`, retornou 103 antes da descoberta em ambos. Falta o interpretador-base Python 3.12 referenciado pelo venv. O outro venv local também reportou falta da base. Logs `engine-batch-009-python-{Production,Dashboard}.log`.

## Próximo passo

Manter 008 como referência. Após obter uma distribuição HyperFrames com versões, integridades e licenças auditadas, usar sua CLI local em isolamento de rede para validar as duas fixtures, renderizar uma delas com 30 fps e renderizar a projeção 008. Executar `benchmark-008.mjs inspect <mp4>` nas saídas e comparar contagem, duração e decode. Conferir quadros adjacentes aos cortes, fidelidade dos assets, legibilidade em resolução de entrega e sincronismo audível. Medir tempo e recursos da árvore de processos sob a mesma configuração. Repetir a fixture em um segundo motor após disponibilizar um adaptador que consuma o mesmo documento. A decisão de migração fica para depois dos resultados comparáveis.

**Marco 2026-11-29** — Contrato v1 e adaptador de compilação validados. Referência 008 reproduzida com mídia local. Comparação de render entre motores aguarda runtime auditado.
