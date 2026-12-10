import {
  CINNABAR,
  INK,
  createComicPatterns,
  drawComicSfx,
  drawInkWashBlot,
  drawRedSeal,
  drawRepublicanFrameCorners,
  dryBrushLine,
  type ComicPatterns
} from '../scene/comic2d/textures';
import type { SfxEngine } from './audio';

type PanelStyle = 'narrator' | 'system' | 'boy';

interface ComicPanelSpec {
  x: number;
  y: number;
  width: number;
  style: PanelStyle;
  speaker?: string;
  sealChar?: string;
  text: string;
  /** Optional subtle preamble (e.g. stage action) rendered above spoken quote */
  leadText?: string;
  /** Optional comic speech-bubble tail tip (canvas coordinates) */
  tailTo?: [number, number];
  /** Optional cinnabar ink thread connecting a system plaque to a focal point */
  threadTo?: [number, number];
  /** Delay in seconds for sequential comic reading entrance */
  delay: number;
}

interface ComicSfxSpec {
  text: string;
  x: number;
  y: number;
  size: number;
  tint: 'bone' | 'crimson' | 'jade';
  tilt: number;
}

interface PrologueBeat {
  id: string;
  seal: string;
  chapter: string;
  title: string;
  imageSrc: string;
  speaker: string;
  lines: string[];
  sfx: 'omen' | 'gust' | 'reward' | 'knock' | 'stamp';
  buttonText: string;
  titlePos: [number, number];
  panels: ComicPanelSpec[];
  comicSfx: ComicSfxSpec[];
}

