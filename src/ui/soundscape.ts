import type { GameState } from '../data/types';
import { getScheduledNightOrder } from '../data/night';
import { computeSystemLevel } from '../engine/systemEngine';
import { getWeatherEffect } from '../engine/weather';
import { t } from '../i18n';

export type AmbientMode =
  | 'off'
  | 'day'
  | 'street'
  | 'night'
  | 'site'
  | 'peak_bride'
  | 'peak_temple'
  | 'peak_opera';

export type FolkPreviewKind = 'guqin' | 'watchman' | 'suona' | 'erhu';

export interface AmbientSceneSpec {
  mode: AmbientMode;
  rainy: boolean;
  label: string;
}

export function getAmbientModeLabel(mode: AmbientMode): string {
  switch (mode) {
    case 'off':
      return t('audio.off');
    case 'day':
      return t('audio.day');
    case 'street':
      return t('audio.street');
    case 'night':
      return t('audio.night');
    case 'site':
      return t('audio.site');
    case 'peak_bride':
      return t('audio.peak_bride');
    case 'peak_temple':
      return t('audio.peak_temple');
    case 'peak_opera':
      return t('audio.peak_opera');
  }
}

export const AMBIENT_MODE_LABELS: Record<AmbientMode, string> = {
  off: '已静默',
  day: '白昼老铺 · 古琴疏影',
  street: '骑楼街巷 · 清风竹梆',
  night: '子夜老街 · 更夫打更',
  site: '夜深履约 · 寒风法鼓',
  peak_bride: '北巷红妆 · 远方唢呐',
  peak_temple: '十里阴市 · 游神锣鼓',
  peak_opera: '空椅戏台 · 幽怨二胡'
};

/**
 * Pure state-to-soundscape resolver (100% deterministic & unit-testable).
 */
export function resolveAmbientScene(state: GameState, hidden = false): AmbientSceneSpec {
  if (hidden || state.phase === 'end' || state.phase === 'bad_end') {
    return { mode: 'off', rainy: false, label: getAmbientModeLabel('off') };
  }

  const weather = getWeatherEffect(state.day);
  const rainy = weather.category === 'damp';

  if (state.phase === 'day') {
    const mode: AmbientMode = state.dayTab === 'street' ? 'street' : 'day';
    const base = getAmbientModeLabel(mode);
    return {
      mode,
      rainy,
      label: rainy ? `${base}${t('audio.rainSuffix')}` : base
    };
  }

  const focusNightId =
    state.activeNightOrderId ??
    state.selectedNightOrderId ??
    getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    }).id;

  // D6 / D10 / D13 顶格夜及无尽大煞夜专属中式民俗氛围音景
  if (state.phase === 'site' || state.phase === 'board') {
    if (state.day === 6 || focusNightId === 'n6_peak_bride') {
      const base = getAmbientModeLabel('peak_bride');
      return {
        mode: 'peak_bride',
        rainy,
        label: rainy ? `${base}${t('audio.rainSuffix')}` : base
      };
    }
    if (state.day === 10 || focusNightId === 'n10_temple_fair_peak') {
      const base = getAmbientModeLabel('peak_temple');
      return {
        mode: 'peak_temple',
        rainy,
        label: rainy ? `${base}${t('audio.rainSuffix')}` : base
      };
    }
    if (state.day === 13 || focusNightId === 'n13_peak_empty_chair') {
      const base = getAmbientModeLabel('peak_opera');
      return {
        mode: 'peak_opera',
        rainy,
        label: rainy ? `${base}${t('audio.rainSuffix')}` : base
      };
    }
  }

  const mode: AmbientMode = state.phase === 'site' ? 'site' : 'night';
  const base = getAmbientModeLabel(mode);
  return {
    mode,
    rainy,
    label: rainy ? `${base}${t('audio.rainSuffix')}` : base
  };
}

// D 宫五声音阶（白昼温润）与 A 羽小调五声（夜色幽微）
const PENTATONIC_DAY = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33]; // D4 E4 F#4 A4 B4 D5
const PENTATONIC_NIGHT = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0]; // A3 C4 D4 E4 G4 A4
const SUONA_MOTIF = [587.33, 659.25, 783.99, 659.25, 587.33, 523.25]; // D5 E5 G5 E5 D5 C5
const ERHU_MOTIF = [329.63, 392.0, 440.0, 392.0, 329.63, 293.66]; // E4 G4 A4 G4 E4 D4

