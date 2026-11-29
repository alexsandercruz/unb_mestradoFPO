import { describe, it, expect } from 'vitest';
import { LEVELS, getIdealParametersForLevel } from '../features/levels';
import { NetworkParameters } from '../core/nn-core';
import { hazardKind, isGroundHazard, runSimulationEpisode } from '../core/simulation';

function play(levelNumber: number, parameters: NetworkParameters) {
  const level = LEVELS[levelNumber - 1];
  return runSimulationEpisode({
    seed: 42,
    tickRateHz: 30,
    topology: level.idealTopology,
    parameters,
    activation: level.defaultActivation,
    useBias: true,
    arena: level.arena,
  });
}

describe('Fases longas com armadilhas variadas', () => {
  it('cada fase é longa (≥ 2500px, câmera lateral) e tem pelo menos 3 tipos de armadilha', () => {
    for (const level of LEVELS) {
      expect(level.arena.width, level.id).toBeGreaterThanOrEqual(2500);
      const kinds = new Set(level.arena.obstacles.map((o) => hazardKind(o, level.arena.mode)));
      expect(kinds.size, `${level.id}: ${[...kinds].join(',')}`).toBeGreaterThanOrEqual(3);
      // a rede de referência chega ao fim dentro do tempo
      expect(play(level.levelNumber, getIdealParametersForLevel(level.levelNumber)).outcome).toBe(
        'success',
      );
    }
  });

  it('estações lógicas seguem a tabela-verdade: muro/buraco/espinho = pular, laser = não pular', () => {
    for (const n of [2, 4]) {
      const level = LEVELS[n - 1];
      const stations = level.arena.obstacles.filter((o) => o.station);
      expect(stations.length).toBeGreaterThanOrEqual(10);
      const combos = new Set(stations.map((s) => s.station!.join('')));
      expect(combos.size, 'todas as 4 combinações aparecem').toBe(4);
      for (const st of stations) {
        const row = level.dataset.find((r) => r.inputs.join('') === st.station!.join(''))!;
        const mustJump = row.targets[0] === 1;
        expect(isGroundHazard(st, level.arena.mode), st.id).toBe(mustJump);
        if (!mustJump) expect(hazardKind(st, level.arena.mode)).toBe('ceiling');
      }
    }
  });

  it('Fase 1: cada erro de calibração morre numa armadilha diferente', () => {
    const neverJump = play(1, { linkWeights: { 'dist_front->jump': 0 }, biases: { jump: -1 } });
    const alwaysJump = play(1, { linkWeights: { 'dist_front->jump': 0 }, biases: { jump: 1 } });
    const lateJump = play(1, { linkWeights: { 'dist_front->jump': 4 }, biases: { jump: -2.4 } });
    expect(neverJump.deathCause).toBe('box');
    expect(alwaysJump.outcome).toBe('collision');
    expect(lateJump.outcome).toBe('collision');
    const deathX = [neverJump, alwaysJump, lateJump].map((e) => e.frames[e.frames.length - 1].x);
    expect(new Set(deathX).size).toBe(3);
  });

  it('Fase 2: uma porta E (AND) morre no muro; pular com 00 morre no laser do teto', () => {
    const andGate = play(2, {
      linkWeights: { 'dist_front->jump': 4.5, 'floor_light->jump': 4.5 },
      biases: { jump: -7 },
    });
    expect(andGate.deathCause).toBe('wall');
    // mini-arena começando por uma estação 00 (laser no teto)
    const level = LEVELS[1];
    const ceilingFirst = runSimulationEpisode({
      seed: 42,
      tickRateHz: 30,
      topology: level.idealTopology,
      parameters: {
        linkWeights: { 'dist_front->jump': -4.5, 'floor_light->jump': -4.5 },
        biases: { jump: 2 },
      },
      activation: level.defaultActivation,
      useBias: true,
      arena: {
        ...level.arena,
        obstacles: [
          { id: 's', kind: 'ceiling', x: 300, y: 0, width: 70, height: 128, station: [0, 0] },
        ],
      },
    });
    expect(ceilingFirst.deathCause).toBe('ceiling');
  });
});