const PROLOGUE_BEATS: PrologueBeat[] = [
  {
    id: 'beat-1',
    seal: '壹',
    chapter: '序幕 · 其一',
    title: '凌晨两点半 · 残忆苏醒',
    imageSrc: './prologue/beat-1.jpg',
    speaker: '旁白',
    lines: [
      '凌晨两点半，屏幕上的进度条死死卡在 99%，窗外雷雨骤停，满室白炽灯在一声轻响后尽数熄灭。',
      '再睁眼时，鼻尖灌满受潮宣纸与陈旧朱砂的冷味。你低头看向苍白的掌心——不知何时沾着半干的浆糊。抬头望去，青雾缭绕的门楣上悬着一块老木匾：「永安纸扎铺」。'
    ],
    sfx: 'omen',
    buttonText: '睁眼打量铺内',
    titlePos: [22, 18],
    panels: [
      {
        x: 22,
        y: 60,
        width: 416,
        style: 'narrator',
        text: '凌晨两点半，屏幕上的进度条死死卡在 99%，窗外雷雨骤停，满室白炽灯在一声轻响后尽数熄灭。',
        delay: 0.08
      },
      {
        x: 492,
        y: 412,
        width: 446,
        style: 'narrator',
        text: '再睁眼时，鼻尖灌满受潮宣纸与陈旧朱砂的冷味。你低头看向苍白的掌心——不知何时沾着半干的浆糊。抬头望去，青雾缭绕的门楣上悬着一块老木匾：「永安纸扎铺」。',
        delay: 0.28
      }
    ],
    comicSfx: [
      { text: '滋啦…', x: 458, y: 150, size: 20, tint: 'crimson', tilt: 0.08 },
      { text: '沙沙…', x: 912, y: 210, size: 19, tint: 'bone', tilt: -0.06 }
    ]
  },
  {
    id: 'beat-2',
    seal: '贰',
    chapter: '序幕 · 其二',
    title: '失踪旧主 · 竹凳红袍',
    imageSrc: './prologue/beat-2.jpg',
    speaker: '旁白',
    lines: [
      '据街坊说，前任掌柜沈清晏十日前一夜蒸发，铺里只剩满架素白纸马、门楣「纸」「火」两盏不灭红灯，以及柜角老竹凳上一尊端坐的红袍纸人。',
      '你想推门离开，窗纸外却悄无声息掠过一道戴礼帽的长衫黑影。几乎同时，屋梁深处炸响一声极冷的铜钟轻鸣——'
    ],
    sfx: 'gust',
    buttonText: '听清梁上的声音',
    titlePos: [22, 18],
    panels: [
      {
        x: 22,
        y: 60,
        width: 242,
        style: 'narrator',
        text: '据街坊说，前任掌柜沈清晏十日前一夜蒸发，铺里只剩满架素白纸马、门楣「纸」「火」两盏不灭红灯，以及柜角老竹凳上一尊端坐的红袍纸人。',
        delay: 0.08
      },
      {
        x: 520,
        y: 438,
        width: 418,
        style: 'narrator',
        text: '你想推门离开，窗纸外却悄无声息掠过一道戴礼帽的长衫黑影。几乎同时，屋梁深处炸响一声极冷的铜钟轻鸣——',
        delay: 0.28
      }
    ],
    comicSfx: [{ text: '铛…', x: 236, y: 274, size: 22, tint: 'crimson', tilt: -0.08 }]
  },
  {
    id: 'beat-3',
    seal: '叁',
    chapter: '序幕 · 其三',
    title: '梁上契灵 · 纸火绑定',
    imageSrc: './prologue/beat-3.jpg',
    speaker: '纸火契灵 · 阿契',
    lines: [
      '「叮——宿主已接入永安纸扎铺，初始【系统承认度：12%】。老街入夜即滑入冥墟叠界，唯有守在双红灯与平安烛界碑之内，方能避过子时百鬼。」',
      '「镇上饭菜解不了你的饿。每日卯时天明须服 1 份【阳气锚定剂（生存口粮）】，唯有赚取【功德】向阿契兑换——阿契会一直陪着新掌柜哦。」'
    ],
    sfx: 'reward',
    buttonText: '翻看《永安店规》',
    titlePos: [22, 18],
    panels: [
      {
        x: 22,
        y: 112,
        width: 256,
        style: 'system',
        speaker: '梁上契灵 · 阿契',
        sealChar: '契',
        text: '「叮——宿主已接入永安纸扎铺，初始【系统承认度：12%】。老街入夜即滑入冥墟叠界，唯有守在双红灯与平安烛界碑之内，方能避过子时百鬼。」',
        threadTo: [338, 260],
        delay: 0.14
      },
      {
        x: 682,
        y: 162,
        width: 256,
        style: 'system',
        speaker: '梁上契灵 · 口粮铁律',
        sealChar: '粮',
        text: '「镇上饭菜解不了你的饿。每日卯时天明须服 1 份【阳气锚定剂（生存口粮）】，唯有赚取【功德】向阿契兑换——阿契会一直陪着新掌柜哦。」',
        threadTo: [622, 264],
        delay: 0.34
      }
    ],
    comicSfx: [{ text: '叮…', x: 642, y: 74, size: 21, tint: 'crimson', tilt: 0.06 }]
  },
  {
    id: 'beat-4',
    seal: '肆',
    chapter: '序幕 · 其四',
    title: '阳账阴账 · 暗处递笔',
    imageSrc: './prologue/beat-4.jpg',
    speaker: '纸马童 · 暗处递笔',
    lines: [
      '「白昼开门做活人生意，攒现钱、备净料、逛老街打听旧忌；酉时落锁翻开阴页，依《永安店规》接待夜客——切记，绝不可被门外诱杀诡骗出铺门！」',
      '柜台阴影里，矮小纸童静静推来一支沾满朱砂的旧毛笔，乌黑眼瞳定定望着你，压低了嗓音：「新掌柜，暗格里藏着沈东家留下的五篇绝笔……无论柜台边那小东西怎么哄你，别让承认度走到 100%。」'
    ],
    sfx: 'knock',
    buttonText: '接过朱砂笔',
    titlePos: [22, 16],
    panels: [
      {
        x: 22,
        y: 56,
        width: 424,
        style: 'system',
        speaker: '梁上契灵 · 阴阳两账',
        sealChar: '规',
        text: '「白昼开门做活人生意，攒现钱、备净料、逛老街打听旧忌；酉时落锁翻开阴页，依《永安店规》接待夜客——切记，绝不可被门外诱杀诡骗出铺门！」',
        delay: 0.08
      },
      {
        x: 22,
        y: 400,
        width: 438,
        style: 'boy',
        speaker: '纸马童 · 压低声音',
        leadText: '柜台阴影里，矮小纸童静静推来一支沾满朱砂的旧毛笔，乌黑眼瞳定定望着你：',
        text: '「新掌柜，暗格里藏着沈东家留下的五篇绝笔……无论柜台边那小东西怎么哄你，别让承认度走到 100%。」',
        tailTo: [564, 428],
        delay: 0.3
      }
    ],
    comicSfx: [{ text: '叩…', x: 916, y: 66, size: 20, tint: 'crimson', tilt: -0.07 }]
  },
  {
    id: 'beat-5',
    seal: '伍',
    chapter: '序幕 · 其五',
    title: '十五日契 · 落印开张',
    imageSrc: './prologue/beat-5.jpg',
    speaker: '纸火契灵 · 落印开张',
    lines: [
      '你接过那支沉甸甸的朱砂笔——奇怪的是，指节竟像练过十年般自然落印在账簿扉页。门楣双红灯微暖，窗外青雾缓缓退作晨光。',
      '「十五日守铺周期开启。守住四条店规、压稳阴气、按 S 可随时唤出契灵换粮或查访沈清晏绝笔——欢迎来到永安镇，新掌柜。」'
    ],
    sfx: 'stamp',
    buttonText: '落印开铺 · 开始第 1 日营业',
    titlePos: [22, 16],
    panels: [
      {
        x: 22,
        y: 56,
        width: 410,
        style: 'narrator',
        text: '你接过那支沉甸甸的朱砂笔——奇怪的是，指节竟像练过十年般自然落印在账簿扉页。门楣双红灯微暖，窗外青雾缓缓退作晨光。',
        delay: 0.08
      },
      {
        x: 576,
        y: 382,
        width: 362,
        style: 'system',
        speaker: '梁上契灵 · 契成',
        sealChar: '開',
        text: '「十五日守铺周期开启。守住四条店规、压稳阴气、按 S 可随时唤出契灵换粮或查访沈清晏绝笔——欢迎来到永安镇，新掌柜。」',
        delay: 0.28
      }
    ],
    comicSfx: [{ text: '落印！', x: 904, y: 76, size: 21, tint: 'crimson', tilt: 0.05 }]
  }
];