/** 1. 古琴散音/泛音（温润拨弦 + 轻微滑音余韵） */
export function playGuqinNote(
  ac: AudioContext,
  dest: AudioNode,
  freq: number,
  gainVal = 0.032,
  delay = 0,
  slideRatio = 1.0
) {
  const t0 = ac.currentTime + delay;
  const dur = 2.6;

  // 基频 + 二次泛音模拟蚕丝弦
  const osc1 = ac.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t0);
  if (slideRatio !== 1.0) {
    osc1.frequency.exponentialRampToValueAtTime(freq * slideRatio, t0 + 0.55);
  }

  const osc2 = ac.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, t0);

  const lpf = ac.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(freq * 4.2, t0);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.35), t0 + dur);
  lpf.Q.value = 1.2;

  const g1 = ac.createGain();
  g1.gain.setValueAtTime(0.0001, t0);
  g1.gain.linearRampToValueAtTime(gainVal, t0 + 0.025);
  g1.gain.exponentialRampToValueAtTime(gainVal * 0.28, t0 + 0.7);
  g1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const g2 = ac.createGain();
  g2.gain.setValueAtTime(0.0001, t0);
  g2.gain.linearRampToValueAtTime(gainVal * 0.36, t0 + 0.015);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);

  osc1.connect(lpf).connect(g1).connect(dest);
  osc2.connect(g2).connect(dest);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.05);
  osc2.stop(t0 + 0.96);
}

/** 2. 更夫打更：远巷竹梆「嗒—嗒」+ 低沉铜锣「哐——」 */
export function playWatchmanBeat(ac: AudioContext, dest: AudioNode, gainScale = 1.0, delay = 0) {
  const t0 = ac.currentTime + delay;

  // 两声清脆中空竹梆（820Hz & 940Hz 共振）
  for (const [offset, pitch] of [
    [0, 820],
    [0.34, 910]
  ] as const) {
    const bt = t0 + offset;
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, bt);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, bt + 0.085);

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = pitch;
    bp.Q.value = 5.5;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, bt);
    g.gain.linearRampToValueAtTime(0.042 * gainScale, bt + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, bt + 0.13);

    osc.connect(bp).connect(g).connect(dest);
    osc.start(bt);
    osc.stop(bt + 0.16);
  }

  // 远巷闷铜锣（三组非谐波金属频点缓慢衰减）
  const gt = t0 + 0.76;
  const partials = [
    [196, 0.032],
    [292, 0.018],
    [438, 0.011],
    [612, 0.007]
  ] as const;
  for (const [f, amp] of partials) {
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, gt);
    osc.frequency.exponentialRampToValueAtTime(f * 0.985, gt + 2.4);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, gt);
    g.gain.linearRampToValueAtTime(amp * gainScale, gt + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, gt + 2.5);

    osc.connect(g).connect(dest);
    osc.start(gt);
    osc.stop(gt + 2.6);
  }
}

/** 3. 远方幽暗唢呐（D6 无轿纸新娘 / D10 游神）：双共振峰滤出远巷凄婉簧片感 */
export function playDistantSuona(
  ac: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  gainScale = 1.0,
  delay = 0
) {
  let cursor = ac.currentTime + delay;

  notes.forEach((freq, idx) => {
    const dur = idx === notes.length - 1 ? 1.15 : 0.48;
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';

    // 唢呐起音轻微上滑 + 柔颤音
    osc.frequency.setValueAtTime(freq * 0.955, cursor);
    osc.frequency.exponentialRampToValueAtTime(freq, cursor + 0.09);
    if (idx === notes.length - 1) {
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, cursor + dur);
    }

    const vib = ac.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 5.6;
    const vibGain = ac.createGain();
    vibGain.gain.value = freq * 0.012;
    vib.connect(vibGain).connect(osc.frequency);

    // 模拟隔巷传来的唢呐鼻腔共振峰（过滤刺耳高频，保留幽远中频）
    const formant = ac.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 1120;
    formant.Q.value = 2.6;

    const lpf = ac.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 1650;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, cursor);
    g.gain.linearRampToValueAtTime(0.022 * gainScale, cursor + 0.09);
    g.gain.setValueAtTime(0.019 * gainScale, cursor + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

    osc.connect(formant).connect(lpf).connect(g).connect(dest);
    osc.start(cursor);
    vib.start(cursor);
    osc.stop(cursor + dur + 0.06);
    vib.stop(cursor + dur + 0.06);

    cursor += dur * 0.88;
  });
}

