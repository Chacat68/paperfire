import { DAY_ORDERS } from '../data/orders';
import { buildDailyQuests } from '../data/systemShop';
import type { GameState, Phase, RunDifficulty, ScenarioId, SkillId, VisitRecord } from '../data/types';
import { formatEndlessEdictsSummary, getEndlessWave, isEndlessPeakDay, rollEndlessEdicts } from './endless';
import { getTokenById, loadMetaArchive, saveMetaArchive, syncMetaFromState, type MetaArchive } from './meta';
import { snapshotDayStart } from './systemEngine';

export const STORAGE_KEY = 'paperfire-v4-run';
export const LEGACY_STORAGE_KEY = 'paperfire-v3-run';
export const ACTIVE_SLOT_KEY = 'paperfire-v4-active-slot';
export const DAY_DURATION_SEC = 180; // 白天倒计时 03:00（卯时 06:00 → 酉时 18:00）
export const NIGHT_DURATION_SEC = 150; // 夜晚倒计时 02:30（酉时 18:30 → 卯时 06:00）
export const STRICT_DAY_DURATION_SEC = 144; // 加严模式白天倒计时 02:24
export const STRICT_NIGHT_DURATION_SEC = 120; // 加严模式夜晚倒计时 02:00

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

export function getPhaseDurationSec(
  phase: Phase,
  difficulty: RunDifficulty = 'normal',
  fogClock = false
): number {
  const strict = difficulty === 'strict';
  const base =
    phase === 'day'
      ? strict
        ? STRICT_DAY_DURATION_SEC
        : DAY_DURATION_SEC
      : phase === 'board' || phase === 'site'
        ? strict
          ? STRICT_NIGHT_DURATION_SEC
          : NIGHT_DURATION_SEC
        : 0;
  if (base <= 0) return 0;
  return fogClock ? Math.max(60, Math.floor(base * 0.85)) : base;
}

export const OUTCOME_LABELS: Record<string, string> = {
  success: '已交付',
  failed: '履约失败',
  refused: '未接这笔单',
  pressed: '压下·留了把柄',
  fled: '中途离开',
  rested: '歇铺闭门',
  quiet: '静夜无事'
};

export function note(state: GameState, text: string): void {
  state.message = text;
  state.log.push(`D${state.day} · ${text}`);
}

export function markCharacterMet(state: GameState, characterId: string): void {
  state.metCharacterIds ??= ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'];
  if (!state.metCharacterIds.includes(characterId)) {
    state.metCharacterIds.push(characterId);
  }
}

export function recordVisit(state: GameState, entry: Omit<VisitRecord, 'id'>): void {
  state.visitRecords ??= [];
  state.visitRecords.push({
    ...entry,
    id: `v_${state.day}_${state.visitRecords.length + 1}_${entry.orderId}`
  });
}

export function hasSkill(state: GameState, skillId: SkillId): boolean {
  return Boolean(state.learnedSkills?.includes(skillId));
}

