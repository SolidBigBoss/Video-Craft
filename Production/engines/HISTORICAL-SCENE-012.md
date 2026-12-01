# Handoff da cena histórica 012

Cena vertical PT-BR de três planos sobre os emus nas lavouras do Wheatbelt. O primeiro plano situa a lavoura e a cerca em vista ampla. O segundo aproxima duas poses de emu. O terceiro usa uma figura rural genérica e sacos de grãos para ilustrar o impacto na lavoura. O enquadramento muda por corte e a profundidade vem das camadas de céu, campo distante, solo e sprites. O tratamento histórico local 003 sustenta os beats `wheat` e `control`. As legendas identificam a reconstituição ilustrada, e a figura rural é uma composição editorial.

## Gerar e compilar a fixture

Na raiz do repositório, com Node e Ajv 8 locais, use um diretório de episódio novo cujo pai já exista. O primeiro ensaio está em `tools/scene-batch-012/`. Use outro nome para repetir.

```powershell
$env:VC_SCENE_AJV_ROOT = (Resolve-Path Production/logs/tests/engine-010-deps/node_modules/ajv).Path
$art = '../Video Craft Art/tools/art-batch-010/history-candidate'
$episode = 'tools/scene-batch-012-replay'
node Production/engines/historical-scene-012.mjs $art $episode
node Production/orchestrator/editorial-timeline.mjs validate "$episode/timeline.json" $episode
node Production/engines/adapters/hyperframes.mjs compile "$episode/timeline.json" $episode "$episode/hyperframes"
```

`storyboard.json` usa `editorial-1`. `timeline.json` usa scene-timeline v1 e é escrita depois da validação. Se uma execução falhar após criar o diretório, reserve um novo caminho para a próxima tentativa. Os oito PNGs são copiados com nomes baseados em ID e SHA-256. O manifesto original é preservado byte a byte em `art-manifest.json`, incluindo a proveniência, os papéis, as âncoras e as referências às variantes SVG do pacote de origem. `handoff.json` registra intenções, fontes e estados de revisão.

`static-composition@1.0.0` é o perfil de engine já usado no benchmark. O adaptador de exemplo verifica as capacidades pedidas pela timeline. `historical-illustration@1.0.0` identifica a direção de arte deste episódio.

## Entregar a voz

Sem o manifesto de voz, o relógio PCM de 8,25 s é um placeholder explícito. O HTML compilado é uma prova de montagem em rascunho. Para o take PT-BR, a proposta de texto é “Austrália Ocidental, 1932. Emus chegavam aos campos de trigo. As aves danificavam as plantações.” Use os textos e intervalos efetivos do agente de áudio.

Passe o caminho do manifesto de voz como terceiro argumento da CLI. O WAV precisa estar dentro da pasta do manifesto, com PCM16 mono ou estéreo, a 48 kHz e duração medida de 6 a 10 s. Preencha o descritor com estes campos.

| Campo | Preenchimento |
| --- | --- |
| `locale` | `pt-BR` |
| `path` | Caminho relativo para o WAV, por exemplo `take.wav` |
| `sha256` | SHA-256 em minúsculas dos bytes do take |
| `origin`, `license` | Proveniência e termos do take, incluindo a voz usada |
| `cuts` | Duas posições inteiras crescentes em amostras, no interior do WAV |
| `captions` | De uma a oito entradas `{start, end, label}`, com fim exclusivo em amostras e texto efetivamente falado em trechos de até 90 caracteres |

O preparador verifica o hash, mede o WAV e exige sinal PCM. Os intervalos das legendas são fornecidos pelo agente de áudio. A escuta humana confirma inteligibilidade, texto e sincronismo após a compilação. Arte, direitos e revisão independente continuam pendentes.
