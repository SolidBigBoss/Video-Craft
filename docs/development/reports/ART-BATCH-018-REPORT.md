# VC-018-ART · Relatório

**2026-12-02 — Entrega local para revisão humana.** A prancha põe o P01 original em escala comum com o fazendeiro, o soldado genérico de 1932 sem armas e o emu. A cena vertical usa o P02 original em primeiro plano com o emu e os dois humanos ao fundo. Cada novo personagem tem uma pose em SVG editável e PNG RGBA. O desenho reaproveita luvas 012 e parâmetros do rig original. O fundo vetorial foi criado para esta comparação.

- Pacote em `tools/outputs/art-batch-018/style-lock/` com prancha de 1440 × 780, cena de 1080 × 1920, três pares SVG/PNG de 420 × 720, regras visuais e manifesto com proveniência, âncoras e SHA-256.
- Inspeção visual dos PNGs P01/P02, dos respectivos SVGs e das duas composições. Uma rodada de refino separou os planos para expor as botas e levantou a aba do chapéu do fazendeiro. Conferi a cena final também a 360 × 640.
- `node Production/characters/art_batch_018/build.mjs` gerou o pacote com Sharp local 0.35.6. O Fontconfig informou que seus diretórios de cache eram indisponíveis para escrita. A execução terminou com código 0 e os rótulos apareceram na prancha inspecionada.
- `node --test Production/characters/art_batch_018/build.test.mjs` passou 3 de 3 testes. Evidência em `Production/logs/tests/art-batch-018.txt`. A checagem conferiu inventário, hashes, dimensões, canais RGBA, contato dos pés, âncoras e proveniência 012.

O pacote e o log permanecem locais e ignorados pelo Git. O aceite humano da linguagem visual continua pendente.
