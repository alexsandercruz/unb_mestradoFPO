/**
 * "Fantasmas" (trajetórias de morte): registra as tentativas na arena e os
 * retratos do treino em épocas-chave, com a causa da morte, o progresso no
 * percurso e o que mudou na rede desde a tentativa anterior. Lógica pura,
 * sem React; desenhada por src/features/arena/GhostTrails.tsx.
 */
import {
  ActivationFunction,
  NetworkParameters,
  NetworkTopology,
  countHiddenNeurons,
} from '../nn-core';
import { ArenaMapConfig, DeathCause, EpisodeOutcome, SimulationEpisodeResult } from '../simulation';

/**
 * "Trajetórias de morte" (estilo Super Meat Boy): cada tentativa anterior do usuário
 * e cada retrato da rede durante o treino vira um "fantasma" desenhado sobre a arena,
 * permitindo comparar onde cada configuração falhou.
 */

export type GhostSource = 'attempt' | 'training';

export interface GhostPoint {
  /** posição x na arena */
  x: number;
  /** posição y já com o deslocamento visual do salto */
  y: number;
}

export interface GhostConfig {
  topology: NetworkTopology;
  parameters: NetworkParameters;
  activation: ActivationFunction;
  useBias: boolean;
}

export type GhostChange =
  | { kind: 'weight' | 'bias'; key: string; from: number; to: number }
  | { kind: 'activation'; from: ActivationFunction; to: ActivationFunction }
  | { kind: 'useBias'; to: boolean }
  | { kind: 'hidden' | 'links'; from: number; to: number };

export interface GhostRun {
  id: string;
  source: GhostSource;
  /** número da tentativa (source = attempt) */
  attempt?: number;
  /** época inicial do retrato (source = training) */
  epoch?: number;
  /** última época com a mesma trajetória (retratos idênticos são agrupados) */
  epochTo?: number;
  loss?: number;
  outcome: EpisodeOutcome;
  points: GhostPoint[];
  /** fração do percurso até o alvo (0 a 1) */
  progress: number;
  /** estado da porta no último tick (fases 2 e 4) */
  doorOpen: boolean;
  /** armadilha que matou o robô */
  deathCause?: DeathCause;
  /** estações lógicas superadas / total (fases 2 e 4) */
  stationsCleared: number;
  stationsTotal: number;
  /** mudanças em relação à tentativa anterior (source = attempt) */
  changes: GhostChange[];
  /** chave para agrupar retratos de treino com trajetória idêntica */
  signature: string;
  config: GhostConfig;
}

export const JUMP_VISUAL_OFFSET = 28;
export const MAX_ATTEMPT_GHOSTS = 8;
export const MAX_TRAINING_GHOSTS = 12;

const TRAINING_CHECKPOINTS = [1, 2, 3, 5, 8, 13, 20, 35, 50, 75, 100, 150, 200, 300, 400, 500];

/** Épocas em que um retrato da rede é registrado durante o treino. */
export function isTrainingCheckpoint(epoch: number): boolean {
  return TRAINING_CHECKPOINTS.includes(epoch);
}

export function computeProgress(arena: ArenaMapConfig, lastX: number): number {
  const finishX = arena.targetX - 15;
  const span = Math.max(1, finishX - arena.startX);
  return Math.max(0, Math.min(1, (lastX - arena.startX) / span));
}

function cloneConfig(config: GhostConfig): GhostConfig {
  return {
    topology: {
      inputs: [...config.topology.inputs],
      hidden: config.topology.hidden.map((layer) => layer.map((n) => ({ ...n }))),
      outputs: [...config.topology.outputs],
      links: config.topology.links.map(([a, b]) => [a, b] as [string, string]),
    },
    parameters: {
      linkWeights: { ...config.parameters.linkWeights },
      biases: { ...config.parameters.biases },
    },
    activation: config.activation,
    useBias: config.useBias,
  };
}

/**
 * Lista as diferenças entre duas configurações, ordenadas da mais relevante
 * (estrutura, ativação, bias) para os maiores ajustes de peso.
 */
