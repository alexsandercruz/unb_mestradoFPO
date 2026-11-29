import { test, expect } from '@playwright/test';

test.describe('NeuroBot E2E — Fase 1 (Primeiro passo com 4 obstáculos)', () => {
  test('mapa → conceito → falha registrada como trajetória de morte → treino → 3 estrelas → conceito da Fase 2', async ({
    page,
  }) => {
    await page.goto('/');

    // Mapa da missão: Fase 1 liberada, Fase 2 bloqueada e sem revelar seu conteúdo
    await expect(page.locator('h1.app-title')).toHaveText('NeuroBot');
    await expect(page.getByTestId('level-item-1')).toBeVisible();
    await expect(page.getByTestId('level-item-2')).toContainText('Bloqueada');
    await expect(page.getByTestId('level-item-2')).toContainText('???');

    // Tela de conceito antes da fase
    await page.getByTestId('play-level-1').click();
    await expect(page.getByTestId('briefing-screen')).toContainText('O neurônio artificial');
    await page.getByTestId('start-level-btn').click();

    // Primeira tentativa com pesos descalibrados: falha e vira trajetória de morte
    await page.getByTestId('speed-btn-4x').click();
    await page.getByTestId('run-arena-btn').click();
    await expect(page.getByTestId('arena-outcome-banner')).toContainText('Falha', {
      timeout: 15000,
    });
    await expect(page.getByTestId('ghost-legend-attempt-1')).toContainText('bateu numa caixa');

    // Treina a rede neural no Web Worker (TensorFlow.js) para calibrar peso e bias
    await page.getByTestId('train-start-btn').click();
    await expect(page.getByTestId('training-status-pill')).toContainText('Treino concluído', {
      timeout: 15000,
    });
    await expect(page.getByTestId('ghost-legend-training-0')).toBeVisible();

    // Executa o robô contra as 4 caixas
    await page.getByTestId('run-arena-btn').click();
    await expect(page.getByTestId('arena-outcome-banner')).toContainText('Desafio Superado', {
      timeout: 15000,
    });
    await expect(page.getByTestId('ghost-legend-attempt-2')).toContainText('chegou ao alvo');

    // 3 estrelas e tela de resultado
    await expect(page.getByTestId('total-stars-badge')).toContainText('3 / 15');
    await page.getByTestId('go-debrief-btn').click();
    await expect(page.getByTestId('debrief-stars')).toHaveText('★★★');

    // A próxima fase só abre passando pela tela de conceito
    await page.getByTestId('next-level-btn').click();
    await expect(page.getByTestId('briefing-screen')).toContainText('Bias e separação linear');
  });
});
