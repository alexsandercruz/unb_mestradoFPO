import React from 'react';
import {
  ArenaMapConfig,
  CORRIDOR_HALF_WIDTH,
  ObstacleBox,
  STATION_TAKEOFF_DX,
  corridorCenterY,
  hazardKind,
  isJumpMode,
} from '../../core/simulation';

export const GROUND_LINE_Y = 195;

/** Segmentos de chão, interrompidos pelos buracos. */
function floorSegments(arena: ArenaMapConfig): [number, number][] {
  const pits = arena.obstacles
    .filter((o) => hazardKind(o, arena.mode) === 'pit')
    .map((o) => [o.x - o.width / 2, o.x + o.width / 2] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const segs: [number, number][] = [];
  let cursor = 0;
  for (const [a, b] of pits) {
    segs.push([cursor, a]);
    cursor = b;
  }
  segs.push([cursor, arena.width]);
  return segs;
}

function Hazard({ obs, arena }: { obs: ObstacleBox; arena: ArenaMapConfig }): React.JSX.Element {
  const kind = hazardKind(obs, arena.mode);
  const left = obs.x - obs.width / 2;

  switch (kind) {
    case 'spike': {
      const n = Math.max(2, Math.round(obs.width / 10));
      const w = obs.width / n;
      const pts = Array.from({ length: n }, (_, i) => {
        const x0 = left + i * w;
        return `${x0},${GROUND_LINE_Y} ${x0 + w / 2},${GROUND_LINE_Y - 18} ${x0 + w},${GROUND_LINE_Y}`;
      }).join(' ');
      return <polygon points={pts} fill="#f43f5e" stroke="#fecdd3" strokeWidth={1} />;
    }
    case 'pit':
      return (
        <g>
          <rect
            x={left}
            y={GROUND_LINE_Y - 1}
            width={obs.width}
            height={arena.height}
            fill="#020617"
          />
          <path
            d={`M${left},${GROUND_LINE_Y + 40} l${obs.width / 4},-10 l${obs.width / 4},10 l${obs.width / 4},-10 l${obs.width / 4},10`}
            stroke="#7f1d1d"
            strokeWidth={2}
            fill="none"
          />
        </g>
      );
    case 'wall':
      return (
        <g>
          <rect
            x={left}
            y={GROUND_LINE_Y - 46}
            width={obs.width}
            height={46}
            rx={2}
            fill="#64748b"
            stroke="#cbd5e1"
          />
          <path
            d={`M${left},${GROUND_LINE_Y - 31} h${obs.width} M${left},${GROUND_LINE_Y - 16} h${obs.width} M${obs.x},${GROUND_LINE_Y - 46} v15 M${obs.x},${GROUND_LINE_Y - 16} v16`}
            stroke="#334155"
            strokeWidth={1.5}
          />
        </g>
      );
    case 'ceiling':
      return (
        <g>
          <rect x={left} y={0} width={obs.width} height={10} fill="#7f1d1d" />
          {Array.from({ length: Math.max(2, Math.round(obs.width / 12)) }, (_, i) => {
            const w = obs.width / Math.max(2, Math.round(obs.width / 12));
            const x0 = left + i * w;
            return (
              <polygon key={i} points={`${x0},10 ${x0 + w / 2},22 ${x0 + w},10`} fill="#f43f5e" />
            );
          })}
          {/* Feixe de laser: mata quem estiver no ar */}
          <rect
            x={left}
            y={22}
            width={obs.width}
            height={GROUND_LINE_Y - 64}
            fill="#f43f5e"
            opacity={0.12}
          />
          <line
            x1={left}
            y1={GROUND_LINE_Y - 42}
            x2={left + obs.width}
            y2={GROUND_LINE_Y - 42}
            stroke="#f43f5e"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        </g>
      );
    case 'lava':
      return (
        <g transform={`translate(${left}, ${obs.y - obs.height / 2})`}>
          <rect width={obs.width} height={obs.height} rx={obs.height / 2} fill="#ea580c" />
          <rect
            x={3}
            y={3}
            width={obs.width - 6}
            height={obs.height - 6}
            rx={(obs.height - 6) / 2}
            fill="#facc15"
            opacity={0.55}
          />
        </g>
      );
    case 'saw': {
      const r = obs.width / 2;
      const teeth = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const b = a + Math.PI / 10;
        return `${Math.cos(a) * r},${Math.sin(a) * r} ${Math.cos(b) * (r + 5)},${Math.sin(b) * (r + 5)}`;
      }).join(' ');
      return (
        <g transform={`translate(${obs.x}, ${obs.y})`}>
          <polygon points={teeth} fill="#cbd5e1" />
          <circle r={r - 2} fill="#94a3b8" stroke="#e2e8f0" />
          <circle r={4} fill="#334155" />
        </g>
      );
    }
    case 'pillar':
    case 'barrier':
      return (
        <rect
          x={left}
          y={obs.y - obs.height / 2}
          width={obs.width}
          height={obs.height}
          rx={4}
          fill={kind === 'barrier' ? '#a16207' : '#fb923c'}
          stroke="#fed7aa"
          strokeWidth={1.5}
        />
      );
    case 'box':
    default:
      return (
        <rect
          x={left}
          y={obs.y}
          width={obs.width}
          height={obs.height}
          rx={4}
          fill="#fb923c"
          stroke="#fed7aa"
          strokeWidth={1.5}
        />
      );
  }
}

