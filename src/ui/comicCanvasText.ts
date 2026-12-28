import { getLocale } from '../i18n';

export const COMIC_CANVAS_W = 960;
export const COMIC_CANVAS_H = 540;
export const SERIF_FONT = '"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif';
const NO_LINE_START = new Set('，。、：；！？…」】》）—·.,:;!?');

export function getComicSerifFont(): string {
  const loc = getLocale();
  if (loc === 'zh-TW') return '"PingFang TC","Noto Serif CJK TC","PMingLiU","Songti TC",serif';
  if (loc === 'ja') return '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
  if (loc === 'ko') return '"Nanum Myeongjo","AppleMyungjo","Batang","Noto Serif CJK KR",serif';
  if (loc === 'en') return '"Iowan Old Style","Palatino Linotype","Book Antiqua",Georgia,serif';
  return SERIF_FONT;
}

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

const LAYOUT_CACHE = new Map<string, StyledChar[][]>();
const MAX_LAYOUT_CACHE = 160;

export function layoutStyledLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  highlightRe: RegExp
): StyledChar[][] {
  const cacheKey = `${ctx.font}|${Math.round(maxWidth)}|${highlightRe.source}|${text}`;
  const cached = LAYOUT_CACHE.get(cacheKey);
  if (cached) return cached;

  const chars = tokenizeRichText(text, highlightRe);
  // Group atomic pairs like —— / …… / 。」 AND Latin word runs so English words never wrap mid-word
  const units: StyledChar[][] = [];
  for (let i = 0; i < chars.length; i++) {
    const cur = chars[i];
    const next = chars[i + 1];
    if (/[A-Za-z0-9]/.test(cur.ch)) {
      const word: StyledChar[] = [cur];
      while (i + 1 < chars.length && /[A-Za-z0-9'’-]/.test(chars[i + 1].ch)) {
        i++;
        word.push(chars[i]);
      }
      units.push(word);
    } else if (next && ((cur.ch === '—' && next.ch === '—') || (cur.ch === '…' && next.ch === '…'))) {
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
  if (LAYOUT_CACHE.size >= MAX_LAYOUT_CACHE) {
    LAYOUT_CACHE.clear();
  }
  LAYOUT_CACHE.set(cacheKey, lines);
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
  let i = 0;
  while (i < line.length) {
    const accent = line[i].accent;
    let run = line[i].ch;
    i++;
    while (i < line.length && line[i].accent === accent) {
      run += line[i].ch;
      i++;
    }
    ctx.fillStyle = accent ? accentColor : baseColor;
    ctx.fillText(run, x, y);
    x += ctx.measureText(run).width;
  }
}

export function easeOutCubic(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return 1 - (1 - c) ** 3;
}
