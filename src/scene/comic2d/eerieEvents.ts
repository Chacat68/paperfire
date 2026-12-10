import type { GameState } from '../../data/types';
import { CINNABAR, drawInkWashBlot } from './textures';

export type EerieEventKind =
  | 'window_silhouette'
  | 'window_handprint'
  | 'horse_glance'
  | 'doll_tilt'
  | 'cold_draft'
  | 'door_knock'
  | 'ledger_ink_bleed';

interface ActiveEvent {
  kind: EerieEventKind;
  startedAt: number;
  duration: number;
  seed: number;
}

interface JossPaperSlip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  scale: number;
  alpha: number;
}

export interface EerieSnapshot {
  /** -1..1 wind gust bending lanterns, garlands & incense smoke */
  windGust: number;
  /** 0..1 temporary dimming of warm lantern glow during a cold draft */
  lanternDim: number;
  /** 0..1 intensity of paper horse sideways eye-stare */
  horseGlance: number;
  /** 0..1 uncanny stiff head-tilt & narrow-eye jerk on D3 paper doll */
  dollTwitch: number;
  /** 0..1 ink/cinnabar stain blooming on the counter ledger */
  ledgerBleed: number;
  /** 0..1 door knock ripple phase (null if inactive) */
  doorKnockProgress: number | null;
  /** 0..1 passing shadow silhouette across main lattice window (null if inactive) */
  windowShadowProgress: number | null;
  windowShadowDir: number;
  /** 0..1 translucent ink palm print pressed onto window paper */
  windowHandAlpha: number;
  windowHandX: number;
  windowHandY: number;
}

export interface EerieEventController {
  update(seconds: number, dt: number, state: GameState, night: boolean, slow: boolean): EerieSnapshot;
  drawWindowPhenomena(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    ww: number,
    wh: number,
    snap: EerieSnapshot,
    night: boolean
  ): void;
  drawDoorKnockOverlay(ctx: CanvasRenderingContext2D, doorCx: number, doorCy: number, snap: EerieSnapshot): void;
  drawLedgerBleedOverlay(ctx: CanvasRenderingContext2D, lx: number, ly: number, snap: EerieSnapshot): void;
  drawForegroundPhenomena(
    ctx: CanvasRenderingContext2D,
    snap: EerieSnapshot,
    night: boolean,
    viewW?: number,
    viewH?: number
  ): void;
}

