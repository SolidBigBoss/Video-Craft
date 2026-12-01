# Cues opcionais de animação para a edição 015

Proposta para um adaptador futuro com transformações interpoladas. As timelines 015 contêm cortes e composições estáticas. As janelas abaixo usam quadros relativos ao início de cada plano, a 30 fps.

| Plano | Janela proposta | Cue |
| --- | --- | --- |
| `wheat-gap` | 6–24 | Inclinar o trigo do primeiro plano até 2° em torno da base e voltar à pose inicial. Manter o emu e a identificação da reconstituição legíveis. |
| `damaged-wheat` | 4–19 | Aproximar o detalhe com zoom de até 3%, preservando a margem acima das legendas e a cobertura do fundo. |
| `field-edge` | 8–28 | Deslocar a silhueta de chegada até 24 px para dentro do campo. Validar a linha de apoio antes de usar a translação. |
| `quiet-field` | 8–28 | Deslocar a silhueta de saída até 24 px em direção à borda. Manter a cerca como referência fixa. |
| `open-field` | 5–24 | Repetir a inclinação leve do trigo e sustentar o campo vazio durante a pausa final. |

Em um futuro teste, validar os limites de cada janela nos dois idiomas, a cobertura do quadro durante a interpolação e a separação entre as figuras e as legendas. Comparar os renders com a versão estática no celular e manter os cortes, cues e mix na grade 014.
