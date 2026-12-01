# ART-BATCH-015 · Direção artística para Guerra dos Emus

**01/12/2026 · `feature/editorial-visual-polish-015` · base `1cbc2e9` · conceitos locais, revisão pendente**

Entregues cinco enquadramentos verticais com os assets do candidato 014. Cada proposta tem PNG limpo de 1080 × 1920, prova com uma legenda PT-BR do corte 014 e coordenadas reutilizáveis. A arte do narrador 012, os arquivos do episódio 014 e o pacote de origem foram usados apenas para leitura quando necessários. A entrega do episódio 015 segue independente destes conceitos.

- [Prancha com cinco propostas](../../../tools/outputs/art-batch-015/scene-concepts.png), 1348 × 554, SHA-256 `87d0f25b8b4e299a01e3efcc1c8206011742c6132ccb409c266a07fafb574163`.
- [Manifesto de conceitos](../../../tools/outputs/art-batch-015/concept-manifest.json), SHA-256 `30d67ee537bf64167029a0f0ff9c3708b356a6371368f79be033a789c80f9504`. Os caminhos dos PNGs são relativos ao manifesto. A leitura do pacote 014 conferiu os hashes de 19 SVGs e 19 PNGs e decodificou os PNGs RGBA com as dimensões declaradas. Nenhum sprite novo foi necessário.

## Diagnóstico das pranchas reais PT-BR do render 014

| Prancha | Observação visual |
| --- | --- |
| 1 | A cerca horizontal e os dois campos de cor situam a lavoura, mas deixam o centro superior sem assunto no gancho. O fundo preto aparece na mudança para o plano amplo, enquanto a pergunta ainda está na tela. O agricultor e os sacos dão escala quando entram. |
| 2 | O preto continua por trás das aves e deixa as patas da ave menor sem referência clara de solo em parte dos quadros. A pose de forrageio e o trigo caído contam a ação, mas ocupam pouco espaço. Quando a legenda menciona o Exército, a cena volta a mostrar sobretudo a cerca. |
| 3 | A alternância de poses e escalas comunica dispersão. O plano de reação recupera cor e expressão, mas repete o enquadramento central ao longo do novo pedido de ajuda. Na segunda tentativa, o emu pequeno sobra isolado contra o preto. |
| 4 | O retorno à cerca fecha o motivo da lavoura. A revelação do nome repete o agricultor em plano frontal e a ave isolada reaparece no button. As legendas brancas sobre fundo escuro são legíveis nas pranchas, mas o bloco do gancho em quatro linhas ocupa mais altura do que os demais. |

As quatro pranchas são `episode-pt-BR.mp4.sheet-1.png` a `sheet-4.png` em `../Video Craft Render/tools/render-batch-014/mix`. SHA-256 em ordem: `bd862cb1ef43f7ee819d978eb9e1c1f52a83a8f5a72a39c854c8c6830aba13d7`, `dba9a5069a00f7dc891700d97a59f7534cd01403791681e9b804cbee5052fedc`, `6ebdd63d8fa3b2e69105d78252144a3de89b7e1c13f75c101b32d6a18ed0fe54`, `d914a8b35a34b4f3ef81cd1134201d8bf9dc00f58638a90889268c653c7990f2`. A timeline PT-BR mix 014 declara céu, colinas e lavoura em `field-question`; a prancha mostra preto acima da lavoura. A divergência ainda precisa ser localizada na cadeia de composição/render do 014. A prova Sharp do lote 015 verifica que essas camadas, quando compostas juntas, cobrem o quadro.

## Handoff para montagem

| Proposta | Uso no corte |
| --- | --- |
| `hook-trigo-e-emu` | Começar no olho do emu, com trigo cruzando a silhueta em primeiro plano. Corte inferior intencional e céu claro para separar a cabeça. |
| `hook-campo-aberto` | Alternativa ampla quando a menção ao Exército ganha destaque. A cerca conduz à silhueta pequena na abertura à direita. Pode ser comparada como segunda abertura ou usada como contraplano. |
| `virada-dispersao` | Passada grande à esquerda e duas poses menores em profundidade. O corte lateral no corpo da ave da frente dá escala, com olhos e bicos dentro do quadro. |
| `virada-novo-pedido` | Aproximar a reação do agricultor. Reservar o lado direito para a figura distante, como indicação de retorno no corte. A legenda intercepta a altura das canelas, abaixo das mãos e da expressão. |
| `revelacao-campo-quieto` | Passar da reação humana para o trigo quebrado e a figura saindo. A legenda da revelação nomeia a campanha sobre o quadro da lavoura. |

