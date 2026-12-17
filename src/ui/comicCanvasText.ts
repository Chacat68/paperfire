export const COMIC_CANVAS_W = 960;
export const COMIC_CANVAS_H = 540;
export const SERIF_FONT = '"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif';
const NO_LINE_START = new Set('，。、：；！？…」】》）—·.,:;!?');

export interface StyledChar {
  ch: string;
  accent: boolean;
}

export function tokenizeRichText(text: string, highlightRe: RegExp): StyledChar[] {
  const out: StyledChar[] = [];
  let last = 0;
  highlightRe.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = highlightRe.exec(text)) !== null) {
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

export function layoutStyledLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  highlightRe: RegExp
): StyledChar[][] {
  const chars = tokenizeRichText(text, highlightRe);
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

export function drawStyledLine(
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

export function easeOutCubic(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return 1 - (1 - c) ** 3;
}
