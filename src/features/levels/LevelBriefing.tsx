import React from 'react';
import { getDictionary, Locale } from '../../i18n';
import { getLevelBriefing } from '../../levels/briefings';
import { LevelDefinition } from './index';

export interface LevelBriefingProps {
  locale: Locale;
  level: LevelDefinition;
  onStart: () => void;
  onBack: () => void;
}

/** Tela de conceito entre fases: o que é preciso saber para superar o próximo obstáculo. */
export function LevelBriefing({
  locale,
  level,
  onStart,
  onBack,
}: LevelBriefingProps): React.JSX.Element {
  const t = getDictionary(locale);
  const briefing = getLevelBriefing(level.levelNumber, locale);

  return (
    <section
      className="briefing-card"
      aria-labelledby="briefing-heading"
      data-testid="briefing-screen"
    >
      <p className="briefing-kicker">
        {t.flow.briefingKicker.replace('{n}', String(level.levelNumber))}
      </p>
      <h2 id="briefing-heading">{briefing.conceptTitle}</h2>

      <div className="briefing-key">
        <h3>🧠 {t.flow.keyIdea}</h3>
        <p>{briefing.keyIdea}</p>
        <code className="briefing-formula">{briefing.formula}</code>
      </div>

      {briefing.paragraphs.map((p, idx) => (
        <p key={idx} className="briefing-paragraph">
          {p}
        </p>
      ))}

      <div className="editor-bottom-grid">
        <div className="inspector-box">
          <h3>🔎 {t.flow.whatsNew}</h3>
          <p>{briefing.whatsNew}</p>
        </div>
        <div className="inspector-box">
          <h3>💡 {t.flow.tip}</h3>
          <p>{briefing.tip}</p>
        </div>
      </div>

      <div className="toolbar-actions briefing-actions">
        <button
          type="button"
          className="secondary-btn"
          data-testid="briefing-back-btn"
          onClick={onBack}
        >
          ◀ {t.flow.backToMap}
        </button>
        <button
          type="button"
          className="primary-btn"
          data-testid="start-level-btn"
          onClick={onStart}
        >
          {t.flow.startLevel} ▶
        </button>
      </div>
    </section>
  );
}
