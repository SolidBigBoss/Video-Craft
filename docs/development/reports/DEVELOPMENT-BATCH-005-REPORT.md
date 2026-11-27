# Desenvolvimento 005 · estudo Rubber Hose

27/11/2026 · `feature/rubber-hose-motion` · revisão local.

## Amostra para revisão

Diretório local: `D:\Video Craft\Production\channels\canal-historia\episodes\guerra-dos-emus\outputs\pilot-batch-005-final`.

| Arquivo | Finalidade |
| --- | --- |
| `visual.mp4` | Amostra silenciosa de 8,000 s, H.264, 1080 × 1920, 30 fps, 240 quadros decodificados e trilha única de vídeo |
| `contact-sheet.png` | Quadros 0, 42, 110, 166, 216 e 239, em ordem de leitura |
| `cues.json` | Caminhada, reação, gesto e pausa com início, pico e fim em segundos e quadros |
| `ffprobe.json` | Fluxo, duração, contagem e timestamps de apresentação |
| `evidence.json` | SHA-256 de cinco artefatos e estado editorial pendente |
| `commands.jsonl` | Compilação, rasterização, encode, mux, probe, decodificação e prancha, todos com saída 0 |

O SHA-256 de `visual.mp4` é `cecbebfe04c4748023c179ba7bf51827a71ad5239061e2bc75418956577ab62e`. A verificação independente recalculou os cinco hashes, repetiu o probe e decodificou o MP4 inteiro com `-xerror`. O master 004 manteve o SHA-256 `0617333cc53fc93ed79971fbc0cf421fd8a7bb271b58e761d3719ddf0e510167`. As saídas do 005 foram criadas em diretórios novos, abaixo de `outputs/`.

Na primeira prancha, o início de um membro ficou exposto na reação. A revisão aplicou a transformação do torso às ancoragens e separou as botas no primeiro quadro. Na prancha entregue, os pés avançam, o pássaro salta durante o recuo, a mão sobe acima do nível dos olhos e o rosto pisca na pausa. A paleta usa verde dessaturado na clareira, vermelho e tons de pele no humano e ocre no pássaro. A composição é desenhada por código, sem texto fixo. O rig e a amostra permanecem provisórios. O playback independente a 1× e a aprovação editorial estão pendentes.

## Decisões de implementação

- Primitivas de movimento por frame com curvas cúbicas para membros, caminhada cíclica, antecipação, squash/stretch limitado, atraso da mão, respiração, poses e parâmetros faciais. O rig original foi separado das primitivas e usa um ID registrado. A cena aceita a ausência de narrador.
- O adaptador usa as dependências diretas e o handoff com hash do orquestrador. O vídeo verificado entra como rascunho, preservando o gate de QA. Os manifests anteriores continuam com o contrato existente. A extensão opt-in e o procedimento de reprodução estão no [README do motor](../../../Production/engines/rubber-hose/README.md).
- A checagem do Huashu saiu com 1 após o Chrome encerrar o CDP com código 1006, inclusive com diretório temporário no workspace. O backend Windows rasterizou a mesma composição com o .NET Framework instalado, e o FFmpeg fez o encode. A checagem nativa permanece bloqueada. O launcher do coordenador não foi usado porque esta execução já é uma sessão ativa e o escopo veda sessões recursivas.

## Testes e limitações

| Comando | Resultado local |
| --- | --- |
| `node --test Production/tests/*.test.mjs Production/engines/huashu/test-pilot-004.mjs`, com `VIDEO_CRAFT_AUDIO_FFMPEG` apontando para o binário local | 7 passaram, 0 falharam, 0 pulados. Inclui encode e decode real de 11 quadros em duas cenas com e sem narrador, hashes, validação de inputs e recusa de destino existente. Log `Production/logs/tests/pilot-batch-005-node.log`. |
| `tools/b6-venv/Scripts/python.exe -m unittest discover -s tests -v`, a partir de `Production` com caminho absoluto para a venv | Saída 103 antes da descoberta. O Python 3.12 base apontado pela venv está indisponível. Log `Production/logs/tests/pilot-batch-005-python-production.log`. |
| `tools/b6-venv/Scripts/python.exe -m unittest discover -s Dashboard/tests -v` | Saída 103 antes da descoberta pelo mesmo motivo. Log `Production/logs/tests/pilot-batch-005-python-dashboard.log`. |
| `ffprobe -v error -count_frames -show_entries stream=codec_name,codec_type,width,height,avg_frame_rate,duration,nb_read_frames -of json visual.mp4` e `ffmpeg -nostdin -v error -xerror -i visual.mp4 -f null -` | Confirmaram uma trilha de vídeo, 1080 × 1920, 30/1 fps, 8,000 s e 240 quadros. Decodificação saiu com 0. Log `Production/logs/tests/pilot-batch-005-media.log`. |
| `node Huashu-Motion/huashu-motion-main/cli/om.js check PROJETO --json` | Saída 1, `page` com CDP 1006. Diagnóstico `Production/logs/diagnostics/pilot-batch-005-huashu.json`. |

O renderizador usa uma única clareira, câmera fixa e um conjunto pequeno de ações. A caminhada usa uma passada aproximada. O teste Python que exercita o handoff real, invalidação e retomada foi incluído, mas aguarda um Python 3.12 funcional. Próximos passos são executar as duas suítes Python nesse ambiente e reproduzir `visual.mp4` a 1× para revisão independente. A opção Huashu requer uma sessão em que o Chrome consiga sustentar a conexão CDP.
