import { DAY_ORDERS } from '../data/orders';
import { t } from '../i18n';
import { buildDailyQuests } from '../data/systemShop';
import type { GameState, Phase, RunDifficulty, ScenarioId, SkillId, VisitRecord } from '../data/types';
import {
  ENDLESS_BLESSINGS,
  formatEndlessEdictsSummary,
  getEndlessWave,
  isEndlessPeakDay,
  rollEndlessBlessingChoices,
  rollEndlessEdicts
} from './endless';
import {
  getTokenById,
  loadMetaArchive,
  sanitizeMetaArchive,
  saveMetaArchive,
  syncMetaFromState,
  type MetaArchive
} from './meta';
import {
  DAY_DURATION_SEC,
  NIGHT_DURATION_SEC,
  OUTCOME_LABELS,
  STRICT_DAY_DURATION_SEC,
  STRICT_NIGHT_DURATION_SEC,
  getPhaseDurationSec,
  hasSkill,
  hasToken,
  markCharacterMet,
  note,
  recordVisit,
  snapshotDayStart
} from './stateHelpers';

export {
  DAY_DURATION_SEC,
  NIGHT_DURATION_SEC,
  OUTCOME_LABELS,
  STRICT_DAY_DURATION_SEC,
  STRICT_NIGHT_DURATION_SEC,
  getPhaseDurationSec,
  hasSkill,
  hasToken,
  markCharacterMet,
  note,
  recordVisit
};

export const STORAGE_KEY = 'paperfire-v4-run';
export const LEGACY_STORAGE_KEY = 'paperfire-v3-run';
export const ACTIVE_SLOT_KEY = 'paperfire-v4-active-slot';

export type SaveSlotId = 1 | 2 | 3;

export interface CreateRunOptions {
  difficulty?: RunDifficulty;
  inheritedTokenId?: string;
}

export interface SaveSlotSummary {
  slot: SaveSlotId;
  empty: boolean;
  day: number;
  maxDay: number;
  phase: Phase;
  m: number;
  pts: number;
  difficulty: RunDifficulty;
  endless: boolean;
}

export function getSlotStorageKey(slot: SaveSlotId): string {
  return slot === 1 ? STORAGE_KEY : `${STORAGE_KEY}-slot${slot}`;
}

export function getActiveSaveSlot(): SaveSlotId {
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
    if (raw === '2') return 2;
    if (raw === '3') return 3;
  } catch {
    // ignore storage errors
  }
  return 1;
}

export function setActiveSaveSlot(slot: SaveSlotId): void {
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
  } catch {
    // ignore storage errors
  }
}

function hashOrderForDay(orderId: string, day: number): number {
  let h = day * 37 + 17;
  for (let i = 0; i < orderId.length; i++) {
    h = (h * 31 + orderId.charCodeAt(i)) % 997;
  }
  return h % 7;
}

export function refreshDayOrders(state: GameState): void {
  const prevNonFixed = (state.todayOrders ?? []).filter((id) => {
    const def = DAY_ORDERS.find((o) => o.id === id);
    return Boolean(def && !def.fixedDay && !def.reliefOnly);
  });
  const recentQueue = [...(state.recentDayOrderIds ?? [])];
  for (const id of prevNonFixed) {
    const idx = recentQueue.indexOf(id);
    if (idx !== -1) recentQueue.splice(idx, 1);
    recentQueue.push(id);
  }
  // 保留最近 8 笔非固定来客，配合扩充后的大任务池让每日抽单更丰富不重样
  const trimmedRecent = recentQueue.slice(-8);
  const completedHistory = state.completedDayHistory ?? {};

  const ENDLESS_EXCLUDED_DAY_ORDERS = new Set([
    'd1_chen_white',
    'd1_ajie_prop',
    'd2_wu_cleanse',
    'd15_grand_closing'
  ]);
  const isEndlessDay = state.day > 15;
  const fixed = isEndlessDay
    ? []
    : DAY_ORDERS.filter((o) => o.fixedDay === state.day && !o.reliefOnly);
  const pool = DAY_ORDERS.filter((o) =>
    isEndlessDay
      ? !o.reliefOnly && !ENDLESS_EXCLUDED_DAY_ORDERS.has(o.id)
      : !o.fixedDay && !o.reliefOnly && state.day >= o.dayMin && state.day <= o.dayMax
  );

  // 为每张候选单分配一次性随机扰动，避免跨局永远抽到同一批固定顺序，同时严守连日去重冷却
  const jitterMap = new Map<string, number>();
  for (const o of pool) {
    jitterMap.set(o.id, hashOrderForDay(o.id, state.day) + Math.random() * 44);
  }

  const scoreMap = new Map<string, number>();
  for (const o of pool) {
    let s = (o.priority ?? 0) * 3;
    // 刚在昨日出现过：重度冷却，杜绝连日刷同单
    if (prevNonFixed.includes(o.id)) s -= 260;
    else {
      const recIdx = trimmedRecent.indexOf(o.id);
      if (recIdx !== -1) s -= 65 + recIdx * 10;
    }
    // 近期已完成的单子大幅降低优先级，让未体验过的新委托优先随机刷出
    const lastDoneDay = completedHistory[o.id];
    if (typeof lastDoneDay === 'number') {
      const gap = Math.max(0, state.day - lastDoneDay);
      s -= gap <= 2 ? 140 : gap <= 5 ? 65 : 22;
    }
    // 当期新解锁委托小幅加权，但仍保有随机性
    if (!isEndlessDay && state.day === o.dayMin && state.day > 1) s += 14;
    // 无尽旬末大煞日优先抬升一笔高酬大单助备战
    if (isEndlessDay && isEndlessPeakDay(state.day) && o.payBase >= 32) s += 28;
    s += jitterMap.get(o.id) ?? 0;
    scoreMap.set(o.id, s);
  }
  pool.sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0));

  // 每日刷新单数：D1 保持 2 单新手聚焦，D2+ 默认 3 单供玩家自由挑选（传闻日减 1 单）
  const baseCount = state.day === 1 ? (state.ty >= 7 ? 3 : 2) : 3;
  const targetCount = isEndlessDay
    ? 3
    : Math.max(1, baseCount - (state.rumor && state.day === 4 ? 1 : 0));
  const activePendingIds = new Set((state.activeDayOrders ?? []).map((a) => a.orderId));
  const picked: string[] = [];

  for (const o of fixed) {
    if (!activePendingIds.has(o.id)) picked.push(o.id);
  }
  for (const o of pool) {
    if (picked.length >= targetCount) break;
    if (!picked.includes(o.id) && !activePendingIds.has(o.id)) picked.push(o.id);
  }

  // 空仓止损单独立于普通刷新数量（设计稿 4.6 节 QA-07，仅限第 4 日未完成时）
  if (state.day === 4 && state.reliefEligible && !state.reliefDone && !activePendingIds.has('d4_relief_self')) {
    picked.push('d4_relief_self');
  }

  state.recentDayOrderIds = trimmedRecent;
  state.completedDayHistory = completedHistory;
  state.todayOrders = picked;
  state.completedOrders = [];
  state.declinedDayOrderIds = [];
  state.selectedOrderId = null;
  state.dialogueStep = 0;
  state.listenedOrderIds = [];
}

