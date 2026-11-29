import React from 'react';
import { GhostRun } from '../../core/ghosts';
import { ghostColor, shortLabel } from './ghostFormat';

interface GhostLayerProps {
  ghosts: GhostRun[];
  allGhosts: GhostRun[];
  highlightedId: string | null;
  /** tick da reprodução simultânea; null = desenha as trajetórias completas */
  playTick: number | null;
}

/** Camada SVG desenhada dentro da arena, por baixo do robô atual. */
export function GhostLayer({
  ghosts,
  allGhosts,
  highlightedId,
  playTick,
}: GhostLayerProps): React.JSX.Element {
  return (
    <g data-testid="ghost-layer" aria-hidden="true">
      {ghosts.map((ghost, idx) => {
        // Empilha os rótulos de fantasmas que terminam no mesmo ponto
        const finalEnd = ghost.points[ghost.points.length - 1];
        // (rótulos só marcam pontos de morte; sucessos ficam apenas com o losango)
        const stack = ghosts.slice(0, idx).filter((other) => {
          if (other.outcome === 'success') return false;
          const o = other.points[other.points.length - 1];
          return (
            o && finalEnd && Math.abs(o.x - finalEnd.x) < 18 && Math.abs(o.y - finalEnd.y) < 18
          );
        }).length;
        const pts = playTick === null ? ghost.points : ghost.points.slice(0, playTick + 1);
        if (pts.length === 0) return null;
        const ended = playTick === null || playTick >= ghost.points.length - 1;
        const end = pts[pts.length - 1];
        const color = ghostColor(ghost, allGhosts);
        const isHighlighted = highlightedId === ghost.id;
        const isDimmed = highlightedId !== null && !isHighlighted;
        const aboveY = end.y - 12 - stack * 11;
        // se a pilha sair pelo topo da arena, empilha para baixo do ponto
        const labelY = aboveY < 12 ? end.y + 18 + stack * 11 : aboveY;

        return (
          <g
            key={ghost.id}
            data-testid={`ghost-trail-${ghost.id}`}
            opacity={isDimmed ? 0.15 : isHighlighted ? 1 : 0.7}
          >
            <polyline
              fill="none"
              stroke={color}
              strokeWidth={isHighlighted ? 2.8 : 1.6}
              strokeDasharray={ghost.source === 'attempt' ? '5 3' : undefined}
              strokeLinejoin="round"
              points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
            />
            {!ended && <circle cx={end.x} cy={end.y} r={5} fill={color} opacity={0.85} />}
            {ended && ghost.outcome === 'collision' && (
              <g transform={`translate(${end.x}, ${end.y})`}>
                <path d="M-6,-6 L6,6 M6,-6 L-6,6" stroke="#0f172a" strokeWidth={5} />
                <path d="M-6,-6 L6,6 M6,-6 L-6,6" stroke={color} strokeWidth={2.6} />
              </g>
            )}
            {ended && ghost.outcome === 'timeout' && (
              <circle cx={end.x} cy={end.y} r={5} fill="none" stroke={color} strokeWidth={2.4} />
            )}
            {ended && ghost.outcome === 'success' && (
              <polygon
                points={`${end.x},${end.y - 6} ${end.x + 6},${end.y} ${end.x},${end.y + 6} ${end.x - 6},${end.y}`}
                fill={color}
              />
            )}
            {ended && ghost.outcome !== 'success' && (
              <text
                x={end.x}
                y={labelY}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={color}
                stroke="#090f1d"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {shortLabel(ghost)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
