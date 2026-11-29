# AUDIO-BATCH-009 — skills portáteis e alinhamento

**2026-11-29 · VC-009-SKILLS · base 759a73b.** Nove skills e master prompt revisados. Interface de alinhamento e importador local de Rhubarb validados com fixtures. Baseline RMS validado com os dois takes reais do ciclo 008. A execução do Rhubarb ficou bloqueada no acesso ao binário.

## Auditoria das skills

As nove missões, entradas e saídas foram comparadas com a base. O manifesto v0.2 permanece em vigor. O contrato essencial continua dentro de cada `SKILL.md` porque o worker recebe o conteúdo desse arquivo. A [seleção de perfis](../../../Production/skills/profiles.md) registra as escolhas no plano que acompanha o brief. As correções aprovadas para o narrador, o gate comercial, a voz Piper e os adaptadores de motor entram quando o episódio seleciona esses perfis.

| Skill | Entregável | Prática mantida ou explicitada |
|---|---|---|
| content-research | research.json | Evidência por afirmação, certeza, divergências e bloqueio de pontos centrais |
| script-engine | script.json | Gancho verificável, desfecho, ação observável e adaptação por locale |
| art-direction | style.json | Hierarquia, legibilidade, referências e direitos |
| character-design | characters.json | IDs, continuidade visual e compatibilidade dos assets |
| audio-engine | audio.json e áudio | Duração medida, faixas separadas, escuta e cues independentes de legendas |
| storyboard-engine | storyboard.json | Planos, camadas, câmera, ritmo, fontes e timing após medir a voz |
| rendering-engine | render.json e MP4 | Adaptador escolhido, rascunho, quadros críticos e validação do export |
| quality-assurance | qa.json | Evidência do vídeo efetivo, reparos por camada e revisão humana pendente sem playback |
| publishing | publishing.json | Metadados por locale, QA aprovado e autorização explícita para publicar |

A [referência de composição](../../../Production/skills/rendering-engine/references/composition.md) registra procedência e licenças da síntese autoral. A consulta usou o índice e as orientações oficiais que remetem a creative/keyframes, a skill oficial da CLI, os manuais de render/check, as skills do Remotion e a especificação Agent Skills. Os arquivos históricos individuais de creative/keyframes não retornaram por acesso direto. A síntese desses temas se apoia nas descrições e orientações oficiais acessíveis. Nenhum comando externo de instalação ou telemetria foi executado.

## Opções de alinhamento

