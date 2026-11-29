
# Scene timeline v1

O [schema JSON 2020-12](scene-timeline-v1.schema.json) define a entrada versionada de composição. Os exemplos em [fixtures/benchmark](fixtures/benchmark) usam formas originais, texto em português e um tom sintético de 0,5 s. Os dois perfis compartilham grade de 180 quadros, duas tomadas, câmera, sobreposições e cues. Cada comparação entre motores deve usar o mesmo documento e os mesmos hashes.

| Campo | Semântica |
|---|---|
| `project`, `episode`, `version` | Identidade e revisão da cena. `schema_version` identifica a versão do contrato. |
| `fps`, `duration_frames` | Taxa racional em quadros/s. O tempo em segundos é quadro × denominador ÷ numerador. |
| `interval`, `source_start` | Intervalos absolutos de quadro, inclusivos no início e exclusivos no fim. Cenas e tomadas particionam suas respectivas linhas de tempo. O offset de mídia está na grade do projeto, a partir do início da fonte. |
| `dimensions`, `locale` | Pixels do quadro e etiqueta de idioma. |
| `assets` | ID, tipo, formato, caminho sob `assets/`, origem, licença declarada e SHA-256. O diretório real e cada arquivo devem permanecer contidos. |
| `layers` | ID e ordem `z` únicos dentro da tomada. A posição em pixels indica onde a âncora normalizada pousa. A rotação é em graus no sentido horário. Escala e rotação operam em torno da âncora. Valores de opacidade vão de 0 a 1. |
| `camera`, `transition` | A câmera é estática por tomada. Sua posição em pixels representa o canto superior esquerdo no espaço da cena. O zoom amplia a partir desse ponto. A transição v1 é corte seco. A câmera afeta camadas, e legendas ficam no espaço da tela. |
| `audio`, `captions` | Áudio usa fonte explicitamente registrada, offset e ganho linear. Vídeos de camada fornecem imagem, com áudio declarado em cue próprio. Legendas referenciam UTF-8 de texto simples e fonte opcional, e devem estar em ordem e sem sobreposição. |
| `actions` | Registro de IDs sem código. Uma tomada pode associar um ID a uma camada e a um quadro ativo. O perfil de engine define como interpretar a ação. |
| `style_profile`, `engine_profile`, `requires` | Referências por ID e versão, com resolução externa ao documento. O adaptador verifica a união de requisitos explícitos e capacidades deduzidas dos elementos usados. O compilador 009 consome valores de composição já resolvidos no documento. |

A validação estrutural usa Ajv 8 para JSON Schema. `validateScene` aplica invariantes de timeline, integridade dos arquivos e referências cruzadas. Validação de contêiner, duração e decodificação cabe à inspeção do motor. `draft` e `ready` são estados declarados da entrada, e ambos seguem o mesmo schema. `ready` representa a entrega da especificação para consumo. O resultado de compilação continua com revisão de playback pendente.

## Integração incremental com v0.2

Mantenha o manifesto do estágio e seus fingerprints como fonte do estado do orquestrador. Após a validação do estágio 0.2 existente, `fromStage02(manifest, episode, provenance)` pode importar metadados de imagem (PNG/JPEG/WebP), WAV e MP4 para o registro. O chamador fornece proveniência e os IDs resultantes são usados no documento v1, então o validador verifica arquivos contra a raiz do episódio. SVG legado segue disponível pelo fluxo 0.2. O texto livre de `scene_plan` segue válido no storyboard 0.2. Uma produção futura pode gerar v1 em paralelo e vincular o resultado à revisão aprovada. Importação do histórico legado continua opcional e nenhuma conversão concede prontidão do estágio ou aprovação de QA.
