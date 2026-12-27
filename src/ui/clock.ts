import type { GameState } from '../data/types';
import { getPhaseDurationSec, hasEndlessEdict } from '../engine';
import type { ClockView } from './hud';

export function shichenOf(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 23 || h === 0) return '子时';
  if (h <= 2) return '丑时';
  if (h <= 4) return '寅时';
  if (h <= 6) return '卯时';
  if (h <= 8) return '辰时';
  if (h <= 10) return '巳时';
  if (h <= 12) return '午时';
  if (h <= 14) return '未时';
  if (h <= 16) return '申时';
  if (h <= 18) return '酉时';
  if (h <= 20) return '戌时';
  return '亥时';
}

export function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function formatHHMM(totalMinutes: number): { shichen: string; hhmm: string } {
  const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return {
    shichen: shichenOf(h),
    hhmm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  };
}

export function buildClockView(state: GameState, paused: boolean, pauseTag?: string): ClockView {
  const totalSec = Math.max(
    1,
    getPhaseDurationSec(state.phase, state.difficulty, hasEndlessEdict(state, 'fog_clock'))
  );
  const remSec = Math.max(0, Math.min(totalSec, state.phaseRemainingSec));
  if (state.phase === 'day') {
    const elapsed = Math.max(0, Math.min(1, 1 - remSec / totalSec));
    const { shichen, hhmm } = formatHHMM(360 + elapsed * 720); // 06:00 → 18:00
    return {
      periodText: `白天 · ${shichen} ${hhmm}`,
      countdownLabel: '距入夜落锁',
      countdownText: formatMMSS(remSec),
      progressPct: (remSec / totalSec) * 100,
      urgent: remSec <= 30,
      paused,
      pauseTag
    };
  }
  if (state.phase === 'board' || state.phase === 'site') {
    const elapsed = Math.max(0, Math.min(1, 1 - remSec / totalSec));
    const { shichen, hhmm } = formatHHMM(1110 + elapsed * 690); // 18:30 → 06:00
    const inSite = state.phase === 'site';
    return {
      periodText: `夜里 · ${shichen} ${hhmm}`,
      countdownLabel: inSite ? '回合履约中' : '距五更天明',
      countdownText: formatMMSS(remSec),
      progressPct: (remSec / totalSec) * 100,
      urgent: !inSite && remSec <= 30,
      paused: inSite ? true : paused,
      pauseTag: inSite ? pauseTag ?? '履约暂停' : pauseTag
    };
  }
  if (state.phase === 'settle') {
    return {
      periodText: '将晓 · 卯时 05:50',
      countdownLabel: '五更已尽 · 待迎天明',
      countdownText: '00:00',
      progressPct: 100,
      urgent: false
    };
  }
  if (state.phase === 'end') {
    return {
      periodText: '天明 · 卯时 06:00',
      countdownLabel: '阴阳合账已定',
      countdownText: '已结',
      progressPct: 100,
      urgent: false
    };
  }
  return {
    periodText: '子夜 · 停摆',
    countdownLabel: '灯火俱灭',
    countdownText: '00:00',
    progressPct: 0,
    urgent: true
  };
}
