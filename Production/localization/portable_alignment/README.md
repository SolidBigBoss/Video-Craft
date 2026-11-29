# Alinhamento portátil

`align({ audio, transcript, locale }, provider)` recebe bytes de um WAV PCM16 mono ou estéreo, transcrição do take e um locale. O provider síncrono recebe as mesmas entradas e a base de tempo medida. Ele devolve `method`, `limitations`, `words`, `phonemes`, `visemes` e `captions`. Use listas vazias para trilhas de alinhamento indisponíveis e `null` quando não houver legendas. Cada intervalo tem `start`, `end`, `label` e `confidence` (0 a 1 ou `null`). Os limites são inteiros em amostras do take isolado, com fim exclusivo. Dentro de cada trilha, os intervalos precisam estar ordenados e sem sobreposição.

A saída inclui SHA-256 do WAV, locale, taxa e duração em amostras, método e limitações. `alignment.words` e `alignment.phonemes` representam fronteiras acústicas disponíveis. `cues.visemes` e `captions` são saídas independentes. O compositor aplica o offset do take e mapeia o inventário de visemas para os assets selecionados. A legenda pode ser segmentada a partir de palavras revisadas em uma etapa separada. O resultado do alinhamento é um arquivo auxiliar ao manifesto v0.2.

O importador Rhubarb valida o JSON e a cobertura contínua até a duração declarada. O Rhubarb trunca a duração a centésimos de segundo. A fração restante fica sem cue. O adaptador ignora `metadata.soundFile`, preserva os códigos originais da ferramenta e retorna confiança e legenda indisponíveis. A associação entre o JSON e o WAV precisa ser estabelecida na geração. Duração compatível e hash do WAV não autenticam um JSON recebido.

## Repetir com ferramenta local auditada

Use o executável Windows da [release Rhubarb v1.14.0](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0) após conferir origem, integridade, conteúdo do ZIP e licenças de dependências e modelos. Guarde executável, artefatos auxiliares e saídas em `tools/` ignorado.

Na raiz do worktree, com o executável auditado no caminho indicado:

```powershell
$exe = 'tools/audio-batch-009/rhubarb/rhubarb.exe'
$scratch = 'tools/audio-batch-009'
$takeRoot = 'tools/audio-batch-006/demo-voice-review'
$manifest = Get-Content 'tools/audio-batch-008/limited-demo/manifest.json' -Raw -Encoding utf8 | ConvertFrom-Json
foreach ($locale in 'pt-BR','en-US') {
    $recognizer = @{ 'pt-BR' = 'phonetic'; 'en-US' = 'pocketSphinx' }[$locale]
    $take = $manifest.narration.$locale
    $wav = Join-Path $takeRoot $take.file
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $wav).Hash -ne $take.sha256) { throw 'Take alterado' }
    $transcript = Join-Path $scratch "$locale.txt"
    $raw = Join-Path $scratch "$locale.raw.json"
    $normalized = Join-Path $scratch "$locale.alignment.json"
    if ((Test-Path $raw) -or (Test-Path $normalized) -or (Test-Path $transcript)) { throw 'Use uma pasta de execução vazia para as saídas' }
    $utf8 = [Text.UTF8Encoding]::new($false)
    [IO.File]::WriteAllText((Join-Path (Get-Location) $transcript), $take.text, $utf8)
    $argsRhubarb = @('-r', $recognizer, '-f', 'json', '-o', $raw)
    if ($locale -eq 'en-US') { $argsRhubarb += @('-d', $transcript) }
    & $exe @argsRhubarb $wav
    if ($LASTEXITCODE -ne 0) { throw 'Falha na execução do Rhubarb' }
    $output = node Production/localization/portable_alignment/import-rhubarb.mjs $locale $recognizer $wav $transcript $raw
    if ($LASTEXITCODE -ne 0) { throw 'Falha na validação do alinhamento' }
    [IO.File]::WriteAllLines((Join-Path (Get-Location) $normalized), [string[]]$output, $utf8)
}
```

Na comparação, some o offset de 120000 amostras do ciclo 008 aos limites de cada take antes de confrontar os frames RMS (1600 amostras/frame a 30 fps). Registre duração medida, cobertura temporal e contagem de mudanças de estado. Em revisão manual, confira início, pausas, fim e consoantes visíveis ao ouvir e ver os mesmos takes com um mapeamento de bocas explícito. Para avaliar precisão de fronteiras, use anotação humana independente.
