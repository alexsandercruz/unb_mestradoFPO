import { describe, it, expect } from 'vitest';
import { isLossPlateau, LossPoint } from '../features/params';
import { runBackpropEpoch } from '../core/nn-core/tfAdapter';
import { NetworkParameters, initializeNetworkParameters } from '../core/nn-core';
import { runSimulationEpisode } from '../core/simulation';
import { getLevelByNumber, getUntunedParametersForLevel } from '../features/levels';

const flat = (n: number, loss: number): LossPoint[] =>
  Array.from({ length: n }, (_, i) => ({ epoch: i + 1, loss }));

function trainLevel4(start: NetworkParameters, epochs = 180) {
  const level = getLevelByNumber(4);
  let params = start;
  let loss = 1;
  const momentum = { vWeights: {}, vBiases: {} };
  for (let e = 0; e < epochs; e++) {
    const r = runBackpropEpoch(
      level.idealTopology,
      params,
      level.dataset,
      {
        learningRate: 0.3,
        epochs,
        activation: level.defaultActivation,
        useBias: true,
        weightInit: 'deterministic',
        seed: 42,
      },
      momentum,
    );
    params = r.nextParams;
    loss = r.loss;
  }
  const outcome = runSimulationEpisode({
    seed: 42,
    tickRateHz: 30,
    topology: level.idealTopology,
    parameters: params,
    activation: level.defaultActivation,
    useBias: true,
    arena: level.arena,
  }).outcome;
  return { loss, outcome };
}

describe('Treino empacado (correção da Fase 4)', () => {
  it('detecta loss parada acima da meta e ignora treino que já atingiu a meta', () => {
    expect(isLossPlateau(flat(80, 0.13), 0.05, false)).toBe(true);
    expect(isLossPlateau(flat(30, 0.13), 0.05, false)).toBe(false); // ainda cedo
    expect(isLossPlateau(flat(10, 0.13), 0.05, true)).toBe(true); // terminou acima da meta
    expect(isLossPlateau(flat(80, 0.01), 0.05, true)).toBe(false);
    const falling = Array.from({ length: 80 }, (_, i) => ({ epoch: i + 1, loss: 0.3 - i * 0.003 }));
    expect(isLossPlateau(falling, 0.05, false)).toBe(false);
  });

  it('Fase 4: os pesos iniciais da fase empacam; sortear pesos novos e treinar passa a fase', () => {
    const level = getLevelByNumber(4);
    const stuck = trainLevel4(getUntunedParametersForLevel(4));
    expect(stuck.loss).toBeGreaterThan(level.targetLoss);
    expect(stuck.outcome).not.toBe('success');

    const fresh = trainLevel4(
      initializeNetworkParameters(level.idealTopology, 'deterministic', 42),
    );
    expect(fresh.loss).toBeLessThan(level.targetLoss);
    expect(fresh.outcome).toBe('success');
  });
});
