# Molde rubber hose · narrador 012

Crie um perfil a partir de `example.json`. O ID identifica a mesma pessoa em outros vídeos. Versione o perfil ao aprovar uma identidade, com o manifesto e os arquivos de arte correspondentes.

O molde usa as poses, os encaixes das mãos e os apoios dos pés do narrador 012. O perfil escolhe contorno de rosto, penteado, cor da roupa, cor dos calçados e poses. Os calçados usam a geometria do 012. As poses produzem imagens estáticas com gestos e âncoras registrados. Movimento contínuo e geometrias alternativas de sapatos e pernas são extensões do molde.

| Campo | Opções |
| --- | --- |
| `hair` | `waves`, `sweep` |
| `face` | `round`, `square` |
| `palette`, `shoes` | `teal`, `plum`, `ochre` |
| `poses` | IDs do 012. Por padrão P01, P02, P04 e P15 |

Execute na raiz do worktree de Arte:

```powershell
node Production/characters/character_factory/build.mjs Production/characters/character_factory/example.json tecnica-de-palco
node --test Production/characters/character_factory/factory.test.mjs
```

O diretório de saída precisa ser novo. Passe o caminho do Sharp instalado como terceiro argumento para gerar também PNGs RGBA. Revise a silhueta em pose neutra e em um gesto, em escala comum com o narrador. Os arquivos registram SHA-256 e âncoras em coordenadas do viewBox. O pacote fica pendente de aprovação artística.