export function createRun(mode: ScenarioId = 'd1_full', options: CreateRunOptions = {}): GameState {
  const difficulty: RunDifficulty = options.difficulty === 'strict' ? 'strict' : 'normal';
  const run: GameState = {
    day: 1,
    maxDay: 15,
    difficulty,
    phase: 'day',
    phaseRemainingSec: getPhaseDurationSec('day', difficulty),
    dayTab: 'orders',
    selectedOrderId: null,
    selectedNightOrderId: null,
    dialogueStep: 0,
    listenedOrderIds: [],

    ap: 6,
    apMax: 6,
    m: 60,
    s: 9,
    h: 3,
    f: 2,
    ty: 4,
    tn: 1,

    // 穿越初始系统与生存物资（P0）
    pts: 24,
    ration: 2,
    starveStreak: 0,
    introSeen: mode !== 'd1_full',
    dailyQuests: buildDailyQuests(1),

    // 铺面升级、伙计胆量与人情卡（P2）
    upgrades: [],
    helper: { hired: false, name: '伙计小栓', nerve: 6 },
    favorCards: [],
    uneasy: false,
    uneasyCleanDays: 0,

    todayOrders: [],
    completedOrders: [],
    activeDayOrders: [],
    declinedDayOrderIds: [],
    recentDayOrderIds: [],
    completedDayHistory: {},
    todayNightOrders: [],
    rejectedNightOrderIds: [],
    pendingNightOrders: [],
    nightAtmosphere: undefined,
    tonightEvent: null,
    usedProxyToday: false,
    streetSupplyUses: 0,
    streetIntelUses: 0,
    incenseDealToday: false,
    incenseRivalGrudge: false,
    washedHandleThisRun: false,
    tutorialDismissed: mode !== 'd1_full',

    promiseWu: false,
    deposit: 0,
    informedDays: [],
    items: { strip: 0, talisman: 0, wardDoll: 0, extraTurnCharm: 0 },
    tokens: [],
    audit: false,
    rumor: false,
    watchedTonight: false,
    reliefEligible: false,
    reliefDone: false,
    calmDone: false,
    restTonight: false,
    restNextNight: false,
    settleChoreDone: false,
    settleChosenId: null,
    handle: 0,
    d6Previewed: false,

    activeNightOrderId: null,
    turns: 0,
    threat: 0,
    steps: [],
    outcomes: {},
    nightOrderHistory: {},
    lastSettleSummary: '',
    badEndReason: '',
    lastDaySnapshot: null,
    metCharacterIds: ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'],
    visitRecords: [],
    scannedTrapDays: [],
    forecastDays: [],
    unlockedIntelIds: [],
    diaryPageIds: [],
    unlockedTools: [],
    inspectedNightOrderIds: {},
    nightToolUsesToday: 0,
    claimedCodexMilestones: [],
    learnedSkills: [],
    skillUsesTonight: [],
    craftOrderCounter: 0,
    streetZone: 'front',
    streetVisitedToday: [],
    bookstoreVisitsTotal: 0,
    finalAuditDone: false,
    seenAnomalyDays: [],
    completedNightOrderIdsTonight: [],
    wuBreachProvisionalTonight: false,
    watchedBreachProvisionalTonight: false,
    uneasyCleanCountedTonight: false,
    log: [],
    message: t('engine.initMessage')
  };

  if (mode === 'd2_story') {
    Object.assign(run, {
      day: 2,
      m: 48,
      s: 7,
      h: 3,
      f: 2,
      ty: 4,
      tn: 1,
      pts: 34,
      ration: 2,
      outcomes: { 1: 'success' },
      message: '吴支书进门时把一只空烟盒压在了合同上，今夜将有借面诡客上门。'
    });
    run.log.push('D1 · 首日活人与无名送行诡均平稳结清。');
  } else if (mode === 'd3_compare' || mode === 'd3_tight') {
    Object.assign(run, {
      day: 3,
      ap: 2,
      m: 68,
      s: 6,
      h: mode === 'd3_tight' ? 12 : 6,
      f: 2,
      ty: 5,
      tn: 2,
      pts: 42,
      ration: 2,
      outcomes: { 1: 'success', 2: 'success' },
      tokens: [{ id: 'wu_stamp', name: '支书盖章卡', desc: '守密信物 · 可抵消一次镇里抽查' }],
      message: '两笔白天活人单已交付，剩 2 点工时。阿杰提到了第三盏灯与自起纸人。'
    });
    run.log.push('D3 · 两笔日间订单已交付，剩 2 点工时。');
  } else if (mode === 'd4_empty') {
    Object.assign(run, {
      day: 4,
      ap: 6,
      m: 0,
      s: 0,
      f: 0,
      h: 13,
      ty: 2,
      tn: 1,
      pts: 18,
      ration: 1,
      rumor: true,
      reliefEligible: true,
      outcomes: { 1: 'success', 2: 'success', 3: 'failed' },
      message: '昨夜纸人单没封好门，镇群里开始传话。手头空仓，先靠自带料单止损或用功德救急。'
    });
    run.log.push('D3 · 第三盏灯未封门，镇群里开始传话。');
  } else if (mode === 'd5_pressure') {
    Object.assign(run, {
      day: 5,
      maxDay: 5,
      ap: 6,
      m: 54,
      s: 5,
      h: 11,
      f: 2,
      ty: 5,
      tn: 2,
      pts: 46,
      ration: 2,
      handle: 1,
      d6Previewed: true,
      outcomes: { 1: 'success', 2: 'pressed', 3: 'success', 4: 'success' },
      message: '明晚将迎顶格诡异夜，今晚先由旧账阴差核对前五日阴账。'
    });
    run.log.push('D5 · 带着一笔把柄与高阴气迎来五日清算夜。');
  } else if (mode === 'd6_peak') {
    Object.assign(run, {
      day: 6,
      maxDay: 15,
      ap: 6,
      m: 92,
      s: 8,
      h: 6,
      f: 3,
      ty: 6,
      tn: 4,
      pts: 62,
      ration: 3,
      items: { strip: 0, talisman: 1, wardDoll: 1 },
      favorCards: ['card_liu'],
      tokens: [{ id: 'bronze_clasp', name: '旧账铜扣', desc: '五日稳局信物 · 夜单履约成功额外多收 10 现金' }],
      outcomes: { 1: 'success', 2: 'success', 3: 'success', 4: 'success', 5: 'success' },
      message: '【系统警报】北巷无声唢呐响起，今夜将迎首场 3 回合顶格诡异「无轿纸新娘」！'
    });
    run.log.push('D6 · 进入首场顶格诡异夜，已备好柳裁缝人情卡与护身替纸人。');
  } else if (mode === 'd8_viral') {
    Object.assign(run, {
      day: 8,
      maxDay: 15,
      ap: 4,
      apMax: 6,
      m: 112,
      s: 9,
      h: 5,
      f: 3,
      ty: 7,
      tn: 5,
      pts: 68,
      ration: 3,
      upgrades: ['copper_bell'],
      unlockedTools: ['red_thread'],
      diaryPageIds: ['diary_1', 'diary_2'],
      items: { strip: 0, talisman: 1, wardDoll: 1 },
      favorCards: ['card_liu'],
      tokens: [{ id: 'bronze_clasp', name: '旧账铜扣', desc: '五日稳局信物 · 夜单履约成功额外多收 10 现金' }],
      outcomes: { 1: 'success', 2: 'success', 3: 'success', 4: 'success', 5: 'success', 6: 'success', 7: 'success' },
      message: '【异闻奇客专场】落锁入夜即可直面「十二生肖面具官 · 人羊」等热门诡异奇客！'
    });
    run.log.push('D8 · 异闻奇客夜开启，落锁入夜即可迎战「十二生肖面具官 · 人羊」。');
  } else if (mode === 'd10_temple') {
    Object.assign(run, {
      day: 10,
      maxDay: 15,
      ap: 7,
      apMax: 7,
      m: 140,
      s: 10,
      h: 7,
      f: 4,
      ty: 8,
      tn: 6,
      pts: 78,
      ration: 3,
      upgrades: ['copper_bell', 'tall_cabinet'],
      unlockedTools: ['red_thread', 'bronze_mirror'],
      diaryPageIds: ['diary_1', 'diary_2', 'diary_3'],
      helper: { hired: true, name: '伙计小栓', nerve: 6 },
      items: { strip: 0, talisman: 1, wardDoll: 1 },
      favorCards: ['card_liu', 'card_boy'],
      tokens: [{ id: 'crimson_knot', name: '合卺红绳结', desc: '顶格信物 · 夜履约结算额外多得 6 功德' }],
      outcomes: {
        1: 'success',
        2: 'success',
        3: 'success',
        4: 'success',
        5: 'success',
        6: 'success',
        7: 'success',
        8: 'success',
        9: 'success'
      },
      message: '【庙会日】白天全镇重金求彩扎龙头，今夜百戏游神借路压境！'
    });
    run.log.push('D10 · 庙会大日到来，已挂镇魂铜铃并雇佣伙计小栓。');
  } else if (mode === 'd15_final') {
    Object.assign(run, {
      day: 15,
      maxDay: 15,
      ap: 7,
      apMax: 7,
      m: 210,
      s: 12,
      h: 5,
      f: 5,
      ty: 11,
      tn: 9,
      pts: 110,
      sysExpBonus: 780,
      ration: 4,
      upgrades: ['copper_bell', 'jade_censer', 'iron_bolt', 'tall_cabinet'],
      unlockedTools: ['red_thread', 'bronze_mirror'],
      diaryPageIds: ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'],
      helper: { hired: true, name: '伙计小栓', nerve: 8 },
      items: { strip: 0, talisman: 2, wardDoll: 1 },
      favorCards: ['card_liu', 'card_boy'],
      tokens: [
        { id: 'bronze_clasp', name: '旧账铜扣', desc: '五日稳局信物 · 夜单履约成功额外多收 10 现金' },
        { id: 'crimson_knot', name: '合卺红绳结', desc: '顶格信物 · 夜履约结算额外多得 6 功德' },
        { id: 'opera_mask_jade', name: '戏面残玉', desc: '顶格信物 · 终局大账清算时额外压低初始局面 1 点' }
      ],
      outcomes: {
        1: 'success',
        2: 'success',
        3: 'success',
        4: 'success',
        5: 'success',
        6: 'success',
        7: 'success',
        8: 'success',
        9: 'success',
        10: 'success',
        11: 'success',
        12: 'success',
        13: 'success',
        14: 'success'
      },
      message: '【十五日终审】最后一日！办妥镇口大纸幡，静候今夜纸马童与阴差总清算。'
    });
    run.log.push('D15 · 铺面设施齐备，迎来穿越十五日最终大账清算。');
  } else if (mode === 'd16_endless') {
    const wave = getEndlessWave(16);
    const edicts = rollEndlessEdicts(wave);
    Object.assign(run, {
      day: 16,
      maxDay: 16,
      endless: true,
      endlessWave: wave,
      endlessEdicts: edicts,
      endlessBlessings: [],
      pendingEndlessBlessingChoices: rollEndlessBlessingChoices(wave, []),
      endlessScore: 0,
      endlessRetired: false,
      ap: 7,
      apMax: 7,
      m: difficulty === 'strict' ? 95 : 135,
      s: difficulty === 'strict' ? 8 : 11,
      h: 5,
      f: 4,
      ty: 10,
      tn: 8,
      pts: difficulty === 'strict' ? 56 : 82,
      ration: difficulty === 'strict' ? 2 : 3,
      upgrades: ['copper_bell', 'jade_censer', 'iron_bolt', 'tall_cabinet'],
      unlockedTools: ['red_thread', 'bronze_mirror'],
      learnedSkills: ['craft_nimble', 'sight_echo', 'ward_flame'],
      diaryPageIds: ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'],
      helper: { hired: true, name: '伙计小栓', nerve: 8 },
      items: { strip: 0, talisman: 2, wardDoll: 1, extraTurnCharm: 1 },
      favorCards: ['card_liu'],
      tokens: [
        { id: 'bronze_clasp', name: '旧账铜扣', desc: '五日稳局信物 · 夜单履约成功额外多收 10 现金' },
        { id: 'crimson_knot', name: '合卺红绳结', desc: '顶格信物 · 夜履约结算额外多得 6 功德' }
      ],
      outcomes: {
        1: 'success',
        2: 'success',
        3: 'success',
        4: 'success',
        5: 'success',
        6: 'success',
        7: 'success',
        8: 'success',
        9: 'success',
        10: 'success',
        11: 'success',
        12: 'success',
        13: 'success',
        14: 'success',
        15: 'success'
      },
      phaseRemainingSec: getPhaseDurationSec('day', difficulty, edicts.includes('fog_clock')),
      message: `【无尽守铺 · 第 ${wave} 旬启幕】本旬冥墟律令：${formatEndlessEdictsSummary(edicts)}。每逢第 5 日大煞夜后可选择功成挂印或续守下一旬！`
    });
    run.log.push(`D16 · 开启无尽长夜守铺（第 ${wave} 旬 · 律令：${formatEndlessEdictsSummary(edicts)}）。`);
  }

  if (difficulty === 'strict' && mode === 'd1_full') {
    run.m = 45;
    run.s = 7;
    run.pts = 16;
    run.ration = 1;
    run.h = 4;
    run.message = '【加严守铺已开启】初始资粮收紧、时辰缩短 20%、高危夜局面 +1，但夜单功德赏金 +30%！';
    run.log.push('D1 · 已开启【加严守铺】挑战模式，祝掌柜逢凶化吉。');
  }

  if (options.inheritedTokenId) {
    const inherited = getTokenById(options.inheritedTokenId);
    if (inherited && !run.tokens.some((t) => t.id === inherited.id)) {
      run.inheritedTokenId = inherited.id;
      run.tokens.push({ ...inherited });
      run.log.push(`D${run.day} · 【二周目传家信物】开局携「${inherited.name}」入铺（${inherited.desc}）。`);
    }
  }

  run.dailyQuests = buildDailyQuests(run.day);
  refreshDayOrders(run);
  snapshotDayStart(run);
  return run;
}

