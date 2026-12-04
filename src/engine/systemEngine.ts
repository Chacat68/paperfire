import { CHARACTER_LIST } from '../data/characters';
import { getDayMeta, getScheduledNightOrder, getScheduledTrapOrder } from '../data/night';
import {
  CODEX_MILESTONES,
  DIARY_PAGES,
  INSPECTION_TOOLS,
  SHOP_UPGRADES,
  SYSTEM_INTEL_COSTS,
  SYSTEM_SKILLS,
  SYSTEM_SUPPLIES,
  SYSTEM_UNLOCK_DAYS,
  TOWN_INTEL_DOCS,
  YONGAN_SHOP_RULES
} from '../data/systemShop';
import type {
  DiaryPageDef,
  GameState,
  InspectionToolDef,
  InspectionToolId,
  ShopRuleDef,
  ShopUpgradeId,
  SkillId,
  TownIntelDoc
} from '../data/types';
import { getWardDollCost, hasEndlessEdict } from './endless';
import { VIRAL_TOKEN_IDS, evaluateEnding } from './meta';
import { computeThreatBreakdown } from './nightLoop';
import { getPhaseDurationSec, hasSkill, note } from './state';

/** Progressive reveal helpers — keep future lore, rules, tools & spoilers hidden until earned by progress. */
export interface SystemProgressUnlocks {
  canScanTrap: boolean;
  canForecastNext: boolean;
  recognitionRevealed: boolean;
  finalAuditRevealed: boolean;
  diaryTruthRevealed: boolean;
  metaArchiveRevealed: boolean;
  revealedRules: ShopRuleDef[];
  revealedIntelDocs: TownIntelDoc[];
  revealedDiaryPages: DiaryPageDef[];
  revealedTools: InspectionToolDef[];
}

export function isIntelDocRevealed(state: GameState, doc: TownIntelDoc): boolean {
  if (state.unlockedIntelIds?.includes(doc.id)) return true;
  return state.day >= doc.minDay;
}

export function isDiaryPageRevealed(state: GameState, page: DiaryPageDef): boolean {
  if (state.diaryPageIds?.includes(page.id)) return true;
  if (state.day >= page.minDay) return true;
  if (page.prereqId && state.diaryPageIds?.includes(page.prereqId)) return true;
  return false;
}

export function isRuleRevealed(state: GameState, rule: ShopRuleDef): boolean {
  return state.day >= rule.minDay;
}

export function isToolRevealed(state: GameState, tool: InspectionToolDef): boolean {
  if (state.unlockedTools?.includes(tool.id)) return true;
  return state.day >= tool.minDay;
}

export function getSystemProgressUnlocks(state: GameState): SystemProgressUnlocks {
  const diaryCount = state.diaryPageIds?.length ?? 0;
  return {
    canScanTrap: state.day >= SYSTEM_UNLOCK_DAYS.scanTrap || (state.scannedTrapDays?.length ?? 0) > 0,
    canForecastNext: state.day >= SYSTEM_UNLOCK_DAYS.forecastNext || (state.forecastDays?.length ?? 0) > 0,
    recognitionRevealed: state.day >= SYSTEM_UNLOCK_DAYS.recognition || diaryCount > 0 || state.phase === 'end',
    finalAuditRevealed: state.day >= SYSTEM_UNLOCK_DAYS.finalAuditChecks || state.phase === 'end',
    diaryTruthRevealed: state.day >= SYSTEM_UNLOCK_DAYS.diaryTruthHint || diaryCount > 0 || state.phase === 'end',
    metaArchiveRevealed: state.day >= SYSTEM_UNLOCK_DAYS.metaArchive || state.phase === 'end',
    revealedRules: YONGAN_SHOP_RULES.filter((r) => isRuleRevealed(state, r)),
    revealedIntelDocs: TOWN_INTEL_DOCS.filter((d) => isIntelDocRevealed(state, d)),
    revealedDiaryPages: DIARY_PAGES.filter((p) => isDiaryPageRevealed(state, p)),
    revealedTools: INSPECTION_TOOLS.filter((t) => isToolRevealed(state, t))
  };
}