/** Botões da estação lógica e a marca de decolagem. */
function StationButtons({
  obs,
  passed,
}: {
  obs: ObstacleBox;
  passed: boolean;
}): React.JSX.Element | null {
  if (!obs.station) return null;
  const bx = obs.x - STATION_TAKEOFF_DX - 34;
  return (
    <g opacity={passed ? 0.45 : 1}>
      {obs.station.map((lit, i) => (
        <g key={i} transform={`translate(${bx + i * 16}, ${GROUND_LINE_Y + 8})`}>
          <rect x={-6} y={-3} width={12} height={8} rx={2} fill="#1e293b" stroke="#475569" />
          <circle cy={1} r={4} fill={lit ? '#4ade80' : '#334155'} />
        </g>
      ))}
      <line
        x1={obs.x - STATION_TAKEOFF_DX}
        y1={GROUND_LINE_Y - 4}
        x2={obs.x - STATION_TAKEOFF_DX}
        y2={GROUND_LINE_Y + 4}
        stroke="#38bdf8"
        strokeWidth={2}
      />
    </g>
  );
}

export interface ArenaSceneProps {
  arena: ArenaMapConfig;
  robotX: number;
}

/** Cenário completo da fase em coordenadas de mundo (a câmera recorta a janela visível). */
export function ArenaScene({ arena, robotX }: ArenaSceneProps): React.JSX.Element {
  const jump = isJumpMode(arena.mode);
  return (
    <g data-testid="arena-scene">
      <rect x={0} y={0} width={arena.width} height={arena.height} fill="#090f1d" />
      {/* Marcas de distância a cada 250px para dar noção de progresso */}
      {Array.from({ length: Math.floor(arena.width / 250) }, (_, i) => (
        <line
          key={i}
          x1={(i + 1) * 250}
          y1={0}
          x2={(i + 1) * 250}
          y2={arena.height}
          stroke="#1e293b"
          strokeWidth={1}
        />
      ))}

      {jump ? (
        floorSegments(arena).map(([a, b], i) => (
          <line
            key={i}
            x1={a}
            y1={GROUND_LINE_Y}
            x2={b}
            y2={GROUND_LINE_Y}
            stroke="#334155"
            strokeWidth={3}
          />
        ))
      ) : (
        <line
          x1={0}
          y1={GROUND_LINE_Y}
          x2={arena.width}
          y2={GROUND_LINE_Y}
          stroke="#1e293b"
          strokeWidth={2}
        />
      )}

      {arena.mode === 'corridor' &&
        [-CORRIDOR_HALF_WIDTH, CORRIDOR_HALF_WIDTH].map((off) => (
          <polyline
            key={off}
            fill="none"
            stroke="#f97316"
            strokeWidth={3}
            strokeDasharray="6 4"
            opacity={0.85}
            points={Array.from({ length: Math.ceil(arena.width / 20) + 1 }, (_, i) => {
              const px = i * 20;
              return `${px},${(corridorCenterY(px) + off).toFixed(1)}`;
            }).join(' ')}
          />
        ))}

      {arena.obstacles.map((obs) => (
        <g key={obs.id} data-testid={`hazard-${obs.id}`}>
          <StationButtons obs={obs} passed={obs.x < robotX} />
          <Hazard obs={obs} arena={arena} />
        </g>
      ))}

      {/* Bandeira de chegada */}
      <g transform={`translate(${arena.targetX}, ${arena.targetY - 35})`}>
        <line x1={0} y1={0} x2={0} y2={35} stroke="#4ade80" strokeWidth={3} />
        <polygon points="0,0 24,8 0,16" fill="#4ade80" />
        <circle cx={0} cy={35} r={6} fill="#22c55e" />
      </g>
    </g>
  );
}
