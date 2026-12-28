import { NIGHT_ORDERS, getScheduledNightOrder } from '../data/night';
import type { GameState, StageView } from '../data/types';
import {
  ENDLESS_EDICTS,
  computeSystemLevel,
  getEndlessWave,
  getWeatherEffect,
  isEndlessPeakDay,
  isNightPhase
} from '../engine';
import { t } from '../i18n';
import type { SfxEngine } from './audio';
import { escapeHtml } from './html';

const STAT_ICONS: Record<string, string> = {
  ap: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3.2l2.2 1.3"/></svg>',
  f: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M8 3.2 12.2 8 8 12.8 3.8 8 8 3.2Z"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/></svg>',
  m: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><rect x="6.2" y="6.2" width="3.6" height="3.6"/></svg>',
  s: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3.5 4.5 8 2.5l4.5 2v7L8 13.5l-4.5-2v-7Z"/><path d="M3.5 7.5 8 9.5l4.5-2"/></svg>',
  h: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M8.4 2.2c.2 2.4-2.2 3.4-2.2 5.7 0 1.4 1 2.4 2.1 2.4 1.2 0 2.1-1 2.1-2.5 1.3 1 2.1 2.3 2.1 3.7a4.5 4.5 0 0 1-9 0c0-2.6 1.9-5.3 4.9-9.3Z"/></svg>',
  pts: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M8 2.2 13 5v6l-5 2.8L3 11V5l5-2.8Z"/><circle cx="8" cy="8" r="1.7"/></svg>',
  ration: '<svg class="stat-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3 8.5h10a5 5 0 0 1-10 0Z"/><path d="M5.5 6.2c0-1.4 1.2-2.2 2.5-3.2 1.3 1 2.5 1.8 2.5 3.2"/></svg>'
};

type StatSnapshot = Record<'ap' | 'f' | 'm' | 's' | 'h' | 'pts' | 'ration', number>;

export interface ClockView {
  periodText: string;
  shortPeriod?: string;
  countdownLabel: string;
  shortCountdownLabel?: string;
  countdownText: string;
  progressPct: number;
  urgent: boolean;
  paused?: boolean;
  pauseTag?: string;
}

export interface HudController {
  render(state: GameState, screen: StageView): void;
  renderLedgerResources(state: GameState): void;
  renderClock(clock: ClockView): void;
  resetDeltas(): void;
  syncAudioUI(sfx: SfxEngine): void;
  showTransition(seal: string, kicker: string, title: string, sub: string): void;
  hideTransition(): void;
}