No manifesto, aplicar as camadas do fundo à frente. Cada `x/y` posiciona a âncora 014 em pixels de um canvas 1080 × 1920. Os retângulos já arredondados e os recortes da imagem redimensionada permitem repetir a composição com câmera identidade. A região da legenda de prova é `x=108, y=1460, largura=788, altura=210`. Os PNGs limpos permitem ensaiar o corte no backend com as legendas temporizadas e sem texto incorporado. Os planos de prova são estáticos. Verificar em playback o timing do gancho, a leitura das silhuetas menores, a posição dos pés, as legendas PT-BR/EN-US e as áreas seguras de plataforma no celular antes de fechar a montagem. A revisão independente de playback, a avaliação editorial e a aprovação comercial estão pendentes.

## Execução, testes e limites

```powershell
$s = (Resolve-Path '../Video Craft').Path
$sharp = "$s/tools/hyperframes-runtime-013/node_modules/sharp"
$source = 'tools/outputs/art-batch-014/history-candidate'
# Para reconstruir, escolha um destino novo.
$proof = 'tools/outputs/art-batch-015-recheck'
node Production/characters/art_batch_015/build.mjs $proof $source $sharp
$env:VC_ART_015_ROOT = (Resolve-Path $proof).Path
$env:VC_ART_015_SHARP = $sharp
node --test Production/characters/art_batch_015/build.test.mjs
```

- Node v24.22.3 e Sharp 0.35.6 geraram a prancha e os dez quadros. Fontconfig reportou cache não gravável durante o build, com código 0. Os rótulos e legendas foram conferidos visualmente na prancha final. Log `art-batch-015-build.log`.
- FFmpeg local decodificou os 11 PNGs com `-nostdin -v error -xerror -i ARQUIVO -f null NUL`. Onze saídas 0. Log `art-batch-015-decode.log`.
- Testes focados **2/2**, incluindo hashes dos artefatos e do pacote, posições e clips, rejeição de camadas inválidas, dimensões e opacidade integral das cinco composições. Log `art-batch-015-focused.log`.
- Suíte ampla com `rg --files Production Dashboard -g '*.test.mjs' -g '*.test.cjs' -g '*.test.js' -g 'test-*.mjs'` e `node --test --test-reporter=tap --test-concurrency=2`. Antes de incluir os testes 015, 108 testes, 69 passaram, 22 falharam, 17 foram pulados. Na rodada final, **110 testes, 71 passaram, 22 falharam, 17 foram pulados**, com os mesmos nomes de falha nas duas rodadas. Os logs registram fixtures locais ausentes, falha ENOENT na preparação de PNG técnico e `Empty or changed asset` nas fixtures de timeline. O smoke Node do rasterizador legado ficou pulado e a guarda de desativação passou. Logs `art-batch-015-node-full.log` e `art-batch-015-node-final.log`.
- `../Video Craft/tools/piper-venv/Scripts/python.exe -B -m unittest discover -s tests -v` em Production e Dashboard retornou 103, com `No Python at` para o interpretador-base 3.12, antes da descoberta. `python` e `py` não estavam no PATH. Logs `art-batch-015-python-Production.log` e `art-batch-015-python-Dashboard.log`.

Os registros ficam em `Production/logs/tests/`. O pacote com mídia fica na área ignorada `tools/outputs/`. Não houve commit, push, publicação ou execução do rasterizador legado.

## Marco de desenvolvimento

- **01/12/2026** · Quatro pranchas 014 inspecionadas, cinco composições 015 geradas e handoff por camadas entregue para avaliação opcional do backend.
