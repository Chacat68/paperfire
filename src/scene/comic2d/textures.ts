export interface ComicPatterns {
  paperTile: HTMLCanvasElement;
  woodcutH: CanvasPattern | null;
}

export function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

let cachedPaperTile: HTMLCanvasElement | null = null;
let cachedWcH: HTMLCanvasElement | null = null;

function getSharedTiles(): { paperTile: HTMLCanvasElement; wcH: HTMLCanvasElement } {
  if (cachedPaperTile && cachedWcH) {
    return { paperTile: cachedPaperTile, wcH: cachedWcH };
  }
  const rand = makeSeededRand(7331);

  // 1. 宣纸纤维、泛黄虫蛀斑与水墨飞点 (256x256 tileable)
  const paperTile = document.createElement('canvas');
  paperTile.width = 256;
  paperTile.height = 256;
  const pctx = paperTile.getContext('2d')!;
  pctx.clearRect(0, 0, 256, 256);

  // Long delicate mulberry / xuan paper fibers
  for (let i = 0; i < 520; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 6 + rand() * 18;
    const ang = rand() * Math.PI * 2;
    pctx.strokeStyle = rand() > 0.45 ? 'rgba(248, 240, 224, 0.055)' : 'rgba(14, 12, 11, 0.065)';
    pctx.lineWidth = 0.65;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    pctx.stroke();
  }
  // Subtle organic ink mist blotches & aged foxing dots
  for (let i = 0; i < 210; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.4 + rand() * 1.3;
    pctx.fillStyle = rand() > 0.18 ? 'rgba(14, 12, 11, 0.085)' : 'rgba(168, 36, 28, 0.055)';
    pctx.beginPath();
    pctx.arc(x, y, r, 0, Math.PI * 2);
    pctx.fill();
  }

  // 2. 民国木刻细密横线 (Horizontal fine engraving lines)
  const wcH = document.createElement('canvas');
  wcH.width = 32;
  wcH.height = 8;
  const wch = wcH.getContext('2d')!;
  wch.strokeStyle = 'rgba(14, 12, 11, 0.2)';
  wch.lineWidth = 0.85;
  wch.beginPath();
  wch.moveTo(0, 2);
  wch.lineTo(25, 2);
  wch.moveTo(6, 6);
  wch.lineTo(32, 6);
  wch.stroke();

  cachedPaperTile = paperTile;
  cachedWcH = wcH;
  return { paperTile, wcH };
}

/**
 * Generates cached offscreen Chinese ink-wash & Republican-era fine-line engraving patterns:
 * - Aged Xuan paper fiber & foxing speckles
 * - Republican-era lianhuanhua horizontal fine woodcut hatching
 */
export function createComicPatterns(ctx: CanvasRenderingContext2D): ComicPatterns {
  const { paperTile, wcH } = getSharedTiles();
  return {
    paperTile,
    woodcutH: ctx.createPattern(wcH, 'repeat')
  };
}

export const INK = '#111010';
export const CINNABAR = '#b6281e';

/** Expressive Chinese dry-brush stroke (飞白枯笔) using layered offset micro-strokes */
export function dryBrushLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width = 3.2,
  color = INK,
  alpha = 0.85
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Split bristle trace (飞白边丝)
  ctx.globalAlpha = alpha * 0.42;
  ctx.lineWidth = Math.max(0.8, width * 0.35);
  ctx.beginPath();
  ctx.moveTo(x1 + 1.2, y1 - 1.1);
  ctx.lineTo(x2 - 0.8, y2 + 1.2);
  ctx.stroke();
  ctx.restore();
}

/** Soft organic wet sumi ink-wash cloud / stain (水墨破墨晕染) */
export function drawInkWashBlot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number,
  tint = '14, 15, 16'
) {
  ctx.save();
  const r = Math.max(rx, ry);
  const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  g.addColorStop(0, `rgba(${tint}, ${alpha})`);
  g.addColorStop(0.55, `rgba(${tint}, ${alpha * 0.52})`);
  g.addColorStop(0.82, `rgba(${tint}, ${alpha * 0.18})`);
  g.addColorStop(1, `rgba(${tint}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Traditional cinnabar seal stamp */
export function drawRedSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  char: string
) {
  ctx.save();
  ctx.fillStyle = '#a8221a';
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  ctx.strokeStyle = '#df6852';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(x - size / 2 + 1.5, y - size / 2 + 1.5, size - 3, size - 3);
  ctx.fillStyle = '#f6ecd8';
  ctx.font = `700 ${Math.round(size * 0.64)}px "Songti SC","STSong",SimSun,serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, x, y + 1);
  ctx.restore();
}

/** Comic atmospheric vertical onomatopoeia (中式线描诡漫拟声词) */
export function drawComicSfx(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  alpha: number,
  tint: 'bone' | 'crimson' | 'jade' = 'bone',
  tilt = -0.08
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.font = `900 ${size}px "Songti SC","STSong","Noto Serif CJK SC",serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fill = tint === 'crimson' ? '#d43326' : tint === 'jade' ? '#d4ded8' : '#efe7d6';
  const step = size * 1.04;
  for (let i = 0; i < text.length; i++) {
    const cy = i * step;
    const jitterX = (i % 2 === 0 ? -1 : 1) * 2.1;
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeStyle = '#0f0e0e';
    ctx.lineJoin = 'round';
    ctx.strokeText(text[i], jitterX, cy);
    ctx.fillStyle = fill;
    ctx.fillText(text[i], jitterX, cy);
  }
  ctx.restore();
}

/** Republican-era illustrated-book key-fret corner ornament (民国连环画回纹角框) */
export function drawRepublicanFrameCorners(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string
) {
  const m = 10;
  const s = 22;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  const corners: Array<[number, number, number, number]> = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1]
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * s);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * s, y);
    ctx.moveTo(x + dx * 6, y + dy * (s - 6));
    ctx.lineTo(x + dx * 6, y + dy * 6);
    ctx.lineTo(x + dx * (s - 6), y + dy * 6);
    ctx.stroke();
  }
  ctx.restore();
}
