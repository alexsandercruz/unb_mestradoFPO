import React, { useEffect, useState } from 'react';
import { getDictionary, Locale } from './i18n';
import { useGameStore } from './store/useGameStore';
import { NeuronEditor } from './features/editor/NeuronEditor';
import { ParamsPanel } from './features/params/ParamsPanel';
import { ArenaView } from './features/arena/ArenaView';
import {
  KnowledgeBar,
  LEVELS,
  LevelBriefing,
  LevelDebrief,
  LevelGuide,
  LevelMap,
  getLevelByNumber,
} from './features/levels/LevelsPanelWrapper';
import { renderStars } from './features/levels/stars';
import { getAnalyticsEvents, trackAnalyticsEvent } from './services/firebase';

const LGPD_ACK_KEY = 'neurobot_lgpd_ack_v1';

export function App(): React.JSX.Element {
  const {
    screen,
    lastCompletion,
    ghostsByLevel,
    openLevel,
    startPlaying,
    openDebrief,
    goToMap,
    recordAttemptGhost,
    startTrainingGhosts,
    recordTrainingGhost,
    clearGhosts,
    locale,
    activeLevelId,
    unlockedUpToLevel,
    starsByLevel,
    topology,
    parameters,
    learningRate,
    epochs,
    activation,
    weightInit,
    useBias,
    setLocale,
    loadIdealNetworkForLevel,
    recordLevelCompletion,
    setLastTrainingLoss,
    setTopology,
    setParameters,
    setLearningRate,
    setEpochs,
    setActivation,
    setWeightInit,
    setUseBias,
  } = useGameStore();
  const t = getDictionary(locale);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [lgpdAccepted, setLgpdAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LGPD_ACK_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [analyticsCount, setAnalyticsCount] = useState<number>(() => getAnalyticsEvents().length);

  useEffect(() => {
    if (getAnalyticsEvents().length === 0) {
      trackAnalyticsEvent('level_start', { levelId: '01-first-step', levelNumber: 1 });
      setAnalyticsCount(getAnalyticsEvents().length);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleAcceptLgpd = () => {
    setLgpdAccepted(true);
    try {
      localStorage.setItem(LGPD_ACK_KEY, 'true');
    } catch {
      // ignore
    }
  };

  // Cada troca de tela começa do topo (telas separadas, sem rolar até a fase seguinte)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom')) return;
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  }, [screen, activeLevelId]);

  const activeLevel = getLevelByNumber(activeLevelId);
  const totalStars = Object.values(starsByLevel).reduce<number>((acc, s) => acc + s, 0);
  const lastLevel = LEVELS[LEVELS.length - 1];
  const quizUnlocked = (starsByLevel[lastLevel.id] ?? 0) > 0;
  const ghosts = ghostsByLevel[activeLevel.id] ?? [];
  const levelJustCleared =
    lastCompletion !== null &&
    lastCompletion.levelNumber === activeLevelId &&
    lastCompletion.stars > 0;
  const refreshAnalytics = () => setAnalyticsCount(getAnalyticsEvents().length);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link" data-testid="skip-link">
        {t.polish.skipToContent}
      </a>

      <header className="app-header">
        <div className="brand-badge">
          <div className="brand-icon" aria-hidden="true">
            NB
          </div>
          <div>
            <h1 className="app-title">{t.app.title}</h1>
            <p className="app-subtitle">{t.app.subtitle}</p>
          </div>
        </div>

        <div className="header-controls">
          <span className="emulator-badge" data-testid="pwa-status-badge">
            {isOnline ? t.polish.pwaReady : t.polish.pwaOfflineMode}
          </span>

          <div className="locale-switcher">
            <label htmlFor="locale-select">{t.app.languageLabel}:</label>
            <select
              id="locale-select"
              className="locale-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
            >
              <option value="pt-BR">{t.app.LocalePt}</option>
              <option value="en">{t.app.LocaleEn}</option>
            </select>
          </div>
        </div>
      </header>

      <main id="main-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {screen === 'map' && (
          <>
            <section className="hero-card" aria-labelledby="hero-description">
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="status-pill">{t.app.statusReady}</span>
                <span className="emulator-badge" data-testid="wcag-badge">
                  {t.polish.wcagBadge}
                </span>
                <span className="emulator-badge" data-testid="analytics-badge">
                  {t.polish.analyticsTitle.replace('{count}', String(analyticsCount))}
                </span>
              </div>
              <p id="hero-description">{t.app.description}</p>
              <div className="steps-grid">
                <div className="step-card">{t.steps.build}</div>
                <div className="step-card">{t.steps.tune}</div>
                <div className="step-card">{t.steps.train}</div>
                <div className="step-card">{t.steps.test}</div>
              </div>
            </section>

            <LevelMap
              locale={locale}
              unlockedUpTo={unlockedUpToLevel}
              starsByLevel={starsByLevel}
              onOpenLevel={(id) => {
                void openLevel(id).then(refreshAnalytics);
              }}
            />

            <KnowledgeBar
              locale={locale}
              unlockedUpTo={unlockedUpToLevel}
              quizUnlocked={quizUnlocked}
            />
          </>
        )}

        {screen === 'briefing' && (
          <LevelBriefing
            locale={locale}
            level={activeLevel}
            onStart={startPlaying}
            onBack={goToMap}
          />
        )}

        {screen === 'play' && (
          <>
            <LevelGuide
              locale={locale}
              level={activeLevel}
              totalStars={totalStars}
              onLoadIdealNetwork={loadIdealNetworkForLevel}
              onBackToMap={goToMap}
              onReviewConcept={() => void openLevel(activeLevelId)}
            />

            <KnowledgeBar
              locale={locale}
              unlockedUpTo={unlockedUpToLevel}
              quizUnlocked={quizUnlocked}
            />

            <NeuronEditor
              locale={locale}
              topology={topology}
              parameters={parameters}
              activation={activation}
              useBias={useBias}
              limits={{
                allowedInputs: activeLevel.allowedInputs,
                allowedOutputs: activeLevel.allowedOutputs,
                maxHiddenLayers: Math.max(1, activeLevel.maxHiddenLayers),
                maxHiddenNeurons: Math.max(2, activeLevel.maxHiddenNeurons),
              }}
              onChangeTopology={setTopology}
            />

            <ParamsPanel
              locale={locale}
              topology={topology}
              parameters={parameters}
              learningRate={learningRate}
              epochs={epochs}
              activation={activation}
              weightInit={weightInit}
              useBias={useBias}
              dataset={activeLevel.dataset}
              targetLoss={activeLevel.targetLoss}
              allowManualWeights={activeLevelId <= 2}
              isReinforcementLevel={activeLevelId === 5}
              onChangeLearningRate={setLearningRate}
              onChangeEpochs={setEpochs}
              onChangeActivation={setActivation}
              onChangeWeightInit={setWeightInit}
              onChangeUseBias={setUseBias}
              onChangeParameters={setParameters}
              onTrainingMetricUpdate={(_ep, loss) => {
                setLastTrainingLoss(loss);
                refreshAnalytics();
              }}
              onHintOpen={refreshAnalytics}
              onTrainingStart={startTrainingGhosts}
              onTrainingSnapshot={recordTrainingGhost}
            />

            <ArenaView
              key={activeLevel.id}
              locale={locale}
              seed={42}
              topology={topology}
              parameters={parameters}
              activation={activation}
              useBias={useBias}
              arenaMap={activeLevel.arena}
              ghosts={ghosts}
              onClearGhosts={clearGhosts}
              onEpisodeComplete={(res) => {
                recordAttemptGhost(res);
                void recordLevelCompletion(res.outcome === 'success').then(refreshAnalytics);
              }}
            />

            {levelJustCleared && (
              <div className="level-complete-banner" role="status" data-testid="level-complete-banner">
                <strong>
                  ✅ {t.flow.levelCompleteBanner.replace('{stars}', renderStars(lastCompletion.stars))}
                </strong>
                <button
                  type="button"
                  className="primary-btn"
                  data-testid="go-debrief-btn"
                  onClick={openDebrief}
                >
                  {t.flow.goDebrief} ▶
                </button>
              </div>
            )}
          </>
        )}

        {screen === 'debrief' && (
          <LevelDebrief
            locale={locale}
            level={activeLevel}
            summary={lastCompletion}
            trajectoriesCount={ghosts.length}
            isLastLevel={activeLevelId >= LEVELS.length}
            onNext={() => {
              void openLevel(activeLevelId + 1).then(refreshAnalytics);
            }}
            onImprove={startPlaying}
            onBackToMap={goToMap}
          />
        )}
      </main>

      <footer className="lgpd-footer" data-testid="lgpd-banner" role="contentinfo">
        <div className="lgpd-content">
          <strong>🛡️ {t.polish.lgpdTitle}:</strong> <span>{t.polish.lgpdText}</span>
        </div>
        {!lgpdAccepted && (
          <button
            type="button"
            className="secondary-btn"
            data-testid="lgpd-accept-btn"
            onClick={handleAcceptLgpd}
          >
            ✓ {t.polish.lgpdAcceptBtn}
          </button>
        )}
      </footer>
    </div>
  );
}

export default App;
