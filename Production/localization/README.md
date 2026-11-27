# Localização e áudio

O pacote v1 é um artefato local de revisão. O mesmo `scene_id` e a mesma duração inteira em milissegundos valem para todos os idiomas. Novos builds usam as localidades ativas presentes no projeto, `en-US` e `pt-BR`. A localidade primária precisa estar ativa. Projetos e pacotes v1 históricos continuam legíveis com `es-419`.

O [relatório do lote 005](../../docs/development/reports/AUDIO-BATCH-005-REPORT.md) inclui o inventário e os comandos para gerar e verificar amostras de música, Foley e voz.

## Entradas e saídas

- [example.json](example.json) descreve duas cenas fictícias de quatro segundos, com texto localizado, pronúncia para síntese (`spoken_text`), legendas temporizadas e título e descrição. As cenas são contíguas e na ordem do arquivo. Cadastre cada fato editorial com declaração e fonte em `facts` e vincule seus IDs em cada cena e adaptação. A validação mantém os IDs invariantes. A equivalência semântica, a precisão da tradução e a correspondência de cada cue com a fala exigem revisão humana.
- `--me` recebe um WAV PCM16 estéreo a 48 kHz da duração exata da timeline. Prepare M&E sem fala, alinhado ao corte visual. O stem de voz coloca cada clipe no início do primeiro cue da cena, com silêncio antes e depois. O clipe deve caber até o fim do último cue. A CLI rejeita excesso de duração, silêncio ou nível de pico inadequado.
- `--voices` recebe um JSON como [example-voices.json](example-voices.json). Os caminhos são relativos ao diretório desse JSON. O Piper lê o arquivo `MODELO.onnx.json` ao lado de `MODELO.onnx`. A CLI confere essa associação, os dois SHA-256 e a localidade da configuração. O operador verifica a cadeia de licenças e registra origem e atribuição. `--fixture` autoriza tons sintéticos nos idiomas sem voz e no M&E quando omitido.
- A saída contém `me.wav`, projeto, manifesto e, por idioma, clipes WAV por cena, `voice.wav`, `mix.wav`, SRT, VTT e metadados JSON. O mix usa M&E a 0,25 da amplitude de referência e ajuste de ganho em função da loudness medida. A entrega exige −16 ± 1 LUFS integrados e pico verdadeiro ≤ −1 dBTP. Esses limiares são escolhas de engenharia para a amostra. Verificação independente de inteligibilidade, dinâmica e sincronismo visual segue pendente.
- O manifesto guarda a timeline, tipo e proveniência dos assets, duração e tempo de geração de cada clipe, níveis de áudio e hashes dos arquivos. O verificador mede novamente as trilhas e reconstrói a posição de cada cena no stem. Diretórios de saída precisam ser novos. Uma falha de build deixa o destino sem pacote parcial.

## Reproduzir a amostra

No PowerShell, na raiz do worktree, use o Python 3.12 instalado e o diretório local ignorado.

```powershell
$ff = 'D:\Video Craft\tools\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe'
$env:PYTHONUTF8 = '1'
python -m Production.localization --ffmpeg $ff build Production/localization/example.json tools/audio-batch-002/tones-repeat --fixture
python -m Production.localization --ffmpeg $ff verify tools/audio-batch-002/tones-repeat
```

Para sintetizar, copie o registro de vozes e os arquivos validados para a pasta descrita no [relatório](../../docs/development/reports/AUDIO-BATCH-002-REPORT.md). Acrescente `--voices tools/audio-batch-002/voices.json --piper PATH` ao build e use um novo destino. Omita `--fixture` quando todas as vozes e o M&E reais estiverem disponíveis.

## Entrega futura ao contrato 0.2

Mantenha o pacote v1 como artefato separado. Para um adaptador posterior, valide o pacote, selecione a localidade primária e entregue exclusivamente o stem `voice.wav` dessa localidade como o asset com papel `narration` do `audio-engine`. Copie-o para `assets/` no workspace privado do worker e use o SHA-256 e a duração WAV medida no manifesto 0.2. A adaptação só pode promover áudio real e licenciado. Os demais idiomas, o M&E, mixes e captions ficam no pacote de localização para consumo explícito por etapas futuras. Um adaptador e um contrato específico de distribuição precisarão vincular o hash do corte visual e do pacote, além da revisão independente. Os consumidores 0.2 atuais continuam usando seu único WAV de narração.

## YouTube Studio

Em uma publicação futura autorizada, confirme o acesso a recursos avançados e a disponibilidade de áudio multilíngue para o vídeo. Use um master visual neutro com um único mix primário en-US. Na versão desktop do Studio, abra **Idiomas**, selecione o vídeo, adicione cada idioma e use **Adicionar** em **Dublagem** para anexar o arquivo de áudio completo. A faixa deve ter duração próxima à do vídeo. Confirme o seletor de cada localidade, especialmente espanhol latino-americano. Se já houver uma dublagem automática no idioma, a documentação exige removê-la antes de anexar a própria. O fluxo de MLA é por faixa de áudio separada no Studio. [Ajuda do YouTube sobre MLA](https://support.google.com/youtube/answer/13338784)

Na seção de legendas, escolha **Enviar arquivo** com marcação de tempo e use o SRT UTF‑8 de cada idioma. Preencha as traduções de título e descrição com os respectivos `metadata.json`. Revise a prévia em todos os idiomas. Reserve o comando **Publicar** e o teste não listado para quando houver autorização. [Legendas no Studio](https://support.google.com/youtube/answer/2734796), [formatos de legenda](https://support.google.com/youtube/answer/2734698), [títulos e descrições traduzidos](https://support.google.com/youtube/answer/6289575)
