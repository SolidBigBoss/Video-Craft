# Rubber Hose

Renderizador visual opt-in. A composição usa Canvas, com curvas, poses e
expressões resolvidas por frame. O registro de rigs associa IDs estáveis a
módulos locais. Um novo módulo implementa `drawNarrator(ctx, x, ground, scale, pose)`
e é registrado em `contract.mjs`. O registro só aceita módulos conhecidos.

## Render isolado

Na raiz do repositório, execute com Node, FFmpeg local e .NET Framework de
Windows. O diretório pai deve existir e o destino final deve ser novo.

```powershell
node Production/engines/rubber-hose/render.mjs Production/engines/rubber-hose/pilot-005.json DESTINO_NOVO
```

O backend padrão rasteriza com System.Drawing. O backend opcional `huashu`
usa a instalação local e requer Chrome funcional para o CDP. Ambos executam a
mesma composição e verificam codificação, grade de apresentação e decodificação.
`cues.json` usa offsets locais por cena. `evidence.json` contém a seleção global
para a prancha e os hashes dos arquivos de revisão.

## Episódio

O exemplo `pilot-005.json` contém um plano completo. Para usar o orquestrador,
copie `characters` para `characters.json` em
`rubber_hose: { "schema_version": 1, "characters": ... }`. Copie `scenes`
para `storyboard.json` em `rubber_hose: { "schema_version": 1, "scenes": ... }`.
Os manifests continuam sujeitos aos requisitos de entrega padrão, incluindo os
assets de personagem do estágio existente. O narrador pode ser omitido ou
definido como `null` por cena. Os IDs usam slugs minúsculos de até 64 caracteres.

Cada cena tem de 1 a 300 quadros a 30 fps. Um plano admite até 24 cenas.
Cada ação `walk`, `reaction`, `gesture` ou `pause` aparece no máximo uma vez
por cena, com início, pico e fim na grade de quadros e sem sobreposição.
O fim delimita o intervalo e pode coincidir com a contagem de quadros da cena.

```powershell
python -m Production.orchestrator.main render-rubber-hose CANAL EPISODIO --backend windows
```

O comando exige dependências prontas, verifica hashes antes da submissão e usa
o handoff de assets já existente. A versão visual permanece como `draft`, inclusive
quando a renderização técnica passa. Execute em série com outras operações que
escrevam no mesmo episódio. A composição atual é a clareira de demonstração,
com câmera fixa. Áudio, sincronização de voz e revisão independente de playback
ficam fora dessa renderização.