/**
 * Evaluates and auto-claims completed daily quests from the initial Paperfire System.
 * Returns total newly awarded `pts`.
 */
export function syncAndClaimDailyQuests(state: GameState): number {
  let gained = 0;
  for (const q of state.dailyQuests) {
    if (q.claimed) continue;
    let met = false;
    if (q.kind === 'day_order') {
      met = state.completedOrders.length >= 1;
    } else if (q.kind === 'night_success') {
      met = state.outcomes[state.day] === 'success';
    } else if (q.kind === 'keep_yin') {
      met = state.phase === 'settle' && state.h < 10;
    }
    if (met) {
      q.done = true;
      q.claimed = true;
      state.pts += q.rewardPts;
      gained += q.rewardPts;
      note(state, `【系统结算】达成「${q.title}」，发放奖励 +${q.rewardPts} 纸火点。`);
    }
  }
  gained += syncCodexMilestones(state);
  return gained;
}

/** Evaluates and auto-claims collection milestones in the System Codex. */
export function syncCodexMilestones(state: GameState): number {
  state.claimedCodexMilestones ??= [];
  const metCount = state.metCharacterIds?.length ?? 0;
  const intelCount = state.unlockedIntelIds?.length ?? 0;
  const trapCount = (state.visitRecords ?? []).filter((v) => v.result === 'trap_exposed').length;
  const skillCount = state.learnedSkills?.length ?? 0;
  const diaryCount = state.diaryPageIds?.length ?? 0;
  const viralTokenCount = state.tokens.filter((t) =>
    (VIRAL_TOKEN_IDS as readonly string[]).includes(t.id)
  ).length;

  let gained = 0;
  for (const ms of CODEX_MILESTONES) {
    if (state.claimedCodexMilestones.includes(ms.id)) continue;
    const current =
      ms.kind === 'met'
        ? metCount
        : ms.kind === 'intel'
          ? intelCount
          : ms.kind === 'skills'
            ? skillCount
            : ms.kind === 'viral_tokens'
              ? viralTokenCount
              : ms.kind === 'diary'
                ? diaryCount
                : trapCount;
    if (current >= ms.target) {
      state.claimedCodexMilestones.push(ms.id);
      state.pts += ms.rewardPts;
      gained += ms.rewardPts;
      note(state, `【信息收集里程碑】达成「${ms.title}」，奖励 +${ms.rewardPts} 纸火点！`);
    }
  }
  return gained;
}

/** Learns a Paperfire skill using system points (pts), respecting branch prerequisites. */
export function learnSystemSkill(state: GameState, skillId: SkillId): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const def = SYSTEM_SKILLS.find((s) => s.id === skillId);
  if (!def) return false;
  state.learnedSkills ??= [];
  if (state.learnedSkills.includes(skillId)) return false;
  if (def.prereq && !state.learnedSkills.includes(def.prereq)) return false;
  if (state.pts < def.costPts) return false;

  state.pts -= def.costPts;
  state.learnedSkills.push(skillId);

  let immediateNote = '';
  if (skillId === 'sight_omen') {
    if (!state.informedDays.includes(state.day)) {
      state.informedDays.push(state.day);
    }
    if (state.day === 5) state.d6Previewed = true;
    const tonight = getScheduledNightOrder(state.day, state.h);
    immediateNote = ` 已即刻洞察今夜禁忌：「${tonight.taboo}」`;
  }

  note(
    state,
    `【技能研习】消耗 ${def.costPts} 纸火点，习得「${def.name}」（${def.effects.join('；')}）。${immediateNote}`
  );
  syncCodexMilestones(state);
  return true;
}

export function getIntelScanCost(state: GameState): number {
  return hasSkill(state, 'sight_echo') ? Math.floor(SYSTEM_INTEL_COSTS.scanTrap / 2) : SYSTEM_INTEL_COSTS.scanTrap;
}

export function getIntelForecastCost(state: GameState): number {
  return hasSkill(state, 'sight_omen')
    ? Math.floor(SYSTEM_INTEL_COSTS.forecastNext / 2)
    : SYSTEM_INTEL_COSTS.forecastNext;
}

