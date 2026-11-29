import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  GhostConfig,
  GhostRun,
  MAX_ATTEMPT_GHOSTS,
  appendAttemptGhost,
  appendTrainingGhost,
  diffConfigs,
  isTrainingCheckpoint,
} from '../core/ghosts';
import { runSimulationEpisode } from '../core/simulation';
import {
  getLevelByNumber,
  getUntunedParametersForLevel,
  getIdealParametersForLevel,
} from '../features/levels';
import { NetworkParameters } from '../core/nn-core';
import { ArenaView } from '../features/arena/ArenaView';
import { useGameStore } from '../store/useGameStore';

const level1 = getLevelByNumber(1);
const level3 = getLevelByNumber(3);

function configFor(levelNumber: number, parameters: NetworkParameters): GhostConfig {
  const level = getLevelByNumber(levelNumber);
  return {
    topology: level.idealTopology,
    parameters,
    activation: level.defaultActivation,
    useBias: true,
  };
}

function episodeFor(config: GhostConfig, levelNumber: number) {
  return runSimulationEpisode({
    seed: 42,
    tickRateHz: 30,
    ...config,
    arena: getLevelByNumber(levelNumber).arena,
  });
}

describe('Trajetórias de morte (estilo Super Meat Boy)', () => {
  beforeEach(() => {
    useGameStore.setState({
      activeLevelId: 1,
      unlockedUpToLevel: 1,
      ghostsByLevel: {},
    });
  });

  it('registra o que mudou entre uma tentativa e a seguinte', () => {
    const untuned = configFor(1, getUntunedParametersForLevel(1));
    const tuned = configFor(1, getIdealParametersForLevel(1));

    let ghosts: GhostRun[] = [];
    ghosts = appendAttemptGhost(ghosts, episodeFor(untuned, 1), level1.arena, untuned);
    ghosts = appendAttemptGhost(ghosts, episodeFor(tuned, 1), level1.arena, tuned);

    expect(ghosts.map((g) => g.attempt)).toEqual([1, 2]);
    expect(ghosts[0].outcome).toBe('collision');
    expect(ghosts[0].changes).toEqual([]);
    expect(ghosts[1].outcome).toBe('success');
    expect(ghosts[1].progress).toBe(1);
    expect(ghosts[1].changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'weight', key: 'dist_front->jump', to: 2.6 }),
      ]),
    );
  });

  it('detecta mudanças estruturais e de ativação', () => {
    const base = configFor(1, getUntunedParametersForLevel(1));
    const changed: GhostConfig = { ...base, activation: 'sigmoid', useBias: false };
    expect(diffConfigs(base, changed)).toEqual([
      { kind: 'activation', from: 'step', to: 'sigmoid' },
      { kind: 'useBias', to: false },
    ]);
  });

  it('mantém no máximo as últimas tentativas', () => {
    const cfg = configFor(1, getUntunedParametersForLevel(1));
    const ep = episodeFor(cfg, 1);
    let ghosts: GhostRun[] = [];
    for (let i = 0; i < MAX_ATTEMPT_GHOSTS + 3; i++) {
      ghosts = appendAttemptGhost(ghosts, ep, level1.arena, cfg);
    }
    expect(ghosts).toHaveLength(MAX_ATTEMPT_GHOSTS);
    expect(ghosts[ghosts.length - 1].attempt).toBe(MAX_ATTEMPT_GHOSTS + 3);
  });

  it('agrupa épocas consecutivas com a mesma trajetória', () => {
    const cfg = configFor(1, getUntunedParametersForLevel(1));
    const ep = episodeFor(cfg, 1);
    let ghosts: GhostRun[] = [];
    ghosts = appendTrainingGhost(ghosts, 0, undefined, ep, level1.arena, cfg);
    ghosts = appendTrainingGhost(ghosts, 1, 0.4, ep, level1.arena, cfg);
    ghosts = appendTrainingGhost(ghosts, 2, 0.3, ep, level1.arena, cfg);
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0].epoch).toBe(0);
    expect(ghosts[0].epochTo).toBe(2);
    expect(isTrainingCheckpoint(5)).toBe(true);
    expect(isTrainingCheckpoint(6)).toBe(false);
  });

  it('configurações descalibradas diferentes falham em pontos diferentes do corredor', () => {
    const a = configFor(3, getUntunedParametersForLevel(3));
    const turnLeftHeavy: NetworkParameters = {
      linkWeights: { ...a.parameters.linkWeights },
      biases: { ...a.parameters.biases, turn_left: 2.5, turn_right: -2.5 },
    };
    const b = configFor(3, turnLeftHeavy);
    const epA = episodeFor(a, 3);
    const epB = episodeFor(b, 3);
    expect(epA.outcome).not.toBe('success');
    expect(epB.outcome).not.toBe('success');
    expect(epA.finalTick).not.toBe(epB.finalTick);
    expect(level3.arena.mode).toBe('corridor');
  });

  it('o store gera retratos do treino e o ArenaView desenha e lista as trajetórias', () => {
    const store = useGameStore.getState();
    store.startTrainingGhosts(getUntunedParametersForLevel(1));
    useGameStore.getState().recordTrainingGhost(50, getIdealParametersForLevel(1), 0.01);
    const ghosts = useGameStore.getState().ghostsByLevel[level1.id];
    expect(ghosts.map((g) => [g.epoch, g.outcome])).toEqual([
      [0, 'collision'],
      [50, 'success'],
    ]);

    render(
      <ArenaView
        locale="pt-BR"
        topology={level1.idealTopology}
        parameters={getIdealParametersForLevel(1)}
        activation="step"
        useBias
        arenaMap={level1.arena}
        ghosts={ghosts}
      />,
    );
    expect(screen.getByTestId('ghost-trail-training-0')).toBeInTheDocument();
    expect(screen.getByTestId('ghost-legend-training-50')).toHaveTextContent('Época 50');
    expect(screen.getByTestId('ghost-legend-training-0')).toHaveTextContent('bateu numa caixa');

    fireEvent.click(screen.getByTestId('ghost-filter-attempt'));
    expect(screen.getByTestId('ghost-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('ghost-filter-all'));
    fireEvent.click(screen.getByTestId('ghost-play-all-btn'));
    expect(screen.getByTestId('ghost-play-all-btn')).toHaveTextContent('Parar');
  });
});
