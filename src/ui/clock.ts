import type { GameState } from '../data/types';
import { getPhaseDurationSec, hasEndlessEdict } from '../engine';
import { t } from '../i18n';
import type { ClockView } from './hud';

export function shichenOf(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 23 || h === 0) return t('clock.shichen.zi');
  if (h <= 2) return t('clock.shichen.chou');
  if (h <= 4) return t('clock.shichen.yin');
  if (h <= 6) return t('clock.shichen.mao');
  if (h <= 8) return t('clock.shichen.chen');
  if (h <= 10) return t('clock.shichen.si');
  if (h <= 12) return t('clock.shichen.wu');
  if (h <= 14) return t('clock.shichen.wei');
  if (h <= 16) return t('clock.shichen.shen');
  if (h <= 18) return t('clock.shichen.you');
  if (h <= 20) return t('clock.shichen.xu');
  return t('clock.shichen.hai');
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
      periodText: t('clock.periodDay', { shichen, hhmm }),
      shortPeriod: shichen,
      countdownLabel: t('clock.toNight'),
      shortCountdownLabel: t('clock.toNightShort'),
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
    const siteTag = pauseTag ?? t('clock.pauseSite');
    return {
      periodText: t('clock.periodNight', { shichen, hhmm }),
      shortPeriod: shichen,
      countdownLabel: inSite ? t('clock.inSite') : t('clock.toDawn'),
      shortCountdownLabel: inSite ? siteTag : t('clock.toDawnShort'),
      countdownText: formatMMSS(remSec),
      progressPct: (remSec / totalSec) * 100,
      urgent: !inSite && remSec <= 30,
      paused: inSite ? true : paused,
      pauseTag: inSite ? siteTag : pauseTag
    };
  }
  if (state.phase === 'settle') {
    return {
      periodText: t('clock.periodDawn'),
      shortPeriod: t('clock.shichen.mao'),
      countdownLabel: t('clock.settleWait'),
      shortCountdownLabel: t('clock.settleWaitShort'),
      countdownText: '00:00',
      progressPct: 100,
      urgent: false
    };
  }
  if (state.phase === 'end') {
    return {
      periodText: t('clock.periodEnd'),
      shortPeriod: t('clock.shichen.mao'),
      countdownLabel: t('clock.ended'),
      shortCountdownLabel: t('clock.endedShort'),
      countdownText: t('clock.settledVal'),
      progressPct: 100,
      urgent: false
    };
  }
  return {
    periodText: t('clock.periodStopped'),
    shortPeriod: t('clock.shichen.zi'),
    countdownLabel: t('clock.extinguished'),
    shortCountdownLabel: t('clock.extinguished'),
    countdownText: '00:00',
    progressPct: 0,
    urgent: true
  };
}
