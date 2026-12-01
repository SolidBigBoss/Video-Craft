# AUDIO-BATCH-015 · Auditoria e variante de mix

**Marco de 2026-12-01 · `feature/editorial-audio-polish-015` · base `1cbc2e9`.** O handoff e o mix 014 foram reproduzidos pelos scripts integrados. A comparação SHA-256 dos 26 arquivos de handoff e mix, nos dois idiomas, confirmou igualdade com os originais. A variante 015 está em `outputs/episode-batch-015-audio/{pt-BR,en-US}/`, com WAVs, stems, legendas, manifesto e comparação por beat. A entrega é candidata a revisão interna.

## Comparação acústica

| Locale e versão | Duração · quadros | LUFS-I | dBTP | Diálogo sobre trilha na fala, dB | Diálogo sobre fundo na fala, dB | Trilha na pausa, dBFS RMS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PT-BR 014 | 36,4 s · 1.092 | −15,50 | −6,47 | 30,46 | 28,38 | −41,13 |
| PT-BR 015 | 36,4 s · 1.092 | −15,52 | −6,47 | 22,46 | 22,06 | −33,13 |
| EN-US 014 | 38,6 s · 1.158 | −15,51 | −5,32 | 29,26 | 27,26 | −41,91 |
| EN-US 015 | 38,6 s · 1.158 | −15,51 | −5,15 | 21,26 | 20,90 | −33,91 |

O FFmpeg mediu LUFS-I e true peak do master WAV. A auditoria classificou janelas de 10 ms pela narração seca a −40 dBFS RMS, com janelas finais encurtadas na fronteira do beat. As razões são calculadas pela energia nas mesmas janelas. O fundo soma música, ambiente e Foley antes de medir o RMS. O percentual de tempo com trilha a partir de −40 dBFS passou de 0,3% a 38,4% durante fala e de 22,7% a 46,3% nas pausas em PT-BR. Em EN-US passou de 0,8% a 43,3% e de 12,7% a 43,4%. O limiar serve para comparar mixagens. A audibilidade em celular depende de reprodução e escuta.

| Beat | Maior pausa PT / EN, ms | Diálogo sobre fundo PT, dB 014 → 015 | Diálogo sobre fundo EN, dB 014 → 015 |
| --- | ---: | ---: | ---: |
| Hook | 697 / 580 | 28,02 → 21,78 | 26,99 → 20,88 |
| Setup | 663 / 660 | 29,21 → 22,96 | 28,26 → 21,99 |
| Escalada | 707 / 623 | 27,05 → 20,52 | 26,57 → 20,00 |
| Virada | 747 / 620 | 27,65 → 21,14 | 25,41 → 18,80 |
| Revelação | 703 / 570 | 28,48 → 22,41 | 27,25 → 21,00 |
| Button | 893 / 760 | 30,14 → 23,85 | 28,80 → 22,62 |

As pausas da locução totalizam 10,36 s em PT-BR e 10,05 s em EN-US em ambas as versões, incluindo intervalos entre palavras, caudas dos takes e reserva de montagem. O button tem as maiores pausas contínuas dentro de um beat. O 015 conserva a diferença de cerca de 1,2 dB entre idiomas na relação voz/trilha durante fala. A virada EN-US conserva a menor margem de diálogo sobre fundo, 18,80 dB. O gate de 18 dB por beat foi uma escolha para esta comparação. O gate comercial v1 mantém revisão humana obrigatória.

## Decisão de mix

O 015 é a primeira opção para a próxima comparação em reprodução. O 014 segue como referência com trilha mais discreta. O ganho de 8 dB na trilha reaproveita a composição original de piano e clarinete, a automação de ducking e os fades do 014. O Foley existente recebeu +6 dB e rampas lineares de 20 ms nas pontas dos cues. Seus níveis nas pausas passaram de −63,49 a −57,48 dBFS em PT-BR e de −62,37 a −56,37 dBFS em EN-US. O Foley continua restrito à reserva após os takes. Foram preservados os arquivos de narração, diálogo, ambiente e captions, com os mesmos bytes. A soma dos stems reconstrói o master com erro máximo de uma unidade PCM16. Foram usados apenas os stems locais do 014.

Os cues foram vinculados por manifesto aos planos `field-question` (textura rural), `field-edge` (trigo seco), `rural-response` (vegetação e passo seco) e `open-field` (retorno ao campo). Cada cue foi conferido dentro dos limites do plano correspondente e da reserva de voz, nos dois idiomas. Os hashes das timelines de entrada estão nos manifests 015. A posição acústica e a relação com a ação ficam pendentes de reprodução com imagem.

| Master 015 | SHA-256 |
| --- | --- |
| PT-BR | `56ee663b1850306de6b3083cfc7cd27f52c8dddd065d19363f62e03f2980a8cb` |
| EN-US | `880dd6868ff14d84c7762bb517791d9257806e9af3dcadc5aff52e289cf028eb` |

## Captions e alinhamento

