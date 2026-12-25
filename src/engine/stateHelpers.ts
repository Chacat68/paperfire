import type { GameState, Phase, RunDifficulty, SkillId, VisitRecord } from '../data/types';

export const DAY_DURATION_SEC = 180; // 白天倒计时 03:00（卯时 06:00 → 酉时 18:00）
export const NIGHT_DURATION_SEC = 150; // 夜晚倒计时 02:30（酉时 18:30 → 卯时 06:00）
export const STRICT_DAY_DURATION_SEC = 144; // 加严模式白天倒计时 02:24
export const STRICT_NIGHT_DURATION_SEC = 120; // 加严模式夜晚倒计时 02:00

export const OUTCOME_LABELS: Record<string, string> = {
  success: '已交付',
  failed: '履约失败',
  refused: '未接这笔单',
  pressed: '压下·留了把柄',
  fled: '中途离开',
  rested: '歇铺闭门',
  quiet: '静夜无事'
};

export function getPhaseDurationSec(
  phase: Phase,
  difficulty: RunDifficulty = 'normal',
  fogClock = false
): number {
  const strict = difficulty === 'strict';
  const base =
    phase === 'day'
      ? strict
        ? STRICT_DAY_DURATION_SEC
        : DAY_DURATION_SEC
      : phase === 'board' || phase === 'site'
        ? strict
          ? STRICT_NIGHT_DURATION_SEC
          : NIGHT_DURATION_SEC
        : 0;
  if (base <= 0) return 0;
  return fogClock ? Math.max(60, Math.floor(base * 0.85)) : base;
}

export function note(state: GameState, text: string): void {
  state.message = text;
  state.log.push(`D${state.day} · ${text}`);
}

export function markCharacterMet(state: GameState, characterId: string): void {
  state.metCharacterIds ??= ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'];
  if (!state.metCharacterIds.includes(characterId)) {
    state.metCharacterIds.push(characterId);
  }
}

export function recordVisit(state: GameState, entry: Omit<VisitRecord, 'id'>): void {
  state.visitRecords ??= [];
  state.visitRecords.push({
    ...entry,
    id: `v_${state.day}_${state.visitRecords.length + 1}_${entry.orderId}`
  });
}

export function hasSkill(state: GameState, skillId: SkillId): boolean {
  return Boolean(state.learnedSkills?.includes(skillId));
}

export function hasToken(state: GameState, tokenId: string): boolean {
  return state.tokens.some((t) => t.id === tokenId);
}

/** Captures a clean JSON snapshot of the current day-start state for bad-end rollback. */
export function snapshotDayStart(state: GameState): void {
  const clone: GameState = { ...state, lastDaySnapshot: null };
  state.lastDaySnapshot = JSON.stringify(clone);
}