function readSavedRaw(slot: SaveSlotId): string | null {
  const key = getSlotStorageKey(slot);
  try {
    const raw = localStorage.getItem(key);
    if (raw) return raw;
    if (slot === 1) {
      const legacyLocal = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyLocal) return legacyLocal;
    }
  } catch {
    // ignore localStorage errors
  }
  if (slot === 1) {
    try {
      return sessionStorage.getItem(LEGACY_STORAGE_KEY);
    } catch {
      return null;
    }
  }
  return null;
}

const VALID_PHASES = new Set<Phase>(['day', 'board', 'site', 'settle', 'end', 'bad_end']);
const VALID_VISIT_KINDS = new Set<VisitRecord['kind']>(['living', 'eerie', 'trap']);

function finiteNum(val: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function safeStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return [...fallback];
  return val.filter((v): v is string => typeof v === 'string');
}

function validateSavedState(candidate: unknown): GameState | null {
  if (!candidate || typeof candidate !== 'object') return null;
  const parsed = candidate as GameState;
  const maxValidDay = 999;
  if (
    typeof parsed.day !== 'number' ||
    !Number.isFinite(parsed.day) ||
    parsed.day < 1 ||
    parsed.day > maxValidDay ||
    !VALID_PHASES.has(parsed.phase) ||
    typeof parsed.pts !== 'number' ||
    !Number.isFinite(parsed.pts) ||
    typeof parsed.ration !== 'number' ||
    !Number.isFinite(parsed.ration)
  ) {
    return null;
  }

  parsed.day = Math.floor(parsed.day);
  parsed.maxDay = Math.max(parsed.day, Math.floor(finiteNum(parsed.maxDay, Math.max(15, parsed.day), 1, 999)));
  parsed.difficulty = parsed.difficulty === 'strict' ? 'strict' : 'normal';
  parsed.endless = Boolean(parsed.endless);
  if (parsed.endless) {
    parsed.endlessWave ??= getEndlessWave(parsed.day);
    parsed.endlessEdicts ??= rollEndlessEdicts(parsed.endlessWave);
    const validBlessings = new Set(Object.keys(ENDLESS_BLESSINGS));
    parsed.endlessBlessings = safeStringArray(parsed.endlessBlessings).filter((id) =>
      validBlessings.has(id)
    ) as GameState['endlessBlessings'];
    parsed.pendingEndlessBlessingChoices = safeStringArray(parsed.pendingEndlessBlessingChoices).filter((id) =>
      validBlessings.has(id)
    ) as GameState['pendingEndlessBlessingChoices'];
    parsed.endlessScore = finiteNum(parsed.endlessScore, 0, 0);
    parsed.maxDay = Math.max(parsed.maxDay, parsed.day, 16);
  }
  parsed.m = Math.floor(finiteNum(parsed.m, 0, 0));
  parsed.s = Math.floor(finiteNum(parsed.s, 0, 0));
  parsed.h = Math.floor(finiteNum(parsed.h, 0, 0));
  parsed.ap = Math.floor(finiteNum(parsed.ap, 4, 0));
  parsed.apMax = Math.floor(finiteNum(parsed.apMax, 4, 1));
  parsed.ty = Math.floor(finiteNum(parsed.ty, 0, 0));
  parsed.tn = Math.floor(finiteNum(parsed.tn, 0, 0));
  parsed.f = Math.floor(finiteNum(parsed.f, 0, 0));
  parsed.handle = Math.floor(finiteNum(parsed.handle, 0, 0));
  parsed.pts = Math.floor(finiteNum(parsed.pts, 0, 0));
  parsed.ration = Math.floor(finiteNum(parsed.ration, 0, 0));
  parsed.starveStreak = Math.floor(finiteNum(parsed.starveStreak, 0, 0));
  parsed.threat = Math.floor(finiteNum(parsed.threat, 0, 0));
  parsed.turns = Math.floor(finiteNum(parsed.turns, 0, 0));
  parsed.deposit = Math.floor(finiteNum(parsed.deposit, 0, 0));
  parsed.uneasy = Boolean(parsed.uneasy);
  parsed.uneasyCleanDays = Math.floor(finiteNum(parsed.uneasyCleanDays, 0, 0));
  parsed.peakCrashPending = Boolean(parsed.peakCrashPending);

  parsed.log = safeStringArray(parsed.log);
  parsed.tokens = Array.isArray(parsed.tokens)
    ? parsed.tokens.filter(
        (t): t is GameState['tokens'][number] =>
          Boolean(t && typeof t === 'object' && typeof t.id === 'string' && typeof t.name === 'string')
      )
    : [];
  parsed.upgrades = safeStringArray(parsed.upgrades) as GameState['upgrades'];
  parsed.todayOrders = safeStringArray(parsed.todayOrders);
  parsed.completedOrders = safeStringArray(parsed.completedOrders);
  parsed.informedDays = Array.isArray(parsed.informedDays)
    ? parsed.informedDays.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];
  parsed.steps = safeStringArray(parsed.steps);
  parsed.favorCards = safeStringArray(parsed.favorCards) as GameState['favorCards'];
  parsed.outcomes =
    parsed.outcomes && typeof parsed.outcomes === 'object' && !Array.isArray(parsed.outcomes)
      ? parsed.outcomes
      : {};
  parsed.helper =
    parsed.helper && typeof parsed.helper === 'object'
      ? {
          hired: Boolean(parsed.helper.hired),
          name: typeof parsed.helper.name === 'string' && parsed.helper.name.trim() ? parsed.helper.name.slice(0, 32) : '伙计小栓',
          nerve: Math.floor(finiteNum(parsed.helper.nerve, 10, 0, 10))
        }
      : { hired: false, name: '伙计小栓', nerve: 10 };

  parsed.dailyQuests = Array.isArray(parsed.dailyQuests)
    ? parsed.dailyQuests
        .filter((q): q is GameState['dailyQuests'][number] => Boolean(q && typeof q === 'object' && typeof q.id === 'string'))
        .map((q) => ({
          id: String(q.id).slice(0, 64),
          title: typeof q.title === 'string' ? q.title.slice(0, 80) : '',
          detail: typeof q.detail === 'string' ? q.detail.slice(0, 160) : '',
          rewardPts: Math.floor(finiteNum(q.rewardPts, 0, 0, 999)),
          kind: q.kind === 'day_order' || q.kind === 'night_success' || q.kind === 'keep_yin' ? q.kind : 'day_order',
          done: Boolean(q.done),
          claimed: Boolean(q.claimed)
        }))
    : buildDailyQuests(parsed.day);

  parsed.items ??= { strip: 0, talisman: 0, wardDoll: 0, extraTurnCharm: 0 };
  parsed.items.strip = Math.floor(finiteNum(parsed.items.strip, 0, 0));
  parsed.items.talisman = Math.floor(finiteNum(parsed.items.talisman, 0, 0));
  parsed.items.wardDoll = Math.floor(finiteNum(parsed.items.wardDoll, 0, 0));
  parsed.items.extraTurnCharm = Math.floor(finiteNum(parsed.items.extraTurnCharm, 0, 0));
  parsed.selectedNightOrderId ??= null;
  parsed.dialogueStep = Math.floor(finiteNum(parsed.dialogueStep, 0, 0));
  parsed.listenedOrderIds = safeStringArray(parsed.listenedOrderIds);
  parsed.todayNightOrders = safeStringArray(parsed.todayNightOrders);
  parsed.rejectedNightOrderIds = safeStringArray(parsed.rejectedNightOrderIds);
  parsed.activeDayOrders = Array.isArray(parsed.activeDayOrders) ? parsed.activeDayOrders : [];
  parsed.declinedDayOrderIds = safeStringArray(parsed.declinedDayOrderIds);
  parsed.pendingNightOrders = Array.isArray(parsed.pendingNightOrders) ? parsed.pendingNightOrders : [];
  parsed.tonightEvent ??= null;
  parsed.recentDayOrderIds = safeStringArray(parsed.recentDayOrderIds);
  parsed.completedDayHistory =
    parsed.completedDayHistory && typeof parsed.completedDayHistory === 'object' ? parsed.completedDayHistory : {};
  parsed.tutorialDismissed ??= parsed.day > 1;
  parsed.incenseDealToday ??= false;
  parsed.incenseRivalGrudge ??= false;
  parsed.restNextNight ??= false;
  parsed.settleChoreDone ??= false;
  parsed.settleChosenId ??= null;
  parsed.metCharacterIds = safeStringArray(parsed.metCharacterIds, ['liu_tailor', 'helper_xiaoshuan', 'paper_boy']);
  if (parsed.metCharacterIds.includes('elder_scholar')) {
    parsed.metCharacterIds = parsed.metCharacterIds.filter((id) => id !== 'elder_scholar');
    if (!parsed.metCharacterIds.includes('old_scholar')) {
      parsed.metCharacterIds.push('old_scholar');
    }
  }
  parsed.nightOrderHistory =
    parsed.nightOrderHistory && typeof parsed.nightOrderHistory === 'object' ? parsed.nightOrderHistory : {};
  parsed.visitRecords = Array.isArray(parsed.visitRecords)
    ? parsed.visitRecords
        .filter((r): r is VisitRecord => Boolean(r && typeof r === 'object' && typeof r.orderId === 'string'))
        .map((r, idx) => ({
          id: typeof r.id === 'string' && r.id ? r.id.slice(0, 64) : `v_restored_${idx}`,
          day: Math.floor(finiteNum(r.day, 1, 1, 999)),
          period: r.period === 'night' ? 'night' : 'day',
          characterId: typeof r.characterId === 'string' ? r.characterId.slice(0, 64) : 'liu_tailor',
          guestName: typeof r.guestName === 'string' ? r.guestName.slice(0, 64) : '',
          orderId: String(r.orderId).slice(0, 64),
          orderTitle: typeof r.orderTitle === 'string' ? r.orderTitle.slice(0, 80) : '',
          kind: VALID_VISIT_KINDS.has(r.kind) ? r.kind : 'living',
          result: r.result,
          cashDelta: Math.floor(finiteNum(r.cashDelta, 0)),
          ptsDelta: Math.floor(finiteNum(r.ptsDelta, 0)),
          note: typeof r.note === 'string' ? r.note.slice(0, 200) : ''
        }))
    : [];
  parsed.scannedTrapDays = Array.isArray(parsed.scannedTrapDays)
    ? parsed.scannedTrapDays.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];
  parsed.forecastDays = Array.isArray(parsed.forecastDays)
    ? parsed.forecastDays.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];
  parsed.unlockedIntelIds = safeStringArray(parsed.unlockedIntelIds);
  parsed.diaryPageIds = safeStringArray(parsed.diaryPageIds);
  parsed.unlockedTools = safeStringArray(parsed.unlockedTools) as GameState['unlockedTools'];
  parsed.inspectedNightOrderIds =
    parsed.inspectedNightOrderIds && typeof parsed.inspectedNightOrderIds === 'object'
      ? parsed.inspectedNightOrderIds
      : {};
  parsed.nightToolUsesToday = Math.floor(finiteNum(parsed.nightToolUsesToday, 0, 0));
  parsed.claimedCodexMilestones = safeStringArray(parsed.claimedCodexMilestones);
  parsed.learnedSkills = safeStringArray(parsed.learnedSkills) as SkillId[];
  parsed.skillUsesTonight = safeStringArray(parsed.skillUsesTonight);
  parsed.craftOrderCounter = Math.floor(finiteNum(parsed.craftOrderCounter, 0, 0));
  parsed.streetZone = parsed.streetZone === 'back' ? 'back' : 'front';
  parsed.streetVisitedToday = safeStringArray(parsed.streetVisitedToday) as GameState['streetVisitedToday'];
  parsed.bookstoreVisitsTotal = Math.floor(finiteNum(parsed.bookstoreVisitsTotal, 0, 0));
  parsed.finalAuditDone = Boolean(parsed.finalAuditDone);
  const validEndingIds = new Set([
    'true_ending',
    'street_patron',
    'folklore_warden',
    'steady_foot',
    'barely_open',
    'debt_left'
  ]);
  parsed.chosenEndingId =
    typeof parsed.chosenEndingId === 'string' && validEndingIds.has(parsed.chosenEndingId)
      ? (parsed.chosenEndingId as GameState['chosenEndingId'])
      : undefined;
  parsed.seenAnomalyDays = Array.isArray(parsed.seenAnomalyDays)
    ? parsed.seenAnomalyDays.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];
  parsed.completedNightOrderIdsTonight = safeStringArray(parsed.completedNightOrderIdsTonight);
  parsed.wuBreachProvisionalTonight = Boolean(parsed.wuBreachProvisionalTonight);
  parsed.watchedBreachProvisionalTonight = Boolean(parsed.watchedBreachProvisionalTonight);
  parsed.uneasyCleanCountedTonight = Boolean(parsed.uneasyCleanCountedTonight);
  const maxSec = getPhaseDurationSec(
    parsed.phase,
    parsed.difficulty,
    Boolean(parsed.endless && parsed.endlessEdicts?.includes('fog_clock'))
  );
  if (typeof parsed.phaseRemainingSec !== 'number' || !Number.isFinite(parsed.phaseRemainingSec)) {
    parsed.phaseRemainingSec = maxSec;
  } else {
    parsed.phaseRemainingSec = Math.max(0, Math.min(maxSec, Math.floor(parsed.phaseRemainingSec)));
  }
  if ((parsed.dayTab as string) === 'shop') parsed.dayTab = 'orders';
  return parsed;
}

