# Pilot batch 004 — integração audiovisual

27/11/2026. Revisão local, sem publicação. Master Huashu de 42 segundos com seis cenas, 1080×1920, 30 fps, 1260 quadros; hash do master original conferido contra evidence.json. Speech-lines original de três traços, ancorado no bico, no cue 15–32 com pico 23; prancha dos quadros 14, 23, 33 inspecionada. A vocalização é Foley sintético inspirado no emu, não gravação zoológica.

Diretório: Production/channels/canal-historia/episodes/guerra-dos-emus/outputs/pilot-batch-004/integrated-review
- guerra-dos-emus-pt-BR.mp4: Faber, roteiro ampliado, 38,66 s de janelas de fala (92,0%), atividade RMS 33,22 s (79,1%).
- emu-war-en-US-john.mp4: John, 37,99 s de janelas (90,5%), atividade RMS 30,70 s (73,1%).
- emu-war-en-US-norman.mp4: Norman, 32,14 s de janelas (76,5%), atividade RMS 24,34 s (58,0%).
- Arquivos SRT/VTT correspondentes, JSON de evidência e pranchas. Aberturas de 6 s para comparação.

A atividade RMS usa blocos de 10 ms acima de -42 dBFS, e a cobertura de frases inclui silêncios internos. Baseline Faber: 17,30 s de atividade RMS (41,2%). Não confundir medida acústica com naturalidade, inteligibilidade ou qualidade editorial. As duas vozes inglesas foram obtidas gratuitamente, na revisão e70533d22ac02da609b7427dd1a8bd5349295e98; os arquivos correspondem aos MD5 publicados em voices.json e seus SHA-256 estão fixados no código. Referência https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md. Espanhol permanece pendente de licença e síntese.

Testes: compilação JS e teste real do pacote de áudio passaram; builds Faber, Faber-flow, Faber-narrative, Norman e John passaram; teste do efeito de fala 2/2; todos os três MP4 finais decodificados integralmente com -xerror, FFprobe confirmou 42 s, 1260 quadros e faixa de áudio; hashes finais conferidos. Não houve escuta/reprodução humana integral nesta sessão. QA editorial pendente de avaliação do usuário. Modelos e mídias mantidos fora do Git.
