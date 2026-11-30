# AUDIO-BATCH-010 · Validação de alinhamento

29/11/2026 · `feature/rhubarb-validation-010` · base `ee8f04f`

Validei os takes 008, gerei uma legenda por tomada com limites PCM medidos e testei o mapeamento de bocas e a comparação temporal com fixtures. A extração do executável ficou bloqueada por permissão de escrita. Os JSON de visemas Rhubarb e a comparação com RMS nos takes reais continuam pendentes.

## Pacote auditado

- O metadado local `../Video Craft/tools/reuse-batch-009/rhubarb-1.14.0-release.json` identifica o ZIP Windows como asset da release GitHub v1.14.0, com 87.374.842 bytes e campo `digest: null`. O SHA-256 medido é `62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3`, igual ao registro local do ciclo 009. A origem foi conferida pelo metadado arquivado. A integridade foi conferida contra o hash local. [Release registrada](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0)
- Inspecionei as 59 entradas com `System.IO.Compression.ZipFile`. Todas estão sob um único diretório raiz, com nomes compatíveis com a extração no Windows, sem colisões de maiúsculas/minúsculas e com atributos de arquivo regular ou diretório. O SHA-256 do executável lido dentro do ZIP é `9e289c6b5939ef6b306a61e8105ec721fd8d52b3ce950d08891ea3cc7df5718d`.
- Li o `LICENSE.md` do pacote. Ele inclui a licença MIT do Rhubarb e avisos das dependências, incluindo PocketSphinx, SphinxBase e o modelo acústico CMU Sphinx US English sob variante BSD de duas cláusulas. O ZIP contém o modelo acústico, o dicionário `cmudict-en-us.dict` e os dois modelos `en-us.lm.bin` e `en-us-phone.lm.bin`. O preparador extrai o runtime e a documentação. Os extras de After Effects, Spine e Vegas e as mídias de teste ficam no ZIP.
- A criação de `tools/audio-batch-010` falhou em PowerShell com acesso negado e em Node com `EPERM`. A escrita em `Production/logs/diagnostics` também falhou. A política local recusou a execução do arquivo `.ps1`. Conferi a sintaxe do preparador pelo parser do PowerShell. O modo `run` retornou 1 ao detectar a ausência do pacote. O ZIP original está disponível na raiz compartilhada. Nenhuma política ou permissão foi alterada.

## Áudio medido e entrega

O manifesto 008 conferiu com o SHA-256 `e2f040c125428f8de0a1b4c238f03fe67951149148f158a1dbd62dcdb0db7f45`. Os SHA-256 dos dois WAVs e dos dois JSON de RMS conferiram com o manifesto. A referência RMS usa 30 fps e 1.600 amostras por quadro. O offset dos takes é de 120.000 amostras na timeline.

| Idioma | Reconhecedor previsto | Amostras a 48 kHz | Duração (s) | Legenda na timeline (fim exclusivo) | Mudanças RMS no interior do take |
| --- | --- | ---: | ---: | --- | ---: |
| pt-BR | phonetic | 119.770 | 2,495208 | [120.002, 239.769) | 5 |
| en-US | pocketSphinx com diálogo UTF-8 | 95.249 | 1,984354 | [120.000, 215.249) | 6 |

- `Production/localization/portable_alignment/takes-008-captions.json` contém os resultados reais de `check` e os hashes completos dos WAVs. Cada fala inteira recebe uma legenda do primeiro PCM diferente de zero ao último, com fim exclusivo. As pausas internas ficam sob a mesma legenda. A origem do texto é o manifesto 008. A segmentação por palavras ou por frases internas segue indisponível.
- `Production/localization/portable_alignment/compare-mouth-cues.mjs` mapeia A/X para `closed`, B/G para `small-open`, C para `smile-open`, D/H para `open` e E/F para `round-o`. É uma aproximação visual para os cinco assets do 008. O alinhamento portátil preserva os códigos da fonte e o adaptador une intervalos consecutivos com a mesma boca.
- A comparação usa somente o intervalo comum, com o offset do take aplicado à grade RMS. Registra cobertura, cauda em amostras, contagens de mudanças de forma Rhubarb original, mapeada e RMS, tempo de boca aberta por método e concordância aberto/fechado. Essas medidas descrevem a saída dos métodos. A precisão fonética, o encaixe com a arte e a avaliação por playback seguem pendentes.

## Reprodução e testes

Da raiz deste worktree, em um ambiente do coordenador com escrita autorizada no destino e execução de scripts conforme a política vigente:

```powershell
node Production/localization/audio-batch-010.mjs check
& Production/localization/portable_alignment/prepare-rhubarb-010.ps1
node Production/localization/audio-batch-010.mjs run
```

O preparador verifica o hash/tamanho e o inventário antes de extrair. O modo `run` verifica o hash e a versão do executável, usa os WAVs locais e chama a CLI com `-r phonetic` no PT e `-r pocketSphinx -d <diálogo>` no EN. Um ciclo completo grava `<locale>.raw.json`, `<locale>.alignment.json`, `<locale>.comparison.json` e `<locale>.captions.json` no diretório ignorado `tools/audio-batch-010/takes-008`. O diretório de execução deve ser novo. Os hashes e as métricas comparativas são registrados nos JSON de comparação. O diálogo temporário e os JSON brutos ficam locais.

```powershell
node --test --test-reporter=tap Production/tests/audio-batch-010.test.mjs Production/tests/portable-alignment.test.mjs
$bin = (Resolve-Path '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin').Path
$env:Path = "$bin;$env:Path"
$env:VIDEO_CRAFT_AUDIO_FFMPEG = Join-Path $bin ffmpeg.exe
$files = @(rg --files Production Dashboard | Where-Object { $_ -match '(\.test\.(mjs|cjs)|test-pilot-004\.mjs)$' })
node --test --test-reporter=tap @files
$python = '../Video Craft/tools/piper-venv/Scripts/python.exe'
& $python -m unittest discover -s Production/tests -v
& $python -m unittest discover -s Dashboard/tests -v
```

- Node v24.22.3. O modo `check` passou e reproduziu o JSON de legendas. Os 6 testes focados passaram, incluindo projeção, cauda descoberta, offset com quadro parcial, ordem dos cues, duração incompatível, UTF-8 e WAV malformado.
- A descoberta Node completa reportou 52 testes, 28 aprovados, 16 falhas e 8 ignorados. As falhas observadas incluíram `EPERM` ao criar fixtures, `ENOENT` em assets de rig e chamadas de ferramentas, e a dependência `ajv/dist/2020` ausente. As buscas Python retornaram 103 antes de rodar testes porque o interpretador 3.12 apontado pela venv está ausente.
- O registro de evidências está neste relatório. A escrita dos logs de execução no worktree recebeu acesso negado. O próximo passo é preparar o ZIP no ambiente autorizado, executar os dois reconhecedores e anexar ao relatório os hashes e as métricas reais antes da revisão audiovisual.
