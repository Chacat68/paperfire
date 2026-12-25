import {
  AMBIENT_MODE_LABELS,
  createSoundscapeScheduler,
  type AmbientMode,
  type FolkPreviewKind
} from './soundscape';

export { AMBIENT_MODE_LABELS, resolveAmbientScene, type AmbientMode, type AmbientSceneSpec, type FolkPreviewKind } from './soundscape';

const AUDIO_KEY = 'paperfire-audio-1';
const VOLUME_KEY = 'paperfire-volume-1';
const SFX_VOLUME_KEY = 'paperfire-sfx-vol-1';
const AMBIENT_VOLUME_KEY = 'paperfire-amb-vol-1';

export type ViralAudioKind =
  | 'courier'
  | 'surgeon'
  | 'senior'
  | 'zodiac_goat'
  | 'jester'
  | 'puppets'
  | 'drowned_student';

export interface SfxEngine {
  readonly enabled: boolean;
  readonly volume: number;
  readonly sfxVolume: number;
  readonly ambientVolume: number;
  readonly ambientMode: AmbientMode;
  readonly ambientLabel: string;
  toggle(): boolean;
  setVolume(value: number): number;
  setSfxVolume(value: number): number;
  setAmbientVolume(value: number): number;
  setAmbient(mode: AmbientMode, opts?: { rainy?: boolean; label?: string }): void;
  previewFolkCue(kind: FolkPreviewKind): void;
  paper(): void;
  paperTear(): void;
  stamp(): void;
  lock(): void;
  omen(): void;
  dawn(): void;
  warn(): void;
  reward(): void;
  knock(): void;
  gust(): void;
  creak(): void;
  slap(): void;
  badEnd(): void;
  redThreadSnap(): void;
  mirrorReveal(): void;
  bellChime(): void;
  flameFlare(): void;
  incenseTap(): void;
  woodTap(): void;
  lanternSway(): void;
  abacus(): void;
  teaPour(): void;
  talkTick(eerie?: boolean): void;
  threatThump(heavy?: boolean): void;
  viralCue(kind: ViralAudioKind): void;
}

