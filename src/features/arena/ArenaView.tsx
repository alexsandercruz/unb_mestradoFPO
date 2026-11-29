import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivationFunction, NetworkParameters, NetworkTopology } from '../../core/nn-core';
import {
  ArenaMapConfig,
  DEFAULT_ARENA_MAP,
  SimulationEpisodeResult,
  SimulationFrame,
  runSimulationEpisode,
} from '../../core/simulation';
import { getDictionary, Locale } from '../../i18n';
import { PlaybackSpeed } from './index';
import { GhostRun } from '../../core/ghosts';
import { GhostLayer } from './GhostTrails';
import { ArenaScene } from './ArenaScene';
import { ArenaMinimap } from './ArenaMinimap';
import { GhostFilter, describeChanges, describeGhost, ghostColor, ghostLabel } from './ghostFormat';

const VIEW_WIDTH = 600;

export interface ArenaViewProps {
  locale: Locale;
  seed?: number;
  topology: NetworkTopology;
  parameters: NetworkParameters;
  activation: ActivationFunction;
  useBias: boolean;
  arenaMap?: ArenaMapConfig;
  onEpisodeComplete?: (result: SimulationEpisodeResult) => void;
  /** Trajetórias de morte de tentativas anteriores e de épocas do treino. */
  ghosts?: GhostRun[];
  onClearGhosts?: () => void;
}

