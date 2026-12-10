import type { GameState } from '../data/types';
import { resolveAqiPersonality } from '../data/immersion';
import { computeRecognitionState, getSystemProgressUnlocks, isNightPhase } from '../engine';

export type MascotMood = 'calm' | 'happy' | 'alert' | 'eerie' | 'night';

export interface SystemMascotController {
  sync(state: GameState): void;
  setPaused(paused: boolean): void;
  poke(): void;
}

const LOGICAL_W = 112;
const LOGICAL_H = 96;

/**
 * 纸火经营系统 · 趴在柜台左上角的水墨红袍小纸人契灵（「阿契」）
 * 黑白水墨连环画线描 + 一点朱砂风格，随口粮、阴气、功德与承认度实时变换神态。
 */
export function createSystemMascotController(onOpenSystem: () => void): SystemMascotController {
  const btn = document.getElementById('sys-mascot') as HTMLButtonElement | null;
  const canvas = document.getElementById('sys-mascot-canvas') as HTMLCanvasElement | null;
  const bubbleEl = document.getElementById('sys-mascot-bubble') as HTMLElement | null;
  const badgeEl = document.getElementById('sys-mascot-badge') as HTMLElement | null;
  const ctx = canvas?.getContext('2d') ?? null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  let hovered = false;
  let mood: MascotMood = 'calm';
  let hasRedeemable = false;
  let lastPts = -1;
  let happyUntil = 0;
  let pokeUntil = 0;
  let raf = 0;

  if (btn) {
    btn.addEventListener('mouseenter', () => {
      hovered = true;
      drawFrame(performance.now());
    });
    btn.addEventListener('mouseleave', () => {
      hovered = false;
      drawFrame(performance.now());
    });
    btn.addEventListener('focus', () => {
      hovered = true;
      drawFrame(performance.now());
    });
    btn.addEventListener('blur', () => {
      hovered = false;
      drawFrame(performance.now());
    });
    btn.addEventListener('click', () => {
      pokeUntil = performance.now() + 480;
      onOpenSystem();
    });
  }

  function ensureCanvasSize() {
    if (!canvas || !ctx) return 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(LOGICAL_W * dpr);
    const targetH = Math.round(LOGICAL_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return dpr;
  }

  function drawFlame(t: number, cx: number, cy: number) {
    if (!ctx) return;
    const sway = Math.sin(t * 3.1) * 2.2;
    const stretch = 1 + Math.sin(t * 5.3) * 0.1;
    const alertBoost = mood === 'alert' ? 1.24 : hovered ? 1.14 : 1;
    const rOuter = 7.2 * alertBoost;

    ctx.save();
    ctx.translate(cx + sway * 0.45, cy);

    // Subtle cinnabar halo behind flame
    const glow = ctx.createRadialGradient(0, -4, 1, 0, -4, 18 * alertBoost);
    if (mood === 'eerie') {
      glow.addColorStop(0, 'rgba(228, 70, 52, 0.62)');
      glow.addColorStop(0.55, 'rgba(138, 22, 24, 0.25)');
      glow.addColorStop(1, 'rgba(138, 22, 24, 0)');
    } else if (mood === 'alert') {
      glow.addColorStop(0, 'rgba(255, 92, 60, 0.78)');
      glow.addColorStop(0.6, 'rgba(205, 42, 28, 0.28)');
      glow.addColorStop(1, 'rgba(205, 42, 28, 0)');
    } else {
      glow.addColorStop(0, 'rgba(232, 92, 58, 0.56)');
      glow.addColorStop(0.6, 'rgba(182, 46, 30, 0.18)');
      glow.addColorStop(1, 'rgba(182, 46, 30, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -4, 18 * alertBoost, 0, Math.PI * 2);
    ctx.fill();

    // Outer cinnabar flame silhouette
    ctx.fillStyle = mood === 'alert' ? '#e5422e' : mood === 'eerie' ? '#c62822' : '#d23b2a';
    ctx.strokeStyle = '#181211';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(-rOuter, 2, -rOuter * 0.9, -7 * stretch, sway * 0.6, -15 * stretch * alertBoost);
    ctx.bezierCurveTo(rOuter * 0.9, -7 * stretch, rOuter, 2, 0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner warm paper-gold core
    ctx.fillStyle = mood === 'eerie' ? '#ffd5a6' : '#ffe9b8';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-rOuter * 0.45, 1, -rOuter * 0.4, -4 * stretch, sway * 0.3, -8.5 * stretch);
    ctx.bezierCurveTo(rOuter * 0.4, -4 * stretch, rOuter * 0.45, 1, 0, 2);
    ctx.closePath();
    ctx.fill();

    // Tiny floating ember / ink sparks
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.65 + i * 0.5) % 1;
      const sx = Math.sin(t * 2.4 + i * 3.1) * (5 + p * 4);
      const sy = -13 - p * 12;
      const a = Math.sin(p * Math.PI) * 0.78;
      ctx.fillStyle = hasRedeemable || i === 0 ? `rgba(255, 224, 160, ${a.toFixed(2)})` : `rgba(226, 78, 56, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.25 - p * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFrame(now: number) {
    if (!ctx || !canvas) return;
    ensureCanvasSize();
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    const t = reducedMotion.matches ? 0.4 : now * 0.001;
    const isHappy = mood === 'happy' || now < happyUntil || hovered;
    const isPoked = now < pokeUntil;
    const breath = Math.sin(t * 2.1) * 1.45;
    const pokeLift = isPoked ? -Math.sin(((pokeUntil - now) / 480) * Math.PI) * 4.5 : 0;
    const hoverLift = hovered ? -2.2 : 0;

    // Ledge line is at y = 84 (aligns cleanly with #stage top border, hands overhang ~9px inside top padding)
    const ledgeY = 84;
    const cx = 56;
    const headY = 56 + breath + hoverLift + pokeLift;

    // 1. Subtle floating talisman ribbon behind right hair bun
    ctx.save();
    const tailWave = Math.sin(t * 2.8) * 3.5;
    ctx.translate(cx + 23, headY - 4);
    ctx.rotate(0.28 + tailWave * 0.03);
    ctx.fillStyle = '#e7d7b7';
    ctx.strokeStyle = '#181211';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(13, -6 + tailWave * 0.35);
    ctx.lineTo(10, 4 + tailWave * 0.45);
    ctx.lineTo(14, 12 + tailWave * 0.55);
    ctx.lineTo(1, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red talisman brush stroke on ribbon
    ctx.strokeStyle = '#c43224';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, -1);
    ctx.lineTo(9, 1 + tailWave * 0.2);
    ctx.moveTo(5, 3);
    ctx.lineTo(9, 6 + tailWave * 0.25);
    ctx.stroke();
    ctx.restore();

    // 2. Cinnabar Paper-Flame floating above head
    drawFlame(t, cx, headY - 25);

    // 3. Tiny cinnabar-red paper shoulders/collar peeking behind forearms
    ctx.save();
    ctx.fillStyle = '#9e261c';
    ctx.strokeStyle = '#161110';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 28, ledgeY + 2);
    ctx.quadraticCurveTo(cx - 24, headY + 13, cx - 10, headY + 15);
    ctx.lineTo(cx + 10, headY + 15);
    ctx.quadraticCurveTo(cx + 24, headY + 13, cx + 28, ledgeY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp gold-cream traditional crossed collar (交领)
    ctx.strokeStyle = '#ead0a3';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx - 10, headY + 16);
    ctx.lineTo(cx + 3, ledgeY - 1);
    ctx.moveTo(cx + 10, headY + 16);
    ctx.lineTo(cx - 1, ledgeY - 4);
    ctx.stroke();
    ctx.restore();

    // 4. Twin ink-black folded paper buns (双髻) with vermilion cords
    const bunTilt = Math.sin(t * 2.1 + 0.6) * 0.06;
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(cx + side * 21, headY - 11);
      ctx.rotate(side * (0.22 + bunTilt));
      ctx.fillStyle = '#1d1918';
      ctx.strokeStyle = '#100d0c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.2, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle ink sheen arc
      ctx.strokeStyle = 'rgba(235, 224, 206, 0.25)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-side * 1.5, -2, 3.6, Math.PI * 1.1, Math.PI * 1.75);
      ctx.stroke();
      // Cinnabar hair ribbon tie
      ctx.strokeStyle = '#d63e2c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-side * 5, 3);
      ctx.quadraticCurveTo(-side * 2, 5.5, side * 1, 4.5);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Round Xuan-paper doll head (chibi-proportioned, resting chin near ledge)
    ctx.save();
    const headGrad = ctx.createRadialGradient(cx - 5, headY - 6, 3, cx, headY + 2, 26);
    headGrad.addColorStop(0, '#faf3e4');
    headGrad.addColorStop(0.68, '#eee2cb');
    headGrad.addColorStop(1, '#d2c2a6');
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#171211';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, headY, 22.5, 19.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle paper center fold crease on forehead (authentic folded paper-doll texture)
    ctx.strokeStyle = 'rgba(130, 108, 82, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, headY - 18);
    ctx.lineTo(cx, headY - 9);
    ctx.stroke();

    // Neat Republican bob bangs (齐刘海)
    ctx.fillStyle = '#1b1716';
    ctx.beginPath();
    ctx.moveTo(cx - 21.5, headY - 3);
    ctx.quadraticCurveTo(cx - 19, headY - 21.5, cx, headY - 21);
    ctx.quadraticCurveTo(cx + 19, headY - 21.5, cx + 21.5, headY - 3);
    ctx.lineTo(cx + 16, headY - 6.5);
    ctx.lineTo(cx + 12, headY - 3.5);
    ctx.lineTo(cx + 6, headY - 7);
    ctx.lineTo(cx, headY - 4);
    ctx.lineTo(cx - 6, headY - 7);
    ctx.lineTo(cx - 12, headY - 3.5);
    ctx.lineTo(cx - 16, headY - 6.5);
    ctx.closePath();
    ctx.fill();

    // Tiny vermilion forehead dot (朱砂眉心点)
    ctx.fillStyle = mood === 'eerie' || mood === 'alert' ? '#e8412c' : '#c83424';
    ctx.beginPath();
    ctx.arc(cx, headY - 2.2, mood === 'eerie' ? 2.1 : 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Classic paper-effigy cinnabar cheek blush (纸人圆腮红)
    ctx.fillStyle = mood === 'alert' ? 'rgba(226, 62, 46, 0.52)' : 'rgba(212, 54, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(cx - 12.5, headY + 5.5, 4.3, 2.7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 12.5, headY + 5.5, 4.3, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes: blink rhythm + occasional glance toward the counter
    const blinkCycle = t % 4.3;
    const blinking = !reducedMotion.matches && blinkCycle > 4.14;
    const glanceX =
      mood === 'alert' || hovered
        ? 0
        : Math.sin(t * 0.55) > 0.72
          ? 1.7
          : Math.sin(t * 0.55) < -0.78
            ? -1.4
            : 0;

    for (const side of [-1, 1] as const) {
      const ex = cx + side * 8.4;
      const ey = headY + 2.4;
      if (blinking) {
        ctx.strokeStyle = '#181211';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 3.4, ey);
        ctx.quadraticCurveTo(ex, ey + 1.8, ex + 3.4, ey);
        ctx.stroke();
      } else if (isHappy && mood !== 'alert' && mood !== 'eerie') {
        // Happy curved crescent eyes ^ ^
        ctx.strokeStyle = '#181211';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 3.6, ey + 1.2);
        ctx.quadraticCurveTo(ex, ey - 3.2, ex + 3.6, ey + 1.2);
        ctx.stroke();
      } else {
        // Crisp ink eyes (with faint vermilion ring when eerie or alert)
        ctx.fillStyle = '#151110';
        ctx.beginPath();
        ctx.ellipse(ex + glanceX, ey, mood === 'alert' ? 3.2 : 2.9, mood === 'alert' ? 3.8 : 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        if (mood === 'eerie' || mood === 'alert') {
          ctx.fillStyle = '#e54732';
          ctx.beginPath();
          ctx.arc(ex + glanceX, ey + 0.3, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
        // Crisp white paper catchlight
        ctx.fillStyle = '#fff6e8';
        ctx.beginPath();
        ctx.arc(ex + glanceX - 1, ey - 1.2, 1.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mouth expression
    ctx.strokeStyle = '#241816';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    if (mood === 'alert') {
      ctx.fillStyle = '#7e2018';
      ctx.beginPath();
      ctx.ellipse(cx, headY + 9.2, 2.3, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mood === 'eerie') {
      ctx.strokeStyle = '#9c2219';
      ctx.beginPath();
      ctx.moveTo(cx - 4.4, headY + 8.4);
      ctx.quadraticCurveTo(cx, headY + 12.2, cx + 4.4, headY + 8.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 3.3, headY + 8.5);
      ctx.quadraticCurveTo(cx, headY + (isHappy ? 11.6 : 10.6), cx + 3.3, headY + 8.5);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Soft cast shadow right along the counter top edge (grounds the perched hands!)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx - 19, ledgeY + 6.5, 11, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 19, ledgeY + 6.5, 11, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7. Two folded red-sleeve arms & little Xuan-paper hands draped OVER the counter ledge!
    const pawBob = Math.sin(t * 2.1 + 0.3) * 0.45 + hoverLift * 0.35;
    for (const side of [-1, 1] as const) {
      const px = cx + side * 19.5;
      const py = ledgeY + pawBob;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(side * -0.1);

      // Red sleeve cuff gripping top rim
      ctx.fillStyle = '#b42d21';
      ctx.strokeStyle = '#15100f';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(-9.5, -7, 19, 9.5, 4);
      ctx.fill();
      ctx.stroke();

      // Gold sleeve trim line
      ctx.strokeStyle = '#e8c28a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8, 0.5);
      ctx.lineTo(8, 0.5);
      ctx.stroke();

      // Little cream paper hand hanging just below the counter top border
      ctx.fillStyle = '#f2e5cd';
      ctx.strokeStyle = '#171211';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-6.8, 0.5, 13.6, 8, [2, 2, 5, 5]);
      ctx.fill();
      ctx.stroke();

      // Tiny finger fold lines
      ctx.strokeStyle = 'rgba(54, 42, 34, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-2.2, 4.5);
      ctx.lineTo(-2.2, 8);
      ctx.moveTo(2.2, 4.5);
      ctx.lineTo(2.2, 8);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Miniature cinnabar「契」seal hanging right between the perched hands on the counter edge
    ctx.save();
    ctx.translate(cx, ledgeY + 2.5 + pawBob * 0.6);
    ctx.fillStyle = '#9c241b';
    ctx.strokeStyle = '#e7b880';
    ctx.lineWidth = 1.3;
    ctx.fillRect(-7, -6, 14, 13);
    ctx.strokeRect(-7, -6, 14, 13);
    ctx.fillStyle = '#fff1d8';
    ctx.font = '700 9px "Songti SC","STSong","Noto Serif CJK SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('契', 0, 0.6);
    ctx.restore();
  }

  function loop(now: number) {
    if (paused) return;
    drawFrame(now);
    if (!reducedMotion.matches) {
      raf = requestAnimationFrame(loop);
    }
  }

  function start() {
    cancelAnimationFrame(raf);
    if (!canvas || !ctx || paused || canvas.hidden) return;
    drawFrame(performance.now());
    if (!reducedMotion.matches) {
      raf = requestAnimationFrame(loop);
    }
  }

  return {
    sync(state: GameState) {
      if (!btn) return;
      const unlocks = getSystemProgressUnlocks(state);
      const recog = computeRecognitionState(state);
      const nighttime = isNightPhase(state.phase);
      const aqi = resolveAqiPersonality(state);

      if (lastPts >= 0 && state.pts > lastPts) {
        happyUntil = performance.now() + 2600;
      }
      lastPts = state.pts;

      hasRedeemable = state.ration === 0 || state.pts >= 28;

      if (state.ration === 0 || state.h >= 12) {
        mood = 'alert';
      } else if (aqi.eerieEyes || (unlocks.recognitionRevealed && recog.pct >= 75)) {
        mood = 'eerie';
      } else if (performance.now() < happyUntil) {
        mood = 'happy';
      } else if (nighttime) {
        mood = 'night';
      } else {
        mood = 'calm';
      }

      btn.dataset.mood = mood;
      btn.dataset.aqiStage = String(aqi.stage);

      let whisper = aqi.mascotWhisper;
      let badgeText = '';
      let badgeTone: 'danger' | 'gold' | '' = '';

      if (state.ration === 0) {
        whisper = '【急】口粮已空！天明没阳气锚定剂你会散架的，快点我兑换！(S)';
        badgeText = '急';
        badgeTone = 'danger';
      } else if (state.h >= 12) {
        whisper = `【警】铺内阴气 ${state.h}，快请符镇煞……别把铺子弄坏了。(S)`;
        badgeText = '警';
        badgeTone = 'danger';
      } else if (aqi.stage >= 4) {
        badgeText = aqi.stage === 5 ? '契' : '异';
        badgeTone = 'danger';
      } else if (state.pts >= 28) {
        badgeText = '兑';
        badgeTone = 'gold';
      }

      if (bubbleEl) {
        bubbleEl.textContent = whisper;
      }
      if (badgeEl) {
        badgeEl.textContent = badgeText;
        badgeEl.dataset.tone = badgeTone;
        badgeEl.hidden = !badgeText;
      }
      btn.removeAttribute('title');
      btn.setAttribute('aria-label', `阿契：${whisper}`);

      if (canvas && !canvas.hidden) {
        if (!paused && reducedMotion.matches) {
          drawFrame(performance.now());
        } else if (!paused && !raf) {
          start();
        }
      }
    },
    setPaused(nextPaused: boolean) {
      if (paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        start();
      }
    },
    poke() {
      pokeUntil = performance.now() + 480;
      if (!paused) drawFrame(performance.now());
    }
  };
}