/** 4. 幽怨二胡戏腔（D13 空椅听戏诡）：琴筒共振 + 揉弦慢滑音 */
export function playErhuPhrase(
  ac: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  gainScale = 1.0,
  delay = 0
) {
  let cursor = ac.currentTime + delay;

  notes.forEach((freq, idx) => {
    const dur = idx === notes.length - 1 ? 1.65 : 0.82;
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(idx === 0 ? freq * 0.94 : freq * 1.02, cursor);
    osc.frequency.exponentialRampToValueAtTime(freq, cursor + 0.16);

    // 典型二胡揉弦 LFO
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.2;
    const lfoGain = ac.createGain();
    lfoGain.gain.setValueAtTime(0.5, cursor);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.016, cursor + 0.35);
    lfo.connect(lfoGain).connect(osc.frequency);

    const bodyRes = ac.createBiquadFilter();
    bodyRes.type = 'bandpass';
    bodyRes.frequency.value = 880;
    bodyRes.Q.value = 2.1;

    const lpf = ac.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 1480;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, cursor);
    g.gain.linearRampToValueAtTime(0.025 * gainScale, cursor + 0.22);
    g.gain.setValueAtTime(0.021 * gainScale, cursor + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

    osc.connect(bodyRes).connect(lpf).connect(g).connect(dest);
    osc.start(cursor);
    lfo.start(cursor);
    osc.stop(cursor + dur + 0.06);
    lfo.stop(cursor + dur + 0.06);

    cursor += dur * 0.86;
  });
}

/** 5. 戏曲竹板（D13 戏台）/ 前街竹梆轻敲 */
export function playOperaClapper(ac: AudioContext, dest: AudioNode, gainScale = 1.0, delay = 0) {
  const t0 = ac.currentTime + delay;
  for (const [offset, pitch] of [
    [0, 1420],
    [0.16, 1580]
  ] as const) {
    const bt = t0 + offset;
    const osc = ac.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, bt);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, bt + 0.045);

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = pitch;
    bp.Q.value = 6.5;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, bt);
    g.gain.linearRampToValueAtTime(0.024 * gainScale, bt + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, bt + 0.075);

    osc.connect(bp).connect(g).connect(dest);
    osc.start(bt);
    osc.stop(bt + 0.09);
  }
}

/** 6. 庙会阴市堂鼓与远锣（D10 百戏游神） */
export function playTempleGongAndDrum(ac: AudioContext, dest: AudioNode, gainScale = 1.0, delay = 0) {
  const t0 = ac.currentTime + delay;

  // 两记沉闷大堂鼓「咚—咚」
  for (const offset of [0, 0.52]) {
    const dt = t0 + offset;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(102, dt);
    osc.frequency.exponentialRampToValueAtTime(52, dt + 0.28);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, dt);
    g.gain.linearRampToValueAtTime(0.055 * gainScale, dt + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, dt + 0.42);

    osc.connect(g).connect(dest);
    osc.start(dt);
    osc.stop(dt + 0.46);
  }

  // 远方铜锣荡开
  const gt = t0 + 0.96;
  for (const [f, amp] of [
    [172, 0.028],
    [258, 0.017],
    [388, 0.012],
    [544, 0.007]
  ] as const) {
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, gt);
    osc.frequency.exponentialRampToValueAtTime(f * 0.975, gt + 2.8);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, gt);
    g.gain.linearRampToValueAtTime(amp * gainScale, gt + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, gt + 2.9);

    osc.connect(g).connect(dest);
    osc.start(gt);
    osc.stop(gt + 3.0);
  }
}