| Método | Saída aplicável | Dependência e limite |
|---|---|---|
| RMS 008 | Estados de abertura em frames | Mede amplitude da voz. Disponível localmente. Sem fronteiras de palavras ou fonemas. |
| Rhubarb | Cues para o inventário de formas de boca | `pocketSphinx` para inglês, com diálogo opcional, e `phonetic` para português. Sem timestamps de palavras/fonemas nem confiança numérica na saída de cues. Código principal MIT. Conferir componentes da distribuição. [Manual](https://github.com/DanielSWolf/rhubarb-lip-sync/blob/master/README.adoc), [licenças](https://github.com/DanielSWolf/rhubarb-lip-sync/blob/master/LICENSE.md). |
| Montreal Forced Aligner | Camadas TextGrid de palavras e fonemas para transcrição conhecida | Requer ambiente local, dicionário e modelo acústico compatíveis com locale. Verificar palavras fora do léxico e licenças de modelos. O mapeamento para bocas é uma etapa posterior. [Formato oficial](https://montreal-forced-aligner.readthedocs.io/en/latest/user_guide/corpus_structure.html), [licença do código](https://github.com/MontrealCorpusTools/Montreal-Forced-Aligner/blob/main/LICENSE). |
| WhisperX | Timestamps de palavras para transcrição e alinhamento | Requer ambiente de inferência e modelo de alinhamento por língua. Palavras sem representação no modelo podem ficar sem timestamps. Segmentação de legendas e mapeamento para bocas são etapas posteriores. [Documentação e limitações](https://github.com/m-bain/whisperX), [licença do código](https://github.com/m-bain/whisperX/blob/main/LICENSE). |

O primeiro candidato para comparar visemas é Rhubarb, pois sua saída é diretamente útil para o teste de bocas e o pacote Windows é distribuído separadamente. MFA e WhisperX permanecem candidatos quando a necessidade é medir fronteiras de fala. A escolha do importador independente permite validar a interface sem iniciar subprocessos ou alterar o pipeline e mantém separado o resultado acústico da seleção de bocas e legendas. Usei módulos nativos do Node já disponível, acompanhando a implementação do 008, porque o Python 3.12 local não iniciou. A execução depende só de WAV, transcrição e JSON locais fornecidos explicitamente.

## Evidência em mídia local

O teste do 008 verificou hashes e igualdade do PCM entre os takes arquivados em `tools/audio-batch-006/demo-voice-review/` e as faixas em `tools/audio-batch-008/limited-demo/`. O FFmpeg 9.1 mediu e verificou as faixas de 10 s. Os valores abaixo vêm do manifesto e dos cues recalculados pelo verificador. Ambos os takes começam no frame 75 (2,5 s) da mesma timeline de 300 frames.

| Take | Amostras a 48 kHz | Duração isolada | Entradas RMS incluindo repouso inicial | Frames com boca aberta |
|---|---:|---:|---:|---:|
| Faber pt-BR | 119770 | 2,495208 s | 6 | 35 |
| John en-US | 95249 | 1,984354 s | 7 | 31 |

Os cues RMS são monotônicos, têm separação mínima de três frames e voltam a repouso dentro da janela de fala. Nos fixtures técnicos, o importador aceitou 16000 amostras cobertas de um WAV com 16040 amostras a 16 kHz, confirmou round-trip JSON e rejeitou lacunas, sobreposições, cue inválido, duração divergente e WAV truncado. Esse resultado valida a estrutura de importação. O teste A/B em playback e a precisão fonética permanecem pendentes.

## Testes executados no worktree

- Node v24.22.3 e FFmpeg 9.1. Com `VIDEO_CRAFT_AUDIO_FFMPEG` apontando para o FFmpeg compartilhado, `node --test Production/tests/portable-alignment.test.mjs Production/tests/audio-batch-008.test.mjs` passou **7/7**, sem skips. Inclui quatro testes novos com fixtures e três do 008, dos quais dois exercitam a mídia real.
- `node --test` com FFmpeg compartilhado no `PATH` e em `VIDEO_CRAFT_AUDIO_FFMPEG` registrou **54 testes, 37 passaram, 9 falharam e 8 foram pulados**. Sete falhas procuraram FFmpeg em caminho fixo dentro do worktree, uma procurou `tools/rig-batch-007/narrator-candidate/manifest.json` e outra `Production/characters/references/narrator-v1.png`. Os oito skips são do handoff de arte 008, condicionado a `VC_ART_008_FFMPEG` e ao pacote correspondente. A primeira execução, antes de complementar o PATH, registrou 50 testes com 32 aprovados, 10 falhas e 8 skips.
- `python -B -m unittest discover -s Production/tests -v` e `py -3.12 -B -m unittest discover -s Dashboard/tests -v` ficaram bloqueados porque os comandos não estavam acessíveis. Os executáveis de ambos os venvs compartilhados apontaram para uma instalação-base de Python indisponível. A validação Python de Agent Skills também depende desse interpretador.
- Verificação PowerShell comparou missões e I/O das nove skills à base, conferiu os metadados de todas e resolveu 12 referências locais. `git -c core.safecrlf=false diff --check` passou.

## Próxima execução

A verificação local da URL do ZIP Windows da release v1.14.0 falhou com `WebException` de conexão. A busca local não encontrou `rhubarb`, `mfa` ou `whisperx` disponíveis. Para reproduzir a verificação de acesso:

```powershell
Invoke-WebRequest -UseBasicParsing -Method Head -TimeoutSec 10 'https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Windows.zip'
```

Com a release disponível e auditada, siga o [procedimento local](../../../Production/localization/portable_alignment/README.md) para produzir e validar JSON para os dois takes. Compare cobertura e mudanças de boca com o RMS, depois faça revisão independente em playback. Para retomar a suíte geral, disponibilize os insumos legados e Python no ambiente isolado previsto pelo coordenador.

As alterações estão na branch `feature/portable-production-skills`, sem commit, push, publicação ou upload de mídia.