const CANVAS_W = 960;
const CANVAS_H = 540;
const SERIF_FONT = '"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif';
const NO_LINE_START = new Set('，。、：；！？…」】》）—·.,:;!?');

interface StyledChar {
  ch: string;
  accent: boolean;
}

const HIGHLIGHT_RE = /(【[^】]+】|《[^》]+》|「(?:永安纸扎铺|纸|火)」|99%|100%|12%|按 S)/g;

function tokenizeRichText(text: string): StyledChar[] {
  const out: StyledChar[] = [];
  let last = 0;
  HIGHLIGHT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HIGHLIGHT_RE.exec(text)) !== null) {
    if (match.index > last) {
      for (const ch of text.slice(last, match.index)) out.push({ ch, accent: false });
    }
    for (const ch of match[0]) out.push({ ch, accent: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    for (const ch of text.slice(last)) out.push({ ch, accent: false });
  }
  return out;
}

function layoutStyledLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): StyledChar[][] {
  const chars = tokenizeRichText(text);
  // Group atomic pairs like —— and …… and closing quote clusters like 。」 so they never split across lines
  const units: StyledChar[][] = [];
  for (let i = 0; i < chars.length; i++) {
    const cur = chars[i];
    const next = chars[i + 1];
    if (next && ((cur.ch === '—' && next.ch === '—') || (cur.ch === '…' && next.ch === '…'))) {
      units.push([cur, next]);
      i++;
    } else if (next && (cur.ch === '。' || cur.ch === '！' || cur.ch === '？') && next.ch === '」') {
      units.push([cur, next]);
      i++;
    } else {
      units.push([cur]);
    }
  }

  const lines: StyledChar[][] = [];
  let current: StyledChar[] = [];
  let lineWidth = 0;

  for (const unit of units) {
    const w = unit.reduce((sum, c) => sum + ctx.measureText(c.ch).width, 0);
    const firstCh = unit[0].ch;
    if (current.length > 0 && lineWidth + w > maxWidth) {
      if (NO_LINE_START.has(firstCh) && lineWidth + w <= maxWidth + 20) {
        current.push(...unit);
        lines.push(current);
        current = [];
        lineWidth = 0;
        continue;
      }
      lines.push(current);
      current = [...unit];
      lineWidth = w;
    } else {
      current.push(...unit);
      lineWidth += w;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function easeOutCubic(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return 1 - (1 - c) ** 3;
}

export interface PrologueController {
  play(onComplete: () => void): void;
  isOpen(): boolean;
}

export function createPrologueController(sfx: SfxEngine): PrologueController {
  const overlay = document.getElementById('prologue-stage') as HTMLElement;
  const canvas = document.getElementById('prologue-canvas') as HTMLCanvasElement;
  const titleEl = document.getElementById('prologue-title') as HTMLElement;
  const a11yEl = document.getElementById('prologue-a11y') as HTMLElement;
  const dotsEl = document.getElementById('prologue-dots') as HTMLElement;
  const prevBtn = document.getElementById('prologue-prev') as HTMLButtonElement;
  const nextBtn = document.getElementById('prologue-next') as HTMLButtonElement;
  const skipBtn = document.getElementById('prologue-skip') as HTMLButtonElement;

  const ctx = canvas.getContext('2d')!;
  const patterns = createComicPatterns(ctx);
  const paperPattern = ctx.createPattern(patterns.paperTile, 'repeat');

  // Preload all 5 bespoke comic illustrations
  const beatImages: HTMLImageElement[] = PROLOGUE_BEATS.map((beat) => {
    const img = new Image();
    img.decoding = 'async';
    img.addEventListener('load', () => {
      if (open) drawScene(performance.now());
    });
    img.src = beat.imageSrc;
    return img;
  });

  let open = false;
  let beatIdx = 0;
  let beatStart = 0;
  let raf = 0;
  let finishCb: (() => void) | null = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function renderDots() {
    dotsEl.innerHTML = PROLOGUE_BEATS.map(
      (b, i) =>
        `<button type="button" class="p-dot-btn" data-beat="${i}" role="tab" aria-selected="${
          i === beatIdx ? 'true' : 'false'
        }" aria-label="${b.chapter}：${b.title}" title="${b.chapter} · ${b.title}"><i class="p-dot${
          i === beatIdx ? ' active' : i < beatIdx ? ' done' : ''
        }"></i></button>`
    ).join('');
  }

  function applyBeat(idx: number) {
    beatIdx = idx;
    beatStart = performance.now();
    const beat = PROLOGUE_BEATS[idx];
    titleEl.textContent = `${beat.chapter} · ${beat.title}`;
    a11yEl.textContent = `${beat.speaker}：${beat.lines.join(' ')}`;
    prevBtn.hidden = idx === 0;
    nextBtn.textContent = beat.buttonText;
    renderDots();

    if (beat.sfx === 'omen') sfx.omen();
    else if (beat.sfx === 'gust') sfx.gust();
    else if (beat.sfx === 'reward') sfx.reward();
    else if (beat.sfx === 'knock') sfx.knock();
    else sfx.stamp();

    drawScene(performance.now());
  }

  function closePrologue() {
    if (!open) return;
    open = false;
    cancelAnimationFrame(raf);
    overlay.classList.remove('show');
    overlay.hidden = true;
    const cb = finishCb;
    finishCb = null;
    if (cb) cb();
  }

  function advance() {
    if (!open) return;
    if (beatIdx + 1 < PROLOGUE_BEATS.length) {
      applyBeat(beatIdx + 1);
    } else {
      sfx.stamp();
      closePrologue();
    }
  }

  function goPrev() {
    if (!open || beatIdx <= 0) return;
    applyBeat(beatIdx - 1);
  }

  nextBtn.addEventListener('click', advance);
  prevBtn.addEventListener('click', goPrev);
  canvas.addEventListener('click', advance);
  skipBtn.addEventListener('click', () => {
    sfx.paper();
    closePrologue();
  });

  dotsEl.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('.p-dot-btn');
    if (!btn) return;
    const targetIdx = Number(btn.dataset.beat);
    if (!Number.isNaN(targetIdx) && targetIdx >= 0 && targetIdx < PROLOGUE_BEATS.length && targetIdx !== beatIdx) {
      applyBeat(targetIdx);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!open || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      sfx.paper();
      closePrologue();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === ' ' || event.key === 'Enter' || event.key === 'ArrowRight') {
      event.preventDefault();
      advance();
    }
  });

  /** Draws bespoke illustrated comic scene with all dialogue, narration & SFX inked inside the frame */
  function drawScene(now: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
      canvas.width = CANVAS_W * dpr;
      canvas.height = CANVAS_H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const beat = PROLOGUE_BEATS[beatIdx];
    const img = beatImages[beatIdx];
    const t = reducedMotion.matches ? 2.4 : Math.max(0, (now - beatStart) * 0.001);
    const fadeIn = easeOutCubic(t / 0.34);

    // 1. Base sumi ink backdrop
    ctx.fillStyle = '#0c0d0e';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 2. Bespoke per-beat illustration with subtle slow Ken Burns breathing
    ctx.save();
    ctx.globalAlpha = 0.25 + fadeIn * 0.75;
    if (img && img.complete && img.naturalWidth > 0) {
      const zoom = reducedMotion.matches ? 1.0 : 1.0 + Math.min(0.022, t * 0.0022);
      const dw = CANVAS_W * zoom;
      const dh = CANVAS_H * zoom;
      const dx = (CANVAS_W - dw) * 0.5;
      const dy = (CANVAS_H - dh) * 0.5;
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      drawLoadingFallback(ctx, CANVAS_W, CANVAS_H, beat, patterns);
    }

    // 3. Restrained per-beat living atmospheric lighting (enhances artwork without obscuring it)
    drawBeatAtmosphere(ctx, beatIdx, t);
    ctx.restore();

    // 4. Subtle edge vignette so frame border feels deeply grounded
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.48,
      CANVAS_W * 0.34,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      CANVAS_W * 0.68
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 7, 7, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 5. In-frame vertical dry-brush comic SFX
    const sfxAlpha = easeOutCubic((t - 0.14) / 0.32);
    for (const item of beat.comicSfx) {
      drawComicSfx(ctx, item.text, item.x, item.y, item.size, sfxAlpha * 0.86, item.tint, item.tilt);
    }

    // 6. In-frame Chapter & Title Cartouche
    const titleAlpha = easeOutCubic((t - 0.04) / 0.28);
    drawTitleCartouche(ctx, beat.titlePos[0], beat.titlePos[1], beat.seal, beat.chapter, beat.title, titleAlpha);

    // 6b. Beat 3 signature: Chinese eerie web-novel floating System Host HUD (【叮】冥契宿主面板)
    if (beatIdx === 2) {
      const hudProgress = easeOutCubic((t - 0.06) / 0.3);
      if (hudProgress > 0.01) {
        drawBeat3WebNovelSystemHud(ctx, 672, 18, 266, 128, hudProgress, t);
      }
    }

    // 7. In-frame Comic Narration Plaques, System Talisman Boxes & Paper Boy Speech Bubbles
    for (const panel of beat.panels) {
      const progress = easeOutCubic((t - panel.delay) / 0.32);
      if (progress <= 0.01) continue;
      drawComicDialoguePanel(ctx, panel, progress, paperPattern);
    }

    // 8. Subtle Xuan paper grain & Republican-era lianhuanhua double ink border
    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, CANVAS_W - 5, CANVAS_H - 5);
    ctx.strokeStyle = 'rgba(232, 222, 200, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(8.5, 8.5, CANVAS_W - 17, CANVAS_H - 17);
    drawRepublicanFrameCorners(ctx, CANVAS_W, CANVAS_H, 'rgba(206, 56, 42, 0.62)');

    // 9. Subtle bottom-center page-turn whisper hint with grounded dark ink pill
    const hintAlpha = easeOutCubic((t - 0.6) / 0.4) * (0.76 + 0.16 * Math.sin(t * 2.4));
    if (hintAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = hintAlpha;
      ctx.font = `600 11.5px ${SERIF_FONT}`;
      const hint = beatIdx + 1 < PROLOGUE_BEATS.length ? '点击画面翻阅下一幕 ▸' : '点击画面落印开张 ▸';
      const tw = ctx.measureText(hint).width;
      const pw = tw + 22;
      const ph = 20;
      const px = CANVAS_W * 0.5 - pw * 0.5;
      const py = CANVAS_H - 30;
      ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(222, 182, 128, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(px, py, pw, ph);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#efe0c6';
      ctx.fillText(hint, CANVAS_W * 0.5, py + ph * 0.5 + 0.5);
      ctx.restore();
    }
  }

  function loop(now: number) {
    if (!open) return;
    drawScene(now);
    raf = requestAnimationFrame(loop);
  }

  return {
    isOpen() {
      return open;
    },
    play(onComplete: () => void) {
      finishCb = onComplete;
      open = true;
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add('show'));
      applyBeat(0);
      nextBtn.focus({ preventScroll: true });
      if (!reducedMotion.matches) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
    }
  };
}

