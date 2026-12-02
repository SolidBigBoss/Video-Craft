# Modelo de relatório por nicho

Use os campos abaixo em um JSON conforme o [schema v1](../../contracts/channel-intelligence-v1.schema.json). Consulte a [fixture sintética](../../contracts/fixtures/channel-intelligence.synthetic.json) para ver um preenchimento completo.

| Campo | Preenchimento |
| --- | --- |
| `schema_version`, `kind`, `niche` | Versão 1, `observed` para dados coletados ou `synthetic` para fixtures, e nome do nicho. |
| `scope` | Plataforma, idioma, público, formato, escala e critérios de inclusão. |
| `method` | Regras de seleção de recentes e destaques, limitações da coleta e vieses. |
| `channels[]` | URL e data por canal, justificativa de comparabilidade e nota sobre lacunas. O tamanho de cada amostra é a contagem de itens em `recent` e `highlights`. |
| `recent[]`, `highlights[]` | URL pública, data de observação, data de publicação, duração em segundos e contagens públicas. Use `null` para curtidas ou comentários ocultos. Registre aproximações em `method.limitations`. |
| `recent_summary` | Mediana, mínimo e máximo de visualizações da amostra recente, mais frequência média semanal. |
| `observations[]` | Padrão, URLs da amostra, adaptação original e risco ou explicação alternativa. |
| `hypotheses[]` | Prioridade, hipótese e URLs da amostra. Defina variante original, controle, métrica e regra de decisão antes do teste. |

Use datas ISO no formato `AAAA-MM-DD`. Calcule `views_per_day` dividindo as visualizações pelo maior valor entre 1 e a diferença em dias entre observação e publicação. Calcule `views_vs_recent_median` usando a mediana de visualizações recentes do mesmo canal e formato. Use `null` se a mediana for zero. Para `uploads_per_week`, use sete vezes o número de intervalos entre publicações dividido pelos dias entre a primeira e a última publicação recente, quando a série for consecutiva e o intervalo for positivo. Use `null` quando não houver base para calcular a frequência.

Antes da revisão editorial, confira URLs únicas por canal e por amostra, datas reais e coerentes, consistência dos cálculos e presença de cada URL de evidência na amostra. Registre sobreposições entre recentes e destaques sem duplicá-las no cálculo da mediana.