export function ArenaView({
  locale,
  seed = 42,
  topology,
  parameters,
  activation,
  useBias,
  arenaMap = DEFAULT_ARENA_MAP,
  onEpisodeComplete,
  ghosts = [],
  onClearGhosts,
}: ArenaViewProps): React.JSX.Element {
  const t = getDictionary(locale);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [lastEpisode, setLastEpisode] = useState<SimulationEpisodeResult | null>(null);
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [playbackMode, setPlaybackMode] = useState<'idle' | 'running' | 'replay' | 'finished'>(
    'idle',
  );
  const pixiHostRef = useRef<HTMLDivElement | null>(null);
  const liveRunRef = useRef<boolean>(false);
  const [showGhosts, setShowGhosts] = useState<boolean>(true);
  const [ghostFilter, setGhostFilter] = useState<GhostFilter>('all');
  const [highlightedGhost, setHighlightedGhost] = useState<string | null>(null);
  const [ghostTick, setGhostTick] = useState<number | null>(null);
  const [manualCameraX, setManualCameraX] = useState<number | null>(null);

  const visibleGhosts = useMemo(
    () => (ghostFilter === 'all' ? ghosts : ghosts.filter((g) => g.source === ghostFilter)),
    [ghosts, ghostFilter],
  );
  const isGateMode = arenaMap.mode === 'logic_gate_and_or' || arenaMap.mode === 'xor_gate';

  // Reprodução simultânea de todas as trajetórias (estilo "Super Meat Boy")
  useEffect(() => {
    if (ghostTick === null) return;
    const maxLen = visibleGhosts.reduce((m, g) => Math.max(m, g.points.length), 0);
    const intervalMs = Math.max(8, Math.round(1000 / (30 * speed)));
    const timer = setInterval(() => {
      setGhostTick((prev) => {
        if (prev === null) return null;
        if (prev + 1 >= maxLen) {
          clearInterval(timer);
          return null;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghostTick === null, speed, visibleGhosts]);

  // Calcula um episódio inicial para pré-visualização da posição inicial e sensores
  const previewEpisode = useMemo(() => {
    return runSimulationEpisode({
      seed,
      tickRateHz: 30,
      topology,
      parameters,
      activation,
      useBias,
      arena: arenaMap,
    });
  }, [seed, topology, parameters, activation, useBias, arenaMap]);

  const activeEpisode = lastEpisode ?? previewEpisode;
  const currentFrame: SimulationFrame | undefined =
    activeEpisode.frames[Math.min(frameIndex, Math.max(0, activeEpisode.frames.length - 1))];

  // Inicializa o motor Pixi.js sob demanda (mantendo compatibilidade em WebGL/Canvas e testes headless)
  useEffect(() => {
    let disposed = false;
    let cleanupFn: (() => void) | null = null;

    async function mountPixiLayer() {
      if (!pixiHostRef.current || typeof window === 'undefined') return;
      try {
        const PIXI = await import('pixi.js');
        if (disposed || !pixiHostRef.current || !PIXI.Application) return;
        const app = new PIXI.Application();
        if (typeof app.init === 'function') {
          await app.init({
            width: arenaMap.width,
            height: arenaMap.height,
            backgroundAlpha: 0,
            antialias: true,
          });
          if (!disposed && pixiHostRef.current && app.canvas) {
            app.canvas.style.position = 'absolute';
            app.canvas.style.inset = '0';
            app.canvas.style.pointerEvents = 'none';
            app.canvas.style.opacity = '0.15';
            pixiHostRef.current.appendChild(app.canvas);
            cleanupFn = () => {
              app.destroy(true);
            };
          }
        }
      } catch {
        // Fallback silencioso para renderizador 2D determinístico quando WebGL está desativado
      }
    }

    void mountPixiLayer();
    return () => {
      disposed = true;
      cleanupFn?.();
    };
  }, [arenaMap.width, arenaMap.height]);

  // Loop de reprodução a 30 ticks/s escalado por 0.5x, 1x ou 4x (RF-07)
  useEffect(() => {
    if (playbackMode !== 'running' && playbackMode !== 'replay') return;
    if (!lastEpisode) return;

    const intervalMs = Math.max(8, Math.round(1000 / (30 * speed)));
    const timer = setInterval(() => {
      setFrameIndex((prev) => {
        if (prev + 1 >= lastEpisode.frames.length) {
          clearInterval(timer);
          setPlaybackMode('finished');
          return lastEpisode.frames.length - 1;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [playbackMode, speed, lastEpisode]);

  // Notifica o fim de uma execução real (não de replay) uma única vez, fora do
  // atualizador de estado (que o React StrictMode executa duas vezes).
  useEffect(() => {
    if (playbackMode !== 'finished' || !liveRunRef.current || !lastEpisode) return;
    liveRunRef.current = false;
    onEpisodeComplete?.(lastEpisode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackMode, lastEpisode]);

  const handleRunArena = () => {
    const episode = runSimulationEpisode({
      seed,
      tickRateHz: 30,
      topology,
      parameters,
      activation,
      useBias,
      arena: arenaMap,
    });
    liveRunRef.current = true;
    setManualCameraX(null);
    setLastEpisode(episode);
    setFrameIndex(0);
    setPlaybackMode('running');
  };

  const handleReplay = () => {
    if (!lastEpisode) {
      handleRunArena();
      return;
    }
    liveRunRef.current = false;
    setManualCameraX(null);
    setFrameIndex(0);
    setPlaybackMode('replay');
  };

  const robotX = currentFrame?.x ?? arenaMap.startX;
  const robotY = currentFrame?.y ?? arenaMap.startY;
  const robotJumpOffset = currentFrame?.isJumping ? -28 : 0;
  const robotAngle = currentFrame?.angleDeg ?? 0;
  const isDead = currentFrame?.status === 'collision';

  // Câmera lateral: acompanha o robô (ou o fantasma mais adiantado na reprodução
  // simultânea); clicar no minimapa fixa a câmera até a próxima execução.
  const viewWidth = Math.min(VIEW_WIDTH, arenaMap.width);
  const ghostLeadX =
    ghostTick === null
      ? null
      : visibleGhosts.reduce((m, g) => {
          const p = g.points[Math.min(ghostTick, g.points.length - 1)];
          return p ? Math.max(m, p.x) : m;
        }, 0);
  const focusX = ghostLeadX ?? robotX;
  const maxCameraX = Math.max(0, arenaMap.width - viewWidth);
  const cameraX = Math.round(
    Math.max(0, Math.min(maxCameraX, manualCameraX ?? focusX - viewWidth * 0.35)),
  );
  const deathCauseText =
    lastEpisode?.deathCause !== undefined
      ? (t.arena.deathCauses as Record<string, string>)[lastEpisode.deathCause]
      : undefined;

  const outcomeText =
    playbackMode === 'running'
      ? t.arena.outcomeRunning
      : playbackMode === 'replay'
        ? t.arena.outcomeReplay
        : playbackMode === 'finished' && lastEpisode
          ? lastEpisode.outcome === 'success'
            ? t.arena.outcomeSuccess
            : lastEpisode.outcome === 'collision'
              ? `${t.arena.outcomeCollision}${deathCauseText ? ` — ${deathCauseText}` : ''}`
              : t.arena.outcomeTimeout
          : t.arena.outcomeReady;

  return (
    <section className="arena-card" aria-labelledby="arena-heading">
      <div className="editor-header-row">
        <div>
          <h2 id="arena-heading">{t.arena.title}</h2>
          <p className="editor-instructions" data-testid="arena-outcome-banner">
            {outcomeText}
          </p>
        </div>
        <span className="status-pill" data-testid="arena-seed-badge">
          {t.arena.seedBadge.replace('{seed}', String(seed))}
        </span>
      </div>

      {/* Controles de Execução, Velocidade (0.5x, 1x, 4x) e Replay (RF-07) */}
      <div className="arena-controls-row">
        <div className="train-buttons">
          <button
            type="button"
            className="primary-btn"
            data-testid="run-arena-btn"
            onClick={handleRunArena}
          >
            🤖 {t.arena.runBtn}
          </button>
          <button
            type="button"
            className="secondary-btn"
            data-testid="replay-arena-btn"
            disabled={!lastEpisode}
            onClick={handleReplay}
          >
            ↺ {t.arena.replayBtn}
          </button>
        </div>

        <div className="speed-controls" role="group" aria-label={t.arena.speedLabel}>
          <span>{t.arena.speedLabel}</span>
          {([0.5, 1, 4] as PlaybackSpeed[]).map((s) => (
            <button
              key={s}
              type="button"
              className={`palette-btn ${speed === s ? 'active' : ''}`}
              data-testid={`speed-btn-${s}x`}
              onClick={() => setSpeed(s)}
            >
              {String(s).replace('.', ',')}×
            </button>
          ))}
        </div>

        <div className="train-metrics">
          <span className="metric-badge" data-testid="arena-tick-counter">
            {t.arena.tickLabel
              .replace('{current}', String(currentFrame?.tick ?? 0))
              .replace('{total}', String(activeEpisode.frames.length))}
          </span>
          <span className="metric-badge target" data-testid="arena-reward-counter">
            {t.arena.rewardLabel.replace('{reward}', String(currentFrame?.cumulativeReward ?? 0))}
          </span>
        </div>
      </div>

      {/* Viewport 2D da Arena (Pixi.js + Camada Vetorial de Alta Nitidez) */}
      <div
        ref={pixiHostRef}
        className="arena-viewport"
        data-testid="arena-viewport"
        style={{ position: 'relative' }}
      >
        <svg
          viewBox={`${cameraX} 0 ${viewWidth} ${arenaMap.height}`}
          className="arena-svg"
          role="img"
          aria-label={t.arena.title}
        >
          <ArenaScene arena={arenaMap} robotX={robotX} />

          {/* Trajetórias de morte (tentativas anteriores e épocas do treino) */}
          {showGhosts && visibleGhosts.length > 0 && (
            <GhostLayer
              ghosts={visibleGhosts}
              allGhosts={ghosts}
              highlightedId={highlightedGhost}
              playTick={ghostTick}
            />
          )}

          {/* Trilha do episódio atual */}
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={2}
            strokeDasharray="2 4"
            opacity={0.6}
            points={activeEpisode.frames
              .slice(0, frameIndex + 1)
              .map((f) => `${f.x},${f.y + (f.isJumping ? -28 : 0)}`)
              .join(' ')}
          />

          {/* Robô NeuroBot + Feixe de Sensor Frontal */}
          <g
            transform={`translate(${robotX}, ${robotY + robotJumpOffset}) rotate(${robotAngle})`}
            data-testid="arena-robot-entity"
          >
            <line
              x1={14}
              y1={-6}
              x2={64}
              y2={-6}
              stroke="#38bdf8"
              strokeWidth={2}
              strokeDasharray="4 3"
              opacity={0.75}
            />
            <rect
              x={-16}
              y={-22}
              width={32}
              height={22}
              rx={6}
              fill={isDead ? '#f43f5e' : '#38bdf8'}
              stroke="#f8fafc"
              strokeWidth={2}
            />
            <circle cx={7} cy={-12} r={4} fill="#0f172a" />
            <circle cx={8} cy={-13} r={1.5} fill={isDead ? '#f43f5e' : '#4ade80'} />
            <circle cx={-9} cy={2} r={5} fill="#64748b" />
            <circle cx={9} cy={2} r={5} fill="#64748b" />
          </g>
        </svg>
      </div>

      {arenaMap.width > viewWidth && (
        <ArenaMinimap
          arena={arenaMap}
          robotX={robotX}
          cameraX={cameraX}
          viewWidth={viewWidth}
          ghosts={showGhosts ? visibleGhosts : []}
          allGhosts={ghosts}
          label={t.arena.minimapLabel}
          onSeek={(wx) => setManualCameraX(wx - viewWidth / 2)}
        />
      )}

      {/* Painel das Trajetórias de Morte */}
      <div className="inspector-box ghost-panel" data-testid="ghost-panel">
        <div className="editor-header-row">
          <h3>{t.ghosts.title}</h3>
          <div className="toolbar-actions">
            <label className="bias-checkbox-label">
              <input
                type="checkbox"
                checked={showGhosts}
                data-testid="ghost-toggle"
                onChange={(e) => setShowGhosts(e.target.checked)}
              />
              <span>{t.ghosts.show}</span>
            </label>
            <button
              type="button"
              className="secondary-btn"
              data-testid="ghost-play-all-btn"
              disabled={visibleGhosts.length === 0 || !showGhosts}
              onClick={() => {
                setManualCameraX(null);
                setGhostTick((prev) => (prev === null ? 0 : null));
              }}
            >
              {ghostTick === null ? `▶ ${t.ghosts.playAll}` : `⏹ ${t.ghosts.stop}`}
            </button>
            <button
              type="button"
              className="secondary-btn"
              data-testid="ghost-clear-btn"
              disabled={ghosts.length === 0}
              onClick={() => {
                setGhostTick(null);
                setHighlightedGhost(null);
                onClearGhosts?.();
              }}
            >
              🗑 {t.ghosts.clear}
            </button>
          </div>
        </div>
        <p className="editor-instructions">{t.ghosts.intro}</p>
        <div className="speed-controls" role="group" aria-label={t.ghosts.title}>
          {(
            [
              ['all', t.ghosts.filterAll],
              ['attempt', t.ghosts.filterAttempts],
              ['training', t.ghosts.filterTraining],
            ] as [GhostFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`palette-btn ${ghostFilter === id ? 'active' : ''}`}
              aria-pressed={ghostFilter === id}
              data-testid={`ghost-filter-${id}`}
              onClick={() => setGhostFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {visibleGhosts.length === 0 ? (
          <p className="editor-instructions" data-testid="ghost-empty">
            {t.ghosts.empty}
          </p>
        ) : (
          <ul className="ghost-legend" data-testid="ghost-legend">
            {visibleGhosts.map((g) => {
              const changes = describeChanges(g, t);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    className={`ghost-legend-row ${highlightedGhost === g.id ? 'active' : ''}`}
                    data-testid={`ghost-legend-${g.id}`}
                    aria-pressed={highlightedGhost === g.id}
                    onMouseEnter={() => setHighlightedGhost(g.id)}
                    onMouseLeave={() => setHighlightedGhost(null)}
                    onFocus={() => setHighlightedGhost(g.id)}
                    onBlur={() => setHighlightedGhost(null)}
                  >
                    <span
                      className={`ghost-swatch ${g.source === 'attempt' ? 'dashed' : ''}`}
                      style={{ borderColor: ghostColor(g, ghosts) }}
                      aria-hidden="true"
                    />
                    <strong>{ghostLabel(g, t)}</strong>
                    <span>{describeGhost(g, t, isGateMode)}</span>
                    {changes && <em className="ghost-changes">{changes}</em>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Telemetria de Sensores e Ações do Tick Atual */}
      <div className="editor-bottom-grid">
        <div className="inspector-box">
          <h3>{t.arena.sensorsTelemetry}</h3>
          <div className="telemetry-pills">
            {Object.entries(currentFrame?.sensors ?? {}).map(([k, v]) => (
              <span key={k} className="uid-pill">
                {k}: <strong>{v.toFixed(2)}</strong>
              </span>
            ))}
          </div>
        </div>
        <div className="inspector-box">
          <h3>{t.arena.actionsTelemetry}</h3>
          <div className="telemetry-pills">
            {Object.entries(currentFrame?.actions ?? {}).map(([k, v]) => (
              <span key={k} className="uid-pill">
                {k}: <strong>{v.toFixed(2)}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