/** Restrained living atmosphere cues synced to each scene's focal elements */
function drawBeatAtmosphere(ctx: CanvasRenderingContext2D, idx: number, t: number) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  if (idx === 0) {
    // Monitor crimson flicker & drifting joss ash specks
    drawInkWashBlot(ctx, 250, 290, 128, 96, 0.1 + pulse * 0.08, '210, 44, 34');
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.16 + i * 0.19) % 1;
      const x = 310 + p * 270;
      const y = 260 + Math.sin(p * Math.PI * 2 + i) * 58 - p * 42;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.9 + i);
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.45;
      ctx.fillStyle = '#efe6d2';
      ctx.fillRect(-5, -7, 10, 14);
      ctx.fillStyle = '#141312';
      ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
      ctx.restore();
    }
  } else if (idx === 1) {
    // Twin red lanterns warm breathing glow
    drawInkWashBlot(ctx, 326, 134, 90, 90, 0.09 + pulse * 0.07, '214, 54, 38');
    drawInkWashBlot(ctx, 738, 134, 90, 90, 0.09 + pulse * 0.07, '214, 54, 38');
  } else if (idx === 2) {
    // Center '契' seal crimson pulse + Peace Candle flame warmth
    drawInkWashBlot(ctx, 480, 266, 98, 98, 0.14 + pulse * 0.1, '216, 46, 34');
    drawInkWashBlot(ctx, 480, 412, 74, 54, 0.1 + Math.sin(t * 5.2) * 0.04, '238, 168, 86');
  } else if (idx === 3) {
    // Crimson moon aura + cinnabar brush glow
    drawInkWashBlot(ctx, 606, 106, 78, 78, 0.11 + pulse * 0.07, '212, 42, 34');
    drawInkWashBlot(ctx, 668, 496, 86, 34, 0.08 + pulse * 0.05, '196, 38, 28');
  } else if (idx === 4) {
    // Peace Candle warmth + freshly stamped '開' seal sheen + twin lantern dawn glow
    drawInkWashBlot(ctx, 166, 232, 68, 68, 0.1 + Math.sin(t * 4.4) * 0.04, '240, 178, 94');
    drawInkWashBlot(ctx, 412, 388, 72, 48, 0.09 + pulse * 0.07, '206, 46, 34');
    drawInkWashBlot(ctx, 582, 136, 70, 70, 0.08 + pulse * 0.05, '214, 62, 42');
    drawInkWashBlot(ctx, 758, 96, 76, 76, 0.08 + pulse * 0.05, '214, 62, 42');
  }
}