O pacote mantém 17 cues PT-BR e 18 EN-US. Os limites externos de cada take foram obtidos por atividade RMS. Os cortes internos são estimativas proporcionais à contagem de letras das frases editoriais. O SRT arredonda para milissegundos. A timeline visual 014 tem sua própria segmentação de 16 cues por idioma. Uma revisão com MP4 deve identificar qual segmentação o corte efetivamente usa.

Para medir as fronteiras internas, testar alinhamento forçado local da transcrição congelada com o WAV isolado de cada beat. Usar um modelo acústico por idioma com suporte confirmado a PT-BR e EN-US, por exemplo um alinhador CTC com vocabulário que cubra a transcrição normalizada. Gravar o SHA-256 do áudio, da transcrição e do modelo, versão do alinhador, normalização de números e pontuação e palavras rejeitadas. Exportar intervalos ordenados em amostras, com fim exclusivo, adição do offset do beat e confiança quando disponível. Validar texto integral, limites e monotonicidade pelo contrato `portable_alignment`. Usar os inícios/fins das palavras alinhadas como base das frases, com revisão de leitura no quadro. Antes de promover, anotar manualmente fronteiras em takes curtos dos dois idiomas e medir erro absoluto mediano/P95 e cobertura, incluindo pausas e palavras de baixa confiança. Essa experiência fica pendente de um alinhador e modelos locais autorizados.

## Reprodução e testes

Node v24.22.3 e FFmpeg 9.1 local. Executar na raiz do worktree, com nomes de replay novos e o destino 015 ainda ausente para a geração. Os comandos de verificação podem rodar novamente sobre os artefatos entregues.

```powershell
$ff = (Resolve-Path '../Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe').Path
$cli = 'Production/localization/episode_audio_014'
node "$cli/audio-batch-014.mjs" handoff $ff episode-batch-014-audio-replay015-handoff
node "$cli/audio-batch-014.mjs" mix $ff episode-batch-014-audio-replay015-mix
node "$cli/verify-audio-batch-014.mjs" $ff
node "$cli/verify-audio-batch-014.mjs" $ff episode-batch-014-audio-replay015-mix episode-batch-014-audio-replay015-handoff
node "$cli/audio-batch-015.mjs" audit $ff
node "$cli/audio-batch-015.mjs" candidate $ff '../Video Craft/tools/episode-batch-014'
node "$cli/verify-audio-batch-014.mjs" $ff episode-batch-015-audio
$env:VC_AUDIO_015_ARTIFACTS = (Resolve-Path outputs).Path
node --test Production/tests/audio-batch-015.test.mjs
```

- **Focado: 3/3.** Fixtures PCM sintetizadas curtas e manifests reais verificaram métricas, UTF-8, rejeição de hash inválido e travessia, vínculo com plano e preservação da grade, narração e captions. A primeira execução revelou divergências na estrutura real de `fps` e `audio` da timeline e uma asserção de texto imprecisa no teste. Corrigidas e cobertas no resultado final. Logs `audio-batch-015-focused-final.log` e `audio-batch-015-verify-candidate.log`.
- **Verificação de mídia.** O verificador 014 passou sobre o original, o replay e o 015. Decodificou os WAVs, confirmou os 12 takes PCM e padding zero, texto das legendas, hashes, dimensões de áudio, loudness, true peak e reconstrução do master. A repetição da geração 015 retornou `Candidate already exists` e preservou os 20 hashes. Logs `audio-batch-015-verify-{original,replay,candidate}.log`, `audio-batch-015-replay-hashes.log` e `audio-batch-015-overwrite.log`.
- **Suíte Node em espelho isolado.** Arquivos de testes descobertos com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e executados com `node --test --test-reporter=tap --test-concurrency=2 @tests`. A primeira rodada teve 64 aprovados, 27 falhas e 16 pulos. A segunda acrescentou fixtures locais disponíveis, as cópias de referência de dois textos com os hashes esperados e FFmpeg no PATH do processo. Resultado final de **111 testes, 84 aprovados, 11 falhas e 16 pulos**. Os três testes 015 e o contrato de aposentadoria do rasterizador passaram. As falhas restantes reportaram insumos legados ausentes no espelho ou executáveis esperados em caminhos fixos de testes antigos. O smoke Node do rasterizador permaneceu desativado. Logs `audio-batch-015-node-full.log`, `audio-batch-015-node-full-recheck.log` e `audio-batch-015-suite-location.log`.
- **Python.** O launcher local `../Video Craft/tools/piper-venv/Scripts/python.exe` retornou 103 antes de iniciar `-B -m unittest discover -s tests -v` em Production e Dashboard às 13:24 BRT. O erro foi `No Python at` para o interpretador-base Python 3.12. Logs `audio-batch-015-python-{Production,Dashboard}.log`.

O PowerShell recebeu `UnauthorizedAccessException` ao gravar em `Production/logs/tests/` por volta de 13:21 BRT. Os logs indicados foram gravados em `outputs/`, dentro do worktree. A próxima etapa é comparar 014 e 015 com o mesmo corte e volume em celular, conferir inteligibilidade e Foley, revisar captions e fechar QA independente, direitos e revisão editorial. Nenhuma mídia foi publicada ou transferida.
