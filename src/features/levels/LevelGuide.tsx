import React from 'react';
import { getDictionary, Locale } from '../../i18n';
import { LevelDefinition } from './index';

export interface LevelGuideProps {
  locale: Locale;
  level: LevelDefinition;
  totalStars: number;
  onLoadIdealNetwork: (level: LevelDefinition) => void;
  onBackToMap: () => void;
  onReviewConcept: () => void;
}

/** Cabeçalho da fase em jogo: tutorial guiado e tabela de exemplos / recompensa. */
export function LevelGuide({
  locale,
  level,
  totalStars,
  onLoadIdealNetwork,
  onBackToMap,
  onReviewConcept,
}: LevelGuideProps): React.JSX.Element {
  const t = getDictionary(locale);

  return (
    <section className="levels-card" aria-labelledby="levels-heading" data-testid="play-screen">
      <div className="editor-header-row">
        <div>
          <h2 id="levels-heading">{level.title[locale]}</h2>
          <p className="editor-instructions">
            {level.challenge[locale]} — <em>{level.concept[locale]}</em>
          </p>
        </div>
        <div className="toolbar-actions">
          <span className="status-pill" data-testid="total-stars-badge">
            ★ {t.levels.totalStars.replace('{stars}', String(totalStars))}
          </span>
          <button
            type="button"
            className="secondary-btn"
            data-testid="back-to-map-btn"
            onClick={onBackToMap}
          >
            ◀ {t.flow.backToMap}
          </button>
          <button
            type="button"
            className="secondary-btn"
            data-testid="review-concept-btn"
            onClick={onReviewConcept}
          >
            📘 {t.flow.reviewConcept}
          </button>
        </div>
      </div>

      <div className="editor-bottom-grid">
        <div className="inspector-box" data-testid="guided-tutorial-box">
          <h3>{t.levels.tutorialHeading}</h3>
          <ol
            style={{
              paddingLeft: '1.2rem',
              display: 'grid',
              gap: '0.4rem',
              fontSize: '0.86rem',
            }}
          >
            {/* O último passo ("Conceito revelado") só aparece no resultado da fase */}
            {level.tutorial[locale].slice(0, -1).map((stepText, idx) => (
              <li key={idx}>{stepText}</li>
            ))}
          </ol>
          <div style={{ marginTop: '0.5rem' }}>
            <button
              type="button"
              className="primary-btn"
              data-testid="load-ideal-network-btn"
              onClick={() => onLoadIdealNetwork(level)}
            >
              ⚡ {t.levels.loadIdealBtn}
            </button>
          </div>
        </div>

        <div className="inspector-box" data-testid="level-dataset-box">
          <h3>{level.rewardRules ? t.levels.rewardHeading : t.levels.datasetHeading}</h3>
          {level.rewardRules && (
            <div className="telemetry-pills" style={{ marginBottom: '0.4rem' }}>
              <span className="uid-pill">+{level.rewardRules.reachGoal} 🏁</span>
              <span className="uid-pill">+{level.rewardRules.stepAlive} / tick</span>
              <span className="uid-pill">{level.rewardRules.collisionPenalty} 💥</span>
            </div>
          )}
          <table style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid #475569' }}>
                <th style={{ padding: '0.25rem' }}>
                  {t.levels.inputsCol} ({level.allowedInputs.join(', ')})
                </th>
                <th style={{ padding: '0.25rem' }}>
                  {t.levels.targetsCol} ({level.allowedOutputs.join(', ')})
                </th>
              </tr>
            </thead>
            <tbody>
              {level.dataset.map((row, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #1e293b' }}>
                  <td style={{ padding: '0.25rem' }}>[{row.inputs.join(', ')}]</td>
                  <td style={{ padding: '0.25rem' }}>[{row.targets.join(', ')}]</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
