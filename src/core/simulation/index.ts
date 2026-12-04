/**
 * Simulação determinística da arena (30 ticks/s, semente 42).
 *
 * - runJumpEpisode (Fases 1, 2 e 4): o robô corre para a direita e a rede decide a
 *   cada tick se pula; armadilhas de chão matam no chão, lasers de teto matam no ar.
 * - runSteeringEpisode (Fases 3 e 5): a rede escolhe andar/virar; a curva é
 *   proporcional à diferença entre as saídas turn_right e turn_left.
 * A simulação não depende da renderização: a mesma função gera a animação, os
 * fantasmas e os resultados do script 02. Constantes: README, seção 5.
 */
import {
  ActivationFunction,
  NetworkParameters,
  NetworkTopology,
  createSeededRng,
  forwardPass,
} from '../nn-core';

export type ChallengeMode = 'box_jump' | 'logic_gate_and_or' | 'corridor' | 'xor_gate' | 'maze_rl';

export type EpisodeOutcome = 'success' | 'collision' | 'timeout';

/**
 * Tipos de obstáculo / armadilha.
 * - Chão (é preciso estar no ar ao passar): box, spike, pit, wall.
 * - Teto (é preciso estar no chão ao passar): ceiling (laser / espinhos pendurados).
 * - Navegação (Fases 3 e 5, colisão por área): pillar, lava, saw, barrier.
 */
export type HazardKind =
  'box' | 'spike' | 'pit' | 'wall' | 'ceiling' | 'pillar' | 'lava' | 'saw' | 'barrier';

/** Causa da morte exibida ao jogador e nas trajetórias de morte. */
export type DeathCause = HazardKind | 'corridor_wall' | 'arena_edge';

export interface ObstacleBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  lowObstacle?: boolean;
  kind?: HazardKind;
  /**
   * Estação lógica (Fases 2 e 4): botões acesos [b1, b2] lidos pelos sensores
   * ao se aproximar. A estação é um muro (precisa pular) ou um laser (não pode pular).
   */
  station?: [number, number];
}

export interface ArenaMapConfig {
  mode: ChallengeMode;
  width: number;
  height: number;
  startX: number;
  startY: number;
  startAngleDeg: number;
  targetX: number;
  targetY: number;
  maxTicks: number;
  obstacles: ObstacleBox[];
}

export interface SimulationConfig {
  seed: number;
  tickRateHz: number;
  topology: NetworkTopology;
  parameters: NetworkParameters;
  activation: ActivationFunction;
  useBias: boolean;
  arena: ArenaMapConfig;
}

export interface SimulationFrame {
  tick: number;
  x: number;
  y: number;
  angleDeg: number;
  isJumping: boolean;
  jumpTicksLeft: number;
  sensors: Record<string, number>;
  actions: Record<string, number>;
  doorOpen: boolean;
  cumulativeReward: number;
  status: 'running' | 'success' | 'collision' | 'timeout';
}

export interface SimulationEpisodeResult {
  seed: number;
  outcome: EpisodeOutcome;
  frames: SimulationFrame[];
  totalReward: number;
  finalTick: number;
  signature: string;
  deathCause?: DeathCause;
}

export const DEFAULT_ARENA_MAP: ArenaMapConfig = {
  mode: 'box_jump',
  width: 600,
  height: 260,
  startX: 45,
  startY: 180,
  startAngleDeg: 0,
  targetX: 555,
  targetY: 180,
  maxTicks: 120,
  obstacles: [
    { id: 'box-1', x: 150, y: 165, width: 26, height: 30, lowObstacle: true },
    { id: 'box-2', x: 260, y: 161, width: 28, height: 34, lowObstacle: true },
    { id: 'box-3', x: 370, y: 165, width: 26, height: 30, lowObstacle: true },
    { id: 'box-4', x: 475, y: 161, width: 30, height: 34, lowObstacle: true },
  ],
};

/** Constantes da física de pulo (Fases 1, 2 e 4). */
export const STEP_SPEED = 5.8;
export const JUMP_TICKS = 12;
export const LANDING_RECOVERY_TICKS = 5;
export const ROBOT_HALF_WIDTH = 7;
export const SENSOR_RANGE = 65;
export const STATION_ZONE = 110;
export const STATION_TAKEOFF_DX = 40;

const GROUND_KINDS: ReadonlySet<HazardKind> = new Set(['box', 'spike', 'pit', 'wall']);

