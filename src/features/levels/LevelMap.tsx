import React from 'react';
import { getDictionary, Locale } from '../../i18n';
import { LEVELS } from './index';
import { renderStars } from './stars';

export interface LevelMapProps {
  locale: Locale;
  unlockedUpTo: number;
  starsByLevel: Record<string, 0 | 1 | 2 | 3>;
  onOpenLevel: (levelNumber: number) => void;
}

/**
 * Mapa da missão: fases bloqueadas aparecem apenas como "???" — sem título,
 * desafio ou conceito — para que o jogador não espie as fases avançadas.
 */
export function LevelMap({
  locale,
  unlockedUpTo,
  starsByLevel,
  onOpenLevel,
}: LevelMapProps): React.JSX.Element {
  const t = getDictionary(locale);
  const totalStars = Object.values(starsByLevel).reduce<number>((acc, s) => acc + s, 0);

  return (
    <section className="levels-card" aria-labelledby="levels-heading">
      <div className="editor-header-row">
        <div>
          <h2 id="levels-heading">{t.flow.mapHeading}</h2>
          <p className="editor-instructions">{t.flow.mapIntro}</p>
        </div>
        <span className="status-pill" data-testid="total-stars-badge">
          ★ {t.levels.totalStars.replace('{stars}', String(totalStars))}
        </span>
      </div>

      <ol className="level-map">
        {LEVELS.map((lvl) => {
          const isUnlocked = lvl.levelNumber <= unlockedUpTo;
          const stars = starsByLevel[lvl.id] ?? 0;

          if (!isUnlocked) {
            return (
              <li
                key={lvl.id}
                className="level-node locked"
                data-testid={`level-item-${lvl.levelNumber}`}
                aria-label={t.flow.lockedTitle.replace('{n}', String(lvl.levelNumber))}
              >
                <span className="level-node-number" aria-hidden="true">
                  🔒
                </span>
                <div className="level-node-body">
                  <strong>{t.flow.lockedTitle.replace('{n}', String(lvl.levelNumber))}</strong>
                  <span className="editor-instructions">
                    {t.flow.lockedHint.replace('{prev}', String(lvl.levelNumber - 1))}
                  </span>
                  <span className="emulator-badge">🔒 {t.levels.locked}</span>
                </div>
              </li>
            );
          }

          return (
            <li
              key={lvl.id}
              className={`level-node ${stars > 0 ? 'cleared' : 'current'}`}
              data-testid={`level-item-${lvl.levelNumber}`}
            >
              <span className="level-node-number" aria-hidden="true">
                {lvl.levelNumber}
              </span>
              <div className="level-node-body">
                <strong>{lvl.title[locale]}</strong>
                <span className="editor-instructions">{lvl.challenge[locale]}</span>
                <span className="uid-pill" data-testid={`level-stars-${lvl.levelNumber}`}>
                  {renderStars(stars)}
                </span>
                <span className="emulator-badge">{t.levels.unlocked}</span>
                <button
                  type="button"
                  className={stars > 0 ? 'secondary-btn' : 'primary-btn'}
                  data-testid={`play-level-${lvl.levelNumber}`}
                  onClick={() => onOpenLevel(lvl.levelNumber)}
                >
                  ▶ {stars > 0 ? t.flow.replayBtn : t.flow.playBtn}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
