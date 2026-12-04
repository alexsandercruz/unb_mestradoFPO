/**
 * Script 02: reproduz os resultados numéricos relatados no README (seção 9).
 *
 * Uso:  npm run reproduzir
 *
 * Saídas (sobrescritas a cada execução):
 *   resultados/02-resultados-fases.md    tabelas legíveis
 *   resultados/02-resultados-fases.json  os mesmos números, para conferência automática
 *
 * Protocolo (igual ao do jogo, sem interface gráfica):
 *   - semente pseudoaleatória 42 em tudo (inicialização de pesos e simulação);
 *   - simulação a 30 ticks/s, com a topologia ideal de cada fase;
 *   - treino com os padrões da interface: taxa 0,3, viés ligado, inicialização
 *     "deterministic", partindo dos pesos iniciais da fase ("não ajustados");
 *   - a cada contagem de épocas, o robô percorre a arena e registramos perda,
 *     desfecho, causa da morte, progresso (0–100 %) e estrelas.
 * Não há fonte de aleatoriedade fora da semente: duas execuções geram arquivos
 * idênticos, o que o último teste deste arquivo verifica.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NetworkParameters,
  NetworkTopology,
  evaluateDatasetLoss,
  initializeNetworkParameters,
} from '../src/core/nn-core';
import { runBackpropEpoch } from '../src/core/nn-core/tfAdapter';
import { SimulationEpisodeResult, runSimulationEpisode } from '../src/core/simulation';
import { computeProgress } from '../src/core/ghosts';
import {
  LEVELS,
  getIdealParametersForLevel,
  getLevelByNumber,
  getUntunedParametersForLevel,
} from '../src/features/levels';

const SEED = 42;
const TICK_RATE_HZ = 30;
const LEARNING_RATE = 0.3;
const EPOCH_COUNTS = [10, 50, 180, 500];
const OUT_DIR = join(__dirname, '..', 'resultados');

type Level = ReturnType<typeof getLevelByNumber>;

interface Row {
  fase: number;
  condicao: string;
  epocas: number;
  perda: number | null;
  desfecho: string;
  causa: string;
  progresso: number;
  estrelas: number;
  assinatura: string;
}

/** Executa um episódio da fase com os parâmetros dados. */
function simulate(
  level: Level,
  params: NetworkParameters,
  topology: NetworkTopology = level.idealTopology,
): SimulationEpisodeResult {
  return runSimulationEpisode({
    seed: SEED,
    tickRateHz: TICK_RATE_HZ,
    topology,
    parameters: params,
    activation: level.defaultActivation,
    useBias: true,
    arena: level.arena,
  });
}

/** Perda sem treino, calculada como o jogo calcula para pesos ajustados à mão. */
function manualLoss(level: Level, params: NetworkParameters): number {
  return evaluateDatasetLoss(level.idealTopology, params, level.dataset, {
    useBias: true,
    outputActivation: level.defaultActivation,
  });
}

/** Treina `epochs` épocas a partir de `start` e devolve os parâmetros finais e a perda. */
function train(level: Level, start: NetworkParameters, epochs: number) {
  let params = start;
  let loss = Number.NaN;
  const momentum = { vWeights: {}, vBiases: {} };
  for (let e = 0; e < epochs; e += 1) {
    const r = runBackpropEpoch(
      level.idealTopology,
      params,
      level.dataset,
      {
        learningRate: LEARNING_RATE,
        epochs,
        activation: level.defaultActivation,
        useBias: true,
        weightInit: 'deterministic',
        seed: SEED,
      },
      momentum,
    );
    params = r.nextParams;
    loss = r.loss;
  }
  return { params, loss };
}

/** Mesmas regras do jogo: 1 = arena vencida; 2 = + perda ≤ meta; 3 = + neurônios ocultos ≤ ideal. */
function stars(level: Level, outcome: string, loss: number | null): number {
  if (outcome !== 'success') return 0;
  if (loss === null || loss > level.targetLoss) return 1;
  const hidden = level.idealTopology.hidden.reduce((s, l) => s + l.length, 0);
  return hidden <= level.idealHiddenNeurons ? 3 : 2;
}

function row(
  level: Level,
  condicao: string,
  epocas: number,
  loss: number | null,
  run: SimulationEpisodeResult,
): Row {
  const last = run.frames[run.frames.length - 1];
  return {
    fase: level.levelNumber,
    condicao,
    epocas,
    perda: loss === null ? null : Number(loss.toFixed(4)),
    desfecho: run.outcome,
    causa: run.deathCause ?? '-',
    progresso: Math.round(computeProgress(level.arena, last?.x ?? level.arena.startX) * 100),
    estrelas: stars(level, run.outcome, loss),
    assinatura: run.signature,
  };
}

