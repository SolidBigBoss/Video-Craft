# Biblioteca oficial do narrador — V1
Status: especificação aprovada para planejamento; assets individuais ainda precisam de criação e revisão. Referência oficial: references/narrator-v1.png (SHA-256 f4b51f2f7ff693362e6d900121689ec120b1d084e5ea38796f57ab6cc4143f16). O ciclo 007 é candidato técnico/artístico, não aprovação definitiva de todas as poses.

## Direção de produção
Limited animation / pose-to-pose: a pose de corpo inteiro é o asset principal. Cada pose é uma ilustração completa, com braços, pernas, luvas e botas desenhados e encaixados. Manter o estilo Rubber Hose na silhueta, não exigir deformação contínua. A expressão e as bocas são overlays registrados por vista/pose, não recortes arbitrários. Mãos independentes são referências de arte e componentes opcionais de autoria; não remontar punhos por padrão durante a reprodução. A pose de joinha do 007 tem desalinhamento relatado pelo usuário; corrigir posição, ângulo e continuidade do punho antes de aprovar qualquer pose afetada. Distinguir esquerda anatômica da esquerda da tela. Não espelhar automaticamente o personagem: o triângulo deve continuar apontando à direita e cabelo/nariz precisam preservar a identidade.
Invariantes: loiro dourado, duas mechas traseiras, rosto arredondado maduro, nariz fino pequeno da cor da pele, olhos pie-cut, pele clara quente, moletom vermelho de mangas curtas com detalhes brancos e triângulo branco, braços/pernas pretos elásticos, luvas brancas grandes, botas vermelhas robustas, sem mochila. Narrador recorrente opcional. PT-BR e EN-US apenas.

## Poses completas
| ID | Pose | Descrição | Prioridade |
|---|---|---|---|
| P01 | Repouso ativo | Em pé, peso distribuído, braços relaxados, expressão confiante | P0 |
| P02 | Apresentação | Braços abertos, palmas visíveis | P0 |
| P03 | Explicação | Uma mão aberta na altura do peito, outra relaxada | P0 |
| P04 | Apontar | Indicador aponta para a direita do palco, olhar acompanha | P0 |
| P05 | Pensativo | Mão no queixo, inclinação corporal leve | P0 |
| P06 | Surpreso | Corpo recuado, mãos abertas, pés firmes | P0 |
| P07 | Bravo | Punhos fechados, postura firme, inclinação à frente | P0 |
| P08 | Assustado | Braços recolhidos, postura defensiva cômica | P0 |
| P09 | Comemorar | Braços erguidos e punhos fechados, sorriso largo | P0 |
| P10 | Triste | Ombros baixos, mãos relaxadas | P0 |
| P11 | Investigar | Inclinado, mão segura lupa opcional | P1 |
| P12 | Ler / observar | Segura mapa ou livro com as duas mãos | P1 |
| P13 | Dar de ombros | Palmas para cima, sobrancelhas assimétricas | P1 |
| P14 | Rir | Tronco recuado e mão próxima à barriga | P1 |
| P15 | Joinha | Polegar para cima com punho alinhado; outra mão na cintura | P1 |

## Expressões
| ID | Expressão | Direção | Prioridade |
|---|---|---|---|
| neutral | Neutro | Olhos abertos pie-cut, sorriso discreto | P0 |
| happy | Alegre | Sorriso aberto natural | P0 |
| excited | Empolgado | Sorriso largo, sobrancelhas levantadas | P0 |
| surprise | Surpreso | Olhos abertos, sobrancelhas altas, boca O | P0 |
| fear | Assustado | Tensão nas sobrancelhas, boca contraída | P0 |
| angry | Bravo | Sobrancelhas inclinadas, boca firme | P0 |
| skeptical | Desconfiado | Uma sobrancelha elevada, olhar lateral | P0 |
| sad | Triste | Sobrancelhas internas altas, boca caída | P0 |
| thinking | Pensativo | Olhar lateral ou superior, lábios fechados | P0 |
| confident | Confiante | Sorriso assimétrico discreto | P0 |
| curious | Curioso | Sobrancelhas levantadas, atenção direcionada | P1 |
| laugh | Rindo | Olhos semicerrados, sorriso amplo | P1 |
| embarrassed | Envergonhado | Rubor discreto | P1 |
| tired | Cansado | Pálpebras baixas | P1 |
| determined | Determinado | Olhar focado, boca firme | P1 |