/** System Intel Action 1: Scan tonight's lure trap flaw & verify tonight's taboo. */
export function scanTonightTrapIntel(state: GameState): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  if (state.day < SYSTEM_UNLOCK_DAYS.scanTrap) return false;
  state.scannedTrapDays ??= [];
  if (state.scannedTrapDays.includes(state.day)) return false;
  const cost = getIntelScanCost(state);
  if (state.pts < cost) return false;

  state.pts -= cost;
  state.scannedTrapDays.push(state.day);
  if (!state.informedDays.includes(state.day)) {
    state.informedDays.push(state.day);
  }
  if (state.day === 5) state.d6Previewed = true;

  const echoBonus = hasSkill(state, 'sight_echo');
  if (echoBonus) {
    state.c += 1;
  }

  const trap = getScheduledTrapOrder(state.day);
  note(
    state,
    `【系统破绽扫描】消耗 ${cost} 纸火点${echoBonus ? '（听声辨影半价 · 附赠洁净 +1）' : ''}，已核实今夜禁忌并截取诱杀线索：${trap.trapClueHint ?? trap.intelHintVerified}`
  );
  syncCodexMilestones(state);
  return true;
}

/** System Intel Action 2: Forecast tomorrow's scheduled night guest & taboo. */
export function forecastTomorrowIntel(state: GameState): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  if (state.day < SYSTEM_UNLOCK_DAYS.forecastNext) return false;
  if (!state.endless && state.day >= state.maxDay) return false;
  const nextDay = state.day + 1;
  state.forecastDays ??= [];
  if (state.forecastDays.includes(nextDay)) return false;
  const cost = getIntelForecastCost(state);
  if (state.pts < cost) return false;

  state.pts -= cost;
  state.forecastDays.push(nextDay);
  const nextNight = getScheduledNightOrder(nextDay, state.h);
  const nextMeta = getDayMeta(nextDay);
  note(
    state,
    `【天机预演】消耗 ${cost} 纸火点${hasSkill(state, 'sight_omen') ? '（望气知忌半价）' : ''}，提前探明第 ${nextDay} 日「${nextMeta?.title ?? ''}」来客：${nextNight.client}（${nextNight.peak ? '3回合顶格高压 · ' : ''}忌：${nextNight.taboo}）。`
  );
  syncCodexMilestones(state);
  return true;
}

/** System Intel Action 3: Decrypt a secret town dossier (also lowers H by 1 and counts toward codex milestones). */
export function decryptTownIntel(state: GameState, docId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const doc = TOWN_INTEL_DOCS.find((d) => d.id === docId);
  if (!doc) return false;
  if (!isIntelDocRevealed(state, doc)) return false;
  state.unlockedIntelIds ??= [];
  if (state.unlockedIntelIds.includes(doc.id)) return false;
  if (state.pts < doc.costPts) return false;

  state.pts -= doc.costPts;
  state.unlockedIntelIds.push(doc.id);
  state.h = Math.max(0, state.h - 1);
  note(
    state,
    `【机密解密】消耗 ${doc.costPts} 纸火点，已解密《${doc.title}》（阴气 −1，已归档至信息收集）。`
  );
  syncCodexMilestones(state);
  return true;
}

export interface RecognitionState {
  pct: number;
  stage: 1 | 2 | 3 | 4;
  stageLabel: string;
  comment: string;
  glitchWhisper?: string;
}