export function hasToken(state: GameState, tokenId: string): boolean {
  return state.tokens.some((t) => t.id === tokenId);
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

  pool.sort((a, b) => {
    const score = (o: (typeof DAY_ORDERS)[number]): number => {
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
      return s;
    };
    return score(b) - score(a);
  });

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

  // 空仓止损单独立于普通刷新数量（设计稿 4.6 节 QA-07）
  if (state.reliefEligible && !activePendingIds.has('d4_relief_self')) {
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
    log: [],
    message: '【阿契提示】已接入永安纸扎铺。白天满足活人需求，晚上满足诡异需求，赚取功德兑换生存口粮。'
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

function parseSavedState(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GameState;
    const phases = new Set(['day', 'board', 'site', 'settle', 'end', 'bad_end']);
    const maxValidDay = parsed?.endless ? 999 : 15;
    if (
      parsed &&
      typeof parsed.day === 'number' &&
      parsed.day >= 1 &&
      parsed.day <= maxValidDay &&
      phases.has(parsed.phase) &&
      typeof parsed.pts === 'number' &&
      typeof parsed.ration === 'number'
    ) {
      parsed.difficulty = parsed.difficulty === 'strict' ? 'strict' : 'normal';
      parsed.endless = Boolean(parsed.endless || parsed.day > 15);
      if (parsed.endless) {
        parsed.endlessWave ??= getEndlessWave(parsed.day);
        parsed.endlessEdicts ??= rollEndlessEdicts(parsed.endlessWave);
        parsed.endlessScore ??= 0;
        parsed.maxDay = Math.max(parsed.maxDay ?? 16, parsed.day);
      }
      parsed.items ??= { strip: 0, talisman: 0, wardDoll: 0, extraTurnCharm: 0 };
      parsed.items.extraTurnCharm ??= 0;
      parsed.selectedNightOrderId ??= null;
      parsed.dialogueStep ??= 0;
      parsed.listenedOrderIds ??= [];
      parsed.todayNightOrders ??= [];
      parsed.rejectedNightOrderIds ??= [];
      parsed.activeDayOrders ??= [];
      parsed.declinedDayOrderIds ??= [];
      parsed.pendingNightOrders ??= [];
      parsed.tonightEvent ??= null;
      parsed.recentDayOrderIds ??= [];
      parsed.completedDayHistory ??= {};
      parsed.tutorialDismissed ??= parsed.day > 1;
      parsed.incenseDealToday ??= false;
      parsed.incenseRivalGrudge ??= false;
      parsed.restNextNight ??= false;
      parsed.settleChoreDone ??= false;
      parsed.settleChosenId ??= null;
      parsed.metCharacterIds ??= ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'];
      if (parsed.metCharacterIds.includes('elder_scholar')) {
        parsed.metCharacterIds = parsed.metCharacterIds.filter((id) => id !== 'elder_scholar');
        if (!parsed.metCharacterIds.includes('old_scholar')) {
          parsed.metCharacterIds.push('old_scholar');
        }
      }
      parsed.nightOrderHistory ??= {};
      parsed.visitRecords ??= [];
      parsed.scannedTrapDays ??= [];
      parsed.forecastDays ??= [];
      parsed.unlockedIntelIds ??= [];
      parsed.diaryPageIds ??= [];
      parsed.unlockedTools ??= [];
      parsed.inspectedNightOrderIds ??= {};
      parsed.nightToolUsesToday ??= 0;
      parsed.claimedCodexMilestones ??= [];
      parsed.learnedSkills ??= [];
      parsed.skillUsesTonight ??= [];
      parsed.craftOrderCounter ??= 0;
      parsed.streetZone = parsed.streetZone === 'back' ? 'back' : 'front';
      parsed.streetVisitedToday ??= [];
      parsed.bookstoreVisitsTotal ??= 0;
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

export function saveRun(state: GameState, slot: SaveSlotId = getActiveSaveSlot()): void {
  try {
    // 设计稿 2.5 节存档边界：夜履约现场内禁止检查点存档
    if (state.phase !== 'site') {
      localStorage.setItem(getSlotStorageKey(slot), JSON.stringify(state));
    }
    syncMetaFromState(state);
  } catch {
    // ignore storage errors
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
  if (!trimmed) return { ok: false, error: '存档码为空，请先粘贴有效存档码。' };
  try {
    const jsonText = trimmed.startsWith(BACKUP_PREFIX)
      ? decodeUtf8Base64(trimmed.slice(BACKUP_PREFIX.length))
      : trimmed;
    const parsed = JSON.parse(jsonText) as { run?: GameState; meta?: Partial<MetaArchive> };
    const candidate = parsed?.run ?? (parsed as unknown as GameState);
    const validated = parseSavedState(JSON.stringify(candidate));
    if (!validated) {
      return { ok: false, error: '存档码内容校验未通过，请确认复制完整。' };
    }
    if (validated.phase === 'site') {
      validated.phase = 'board';
      validated.phaseRemainingSec = getPhaseDurationSec('board', validated.difficulty);
    }
    if (parsed?.meta && typeof parsed.meta === 'object') {
      const currentMeta = loadMetaArchive();
      const mergedMeta: MetaArchive = {
        metCharacterIds: [...new Set([...currentMeta.metCharacterIds, ...(parsed.meta.metCharacterIds ?? [])])],
        unlockedIntelIds: [...new Set([...currentMeta.unlockedIntelIds, ...(parsed.meta.unlockedIntelIds ?? [])])],
        collectedDiaryIds: [...new Set([...currentMeta.collectedDiaryIds, ...(parsed.meta.collectedDiaryIds ?? [])])],
        collectedTokenIds: [...new Set([...currentMeta.collectedTokenIds, ...(parsed.meta.collectedTokenIds ?? [])])],
        endingsUnlocked: [...new Set([...currentMeta.endingsUnlocked, ...(parsed.meta.endingsUnlocked ?? [])])],
        runsCompleted: Math.max(currentMeta.runsCompleted, Number(parsed.meta.runsCompleted ?? 0) || 0),
        bestPts: Math.max(currentMeta.bestPts, Number(parsed.meta.bestPts ?? 0) || 0),
        bestEndlessDay: Math.max(currentMeta.bestEndlessDay, Number(parsed.meta.bestEndlessDay ?? 0) || 0),
        bestEndlessWaves: Math.max(currentMeta.bestEndlessWaves, Number(parsed.meta.bestEndlessWaves ?? 0) || 0),
        bestEndlessScore: Math.max(currentMeta.bestEndlessScore, Number(parsed.meta.bestEndlessScore ?? 0) || 0)
      };
      saveMetaArchive(mergedMeta);
    }
    saveRun(validated, slot);
    return { ok: true, state: validated };
  } catch {
    return { ok: false, error: '存档码解析失败，格式可能已损坏。' };
  }
}
