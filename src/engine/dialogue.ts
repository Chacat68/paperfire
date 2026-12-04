import type { DialogueBeat } from '../data/types';

/** 单次对白框推荐最大可见字数（约 2 行清爽漫画排版，超出则自动拆成多页播放） */
export const MAX_DIALOGUE_LINE_CHARS = 44;

const SOFT_ORPHAN_SLACK = 5;
const MIN_TAIL_CHARS = 8;

const STRONG_END_RE = /[。！？；]/;
const CLOSING_PUNCT = new Set('」』”）)]】》');

const paginatedCache = new WeakMap<DialogueBeat[], DialogueBeat[]>();

/** 统计去除 **强调标记** 后的实际可见字符数 */
export function visibleDialogueLength(text: string): number {
  return text.replace(/\*\*/g, '').length;
}

/** 切分为原子单元，确保 **高亮词组** 永不被截断 */
interface Atom {
  raw: string;
  visLen: number;
  highlight: boolean;
}

function tokenizeAtoms(text: string): Atom[] {
  const atoms: Atom[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      atoms.push({ raw: part, visLen: part.length - 4, highlight: true });
    } else {
      for (const ch of part) {
        atoms.push({ raw: ch, visLen: 1, highlight: false });
      }
    }
  }
  return atoms;
}

/** 先按句末强标点（。！？；）切成完整句子，保留后随收尾引号 */
function splitByStrongSentences(text: string): string[] {
  const atoms = tokenizeAtoms(text);
  const out: string[] = [];
  let buf = '';

  for (let i = 0; i < atoms.length; i++) {
    const a = atoms[i];
    buf += a.raw;
    const isStrongEnd = !a.highlight && STRONG_END_RE.test(a.raw);
    if (isStrongEnd) {
      while (i + 1 < atoms.length && !atoms[i + 1].highlight && CLOSING_PUNCT.has(atoms[i + 1].raw)) {
        i++;
        buf += atoms[i].raw;
      }
      const trimmed = buf.trim();
      if (trimmed) out.push(trimmed);
      buf = '';
    }
  }
  const rest = buf.trim();
  if (rest) out.push(rest);
  return out;
}

/** 查找距离中点最近、且不拆散 **高亮** 的次级停顿切分位置 */
function findBalancedSplitIndex(atoms: Atom[], totalVis: number): number {
  const target = totalVis * 0.5;
  const tiers: Array<(idx: number) => boolean> = [
    // Tier 1: 破折号 —— 或 省略号 ……（切在第二字符之后）
    (idx) =>
      idx >= 1 &&
      !atoms[idx].highlight &&
      !atoms[idx - 1].highlight &&
      ((atoms[idx].raw === '—' && atoms[idx - 1].raw === '—') ||
        (atoms[idx].raw === '…' && atoms[idx - 1].raw === '…')),
    // Tier 2: 冒号 / 逗号 / 顿号
    (idx) => !atoms[idx].highlight && (atoms[idx].raw === '：' || atoms[idx].raw === '，' || atoms[idx].raw === '、')
  ];

  for (const matcher of tiers) {
    let bestSplit = -1;
    let bestDist = Infinity;
    let acc = 0;
    for (let i = 0; i < atoms.length - 1; i++) {
      acc += atoms[i].visLen;
      if (acc < MIN_TAIL_CHARS || totalVis - acc < MIN_TAIL_CHARS) continue;
      if (matcher(i)) {
        const dist = Math.abs(acc - target);
        if (dist < bestDist) {
          bestDist = dist;
          bestSplit = i + 1;
        }
      }
    }
    if (bestSplit > 0) return bestSplit;
  }

  // 兜底：无标点超长句，在中点附近不拆散高亮处切分
  let acc = 0;
  for (let i = 0; i < atoms.length - 1; i++) {
    acc += atoms[i].visLen;
    if (acc >= target) return i + 1;
  }
  return Math.max(1, Math.floor(atoms.length / 2));
}