/** Computes the Paperfire System's "Recognition %" (0% → 100%) tied to the 4-stage dark-line lore. */
export function computeRecognitionState(state: GameState): RecognitionState {
  if (state.phase === 'end') {
    const ending = evaluateEnding(state);
    if (ending === 'true_ending') {
      return {
        pct: 0,
        stage: 4,
        stageLabel: '契约已破',
        comment: '【镇魂契约残灵已散】以人间香火与阴客善缘破除死契，你已由纸化人、真正自由留驻永安。'
      };
    }
    if (ending === 'steady_foot') {
      return {
        pct: 100,
        stage: 4,
        stageLabel: '宿命满格',
        comment: '【系统承认度 100%】新任镇魂守铺人已完全成器，永安阵眼重新封固百年。'
      };
    }
  }

  const nightSuccesses = Object.values(state.outcomes).filter((o) => o === 'success').length;
  const raw =
    8 +
    Math.min(15, state.day) * 3 +
    nightSuccesses * 2 +
    (state.learnedSkills?.length ?? 0) * 2 +
    ((state.unlockedIntelIds?.length ?? 0) + (state.diaryPageIds?.length ?? 0)) +
    (state.upgrades.length + (state.unlockedTools?.length ?? 0)) * 2;
  const pct = Math.max(8, Math.min(99, raw));

  if (pct < 30) {
    return {
      pct,
      stage: 1,
      stageLabel: '初入永安',
      comment: '宿主纸扎手感上手极快，已初步适配永安纸扎铺日夜流水。'
    };
  }
  if (pct < 60) {
    return {
      pct,
      stage: 2,
      stageLabel: '阵眼共鸣',
      comment: '宿主气脉正与老铺梁木渐合，双红灯与平安烛阳火趋于稳固。'
    };
  }
  if (pct < 75) {
    return {
      pct,
      stage: 3,
      stageLabel: '契约深缚',
      comment: '适配度持续攀升。宿主正逐步具备「永安守铺容器」的全部资质。'
    };
  }
  return {
    pct,
    stage: 4,
    stageLabel: '临界警戒',
    comment: '承认度逼近 100% 封魂阈值——十五日终审将完成最终合印。',
    glitchWhisper: '【残页噪点】不要让它到 100%……集齐五篇前任老板日记残页，别替它守百年死契！'
  };
}

/** Decrypts one of the 5 Former Owner Diary Pages using system pts (lowers H by 1). */
export function decryptDiaryPage(state: GameState, pageId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const page = DIARY_PAGES.find((p) => p.id === pageId);
  if (!page) return false;
  if (!isDiaryPageRevealed(state, page)) return false;
  state.diaryPageIds ??= [];
  if (state.diaryPageIds.includes(page.id)) return false;
  if (state.pts < page.costPts) return false;

  state.pts -= page.costPts;
  state.diaryPageIds.push(page.id);
  state.h = Math.max(0, state.h - 1);
  note(
    state,
    `【日记残页】消耗 ${page.costPts} 纸火点，破译前任老板《${page.title}》（阴气 −1，已收录 ${state.diaryPageIds.length}/${DIARY_PAGES.length}）。`
  );
  syncCodexMilestones(state);
  return true;
}

/** Purchases a permanent nighttime folk inspection tool (Red Thread or Bronze Mirror). */
export function buyInspectionTool(state: GameState, toolId: InspectionToolId): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const def = INSPECTION_TOOLS.find((t) => t.id === toolId);
  if (!def) return false;
  if (!isToolRevealed(state, def)) return false;
  state.unlockedTools ??= [];
  if (state.unlockedTools.includes(toolId)) return false;
  if (state.pts < def.costPts || state.m < def.costM) return false;

  state.pts -= def.costPts;
  state.m -= def.costM;
  state.unlockedTools.push(toolId);
  note(state, `【法器入柜】已请得「${def.shortTitle}」永久生效，入夜听完来客话音即可一键勘验真伪！`);
  return true;
}

export interface SystemDiagnostics {
  tonightOrderTitle: string;
  tonightClient: string;
  tonightPeak: boolean;
  tonightWatched: boolean;
  threatFormulaParts: string[];
  estimatedThreat0: number;
  recognition: RecognitionState;
  diaryProgress: {
    unlocked: number;
    total: number;
    readyForTrueEnding: boolean;
  };
  visitorStats: {
    total: number;
    livingDone: number;
    eerieSuccess: number;
    trapsExposed: number;
    totalCash: number;
    totalPts: number;
  };
  codexProgress: {
    metCount: number;
    metTotal: number;
    intelCount: number;
    intelTotal: number;
    diaryCount: number;
    diaryTotal: number;
    skillsCount: number;
    skillsTotal: number;
    informedCount: number;
    scannedCount: number;
    tokensCount: number;
    viralTokensCount: number;
    viralTokensTotal: number;
    upgradesCount: number;
    toolsCount: number;
    toolsTotal: number;
  };
  trueEndingChecks: Array<{ label: string; current: string; met: boolean }>;
}

