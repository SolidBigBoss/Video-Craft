# AUDIO-BATCH-006 — direção sonora e abertura de boca do narrador

27 de novembro de 2026 · `feature/narrator-sound-sync`

A demo instrumental de 15 s foi gerada e verificada em `tools/audio-batch-006/demo/`. O gerador e o verificador estão em `Production/localization/audio-batch-006.mjs`. A composição original reutiliza os timbres aditivos e a síntese Foley do lote 005. Piano, clarinete e xilofone conduzem a caminhada. A apresentação abre espaço para a fala, o trompete acentua o susto, o xilofone acompanha o salto e o piano encerra a cena. O piscar aos 45 quadros tem marcador visual e fica sem Foley próprio.

| Arquivo no diretório da demo | Objetivo |
| --- | --- |
| `music.wav`, `ambience.wav`, `sfx.wav` | Trilha original, ambiente e Foley em stems separados de 15 s |
| `foley-*.wav` | Seis clipes isolados para passos, susto, salto e aterrissagem |
| `voice-en-US.wav`, `voice-pt-BR.wav` | Stems silenciosos com janela de fala reservada |
| `music-*-ducked.wav`, `demo-mix-*.wav` | Música que recebe ducking quando há fala e mix de revisão por idioma |
| `mouth-en-US.json`, `mouth-pt-BR.json` | Handoff de animação, atualmente com método `pending-voice` e lista vazia |
| `timeline.json`, `manifest.json` | Grade em quadros e amostras, fases, offsets, métricas, tentativas Piper e SHA-256 |

A grade divide os 450 quadros em repouso, caminhada, apresentação, surpresa e comemoração. Os arquivos PCM usam 48 kHz, 16 bits e dois canais. Cada quadro abrange 1.600 amostras por canal. A janela de fala é [180, 270), equivalente a [288.000, 432.000) amostras. O verificador reconstruiu o stem de Foley a partir dos clipes nos offsets 168.000, 216.000, 264.000, 432.000, 600.000 e 648.000. O maior desvio entre o pico RMS medido e o pico planejado foi de 1.520 amostras no salto, dentro da tolerância de um quadro.

Ambos os mixes têm 720.000 amostras por canal, −16,03 LUFS-I e −1,41 dBTP, dentro dos limites de −16 ± 1 LUFS-I e teto de −1 dBTP. Ambos têm o mesmo SHA-256 porque os stems de voz estão silenciosos. SHA-256 do manifesto entregue: `c8ec8d549d2af23b165f643a89d8e701249272ee8165829b83b2e15d722b8c07`.

## Voz e animação

As frases solicitadas foram mantidas: “Ready? Let's find out!” e “Pronto? Vamos descobrir!”. O código verificou os hashes dos pesos e da configuração adjacente, idioma e atribuição dos modelos locais Norman, John e Faber. Foram seis tentativas reais, dois perfis por modelo, com `length_scale` 1,06 e 0,94 e sem alteração artificial de pitch. Todas retornaram 103 antes de sintetizar, pois a venv referencia um Python 3.12 indisponível. O diagnóstico limitado está em `Production/logs/diagnostics/audio-batch-006-piper.json`.

Quando houver voz, o build conserva as tomadas válidas para comparação. A primeira válida na ordem Norman, John ou Faber, com perfil padrão antes do rápido, entra provisoriamente no mix do respectivo idioma. O código recusa tomadas fora da janela e registra duração, nível e extensão da atividade de boca. A abertura aproximada é derivada do RMS da voz isolada, um valor por quadro, com as poses `closed`, `slightly-open` e `open`. O cálculo foi exercitado com uma fixture de níveis conhecidos. A síntese bem-sucedida e o fluxo completo com voz aguardam o runtime local. Alinhamento fonético, prosódia percebida, continuidade, sincronização com o rig e QA independente permanecem pendentes.

## Reprodução local e evidências

A partir da raiz do worktree Audio, o coordenador pode repetir a síntese usando uma instalação local funcional do Piper assim que o Python referenciado estiver acessível. Use um nome novo para preservar a demo entregue.

```powershell
$ff = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$piper = 'D:/Video Craft/tools/piper-venv/Scripts/piper.exe'
$python = 'D:/Video Craft/tools/b6-venv/Scripts/python.exe'
$cli = 'Production/localization/audio-batch-006.mjs'
node $cli build demo-voice-review $ff $piper
node $cli verify demo-voice-review $ff
node $cli verify demo $ff
$env:VIDEO_CRAFT_AUDIO_FFMPEG = $ff
node --test Production/tests/audio-batch-006.test.mjs Production/tests/retro-audio.test.mjs
node --test Production/tests/*.test.mjs Production/engines/huashu/test-pilot-004.mjs
Push-Location Production
try { & $python -m unittest discover -s tests -v } finally { Pop-Location }
& $python -m unittest discover -s Dashboard/tests -v
```

- Node 24.22.3 e FFmpeg 9.1. Build e verificação da demo retornaram 0. Logs `Production/logs/tests/audio-batch-006-build.log` e `audio-batch-006-verify.log`.
- A suíte completa Node executou 12 testes, com 11 aprovados, 1 falha e 0 pulados. O teste preexistente de encode Rubber Hose busca o FFmpeg em um caminho fixo dentro do worktree Audio e retornou `ENOENT`. O FFmpeg compartilhado funcionou nos testes de áudio. Log `audio-batch-006-node.log`.
- As duas suítes Python retornaram 103 antes da descoberta. Logs `audio-batch-006-python-production.log` e `audio-batch-006-python-dashboard.log`.
- A primeira tentativa de build encontrou um chunk adicional no WAV escrito pelo FFmpeg. A saída PCM em modo bitexact passou na verificação do formato e da contagem de amostras.
- A execução focada de áudio passou 5/5, sem pulados, conforme `audio-batch-006-focused.log`. Uma repetição da suíte completa detectou uma variação no comprimento de um stem. O mix passou a preencher e cortar as saídas dos filtros pela contagem explícita de 720.000 amostras.