export function createEerieEventController(
  onTrigger?: (kind: EerieEventKind) => void
): EerieEventController {
  let rng = 20261125;
  const rand = () => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  let activeEvent: ActiveEvent | null = null;
  let nextEventAt = 3.2; // First subtle eerie beat happens early so player notices life in the scene!
  let lastKind: EerieEventKind | null = null;
  const jossSlips: JossPaperSlip[] = [];
  let nextSlipAt = 1.6;

  function pickEvent(state: GameState, night: boolean): EerieEventKind {
    const third = night && state.day === 3;
    const pool: EerieEventKind[] = [];

    if (third) {
      pool.push('doll_tilt', 'doll_tilt', 'cold_draft', 'window_handprint', 'door_knock', 'window_silhouette');
    } else if (night) {
      pool.push(
        'window_silhouette',
        'window_handprint',
        'horse_glance',
        'cold_draft',
        'door_knock',
        'ledger_ink_bleed'
      );
      if (state.h >= 8 || state.threat >= 3) {
        pool.push('window_handprint', 'cold_draft', 'door_knock');
      }
    } else {
      // Daytime: restrained, cold-humor / subtle uncanny moments
      pool.push('horse_glance', 'window_silhouette', 'cold_draft', 'ledger_ink_bleed');
      if (state.h >= 7) pool.push('window_handprint', 'door_knock');
    }

    const filtered = pool.filter((k) => k !== lastKind);
    const list = filtered.length ? filtered : pool;
    const chosen = list[Math.floor(rand() * list.length)];
    lastKind = chosen;
    return chosen;
  }

  function eventDuration(kind: EerieEventKind): number {
    switch (kind) {
      case 'window_silhouette':
        return 4.6;
      case 'window_handprint':
        return 4.2;
      case 'horse_glance':
        return 2.9;
      case 'doll_tilt':
        return 2.4;
      case 'cold_draft':
        return 3.4;
      case 'door_knock':
        return 2.8;
      case 'ledger_ink_bleed':
        return 4.0;
    }
  }

  function spawnJossSlip(night: boolean) {
    // 使用 0..1 归一化坐标，自动适配任意视口尺寸
    jossSlips.push({
      x: 0.14 + rand() * 0.72,
      y: 0.04 + rand() * 0.08,
      vx: (rand() - 0.5) * 0.012,
      vy: 0.026 + rand() * 0.022,
      rot: rand() * Math.PI * 2,
      rotSpeed: (rand() - 0.5) * 1.15,
      phase: rand() * Math.PI * 2,
      scale: 0.65 + rand() * 0.55,
      alpha: night ? 0.52 : 0.34
    });
  }

  function update(seconds: number, dt: number, state: GameState, night: boolean, slow: boolean): EerieSnapshot {
    const snap: EerieSnapshot = {
      windGust: 0,
      lanternDim: 0,
      horseGlance: 0,
      dollTwitch: 0,
      ledgerBleed: 0,
      doorKnockProgress: null,
      windowShadowProgress: null,
      windowShadowDir: 1,
      windowHandAlpha: 0,
      windowHandX: 0.32,
      windowHandY: 0.54
    };

    if (slow) {
      jossSlips.length = 0;
      return snap;
    }

    // 1. Trigger & advance scheduled micro-events
    if (activeEvent) {
      const progress = (seconds - activeEvent.startedAt) / activeEvent.duration;
      if (progress >= 1) {
        activeEvent = null;
        const baseGap = night ? (state.phase === 'site' ? 4.2 : 6.0) : 9.2;
        const yinSpeedup = Math.min(2.2, state.h * 0.14);
        nextEventAt = seconds + Math.max(3.2, baseGap - yinSpeedup) + rand() * 3.8;
      } else {
        const bell = Math.sin(progress * Math.PI);
        switch (activeEvent.kind) {
          case 'window_silhouette':
            snap.windowShadowProgress = progress;
            snap.windowShadowDir = activeEvent.seed > 0.5 ? 1 : -1;
            break;
          case 'window_handprint':
            snap.windowHandAlpha = Math.pow(bell, 0.75) * (night ? 0.72 : 0.48);
            snap.windowHandX = 0.24 + (activeEvent.seed * 0.46);
            snap.windowHandY = 0.44 + ((activeEvent.seed * 1.7) % 0.24);
            break;
          case 'horse_glance': {
            // Crisp snap-in, hold, snap-back
            const hold = progress < 0.16 ? progress / 0.16 : progress > 0.84 ? (1 - progress) / 0.16 : 1;
            snap.horseGlance = Math.max(0, Math.min(1, hold));
            break;
          }
          case 'doll_tilt': {
            const snapIn = progress < 0.18 ? progress / 0.18 : progress > 0.78 ? (1 - progress) / 0.22 : 1;
            snap.dollTwitch = Math.max(0, Math.min(1, snapIn));
            break;
          }
          case 'cold_draft':
            snap.windGust = Math.sin(progress * Math.PI) * (0.75 + 0.25 * Math.sin(progress * Math.PI * 5));
            snap.lanternDim = Math.sin(progress * Math.PI) * 0.62;
            break;
          case 'door_knock':
            snap.doorKnockProgress = progress;
            break;
          case 'ledger_ink_bleed':
            snap.ledgerBleed = Math.sin(progress * Math.PI);
            break;
        }
      }
    } else if (seconds >= nextEventAt) {
      const kind = pickEvent(state, night);
      activeEvent = {
        kind,
        startedAt: seconds,
        duration: eventDuration(kind),
        seed: rand()
      };
      onTrigger?.(kind);
    }

    // 2. Ambient fluttering joss paper slips (梁间纸钱飘落)
    const maxSlips = night || state.h >= 8 ? 5 : 2;
    if (seconds >= nextSlipAt && jossSlips.length < maxSlips) {
      spawnJossSlip(night);
      nextSlipAt = seconds + (night ? 2.4 + rand() * 3.0 : 5.5 + rand() * 4.5);
    }

    for (let i = jossSlips.length - 1; i >= 0; i--) {
      const s = jossSlips[i];
      s.x += (s.vx + Math.sin(seconds * 1.4 + s.phase) * 0.016 + snap.windGust * 0.045) * dt;
      s.y += s.vy * dt;
      s.rot += s.rotSpeed * dt;
      if (s.y > 0.68) {
        s.alpha -= dt * 0.65;
      }
      if (s.alpha <= 0.015 || s.y > 0.84) {
        jossSlips.splice(i, 1);
      }
    }

    return snap;
  }

  /** Draws exterior passing shadow & wet ink palm-print inside the clipped lattice window */
  function drawWindowPhenomena(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    ww: number,
    wh: number,
    snap: EerieSnapshot,
    night: boolean
  ) {
    // 1. Passing Republican-era silhouetted figure outside window (窗外缓步擦肩影)
    if (snap.windowShadowProgress !== null) {
      const p = snap.windowShadowProgress;
      // Ease with brief unsettling pause right in the middle of the window!
      const paused =
        p < 0.36
          ? (p / 0.36) * 0.45
          : p < 0.64
            ? 0.45 + ((p - 0.36) / 0.28) * 0.08
            : 0.53 + ((p - 0.64) / 0.36) * 0.47;
      const sx = snap.windowShadowDir > 0 ? wx - 42 + paused * (ww + 84) : wx + ww + 42 - paused * (ww + 84);
      const sy = wy + wh - 12;
      const fade = Math.sin(p * Math.PI);

      ctx.save();
      ctx.globalAlpha = fade * (night ? 0.68 : 0.42);
      ctx.fillStyle = '#0d0e0f';

      // Tall gaunt shadow with Republican-era fedora/scholar hat brim & long coat
      ctx.beginPath();
      ctx.ellipse(sx, sy - 118, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Hat brim
      ctx.beginPath();
      ctx.ellipse(sx, sy - 134, 34, 6, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 16, sy - 150, 32, 18);
      // Shoulders & long draping silhouette
      ctx.beginPath();
      ctx.moveTo(sx - 14, sy - 96);
      ctx.lineTo(sx + 14, sy - 96);
      ctx.lineTo(sx + 44, sy - 66);
      ctx.lineTo(sx + 38, sy + 18);
      ctx.lineTo(sx - 38, sy + 18);
      ctx.lineTo(sx - 44, sy - 66);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Translucent ink palm-print pressed against the rice paper window (窗纸手印)
    if (snap.windowHandAlpha > 0.02) {
      const hx = wx + ww * snap.windowHandX;
      const hy = wy + wh * snap.windowHandY;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-0.14);
      ctx.globalAlpha = snap.windowHandAlpha;
      drawInkWashBlot(ctx, 0, 4, 26, 30, 0.5, '12, 12, 13');
      ctx.fillStyle = '#111112';
      // Palm
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Soft blurred shadowy handprint (no thick cartoon stroke)
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(14, 18, 20, 0.72)';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      const fingers: Array<[number, number, number, number]> = [
        [-12, 6, -21, -5],
        [-8, -4, -12, -23],
        [-2, -6, -3, -27],
        [4, -5, 6, -25],
        [10, -2, 14, -18]
      ];
      for (const [fx1, fy1, fx2, fy2] of fingers) {
        ctx.beginPath();
        ctx.moveTo(fx1, fy1);
        ctx.lineTo(fx2, fy2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** Draws subtle restrained cinnabar-mist sonic ripples on the wooden door (zero comic SFX text) */
  function drawDoorKnockOverlay(
    ctx: CanvasRenderingContext2D,
    doorCx: number,
    doorCy: number,
    snap: EerieSnapshot
  ) {
    if (snap.doorKnockProgress === null) return;
    const p = snap.doorKnockProgress;
    const knocks = [0.0, 0.28, 0.56];
    ctx.save();
    for (const start of knocks) {
      const local = (p - start) / 0.42;
      if (local <= 0 || local >= 1) continue;
      const r = 18 + local * 96;
      const alpha = (1 - local) * 0.44;
      ctx.strokeStyle = `rgba(198, 52, 40, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4 * (1 - local * 0.45);
      ctx.beginPath();
      ctx.arc(doorCx, doorCy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Draws a creeping sumi/cinnabar ink stain blooming on the open ledger page */
  function drawLedgerBleedOverlay(
    ctx: CanvasRenderingContext2D,
    lx: number,
    ly: number,
    snap: EerieSnapshot
  ) {
    if (snap.ledgerBleed <= 0.03) return;
    const r = 4 + snap.ledgerBleed * 16;
    ctx.save();
    drawInkWashBlot(ctx, lx + 24, ly - 1, r * 1.25, r * 0.72, snap.ledgerBleed * 0.55, '156, 31, 24');
    drawInkWashBlot(ctx, lx + 26, ly, r * 0.6, r * 0.42, snap.ledgerBleed * 0.65, '10, 14, 16');
    ctx.restore();
  }

  /**
   * 民国阴冷民俗短剧风前景微特效（零粗黑描边漫画贴纸、零漫画拟声字）：
   * 1. 柔焦飘落旧黄纸钱与暗灰纸屑
   * 2. 穿堂阴风冷青雾带
   * 3. 门心极轻朱砂声波暗纹
   */
  function drawForegroundPhenomena(
    ctx: CanvasRenderingContext2D,
    snap: EerieSnapshot,
    night: boolean,
    viewW = 1280,
    viewH = 800
  ) {
    // 1. 柔焦薄宣纸钱（无生硬黑边，模拟电影前景浅景深飘落）
    for (const s of jossSlips) {
      const px = s.x * viewW;
      const py = s.y * viewH;
      const tiltScale = 0.35 + 0.65 * Math.abs(Math.cos(s.rot * 1.4));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s.rot);
      ctx.scale(s.scale, s.scale * tiltScale);
      ctx.globalAlpha = s.alpha;

      // 极柔微光纸片体，边缘羽化不抢人物主体
      const grad = ctx.createLinearGradient(-10, -14, 10, 14);
      if (night) {
        grad.addColorStop(0, 'rgba(214, 206, 178, 0.72)');
        grad.addColorStop(1, 'rgba(136, 152, 146, 0.42)');
      } else {
        grad.addColorStop(0, 'rgba(222, 204, 166, 0.56)');
        grad.addColorStop(1, 'rgba(164, 148, 122, 0.3)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-9, -13);
      ctx.lineTo(9, -13);
      ctx.lineTo(8, 13);
      ctx.lineTo(-8, 13);
      ctx.closePath();
      ctx.fill();

      // 镂空方孔（用柔和暗青底色表现透光感）
      ctx.fillStyle = night ? 'rgba(8, 14, 18, 0.72)' : 'rgba(22, 28, 30, 0.38)';
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }

    // 2. 穿堂阴风：流动的湿冷青雾丝带（替代旧漫画白线条与「呼——」拟声字）
    if (snap.windGust > 0.06) {
      ctx.save();
      const a = snap.windGust * (night ? 0.22 : 0.14);
      for (let i = 0; i < 3; i++) {
        const wy = viewH * (0.34 + i * 0.16);
        const wx = viewW * (0.2 + ((i * 0.27 + snap.windGust * 0.35) % 0.65));
        const g = ctx.createRadialGradient(wx, wy, 10, wx, wy, viewW * 0.24);
        g.addColorStop(0, `rgba(110, 168, 172, ${a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(110, 168, 172, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(wx, wy, viewW * 0.26, 46, -0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 门心轻叩朱砂涟漪（静默细思极恐，无浮空文字）
    if (snap.doorKnockProgress !== null) {
      drawDoorKnockOverlay(ctx, viewW * 0.5, viewH * 0.44, snap);
    }
  }

  return {
    update,
    drawWindowPhenomena,
    drawDoorKnockOverlay,
    drawLedgerBleedOverlay,
    drawForegroundPhenomena
  };
}

export { CINNABAR };