export function getSystemDiagnostics(state: GameState): SystemDiagnostics {
  const order = getScheduledNightOrder(state.day, state.h);
  const { threat: estimatedThreat0, parts } = computeThreatBreakdown(state, order);
  const recognition = computeRecognitionState(state);
  const diaryCount = state.diaryPageIds?.length ?? 0;

  const records = state.visitRecords ?? [];
  const livingDone = records.filter((r) => r.kind === 'living').length;
  const eerieSuccess = records.filter((r) => r.result === 'night_success').length;
  const trapsExposed = records.filter((r) => r.result === 'trap_exposed').length;
  const totalCash = records.reduce((acc, r) => acc + Math.max(0, r.cashDelta), 0);
  const totalPts = records.reduce((acc, r) => acc + Math.max(0, r.ptsDelta), 0);

  return {
    tonightOrderTitle: order.title,
    tonightClient: order.client,
    tonightPeak: Boolean(order.peak),
    tonightWatched: Boolean(order.watched),
    threatFormulaParts: parts,
    estimatedThreat0,
    recognition,
    diaryProgress: {
      unlocked: diaryCount,
      total: DIARY_PAGES.length,
      readyForTrueEnding: diaryCount >= DIARY_PAGES.length
    },
    visitorStats: {
      total: records.length,
      livingDone,
      eerieSuccess,
      trapsExposed,
      totalCash,
      totalPts
    },
    codexProgress: {
      metCount: state.metCharacterIds?.length ?? 0,
      metTotal: CHARACTER_LIST.length,
      intelCount: state.unlockedIntelIds?.length ?? 0,
      intelTotal: TOWN_INTEL_DOCS.length,
      diaryCount,
      diaryTotal: DIARY_PAGES.length,
      skillsCount: state.learnedSkills?.length ?? 0,
      skillsTotal: SYSTEM_SKILLS.length,
      informedCount: state.informedDays.length,
      scannedCount: state.scannedTrapDays?.length ?? 0,
      tokensCount: state.tokens.length,
      viralTokensCount: state.tokens.filter((t) =>
        (VIRAL_TOKEN_IDS as readonly string[]).includes(t.id)
      ).length,
      viralTokensTotal: VIRAL_TOKEN_IDS.length,
      upgradesCount: state.upgrades.length,
      toolsCount: state.unlockedTools?.length ?? 0,
      toolsTotal: INSPECTION_TOOLS.length
    },
    trueEndingChecks: [
      { label: '阴气 < 10', current: `现 ${state.h}`, met: state.h < 10 },
      { label: '把柄 = 0', current: `现 ${state.handle}`, met: state.handle === 0 },
      { label: '镇民信任 ≥ 8', current: `现 ${state.ty}`, met: state.ty >= 8 },
      { label: '夜口碑 ≥ 6', current: `现 ${state.tn}`, met: state.tn >= 6 },
      {
        label: 'D15 终审成功',
        current: state.outcomes[15] === 'success' ? '已成' : `进至 D${state.day}`,
        met: state.outcomes[15] === 'success'
      }
    ]
  };
}

