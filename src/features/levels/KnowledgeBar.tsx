import React, { useState } from 'react';
import { getDictionary, Locale } from '../../i18n';

export interface KnowledgeBarProps {
  locale: Locale;
  /** maior fase liberada: itens do glossário de fases futuras ficam ocultos */
  unlockedUpTo: number;
  /** o Quiz Final só é liberado após concluir a Fase 5 */
  quizUnlocked: boolean;
  initiallyOpenQuiz?: boolean;
}

/**
 * Glossário (RF-10) e Quiz Final. O glossário revela apenas os conceitos das fases
 * já alcançadas, para que o jogador não "espie" o conteúdo das fases seguintes.
 */
export function KnowledgeBar({
  locale,
  unlockedUpTo,
  quizUnlocked,
  initiallyOpenQuiz = false,
}: KnowledgeBarProps): React.JSX.Element {
  const t = getDictionary(locale);
  const [showGlossary, setShowGlossary] = useState(false);
  const [showQuiz, setShowQuiz] = useState(initiallyOpenQuiz && quizUnlocked);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const quizScore = t.levels.quizQuestions.reduce((acc, q, idx) => {
    return acc + (quizAnswers[idx] === q.correct ? 1 : 0);
  }, 0);

  return (
    <div className="knowledge-bar">
      <div className="toolbar-actions">
        <button
          type="button"
          className="secondary-btn"
          data-testid="open-glossary-btn"
          aria-expanded={showGlossary}
          onClick={() => setShowGlossary((v) => !v)}
        >
          📖 {t.levels.glossaryBtn}
        </button>
        <button
          type="button"
          className="secondary-btn"
          data-testid="open-quiz-btn"
          disabled={!quizUnlocked}
          aria-expanded={showQuiz}
          onClick={() => setShowQuiz((v) => !v)}
        >
          🎓 {quizUnlocked ? t.levels.quizBtn : `🔒 ${t.flow.quizLocked}`}
        </button>
      </div>

      {showGlossary && (
        <div className="inspector-box" data-testid="glossary-modal">
          <h3>{t.levels.glossaryTitle}</h3>
          <div style={{ display: 'grid', gap: '0.55rem', fontSize: '0.86rem' }}>
            {t.levels.glossaryItems.map((item, idx) => {
              const revealAt = idx + 1;
              return revealAt <= unlockedUpTo ? (
                <div key={idx}>
                  <strong>{item.term}:</strong> {item.def}
                </div>
              ) : (
                <div key={idx} className="locked-text" data-testid={`glossary-locked-${idx}`}>
                  🔒 {t.flow.glossaryLocked.replace('{n}', String(revealAt))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showQuiz && quizUnlocked && (
        <div className="inspector-box" data-testid="final-quiz-modal">
          <div className="editor-header-row">
            <h3>{t.levels.quizTitle}</h3>
            <span className="status-pill" data-testid="quiz-score-badge">
              {t.levels.quizScore.replace('{score}', String(quizScore))}
            </span>
          </div>
          <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.86rem' }}>
            {t.levels.quizQuestions.map((qItem, qIdx) => (
              <div key={qIdx} style={{ display: 'grid', gap: '0.3rem' }}>
                <strong>{qItem.q}</strong>
                {qItem.options.map((opt, oIdx) => (
                  <label key={oIdx} style={{ display: 'flex', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name={`quiz-q-${qIdx}`}
                      checked={quizAnswers[qIdx] === oIdx}
                      data-testid={`quiz-q${qIdx}-opt${oIdx}`}
                      onChange={() =>
                        setQuizAnswers((prev) => ({
                          ...prev,
                          [qIdx]: oIdx,
                        }))
                      }
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