function splitLongClause(clause: string, maxChars: number): string[] {
  const totalVis = visibleDialogueLength(clause);
  if (totalVis <= maxChars + SOFT_ORPHAN_SLACK) return [clause];

  const atoms = tokenizeAtoms(clause);
  const splitAt = findBalancedSplitIndex(atoms, totalVis);
  const left = atoms
    .slice(0, splitAt)
    .map((a) => a.raw)
    .join('')
    .trim();
  const right = atoms
    .slice(splitAt)
    .map((a) => a.raw)
    .join('')
    .trim();

  if (!left || !right) return [clause];
  return [...splitLongClause(left, maxChars), ...splitLongClause(right, maxChars)];
}

/** 判断整句是否被一对完整的最外层「…」包裹 */
function hasBalancedOuterQuotes(text: string): boolean {
  if (!text.startsWith('「') || !text.endsWith('」') || text.length < 3) return false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '「') depth++;
    else if (text[i] === '」') {
      depth--;
      if (depth === 0 && i < text.length - 1) return false;
    }
  }
  return depth === 0;
}

/** 将一条对白按字数上限智能拆分成多条短对白（保持中文句读自然与引用符号完整） */
export function splitDialogueLine(line: string, maxChars = MAX_DIALOGUE_LINE_CHARS): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [''];
  if (visibleDialogueLength(trimmed) <= maxChars + SOFT_ORPHAN_SLACK) return [trimmed];

  const wrapped = hasBalancedOuterQuotes(trimmed);
  const body = wrapped ? trimmed.slice(1, -1).trim() : trimmed;
  const effectiveLimit = wrapped ? Math.max(20, maxChars - 2) : maxChars;

  // 1. 先按句末标点切分，并对超长单句做均衡二级切分
  const atomicPieces: string[] = [];
  for (const sentence of splitByStrongSentences(body)) {
    atomicPieces.push(...splitLongClause(sentence, effectiveLimit));
  }

  // 2. 贪心合并相邻短句，避免出现过碎的单句
  const merged: string[] = [];
  for (const piece of atomicPieces) {
    if (merged.length === 0) {
      merged.push(piece);
      continue;
    }
    const prev = merged[merged.length - 1];
    const combinedLen = visibleDialogueLength(prev) + visibleDialogueLength(piece);
    const pieceLen = visibleDialogueLength(piece);
    const allowMerge =
      combinedLen <= effectiveLimit ||
      (pieceLen <= MIN_TAIL_CHARS && combinedLen <= effectiveLimit + SOFT_ORPHAN_SLACK);
    if (allowMerge) {
      merged[merged.length - 1] = `${prev}${piece}`;
    } else {
      merged.push(piece);
    }
  }

  return wrapped ? merged.map((chunk) => `「${chunk}」`) : merged;
}

/**
 * 将一组 DialogueBeat 按单框字数上限自动分页。
 * 超长台词会拆为连续多框播放：首框保留神态动作 cue，后续承接框省略重复 cue 让节奏更利落。
 */
export function paginateDialogueBeats(
  beats: DialogueBeat[],
  maxChars = MAX_DIALOGUE_LINE_CHARS
): DialogueBeat[] {
  if (maxChars === MAX_DIALOGUE_LINE_CHARS) {
    const cached = paginatedCache.get(beats);
    if (cached) return cached;
  }

  const expanded: DialogueBeat[] = [];
  for (const beat of beats) {
    const parts = splitDialogueLine(beat.line, maxChars);
    parts.forEach((part, idx) => {
      expanded.push({
        speaker: beat.speaker,
        cue: idx === 0 ? beat.cue : '',
        line: part
      });
    });
  }

  if (maxChars === MAX_DIALOGUE_LINE_CHARS) {
    paginatedCache.set(beats, expanded);
  }
  return expanded;
}
