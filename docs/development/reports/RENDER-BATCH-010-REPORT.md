# RENDER-BATCH-010 — HyperFrames 0.9.94 no Windows

**2026-11-29 · `feature/hyperframes-runtime-010` · base `ee8f04f`**

As duas fixtures v1 compilaram com os mesmos hashes HTML do lote 009. O checkout Windows havia convertido `title.txt` e `caption.txt` de LF para CRLF, invalidando os hashes declarados. O `.gitattributes` no diretório de assets fixa LF para esses dois arquivos. Os bytes foram restaurados aos hashes originais, com diff vazio para o conteúdo dos textos. A validação de integridade do compilador detectou a divergência corretamente.

## Distribuição e ambiente

- O tarball do coordenador em `../Video Craft/tools/reuse-batch-009/` tem 755 entradas, versão `0.9.94` e SHA-256 `7e207998baa4c4c1e7a28922352b42bdc3221f72b79bc32b47b65d2bdc99c7c8`. O SHA-512 calculado sobre o arquivo confere com o SRI do metadata do lote 009. A listagem detalhada mostrou arquivos comuns e diretórios. A extração para leitura ficou em `tools/render-batch-010/archive/`.
- O manifesto declara Apache-2.0 e Node ≥22. A distribuição traz `dist/contract/LICENSE-Unicode.txt`. A listagem não apresentou `LICENSE` Apache principal, `NOTICE` ou lock npm distribuído. A licença declarada e o hash do tarball deixam pendente a revisão de licenças e avisos dos componentes incorporados e transitivos. O manifesto contém scripts de desenvolvimento e build, sem scripts de ciclo de instalação do pacote principal. Entre as dependências declaradas estão Puppeteer Core, Puppeteer Browsers e esbuild, com sharp opcional.
- O npm isolado com `--ignore-scripts --package-lock-only` retornou `ENOTCACHED` para `@hono/node-server` no cache local e `EACCES` ao consultar o registro público. O cache compartilhado exigiu criar uma pasta temporária fora do worktree, bloqueada com `EPERM`. Copiei 1.191 entradas de URLs do registro público para o cache isolado com verificação de integridade e metadados HTTP limitados. A nova resolução offline chegou a `acorn` e retornou `ENOTCACHED` no endpoint de metadados. A listagem por pacote no cache original também saiu vazia para `acorn`. O npm 11.20.0 não gerou lock nem instalou o runtime. O `npm audit --offline --json` retornou `ENOLOCK`, portanto o status de vulnerabilidades e a revisão da árvore transitiva seguem pendentes. Consta ausência de advisories publicados na página consultada do mantenedor. [Advisories do HyperFrames](https://github.com/heygen-com/hyperframes/security).
- A leitura dos bundles confirmou os opt-outs `HYPERFRAMES_NO_TELEMETRY=1` e `DO_NOT_TRACK=1`, o bloqueio de atualização por `HYPERFRAMES_NO_UPDATE_CHECK=1` e de instalação automática de atualização por `HYPERFRAMES_NO_AUTO_INSTALL=1`. Em `chunk-VAFMBP3K.js`, `HYPERFRAMES_BROWSER_PATH` aponta para o Chrome instalado e a resolução retorna antes da etapa de download. Em `chunk-ADJTWK3T.js`, `HYPERFRAMES_CHROME_SANDBOX=1` evita o fallback sem sandbox. Essas observações são de código, com comportamento de rede do runtime em execução ainda pendente.
- O Node 26.13.1, npm 11.20.0, Ajv 8.20.0 e FFmpeg 9.1 Essentials executaram localmente. O Chrome instalado falhou em uma sondagem independente com `--headless`, perfil descartável local, `--disable-background-networking` e `--dump-dom about:blank`, com sandbox ativo. Saiu com status `2147483651` e sem DOM. A sondagem registra somente o status e o tamanho de stderr em `Production/logs/diagnostics/render-batch-010-chrome.log`.

## Benchmark e testes

| Artefato | Resultado observado | Tempo de parede |
|---|---|---:|
| `paper-and-ink` | Compilação exit 0. HTML SHA-256 `e839ed15c24add7ae0938ae86580eeefb4ef0be1d5dace5cd2bf70bd3f12bfee`. | 237 ms |
| `night-signal` | Compilação exit 0. HTML SHA-256 `6576e21c1c656cdefd182d5d5bf77aec5c487678162d9c66654db773622c1fd2`. | 213 ms |
| MP4 de referência 008 existente | FFprobe e decode integral FFmpeg exit 0. H.264, 1080 × 1920, 300 quadros a 30/1, 10 s e AAC 48 kHz de 10 s. | 958 ms para probe e decode |

Projetos compilados em `tools/render-batch-010/{paper-and-ink,night-signal}/`. Os tempos de compilação incluem iniciar o Node. As fixtures especificam 6 s, 180 quadros, 640 × 360 e 30 fps. O WAV de entrada passou no decode FFmpeg com PCM de 8 bits, 8 kHz, mono e 0,5 s. O render e a inspeção do MP4 de ambas permanecem bloqueados neste ambiente. Os tempos e a memória de render, os quadros, as legendas reproduzidas e a escuta permanecem pendentes. O MP4 008 serve como referência histórica e prova que o FFmpeg local consegue decodificar mídia. O adaptador continua com bloqueio explícito em `preview` e `render`.

- **Node focal** · `node --test --test-reporter=tap Production/tests/scene-timeline-009.test.mjs` passou **8/8** com Ajv 8.20.0 e LF restaurado. Log `Production/logs/tests/render-batch-010-node-targeted-final.log`.
- **Node completo** · **68/68** passaram em 69,801 s, sem pulos, no espelho isolado com os insumos locais e o FFmpeg no `PATH`. Log `Production/logs/tests/render-batch-010-node-full.log`. A execução anterior no espelho teve 63 aprovações e uma falha no carregamento de `asset_rig/rig.test.mjs`, que chama `ffmpeg` pelo `PATH`. As quatro subprovas desse arquivo entraram na contagem da execução final.
- **Python** · `../Video Craft/tools/piper-venv/Scripts/python.exe -m unittest discover -s tests -v` foi chamado em `Production` e `Dashboard`. Ambos retornaram 103 antes da descoberta. O venv aponta para um Python 3.12 base indisponível.
- **Diagnóstico** · `Production/logs/diagnostics/render-batch-010-compile-final.log` tem os hashes de HTML e dos assets compilados. `render-batch-010-fixtures-and-baseline.log` tem a primeira validação com Ajv, ainda com CRLF, e o decode da referência 008, cujo SHA-256 é `e508d304ed72ce688940ae234f5dbecb33710d3e59f86786fec98b4c1fe30b9d`.

## Reprodução

Execute na raiz deste worktree. Para um checkout existente com CRLF, confirme com `git ls-files --eol` e restaure somente os dois textos para LF em UTF-8 sem BOM. O compilador valida os hashes antes de escrever qualquer projeto.

```powershell
$shared = (Resolve-Path '../Video Craft/tools').Path
$nodeDir = "$shared/node-v26.13.1-win-x64"
$node = "$nodeDir/node.exe"
$npm = "$nodeDir/npm.cmd"
$env:PATH = "$nodeDir;$env:PATH"
$env:VC_SCENE_AJV_ROOT = '<raiz absoluta do Ajv 8.20.0 local>'
$case = (New-Item -ItemType Directory tools/render-batch-010/replay).FullName
$fx = 'Production/contracts/fixtures/benchmark'
$styles = 'paper-and-ink','night-signal'
foreach ($style in $styles) {
  & $node Production/engines/adapters/hyperframes.mjs compile "$fx/$style.json" $fx "$case/$style"
  if ($LASTEXITCODE) { throw "Falha de compilação em $style" }
}
& $node --test --test-reporter=tap Production/tests/scene-timeline-009.test.mjs
```

A suíte Node completa foi executada de um espelho em `tools/render-batch-010/suite/`, com arquivos versionados de `Production` e `Dashboard` deste worktree e cópias de `../Video Craft/tools/vc009-suite/tools/` e da referência `Production/characters/references/narrator-v1.png` do espelho 009. A execução reutilizou o candidato 007 de `../Video Craft Monitor/tools/rig-batch-007/narrator-candidate/`. Use `VC_SCENE_AJV_ROOT` para o Ajv local, `VC_ART_007_SOURCE` para o PNG de referência, `VC_ART_007_CANDIDATE` para o candidato e `VIDEO_CRAFT_AUDIO_FFMPEG`, `VC_ART_007_FFMPEG` e `VC_ART_008_FFMPEG` para o FFmpeg local. Inclua também o diretório `bin` do FFmpeg no `PATH` para o rig legado. No espelho, rode a descoberta abaixo com `$node` absoluto.

```powershell
$tests = @(rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs')
& $node --test --test-reporter=tap --test-concurrency=2 @tests
```

Para o próximo ensaio, prepare a árvore em um diretório novo sob `tools/`. Fixe o tarball pelo SHA-256 acima e resolva inicialmente só o lock. Use um cache isolado abastecido com os pacotes públicos aprovados. Confira versão, `resolved`, `integrity`, dependências nativas, avisos e scripts por pacote e confronte as versões exatas com advisories. Com a árvore revisada, instale a partir do lock sem executar scripts. [Advisories do mantenedor](https://github.com/heygen-com/hyperframes/security) · [Referência do npm audit](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-audit.md).

```powershell
$runtime = (New-Item -ItemType Directory "$case/runtime").FullName
'{"name":"vc-render-batch-010","version":"1.0.0","private":true}' | Set-Content -Encoding ascii "$runtime/package.json"
$tarball = "$shared/reuse-batch-009/hyperframes-0.9.94.tgz"
$env:HYPERFRAMES_NO_TELEMETRY = '1'
$env:DO_NOT_TRACK = '1'
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'
$npmArgs = @('--prefix', $runtime, '--cache', "$runtime/npm-cache", '--registry=https://registry.npmjs.org/', '--ignore-scripts', '--no-audit', '--no-fund', '--offline')
& $npm install $tarball @npmArgs --package-lock-only --save-exact
if ($LASTEXITCODE) { throw 'Resolução do lock falhou' }
# Após a revisão do lock e dos pacotes no cache:
& $npm ci @npmArgs
if ($LASTEXITCODE) { throw 'Instalação a partir do lock falhou' }
```

Com Chrome local validado com sandbox ativo, árvore aprovada e execução sem acesso externo, a sintaxe abaixo segue as opções do bundle v0.9.94. Registre por fixture o tempo de parede, o pico da árvore de processos quando disponível e o código de saída antes de inspecionar o MP4.

```powershell
$env:HYPERFRAMES_NO_UPDATE_CHECK = '1'
$env:HYPERFRAMES_NO_AUTO_INSTALL = '1'
$env:HYPERFRAMES_CHROME_SANDBOX = '1'
$env:HYPERFRAMES_BROWSER_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$bin = "$shared/ffmpeg-9.1-essentials_build/bin"
$env:HYPERFRAMES_FFMPEG_PATH = "$bin/ffmpeg.exe"
$env:PATH = "$bin;$env:PATH"
$cli = "$runtime/node_modules/hyperframes/bin/hyperframes.mjs"
foreach ($path in @($cli, $env:HYPERFRAMES_BROWSER_PATH, $env:HYPERFRAMES_FFMPEG_PATH)) {
  if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Arquivo local ausente: $path" }
}
foreach ($style in $styles) {
  $mp4 = "$case/$style.mp4"
  if (Test-Path -LiteralPath $mp4) { throw "Saída já existe: $mp4" }
  $watch = [Diagnostics.Stopwatch]::StartNew()
  & $node $cli render "$case/$style" --output $mp4 --fps 30 --workers 1
  $renderExit = $LASTEXITCODE
  "render_exit=$renderExit wall_ms=$($watch.ElapsedMilliseconds) fixture=$style"
  if ($renderExit) { throw "Render falhou: $style" }
  & "$bin/ffprobe.exe" -v error -count_frames -show_entries 'stream=codec_type,codec_name,width,height,avg_frame_rate,duration,nb_read_frames,sample_rate' -of json $mp4
  if ($LASTEXITCODE) { throw "FFprobe falhou: $style" }
  & "$bin/ffmpeg.exe" -v error -xerror -i $mp4 -map 0:v -map 0:a -f null -
  if ($LASTEXITCODE) { throw "Decode falhou: $style" }
  Get-FileHash -LiteralPath $mp4
}
```

Confirme o corte e a entrada da legenda entre quadros 89 e 90, a saída da legenda entre 159 e 160 e o tom de 3 a 3,5 s. Extraia quadros adjacentes com FFmpeg, inspecione a escala, legibilidade e fidelidade dos assets, confira a presença de áudio e faça escuta humana. O gate comercial exige revisão independente.

## Handoff de arte

Receber o pacote histórico como entrada local versionada do agente de arte, com seu manifesto, direitos declarados e hashes. O produtor da cena copia somente os arquivos selecionados para `assets/` de uma raiz local nova, registra caminhos relativos, tipo, formato, proveniência e SHA-256 no contrato v1 e valida a correspondência entre o manifesto de arte e os bytes copiados. Representar poses e trocas discretas com imagens e intervalos de camada suportados, com câmera por tomada. Antes de aceitar o pacote, executar `validate` e `compile` do adaptador na cena nova. As duas fixtures neutras seguem como entradas autônomas do benchmark.

**Marco 2026-11-29** — Integridade das fixtures corrigida no checkout Windows. Compilação e decode da referência histórica verificados. Benchmark de render pendente.