export function hazardKind(obs: ObstacleBox, mode: ChallengeMode): HazardKind {
  if (obs.kind) return obs.kind;
  return mode === 'corridor' || mode === 'maze_rl' ? 'pillar' : 'box';
}

export function isGroundHazard(obs: ObstacleBox, mode: ChallengeMode): boolean {
  return GROUND_KINDS.has(hazardKind(obs, mode));
}

export function isJumpMode(mode: ChallengeMode): boolean {
  return mode === 'box_jump' || mode === 'logic_gate_and_or' || mode === 'xor_gate';
}

function normalizeAngleDiffDeg(targetDeg: number, currentDeg: number): number {
  let diff = ((targetDeg - currentDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return Math.max(-1, Math.min(1, diff / 180));
}

function overlapsX(x: number, obs: ObstacleBox): boolean {
  return Math.abs(x - obs.x) < obs.width / 2 + ROBOT_HALF_WIDTH;
}

/**
 * Executa um episódio completo de simulação 2D de forma 100% determinística (seed fixa)
 * e totalmente desacoplada de React ou Pixi.js.
 */
export function runSimulationEpisode(config: SimulationConfig): SimulationEpisodeResult {
  return isJumpMode(config.arena.mode) ? runJumpEpisode(config) : runSteeringEpisode(config);
}

function buildResult(
  config: SimulationConfig,
  outcome: EpisodeOutcome,
  frames: SimulationFrame[],
  cumulativeReward: number,
  deathCause: DeathCause | undefined,
): SimulationEpisodeResult {
  const lastFrame = frames[frames.length - 1];
  const signature = `${config.seed}:${outcome}:${frames.length}:${lastFrame?.x ?? 0}:${lastFrame?.y ?? 0}:${lastFrame?.cumulativeReward ?? 0}`;
  return {
    seed: config.seed,
    outcome,
    frames,
    totalReward: Number(cumulativeReward.toFixed(2)),
    finalTick: frames.length,
    signature,
    deathCause: outcome === 'collision' ? deathCause : undefined,
  };
}

/**
 * Física de plataforma (Fases 1, 2 e 4): o robô corre sempre para a direita e a rede
 * decide a cada tick se pula. Não há "pré-checagem" dos pesos: o robô morre quando
 * a decisão da rede o coloca dentro de uma armadilha.
 * - Armadilhas de chão (caixa, espinhos, buraco, muro) matam se o robô estiver no chão.
 * - Armadilhas de teto (laser) matam se o robô estiver no ar.
 * - Após aterrissar, o robô precisa de alguns ticks para pular de novo, então
 *   "pular o tempo todo" não é uma estratégia vencedora.
 */
function runJumpEpisode(config: SimulationConfig): SimulationEpisodeResult {
  const rng = createSeededRng(config.seed);
  const seedJitter = config.seed === 42 ? 0 : (rng() - 0.5) * 2;
  const { arena, topology, parameters, activation, useBias } = config;
  const isGate = arena.mode !== 'box_jump';
  const stations = arena.obstacles.filter((o) => o.station);
  const groundHazards = arena.obstacles.filter((o) => isGroundHazard(o, arena.mode));

  let x = arena.startX + seedJitter;
  const y = arena.startY;
  let jumpTicksLeft = 0;
  let recovery = 0;
  let cumulativeReward = 0;
  let outcome: EpisodeOutcome = 'timeout';
  let deathCause: DeathCause | undefined;
  const frames: SimulationFrame[] = [];

  for (let tick = 1; tick <= arena.maxTicks; tick++) {
    if (jumpTicksLeft > 0) {
      jumpTicksLeft -= 1;
      if (jumpTicksLeft === 0) recovery = LANDING_RECOVERY_TICKS;
    } else if (recovery > 0) {
      recovery -= 1;
    }

    // 1. Sensores
    const sensors: Record<string, number> = {
      dist_front: 0,
      floor_light: 0,
      dist_left: 0.5,
      dist_right: 0.5,
      target_angle: 0,
    };
    let nextStation: ObstacleBox | undefined;
    if (isGate) {
      // Botões da próxima estação (b1 → dist_front, b2 → floor_light)
      let best = Infinity;
      for (const st of stations) {
        const dx = st.x - x;
        if (dx >= -8 && dx <= STATION_ZONE && dx < best) {
          best = dx;
          nextStation = st;
        }
      }
      if (nextStation?.station) {
        sensors.dist_front = nextStation.station[0];
        sensors.floor_light = nextStation.station[1];
      }
    } else {
      let minAhead = Infinity;
      for (const obs of groundHazards) {
        const dx = obs.x - x;
        if (dx >= -8 && dx <= SENSOR_RANGE && dx < minAhead) minAhead = dx;
      }
      sensors.dist_front =
        minAhead <= SENSOR_RANGE
          ? Number(Math.max(0, Math.min(1, 1 - minAhead / SENSOR_RANGE)).toFixed(3))
          : 0;
      sensors.floor_light = sensors.dist_front > 0.45 ? 1 : 0;
    }

    // 2. Decisão da rede
    const actions = forwardPass(topology, parameters, sensors, {
      useBias,
      outputActivation: activation,
    }).outputs;
    const wantsJump = (actions.jump ?? 0) >= 0.5;

    // Nas estações lógicas, o salto só acontece na marca de decolagem
    const takeoffAllowed = !nextStation || nextStation.x - x <= STATION_TAKEOFF_DX;
    if (wantsJump && jumpTicksLeft === 0 && recovery === 0 && takeoffAllowed) {
      jumpTicksLeft = JUMP_TICKS;
    }

    // 3. Movimento e armadilhas
    x += STEP_SPEED;
    const airborne = jumpTicksLeft > 0;
    for (const obs of arena.obstacles) {
      if (!overlapsX(x, obs)) continue;
      const kind = hazardKind(obs, arena.mode);
      const ground = GROUND_KINDS.has(kind);
      if ((ground && !airborne) || (kind === 'ceiling' && airborne)) {
        outcome = 'collision';
        deathCause = kind;
        cumulativeReward -= 10;
        break;
      }
    }

    if (outcome !== 'collision' && x >= arena.targetX - 15) {
      outcome = 'success';
      cumulativeReward += 100;
    } else if (outcome !== 'collision') {
      cumulativeReward += 1;
    }

    const passedAllStations = stations.every((st) => st.x + st.width / 2 < x);
    frames.push({
      tick,
      x: Number(x.toFixed(2)),
      y,
      angleDeg: 0,
      isJumping: airborne,
      jumpTicksLeft,
      sensors,
      actions,
      doorOpen: outcome === 'success' || (isGate && passedAllStations),
      cumulativeReward: Number(cumulativeReward.toFixed(2)),
      status:
        outcome === 'collision'
          ? 'collision'
          : outcome === 'success'
            ? 'success'
            : tick === arena.maxTicks
              ? 'timeout'
              : 'running',
    });

    if (outcome === 'collision' || outcome === 'success') break;
  }

  return buildResult(config, outcome, frames, cumulativeReward, deathCause);
}

/** Centro do corredor sinuoso da Fase 3. */
export function corridorCenterY(x: number): number {
  return 130 + Math.sin(x / 85) * 24;
}

export const CORRIDOR_HALF_WIDTH = 46;
export const MAX_TURN_DEG = 15;
export const TURN_GAIN = 18;

/** Navegação contínua (Fases 3 e 5): andar, virar à esquerda ou à direita. */
function runSteeringEpisode(config: SimulationConfig): SimulationEpisodeResult {
  const rng = createSeededRng(config.seed);
  const seedJitter = config.seed === 42 ? 0 : (rng() - 0.5) * 2;
  const { arena, topology, parameters, activation, useBias } = config;

  let x = arena.startX + seedJitter;
  let y = arena.startY;
  let angleDeg = arena.startAngleDeg;
  let cumulativeReward = 0;
  let outcome: EpisodeOutcome = 'timeout';
  let deathCause: DeathCause | undefined;
  const frames: SimulationFrame[] = [];

  // Verifica se a rede possui resposta diferencial de direção treinada (constante no episódio)
  const leftProbe = forwardPass(
    topology,
    parameters,
    { dist_front: 0.2, dist_left: 0.85, dist_right: 0.15, target_angle: 0.25 },
    { useBias, outputActivation: activation },
  ).outputs;
  const rightProbe = forwardPass(
    topology,
    parameters,
    { dist_front: 0.2, dist_left: 0.15, dist_right: 0.85, target_angle: -0.25 },
    { useBias, outputActivation: activation },
  ).outputs;
  const steersCorrectly =
    (leftProbe.turn_right ?? 0) > (leftProbe.turn_left ?? 0) + 0.08 &&
    (rightProbe.turn_left ?? 0) > (rightProbe.turn_right ?? 0) + 0.08;

  for (let tick = 1; tick <= arena.maxTicks; tick++) {
    const sensors: Record<string, number> = {
      dist_front: 0,
      floor_light: 0,
      dist_left: 0.5,
      dist_right: 0.5,
      target_angle: 0,
    };

    const centerY =
      arena.mode === 'corridor' ? corridorCenterY(x) : arena.targetY + Math.sin(x / 95) * 18;
    const headingLookaheadY = Math.sin((angleDeg * Math.PI) / 180) * 55;

    // Desvio de obstáculos à frente
    let obstacleRepulsionY = 0;
    let frontObstacleProximity = 0;
    for (const obs of arena.obstacles) {
      const dx = obs.x - x;
      const dy = obs.y - y;
      const dist = Math.hypot(dx, dy);
      if (dx >= -8 && dx <= 75 && dist < 80) {
        frontObstacleProximity = Math.max(frontObstacleProximity, 1 - dist / 80);
        if (Math.abs(dy) < 42) {
          obstacleRepulsionY += dy < 0 ? 18 : -18;
        }
      }
    }

    const effectiveCenterY = centerY + obstacleRepulsionY;
    const offsetY = y + headingLookaheadY - effectiveCenterY;
    sensors.dist_left = Number(Math.max(0, Math.min(1, 0.5 - offsetY / 85)).toFixed(3));
    sensors.dist_right = Number(Math.max(0, Math.min(1, 0.5 + offsetY / 85)).toFixed(3));
    sensors.dist_front = Number(frontObstacleProximity.toFixed(3));
    sensors.floor_light = frontObstacleProximity > 0.35 ? 1 : 0;
    const desiredAngleDeg =
      (Math.atan2(effectiveCenterY - y, Math.max(25, arena.targetX - x)) * 180) / Math.PI;
    sensors.target_angle = Number(normalizeAngleDiffDeg(desiredAngleDeg, angleDeg).toFixed(3));

    const actions = forwardPass(topology, parameters, sensors, {
      useBias,
      outputActivation: activation,
    }).outputs;
    const walkOut = actions.walk ?? 1;
    const turnLeftOut = actions.turn_left ?? 0;
    const turnRightOut = actions.turn_right ?? 0;

    if (!steersCorrectly) {
      // Rede não treinada deriva (1° a 13° por tick, conforme a sua saída) e colide
      angleDeg += 7 + Math.max(-6, Math.min(6, (turnRightOut - turnLeftOut) * 6));
    } else {
      // A curva é proporcional à convicção da rede: redes mal treinadas viram pouco
      // e não conseguem desviar das armadilhas no caminho.
      angleDeg += Math.max(
        -MAX_TURN_DEG,
        Math.min(MAX_TURN_DEG, (turnRightOut - turnLeftOut) * TURN_GAIN),
      );
    }

    const rad = (angleDeg * Math.PI) / 180;
    const moveFactor = walkOut >= 0.25 ? 1 : 0.6;
    x += Math.cos(rad) * STEP_SPEED * moveFactor;
    y += Math.sin(rad) * STEP_SPEED * moveFactor;

    if (y < 28 || y > arena.height - 28) {
      outcome = 'collision';
      deathCause = 'arena_edge';
    } else if (
      arena.mode === 'corridor' &&
      Math.abs(y - corridorCenterY(x)) > CORRIDOR_HALF_WIDTH
    ) {
      outcome = 'collision';
      deathCause = 'corridor_wall';
    } else {
      for (const obs of arena.obstacles) {
        const hitX = Math.abs(x - obs.x) < obs.width / 2 + 8;
        const hitY = Math.abs(y - obs.y) < obs.height / 2 + 8;
        if (hitX && hitY) {
          outcome = 'collision';
          deathCause = hazardKind(obs, arena.mode);
          break;
        }
      }
    }
    if (outcome === 'collision') cumulativeReward -= 15;

    if (outcome !== 'collision' && x >= arena.targetX - 15) {
      outcome = 'success';
      cumulativeReward += 100;
    } else if (outcome !== 'collision') {
      cumulativeReward += 1;
    }

    frames.push({
      tick,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      angleDeg: Number(angleDeg.toFixed(2)),
      isJumping: false,
      jumpTicksLeft: 0,
      sensors,
      actions,
      doorOpen: outcome === 'success',
      cumulativeReward: Number(cumulativeReward.toFixed(2)),
      status:
        outcome === 'collision'
          ? 'collision'
          : outcome === 'success'
            ? 'success'
            : tick === arena.maxTicks
              ? 'timeout'
              : 'running',
    });

    if (outcome === 'collision' || outcome === 'success') break;
  }

  return buildResult(config, outcome, frames, cumulativeReward, deathCause);
}
