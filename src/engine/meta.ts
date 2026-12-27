import { CHARACTER_PROFILES } from '../data/characters';
import { NIGHT_ORDERS } from '../data/night';
import type { ActiveToken, GameState } from '../data/types';

export const META_STORAGE_KEY = 'paperfire-v4-meta';

export const VIRAL_TOKEN_IDS = [
  'courier_receipt',
  'ward_badge',
  'elegy_score',
  'zodiac_chip',
  'red_zhong_die',
  'bridge_lantern_oar',
  'puppet_cross'
] as const;

export type EndingId =
  | 'true_ending'
  | 'street_patron'
  | 'folklore_warden'
  | 'steady_foot'
  | 'barely_open'
  | 'debt_left';

export const ENDING_LABELS: Record<EndingId, string> = {
  true_ending: '真结局 · 阴阳两安',
  street_patron: '烟火结局 · 老街灯火',
  folklore_warden: '异闻结局 · 百诡共契',
  steady_foot: '宿命结局 · 永安镇魂',
  barely_open: '破局结局 · 焚铺游方',
  debt_left: '沉沦结局 · 冥墟易主'
};

export interface MetaArchive {
  metCharacterIds: string[];
  unlockedIntelIds: string[];
  collectedDiaryIds: string[];
  collectedTokenIds: string[];
  endingsUnlocked: EndingId[];
  runsCompleted: number;
  bestPts: number;
  bestEndlessDay: number;
  bestEndlessWaves: number;
  bestEndlessScore: number;
}

export function createEmptyMetaArchive(): MetaArchive {
  return {
    metCharacterIds: ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'],
    unlockedIntelIds: [],
    collectedDiaryIds: [],
    collectedTokenIds: [],
    endingsUnlocked: [],
    runsCompleted: 0,
    bestPts: 0,
    bestEndlessDay: 0,
    bestEndlessWaves: 0,
    bestEndlessScore: 0
  };
}

/** 返回当前状态满足条件的全部可选结局（按默认优先级排序），供多结局同时达成时由玩家自选落印 */
export function getEligibleEndings(state: GameState): EndingId[] {
  const isFullCampaign = state.maxDay >= 15;
  const allDiaries = (state.diaryPageIds?.length ?? 0) >= 5;
  const nightSuccessCount = Object.values(state.outcomes).filter((o) => o === 'success').length;
  const trapsExposedCount = (state.visitRecords ?? []).filter((r) => r.result === 'trap_exposed').length;
  const echoCount = state.triggeredEchoIds?.length ?? 0;
  const viralTokenCount = state.tokens.filter((t) =>
    (VIRAL_TOKEN_IDS as readonly string[]).includes(t.id)
  ).length;
  const skillsCount = state.learnedSkills?.length ?? 0;

  const eligible: EndingId[] = [];

  // 1. 真结局 · 阴阳两安（真相破契线：集齐五篇日记、清零把柄、阴阳口碑兼备）
  if (
    isFullCampaign &&
    allDiaries &&
    state.h < 10 &&
    state.handle === 0 &&
    state.ty >= 8 &&
    state.tn >= 6
  ) {
    eligible.push('true_ending');
  }

  // 2. 烟火结局 · 老街灯火（人间情义线：深耕老街因果回响 ≥ 4、雇佣小栓且阳间口碑极高）
  if (
    isFullCampaign &&
    echoCount >= 4 &&
    state.helper.hired &&
    state.ty >= 10 &&
    state.h < 12
  ) {
    eligible.push('street_patron');
  }

  // 3. 异闻结局 · 百诡共契（奇客万象线：收存 ≥ 3 件异闻信物或 ≥ 6 件总信物、识破 ≥ 3 次诱杀且夜誉高）
  if (
    isFullCampaign &&
    (viralTokenCount >= 3 || state.tokens.length >= 6) &&
    trapsExposedCount >= 3 &&
    state.tn >= 7 &&
    state.h < 14
  ) {
    eligible.push('folklore_warden');
  }

  // 4. 宿命结局 · 永安镇魂（守规稳健线：阴气受控、把柄清零且稳健成业）
  if (
    state.h < 12 &&
    state.handle === 0 &&
    (state.m >= 60 || nightSuccessCount >= 6 || (isFullCampaign && (Boolean(state.finalAuditDone) || state.outcomes[15] === 'success')))
  ) {
    eligible.push('steady_foot');
  }

  if (eligible.length > 0) return eligible;

  // 5. 破局结局 · 焚铺游方（独行断契线：阴气未失控且具备自保本领或基本街坊交情）
  if (state.h < 12 && (state.ty >= 4 || skillsCount >= 4 || trapsExposedCount >= 2)) {
    return ['barely_open'];
  }

  // 6. 沉沦结局 · 冥墟易主（阴气失控或暗债缠身）
  return ['debt_left'];
}