/** 7. 沉稳法鼓/木鱼单点（夜履约现场压迫心跳） */
export function playWoodenFish(ac: AudioContext, dest: AudioNode, gainScale = 1.0, delay = 0) {
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(420, t0);
  osc.frequency.exponentialRampToValueAtTime(248, t0 + 0.07);

  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 390;
  bp.Q.value = 3.8;

  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.036 * gainScale, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);

  osc.connect(bp).connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + 0.19);
}

/** 8. 细雨打青瓦微滴（返潮/细雨天叠加层） */
export function playRainDrop(ac: AudioContext, dest: AudioNode, gainScale = 1.0) {
  const t0 = ac.currentTime;
  const freq = 920 + Math.random() * 680;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.56, t0 + 0.055);

  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.012 * gainScale, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + 0.09);
}

export interface SoundscapeScheduler {
  configure(mode: AmbientMode, rainy: boolean, active: boolean): void;
  preview(kind: FolkPreviewKind): void;
  stop(): void;
}

export function createSoundscapeScheduler(
  getReadyContext: () => { ac: AudioContext; dest: AudioNode } | null
): SoundscapeScheduler {
  let mode: AmbientMode = 'off';
  let rainy = false;
  let active = false;
  let stepCounter = 0;
  let mainTimer: number | null = null;
  let rainTimer: number | null = null;
  let sceneBus: GainNode | null = null;
  let sceneBusCtx: AudioContext | null = null;

  function fadeOutSceneBus() {
    const oldBus = sceneBus;
    const oldCtx = sceneBusCtx;
    sceneBus = null;
    sceneBusCtx = null;
    if (!oldBus) return;
    if (oldCtx && oldCtx.state === 'running') {
      const now = oldCtx.currentTime;
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setTargetAtTime(0.0001, now, 0.045);
      window.setTimeout(() => {
        try {
          oldBus.disconnect();
        } catch {
          // ignore
        }
      }, 220);
    } else {
      try {
        oldBus.disconnect();
      } catch {
        // ignore
      }
    }
  }

  function getSceneDest(ac: AudioContext, dest: AudioNode): AudioNode {
    if (!sceneBus || sceneBusCtx !== ac) {
      fadeOutSceneBus();
      sceneBus = ac.createGain();
      sceneBus.gain.value = 1;
      sceneBus.connect(dest);
      sceneBusCtx = ac;
    }
    return sceneBus;
  }

  function clearTimers() {
    if (mainTimer !== null) {
      window.clearTimeout(mainTimer);
      mainTimer = null;
    }
    if (rainTimer !== null) {
      window.clearTimeout(rainTimer);
      rainTimer = null;
    }
  }

  function scheduleRain() {
    if (!active || !rainy || mode === 'off') return;
    const ready = getReadyContext();
    if (!ready) {
      rainTimer = null;
      return;
    }
    playRainDrop(ready.ac, getSceneDest(ready.ac, ready.dest), 0.9);
    const nextMs = 380 + Math.floor(Math.random() * 780);
    rainTimer = window.setTimeout(scheduleRain, nextMs);
  }

  function tick() {
    if (!active || mode === 'off') return;
    const ready = getReadyContext();
    if (!ready) {
      mainTimer = null;
      return;
    }
    stepCounter += 1;

    let nextMs = 6000;
    const { ac, dest } = ready;
    const bus = getSceneDest(ac, dest);

    if (mode === 'day') {
      const base = PENTATONIC_DAY[stepCounter % PENTATONIC_DAY.length];
      playGuqinNote(ac, bus, base, 0.026, 0, stepCounter % 3 === 0 ? 1.03 : 1.0);
      if (stepCounter % 2 === 0) {
        const second = PENTATONIC_DAY[(stepCounter + 2) % PENTATONIC_DAY.length];
        playGuqinNote(ac, bus, second, 0.018, 0.82);
      }
      nextMs = 5400 + Math.floor(Math.random() * 2800);
    } else if (mode === 'street') {
      const noteA = PENTATONIC_DAY[(stepCounter * 2) % PENTATONIC_DAY.length];
      const noteB = PENTATONIC_DAY[(stepCounter * 2 + 1) % PENTATONIC_DAY.length];
      playGuqinNote(ac, bus, noteA, 0.024, 0);
      playGuqinNote(ac, bus, noteB, 0.02, 0.45);
      if (stepCounter % 3 === 0) {
        playOperaClapper(ac, bus, 0.55, 1.05);
      }
      nextMs = 4800 + Math.floor(Math.random() * 2400);
    } else if (mode === 'night') {
      if (stepCounter % 2 === 1) {
        playWatchmanBeat(ac, bus, 0.78, 0);
      } else {
        const n = PENTATONIC_NIGHT[stepCounter % PENTATONIC_NIGHT.length];
        playGuqinNote(ac, bus, n * 0.5, 0.028, 0, 0.97);
      }
      nextMs = 6400 + Math.floor(Math.random() * 3200);
    } else if (mode === 'site') {
      playWoodenFish(ac, bus, 0.9, 0);
      if (stepCounter % 3 === 0) {
        const n = PENTATONIC_NIGHT[stepCounter % PENTATONIC_NIGHT.length];
        playGuqinNote(ac, bus, n * 0.5, 0.022, 0.55, 0.96);
      }
      nextMs = 2600 + Math.floor(Math.random() * 900);
    } else if (mode === 'peak_bride') {
      if (stepCounter % 2 === 1) {
        const slice = stepCounter % 4 === 1 ? SUONA_MOTIF.slice(0, 3) : SUONA_MOTIF.slice(2, 6);
        playDistantSuona(ac, bus, slice, 0.92, 0);
      } else {
        playWatchmanBeat(ac, bus, 0.65, 0);
      }
      nextMs = 5200 + Math.floor(Math.random() * 2200);
    } else if (mode === 'peak_temple') {
      if (stepCounter % 2 === 1) {
        playTempleGongAndDrum(ac, bus, 0.9, 0);
      } else {
        playDistantSuona(ac, bus, [587.33, 783.99, 659.25], 0.75, 0.15);
      }
      nextMs = 4600 + Math.floor(Math.random() * 1900);
    } else if (mode === 'peak_opera') {
      if (stepCounter % 2 === 1) {
        const slice = stepCounter % 4 === 1 ? ERHU_MOTIF.slice(0, 3) : ERHU_MOTIF.slice(3, 6);
        playErhuPhrase(ac, bus, slice, 0.95, 0);
      } else {
        playOperaClapper(ac, bus, 0.85, 0);
      }
      nextMs = 4900 + Math.floor(Math.random() * 2100);
    }

    mainTimer = window.setTimeout(tick, nextMs);
  }

  return {
    configure(nextMode: AmbientMode, nextRainy: boolean, isActive: boolean) {
      const modeChanged = nextMode !== mode;
      const changed = modeChanged || nextRainy !== rainy || isActive !== active;
      mode = nextMode;
      rainy = nextRainy;
      active = isActive;
      if (!active || mode === 'off') {
        clearTimers();
        fadeOutSceneBus();
        return;
      }
      if (modeChanged) {
        fadeOutSceneBus();
      }
      if (!changed && mainTimer !== null) return;
      clearTimers();
      // Slight gentle lead-in so transitions breathe naturally
      mainTimer = window.setTimeout(tick, 900);
      if (rainy) {
        rainTimer = window.setTimeout(scheduleRain, 600);
      }
    },
    preview(kind: FolkPreviewKind) {
      const ready = getReadyContext();
      if (!ready) return;
      const { ac, dest } = ready;
      if (kind === 'guqin') {
        playGuqinNote(ac, dest, 293.66, 0.04, 0, 1.03);
        playGuqinNote(ac, dest, 440.0, 0.032, 0.45);
      } else if (kind === 'watchman') {
        playWatchmanBeat(ac, dest, 1.0, 0);
      } else if (kind === 'suona') {
        playDistantSuona(ac, dest, SUONA_MOTIF.slice(0, 4), 1.05, 0);
      } else {
        playErhuPhrase(ac, dest, ERHU_MOTIF.slice(0, 3), 1.05, 0);
      }
    },
    stop() {
      active = false;
      clearTimers();
      fadeOutSceneBus();
    }
  };
}