export function createHudController(): HudController {
  const byId = (id: string) => document.getElementById(id)!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prevStats: StatSnapshot | null = null;
  let lastQuickSignature = '';
  let lastClockKey = '';
  let lastLedgerResourcesHtml = '';
  let curtainTimer = 0;
  let displayedPts: number | null = null;
  let ptsRollRaf = 0;
  let ptsRollStartVal = 0;
  let ptsRollTargetVal = 0;
  let ptsRollStartTime = 0;
  let ptsRollDuration = 0;

  function stopPtsRoll() {
    if (ptsRollRaf) {
      cancelAnimationFrame(ptsRollRaf);
      ptsRollRaf = 0;
    }
  }

  function applyDisplayedPtsToDom(val: number, rolling: boolean) {
    const rounded = Math.round(val);
    const hudVal = byId('quick-resources').querySelector<HTMLElement>('[data-stat="pts"] dd');
    if (hudVal) {
      hudVal.textContent = String(rounded);
      hudVal.classList.toggle('pts-rolling', rolling);
    }
    const ledgerVal = byId('resources').querySelector<HTMLElement>('[data-stat="pts"] dd');
    if (ledgerVal) {
      ledgerVal.textContent = String(rounded);
    }
    const sysVal = document.getElementById('system-merit-val');
    if (sysVal) {
      sysVal.textContent = String(rounded);
      sysVal.classList.toggle('pts-rolling', rolling);
    }
  }

  function startPtsRoll(from: number, to: number) {
    stopPtsRoll();
    if (reducedMotion.matches || from === to) {
      displayedPts = to;
      applyDisplayedPtsToDom(to, false);
      return;
    }
    const delta = Math.abs(to - from);
    ptsRollStartVal = from;
    ptsRollTargetVal = to;
    ptsRollStartTime = performance.now();
    ptsRollDuration = to > from ? Math.min(980, Math.max(540, 440 + delta * 18)) : 240;

    const step = (now: number) => {
      const t = Math.min(1, (now - ptsRollStartTime) / ptsRollDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      displayedPts = ptsRollStartVal + (ptsRollTargetVal - ptsRollStartVal) * eased;
      if (t < 1) {
        applyDisplayedPtsToDom(displayedPts, to > from);
        ptsRollRaf = requestAnimationFrame(step);
      } else {
        ptsRollRaf = 0;
        displayedPts = ptsRollTargetVal;
        applyDisplayedPtsToDom(ptsRollTargetVal, false);
        if (to > from) {
          const hudVal = byId('quick-resources').querySelector<HTMLElement>('[data-stat="pts"] dd');
          if (hudVal) {
            hudVal.classList.remove('pts-land-pop');
            void hudVal.offsetWidth;
            hudVal.classList.add('pts-land-pop');
          }
        }
      }
    };
    ptsRollRaf = requestAnimationFrame(step);
  }

  function spawnPtsGainEffect(diff: number) {
    if (reducedMotion.matches || diff <= 0) return;

    const systemDialog = document.getElementById('system-shop') as HTMLDialogElement | null;
    const targetEl =
      systemDialog?.open
        ? document.getElementById('system-merit-card')
        : byId('quick-resources').querySelector<HTMLElement>('[data-stat="pts"]');
    if (!targetEl) return;

    const rect = targetEl.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const tx = rect.left + rect.width * 0.5;
    const ty = rect.top + rect.height * 0.5;

    // 1. Glow highlight on the pts slot itself
    targetEl.classList.remove('pts-gain-glow');
    void targetEl.offsetWidth;
    targetEl.classList.add('pts-gain-glow');
    window.setTimeout(() => targetEl.classList.remove('pts-gain-glow'), 1050);

    // 2. Fullscreen temporary FX layer for flying Paperfire embers + impact ring
    const layer = document.createElement('div');
    layer.className = 'pts-fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    const hostRoot = systemDialog?.open ? systemDialog : document.body;
    hostRoot.append(layer);

    // Launch 6–9 luminous cinnabar-gold embers from mid-lower stage into the pts badge
    const sparkCount = Math.min(9, Math.max(5, Math.ceil(diff / 4) + 3));
    const originX = window.innerWidth * 0.5;
    const originY = Math.min(window.innerHeight * 0.62, window.innerHeight - 190);
    for (let i = 0; i < sparkCount; i++) {
      const spark = document.createElement('i');
      spark.className = `pts-fly-ember${i % 3 === 0 ? ' crimson' : ''}`;
      const sx = originX + (Math.random() - 0.5) * 180;
      const sy = originY + (Math.random() - 0.5) * 70;
      const midX = (sx + tx) * 0.5 + (Math.random() - 0.5) * 140;
      const midY = Math.min(sy, ty) - 40 - Math.random() * 65;
      const delay = i * 38;
      spark.style.left = `${sx}px`;
      spark.style.top = `${sy}px`;
      spark.style.setProperty('--mx', `${midX - sx}px`);
      spark.style.setProperty('--my', `${midY - sy}px`);
      spark.style.setProperty('--tx', `${tx - sx}px`);
      spark.style.setProperty('--ty', `${ty - sy}px`);
      spark.style.animationDelay = `${delay}ms`;
      layer.append(spark);
    }

    // 3. Impact shockwave ring + radial micro-sparks centered on pts slot
    const ring = document.createElement('span');
    ring.className = 'pts-burst-ring';
    ring.style.left = `${tx}px`;
    ring.style.top = `${ty}px`;
    layer.append(ring);

    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + (i % 2) * 0.18;
      const dist = 24 + (i % 3) * 10;
      const dot = document.createElement('i');
      dot.className = 'pts-radial-spark';
      dot.style.left = `${tx}px`;
      dot.style.top = `${ty}px`;
      dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      layer.append(dot);
    }

    // 4. Prominent cinnabar-gold '+X 功德' banner pop beneath target
    const banner = document.createElement('span');
    banner.className = 'pts-gain-banner';
    banner.textContent = t('hud.ptsGainBanner', { diff });
    banner.style.left = `${tx}px`;
    banner.style.top = `${rect.bottom + 8}px`;
    layer.append(banner);

    window.setTimeout(() => layer.remove(), 1450);
  }

  function hideTransition() {
    clearTimeout(curtainTimer);
    byId('transition-curtain').classList.remove('show');
  }

  byId('transition-curtain').addEventListener('click', hideTransition);

  function showTransition(seal: string, kicker: string, title: string, sub: string) {
    if (reducedMotion.matches) return;
    byId('curtain-seal').textContent = seal;
    byId('curtain-kicker').textContent = kicker;
    byId('curtain-title').textContent = title;
    byId('curtain-sub').textContent = sub;
    clearTimeout(curtainTimer);
    const curtain = byId('transition-curtain');
    curtain.classList.add('show');
    curtainTimer = window.setTimeout(() => curtain.classList.remove('show'), 1050);
  }

  const slotFlashTimers = new WeakMap<HTMLElement, number>();

  function spawnDeltas(current: StatSnapshot) {
    if (!prevStats) {
      prevStats = current;
      displayedPts = current.pts;
      return;
    }
    const keys: Array<keyof StatSnapshot> = ['ap', 'f', 'm', 's', 'h', 'pts', 'ration'];
    const quickEl = byId('quick-resources');
    const pending: Array<{ slot: HTMLElement; diff: number; cls: 'good' | 'bad' | 'neutral' }> = [];

    for (const key of keys) {
      const diff = current[key] - prevStats[key];
      if (!diff) continue;
      if (key === 'pts') {
        const fromVal = displayedPts ?? prevStats.pts;
        startPtsRoll(fromVal, current.pts);
        if (diff > 0) {
          spawnPtsGainEffect(diff);
          continue;
        }
      }
      const slot = quickEl.querySelector<HTMLElement>(`[data-stat="${key}"]`);
      if (!slot) continue;
      const good = key === 'h' ? diff < 0 : diff > 0;
      const cls: 'good' | 'bad' | 'neutral' = key === 'ap' && diff < 0 ? 'neutral' : good ? 'good' : 'bad';
      pending.push({ slot, diff, cls });
    }

    if (pending.length > 0) {
      // Phase 1 (Write): clear old flash classes across all modified slots before forcing a single reflow
      for (const { slot } of pending) {
        slot.classList.remove('stat-flash-up', 'stat-flash-down');
      }
      // Single layout flush for the entire batch instead of N per-slot forced reflows
      void quickEl.offsetWidth;
      // Phase 2 (Write): re-apply animations & delta pops
      for (const { slot, diff, cls } of pending) {
        slot.classList.add(cls === 'bad' ? 'stat-flash-down' : 'stat-flash-up');
        const prevTimer = slotFlashTimers.get(slot);
        if (prevTimer) window.clearTimeout(prevTimer);
        slotFlashTimers.set(
          slot,
          window.setTimeout(() => {
            slot.classList.remove('stat-flash-up', 'stat-flash-down');
            slotFlashTimers.delete(slot);
          }, 520)
        );
        const pop = document.createElement('span');
        pop.className = `delta-pop ${cls}`;
        pop.textContent = diff > 0 ? `+${diff}` : String(diff);
        slot.append(pop);
        window.setTimeout(() => pop.remove(), 1550);
      }
    }
    prevStats = current;
  }

  function renderEncounterHud(state: GameState, screen: StageView) {
    const hud = byId('encounter-hud');
    const inSite = state.phase === 'site';
    hud.hidden = !inSite;
    if (!inSite) return;
    const meter = (label: string, value: number, max: number, cls: string) =>
      `<div class="meter ${cls}"><span class="meter-label">${label}<strong>${value}</strong></span>
        <span class="pips" aria-hidden="true">${Array.from(
          { length: max },
          (_, i) => `<i class="pip${i < value ? ' lit' : ''}"></i>`
        ).join('')}</span></div>`;
    const stepsHtml =
      screen.steps
        ?.map(({ key, label }) => {
          const met = state.steps.includes(key);
          return `<li class="${met ? 'met' : ''}">${met ? '✓' : '○'} ${label}</li>`;
        })
        .join('') ?? '';
    const activeOrder =
      (state.activeNightOrderId && NIGHT_ORDERS[state.activeNightOrderId]) ||
      getScheduledNightOrder(state.day, state.h, {
        endless: Boolean(state.endless),
        isMaxLevel: computeSystemLevel(state).isMax
      });
    const maxTurns = Math.max(activeOrder.turns, state.turns);
    const maxThreat = Math.max(
      5,
      activeOrder.peak || state.endless || (state.completedNightOrderIdsTonight?.length ?? 0) >= 1 ? 6 : 5,
      state.threat
    );
    const remainingSteps = screen.steps
      ? screen.steps.filter(({ key }) => !state.steps.includes(key)).length
      : 1;
    const turnAlert =
      state.turns < remainingSteps
        ? `<span class="turn-alert critical">${escapeHtml(t('hud.encounter.turnCritical', { turns: state.turns }))}</span>`
        : state.turns === remainingSteps && state.threat > 0
          ? `<span class="turn-alert warn">${escapeHtml(t('hud.encounter.turnWarn', { turns: state.turns }))}</span>`
          : '';
    hud.innerHTML = `<div class="encounter-row">${meter(t('hud.encounter.threat'), state.threat, maxThreat, 'threat')}${meter(t('hud.encounter.turns'), state.turns, maxTurns, 'turns')}${turnAlert}</div>
      <div class="encounter-taboo">
        ${screen.notice ? `<span class="taboo-tag"><b>${escapeHtml(t('hud.encounter.taboo'))}</b>${escapeHtml(screen.notice)}</span>` : ''}
        ${stepsHtml ? `<ol class="encounter-steps" aria-label="${escapeHtml(t('hud.encounter.stepsAria'))}">${stepsHtml}</ol>` : ''}
      </div>`;
  }

  function syncAudioUI(sfx: SfxEngine) {
    const btn = byId('toggle-audio');
    const on = sfx.enabled;
    btn.setAttribute('aria-pressed', String(on));
    byId('audio-label').textContent = on ? t('settings.audioOn') : t('settings.audioOff');
    const pill = document.getElementById('audio-pill');
    if (pill) {
      pill.textContent = on ? t('settings.audioPillOn') : t('settings.audioPillOff');
      pill.classList.toggle('off', !on);
    }
    const ambientNow = document.getElementById('audio-ambient-now');
    if (ambientNow) {
      ambientNow.textContent = on
        ? t('settings.ambientNow', { label: sfx.ambientLabel })
        : t('settings.ambientMuted');
    }
    const syncSlider = (sliderId: string, valId: string, val: number) => {
      const slider = document.getElementById(sliderId) as HTMLInputElement | null;
      const out = document.getElementById(valId);
      const pct = Math.round(val * 100);
      if (slider) {
        slider.value = String(pct);
        slider.disabled = !on;
      }
      if (out) {
        out.textContent = on ? `${pct}%` : t('settings.mutedVal');
      }
    };
    syncSlider('audio-volume', 'audio-volume-val', sfx.volume);
    syncSlider('audio-ambient-volume', 'audio-ambient-val', sfx.ambientVolume);
    syncSlider('audio-sfx-volume', 'audio-sfx-val', sfx.sfxVolume);
    byId('audio-icon').innerHTML = on
      ? '<path d="M2.5 6h2.8l3.2-2.6v9.2L5.3 10H2.5V6Z"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.8a6 6 0 0 1 0 8.4"/>'
      : '<path d="M2.5 6h2.8l3.2-2.6v9.2L5.3 10H2.5V6Z"/><path d="M11 6l3.2 4M14.2 6L11 10"/>';
  }

  return {
    resetDeltas() {
      stopPtsRoll();
      prevStats = null;
      displayedPts = null;
    },
    syncAudioUI,
    showTransition,
    hideTransition,
    renderClock(clock: ClockView) {
      const compactPeriod = clock.shortPeriod ?? clock.periodText;
      const baseLabel = clock.shortCountdownLabel ?? clock.countdownLabel;
      const compactLabel = clock.paused
        ? clock.pauseTag === t('clock.pauseSite')
          ? clock.pauseTag
          : t('clock.pausedFmt', { label: baseLabel, tag: clock.pauseTag ?? t('clock.pauseGeneric') })
        : baseLabel;
      const hideTimeVal = clock.countdownText === '00:00' && !clock.urgent;
      const pct = Math.max(0, Math.min(100, clock.progressPct));
      const key = `${compactPeriod}|${compactLabel}|${hideTimeVal ? '' : clock.countdownText}|${pct.toFixed(1)}|${clock.urgent ? 1 : 0}`;
      if (key === lastClockKey) return;
      lastClockKey = key;
      const periodEl = byId('period');
      periodEl.textContent = compactPeriod || clock.periodText;
      const labelEl = byId('countdown-label');
      labelEl.textContent = compactLabel;
      const valEl = byId('countdown-value');
      valEl.textContent = clock.countdownText;
      valEl.hidden = hideTimeVal;
      byId('countdown-fill').style.width = `${pct}%`;
      byId('clock-countdown').classList.toggle('urgent', clock.urgent);
      document.getElementById('clock-countdown-track')?.classList.toggle('urgent', clock.urgent);
    },
    renderLedgerResources(state: GameState) {
      const nighttime = isNightPhase(state.phase);
      const shownPts = ptsRollRaf && displayedPts !== null ? Math.round(displayedPts) : state.pts;
      const tally: Array<[string, string, string | number]> = [
        [nighttime ? 'f' : 'ap', nighttime ? t('hud.stats.f') : t('hud.stats.ap'), nighttime ? state.f : `${state.ap}/${state.apMax}`],
        ['pts', t('hud.stats.pts'), shownPts],
        ['ration', t('hud.stats.ration'), state.ration],
        ['m', t('hud.stats.m'), state.m],
        ['s', t('hud.stats.s'), state.s],
        ['h', t('hud.stats.h'), state.h],
        ['ty', t('hud.stats.ty'), state.ty],
        ['tn', t('hud.stats.tn'), state.tn]
      ];
      if (state.helper.hired) {
        tally.push(['nerve', t('hud.stats.nerve'), `${state.helper.nerve}/10`]);
      }
      const html = tally
        .map(([key, name, value]) => {
          const isGroupStart = key === 'ration' || key === 'h';
          const group = key === 'ap' || key === 'f' || key === 'pts' ? 'core' : key === 'h' || key === 'tn' ? 'aura' : 'shop';
          const classes = [
            `res-group-${group}`,
            isGroupStart ? 'res-group-start' : '',
            key === 'ap' || key === 'f' || key === 'pts' ? 'primary' : '',
            (key === 'h' && state.h >= 10) || (key === 'ration' && state.ration === 0) ? 'stat-yin-high' : ''
          ]
            .filter(Boolean)
            .join(' ');
          return `<div data-stat="${escapeHtml(key)}" class="${classes}"><span class="stat-text"><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></span></div>`;
        })
        .join('');
      if (html !== lastLedgerResourcesHtml) {
        lastLedgerResourcesHtml = html;
        byId('resources').innerHTML = html;
      }
    },
    render(state: GameState, screen: StageView) {
      const nighttime = isNightPhase(state.phase);
      const inSite = state.phase === 'site';
      const isPeakDay = state.day === 6 || state.day === 10 || state.day === 13 || isEndlessPeakDay(state.day);

      document.body.classList.toggle('night', nighttime);
      document.body.classList.toggle('in-site', inSite);
      document.body.dataset.yin = state.h >= 12 ? 'high' : state.h >= 8 ? 'warn' : '';
      document.body.dataset.threat = inSite && state.threat >= 3 ? 'high' : '';
      byId('scene').classList.toggle('third', state.day === 3 && nighttime);

      const plaqueEl = document.getElementById('almanac-plaque');
      if (plaqueEl) {
        plaqueEl.dataset.peak = isPeakDay ? 'true' : '';
      }
      const dayEl = document.getElementById('almanac-day');
      if (dayEl) {
        const strictTag = state.difficulty === 'strict' ? t('hud.strictShort') : '';
        const wave = state.endless ? state.endlessWave ?? getEndlessWave(state.day) : 0;
        dayEl.textContent = state.endless
          ? t(isPeakDay ? 'hud.dayEndlessPeakFmt' : 'hud.dayEndlessFmt', { day: state.day, wave, strict: strictTag })
          : t(isPeakDay ? 'hud.dayPeakFmt' : 'hud.dayFmt', { day: state.day, strict: strictTag });
        dayEl.classList.toggle('peak', isPeakDay);
      }
      const progEl = document.getElementById('almanac-day-progress');
      if (progEl) {
        const sysLv = computeSystemLevel(state);
        progEl.textContent = state.endless
          ? t('hud.endlessBadge')
          : state.maxDay <= 5
            ? `${state.day}/${state.maxDay}`
            : `Lv.${sysLv.level}`;
      }

      const yiEl = byId('almanac-yi');
      yiEl.hidden = true;

      const weatherEl = document.getElementById('almanac-weather');
      if (weatherEl) {
        const weather = getWeatherEffect(state.day);
        const edictShort = state.endless
          ? (state.endlessEdicts ?? []).map((id) => ENDLESS_EDICTS[id]?.name ?? id).join('·')
          : '';
        const blessCount = state.endless ? (state.endlessBlessings?.length ?? 0) : 0;
        weatherEl.textContent = state.endless
          ? `${weather.label}${edictShort ? ` · ${edictShort}` : ''}${blessCount > 0 ? ` · 福×${blessCount}` : ''}`
          : weather.label;
      }

      const phaseHeading =
        state.phase === 'end' || state.phase === 'bad_end'
          ? t('hud.phase.end')
          : state.phase === 'settle'
            ? t('hud.phase.settle')
            : inSite
              ? t('hud.phase.site')
              : nighttime
                ? t('hud.phase.board')
                : state.dayTab === 'street'
                  ? t('hud.phase.street')
                  : t('hud.phase.day');
      byId('scene-name').textContent = phaseHeading;
      const sceneLineEl = byId('scene-line');
      sceneLineEl.textContent = '';
      sceneLineEl.hidden = true;

      const shownPts =
        ptsRollRaf && displayedPts !== null
          ? Math.round(displayedPts)
          : prevStats && prevStats.pts !== state.pts && !reducedMotion.matches
            ? Math.round(displayedPts ?? prevStats.pts)
            : state.pts;

      const tally: Array<[string, string, string | number]> = [
        [nighttime ? 'f' : 'ap', nighttime ? t('hud.stats.f') : t('hud.stats.ap'), nighttime ? state.f : `${state.ap}/${state.apMax}`],
        ['pts', t('hud.stats.pts'), shownPts],
        ['ration', t('hud.stats.ration'), state.ration],
        ['m', t('hud.stats.m'), state.m],
        ['s', t('hud.stats.s'), state.s],
        ['h', t('hud.stats.h'), state.h],
        ['ty', t('hud.stats.ty'), state.ty],
        ['tn', t('hud.stats.tn'), state.tn]
      ];
      if (state.helper.hired) {
        tally.push(['nerve', t('hud.stats.nerve'), `${state.helper.nerve}/10`]);
      }

      const STAT_GROUP: Record<string, { group: 'core' | 'shop' | 'aura'; tip: string }> = {
        ap: { group: 'core', tip: '核心行动 · 今日剩余工时' },
        f: { group: 'core', tip: '核心行动 · 老街人情（夜履约压下 / 宽限工期）' },
        pts: { group: 'core', tip: '核心系统 · 阿契功德（兑换口粮、技能与升阶）' },
        ration: { group: 'shop', tip: '店铺物资 · 生存口粮（每日天亮耗 1）' },
        m: { group: 'shop', tip: '店铺物资 · 铺面现金' },
        s: { group: 'shop', tip: '店铺物资 · 纸扎纸料库存' },
        h: { group: 'aura', tip: '阴阳气场 · 铺面阴气（≥12 易遭盯上，≥20 熄灯清算）' },
        ty: { group: 'shop', tip: '街坊声望 · 镇民信任' },
        tn: { group: 'aura', tip: '夜街声望 · 夜口碑' },
        nerve: { group: 'shop', tip: '伙计状态 · 小栓胆量' }
      };

      const renderStat = (index: number, withIcon: boolean) => {
        const [key, name, value] = tally[index];
        const metaInfo = STAT_GROUP[key] ?? { group: 'shop', tip: name };
        const isGroupStart = key === 'ration' || key === 'h';
        const classes = [
          `res-group-${metaInfo.group}`,
          isGroupStart ? 'res-group-start' : '',
          key === 'ap' || key === 'f' || key === 'pts' ? 'primary' : '',
          (key === 'h' && state.h >= 10) || (key === 'ration' && state.ration === 0) ? 'stat-yin-high' : ''
        ]
          .filter(Boolean)
          .join(' ');
        return `<div data-stat="${escapeHtml(key)}" class="${classes}">${withIcon ? (STAT_ICONS[key] ?? '') : ''}<span class="stat-text"><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></span></div>`;
      };

      const ledgerDlg = document.getElementById('ledger') as HTMLDialogElement | null;
      if (ledgerDlg?.open) {
        const resHtml = tally.map((_, i) => renderStat(i, false)).join('');
        if (resHtml !== lastLedgerResourcesHtml) {
          lastLedgerResourcesHtml = resHtml;
          byId('resources').innerHTML = resHtml;
        }
      }

      // 顶栏 6 大核心资源（工时/人情、功德 ｜ 口粮、现金、纸料 ｜ 阴气），就地更新避免打断飘字动画
      const quickIndices = [0, 1, 2, 3, 4, 5];
      const quickSignature = quickIndices.map((i) => tally[i][0]).join(',');
      const quickEl = byId('quick-resources');
      if (quickSignature !== lastQuickSignature || quickEl.children.length !== quickIndices.length) {
        lastQuickSignature = quickSignature;
        quickEl.innerHTML = quickIndices.map((i) => renderStat(i, true)).join('');
      } else {
        quickIndices.forEach((tallyIdx, pos) => {
          const [key, name, value] = tally[tallyIdx];
          const slot = quickEl.children[pos] as HTMLElement | undefined;
          if (!slot) return;
          slot.classList.toggle('primary', key === 'ap' || key === 'f' || key === 'pts');
          slot.classList.toggle(
            'stat-yin-high',
            (key === 'h' && state.h >= 10) || (key === 'ration' && state.ration === 0)
          );
          const dt = slot.querySelector('dt');
          const dd = slot.querySelector('dd');
          if (dt && dt.textContent !== name) dt.textContent = name;
          if (dd && !(key === 'pts' && ptsRollRaf)) {
            const nextText = String(value);
            if (dd.textContent !== nextText) dd.textContent = nextText;
          }
        });
      }
      spawnDeltas({
        ap: state.ap,
        f: state.f,
        m: state.m,
        s: state.s,
        h: state.h,
        pts: state.pts,
        ration: state.ration
      });

      renderEncounterHud(state, screen);

      // 右上角常驻状态微标：仅在身负暗债、不对劲、断供、抽查、传闻或小栓怯夜时显露，点击直达账本
      const flagsEl = document.getElementById('hud-status-flags');
      if (flagsEl) {
        const isEnded = state.phase === 'end' || state.phase === 'bad_end';
        const flags: Array<{ label: string; tip: string; tone: 'warn' | 'danger' }> = [];
        if (!isEnded) {
          if (state.uneasy) {
            flags.push({
              label: t('hud.flags.uneasy'),
              tip: t('hud.flags.uneasy'),
              tone: 'danger'
            });
          }
          if (state.starveStreak > 0) {
            flags.push({
              label: t('hud.flags.starve', { count: state.starveStreak }),
              tip: t('hud.flags.starve', { count: state.starveStreak }),
              tone: 'danger'
            });
          }
          if (state.handle > 0) {
            flags.push({
              label: t('hud.flags.handle', { count: state.handle }),
              tip: t('hud.flags.handle', { count: state.handle }),
              tone: 'warn'
            });
          }
          if (state.audit && state.day === 3) {
            flags.push({
              label: t('hud.flags.audit'),
              tip: t('hud.flags.audit'),
              tone: 'warn'
            });
          }
          if (state.rumor && state.day === 4) {
            flags.push({
              label: t('hud.flags.rumor'),
              tip: t('hud.flags.rumor'),
              tone: 'warn'
            });
          }
          if (state.helper.hired && state.helper.nerve <= 2) {
            flags.push({
              label: t('hud.flags.helperScared'),
              tip: t('hud.flags.helperScared'),
              tone: 'warn'
            });
          }
        }
        flagsEl.hidden = flags.length === 0;
        if (flags.length > 0) {
          flagsEl.innerHTML = flags
            .map(
              (f) =>
                `<button type="button" class="hud-flag tone-${f.tone}">${escapeHtml(f.label)}</button>`
            )
            .join('');
        } else {
          flagsEl.textContent = '';
        }
      }

      // 主屏顶部中央系统对白条：危急告警优先，其次由 main.ts 注入首日阿契系统指引对白
      const aqiStrip = document.getElementById('aqi-live-strip');
      const aqiTag = document.getElementById('aqi-live-tag');
      const aqiText = document.getElementById('aqi-live-text');
      const guideDismiss = document.getElementById('guide-dismiss');
      if (aqiStrip && aqiText) {
        const encounterHidden = document.getElementById('encounter-hud')?.hidden ?? true;
        const isUrgent = state.ration === 0 || state.h >= 12;
        const showUrgent = encounterHidden && isUrgent && state.phase !== 'end' && state.phase !== 'bad_end';
        if (showUrgent) {
          aqiStrip.hidden = false;
          aqiStrip.dataset.tone = 'alert';
          aqiStrip.dataset.mode = 'alert';
          if (aqiTag) aqiTag.textContent = t('hud.urgent.tag');
          aqiText.textContent =
            state.ration === 0 ? t('hud.urgent.ration') : t('hud.urgent.yin', { h: state.h });
          if (guideDismiss) guideDismiss.hidden = true;
        } else if (aqiStrip.dataset.mode !== 'guide') {
          aqiStrip.hidden = true;
          delete aqiStrip.dataset.mode;
        }
      }
    }
  };
}