export function evaluateEnding(state: GameState): EndingId {
  const eligible = getEligibleEndings(state);
  if (state.chosenEndingId && eligible.includes(state.chosenEndingId)) {
    return state.chosenEndingId;
  }
  return eligible[0];
}

function sanitizeCharacterIds(ids: unknown): string[] {
  const out = new Set<string>(['liu_tailor', 'helper_xiaoshuan', 'paper_boy']);
  if (Array.isArray(ids)) {
    for (const raw of ids) {
      if (typeof raw !== 'string') continue;
      const mapped = raw === 'elder_scholar' ? 'old_scholar' : raw;
      if (CHARACTER_PROFILES[mapped]) out.add(mapped);
    }
  }
  return [...out];
}

function sanitizeStringList(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((v): v is string => typeof v === 'string' && v.length > 0))];
}

function sanitizeEndings(list: unknown): EndingId[] {
  const valid = new Set<EndingId>([
    'true_ending',
    'street_patron',
    'folklore_warden',
    'steady_foot',
    'barely_open',
    'debt_left'
  ]);
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((v): v is EndingId => typeof v === 'string' && valid.has(v as EndingId)))];
}

export function sanitizeMetaArchive(raw: unknown): MetaArchive {
  if (!raw || typeof raw !== 'object') return createEmptyMetaArchive();
  const parsed = raw as Partial<MetaArchive>;
  return {
    metCharacterIds: sanitizeCharacterIds(parsed.metCharacterIds),
    unlockedIntelIds: sanitizeStringList(parsed.unlockedIntelIds),
    collectedDiaryIds: sanitizeStringList(parsed.collectedDiaryIds),
    collectedTokenIds: sanitizeStringList(parsed.collectedTokenIds),
    endingsUnlocked: sanitizeEndings(parsed.endingsUnlocked),
    runsCompleted: typeof parsed.runsCompleted === 'number' && Number.isFinite(parsed.runsCompleted) && parsed.runsCompleted >= 0 ? Math.floor(parsed.runsCompleted) : 0,
    bestPts: typeof parsed.bestPts === 'number' && Number.isFinite(parsed.bestPts) && parsed.bestPts >= 0 ? Math.floor(parsed.bestPts) : 0,
    bestEndlessDay:
      typeof parsed.bestEndlessDay === 'number' && Number.isFinite(parsed.bestEndlessDay) && parsed.bestEndlessDay >= 0
        ? Math.floor(parsed.bestEndlessDay)
        : 0,
    bestEndlessWaves:
      typeof parsed.bestEndlessWaves === 'number' && Number.isFinite(parsed.bestEndlessWaves) && parsed.bestEndlessWaves >= 0
        ? Math.floor(parsed.bestEndlessWaves)
        : 0,
    bestEndlessScore:
      typeof parsed.bestEndlessScore === 'number' && Number.isFinite(parsed.bestEndlessScore) && parsed.bestEndlessScore >= 0
        ? Math.floor(parsed.bestEndlessScore)
        : 0
  };
}

let cachedMetaRaw: string | null = null;
let cachedMetaValue: MetaArchive | null = null;

function cloneMetaArchive(meta: MetaArchive): MetaArchive {
  return {
    ...meta,
    metCharacterIds: [...meta.metCharacterIds],
    unlockedIntelIds: [...meta.unlockedIntelIds],
    collectedDiaryIds: [...meta.collectedDiaryIds],
    collectedTokenIds: [...meta.collectedTokenIds],
    endingsUnlocked: [...meta.endingsUnlocked]
  };
}

export function loadMetaArchive(): MetaArchive {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      if (raw === cachedMetaRaw && cachedMetaValue) {
        return cloneMetaArchive(cachedMetaValue);
      }
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        const clean = sanitizeMetaArchive(parsed);
        cachedMetaRaw = raw;
        cachedMetaValue = clean;
        return cloneMetaArchive(clean);
      }
    } else {
      cachedMetaRaw = null;
      cachedMetaValue = null;
    }
  } catch {
    // ignore storage errors
  }
  return createEmptyMetaArchive();
}

