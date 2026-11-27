# Preparação do rig do narrador v1

O pipeline usa Node.js e FFmpeg locais. O FFmpeg decodifica e codifica PNG sem instalar bibliotecas de imagem. Defina `RIG_FFMPEG` com o executável instalado ou disponibilize `ffmpeg` no PATH. O verificador recompõe o pacote byte a byte com a mesma versão do FFmpeg usada no build. Imagens PNG acima de 8 bits por canal são rejeitadas para evitar perda silenciosa de precisão.

## Preparar e revisar a seleção

1. Disponibilize a prancha oficial em `D:/Video Craft/Production/characters/references/narrator-v1.png`. O modo oficial abre esse arquivo em leitura e exige 1536 × 1024 e SHA-256 `f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16`.
2. Delimite cada parte visível com um retângulo e pinte sua máscara localmente em `masks/<id>.png`, ao lado de `selection.json`. A máscara tem as dimensões exatas do crop, canais RGB iguais e alpha totalmente opaco. Preto remove, branco conserva e tons intermediários suavizam a cobertura. Inspecione as bordas a 100% e preserve os pixels da área interna. O algoritmo mantém o RGB decodificado dos pixels visíveis, multiplica o alpha original pela cobertura da máscara e zera pixels totalmente transparentes. Halos já misturados ao fundo na fonte achatada exigem avaliação manual.
3. Use o contrato abaixo. `rect` é `[x, y, largura, altura]` em pixels da prancha, com origem no canto superior esquerdo e limite inferior/direito exclusivo. `anchor` é `[x, y]` normalizado no retângulo, de `[0, 0]` no canto superior esquerdo a `[1, 1]` no canto inferior direito. Use o mesmo ponto anatômico em variações equivalentes, como o encaixe do pescoço para a cabeça e o punho para a luva.

```json
{
  "version": 1,
  "source_sha256": "<64 dígitos hexadecimais da prancha>",
  "sprites": [{
    "id": "front-neutral-head",
    "part": "head",
    "view": "front",
    "expression": "neutral",
    "rect": [0, 0, 40, 40],
    "anchor": [0.5, 0.9],
    "mask_sha256": "<64 dígitos hexadecimais de masks/front-neutral-head.png>"
  }],
  "poses": [{ "id": "front-neutral", "sprites": ["front-neutral-head"] }],
  "visemes": []
}
```

As coordenadas acima são ilustrativas. Use de 1 a 32 sprites por pacote. IDs, vistas e expressões usam minúsculas ASCII, dígitos e hífens, começando por letra. Prefira IDs `<view>-<expression>-<part>` com sufixo de lado quando necessário. Partes aceitas incluem `head`, `hair`, `eyes`, `nose`, `mouth`, `torso`, `gloves`, `boots`, `arms`, `legs`, `brows` e `composite`. Registre vistas e expressões observadas na prancha. Composições e visemas listam IDs existentes em ordem declarada. Nas poses, liste do fundo para a frente se estiver propondo uma ordem de composição. Visemas referenciam exclusivamente sprites de boca e devem usar um ID por forma fonética revisada com engenharia. Arrays vazios representam cobertura pendente.

```powershell
$env:RIG_FFMPEG = 'D:/Video Craft/tools/ffmpeg-9.1-essentials_build/bin/ffmpeg.exe'
$rig = 'Production/characters/asset_rig/rig.mjs'
$selection = 'tools/rig-batch-006/official-inputs/selection.json'
node $rig build narrator-v1 $selection
node $rig verify narrator-v1 $selection
# Execute após a revisão humana, usando o hash exibido para o pacote revisado.
node $rig approve narrator-v1 $selection '<SHA-256 revisado do manifesto>'
```

O build cria um diretório novo sob `tools/rig-batch-006`. Uma revisão das máscaras deve receber outro ID de pacote. Compare `contact.png` com a prancha e verifique os sprites em resolução original sobre fundos claros e escuros. A ordem da folha é a do manifesto, da esquerda para a direita e de cima para baixo. Cada célula tem 128 px. Os contadores de alpha medem pixels visíveis, translúcidos e de contorno (vizinhança de quatro pixels). `touches_crop` pede conferência de corte, principalmente em cabelos e solas.

## Identidade e handoff

Em cada vista, confira cabelo loiro dourado com topete e duas mechas traseiras na silhueta frontal, rosto redondo, nariz fino ligeiramente alongado com o tom da pele, olhos ovais pretos com recorte pie-cut, luvas brancas grandes, botas vermelhas arredondadas, casaco vermelho com triângulo branco apontando à direita e braços expostos. Compare silhueta, mãos, tom de pele e posicionamento dos pivôs entre vistas. Revise as expressões e visemas em sequência, com atenção a olhos e nariz.

O manifesto registra `source_sha256`, `canvas`, sprites com caminho relativo, SHA-256, dimensões e pivô, poses e visemas. Entregue à engenharia o diretório com manifesto, sprites, folha de contato e, após revisão humana, `visual-review.json` vinculado ao hash do manifesto. `visual_review_pending` é o estado do manifesto candidato e o recibo separado aprova apenas a extração revisada. O recibo local é declaratório. A aprovação do rig exige ainda cobertura artística, encaixe das partes e reprodução de poses e fala.

Áreas ocluídas na prancha podem exigir arte complementar manual. Use `composite` quando a silhueta observada precisa ficar intacta, registre lacunas de cobertura e omita o visema ou parte sem referência. A saída contém recortes RGBA, com posicionamento na prancha em `rect`. Engenharia precisa definir posicionamento no palco, articulação e transformação de poses.

Para repetir a demonstração sintética, execute `node --test Production/characters/asset_rig/rig.test.mjs`. Defina `RIG_KEEP_FIXTURE=1` para guardar a seleção e o pacote e obter seus caminhos no log. Os comandos `build` e `verify` aceitam um quarto argumento com o caminho da fonte de teste e a rotulam como `synthetic_fixture`. O comando `approve` exige a fonte oficial.