/** In-frame Republican lianhuanhua chapter & title cartouche */
function drawTitleCartouche(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seal: string,
  chapter: string,
  title: string,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, (1 - alpha) * -6);

  ctx.font = `700 12px ${SERIF_FONT}`;
  const chapW = ctx.measureText(chapter).width;
  ctx.font = `700 14.5px ${SERIF_FONT}`;
  const titleW = ctx.measureText(title).width;

  const h = 34;
  const w = Math.ceil(36 + chapW + 18 + titleW + 18);

  // Drop shadow & obsidian-ink lacquer plaque
  ctx.fillStyle = 'rgba(6, 5, 5, 0.56)';
  ctx.fillRect(x + 3, y + 3, w, h);

  ctx.fillStyle = 'rgba(18, 15, 13, 0.90)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(218, 172, 114, 0.52)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

  // Cinnabar chapter seal on left
  drawRedSeal(ctx, x + 17, y + h / 2, 22, seal);

  // Chapter label + divider + title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 12px ${SERIF_FONT}`;
  ctx.fillStyle = '#e56f58';
  ctx.fillText(chapter, x + 34, y + h / 2 + 0.5);

  const divX = x + 34 + chapW + 9;
  ctx.strokeStyle = 'rgba(230, 186, 132, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(divX, y + 9);
  ctx.lineTo(divX, y + h - 9);
  ctx.stroke();

  ctx.font = `700 14.5px ${SERIF_FONT}`;
  ctx.fillStyle = '#f8efe0';
  ctx.fillText(title, divX + 9, y + h / 2 + 0.5);
  ctx.restore();
}