/** Roda o experimento completo. É uma função pura dos arquivos do repositório. */
function runExperiment() {
  const rows: Row[] = [];
  for (const level of LEVELS) {
    const n = level.levelNumber;
    const untuned = getUntunedParametersForLevel(n);
    const ideal = getIdealParametersForLevel(n);
    rows.push(
      row(
        level,
        'pesos iniciais (sem treino)',
        0,
        manualLoss(level, untuned),
        simulate(level, untuned),
      ),
    );
    rows.push(
      row(level, 'pesos de referência', 0, manualLoss(level, ideal), simulate(level, ideal)),
    );
    for (const epochs of EPOCH_COUNTS) {
      const t = train(level, getUntunedParametersForLevel(n), epochs);
      rows.push(
        row(level, 'treino a partir dos pesos iniciais', epochs, t.loss, simulate(level, t.params)),
      );
    }
  }

  // Fase 4: o botão "Sortear pesos e treinar" reinicializa com a estratégia escolhida (semente 42).
  const l4 = getLevelByNumber(4);
  const fresh = initializeNetworkParameters(l4.idealTopology, 'deterministic', SEED);
  const t4 = train(l4, fresh, 180);
  rows.push(
    row(
      l4,
      'treino após "sortear pesos" (deterministic, semente 42)',
      180,
      t4.loss,
      simulate(l4, t4.params),
    ),
  );

  // Fase 1: varredura do limiar θ do neurônio único (w = 1, b = −θ, dispara se distância > θ).
  const l1 = getLevelByNumber(1);
  const sweep = Array.from({ length: 19 }, (_, i) => {
    const theta = Number(((i + 1) * 0.05).toFixed(2));
    const run = simulate(l1, { linkWeights: { 'dist_front->jump': 1 }, biases: { jump: -theta } });
    const last = run.frames[run.frames.length - 1];
    return {
      theta,
      desfecho: run.outcome,
      causa: run.deathCause ?? '-',
      progresso: Math.round(computeProgress(l1.arena, last?.x ?? l1.arena.startX) * 100),
    };
  });

  return { rows, sweep };
}

function toMarkdown(result: ReturnType<typeof runExperiment>): string {
  const lines: string[] = [
    '# 02 — Resultados por fase (gerado por `npm run reproduzir`)',
    '',
    'Não edite à mão: este arquivo é sobrescrito por `scripts/02-reproduzir-resultados.test.ts`.',
    '',
    `Semente: ${SEED} · ${TICK_RATE_HZ} ticks/s · taxa de aprendizado ${LEARNING_RATE} · momento 0,8 · viés ligado · topologia ideal de cada fase.`,
    '',
    '## Tabela 1 — Desempenho por fase e condição',
    '',
    '| Fase | Condição | Épocas | Perda (MSE) | Desfecho | Causa da morte | Progresso | Estrelas |',
    '|---:|---|---:|---:|---|---|---:|---:|',
  ];
  for (const r of result.rows) {
    lines.push(
      `| ${r.fase} | ${r.condicao} | ${r.epocas} | ${r.perda ?? '-'} | ${r.desfecho} | ${r.causa} | ${r.progresso} % | ${r.estrelas} |`,
    );
  }
  lines.push(
    '',
    '## Tabela 2 — Fase 1: varredura do limiar θ (w = 1, b = −θ, ativação degrau)',
    '',
    '| θ | Desfecho | Causa da morte | Progresso |',
    '|---:|---|---|---:|',
  );
  for (const s of result.sweep) {
    lines.push(`| ${s.theta.toFixed(2)} | ${s.desfecho} | ${s.causa} | ${s.progresso} % |`);
  }
  lines.push('');
  return lines.join('\n');
}

describe('02 — reprodução dos resultados', () => {
  it('gera as tabelas e confirma determinismo (duas execuções idênticas)', () => {
    const a = runExperiment();
    const b = runExperiment();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));

    // Sanidade: nenhuma fase passa com os pesos iniciais; todas passam com os de referência.
    for (const r of a.rows.filter((x) => x.condicao === 'pesos iniciais (sem treino)')) {
      expect(r.desfecho).not.toBe('success');
    }
    for (const r of a.rows.filter((x) => x.condicao === 'pesos de referência')) {
      expect(r.desfecho).toBe('success');
    }

    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(join(OUT_DIR, '02-resultados-fases.md'), toMarkdown(a), 'utf8');
    writeFileSync(
      join(OUT_DIR, '02-resultados-fases.json'),
      `${JSON.stringify(a, null, 2)}\n`,
      'utf8',
    );
  }, 120_000);
});
