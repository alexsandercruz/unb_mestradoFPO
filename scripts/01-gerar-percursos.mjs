#!/usr/bin/env node
/**
 * Script 01: gera os percursos (campo `arena`) das 5 fases.
 *
 * Uso:
 *   node scripts/01-gerar-percursos.mjs           # grava src/levels/*.json
 *   node scripts/01-gerar-percursos.mjs --check   # só compara, sem gravar (sai com código 1 se houver diferença)
 *
 * O script não tem dependências nem aleatoriedade: os percursos são definidos por
 * listas fixas e fórmulas fechadas, então duas execuções produzem arquivos idênticos.
 * Apenas o campo `arena` de cada JSON é substituído; os demais campos (textos,
 * dataset, topologia ideal etc.) são preservados.
 *
 * Convenções de coordenadas (iguais às de src/core/simulation/index.ts):
 *   - x cresce para a direita; y cresce para baixo; a arena tem 260 px de altura.
 *   - O chão das fases de pulo fica em y = 195 (GROUND_Y).
 *   - Obstáculos de chão: y = GROUND_Y - altura. Lasers de teto: y = 0, altura 128.
 *   - Fases de direção (3 e 5): y é o CENTRO do obstáculo.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GROUND_Y = 195;
const STEP_SPEED = 5.8; // px por tick nas fases de pulo (mesmo valor da simulação)

/**
 * Arredondamento "meio para o par" (banker's rounding). O gerador original foi
 * escrito em Python, cujo round() usa essa regra; reproduzi-la garante que os
 * valores de y saiam idênticos aos dos arquivos publicados.
 */