export function saveMetaArchive(meta: MetaArchive): void {
  const clean = sanitizeMetaArchive(meta);
  const serialized = JSON.stringify(clean);
  cachedMetaRaw = serialized;
  cachedMetaValue = clean;
  try {
    localStorage.setItem(META_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
}

const TOKEN_CATALOG: ActiveToken[] = (() => {
  const map = new Map<string, ActiveToken>();
  for (const order of Object.values(NIGHT_ORDERS)) {
    if (order.tokenReward && !map.has(order.tokenReward.id)) {
      map.set(order.tokenReward.id, { ...order.tokenReward });
    }
  }
  return [...map.values()];
})();

const TOKEN_BY_ID: Record<string, ActiveToken> = Object.fromEntries(
  TOKEN_CATALOG.map((t) => [t.id, t])
);

export function getTokenCatalog(): ActiveToken[] {
  return TOKEN_CATALOG.map((t) => ({ ...t }));
}

export function getTokenById(id: string | null | undefined): ActiveToken | undefined {
  if (!id) return undefined;
  const hit = TOKEN_BY_ID[id];
  return hit ? { ...hit } : undefined;
}

export function getInheritableTokens(meta: MetaArchive = loadMetaArchive()): ActiveToken[] {
  const owned = new Set(meta.collectedTokenIds);
  return TOKEN_CATALOG.filter((t) => owned.has(t.id)).map((t) => ({ ...t }));
}

export function clearMetaArchive(): void {
  cachedMetaRaw = null;
  cachedMetaValue = null;
  try {
    localStorage.removeItem(META_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function syncMetaFromState(state: GameState): MetaArchive {
  const meta = loadMetaArchive();
  let changed = false;

  const metSet = new Set(meta.metCharacterIds);
  for (const id of state.metCharacterIds ?? []) {
    const mapped = id === 'elder_scholar' ? 'old_scholar' : id;
    if (CHARACTER_PROFILES[mapped] && !metSet.has(mapped)) {
      metSet.add(mapped);
      changed = true;
    }
  }
  if (changed) meta.metCharacterIds = [...metSet];

  const intelSet = new Set(meta.unlockedIntelIds);
  let intelChanged = false;
  for (const id of state.unlockedIntelIds ?? []) {
    if (!intelSet.has(id)) {
      intelSet.add(id);
      intelChanged = true;
    }
  }
  if (intelChanged) {
    meta.unlockedIntelIds = [...intelSet];
    changed = true;
  }

  const diarySet = new Set(meta.collectedDiaryIds);
  let diaryChanged = false;
  for (const id of state.diaryPageIds ?? []) {
    if (!diarySet.has(id)) {
      diarySet.add(id);
      diaryChanged = true;
    }
  }
  if (diaryChanged) {
    meta.collectedDiaryIds = [...diarySet];
    changed = true;
  }

  const tokenSet = new Set(meta.collectedTokenIds);
  let tokenChanged = false;
  for (const t of state.tokens ?? []) {
    if (t?.id && !tokenSet.has(t.id)) {
      tokenSet.add(t.id);
      tokenChanged = true;
    }
  }
  if (tokenChanged) {
    meta.collectedTokenIds = [...tokenSet];
    changed = true;
  }

  if (state.endless && state.day >= 16) {
    const isPeakWonToday =
      state.day > 15 && (state.day - 15) % 5 === 0 && state.outcomes[state.day] === 'success';
    const completedWaves = Math.max(
      0,
      Math.floor((state.day - 16) / 5) + (isPeakWonToday ? 1 : 0)
    );
    const score = Math.max(0, Math.floor(state.endlessScore ?? 0));
    if (state.day > meta.bestEndlessDay) {
      meta.bestEndlessDay = state.day;
      changed = true;
    }
    if (completedWaves > meta.bestEndlessWaves) {
      meta.bestEndlessWaves = completedWaves;
      changed = true;
    }
    if (score > meta.bestEndlessScore) {
      meta.bestEndlessScore = score;
      changed = true;
    }
  }

  if (state.phase === 'end' && !state.metaRecordedEnd) {
    state.metaRecordedEnd = true;
    if (!state.endless) {
      const ending = evaluateEnding(state);
      if (!meta.endingsUnlocked.includes(ending)) {
        meta.endingsUnlocked.push(ending);
      }
      meta.runsCompleted += 1;
    }
    meta.bestPts = Math.max(meta.bestPts, state.pts);
    changed = true;
  }

  if (changed) {
    saveMetaArchive(meta);
  }
  return meta;
}
