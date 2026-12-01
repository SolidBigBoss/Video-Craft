# RENDER-BATCH-012 — Benchmark local de composição

**2026-11-30 · `feature/hyperframes-benchmark-012` · base `42b3634`**

O FFmpeg local compôs e decodificou as duas variantes da fixture 009. O HyperFrames 0.9.94 compilou os projetos estáticos por meio do adaptador existente. O runtime permanece bloqueado. O fallback deste ciclo é o FFmpeg para a prova estática da fixture. A migração de engine segue pendente de um comparativo de render e de revisão independente.

## HyperFrames 0.9.94

- O tarball compartilhado `../Video Craft/tools/reuse-batch-009/hyperframes-0.9.94.tgz` tem SHA-256 `7e207998baa4c4c1e7a28922352b42bdc3221f72b79bc32b47b65d2bdc99c7c8`. Seu SRI SHA-512 confere com o metadado local do lote 009. O manifesto declara Apache-2.0 e Node ≥22. O arquivo contém a licença Unicode do contrato. A listagem do tarball não contém o texto Apache principal, NOTICE ou lock npm. O manifesto principal contém scripts de desenvolvimento e build, sem scripts de ciclo de instalação. Puppeteer, esbuild e sharp opcional exigem revisão dos pacotes efetivamente resolvidos, incluindo binários, integridade, licenças, avisos e scripts transitivos.
- A resolução offline em cache isolado retornou `ENOTCACHED` em `@hono/node-server`. A tentativa com cache semeado do lote 010 já havia parado em `acorn`. A auditoria offline retornou `ENOLOCK`. A página de advisories do mantenedor consultada exibia zero publicações. O estado da árvore transitiva permanece desconhecido. [Advisories do HyperFrames](https://github.com/heygen-com/hyperframes/security/advisories) · [Evidência do lote 010](RENDER-BATCH-010-REPORT.md).
- A sonda independente do Chrome local usou `--headless --disable-background-networking --no-first-run --user-data-dir=<perfil descartável do lote> --dump-dom about:blank` com sandbox ativo. Saiu com código `2147483651`, stdout vazio e 3.616 bytes em stderr. O diagnóstico registra só metadados. Instalação e execução da CLI ficaram pendentes. As operações `preview` e `render` do adaptador mantêm o status `blocked`.

Os comandos de resolução e auditoria foram executados com Node 26.13.1, npm 11.20.0 e configurações npm de usuário e globais apontadas para caminhos vazios dentro de `$runtime`. Os diretórios `$runtime` e `$runtime/npm-cache` ficam sob `tools/render-batch-012`. O manifesto inicial contém apenas nome, versão e `private: true`.

```powershell
$env:HYPERFRAMES_NO_TELEMETRY = '1'
$env:DO_NOT_TRACK = '1'
$env:HYPERFRAMES_NO_UPDATE_CHECK = '1'
$env:HYPERFRAMES_NO_AUTO_INSTALL = '1'
$env:HYPERFRAMES_CHROME_SANDBOX = '1'
$env:HYPERFRAMES_BROWSER_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'
$env:npm_config_userconfig = "$runtime/empty.npmrc"
$env:npm_config_globalconfig = "$runtime/empty-global.npmrc"
npm.cmd install $tarball --prefix $runtime --cache "$runtime/npm-cache" --registry=https://registry.npmjs.org/ --ignore-scripts --no-audit --no-fund --offline --package-lock-only --save-exact
npm.cmd audit --prefix $runtime --cache "$runtime/npm-cache" --registry=https://registry.npmjs.org/ --offline --json
```

Para retomar, o coordenador precisa disponibilizar um cache autorizado que resolva a árvore, revisar o lock e a distribuição exata e resolver a falha do Chrome com sandbox ativo. Após auditoria e instalação local com `npm ci --ignore-scripts`, repetir o comando documentado no lote 010, `node <cli local> render <projeto> --output <novo.mp4> --fps 30 --workers 1`, em isolamento. Comparar decode, tempos, recursos e quadros sob a mesma configuração.

## Fallback FFmpeg

O [script de benchmark](../../../Production/engines/adapters/benchmark-012.mjs) recebe somente os dois estilos da fixture fixa. Reusa a validação do adaptador e monta o grafo com os PNGs, textos e WAV existentes. A prova cobre camadas estáticas, z-order, opacidade, enquadramento por tomada, corte, legenda e cue de áudio. Usa Arial Bold local e arredondamento para pixels inteiros. A composição tipográfica e a amostragem são próprias do FFmpeg. O escopo fica restrito às fixtures de 640 × 360, sem equivalência de pixels com HTML, animação com keyframes ou ingestão genérica. Motion Canvas 3.17.2 permaneceu como alternativa documental do lote 009, sem distribuição verificada nos diretórios compartilhados consultados.

| Estilo | SHA-256 do HTML compilado | SHA-256 do MP4 FFmpeg | Render |
| --- | --- | --- | ---: |
| paper-and-ink | `e839ed15c24add7ae0938ae86580eeefb4ef0be1d5dace5cd2bf70bd3f12bfee` | `0e359b3a9f85c42e2f2d7c2b8cd721007aa0f4a841fd2febab6ea2d10ae5b299` | 341 ms |
| night-signal | `6576e21c1c656cdefd182d5d5bf77aec5c487678162d9c66654db773622c1fd2` | `d4774f48c7b5804df3355baa4e19d18ea7546031086c9a5c3398d1576f4fd18b` | 377 ms |

Os valores da tabela vêm da primeira execução por estilo com FFmpeg 9.1 Essentials e uma thread no grafo. Tempos de parede incluem iniciar e encerrar FFmpeg e excluem validação, probe e hash. A segunda execução reproduziu os hashes em 551 ms e 547 ms, respectivamente. Pico de memória e medição sob carga controlada ficaram pendentes. As duas saídas têm H.264 a 30/1, 180 quadros, 640 × 360 e 6,000 s, e AAC de 48 kHz com 6,000 s. FFprobe e decode integral FFmpeg com `-xerror` saíram com código 0. `silencedetect` a −45 dB mediu atividade entre 3,000083 s e 3,500 s nos dois MP4.

A inspeção estática das pranchas `*-review.png` mostra mudança de escala e posição no quadro 90, com legenda nos quadros 90 e 159 e ausência nos quadros 89 e 160. O fundo escuro de legenda manteve o texto legível nas duas variantes a 640 × 360. O título branco perdeu contraste no fundo claro de `paper-and-ink` e ficou muito perto da borda superior em ambos os estilos após o corte. Escuta, revisão em celular e QA independente ficam pendentes.

## Ingestão da cena do backend

O adaptador deste worktree validou e compilou `../Video Craft/tools/scene-batch-012/timeline.json` para `tools/render-batch-012/scene-backend-012`. Ambos os comandos saíram com código 0. A entrada tinha SHA-256 `724f3697fd2d748a804bb312e048ec3d28014c236a1b6429c98b7017a0124163`. O manifesto de arte conferiu com o hash do handoff, `880f9b0a8cd08d6cf789ff60e1bfd3864f790e4d560f906ffe3da9a31112f7fe`. O HTML compilado reproduziu o hash da entrega do backend, `291b86e6ccb48aded2aecbf79f2c858aa1a7872405f1ebd65a5e9bebf937c1c8`. A cena é um rascunho vertical de 1080 × 1920, 248 quadros a 30 fps, três tomadas com cortes nos quadros 75 e 158, oito PNGs de arte e áudio declarado `timing-only`. Playback, narração, arte e direitos seguem pendentes de revisão. Evidência em `Production/logs/diagnostics/render-batch-012-scene-backend.json`.

## Reprodução do benchmark

Execute na raiz do worktree. Use um diretório de saída novo dentro de `tools/`. Os artefatos medidos estão em `tools/render-batch-012/`. Logs de render, métricas e decode em `Production/logs/tests/render-batch-012-ffmpeg.log`. Logs de compilação, lock, audit e sondagem do Chrome em `Production/logs/diagnostics/render-batch-012-*`.

```powershell
$shared = (Resolve-Path '../Video Craft/tools').Path
$node = "$shared/node-v26.13.1-win-x64/node.exe"
$bin = "$shared/ffmpeg-9.1-essentials_build/bin"
$env:VC_SCENE_AJV_ROOT = (Resolve-Path '../Video Craft/Production/logs/tests/engine-010-deps/node_modules/ajv').Path
$case = (New-Item -ItemType Directory tools/render-batch-012/replay-novo).FullName
$fx = 'Production/contracts/fixtures/benchmark'
foreach ($style in 'paper-and-ink','night-signal') {
  $mp4 = "$case/$style.mp4"
  & $node Production/engines/adapters/hyperframes.mjs compile "$fx/$style.json" $fx "$case/$style"
  & $node Production/engines/adapters/benchmark-012.mjs "$bin/ffmpeg.exe" $style $mp4
  & "$bin/ffprobe.exe" -v error -count_frames -show_entries 'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_read_frames,sample_rate' -of json $mp4
  & "$bin/ffmpeg.exe" -v error -xerror -i $mp4 -map 0:v -map 0:a -f null -
  & "$bin/ffmpeg.exe" -hide_banner -i $mp4 -vn -af 'silencedetect=n=-45dB:d=0.1' -f null -
  & "$bin/ffmpeg.exe" -v error -n -i $mp4 -vf "select='eq(n,89)+eq(n,90)+eq(n,159)+eq(n,160)',tile=2x2" -frames:v 1 "$case/$style-review.png"
}
```

## Testes

- **Node completo** — 86/86, zero pulos e zero falhas em 91,447 s. Executei `node --test --test-reporter=tap --test-concurrency=2 @tests`, com `$tests` obtido por `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` no espelho isolado `tools/render-batch-012/suite`. Usei Ajv local, FFmpeg no `PATH`, os insumos do espelho 009 e os candidatos locais 007, 008, 010 e 011. A primeira execução teve 73 aprovações, nove falhas pela ausência de `narrator-v1.png` no espelho e quatro pulos pela configuração dos candidatos. Criei o diretório de referência, copiei o PNG do espelho 009 e configurei os candidatos nas variáveis dos testes. Logs `Production/logs/tests/render-batch-012-node-full.log` e `render-batch-012-node-full-configured.log`.
- **Regressão do benchmark** — Reexecutei o script para os dois estilos em outro destino. Os hashes coincidiram. A repetição para destinos existentes saiu com código 1 e preservou os hashes. O estilo inválido saiu com 1 e não criou MP4. Log `Production/logs/tests/render-batch-012-ffmpeg-replay.log`.
- **Python** — `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v`, com caminho absoluto a partir de `Production` e `Dashboard`, retornou 103 antes da descoberta em ambos. O launcher da venv não conseguiu iniciar o Python base. Logs `Production/logs/tests/render-batch-012-python-Production.log` e `render-batch-012-python-Dashboard.log`.

**Marco 2026-11-30** — Duas composições estáticas renderizadas e verificadas, handoff 012 ingerido e suíte Node concluída. O comparativo com HyperFrames e a revisão audiovisual seguem pendentes.