function parseSavedState(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    return validateSavedState(JSON.parse(raw));
  } catch {
    // ignore storage errors
  }
  return null;
}

export function loadRun(slot: SaveSlotId = getActiveSaveSlot()): GameState {
  const parsed = parseSavedState(readSavedRaw(slot));
  if (parsed) return parsed;
  return createRun('d1_full');
}

export function listSaveSlots(): SaveSlotSummary[] {
  const slots: SaveSlotId[] = [1, 2, 3];
  return slots.map((slot) => {
    const parsed = parseSavedState(readSavedRaw(slot));
    if (!parsed) {
      return {
        slot,
        empty: true,
        day: 1,
        maxDay: 15,
        phase: 'day',
        m: 0,
        pts: 0,
        difficulty: 'normal',
        endless: false
      };
    }
    return {
      slot,
      empty: false,
      day: parsed.day,
      maxDay: parsed.maxDay,
      phase: parsed.phase,
      m: parsed.m,
      pts: parsed.pts,
      difficulty: parsed.difficulty === 'strict' ? 'strict' : 'normal',
      endless: Boolean(parsed.endless)
    };
  });
}

export function saveRun(
  state: GameState,
  slot: SaveSlotId = getActiveSaveSlot(),
  options?: { syncMeta?: boolean }
): void {
  const key = getSlotStorageKey(slot);
  // 设计稿 2.5 节存档边界：夜履约现场内禁止检查点存档
  if (state.phase !== 'site') {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // 存储配额不足时，剔除冗余清晨快照并截断历史日志做降级续存，避免静默丢档
      try {
        const trimmed: GameState = {
          ...state,
          lastDaySnapshot: null,
          log: state.log.length > 240 ? state.log.slice(-240) : state.log
        };
        localStorage.setItem(key, JSON.stringify(trimmed));
      } catch {
        // ignore storage errors
      }
    }
  }
  if (options?.syncMeta !== false) {
    try {
      syncMetaFromState(state);
    } catch {
      // ignore storage errors
    }
  }
}

