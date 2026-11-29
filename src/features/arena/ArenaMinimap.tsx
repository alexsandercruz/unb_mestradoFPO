import React from 'react';
import { GhostRun } from '../../core/ghosts';
import { ArenaMapConfig, hazardKind } from '../../core/simulation';
import { ghostColor } from './ghostFormat';

export interface ArenaMinimapProps {
  arena: ArenaMapConfig;
  robotX: number;
  cameraX: number;
  viewWidth: number;
  ghosts: GhostRun[];
  allGhosts: GhostRun[];
  label: string;
  onSeek: (worldX: number) => void;
}

const HAZARD_COLORS: Record<string, string> = {
  pit: '#020617',
  spike: '#f43f5e',
  ceiling: '#f43f5e',
  wall: '#94a3b8',
  lava: '#ea580c',
  saw: '#cbd5e1',
};

/**
 * Visão geral da fase inteira: armadilhas, janela da câmera, robô e o ✕ de cada
 * trajetória de morte. Clicar posiciona a câmera naquele trecho.
 */
export function ArenaMinimap({
  arena,
  robotX,
  cameraX,
  viewWidth,
  ghosts,
  allGhosts,
  label,
  onSeek,
}: ArenaMinimapProps): React.JSX.Element {
  return (
    <svg
      className="arena-minimap"
      data-testid="arena-minimap"
      viewBox={`0 0 ${arena.width} ${arena.height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
        onSeek(ratio * arena.width);
      }}
    >
      <rect width={arena.width} height={arena.height} fill="#0b1324" />
      {arena.obstacles.map((o) => {
        const kind = hazardKind(o, arena.mode);
        const color = HAZARD_COLORS[kind] ?? '#fb923c';
        const tall = kind === 'ceiling';
        return (
          <rect
            key={o.id}
            x={o.x - o.width / 2}
            y={tall ? 0 : kind === 'pit' ? 150 : Math.max(0, o.y - o.height / 2)}
            width={Math.max(8, o.width)}
            height={tall ? 70 : kind === 'pit' ? 110 : Math.max(30, o.height)}
            fill={color}
            opacity={0.9}
          />
        );
      })}
      <rect
        x={cameraX}
        y={4}
        width={viewWidth}
        height={arena.height - 8}
        fill="none"
        stroke="#38bdf8"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
      {ghosts
        .filter((g) => g.outcome === 'collision' && g.points.length > 0)
        .map((g) => {
          const end = g.points[g.points.length - 1];
          return (
            <path
              key={g.id}
              d={`M${end.x - 28},70 L${end.x + 28},190 M${end.x + 28},70 L${end.x - 28},190`}
              stroke={ghostColor(g, allGhosts)}
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              data-testid={`minimap-death-${g.id}`}
            />
          );
        })}
      <rect x={robotX - 12} y={0} width={24} height={arena.height} fill="#38bdf8" opacity={0.9} />
      <rect x={arena.targetX - 10} y={0} width={20} height={arena.height} fill="#4ade80" />
    </svg>
  );
}