## Boca e fala
| ID | Forma | Aplicação | Prioridade |
|---|---|---|---|
| closed | Fechada | Silêncio e aproximação M/B/P | P0 |
| small-open | Semiaberta | Fala baixa e vogais curtas | P0 |
| open | Aberta | Vogais abertas e ênfase | P0 |
| round-o | Arredondada | Aproximação O/U | P0 |
| smile-open | Sorriso falado | Fala alegre | P0 |
| wide-e | Estreita horizontal | Fala com dentes discretos | P1 |
| teeth-fv | Dentes no lábio | Aproximação F/V | P1 |
| tongue-l | Língua visível | Aproximação L | P1 |
As cinco formas P0 constituem a biblioteca mínima de fala. Se houver somente RMS de voz, selecionar fechada/semiaberta/aberta com histerese e suavização temporal; O e sorriso dependem de cue editorial ou informação fonética verificável. Não inferir fonemas a partir de amplitude. Narração em off não movimenta a boca se o narrador não estiver falando em cena.

## Mãos e locomoção
| Mão / gesto | Prioridade |
|---|---|
| Relaxada | P0 |
| Palma aberta | P0 |
| Punho fechado | P0 |
| Joinha | P0 |
| Indicador apontando | P0 |
| Mão no queixo | P0 |
| Mão levantada | P1 |
| Mão aberta de susto | P1 |
| Segurando objeto | P1 |
| Punho erguido | P1 |
Mãos são desenhadas nas poses correspondentes; catálogo de gestos não exige duplicar todas as mãos em ambos os lados. A caminhada opcional usa quatro desenhos (contato E, passagem E, contato D, passagem D), repetidos em cadência; corrida fica para expansão (quatro desenhos). Não interpolar o membro inteiro por padrão.

## Convenções técnicas
- Canvas de composição 1080x1920, 30 fps; artes em SVG fonte ou PNG RGBA antialias nativo de alta resolução. Exportar poses completas transparentes, com caixa e ponto de chão documentados, escala e proporções consistentes. Não ampliar sprite pequeno para simular qualidade.
- Manifesto de biblioteca: ID, versão, origem, arquivo relativo, hash SHA-256, dimensões, anchor, vista, compatibilidade de face/boca, licença, status e revisão. Não preencher metadados de arquivos que ainda não existem. O JSON de planejamento junto a este documento é inventário, não manifesto de entrega.
- Para cada pose falante, definir área da boca e ponto de registro idênticos entre variantes; ocultar boca base na área de substituição sem apagar nariz/contorno. Expressões completas podem ser desenhadas junto à pose quando a perspectiva muda. Nenhum produto cartesiano pose × expressão × mão exigido.
- Hold inicial sugerido 0,7–2,5 s, definido pelo storyboard; trocar pose em limite de frase, mudança de intenção ou cue cômico. Boca atualizar tipicamente a 6–10 Hz (3–5 quadros a 30 fps), com silêncio fechado, duração mínima e histerese; piscada breve pontual; bounce discreto de corpo inteiro (2–6 px) ou escala 1–2% somente quando útil. Sem dissolver entre silhuetas incompatíveis. Esses valores são hipóteses para teste, não metas rígidas.
- Planejar todas as trocas em frames; áudio 48 kHz, 1600 amostras/frame a 30 fps, stems separados de voz/música/SFX/ambiente, música original vintage, Foley seletivo. Render final 30 fps não implica 30 novos desenhos/s.

## Primeiro lote mínimo viável (P0)
10 poses completas P01–P10 com expressão própria (10 desenhos); 5 formas de boca reutilizáveis para vistas falantes compatíveis; 6 gestos representados nas poses; 10 expressões de referência já associadas às poses ou em overlays quando necessário; uma piscada e bounce opcional. Começar por P01/P02/P03/P06 e uma pose falante com cinco bocas; validar arte estática antes de completar as outras seis. P1: completar poses P11–P15, expressões adicionais, três formas de boca, gestos restantes e caminhada. P2: corrida, ações especiais, vistas adicionais e props específicos.
Teste 8–12 s: repouso, apresentação com frase curta, explicação/apontamento e surpresa. Usar poses integrais, não reconstruir braços/pernas durante o teste. Gerar preview mudo para revisão de arte e versão PT-BR/EN-US com fala, música e efeitos somente após verificar cues.
## Gate de aprovação
Comparar com fonte oficial em fundo claro/escuro, resolução 100%; checar punho levantado e mão na cintura, dedos coerentes, braços visíveis, proporção, cabelo, nariz, olhos, triângulo, solas, bordas e caixa de enquadramento. Testar mudança de pose e mouth overlays sem salto de escala ou rosto; medir duração/decodificação/hash, registrar revisão humana. Não aprovar qualidade artística apenas com teste automático. Preservar 006/007 e não publicar nem comprar serviços. O próximo ciclo deve produzir primeiro a prancha de poses para revisão.