export function clearSavedRun(slot: SaveSlotId = getActiveSaveSlot()): void {
  try {
    localStorage.removeItem(getSlotStorageKey(slot));
    if (slot === 1) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  if (slot === 1) {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

const BACKUP_PREFIX = 'PAPERFIRE5:';

function encodeUtf8Base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportBackupCode(state: GameState): string {
  const payload = {
    v: 5,
    exportedAt: new Date().toISOString(),
    run: state,
    meta: loadMetaArchive()
  };
  return `${BACKUP_PREFIX}${encodeUtf8Base64(JSON.stringify(payload))}`;
}

export function importBackupCode(
  rawCode: string,
  slot: SaveSlotId = getActiveSaveSlot()
): { ok: true; state: GameState } | { ok: false; error: string } {
  const trimmed = rawCode.trim();
  if (!trimmed) return { ok: false, error: t('settings.backupErrEmpty') };
  try {
    const jsonText = trimmed.startsWith(BACKUP_PREFIX)
      ? decodeUtf8Base64(trimmed.slice(BACKUP_PREFIX.length))
      : trimmed;
    const parsed = JSON.parse(jsonText) as { run?: GameState; meta?: Partial<MetaArchive> };
    const candidate = parsed?.run ?? (parsed as unknown as GameState);
    const validated = validateSavedState(candidate);
    if (!validated) {
      return { ok: false, error: t('settings.backupErrChecksum') };
    }
    if (validated.phase === 'site') {
      validated.phase = 'board';
      validated.phaseRemainingSec = getPhaseDurationSec(
        'board',
        validated.difficulty,
        Boolean(validated.endless && validated.endlessEdicts?.includes('fog_clock'))
      );
    }
    if (parsed?.meta && typeof parsed.meta === 'object') {
      const currentMeta = loadMetaArchive();
      const incomingMeta = sanitizeMetaArchive(parsed.meta);
      const mergedMeta: MetaArchive = {
        metCharacterIds: [...new Set([...currentMeta.metCharacterIds, ...incomingMeta.metCharacterIds])],
        unlockedIntelIds: [...new Set([...currentMeta.unlockedIntelIds, ...incomingMeta.unlockedIntelIds])],
        collectedDiaryIds: [...new Set([...currentMeta.collectedDiaryIds, ...incomingMeta.collectedDiaryIds])],
        collectedTokenIds: [...new Set([...currentMeta.collectedTokenIds, ...incomingMeta.collectedTokenIds])],
        endingsUnlocked: [...new Set([...currentMeta.endingsUnlocked, ...incomingMeta.endingsUnlocked])],
        runsCompleted: Math.max(currentMeta.runsCompleted, incomingMeta.runsCompleted),
        bestPts: Math.max(currentMeta.bestPts, incomingMeta.bestPts),
        bestEndlessDay: Math.max(currentMeta.bestEndlessDay, incomingMeta.bestEndlessDay),
        bestEndlessWaves: Math.max(currentMeta.bestEndlessWaves, incomingMeta.bestEndlessWaves),
        bestEndlessScore: Math.max(currentMeta.bestEndlessScore, incomingMeta.bestEndlessScore)
      };
      saveMetaArchive(mergedMeta);
    }
    saveRun(validated, slot);
    return { ok: true, state: validated };
  } catch {
    return { ok: false, error: t('settings.backupErrCorrupt') };
  }
}
