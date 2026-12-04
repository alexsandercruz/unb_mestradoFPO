# NeuroBot: jogo web educativo de redes neurais

> Autor: **Alexsander D. Cruz**
> Disciplina **Fundamentos em Pesquisa Operacional (FPO)**, Programa de Pós-Graduação em Computação Aplicada (PPCA), Mestrado Profissional, **Universidade de Brasília (UnB)**, 2026.2
> Versão publicada: <https://mestradounb-41f50.web.app>

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Objetivos de aprendizagem](#2-objetivos-de-aprendizagem)
3. [Reprodução passo a passo](#3-reprodução-passo-a-passo)
4. [Sementes pseudoaleatórias e determinismo](#4-sementes-pseudoaleatórias-e-determinismo)
5. [Fases, percursos e constantes da física](#5-fases-percursos-e-constantes-da-física)
6. [Algoritmos implementados](#6-algoritmos-implementados)
7. [Softwares e funções pré-implementadas](#7-softwares-e-funções-pré-implementadas)
8. [Índice numerado de arquivos](#8-índice-numerado-de-arquivos)
9. [Testes e resultados](#9-testes-e-resultados)
10. [Limitações conhecidas](#10-limitações-conhecidas)
11. [Publicação (deploy)](#11-publicação-deploy)
12. [Créditos e fontes](#12-créditos-e-fontes)

---

## 1. Visão geral

No NeuroBot o jogador monta uma pequena rede neural (sensores → neurônios ocultos → ações), ajusta os pesos à mão ou treina a rede no navegador e vê um robô percorrer uma arena 2D com a rede que montou. São 5 fases; cada uma apresenta um conceito antes de começar (tela de conceito) e as fases seguintes ficam ocultas até serem desbloqueadas.

Fluxo de cada fase: **Mapa → Conceito → Fase (montar, ajustar, treinar, testar) → Resultado**.

- **Trajetórias de morte**: a arena guarda "fantasmas" das tentativas anteriores e de épocas-chave do treino, com um ✕ onde o robô morreu e a causa da morte, para comparar o efeito de cada ajuste.
- **Percursos longos**: 2.600 a 3.000 px, com câmera lateral e minimapa.
- **Estrelas**: ★ fase vencida; ★★ + perda ≤ meta; ★★★ + no máximo o número ideal de neurônios ocultos (`src/core/scoring/index.ts`).

## 2. Objetivos de aprendizagem

Ao concluir as 5 fases, o estudante deve ser capaz de:

1. explicar um neurônio artificial: entradas, pesos $w$, viés $b$, soma $z$ e ativação $a$;
2. montar uma topologia em camadas (entrada, oculta, saída);
3. observar o efeito da taxa de aprendizado, do número de épocas, da inicialização e da ativação (`step`, `sigmoid`, `relu`, `tanh`);
4. ler a curva de perda por época;
5. reconhecer por que o XOR exige camada oculta e retropropagação.

## 3. Reprodução passo a passo

### 3.1 Ambiente testado

| Item | Versão usada nos resultados deste README |
|---|---|
| Sistema operacional | Windows 11 (os comandos também valem para Linux/macOS) |
| Node.js | 24.16.0 |
| npm | 11.13.0 |
| Dependências | versões exatas travadas em `package-lock.json` (instale com `npm ci`) |

### 3.2 Comandos

```bash
# 1. Instalar exatamente as versões do package-lock.json
npm ci

# 2. (opcional) Regenerar os percursos das fases e conferir que são idênticos aos versionados
npm run percursos:check        # script 01; sai com código 1 se algo diferir

# 3. Reproduzir as tabelas de resultados (script 02, cerca de 2 s)
npm run reproduzir             # grava resultados/02-resultados-fases.md e .json

# 4. Testes automatizados, cobertura, verificação estática e build
npm test                       # 13 suítes, 39 testes (Vitest)
npm run test:coverage          # cobertura de src/core
npm run lint                   # ESLint, 0 avisos
npm run build                  # tsc + Vite, gera dist/

# 5. Jogar localmente
npm run dev                    # http://localhost:5173

# 6. (opcional) Teste ponta a ponta da Fase 1 no navegador
npx playwright install chromium
npm run test:e2e
```

O arquivo `.env.local` **não** é necessário para jogar nem para reproduzir os resultados: sem chaves do Firebase o jogo funciona e os eventos de uso ficam só no `localStorage` do navegador (ver seção 7).

## 4. Sementes pseudoaleatórias e determinismo

Todo o projeto usa **semente 42** por padrão. O gerador é o **Mulberry32** (`createSeededRng` em `src/core/nn-core/index.ts`), um gerador de 32 bits implementado no próprio projeto:

```text
estado ← (estado + 0x6D2B79F5) mod 2³²
t ← imul(estado ⊕ (estado >>> 15), 1 | estado)
t ← (t + imul(t ⊕ (t >>> 7), 61 | t)) ⊕ t
saída = ((t ⊕ (t >>> 14)) >>> 0) / 2³²        ∈ [0, 1)
```

| Onde a aleatoriedade aparece | Semente | Efeito |
|---|---|---|
| Inicialização de pesos (`initializeNetworkParameters`) | 42 (campo `seed` dos hiperparâmetros) | ruído ("jitter") somado aos pesos iniciais; ver 6.4 |
| Simulação da arena (`runSimulationEpisode`) | 42 | com semente 42 o deslocamento inicial é 0; com outra semente o robô começa até ±1 px deslocado |
| Treino (`runBackpropEpoch`) | não usa | lote completo, sem embaralhamento nem *dropout*: é determinístico |
| Geração dos percursos (script 01) | não usa | listas fixas e fórmulas fechadas |
| `Math.random` | não afeta resultados | usado só em `src/services/firebase.ts` para um identificador anônimo de sessão |

O script 02 executa o experimento duas vezes e confere que os resultados são idênticos. O backend do TensorFlow.js é fixado em `cpu` (`tf.setBackend('cpu')`) para não depender de GPU.

## 5. Fases, percursos e constantes da física

| Fase | Desafio | Conceito | Rede ideal | Ativação padrão | Meta de perda | Amostras no dataset |
|---|---|---|:-:|:-:|:-:|:-:|
| 1. Primeiro passo | caixas, espinhos, buracos e lasers no teto (3.000 px) | neurônio, peso e limiar | 1 → 1 | step | 0,05 | 6 |
| 2. Porta lógica | 12 estações OU (2.885 px) | viés e separação linear | 2 → 1 | sigmoid | 0,05 | 4 |
| 3. Corredor | corredor sinuoso com pilares, serras e lava (2.600 px) | camada oculta | 3 → 4 → 3 | sigmoid | 0,06 | 5 |
| 4. O XOR | 12 estações XOR (2.885 px) | retropropagação | 2 → 2 → 1 | tanh | 0,05 | 4 |
| 5. Labirinto | zigue-zague com barreiras, serras e lava (2.650 px) | recompensa e penalidade | 4 → 6 → 3 | tanh | 0,08 | 5 |

Os percursos (campo `arena` de `src/levels/0N-*.json`) são gerados pelo **script 01** (`scripts/01-gerar-percursos.mjs`), que documenta cada lista e fórmula. A física está em `src/core/simulation/index.ts`:

| Constante | Valor | Significado |
|---|---|---|
| taxa de ticks | 30 Hz | passos de simulação por segundo |
| `STEP_SPEED` | 5,8 px/tick | velocidade horizontal |
| `JUMP_TICKS` | 12 | duração do salto |
| `LANDING_RECOVERY_TICKS` | 5 | ticks sem poder pular após aterrissar |
| `ROBOT_HALF_WIDTH` | 7 px | meia largura do robô na colisão |
| `SENSOR_RANGE` | 65 px | alcance do sensor de distância (Fase 1) |
| `STATION_ZONE` | 110 px | distância em que a estação lógica acende os botões |
| `STATION_TAKEOFF_DX` | 40 px | o salto numa estação só ocorre a ≤ 40 px dela |
| `CORRIDOR_HALF_WIDTH` | 46 px | meia largura do corredor (Fase 3) |
| `TURN_GAIN`, `MAX_TURN_DEG` | 18, 15° | ganho e limite da curva por tick (Fases 3 e 5) |

**Fases 1, 2 e 4 (pulo).** A cada tick a rede recebe os sensores e o robô pula se a saída `jump` for ≥ 0,5. Armadilhas de chão (caixa, espinho, buraco, muro) matam quem está no chão; o laser de teto mata quem está no ar. Na Fase 1, `dist_front = 1 − d/65` para o próximo obstáculo a até 65 px. Nas Fases 2 e 4, os dois botões da estação entram como `dist_front` e `floor_light`; se a porta lógica dá 1 há muro, buraco ou espinho, se dá 0 há laser.

**Fases 3 e 5 (direção).** Centro do caminho: $y_c(x) = 130 + 24\,\sin(x/85)$ (corredor) e $130 + 18\,\sin(x/95)$ (labirinto). A cada tick o ângulo muda em $\mathrm{clamp}((s_{dir} - s_{esq})\cdot 18,\ \pm 15°)$. Antes do episódio, a rede passa por dois testes fixos ("sondas"); se não virar para o lado certo neles, o robô deriva 1° a 13° por tick e bate (ver seção 10).

**Recompensa** (exibida na Fase 5): +1 por tick seguro, +100 ao chegar, −10 (pulo) ou −15 (direção) na colisão.

## 6. Algoritmos implementados

Todo o cálculo da rede e do treino é código próprio em TypeScript; nenhuma biblioteca calcula gradientes (ver seção 7).

### 6.1 Passo para frente (`forwardPass`, `src/core/nn-core/index.ts`)

Para cada neurônio $j$, em ordem topológica: $z_j = \sum_i w_{ij}\,a_i + b_j$ e $a_j = f(z_j)$, com

- step: $f(z) = 1$ se $z > 0$, senão 0;
- sigmoid: $f(z) = 1/(1+e^{-z})$;
- relu: $f(z) = \max(0, z)$;
- tanh: $f(z) = \tanh z$.

### 6.2 Perda

Erro quadrático médio sobre o dataset da fase: $L = \frac{1}{N}\sum_n \sum_k (\hat y_{nk} - y_{nk})^2 / K$. No treino, o valor é calculado por `tf.losses.meanSquaredError`. Na avaliação de pesos ajustados à mão, `evaluateDatasetLoss` usa a ativação da fase; com `step`, a saída é suavizada por $0{,}5\,\mathrm{step}(z) + 0{,}5\,\sigma(3{,}5z)$ para exigir margem.

### 6.3 Retropropagação com momento (`runBackpropEpoch`, `src/core/nn-core/tfAdapter.ts`)

1. **Saída**: $\delta_k = (\hat y_k - y_k)\, f'(z_k)$, com $f$ = sigmoide na saída durante o treino.
2. **Ocultos** (da última camada para a primeira): $\delta_j = f'(z_j)\sum_k w_{jk}\,\delta_k$. Para `step`, $f'$ é a derivada da sigmoide com piso 0,05 (substituto, pois o degrau não tem derivada útil).
3. **Gradiente médio** do lote completo: $\bar g_{ij} = \frac{1}{N}\sum_n \delta_j a_i$.
4. **Atualização**: $v \leftarrow 0{,}8\,v - \eta_{ef}\,\bar g$, $w \leftarrow w + v$, com $\eta_{ef} = \min(3,\ 5\eta)$. O mesmo vale para os vieses, ou eles ficam em 0 se o viés estiver desligado.

Padrões da interface: $\eta = 0{,}3$, 180 épocas, inicialização `deterministic`, viés ligado. O treino roda num *Web Worker* (`src/workers/train.worker.ts`), uma época por mensagem, para não travar a interface.

### 6.4 Inicialização de pesos (`initializeNetworkParameters`)

$r \sim$ Mulberry32(semente) e jitter $= (r - 0{,}5)\cdot 0{,}3$ (pesos) ou $\cdot\,0{,}15$ (vieses).

| Estratégia | Pesos | Vieses |
|---|---|---|
| `deterministic` (padrão) e `random` | entrada→oculto *i*: $1{,}25 + 0{,}15i$ + jitter; oculto *i*→saída: $\pm(1{,}6 + \lvert\text{jitter}\rvert)$, sinal alternado; demais: $0{,}8 \pm 0{,}2$ + jitter | oculto *i*: $-0{,}6 - 1{,}1i$ + jitter; saída: $-0{,}4$ + jitter |
| `xavier` | $U(-1,1)\cdot\sqrt{6/(\text{fan}_{in}+\text{fan}_{out})}$ | como acima |
| `zeros` | 0 | 0 |

Observação: `random` usa o mesmo código de `deterministic` (a semente é a mesma, então o resultado também é).

Cada fase começa com pesos "não ajustados" (`getUntunedParametersForLevel`, `src/features/levels/index.ts`): pesos $0{,}18 + 0{,}04\,(i \bmod 3)$, vieses ocultos $-0{,}25 - 0{,}35i$, vieses de saída 0,15. Esses pesos não vencem nenhuma fase (Tabela 1). Na Fase 4, partir deles faz o treino empacar em perda 0,13 (neurônios ocultos quase simétricos). Por isso a interface detecta o platô (`isLossPlateau`, `src/features/params/index.ts`: 60 épocas sem queda, acima da meta) e oferece "Sortear pesos e treinar", que reinicializa com a estratégia escolhida.

### 6.5 Fantasmas (`src/core/ghosts/index.ts`)

As tentativas na arena (até 8) e os retratos do treino nas épocas 1, 2, 3, 5, 8, 13, 20, 35, 50, 75, 100, 150, 200, 300, 400 e 500 (até 12) são simulados de novo com os parâmetros daquele momento. Épocas consecutivas com trajetória idêntica são agrupadas num intervalo.

## 7. Softwares e funções pré-implementadas

| Software (versão do `package-lock.json`) | Uso no projeto | Funções usadas |
|---|---|---|
| **TensorFlow.js** `@tensorflow/tfjs` 4.22.0 | só o valor da perda no treino e verificação cruzada nos testes | `tf.setBackend('cpu')`; `tf.tidy`, `tf.tensor2d`, `tf.losses.meanSquaredError`, `dataSync` (valor da perda). `tf.sequential`, `tf.layers.dense`, `setWeights` só em `convertTopologyToTfModel` (conversão da rede para um modelo TF.js), chamada apenas por `src/__tests__/nn-core.test.ts`. **Não** usamos otimizadores nem autodiferenciação do TF.js no jogo. |
| **React** 18.3.1 + **TypeScript** 5.7.3 (`strict`) | interface | componentes e *hooks* padrão |
| **Vite** 6.4.5 | servidor de desenvolvimento e build | `new Worker(new URL(...))` para o treino; `import()` dinâmico do TF.js dentro do worker |
| **Zustand** 5.1.0 | estado global (`src/store/useGameStore.ts`) | `create` |
| **@xyflow/react** 12.12.1 | editor visual da rede | nós e arestas arrastáveis |
| **Pixi.js** 8.22.0 | fundo decorativo da arena (opacidade 0,15) | `Application`. A arena em si é desenhada em SVG; a física não depende do Pixi |
| **Recharts** 3.10.1 | gráfico da perda por época | `LineChart` |
| **Firebase** 13.2.0 | hospedagem (Firebase Hosting) | a função `trackAnalyticsEvent` grava eventos só no `localStorage`; o jogo não envia dados de uso a servidores |
| **Vitest** 3.2.7, Testing Library, **Playwright** 1.65.0 | testes unitários, de interface e ponta a ponta | — |
| **ESLint**, **Prettier** | padronização | — |

Funções matemáticas do JavaScript usadas no núcleo: `Math.exp`, `Math.tanh`, `Math.sin`, `Math.atan2`, `Math.hypot`, `Math.imul`.

## 8. Índice numerado de arquivos

| Nº | Caminho | Conteúdo |
|---|---|---|
| 01 | `scripts/01-gerar-percursos.mjs` | gera o campo `arena` das 5 fases (sem dependências, sem aleatoriedade) |
| 02 | `scripts/02-reproduzir-resultados.test.ts` | experimento das Tabelas 1 e 2 (semente 42), com verificação de determinismo |
| 02a | `scripts/vitest.config.ts` | configuração do Vitest só para o script 02 (ambiente Node) |
| 03 | `resultados/02-resultados-fases.md` / `.json` | saída do script 02, versionada |
| 04 | `src/levels/01-first-step.json` … `05-maze.json` | definição das fases: textos, topologia ideal, dataset, metas, percurso |
| 05 | `src/levels/briefings.ts` | telas de conceito (pt-BR / en) |
| 06 | `src/core/nn-core/index.ts` | rede: Mulberry32, ativações, inicialização, passo para frente, perda |
| 07 | `src/core/nn-core/tfAdapter.ts` | retropropagação com momento (gradientes manuais) |
| 08 | `src/core/simulation/index.ts` | física da arena, sensores, colisões, recompensa |
| 09 | `src/core/ghosts/index.ts` | fantasmas das tentativas e do treino |
| 10 | `src/core/scoring/index.ts` | estrelas |
| 11 | `src/workers/train.worker.ts` | laço de treino no Web Worker (pausar/retomar) |
| 12 | `src/features/params/` | painel de hiperparâmetros, controle do worker, detecção de platô |
| 13 | `src/features/editor/` | editor visual da rede |
| 14 | `src/features/arena/` | arena SVG, câmera, minimapa, fantasmas |
| 15 | `src/features/levels/` | mapa, conceito, resultado, glossário, quiz |
| 16 | `src/store/useGameStore.ts` | estado global e regras de desbloqueio |
| 17 | `src/i18n/` | textos pt-BR e en (paridade de chaves testada) |
| 18 | `src/__tests__/` | 13 suítes de teste |
| 19 | `e2e/level1.spec.ts` | Fase 1 de ponta a ponta no navegador |

Os comentários e nomes de testes citam códigos de requisito (RF = funcional, RNF = não funcional) da especificação original do projeto, que não está neste repositório. Correspondência, deduzida de onde cada código é usado:

| Código | Requisito | Onde aparece |
|---|---|---|
| RF-04 | dicas "O que isso faz?" nos hiperparâmetros | `params.test.tsx` |
| RF-06 | inspeção de $z$ e $a$ em tempo real no editor | `NeuronEditor.tsx`, `nn-core/index.ts` |
| RF-07 | arena com velocidades 0,5×/1×/4× e replay | `ArenaView.tsx` |
| RF-08 | desbloqueio progressivo das fases | `levels.test.tsx` |
| RF-10 | glossário e quiz final | `KnowledgeBar.tsx` |
| RF-01, RF-09 | vínculo com conta Google e redes salvas na nuvem (**removidos**; o código em `firebase.ts` não é usado pelo jogo) | `firebase.ts`, `firebase.test.ts` |
| RNF-02 | carregamento sob demanda do TF.js | `train.worker.ts` |
| RNF-04, RNF-05, RNF-06 | acessibilidade (WCAG 2.1 AA), LGPD/menores, PWA offline | `polish.test.tsx` |
| RNF-07 | interface em pt-BR e en | `polish.test.tsx` |

## 9. Testes e resultados

### 9.1 Testes automatizados (medidos neste repositório)

- `npm test`: **13 suítes, 39 testes**, todos passando.
- `npm run test:coverage` (escopo `src/core`): **95,67 %** das instruções, 75,14 % dos ramos, 100 % das funções.
- `npm run build`: código do jogo em 123,6 kB (40,2 kB gzip). Recharts, Firebase e Pixi ficam em pacotes separados mas são pré-carregados na abertura (cerca de 578 kB gzip no total). O TF.js (249 kB gzip) só é carregado pelo worker quando o treino começa.

### 9.2 Resultados por fase

Gerados por `npm run reproduzir` (semente 42, taxa 0,3, momento 0,8, viés ligado, topologia ideal). A tabela completa está em [`resultados/02-resultados-fases.md`](resultados/02-resultados-fases.md). Resumo do treino a partir dos pesos iniciais da fase:

| Fase | 10 épocas | 50 épocas | 180 épocas (padrão) | 500 épocas |
|---|---|---|---|---|
| 1 | vence (perda 0,147, ★) | vence (0,032, ★★★) | vence (0,011, ★★★) | vence (0,004, ★★★) |
| 2 | morre no muro (0,102) | vence (0,018, ★★★) | vence (0,004, ★★★) | vence (0,001, ★★★) |
| 3 | bate na parede (0,163) | bate na parede (0,153) | vence (0,004, ★★★) | vence (0,001, ★★★) |
| 4 | morre no muro (0,250) | morre no muro (0,250) | morre no muro (0,131) | morre no muro (0,130) |
| 5 | bate na serra (0,154) | vence (0,015, ★★★) | vence (0,001, ★★★) | vence (0,0003, ★★★) |

- **Fase 4** após "Sortear pesos e treinar" (`deterministic`, semente 42, 180 épocas): perda 0,0015, vence com ★★★.
- **Fase 1, varredura do limiar** (w = 1, b = −θ, degrau): o robô vence para θ ∈ [0,20; 0,55]. Com θ menor ele pula cedo e cai na caixa ou no espinho; com θ maior, pula tarde.
- **Sem treino**, nenhuma fase é vencida com os pesos iniciais; todas são vencidas com os pesos de referência (`getIdealParametersForLevel`).

## 10. Limitações conhecidas

1. **Ativação de saída diferente entre treino e arena.** O treino sempre usa sigmoide na saída (para ter derivada e saída em (0, 1)). A arena avalia com a ativação da fase (`step` na Fase 1, `tanh` nas Fases 4 e 5) e o limiar 0,5. Por isso, a perda exibida e o desempenho na arena não medem exatamente a mesma coisa. Exemplo: os pesos de referência das Fases 4 e 5 vencem a arena, mas têm perda 0,50 e 1,33 quando avaliados com `tanh` na saída (Tabela 1).
2. **A Fase 5 é treinada de forma supervisionada.** O tema é aprendizado por reforço e a recompensa é calculada e exibida, mas o treino usa retropropagação sobre um dataset de pares (estado → ação). Não há algoritmo de reforço (Q-learning, gradiente de política etc.).
3. **Sensores pré-processados nas Fases 3 e 5.** O ambiente já entrega `dist_left`/`dist_right` corrigidos pelo desvio de obstáculos próximos; a rede aprende a virar a partir desses sinais, não de pixels ou distâncias brutas.
4. **Sondas de direção.** Nas Fases 3 e 5, uma rede que falha nos dois testes fixos de direção deriva e bate, mesmo que pudesse acertar parte do percurso. A regra simplifica o retorno visual para o estudante.
5. **`random` = `deterministic`.** As duas estratégias de inicialização produzem os mesmos pesos (seção 6.4).
6. **Uso mínimo do TF.js.** Apesar da dependência (cerca de 250 kB gzip), o jogo usa o TF.js só para o valor da perda; os gradientes são calculados à mão.
7. **Pipeline de CI** (`.github/workflows/deploy.yml`): executa lint, testes e build, mas os passos de publicação apontam para os projetos `neurobot-dev`/`neurobot-prod`, que não são os usados na publicação atual (seção 11).

## 11. Publicação (deploy)

O site é publicado no Firebase Hosting do projeto `mestradounb-41f50` (alias `fpo_ml` em `.firebaserc`):

```bash
npx firebase-tools login
npm run build
npx firebase-tools deploy --only hosting --project mestradounb-41f50
```

## 12. Créditos e fontes

- Concepção, conteúdo pedagógico e decisões de projeto: Alexsander D. Cruz.
- Algoritmos de referência: retropropagação (Rumelhart, Hinton e Williams, 1986), inicialização Xavier (Glorot e Bengio, 2010), gerador Mulberry32 (domínio público, Tommy Ettinger).
- Mecânica de "trajetórias de morte" inspirada no gênero de plataforma (sugestão do professor da disciplina); arte, fases e código são originais.