export function diffConfigs(prev: GhostConfig | undefined, next: GhostConfig): GhostChange[] {
  if (!prev) return [];
  const changes: GhostChange[] = [];

  const prevHidden = countHiddenNeurons(prev.topology);
  const nextHidden = countHiddenNeurons(next.topology);
  if (prevHidden !== nextHidden) {
    changes.push({ kind: 'hidden', from: prevHidden, to: nextHidden });
  }
  if (prev.topology.links.length !== next.topology.links.length) {
    changes.push({
      kind: 'links',
      from: prev.topology.links.length,
      to: next.topology.links.length,
    });
  }
  if (prev.activation !== next.activation) {
    changes.push({ kind: 'activation', from: prev.activation, to: next.activation });
  }
  if (prev.useBias !== next.useBias) {
    changes.push({ kind: 'useBias', to: next.useBias });
  }

  const numeric: { kind: 'weight' | 'bias'; key: string; from: number; to: number }[] = [];
  const collect = (
    kind: 'weight' | 'bias',
    a: Record<string, number>,
    b: Record<string, number>,
  ) => {
    for (const key of Object.keys(b)) {
      if (!(key in a)) continue;
      const from = a[key];
      const to = b[key];
      if (Math.abs(to - from) >= 0.05) {
        numeric.push({ kind, key, from, to });
      }
    }
  };
  collect('weight', prev.parameters.linkWeights, next.parameters.linkWeights);
  if (next.useBias) {
    collect('bias', prev.parameters.biases, next.parameters.biases);
  }
  numeric.sort((m, n) => Math.abs(n.to - n.from) - Math.abs(m.to - m.from));

  return [...changes, ...numeric];
}

function toPoints(episode: SimulationEpisodeResult): GhostPoint[] {
  return episode.frames.map((f) => ({
    x: f.x,
    y: Number((f.y - (f.isJumping ? JUMP_VISUAL_OFFSET : 0)).toFixed(2)),
  }));
}

function baseGhost(
  episode: SimulationEpisodeResult,
  arena: ArenaMapConfig,
  config: GhostConfig,
): Omit<GhostRun, 'id' | 'source' | 'changes'> {
  const last = episode.frames[episode.frames.length - 1];
  const lastX = last?.x ?? arena.startX;
  const stations = arena.obstacles.filter((o) => o.station);
  return {
    outcome: episode.outcome,
    deathCause: episode.deathCause,
    stationsCleared: stations.filter((o) => o.x + o.width / 2 < lastX).length,
    stationsTotal: stations.length,
    points: toPoints(episode),
    progress: computeProgress(arena, last?.x ?? arena.startX),
    doorOpen: last?.doorOpen ?? false,
    signature: `${episode.outcome}:${episode.frames.length}:${last?.x ?? 0}:${last?.y ?? 0}`,
    config: cloneConfig(config),
  };
}

/** Acrescenta uma tentativa do usuário, guardando o que mudou desde a tentativa anterior. */
export function appendAttemptGhost(
  ghosts: GhostRun[],
  episode: SimulationEpisodeResult,
  arena: ArenaMapConfig,
  config: GhostConfig,
): GhostRun[] {
  const attempts = ghosts.filter((g) => g.source === 'attempt');
  const previous = attempts[attempts.length - 1];
  const attemptNumber = (previous?.attempt ?? 0) + 1;
  const ghost: GhostRun = {
    ...baseGhost(episode, arena, config),
    id: `attempt-${attemptNumber}`,
    source: 'attempt',
    attempt: attemptNumber,
    changes: diffConfigs(previous?.config, config),
  };
  const nextAttempts = [...attempts, ghost].slice(-MAX_ATTEMPT_GHOSTS);
  return [...ghosts.filter((g) => g.source === 'training'), ...nextAttempts];
}

/**
 * Acrescenta um retrato da rede durante o treino. Retratos consecutivos com a
 * mesma trajetória são agrupados ("Épocas 1–8") para não poluir a arena.
 */
export function appendTrainingGhost(
  ghosts: GhostRun[],
  epoch: number,
  loss: number | undefined,
  episode: SimulationEpisodeResult,
  arena: ArenaMapConfig,
  config: GhostConfig,
): GhostRun[] {
  const training = ghosts.filter((g) => g.source === 'training');
  const attempts = ghosts.filter((g) => g.source === 'attempt');
  const last = training[training.length - 1];
  if (last && (last.epochTo ?? last.epoch ?? -1) >= epoch) {
    return ghosts;
  }
  const base = baseGhost(episode, arena, config);

  if (last && last.signature === base.signature) {
    const merged: GhostRun = { ...last, epochTo: epoch, loss: loss ?? last.loss };
    return [...training.slice(0, -1), merged, ...attempts];
  }

  const ghost: GhostRun = {
    ...base,
    id: `training-${epoch}`,
    source: 'training',
    epoch,
    loss,
    changes: [],
  };
  let nextTraining = [...training, ghost];
  if (nextTraining.length > MAX_TRAINING_GHOSTS) {
    // mantém sempre o retrato inicial (época 0) e descarta o segundo mais antigo
    nextTraining = [
      nextTraining[0],
      ...nextTraining.slice(nextTraining.length - MAX_TRAINING_GHOSTS + 1),
    ];
  }
  return [...nextTraining, ...attempts];
}

export function clearTrainingGhosts(ghosts: GhostRun[]): GhostRun[] {
  return ghosts.filter((g) => g.source === 'attempt');
}