export function createSfx(): SfxEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let ambientBus: GainNode | null = null;
  let folkInstrumentBus: GainNode | null = null;
  let ambientNoiseGain: GainNode | null = null;
  let ambientDroneGain: GainNode | null = null;
  let ambientFilter: BiquadFilterNode | null = null;
  let ambientDroneOsc: OscillatorNode | null = null;
  let ambientBuilt = false;

  let enabled = true;
  let volume = 0.7;
  let sfxVolume = 0.85;
  let ambientVolume = 0.75;
  let desiredAmbient: AmbientMode = 'off';
  let desiredRainy = false;
  let currentAmbientLabel = AMBIENT_MODE_LABELS.off;
  let pendingCue: { fn: () => void; at: number } | null = null;
  let unlockBound = false;
  let unbindUnlock: (() => void) | null = null;
  let suspendTimer: number | null = null;
  let sharedNoiseBuf: AudioBuffer | null = null;

  function readSavedNum(key: string, fallback: number): number {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          return Math.max(0, Math.min(1, parsed));
        }
      }
    } catch {
      // ignore storage errors
    }
    return fallback;
  }

  try {
    const saved = localStorage.getItem(AUDIO_KEY) ?? sessionStorage.getItem(AUDIO_KEY);
    enabled = saved !== 'off';
    volume = readSavedNum(VOLUME_KEY, 0.7);
    sfxVolume = readSavedNum(SFX_VOLUME_KEY, 0.85);
    ambientVolume = readSavedNum(AMBIENT_VOLUME_KEY, 0.75);
  } catch {
    // ignore storage errors
  }

  const scheduler = createSoundscapeScheduler(() => {
    if (!ctx || ctx.state !== 'running' || !folkInstrumentBus) return null;
    if (!enabled || volume <= 0.001 || ambientVolume <= 0.001) return null;
    return { ac: ctx, dest: folkInstrumentBus };
  });

  function syncBusGains(ac: AudioContext) {
    if (masterGain) {
      const target = enabled ? Math.max(0.0001, volume) : 0.0001;
      masterGain.gain.setTargetAtTime(target, ac.currentTime, 0.05);
    }
    if (sfxBus) {
      sfxBus.gain.setTargetAtTime(Math.max(0.0001, sfxVolume), ac.currentTime, 0.05);
    }
    if (ambientBus) {
      ambientBus.gain.setTargetAtTime(Math.max(0.0001, ambientVolume), ac.currentTime, 0.08);
    }
  }

  function ensureAmbientNodes(ac: AudioContext) {
    if (ambientBuilt || !ambientBus) return;
    ambientBuilt = true;

    // 3-second soft smoothed noise buffer for subtle paper-shop air & cold draft
    const dur = 3;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.045 * white) / 1.045;
      // Fade edges slightly for seamless loop
      const edge = Math.min(1, i / 1200, (len - 1 - i) / 1200);
      ch[i] = last * 2.4 * edge;
    }

    const noiseSrc = ac.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    ambientFilter = ac.createBiquadFilter();
    ambientFilter.type = 'bandpass';
    ambientFilter.frequency.value = 420;
    ambientFilter.Q.value = 0.85;

    ambientNoiseGain = ac.createGain();
    ambientNoiseGain.gain.value = 0.0001;
    noiseSrc.connect(ambientFilter).connect(ambientNoiseGain).connect(ambientBus);
    noiseSrc.start();

    ambientDroneOsc = ac.createOscillator();
    ambientDroneOsc.type = 'sine';
    ambientDroneOsc.frequency.value = 110;
    ambientDroneGain = ac.createGain();
    ambientDroneGain.gain.value = 0.0001;
    ambientDroneOsc.connect(ambientDroneGain).connect(ambientBus);
    ambientDroneOsc.start();
  }

  function applyAmbient(ac: AudioContext) {
    const ambientAudible = enabled && volume > 0.001 && ambientVolume > 0.001 && desiredAmbient !== 'off' && ac.state === 'running';
    if (!ambientAudible) {
      if (ambientNoiseGain) ambientNoiseGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.18);
      if (ambientDroneGain) ambientDroneGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.18);
      scheduler.configure(desiredAmbient, desiredRainy, false);
      return;
    }

    ensureAmbientNodes(ac);
    if (!ambientFilter || !ambientNoiseGain || !ambientDroneOsc || !ambientDroneGain) return;

    const now = ac.currentTime;
    const rainNoiseBoost = desiredRainy ? 0.006 : 0;
    if (desiredAmbient === 'day') {
      ambientFilter.frequency.setTargetAtTime(desiredRainy ? 680 : 520, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.011 + rainNoiseBoost, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.0001, now, 0.3);
    } else if (desiredAmbient === 'street') {
      ambientFilter.frequency.setTargetAtTime(desiredRainy ? 760 : 620, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.015 + rainNoiseBoost, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.0001, now, 0.3);
    } else if (desiredAmbient === 'night') {
      ambientFilter.frequency.setTargetAtTime(260, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.017 + rainNoiseBoost, now, 0.35);
      ambientDroneOsc.frequency.setTargetAtTime(110, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.005, now, 0.4);
    } else if (desiredAmbient === 'peak_bride') {
      ambientFilter.frequency.setTargetAtTime(320, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.02 + rainNoiseBoost, now, 0.35);
      ambientDroneOsc.frequency.setTargetAtTime(116.54, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.0072, now, 0.4);
    } else if (desiredAmbient === 'peak_temple') {
      ambientFilter.frequency.setTargetAtTime(380, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.021 + rainNoiseBoost, now, 0.35);
      ambientDroneOsc.frequency.setTargetAtTime(98, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.0078, now, 0.4);
    } else if (desiredAmbient === 'peak_opera') {
      ambientFilter.frequency.setTargetAtTime(290, now, 0.35);
      ambientNoiseGain.gain.setTargetAtTime(0.018 + rainNoiseBoost, now, 0.35);
      ambientDroneOsc.frequency.setTargetAtTime(103.83, now, 0.35);
      ambientDroneGain.gain.setTargetAtTime(0.0068, now, 0.4);
    } else {
      // 'site' — tighter cold draft + low fifth resonance
      ambientFilter.frequency.setTargetAtTime(340, now, 0.3);
      ambientNoiseGain.gain.setTargetAtTime(0.022 + rainNoiseBoost, now, 0.3);
      ambientDroneOsc.frequency.setTargetAtTime(98, now, 0.3);
      ambientDroneGain.gain.setTargetAtTime(0.008, now, 0.35);
    }

    scheduler.configure(desiredAmbient, desiredRainy, true);
  }

  function cancelScheduledSuspend() {
    if (suspendTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(suspendTimer);
      suspendTimer = null;
    }
  }

  function scheduleSuspend(ac: AudioContext) {
    if (typeof window === 'undefined' || ac.state !== 'running') return;
    cancelScheduledSuspend();
    suspendTimer = window.setTimeout(() => {
      suspendTimer = null;
      const shouldSuspend =
        !enabled ||
        volume <= 0.001 ||
        (desiredAmbient === 'off' && typeof document !== 'undefined' && document.hidden);
      if (shouldSuspend && ctx === ac && ac.state === 'running') {
        ac.suspend().catch(() => {});
      }
    }, 180);
  }

  function clearGestureUnlock() {
    if (unbindUnlock) {
      unbindUnlock();
      unbindUnlock = null;
    }
    unlockBound = false;
  }

  function getSharedNoiseBuffer(ac: AudioContext): AudioBuffer {
    if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ac.sampleRate) {
      return sharedNoiseBuf;
    }
    const len = Math.max(1, Math.floor(ac.sampleRate * 2));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    sharedNoiseBuf = buf;
    return buf;
  }

  function bindGestureUnlock() {
    if (unlockBound || typeof window === 'undefined' || !enabled) return;
    unlockBound = true;
    const onGesture = () => {
      if (!enabled) {
        clearGestureUnlock();
        return;
      }
      const ac = ensure();
      if (!ac) return;
      const flush = () => {
        if (ac.state !== 'running') return;
        applyAmbient(ac);
        const queued = pendingCue;
        pendingCue = null;
        if (queued && Date.now() - queued.at < 8000) {
          queued.fn();
        }
        clearGestureUnlock();
      };
      if (ac.state === 'suspended') {
        ac.resume().then(flush).catch(() => {});
      } else {
        flush();
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('touchend', onGesture, { passive: true });
    window.addEventListener('click', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    unbindUnlock = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('touchend', onGesture);
      window.removeEventListener('click', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }

  function ensure(): AudioContext | null {
    if (!enabled || volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    cancelScheduledSuspend();
    if (!ctx) {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? Math.max(0.0001, volume) : 0.0001;
      masterGain.connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = Math.max(0.0001, sfxVolume);
      sfxBus.connect(masterGain);

      ambientBus = ctx.createGain();
      ambientBus.gain.value = Math.max(0.0001, ambientVolume);
      ambientBus.connect(masterGain);

      // 中式老屋远巷回声链：干声直通 + 340ms 暖色低通延迟反馈，营造隔雾传声的空间纵深
      folkInstrumentBus = ctx.createGain();
      folkInstrumentBus.gain.value = 1;
      folkInstrumentBus.connect(ambientBus);

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1350;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.26;
      const wet = ctx.createGain();
      wet.gain.value = 0.32;

      folkInstrumentBus.connect(delay);
      delay.connect(damp);
      damp.connect(wet).connect(ambientBus);
      damp.connect(feedback).connect(delay);
    }
    if (ctx.state === 'suspended') {
      bindGestureUnlock();
      const targetCtx = ctx;
      targetCtx
        .resume()
        .then(() => {
          if (ctx === targetCtx && targetCtx.state === 'running') {
            syncBusGains(targetCtx);
            applyAmbient(targetCtx);
          }
        })
        .catch(() => {});
    }
    return ctx;
  }

  function runOrQueue(fn: (ac: AudioContext) => void) {
    const ac = ensure();
    if (!ac) return;
    if (ac.state !== 'running') {
      pendingCue = {
        at: Date.now(),
        fn: () => {
          if (ctx && ctx.state === 'running' && enabled && volume > 0.001) fn(ctx);
        }
      };
      bindGestureUnlock();
      return;
    }
    fn(ac);
  }

  function noise(ac: AudioContext, dur: number, freq: number, q: number, gainVal: number, delay = 0) {
    if (!sfxBus || sfxVolume <= 0.001) return;
    const safeDur = Math.max(0.02, dur);
    const buf = getSharedNoiseBuffer(ac);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const maxOffset = Math.max(0, buf.duration - safeDur - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ac.createGain();
    const t0 = ac.currentTime + delay;
    const attack = Math.min(0.015, safeDur * 0.35);
    const peakGain = Math.max(0.0002, gainVal);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peakGain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
    src.connect(filter).connect(g).connect(sfxBus);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(t0, offset, safeDur + 0.01);
  }

  function tone(
    ac: AudioContext,
    type: OscillatorType,
    f1: number,
    f2: number,
    dur: number,
    gainVal: number,
    delay = 0
  ) {
    if (!sfxBus || sfxVolume <= 0.001) return;
    const safeDur = Math.max(0.02, dur);
    const osc = ac.createOscillator();
    osc.type = type;
    const t0 = ac.currentTime + delay;
    osc.frequency.setValueAtTime(f1, t0);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, t0 + safeDur);
    const g = ac.createGain();
    const attack = Math.min(0.014, safeDur * 0.35);
    const peakGain = Math.max(0.0002, gainVal);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peakGain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
    osc.connect(g).connect(sfxBus);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t0);
    osc.stop(t0 + safeDur + 0.02);
  }

  return {
    get enabled() {
      return enabled;
    },
    get volume() {
      return volume;
    },
    get sfxVolume() {
      return sfxVolume;
    },
    get ambientVolume() {
      return ambientVolume;
    },
    get ambientMode() {
      return desiredAmbient;
    },
    get ambientLabel() {
      return currentAmbientLabel;
    },
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem(AUDIO_KEY, enabled ? 'on' : 'off');
      } catch {
        // ignore
      }
      if (!enabled) {
        clearGestureUnlock();
        scheduler.stop();
        if (ctx) {
          syncBusGains(ctx);
          applyAmbient(ctx);
          scheduleSuspend(ctx);
        }
        return enabled;
      }
      const ac = ensure();
      if (ac) {
        syncBusGains(ac);
        applyAmbient(ac);
      }
      this.paper();
      return enabled;
    },
    setVolume(value: number) {
      volume = Math.max(0, Math.min(1, value));
      try {
        localStorage.setItem(VOLUME_KEY, String(volume));
      } catch {
        // ignore
      }
      if (volume > 0 && !enabled) {
        enabled = true;
        try {
          localStorage.setItem(AUDIO_KEY, 'on');
        } catch {
          // ignore
        }
      }
      if (volume <= 0.001) {
        scheduler.stop();
        if (ctx) {
          syncBusGains(ctx);
          applyAmbient(ctx);
          scheduleSuspend(ctx);
        }
        return volume;
      }
      const ac = ensure();
      if (ac) {
        syncBusGains(ac);
        applyAmbient(ac);
      }
      return volume;
    },
    setSfxVolume(value: number) {
      sfxVolume = Math.max(0, Math.min(1, value));
      try {
        localStorage.setItem(SFX_VOLUME_KEY, String(sfxVolume));
      } catch {
        // ignore
      }
      if (ctx) {
        syncBusGains(ctx);
      }
      return sfxVolume;
    },
    setAmbientVolume(value: number) {
      ambientVolume = Math.max(0, Math.min(1, value));
      try {
        localStorage.setItem(AMBIENT_VOLUME_KEY, String(ambientVolume));
      } catch {
        // ignore
      }
      if (ambientVolume > 0.001 && enabled && volume > 0.001) {
        const ac = ensure();
        if (ac) {
          syncBusGains(ac);
          applyAmbient(ac);
        }
      } else if (ctx) {
        syncBusGains(ctx);
        applyAmbient(ctx);
      }
      return ambientVolume;
    },
    setAmbient(mode: AmbientMode, opts?: { rainy?: boolean; label?: string }) {
      desiredAmbient = mode;
      desiredRainy = Boolean(opts?.rainy);
      currentAmbientLabel = opts?.label ?? AMBIENT_MODE_LABELS[mode];
      if (!enabled || volume <= 0.001 || ambientVolume <= 0.001) {
        if (ctx) {
          applyAmbient(ctx);
          if (!enabled || volume <= 0.001) scheduleSuspend(ctx);
        } else {
          scheduler.stop();
        }
        return;
      }
      if (mode === 'off') {
        if (ctx) {
          applyAmbient(ctx);
          if (typeof document !== 'undefined' && document.hidden) {
            scheduleSuspend(ctx);
          }
        } else {
          scheduler.stop();
        }
        return;
      }
      cancelScheduledSuspend();
      if (ctx) {
        if (ctx.state === 'suspended') {
          const targetCtx = ctx;
          targetCtx
            .resume()
            .then(() => {
              if (ctx === targetCtx && targetCtx.state === 'running') {
                syncBusGains(targetCtx);
                applyAmbient(targetCtx);
              }
            })
            .catch(() => {
              bindGestureUnlock();
            });
        } else if (ctx.state === 'running') {
          applyAmbient(ctx);
        }
      } else {
        bindGestureUnlock();
      }
    },
    previewFolkCue(kind: FolkPreviewKind) {
      runOrQueue(() => {
        if (ambientVolume <= 0.001) return;
        scheduler.preview(kind);
      });
    },
    paper() {
      runOrQueue((ac) => noise(ac, 0.11, 1550, 1.2, 0.045));
    },
    paperTear() {
      runOrQueue((ac) => {
        if (!sfxBus || sfxVolume <= 0.001) return;
        const dur = 0.44;
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        // 沿锯齿孔逐齿撕裂的颗粒质感（高频颗粒脉冲 + 纤维持续沙沙声）
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const teeth = 0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 34));
          const env = t < 0.08 ? t / 0.08 : Math.pow(1 - (t - 0.08) / 0.92, 0.65);
          data[i] = (Math.random() * 2 - 1) * teeth * env;
        }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const hp = ac.createBiquadFilter();
        hp.type = 'bandpass';
        hp.Q.value = 1.45;
        const t0 = ac.currentTime;
        hp.frequency.setValueAtTime(1750, t0);
        hp.frequency.exponentialRampToValueAtTime(3900, t0 + 0.24);
        hp.frequency.exponentialRampToValueAtTime(2200, t0 + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.115, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.078, t0 + 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(hp).connect(g).connect(sfxBus);
        src.onended = () => {
          src.disconnect();
          hp.disconnect();
          g.disconnect();
        };
        src.start(t0);
        // 撕离后纸张轻飘落纸声
        noise(ac, 0.16, 1080, 0.9, 0.036, 0.3);
      });
    },
    stamp() {
      runOrQueue((ac) => {
        tone(ac, 'triangle', 155, 62, 0.11, 0.09);
        noise(ac, 0.06, 900, 1.8, 0.04);
      });
    },
    lock() {
      runOrQueue((ac) => {
        tone(ac, 'square', 220, 120, 0.045, 0.035, 0);
        tone(ac, 'triangle', 145, 78, 0.09, 0.08, 0.07);
        tone(ac, 'sine', 196, 174, 0.42, 0.04, 0.1);
      });
    },
    omen() {
      runOrQueue((ac) => {
        tone(ac, 'sine', 164, 152, 0.72, 0.055, 0);
        tone(ac, 'triangle', 329, 311, 0.55, 0.022, 0.06);
      });
    },
    dawn() {
      runOrQueue((ac) => {
        tone(ac, 'sine', 392, 392, 0.36, 0.04, 0);
        tone(ac, 'sine', 523.25, 523.25, 0.52, 0.038, 0.13);
      });
    },
    warn() {
      runOrQueue((ac) => tone(ac, 'triangle', 260, 180, 0.16, 0.055));
    },
    reward() {
      runOrQueue((ac) => {
        tone(ac, 'sine', 587.33, 587.33, 0.14, 0.036, 0);
        tone(ac, 'sine', 880, 880, 0.28, 0.032, 0.09);
      });
    },
    knock() {
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      for (const d of [0, 0.24, 0.5]) {
        tone(ac, 'triangle', 122, 68, 0.08, 0.045, d);
        noise(ac, 0.045, 520, 2.2, 0.024, d);
      }
    },
    gust() {
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      noise(ac, 0.9, 420, 1.1, 0.025, 0);
      tone(ac, 'sine', 190, 132, 0.85, 0.014, 0.05);
    },
    creak() {
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      tone(ac, 'sawtooth', 320, 240, 0.12, 0.01, 0);
      noise(ac, 0.09, 1350, 2.4, 0.018, 0.02);
    },
    slap() {
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      noise(ac, 0.09, 780, 1.5, 0.032, 0);
    },
    badEnd() {
      runOrQueue((ac) => {
        tone(ac, 'sine', 130.8, 98, 1.2, 0.065, 0);
        tone(ac, 'triangle', 196, 146.8, 0.95, 0.035, 0.08);
      });
    },
    redThreadSnap() {
      runOrQueue((ac) => {
        // 弹线测邪：紧绷墨线「崩」然弹响
        tone(ac, 'sawtooth', 720, 210, 0.14, 0.036, 0);
        tone(ac, 'triangle', 480, 165, 0.18, 0.032, 0.03);
        noise(ac, 0.06, 2100, 2.2, 0.03, 0);
      });
    },
    mirrorReveal() {
      runOrQueue((ac) => {
        // 破旧铜镜：空灵古铜共鸣嗡响
        tone(ac, 'sine', 880, 868, 0.45, 0.028, 0);
        tone(ac, 'triangle', 1320, 1296, 0.36, 0.018, 0.04);
        tone(ac, 'sine', 440, 434, 0.52, 0.022, 0.08);
      });
    },
    bellChime() {
      runOrQueue((ac) => {
        // 镇魂铜铃：清脆古铜泛音叠鸣（微失谐古铃质感）
        tone(ac, 'sine', 1318.5, 1312, 0.72, 0.032, 0);
        tone(ac, 'sine', 2637, 2618, 0.44, 0.016, 0);
        tone(ac, 'triangle', 1975.5, 1952, 0.38, 0.014, 0.015);
        noise(ac, 0.035, 3400, 3.2, 0.018, 0);
      });
    },
    flameFlare() {
      runOrQueue((ac) => {
        // 挑亮煤油灯 / 平安烛：火舌轻窜呼声 + 细微灯花噼啪
        noise(ac, 0.24, 620, 1.0, 0.036, 0);
        tone(ac, 'sine', 260, 410, 0.14, 0.016, 0.01);
        noise(ac, 0.035, 2900, 2.8, 0.024, 0.06);
        noise(ac, 0.025, 3600, 3.1, 0.016, 0.14);
      });
    },
    incenseTap() {
      runOrQueue((ac) => {
        // 铜香炉拨灰续香：古铜器轻鸣 + 青烟细丝微响
        tone(ac, 'sine', 740, 732, 0.42, 0.024, 0);
        tone(ac, 'triangle', 1480, 1456, 0.22, 0.012, 0.01);
        noise(ac, 0.28, 2200, 1.6, 0.02, 0.04);
      });
    },
    woodTap() {
      runOrQueue((ac) => {
        // 轻叩老榆木柜台：厚实中空木案轻响
        tone(ac, 'triangle', 186, 108, 0.075, 0.055, 0);
        tone(ac, 'sine', 340, 220, 0.055, 0.024, 0);
        noise(ac, 0.04, 780, 2.4, 0.026, 0);
      });
    },
    lanternSway() {
      runOrQueue((ac) => {
        // 轻触红灯笼：竹骨微吱 + 薄宣纸壳轻沙声
        tone(ac, 'sine', 420, 355, 0.11, 0.014, 0);
        noise(ac, 0.16, 1680, 1.35, 0.032, 0.01);
        noise(ac, 0.12, 1280, 1.1, 0.02, 0.11);
      });
    },
    abacus() {
      runOrQueue((ac) => {
        // 杂货铺红木算盘珠三连清脆拨响
        for (const [d, f] of [
          [0, 1420],
          [0.055, 1680],
          [0.115, 1520]
        ] as Array<[number, number]>) {
          tone(ac, 'triangle', f, f * 0.62, 0.032, 0.036, d);
          noise(ac, 0.025, 2200, 2.8, 0.022, d);
        }
      });
    },
    teaPour() {
      runOrQueue((ac) => {
        // 德昌茶楼：青花瓷盏轻碰 + 热茶微涌
        tone(ac, 'sine', 2093, 2060, 0.28, 0.018, 0);
        tone(ac, 'sine', 3136, 3090, 0.18, 0.01, 0.01);
        noise(ac, 0.24, 1450, 1.4, 0.022, 0.05);
      });
    },
    talkTick(eerie = false) {
      const ac = ensure();
      if (!ac || ac.state !== 'running') return;
      // 极轻克制的逐字对白起音（活人温润竹木点声 / 诡客幽沉宣纸轻擦）
      const jitter = 0.94 + Math.random() * 0.12;
      if (eerie) {
        tone(ac, 'sine', 245 * jitter, 205 * jitter, 0.032, 0.0085, 0);
        noise(ac, 0.022, 1180 * jitter, 2.2, 0.006, 0);
      } else {
        tone(ac, 'triangle', 430 * jitter, 340 * jitter, 0.026, 0.009, 0);
      }
    },
    threatThump(heavy = false) {
      runOrQueue((ac) => {
        // 夜履约高压心跳 / 镇煞震荡闷响
        tone(ac, 'sine', heavy ? 86 : 104, heavy ? 42 : 58, heavy ? 0.28 : 0.18, heavy ? 0.075 : 0.048, 0);
        noise(ac, heavy ? 0.09 : 0.05, 320, 1.6, heavy ? 0.032 : 0.018, 0);
      });
    },
    viralCue(kind: ViralAudioKind) {
      runOrQueue((ac) => {
        if (kind === 'courier') {
          // 4:44 外卖员：略带诡异失真的电子「叮—咚」接单铃 + 盒盖闷响
          tone(ac, 'sine', 987.8, 976, 0.16, 0.042, 0);
          tone(ac, 'sine', 740, 724, 0.34, 0.044, 0.14);
          noise(ac, 0.06, 360, 2.2, 0.028, 0.24);
        } else if (kind === 'surgeon') {
          // 笑面诡医：手术器械清脆金属轻敲 + 药液滴答
          tone(ac, 'triangle', 2240, 2120, 0.18, 0.026, 0);
          tone(ac, 'sine', 3180, 2980, 0.24, 0.018, 0.05);
          tone(ac, 'sine', 820, 520, 0.09, 0.026, 0.22);
        } else if (kind === 'senior') {
          // 血红衣学姐：空灵小提琴拉弦泛音 + 骤然「崩」断弦滑落
          tone(ac, 'sawtooth', 659.25, 666, 0.32, 0.016, 0);
          tone(ac, 'sine', 1318.5, 1300, 0.32, 0.015, 0);
          tone(ac, 'sawtooth', 784, 210, 0.14, 0.032, 0.31);
          noise(ac, 0.05, 1900, 1.8, 0.026, 0.31);
        } else if (kind === 'zodiac_goat') {
          // 生肖「人羊」：黄铜怀表精准清脆三连滴答
          for (const [d, f] of [
            [0, 1680],
            [0.18, 1320],
            [0.36, 1680]
          ] as Array<[number, number]>) {
            tone(ac, 'square', f, f * 0.72, 0.024, 0.022, d);
            noise(ac, 0.022, 2400, 3.0, 0.018, d);
          }
        } else if (kind === 'jester') {
          // 坐忘红中客：三颗白骨骰子急促滚碗碰撞声
          for (const [d, f] of [
            [0, 1180],
            [0.065, 1460],
            [0.12, 1020],
            [0.19, 1580],
            [0.27, 940]
          ] as Array<[number, number]>) {
            tone(ac, 'triangle', f, f * 0.65, 0.035, 0.032, d);
            noise(ac, 0.028, 1750, 2.2, 0.02, d);
          }
        } else if (kind === 'drowned_student') {
          // 南旧桥溺死女学生：冰冷河水三连滴答 + 桥底空灵叹息泛音
          tone(ac, 'sine', 1120, 620, 0.08, 0.032, 0);
          tone(ac, 'sine', 960, 540, 0.09, 0.028, 0.16);
          tone(ac, 'sine', 330, 312, 0.52, 0.022, 0.24);
          noise(ac, 0.22, 520, 1.4, 0.018, 0.18);
        } else {
          // 镜廊双生提线木偶师：木关节「咯哒」拧转 + 绷紧朱砂细丝拨颤
          tone(ac, 'triangle', 460, 290, 0.05, 0.044, 0);
          tone(ac, 'triangle', 540, 310, 0.05, 0.04, 0.09);
          tone(ac, 'sine', 920, 860, 0.34, 0.024, 0.16);
          noise(ac, 0.045, 1200, 2.4, 0.02, 0.08);
        }
      });
    }
  };
}