/** Draws an in-frame comic narration caption, system talisman plaque, or character speech bubble */
function drawComicDialoguePanel(
  ctx: CanvasRenderingContext2D,
  panel: ComicPanelSpec,
  progress: number,
  paperPattern: CanvasPattern | null
) {
  const padX = 14;
  const padTop = panel.speaker ? 31 : 12;
  const padBottom = 12;
  const bodyFontSize = 14.5;
  const lineH = 22;
  const leadFontSize = 12.5;
  const leadLineH = 18;
  const textMaxW = panel.width - padX * 2;

  ctx.save();
  ctx.font = `600 ${leadFontSize}px ${SERIF_FONT}`;
  const leadLines = panel.leadText ? layoutStyledLines(ctx, panel.leadText, textMaxW) : [];

  ctx.font = `600 ${bodyFontSize}px ${SERIF_FONT}`;
  const bodyLines = layoutStyledLines(ctx, panel.text, textMaxW);

  const leadBlockH = leadLines.length > 0 ? leadLines.length * leadLineH + 6 : 0;
  const boxH = Math.ceil(padTop + leadBlockH + bodyLines.length * lineH + padBottom);
  const bx = panel.x;
  const by = panel.y;
  const bw = panel.width;

  ctx.globalAlpha = progress;
  const slideY = (1 - progress) * 8;
  ctx.translate(0, slideY);

  // Optional cinnabar ink thread connecting system box to floating ledger
  if (panel.threadTo) {
    const startX = panel.threadTo[0] > bx + bw * 0.5 ? bx + bw : bx;
    const startY = by + boxH * 0.54;
    dryBrushLine(ctx, startX, startY, panel.threadTo[0], panel.threadTo[1], 2.2, CINNABAR, 0.78);
    ctx.fillStyle = '#e55442';
    ctx.beginPath();
    ctx.arc(startX, startY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (panel.style === 'narrator') {
    // Aged Xuan paper lianhuanhua narration box
    ctx.fillStyle = 'rgba(7, 6, 6, 0.58)';
    ctx.fillRect(bx + 4, by + 4, bw, boxH);

    ctx.fillStyle = 'rgba(244, 236, 219, 0.93)';
    ctx.fillRect(bx, by, bw, boxH);

    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = progress * 0.45;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(bx, by, bw, boxH);
      ctx.restore();
    }

    // Outer ink brush frame + inner cinnabar fine rule + left cinnabar accent bar
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(bx, by, bw, boxH);

    ctx.strokeStyle = 'rgba(168, 40, 30, 0.62)';
    ctx.lineWidth = 0.95;
    ctx.strokeRect(bx + 4, by + 4, bw - 8, boxH - 8);

    ctx.fillStyle = '#a8281e';
    ctx.fillRect(bx + 4, by + 4, 3.5, boxH - 8);
  } else if (panel.style === 'system') {
    // Deep sumi-ink cinnabar talisman decree frame
    ctx.fillStyle = 'rgba(4, 3, 3, 0.72)';
    ctx.fillRect(bx + 4, by + 4, bw, boxH);

    const grad = ctx.createLinearGradient(bx, by, bx, by + boxH);
    grad.addColorStop(0, 'rgba(26, 16, 15, 0.92)');
    grad.addColorStop(1, 'rgba(12, 10, 11, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, boxH);

    // Subtle spirit-screen scanline texture matching in-game #system-shop
    ctx.fillStyle = 'rgba(244, 218, 176, 0.032)';
    for (let sy = by + 4; sy < by + boxH - 4; sy += 4) {
      ctx.fillRect(bx + 4, sy, bw - 8, 1);
    }

    ctx.strokeStyle = '#120d0c';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(bx, by, bw, boxH);

    ctx.strokeStyle = 'rgba(208, 62, 46, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx + 3.5, by + 3.5, bw - 7, boxH - 7);

    // Subtle antique gold corner ticks
    ctx.strokeStyle = 'rgba(236, 186, 118, 0.75)';
    ctx.lineWidth = 1.3;
    const cs = 9;
    const pts: Array<[number, number, number, number]> = [
      [bx + 6, by + 6, 1, 1],
      [bx + bw - 6, by + 6, -1, 1],
      [bx + 6, by + boxH - 6, 1, -1],
      [bx + bw - 6, by + boxH - 6, -1, -1]
    ];
    for (const [cx, cy, dx, dy] of pts) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * cs);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * cs, cy);
      ctx.stroke();
    }
  } else {
    // Paper Boy comic speech bubble with curved tail pointing at the speaker
    drawRoundedSpeechBubble(ctx, bx, by, bw, boxH, 10, panel.tailTo, paperPattern, progress);
  }

  // Speaker header inside box (for system & character dialogue)
  if (panel.speaker) {
    const headerY = by + 16;
    if (panel.style === 'system') {
      if (panel.sealChar) {
        drawRedSeal(ctx, bx + 19, headerY, 17, panel.sealChar);
      }
      ctx.font = `700 12px ${SERIF_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f0ba78';
      ctx.fillText(panel.speaker, bx + (panel.sealChar ? 33 : 14), headerY + 0.5);

      ctx.strokeStyle = 'rgba(208, 62, 46, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx + 12, by + 26.5);
      ctx.lineTo(bx + bw - 12, by + 26.5);
      ctx.stroke();
    } else if (panel.style === 'boy') {
      // Slate-ink whisper tag pill
      ctx.font = `700 11.5px ${SERIF_FONT}`;
      const tagW = ctx.measureText(panel.speaker).width + 14;
      ctx.fillStyle = '#243236';
      ctx.fillRect(bx + 12, by + 8, tagW, 18);
      ctx.strokeStyle = '#607f86';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(bx + 12, by + 8, tagW, 18);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#eaf3f0';
      ctx.fillText(panel.speaker, bx + 19, by + 17.5);
    }
  }

  // Draw optional lead stage-action text
  let cursorY = by + padTop + (leadLines.length > 0 ? leadFontSize * 0.85 : 0);
  if (leadLines.length > 0) {
    ctx.font = `500 ${leadFontSize}px ${SERIF_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (const line of leadLines) {
      drawStyledLine(ctx, line, bx + padX, cursorY, '#54514a', '#9c261c');
      cursorY += leadLineH;
    }
    cursorY += 5;
  } else {
    cursorY = by + padTop + bodyFontSize * 0.88;
  }

  // Draw main body dialogue text with inline highlights
  const baseColor = panel.style === 'system' ? '#f4ead7' : '#1b1613';
  const accentColor = panel.style === 'system' ? '#ffcf86' : '#a82218';

  ctx.font = `600 ${bodyFontSize}px ${SERIF_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const line of bodyLines) {
    drawStyledLine(ctx, line, bx + padX, cursorY, baseColor, accentColor);
    cursorY += lineH;
  }

  ctx.restore();
}

function drawStyledLine(
  ctx: CanvasRenderingContext2D,
  line: StyledChar[],
  startX: number,
  y: number,
  baseColor: string,
  accentColor: string
) {
  let x = startX;
  for (const item of line) {
    ctx.fillStyle = item.accent ? accentColor : baseColor;
    ctx.fillText(item.ch, x, y);
    x += ctx.measureText(item.ch).width;
  }
}

/** Hand-inked comic speech bubble with a curved pointer tail */
function drawRoundedSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  tailTo: [number, number] | undefined,
  paperPattern: CanvasPattern | null,
  alpha: number
) {
  const buildPath = (ox: number, oy: number) => {
    const lx = x + ox;
    const ly = y + oy;
    ctx.beginPath();
    ctx.moveTo(lx + r, ly);
    ctx.lineTo(lx + w - r, ly);
    ctx.quadraticCurveTo(lx + w, ly, lx + w, ly + r);

    if (tailTo && tailTo[0] > x + w) {
      const baseTop = ly + Math.max(r + 8, Math.min(h - 38, h * 0.34));
      const baseBot = baseTop + 20;
      const tipX = tailTo[0] + ox;
      const tipY = tailTo[1] + oy;
      ctx.lineTo(lx + w, baseTop);
      ctx.quadraticCurveTo(lx + w + (tipX - (lx + w)) * 0.55, baseTop - 6, tipX, tipY);
      ctx.quadraticCurveTo(lx + w + (tipX - (lx + w)) * 0.45, baseBot + 4, lx + w, baseBot);
    }

    ctx.lineTo(lx + w, ly + h - r);
    ctx.quadraticCurveTo(lx + w, ly + h, lx + w - r, ly + h);
    ctx.lineTo(lx + r, ly + h);
    ctx.quadraticCurveTo(lx, ly + h, lx, ly + h - r);
    ctx.lineTo(lx, ly + r);
    ctx.quadraticCurveTo(lx, ly, lx + r, ly);
    ctx.closePath();
  };

  // Ink shadow
  buildPath(4, 4);
  ctx.fillStyle = 'rgba(5, 6, 7, 0.62)';
  ctx.fill();

  // Eerie pale Xuan paper bubble fill
  buildPath(0, 0);
  ctx.fillStyle = 'rgba(238, 236, 226, 0.95)';
  ctx.fill();

  if (paperPattern) {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = alpha * 0.4;
    ctx.fillStyle = paperPattern;
    ctx.fillRect(x, y, w + 140, h);
    ctx.restore();
  }

  // Hand-inked bold outline + subtle jade-ink inner accent
  buildPath(0, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(72, 102, 108, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
}

/** Classic Chinese eerie web-novel floating System Host HUD (drawn directly in Prologue Beat 3) */
function drawBeat3WebNovelSystemHud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  progress: number,
  t: number
) {
  ctx.save();
  ctx.globalAlpha = progress;
  ctx.translate(0, (1 - progress) * -7);

  // Subtle crimson aura behind the spirit screen
  drawInkWashBlot(ctx, x + w * 0.5, y + h * 0.5, w * 0.62, h * 0.72, 0.2, '196, 42, 32');

  // Drop shadow & translucent sumi-ink spirit screen
  ctx.fillStyle = 'rgba(4, 3, 3, 0.72)';
  ctx.fillRect(x + 4, y + 4, w, h);

  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(28, 16, 15, 0.92)');
  bg.addColorStop(1, 'rgba(11, 10, 11, 0.95)');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // Horizontal talisman-screen scanlines
  ctx.fillStyle = 'rgba(244, 218, 176, 0.036)';
  for (let sy = y + 4; sy < y + h - 4; sy += 4) {
    ctx.fillRect(x + 4, sy, w - 8, 1);
  }

  // Subtle moving crimson scan glint
  const scanY = y + 8 + ((t * 28) % Math.max(16, h - 16));
  const scanG = ctx.createLinearGradient(x, scanY - 8, x, scanY + 8);
  scanG.addColorStop(0, 'rgba(220, 62, 46, 0)');
  scanG.addColorStop(0.5, 'rgba(220, 62, 46, 0.14)');
  scanG.addColorStop(1, 'rgba(220, 62, 46, 0)');
  ctx.fillStyle = scanG;
  ctx.fillRect(x + 4, scanY - 8, w - 8, 16);

  // Double ink + cinnabar border + gold corner ticks
  ctx.strokeStyle = '#0e0a09';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(218, 66, 48, 0.82)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);

  ctx.strokeStyle = 'rgba(238, 188, 120, 0.8)';
  ctx.lineWidth = 1.3;
  const cs = 8;
  for (const [cx, cy, dx, dy] of [
    [x + 6, y + 6, 1, 1],
    [x + w - 6, y + 6, -1, 1],
    [x + 6, y + h - 6, 1, -1],
    [x + w - 6, y + h - 6, -1, -1]
  ] as Array<[number, number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cs);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cs, cy);
    ctx.stroke();
  }

  // Header bar: [叮] 宿主绑定面板 · 已接入
  ctx.fillStyle = 'rgba(176, 36, 26, 0.34)';
  ctx.fillRect(x + 5, y + 5, w - 10, 22);
  drawRedSeal(ctx, x + 17, y + 16, 15, '叮');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 11.5px ${SERIF_FONT}`;
  ctx.fillStyle = '#ffe5bc';
  ctx.fillText('宿主档案 · 冥契终端', x + 29, y + 16.5);

  // Blinking live dot on right
  const blink = 0.55 + 0.45 * Math.sin(t * 4.2);
  ctx.fillStyle = `rgba(235, 92, 72, ${blink.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(x + w - 58, y + 16, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `600 10.5px ${SERIF_FONT}`;
  ctx.fillStyle = '#f3b7a6';
  ctx.fillText('已绑定', x + w - 51, y + 16.5);

  // Classic web-novel Host Attribute lines
  const rowX = x + 13;
  ctx.font = `600 11.5px ${SERIF_FONT}`;

  // Row 1: 宿主 + 据点
  ctx.fillStyle = '#bfa686';
  ctx.fillText('宿主', rowX, y + 41);
  ctx.fillStyle = '#f8efe0';
  ctx.fillText('新任掌柜', rowX + 30, y + 41);

  ctx.fillStyle = '#bfa686';
  ctx.fillText('据点', rowX + 102, y + 41);
  ctx.fillStyle = '#f8efe0';
  ctx.fillText('永安纸扎铺', rowX + 132, y + 41);

  // Row 2: 周期 + 每日硬耗
  ctx.fillStyle = '#bfa686';
  ctx.fillText('周期', rowX, y + 63);
  ctx.fillStyle = '#ffcf86';
  ctx.fillText('守铺 15 日', rowX + 30, y + 63);

  ctx.fillStyle = '#bfa686';
  ctx.fillText('硬耗', rowX + 102, y + 63);
  ctx.fillStyle = '#ffb5a2';
  ctx.fillText('口粮 ×1/日', rowX + 132, y + 63);

  // Divider
  ctx.strokeStyle = 'rgba(218, 172, 114, 0.24)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 77);
  ctx.lineTo(x + w - 12, y + 77);
  ctx.stroke();

  // Row 3: 阿契承认度 segmented bar (12%)
  ctx.fillStyle = '#e5a474';
  ctx.fillText('阿契承认度', rowX, y + 93);
  ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#ffcf86';
  ctx.textAlign = 'right';
  ctx.fillText('12%  [监测中]', x + w - 13, y + 93);

  // 10-segment eerie progress track
  const segCount = 10;
  const barX = rowX;
  const barY = y + 106;
  const barW = w - 26;
  const gap = 3;
  const segW = (barW - gap * (segCount - 1)) / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = barX + i * (segW + gap);
    const active = i < 2; // ~12% visually fills 1.2 -> 2 glowing runes
    ctx.fillStyle = active ? (i === 0 ? '#e3a55c' : '#d63e2d') : 'rgba(255, 244, 224, 0.08)';
    ctx.fillRect(sx, barY, segW, 8);
    ctx.strokeStyle = active ? 'rgba(244, 198, 134, 0.65)' : 'rgba(218, 172, 114, 0.24)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, barY, segW, 8);
  }

  ctx.restore();
}

/** Graceful ink-wash fallback only during the brief moment an image is still decoding */
function drawLoadingFallback(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  beat: PrologueBeat,
  patterns: ComicPatterns
) {
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 40, w * 0.5, h * 0.5, w * 0.65);
  bg.addColorStop(0, '#1e2022');
  bg.addColorStop(1, '#0b0c0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (patterns.woodcutH) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = patterns.woodcutH;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  drawRedSeal(ctx, w * 0.5, h * 0.48, 56, beat.seal);
}
