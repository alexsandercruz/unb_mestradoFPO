import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { useGameStore } from '../store/useGameStore';
import { getLevelByNumber } from '../features/levels';

describe('Fluxo em fases — telas separadas, sem espiar fases bloqueadas', () => {
  beforeEach(() => {
    useGameStore.setState({
      locale: 'pt-BR',
      activeLevelId: 1,
      unlockedUpToLevel: 1,
      starsByLevel: {},
      screen: 'map',
      lastCompletion: null,
      ghostsByLevel: {},
    });
  });

  it('esconde título, desafio e conceito das fases bloqueadas no mapa', () => {
    render(<App />);
    const locked = screen.getByTestId('level-item-4');
    expect(locked).toHaveTextContent('Fase 4 — ???');
    expect(locked).toHaveTextContent('Bloqueada');
    expect(locked).not.toHaveTextContent(getLevelByNumber(4).title['pt-BR']);
    expect(screen.queryByText(/XOR/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('play-level-2')).not.toBeInTheDocument();
    // a arena e o editor não aparecem no mapa
    expect(screen.queryByTestId('run-arena-btn')).not.toBeInTheDocument();
  });

  it('ignora tentativas de abrir uma fase bloqueada', async () => {
    render(<App />);
    await act(async () => {
      await useGameStore.getState().openLevel(3);
      await useGameStore.getState().setActiveLevelId(3);
    });
    expect(useGameStore.getState().activeLevelId).toBe(1);
    expect(useGameStore.getState().screen).toBe('map');
  });

  it('passa por mapa → conceito → fase → resultado → conceito da fase seguinte', async () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('play-level-1'));
    expect(await screen.findByTestId('briefing-screen')).toHaveTextContent('O neurônio artificial');
    expect(screen.queryByTestId('run-arena-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('start-level-btn'));
    expect(screen.getByTestId('play-screen')).toBeInTheDocument();
    expect(screen.getByTestId('run-arena-btn')).toBeInTheDocument();
    // o "Conceito revelado" fica para a tela de resultado
    expect(screen.getByTestId('guided-tutorial-box')).not.toHaveTextContent('Conceito revelado');

    await act(async () => {
      await useGameStore.getState().recordLevelCompletion(true, 0.01);
    });
    expect(screen.getByTestId('level-complete-banner')).toHaveTextContent('★★★');

    fireEvent.click(screen.getByTestId('go-debrief-btn'));
    expect(screen.getByTestId('debrief-screen')).toBeInTheDocument();
    expect(screen.getByTestId('debrief-stars')).toHaveTextContent('★★★');
    expect(screen.getByTestId('debrief-concept')).toHaveTextContent(/Perceptron/);

    fireEvent.click(screen.getByTestId('next-level-btn'));
    expect(await screen.findByTestId('briefing-screen')).toHaveTextContent(
      'Bias e separação linear',
    );
    expect(useGameStore.getState().activeLevelId).toBe(2);
  });

  it('revela no glossário apenas os conceitos das fases já alcançadas', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('open-glossary-btn'));
    expect(screen.getByTestId('glossary-modal')).toHaveTextContent('Perceptron');
    expect(screen.getByTestId('glossary-locked-4')).toBeInTheDocument();
    expect(screen.getByTestId('glossary-modal')).not.toHaveTextContent('Reforço');
  });
});
