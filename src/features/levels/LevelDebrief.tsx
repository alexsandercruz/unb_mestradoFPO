import React from 'react';
import { getDictionary, Locale } from '../../i18n';
import type { LevelCompletionSummary } from '../../store/useGameStore';
import { LevelDefinition } from './index';
import { renderStars } from './stars';

export interface LevelDebriefProps {
  locale: Locale;
  level: LevelDefinition;
  summary: LevelCompletionSummary | null;
  trajectoriesCount: number;
  isLastLevel: boolean;
  onNext: () => void;
  onImprove: () => void;
  onBackToMap: () => void;
}

/** Tela de resultado: estrelas, critérios, conceito revelado e acesso à próxima fase. */
export function LevelDebrief({
  locale,
  level,
  summary,
  trajectoriesCount,
  isLastLevel,
  onNext,
  onImprove,
  onBackToMap,
}: LevelDebriefProps): React.JSX.Element {
  const t = getDictionary(locale);
  const tutorial = level.tutorial[locale];
  const conceptLine = tutorial[tutorial.length - 1] ?? '';
  const stars = summary?.stars ?? 0;
  const lossOk = summary ? summary.finalLoss <= summary.targetLoss : false;
  const neuronsOk = summary ? summary.neuronsUsed <= summary.idealNeurons : false;

  return (
    <section
      className="briefing-card"
      aria-labelledby="debrief-heading"
      data-testid="debrief-screen"
    >
      <p className="briefing-kicker">{level.title[locale]}</p>
      <h2 id="debrief-heading">{t.flow.debriefTitle.replace('{n}', String(level.levelNumber))}</h2>
      <p className="debrief-stars" data-testid="debrief-stars" aria-label={`${stars} / 3`}>
        {renderStars(stars)}
      </p>

      {summary && (
        <ul className="debrief-criteria">
          <li className="ok">✓ {t.flow.criteriaArena}</li>
          <li className={lossOk ? 'ok' : 'miss'}>
            {lossOk ? '✓' : '✗'}{' '}
            {t.flow.criteriaLoss
              .replace('{loss}', summary.finalLoss.toFixed(4))
              .replace('{target}', summary.targetLoss.toFixed(2))}
          </li>
          <li className={neuronsOk ? 'ok' : 'miss'}>
            {neuronsOk ? '✓' : '✗'}{' '}
            {t.flow.criteriaNeurons
              .replace('{used}', String(summary.neuronsUsed))
              .replace('{ideal}', String(summary.idealNeurons))}
          </li>
        </ul>
      )}

      <div className="briefing-key">
        <h3>🔓 {t.flow.conceptUnlocked}</h3>
        <p data-testid="debrief-concept">{conceptLine.replace(/^[^:—]+[:—]\s*/, '')}</p>
      </div>

      <p className="editor-instructions">
        {t.flow.attemptsSummary.replace('{count}', String(trajectoriesCount))}
      </p>
      {isLastLevel && <p className="status-pill">{t.flow.allDone}</p>}

      <div className="toolbar-actions briefing-actions">
        <button
          type="button"
          className="secondary-btn"
          data-testid="debrief-map-btn"
          onClick={onBackToMap}
        >
          ◀ {t.flow.backToMap}
        </button>
        {stars < 3 && (
          <button
            type="button"
            className="secondary-btn"
            data-testid="debrief-improve-btn"
            onClick={onImprove}
          >
            ↻ {t.flow.improveStars}
          </button>
        )}
        {!isLastLevel && (
          <button
            type="button"
            className="primary-btn"
            data-testid="next-level-btn"
            onClick={onNext}
          >
            {t.flow.nextLevel.replace('{n}', String(level.levelNumber + 1))} ▶
          </button>
        )}
      </div>
    </section>
  );
}