/** Redeems survival supplies or protective talismans using system points (`pts`). */
export function redeemSystemSupply(state: GameState, supplyId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const def = SYSTEM_SUPPLIES.find((s) => s.id === supplyId);
  if (!def) return false;
  if (def.endlessOnly && !state.endless) return false;
  if (def.minDay && state.day < def.minDay) return false;

  const actualCostPts = def.id === 'sys_ward_doll' ? getWardDollCost(state) : def.costPts;
  const actualCostM = def.costM ?? 0;
  if (state.pts < actualCostPts || state.m < actualCostM) return false;
  if (def.id === 'sys_extra_turn' && (state.items.extraTurnCharm ?? 0) >= 2) return false;

  state.pts -= actualCostPts;
  state.m -= actualCostM;
  switch (def.id) {
    case 'sys_ration_1':
      state.ration += 1;
      note(state, `【系统兑换】消耗 ${actualCostPts} 纸火点，领取生存口粮与净水 ×1（现有 ${state.ration} 份）。`);
      break;
    case 'sys_ration_3':
      state.ration += 3;
      note(state, `【系统兑换】消耗 ${actualCostPts} 纸火点，领取三日应急口粮包 ×3（现有 ${state.ration} 份）。`);
      break;
    case 'sys_clean_paper':
      state.s += 4;
      state.c += 2;
      note(state, `【系统兑换】消耗 ${actualCostPts} 纸火点，补入系统特供净纸（纸料 +4，洁净 +2）。`);
      break;
    case 'sys_calm_pill':
      state.h = Math.max(0, state.h - 3);
      if (state.helper.hired) {
        state.helper.nerve = Math.min(10, state.helper.nerve + 2);
      }
      note(
        state,
        `【系统兑换】服下醒神清心丸（阴气 −3${state.helper.hired ? '，伙计胆量 +2' : ''}）。`
      );
      break;
    case 'sys_talisman':
      state.items.talisman += 1;
      note(state, `【系统兑换】消耗 ${actualCostPts} 纸火点，兑换朱砂安神纸符 ×1。`);
      break;
    case 'sys_ward_doll':
      state.items.wardDoll += 1;
      note(state, `【系统兑换】消耗 ${actualCostPts} 纸火点，兑换护身替纸人 ×1（高危夜可压局 −3 或替劫保底）。`);
      break;
    case 'sys_extra_turn':
      state.items.extraTurnCharm = (state.items.extraTurnCharm ?? 0) + 1;
      note(
        state,
        `【无尽兑换】消耗 ${actualCostPts} 纸火点，求得「镇煞延更符」×1（现有 ${state.items.extraTurnCharm}/2 张）。`
      );
      break;
    case 'sys_merit_incense':
      state.handle = Math.max(0, state.handle - 1);
      state.h = Math.max(0, state.h - 3);
      state.endlessScore = (state.endlessScore ?? 0) + 150;
      note(
        state,
        `【永安功德香】燃香供奉（点 −${actualCostPts}、现 −${actualCostM}）：把柄 −1、阴气 −3，无尽功德 +150！`
      );
      break;
    default:
      return false;
  }
  return true;
}

/** Purchases a permanent paper-craft shop upgrade (rendered directly on the 2D canvas!). */
export function buyShopUpgrade(state: GameState, upgradeId: ShopUpgradeId): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const def = SHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return false;
  if (state.day < def.minDay) return false;
  if (state.upgrades.includes(upgradeId)) return false;
  if (state.pts < def.costPts || state.m < def.costM) return false;

  state.pts -= def.costPts;
  state.m -= def.costM;
  state.upgrades.push(upgradeId);

  if (upgradeId === 'tall_cabinet') {
    state.apMax += 1;
    state.ap += 1;
  }

  note(state, `【铺面升级】已装配「${def.title}」，永久生效并在铺面显现。`);
  return true;
}

/** Captures a clean JSON snapshot of the current day-start state for bad-end rollback. */
export function snapshotDayStart(state: GameState): void {
  const clone: GameState = { ...state, lastDaySnapshot: null };
  state.lastDaySnapshot = JSON.stringify(clone);
}

/** Restores state back to the beginning of the previous legal day after a bad ending. */
export function rollbackToLastDay(state: GameState): boolean {
  // 加严 + 无尽为硬核铁人模式，不提供清晨回溯
  if (state.endless && state.difficulty === 'strict') return false;
  if (!state.lastDaySnapshot) return false;
  try {
    const restored = JSON.parse(state.lastDaySnapshot) as GameState;
    Object.assign(state, restored);
    state.phase = 'day';
    state.phaseRemainingSec = getPhaseDurationSec(
      'day',
      state.difficulty,
      hasEndlessEdict(state, 'fog_clock')
    );
    state.badEndReason = '';
    state.message = `【系统回溯】已退回第 ${state.day} 日清晨。请优先备足生存口粮与净纸，稳住阴气。`;
    snapshotDayStart(state);
    return true;
  } catch {
    return false;
  }
}
