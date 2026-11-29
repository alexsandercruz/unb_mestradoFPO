import { GhostChange, GhostRun } from '../../core/ghosts';
import { TranslationSchema } from '../../i18n';

export type GhostFilter = 'all' | 'attempt' | 'training';

/** Cor por ordem dentro do grupo: as mais antigas em vermelho, as mais recentes em verde. */
export function ghostColor(ghost: GhostRun, ghosts: GhostRun[]): string {
  const group = ghosts.filter((g) => g.source === ghost.source);
  const idx = group.findIndex((g) => g.id === ghost.id);
  const ratio = group.length <= 1 ? 1 : idx / (group.length - 1);
  const hue = Math.round(ratio * 130);
  return `hsl(${hue} 85% 62%)`;
}

export function ghostLabel(ghost: GhostRun, t: TranslationSchema): string {
  if (ghost.source === 'attempt') {
    return t.ghosts.attemptLabel.replace('{n}', String(ghost.attempt ?? 0));
  }
  if (ghost.epochTo !== undefined && ghost.epochTo !== ghost.epoch) {
    return t.ghosts.epochRangeLabel
      .replace('{from}', String(ghost.epoch ?? 0))
      .replace('{to}', String(ghost.epochTo));
  }
  return t.ghosts.epochLabel.replace('{n}', String(ghost.epoch ?? 0));
}

function formatChange(change: GhostChange, t: TranslationSchema): string {
  switch (change.kind) {
    case 'weight':
    case 'bias':
      return (change.kind === 'weight' ? t.ghosts.changeWeight : t.ghosts.changeBias)
        .replace('{key}', change.key)
        .replace('{from}', change.from.toFixed(2))
        .replace('{to}', change.to.toFixed(2));
    case 'activation':
      return t.ghosts.changeActivation.replace('{from}', change.from).replace('{to}', change.to);
    case 'useBias':
      return change.to ? t.ghosts.changeUseBiasOn : t.ghosts.changeUseBiasOff;
    case 'hidden':
    case 'links':
      return (change.kind === 'hidden' ? t.ghosts.changeHidden : t.ghosts.changeLinks)
        .replace('{from}', String(change.from))
        .replace('{to}', String(change.to));
  }
}

export function describeGhost(ghost: GhostRun, t: TranslationSchema, isGateMode: boolean): string {
  const parts: string[] = [];
  const cause =
    ghost.deathCause !== undefined
      ? (t.arena.deathCauses as Record<string, string>)[ghost.deathCause]
      : undefined;
  parts.push(
    ghost.outcome === 'success'
      ? t.ghosts.outcomeSuccess
      : ghost.outcome === 'collision'
        ? (cause ?? t.ghosts.outcomeCollision)
        : t.ghosts.outcomeTimeout,
  );
  parts.push(t.ghosts.progress.replace('{pct}', String(Math.round(ghost.progress * 100))));
  if (isGateMode && ghost.stationsTotal > 0) {
    parts.push(
      t.ghosts.stations
        .replace('{done}', String(ghost.stationsCleared))
        .replace('{total}', String(ghost.stationsTotal)),
    );
  }
  if (ghost.source === 'training' && ghost.loss !== undefined) {
    parts.push(t.ghosts.lossValue.replace('{loss}', ghost.loss.toFixed(4)));
  }
  return parts.join(' · ');
}

export function describeChanges(ghost: GhostRun, t: TranslationSchema): string | null {
  if (ghost.source !== 'attempt') return null;
  if (ghost.changes.length === 0) {
    return ghost.attempt === 1 ? t.ghosts.firstAttempt : t.ghosts.noChanges;
  }
  const shown = ghost.changes.slice(0, 3).map((c) => formatChange(c, t));
  const rest = ghost.changes.length - shown.length;
  if (rest > 0) shown.push(t.ghosts.moreChanges.replace('{n}', String(rest)));
  return shown.join(', ');
}

export function shortLabel(ghost: GhostRun): string {
  if (ghost.source === 'attempt') return `#${ghost.attempt ?? 0}`;
  return ghost.epochTo !== undefined && ghost.epochTo !== ghost.epoch
    ? `e${ghost.epoch ?? 0}–${ghost.epochTo}`
    : `e${ghost.epoch ?? 0}`;
}