function roundHalfEven(v) {
  const f = Math.floor(v);
  const diff = v - f;
  if (Math.abs(diff - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(v);
}

/** Obstáculo de chão (caixa, espinho, buraco ou muro). */
function ground(kind, i, x, width) {
  const height = { box: 30, spike: 16, pit: 0, wall: 46 }[kind];
  return { id: `${kind}-${i}`, kind, x, y: GROUND_Y - height, width, height };
}

/** Laser de teto: mata o robô se ele estiver no ar sob o laser. */
function ceiling(i, x, width) {
  return { id: `ceiling-${i}`, kind: 'ceiling', x, y: 0, width, height: 128 };
}

// ---------- Fase 1: plataforma com caixas, espinhos, buracos e lasers no teto ----------
// Cada item: [tipo, x do centro, largura]. Os obstáculos são numerados a partir de 1.
const SEQ1 = [
  ['box', 200, 26],
  ['box', 340, 28],
  ['spike', 480, 30],
  ['ceiling', 610, 50],
  ['pit', 730, 28],
  ['box', 850, 26],
  ['spike', 970, 32],
  ['ceiling', 1095, 60],
  ['pit', 1220, 30],
  ['box', 1340, 30],
  ['box', 1460, 26],
  ['spike', 1580, 30],
  ['ceiling', 1705, 56],
  ['pit', 1830, 28],
  ['spike', 1950, 30],
  ['box', 2070, 28],
  ['ceiling', 2195, 60],
  ['pit', 2320, 30],
  ['box', 2440, 26],
  ['spike', 2560, 32],
  ['ceiling', 2680, 50],
  ['pit', 2800, 28],
];
const arena1 = {
  mode: 'box_jump',
  width: 3000,
  height: 260,
  startX: 45,
  startY: 180,
  startAngleDeg: 0,
  targetX: 2950,
  targetY: 180,
  maxTicks: 540,
  obstacles: SEQ1.map(([k, x, w], idx) =>
    k === 'ceiling' ? ceiling(idx + 1, x, w) : ground(k, idx + 1, x, w),
  ),
};

// ---------- Fases 2 e 4: sequência de estações lógicas ----------
/**
 * Cada estação acende dois botões [a, b]. Se a regra lógica der 1, o robô precisa
 * pular (muro, buraco ou espinho, em rodízio); se der 0, há um laser de teto e ele
 * precisa ficar no chão. As estações ficam a cada `gap` px a partir de `start`.
 */
function stations(combos, rule, start = 260, gap = 215) {
  const jumpKinds = ['wall', 'pit', 'spike'];
  const widths = { wall: 24, pit: 30, spike: 30 };
  let j = 0;
  return combos.map(([a, b], idx) => {
    const i = idx + 1;
    const x = start + idx * gap;
    let o;
    if (rule(a, b)) {
      const kind = jumpKinds[j % 3];
      j += 1;
      o = ground(kind, i, x, widths[kind]);
    } else {
      o = ceiling(i, x, 70);
    }
    o.id = `station-${i}-${o.kind}`;
    o.station = [a, b];
    return o;
  });
}

/** Arena de estações: largura e tempo-limite derivados da posição da última estação. */
function stationArena(mode, obstacles) {
  const last = obstacles[obstacles.length - 1].x;
  return {
    mode,
    width: last + 260,
    height: 260,
    startX: 45,
    startY: 180,
    startAngleDeg: 0,
    targetX: last + 200,
    targetY: 180,
    maxTicks: Math.trunc((last + 200) / STEP_SPEED) + 40, // tempo de percorrer + folga de 40 ticks
    obstacles,
  };
}

// Ordem das combinações escolhida para cobrir as 4 linhas da tabela-verdade 3 vezes.
const COMBOS2 = [
  [0, 1],
  [0, 0],
  [1, 1],
  [1, 0],
  [0, 0],
  [1, 1],
  [0, 1],
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
  [0, 1],
];
const COMBOS4 = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
  [1, 1],
  [0, 1],
  [1, 0],
  [1, 1],
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
const arena2 = stationArena(
  'logic_gate_and_or',
  stations(COMBOS2, (a, b) => a || b),
); // porta OU
const arena4 = stationArena(
  'xor_gate',
  stations(COMBOS4, (a, b) => a + b === 1),
); // porta XOR

// ---------- Fase 3: corredor sinuoso com pilares, serras e lava junto às paredes ----------
/** Centro do corredor; deve coincidir com corridorCenterY() da simulação. */
const corridorCenter = (x) => 130 + Math.sin(x / 85) * 24;
const KINDS3 = ['pillar', 'lava', 'saw', 'lava']; // escolhido por i % 4, com i a partir de 1
const SIZE3 = { pillar: [20, 22], lava: [36, 16], saw: [24, 24] };
const obs3 = [];
{
  let side = 1; // alterna entre a metade de baixo (+1) e a de cima (-1) do corredor
  let i = 1;
  for (let x = 230; x < 2400; x += 150, i += 1) {
    const kind = KINDS3[i % 4];
    const [width, height] = SIZE3[kind];
    obs3.push({
      id: `${kind}-${i}`,
      kind,
      x,
      y: roundHalfEven(corridorCenter(x) + 34 * side),
      width,
      height,
    });
    side *= -1;
  }
}
const arena3 = {
  mode: 'corridor',
  width: 2600,
  height: 260,
  startX: 45,
  startY: 130,
  startAngleDeg: 0,
  targetX: 2550,
  targetY: 130,
  maxTicks: 520,
  obstacles: obs3,
};

// ---------- Fase 5: labirinto em zigue-zague com barreiras, serras e lava ----------
const KINDS5 = ['barrier', 'saw', 'barrier', 'lava'];
const OFF5 = { barrier: 55, saw: 38, lava: 44 }; // distância do centro do caminho
const SIZE5 = { barrier: [24, 54], saw: [30, 30], lava: [40, 18] };
const obs5 = [];
{
  let side = -1;
  let i = 1;
  for (let x = 155; x < 2450; x += 115, i += 1) {
    const kind = KINDS5[i % 4];
    const [width, height] = SIZE5[kind];
    const cy = 130 + Math.sin(x / 95) * 18; // centro do caminho do labirinto
    obs5.push({
      id: `${kind}-${i}`,
      kind,
      x,
      y: roundHalfEven(cy + side * OFF5[kind]),
      width,
      height,
    });
    side *= -1;
  }
}
const arena5 = {
  mode: 'maze_rl',
  width: 2650,
  height: 260,
  startX: 45,
  startY: 130,
  startAngleDeg: 0,
  targetX: 2600,
  targetY: 130,
  maxTicks: 560,
  obstacles: obs5,
};

// ---------- Gravação ----------
const FILES = {
  '01-first-step': arena1,
  '02-logic-gate': arena2,
  '03-corridor': arena3,
  '04-xor': arena4,
  '05-maze': arena5,
};

/**
 * Substitui apenas o bloco `"arena": { ... }` no texto do JSON, preservando o resto
 * do arquivo byte a byte (inclusive números escritos como 0.0 no dataset, que um
 * JSON.stringify do arquivo inteiro reescreveria como 0).
 */
function replaceArenaBlock(text, arena) {
  const key = '\n  "arena": ';
  const start = text.indexOf(key);
  if (start < 0) throw new Error('campo "arena" não encontrado');
  const open = start + key.length;
  let depth = 0;
  let end = open;
  for (; end < text.length; end += 1) {
    if (text[end] === '{') depth += 1;
    else if (text[end] === '}' && --depth === 0) break;
  }
  const block = JSON.stringify(arena, null, 2).replace(/\n/g, '\n  ');
  return text.slice(0, open) + block + text.slice(end + 1);
}

const checkOnly = process.argv.includes('--check');
let differences = 0;
for (const [name, arena] of Object.entries(FILES)) {
  const path = join(ROOT, 'src', 'levels', `${name}.json`);
  const original = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const next = replaceArenaBlock(original, arena);
  const same = next === original;
  if (!same) differences += 1;
  if (!checkOnly && !same) writeFileSync(path, next, 'utf8');
  console.log(
    `${name}: largura ${arena.width}, ${arena.obstacles.length} obstáculos, maxTicks ${arena.maxTicks}` +
      (same ? ' (idêntico)' : checkOnly ? ' (DIFERENTE)' : ' (atualizado)'),
  );
}
if (checkOnly && differences > 0) process.exit(1);
