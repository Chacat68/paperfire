import type { GameState } from '../data/types';
import { evaluateEnding, type EndingId } from '../engine/meta';

export type EpilogueKind = EndingId | 'endless_retired' | 'bad_end_trap' | 'bad_end_collapse';

export const ENDING_ART_SRC: Record<EpilogueKind, string> = {
  true_ending: './endings/true_ending.avif',
  street_patron: './endings/street_patron.avif',
  folklore_warden: './endings/folklore_warden.avif',
  steady_foot: './endings/steady_foot.avif',
  barely_open: './endings/barely_open.avif',
  debt_left: './endings/debt_left.avif',
  endless_retired: './endings/endless_retired.avif',
  bad_end_trap: './endings/bad_end_trap.avif',
  bad_end_collapse: './endings/bad_end_collapse.avif'
};

export function resolveEpilogueKind(state: GameState): EpilogueKind {
  if (state.phase === 'bad_end') {
    const reason = state.badEndReason || '';
    if (reason.includes('诱杀') || reason.includes('骗出') || reason.includes('跨出') || reason.includes('出门')) {
      return 'bad_end_trap';
    }
    return 'bad_end_collapse';
  }
  if (state.endless) {
    return 'endless_retired';
  }
  return evaluateEnding(state);
}
