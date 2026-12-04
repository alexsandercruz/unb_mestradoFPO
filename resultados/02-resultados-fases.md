# 02 — Resultados por fase (gerado por `npm run reproduzir`)

Não edite à mão: este arquivo é sobrescrito por `scripts/02-reproduzir-resultados.test.ts`.

Semente: 42 · 30 ticks/s · taxa de aprendizado 0.3 · momento 0,8 · viés ligado · topologia ideal de cada fase.

## Tabela 1 — Desempenho por fase e condição

| Fase | Condição | Épocas | Perda (MSE) | Desfecho | Causa da morte | Progresso | Estrelas |
|---:|---|---:|---:|---|---|---:|---:|
| 1 | pesos iniciais (sem treino) | 0 | 0.3483 | collision | box | 6 % | 0 |
| 1 | pesos de referência | 0 | 0.0039 | success | - | 100 % | 3 |
| 1 | treino a partir dos pesos iniciais | 10 | 0.1466 | success | - | 100 % | 1 |
| 1 | treino a partir dos pesos iniciais | 50 | 0.0323 | success | - | 100 % | 3 |
| 1 | treino a partir dos pesos iniciais | 180 | 0.0111 | success | - | 100 % | 3 |
| 1 | treino a partir dos pesos iniciais | 500 | 0.0044 | success | - | 100 % | 3 |
| 2 | pesos iniciais (sem treino) | 0 | 0.1911 | collision | wall | 7 % | 0 |
| 2 | pesos de referência | 0 | 0.0064 | success | - | 100 % | 3 |
| 2 | treino a partir dos pesos iniciais | 10 | 0.102 | collision | wall | 7 % | 0 |
| 2 | treino a partir dos pesos iniciais | 50 | 0.0181 | success | - | 100 % | 3 |
| 2 | treino a partir dos pesos iniciais | 180 | 0.0042 | success | - | 100 % | 3 |
| 2 | treino a partir dos pesos iniciais | 500 | 0.0014 | success | - | 100 % | 3 |
| 3 | pesos iniciais (sem treino) | 0 | 0.2398 | collision | corridor_wall | 2 % | 0 |
| 3 | pesos de referência | 0 | 0.0614 | success | - | 100 % | 1 |
| 3 | treino a partir dos pesos iniciais | 10 | 0.1634 | collision | corridor_wall | 2 % | 0 |
| 3 | treino a partir dos pesos iniciais | 50 | 0.1529 | collision | corridor_wall | 2 % | 0 |
| 3 | treino a partir dos pesos iniciais | 180 | 0.0038 | success | - | 100 % | 3 |
| 3 | treino a partir dos pesos iniciais | 500 | 0.0007 | success | - | 100 % | 3 |
| 4 | pesos iniciais (sem treino) | 0 | 0.4616 | collision | wall | 7 % | 0 |
| 4 | pesos de referência | 0 | 0.4987 | success | - | 100 % | 1 |
| 4 | treino a partir dos pesos iniciais | 10 | 0.2504 | collision | wall | 7 % | 0 |
| 4 | treino a partir dos pesos iniciais | 50 | 0.2499 | collision | wall | 7 % | 0 |
| 4 | treino a partir dos pesos iniciais | 180 | 0.1313 | collision | wall | 7 % | 0 |
| 4 | treino a partir dos pesos iniciais | 500 | 0.1297 | collision | wall | 7 % | 0 |
| 5 | pesos iniciais (sem treino) | 0 | 0.7863 | timeout | - | 0 % | 0 |
| 5 | pesos de referência | 0 | 1.3318 | success | - | 100 % | 1 |
| 5 | treino a partir dos pesos iniciais | 10 | 0.1542 | collision | saw | 22 % | 0 |
| 5 | treino a partir dos pesos iniciais | 50 | 0.0152 | success | - | 100 % | 3 |
| 5 | treino a partir dos pesos iniciais | 180 | 0.0014 | success | - | 100 % | 3 |
| 5 | treino a partir dos pesos iniciais | 500 | 0.0003 | success | - | 100 % | 3 |
| 4 | treino após "sortear pesos" (deterministic, semente 42) | 180 | 0.0015 | success | - | 100 % | 3 |

## Tabela 2 — Fase 1: varredura do limiar θ (w = 1, b = −θ, ativação degrau)

| θ | Desfecho | Causa da morte | Progresso |
|---:|---|---|---:|
| 0.05 | collision | box | 6 % |
| 0.10 | collision | box | 6 % |
| 0.15 | collision | spike | 33 % |
| 0.20 | success | - | 100 % |
| 0.25 | success | - | 100 % |
| 0.30 | success | - | 100 % |
| 0.35 | success | - | 100 % |
| 0.40 | success | - | 100 % |
| 0.45 | success | - | 100 % |
| 0.50 | success | - | 100 % |
| 0.55 | success | - | 100 % |
| 0.60 | collision | pit | 40 % |
| 0.65 | collision | spike | 14 % |
| 0.70 | collision | box | 5 % |
| 0.75 | collision | box | 5 % |
| 0.80 | collision | box | 5 % |
| 0.85 | collision | box | 5 % |
| 0.90 | collision | box | 5 % |
| 0.95 | collision | box | 5 % |
