# Handoff editorial para Scene Timeline v1

A entrada `editorial-1` é um JSON UTF-8 separado do manifesto de storyboard 0.2. Use o ID do episódio, as referências versionadas de perfil e os IDs estáveis de cenas, tomadas, camadas e assets. O gerador recebe a raiz do episódio como argumento e grava uma nova especificação JSON v1 num caminho escolhido pelo chamador.

| Entrada | Regra |
|---|---|
| `timing_audio` | ID de um WAV RIFF PCM16 mono ou estéreo no registro. A ferramenta verifica o SHA-256 e mede o número de amostras e a taxa de amostragem no arquivo. O cue desse WAV é gerado a partir do quadro zero. |
| `scenes[].shots[].end_sample` | Fim exclusivo, absoluto na grade de amostras do WAV. Obrigatório em cada tomada intermediária. O último fim pode ser omitido e, quando fornecido, deve coincidir com o fim medido. A primeira tomada começa em zero e cada tomada seguinte começa no fim da anterior. |
| `scenes[].shots[]` | Tomadas em ordem, com ID único no documento, câmera estática e camadas v1. O corte é derivado. Cada camada cobre a tomada inteira por padrão e pode fornecer seu próprio `interval` em quadros absolutos. Cues de ação usam IDs declarados em `actions`, apontam para camadas ativas e usam frames absolutos. |
| `captions[]` | `asset` de texto UTF-8, `start_sample` e `end_sample` absolutos e `font` opcional. Os intervalos resultantes devem ser ordenados, positivos e sem sobreposição. |
| `audio[]` | Cues adicionais no formato v1 em quadros absolutos. O cue gerado para `timing_audio` já ocupa a timeline inteira. |
| `assets[]` | Registro v1 com `id`, `type`, `format`, `path`, `origin`, `license` e `sha256`. Arquivos precisam existir sob `assets/` da raiz fornecida. Conserve o ID lógico ao substituir um arquivo e atualize os demais metadados e a revisão. |
| `placeholder_assets` | IDs dos arquivos técnicos provisórios. Exige `status: "draft"` enquanto houver IDs na lista. Registre também a natureza provisória em `origin` para que apareça na saída v1. |
| `style_profile`, `engine_profile`, `requires` | Referências `{id, version}` e capacidades sem resolução de perfis nesta etapa. O consumidor resolve os perfis e verifica se atende aos requisitos da composição. |

Limites internos de amostra vão ao quadro mais próximo, com empates para cima. O fim medido é arredondado para cima para cobrir o WAV inteiro, deixando menos de um quadro de folga. Uma tomada que colapse nessa conversão é rejeitada. Cues absolutos em quadros devem ser revisados quando a voz ou o FPS mudar. Após trocar a voz, remeça e revise também os cortes e as legendas em amostras.

Para aproveitar mídia 0.2, valide o manifesto no fluxo já existente e use `fromStage02(manifest, episode, provenance)` de `Production/contracts/scene-timeline.mjs`. Use os IDs retornados em `assets` e nas referências ou mapeie-os explicitamente para IDs editoriais estáveis. A revisão do sidecar e a ligação com a versão aprovada do manifesto cabem ao chamador. `deliverable.scene_plan` continua texto livre e o gerador não altera fingerprints, histórico ou estados dos estágios. A validação v1 confere estrutura, integridade e dependências locais. Renderização, decodificação de mídias secundárias e revisão independente de playback ficam para o consumidor.

## Exemplo local

O exemplo adapta os beats `wheat` e `control` do [tratamento editorial 003](../engines/huashu/emu-pilot-003.md), que documenta as fontes para os danos às plantações no Wheatbelt da Austrália Ocidental e o contexto de 1932. A intenção dos planos é mostrar o emu no trigal e cortar para um detalhe do trigo. As formas PNG do benchmark 009 e o silêncio PCM são placeholders técnicos. A composição permanece em rascunho com playback e revisão editorial pendentes.

```powershell
$env:VC_SCENE_AJV_ROOT = '<caminho absoluto do pacote Ajv 8>'
$root = 'Production/logs/tests/emus-editorial-demo'
$generator = 'Production/orchestrator/editorial-timeline.mjs'
node Production/orchestrator/fixtures/emus-editorial-assets.mjs $root
node $generator generate Production/orchestrator/fixtures/emus-editorial.json $root "$root/timeline.json"
node $generator validate "$root/timeline.json" $root
```

Use um diretório novo para a demonstração. `generate` usa criação exclusiva para a timeline e retorna código 1 em caso de falha. A saída bem-sucedida informa o número de quadros validados em JSON.
