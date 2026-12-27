import { CHARACTER_LIST } from '../data/characters';
import { getDayMeta, getNightOrderById, getScheduledNightOrder, getScheduledTrapOrder } from '../data/night';
import {
  CODEX_MILESTONES,
  DIARY_PAGES,
  INSPECTION_TOOLS,
  MAX_SYSTEM_LEVEL,
  SHOP_UPGRADES,
  SYSTEM_EXP_INFUSE,
  SYSTEM_INTEL_COSTS,
  SYSTEM_LEVELS,
  SYSTEM_SKILLS,
  SYSTEM_SUPPLIES,
  SYSTEM_UNLOCK_LEVELS,
  TOWN_INTEL_DOCS,
  YONGAN_SHOP_RULES,
  type ShopUpgradeDef,
  type SystemSupplyDef
} from '../data/systemShop';
import type {
  DiaryPageDef,
  GameState,
  InspectionToolDef,
  InspectionToolId,
  ShopRuleDef,
  ShopUpgradeId,
  SkillDef,
  SkillId,
  SystemLevelDef,
  SystemLevelId,
  TownIntelDoc
} from '../data/types';
import { getWardDollCost, hasEndlessBlessing, hasEndlessEdict } from './endless';
import { VIRAL_TOKEN_IDS, evaluateEnding } from './meta';
import { getPhaseDurationSec, hasSkill, note, snapshotDayStart } from './stateHelpers';
import { computeThreatBreakdown } from './threat';

export { snapshotDayStart };

export interface SystemLevelState {
  level: SystemLevelId;
  seal: string;
  title: string;
  summary: string;
  facadeTitle: string;
  facadeNote: string;
  unlocks: string[];
  exp: number;
  currentMinExp: number;
  nextDef: SystemLevelDef | null;
  expToNext: number;
  progressPct: number;
  isMax: boolean;
}

const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(SYSTEM_SKILLS.map((s) => [s.id, s]));

/** 计算阿契当前等级与历练进度（Lv.1 初契学徒 → Lv.12 掌灯破界） */
export function computeSystemLevel(state: GameState): SystemLevelState {
  const dayExp = Math.min(14, Math.max(0, state.day - 1)) * 18;
  let livingDone = 0;
  let trapsExposed = 0;
  for (const r of state.visitRecords ?? []) {
    if (r.kind === 'living') livingDone += 1;
    if (r.result === 'trap_exposed') trapsExposed += 1;
  }
  let nightSuccess = 0;
  for (const o of Object.values(state.outcomes)) {
    if (o === 'success') nightSuccess += 1;
  }
  let skillExp = 0;
  for (const id of state.learnedSkills ?? []) {
    const def = SKILL_BY_ID[id];
    skillExp += def?.tier === 4 ? 36 : def?.tier === 3 ? 28 : def?.tier === 2 ? 22 : 16;
  }
  const assetExp = (state.upgrades.length + (state.unlockedTools?.length ?? 0)) * 12;
  const loreExp = ((state.unlockedIntelIds?.length ?? 0) + (state.diaryPageIds?.length ?? 0)) * 8;
  const milestoneExp = (state.claimedCodexMilestones?.length ?? 0) * 10;
  const echoExp = (state.triggeredEchoIds?.length ?? 0) * 8;
  const bonusExp = Math.max(0, state.sysExpBonus ?? 0);

  const exp =
    dayExp +
    livingDone * 7 +
    nightSuccess * 14 +
    trapsExposed * 10 +
    skillExp +
    assetExp +
    loreExp +
    milestoneExp +
    echoExp +
    bonusExp;

  let currentDef = SYSTEM_LEVELS[0];
  for (const def of SYSTEM_LEVELS) {
    if (exp >= def.minExp) {
      currentDef = def;
    }
  }
  if (state.endless && currentDef.level < 8) {
    currentDef = SYSTEM_LEVELS.find((d) => d.level === 8) ?? currentDef;
  }

  const nextDef = SYSTEM_LEVELS.find((d) => d.level === currentDef.level + 1) ?? null;
  const isMax = !nextDef;
  const span = nextDef ? Math.max(1, nextDef.minExp - currentDef.minExp) : 1;
  const progressPct = isMax ? 100 : Math.max(0, Math.min(100, Math.round(((exp - currentDef.minExp) / span) * 100)));
  const expToNext = nextDef ? Math.max(0, nextDef.minExp - exp) : 0;

  return {
    level: currentDef.level,
    seal: currentDef.seal,
    title: currentDef.title,
    summary: currentDef.summary,
    facadeTitle: currentDef.facadeTitle,
    facadeNote: currentDef.facadeNote,
    unlocks: currentDef.unlocks,
    exp,
    currentMinExp: currentDef.minExp,
    nextDef,
    expToNext,
    progressPct,
    isMax
  };
}

/** 凝火升阶：消耗功德主动注入历练，提前晋升阿契等阶以解封高阶物资与权限 */
export function infuseSystemExp(
  state: GameState
): { ok: boolean; leveledUp: boolean; level: SystemLevelId; title: string } {
  const before = computeSystemLevel(state);
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') {
    return { ok: false, leveledUp: false, level: before.level, title: before.title };
  }
  if (before.isMax || state.pts < SYSTEM_EXP_INFUSE.costPts) {
    return { ok: false, leveledUp: false, level: before.level, title: before.title };
  }
  state.pts -= SYSTEM_EXP_INFUSE.costPts;
  state.sysExpBonus = (state.sysExpBonus ?? 0) + SYSTEM_EXP_INFUSE.gainExp;
  const after = computeSystemLevel(state);
  const leveledUp = after.level > before.level;
  if (leveledUp) {
    note(
      state,
      `【阿契晋阶】消耗 ${SYSTEM_EXP_INFUSE.costPts} 功德凝火升阶，阿契晋升至 Lv.${after.level}「${after.title}」！铺面焕新为「${after.facadeTitle}」，已解封：${after.unlocks.join('、')}。`
    );
  } else {
    note(
      state,
      `【凝火蓄力】消耗 ${SYSTEM_EXP_INFUSE.costPts} 功德注入历练 +${SYSTEM_EXP_INFUSE.gainExp}（距 Lv.${after.nextDef?.level ?? after.level} 还差 ${after.expToNext}）。`
    );
  }
  syncCodexMilestones(state);
  return { ok: true, leveledUp, level: after.level, title: after.title };
}

/** Progressive reveal helpers — unlock supplies, upgrades, tools, skills, rules & lore by System Level. */
export interface SystemProgressUnlocks {
  level: SystemLevelId;
  levelState: SystemLevelState;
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

export function isSupplyUnlocked(state: GameState, def: SystemSupplyDef, levelOverride?: SystemLevelId): boolean {
  if (def.endlessOnly && !state.endless) return false;
  return (levelOverride ?? computeSystemLevel(state).level) >= def.minLevel;
}

export function isUpgradeUnlocked(state: GameState, def: ShopUpgradeDef, levelOverride?: SystemLevelId): boolean {
  if (state.upgrades.includes(def.id)) return true;
  return (levelOverride ?? computeSystemLevel(state).level) >= def.minLevel;
}

export function isSkillLevelUnlocked(state: GameState, def: SkillDef, levelOverride?: SystemLevelId): boolean {
  if (state.learnedSkills?.includes(def.id)) return true;
  return (levelOverride ?? computeSystemLevel(state).level) >= def.minLevel;
}

export function isIntelDocRevealed(state: GameState, doc: TownIntelDoc, levelOverride?: SystemLevelId): boolean {
  if (state.unlockedIntelIds?.includes(doc.id)) return true;
  return state.day >= doc.minDay && (levelOverride ?? computeSystemLevel(state).level) >= doc.minLevel;
}

export function isDiaryPageRevealed(state: GameState, page: DiaryPageDef, levelOverride?: SystemLevelId): boolean {
  if (state.diaryPageIds?.includes(page.id)) return true;
  if (state.day < page.minDay) return false;
  if ((levelOverride ?? computeSystemLevel(state).level) >= page.minLevel) return true;
  if (page.prereqId && state.diaryPageIds?.includes(page.prereqId)) return true;
  return false;
}

export function isRuleRevealed(state: GameState, rule: ShopRuleDef, levelOverride?: SystemLevelId): boolean {
  return state.day >= rule.minDay && (levelOverride ?? computeSystemLevel(state).level) >= rule.minLevel;
}

export function isToolRevealed(state: GameState, tool: InspectionToolDef, levelOverride?: SystemLevelId): boolean {
  if (state.unlockedTools?.includes(tool.id)) return true;
  return (levelOverride ?? computeSystemLevel(state).level) >= tool.minLevel;
}

export function getSystemProgressUnlocks(state: GameState): SystemProgressUnlocks {
  const levelState = computeSystemLevel(state);
  const lv = levelState.level;
  const diaryCount = state.diaryPageIds?.length ?? 0;
  return {
    level: lv,
    levelState,
    canScanTrap: lv >= SYSTEM_UNLOCK_LEVELS.scanTrap || (state.scannedTrapDays?.length ?? 0) > 0,
    canForecastNext: lv >= SYSTEM_UNLOCK_LEVELS.forecastNext || (state.forecastDays?.length ?? 0) > 0,
    recognitionRevealed: lv >= SYSTEM_UNLOCK_LEVELS.recognition || diaryCount > 0 || state.phase === 'end',
    finalAuditRevealed: lv >= SYSTEM_UNLOCK_LEVELS.finalAuditChecks || state.phase === 'end',
    diaryTruthRevealed: lv >= SYSTEM_UNLOCK_LEVELS.diaryTruthHint || diaryCount > 0 || state.phase === 'end',
    metaArchiveRevealed: lv >= SYSTEM_UNLOCK_LEVELS.metaArchive || state.phase === 'end',
    revealedRules: YONGAN_SHOP_RULES.filter((r) => isRuleRevealed(state, r, lv)),
    revealedIntelDocs: TOWN_INTEL_DOCS.filter((d) => isIntelDocRevealed(state, d, lv)),
    revealedDiaryPages: DIARY_PAGES.filter((p) => isDiaryPageRevealed(state, p, lv)),
    revealedTools: INSPECTION_TOOLS.filter((t) => isToolRevealed(state, t, lv))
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
      note(state, `【阿契结算】达成「${q.title}」，发放奖励 +${q.rewardPts} 功德。`);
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
  const sysLv = computeSystemLevel(state).level;
  const echoCount = state.triggeredEchoIds?.length ?? 0;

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
                : ms.kind === 'level'
                  ? sysLv
                  : ms.kind === 'echoes'
                    ? echoCount
                    : trapCount;
    if (current >= ms.target) {
      state.claimedCodexMilestones.push(ms.id);
      state.pts += ms.rewardPts;
      gained += ms.rewardPts;
      note(state, `【功勋里程碑】达成「${ms.title}」，奖励 +${ms.rewardPts} 功德！`);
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
  if (computeSystemLevel(state).level < def.minLevel) return false;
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
    const tonight = getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    immediateNote = ` 已即刻洞察今夜禁忌：「${tonight.taboo}」`;
  }

  note(
    state,
    `【技能研习】消耗 ${def.costPts} 功德，习得「${def.name}」（${def.effects.join('；')}）。${immediateNote}`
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
  if (computeSystemLevel(state).level < SYSTEM_UNLOCK_LEVELS.scanTrap) return false;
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
    state.h = Math.max(0, state.h - 1);
  }

  const activeTraps = (state.todayNightOrders ?? [])
    .map((id) => getNightOrderById(id))
    .filter((o): o is NonNullable<typeof o> => Boolean(o?.isTrap));
  const trapHints =
    activeTraps.length > 0
      ? activeTraps.map((t) => `${t.client}：${t.trapClueHint ?? t.intelHintVerified}`).join(' ｜ ')
      : (() => {
          const trap = getScheduledTrapOrder(state.day, {
            endless: Boolean(state.endless),
            isMaxLevel: computeSystemLevel(state).isMax
          });
          return trap.trapClueHint ?? trap.intelHintVerified;
        })();
  note(
    state,
    `【破绽扫描】消耗 ${cost} 功德${echoBonus ? '（听声辨影半价 · 附赠阴气 −1）' : ''}，已核实今夜禁忌并截取诱杀线索：${trapHints}`
  );
  syncCodexMilestones(state);
  return true;
}

/** System Intel Action 2: Forecast tomorrow's scheduled night guest & taboo. */
export function forecastTomorrowIntel(state: GameState): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  if (computeSystemLevel(state).level < SYSTEM_UNLOCK_LEVELS.forecastNext) return false;
  if (!state.endless && state.maxDay <= 5 && state.day >= state.maxDay) return false;
  const nextDay = state.day + 1;
  state.forecastDays ??= [];
  if (state.forecastDays.includes(nextDay)) return false;
  const cost = getIntelForecastCost(state);
  if (state.pts < cost) return false;

  state.pts -= cost;
  state.forecastDays.push(nextDay);
  const nextOpts = { endless: Boolean(state.endless), isMaxLevel: computeSystemLevel(state).isMax };
  const nextNight = getScheduledNightOrder(nextDay, state.h, nextOpts);
  const nextMeta = getDayMeta(nextDay, nextOpts);
  note(
    state,
    `【天机预演】消耗 ${cost} 功德${hasSkill(state, 'sight_omen') ? '（望气知忌半价）' : ''}，提前探明第 ${nextDay} 日「${nextMeta?.title ?? ''}」来客：${nextNight.client}（${nextNight.peak ? '3回合顶格高压 · ' : ''}忌：${nextNight.taboo}）。`
  );
  syncCodexMilestones(state);
  return true;
}

/** 阿契满阶 Lv.12「掌灯破界」特权：破译日记与密档享半价 */
export function getLoreDecryptCost(state: GameState, baseCost: number): number {
  return computeSystemLevel(state).isMax ? Math.max(1, Math.floor(baseCost / 2)) : baseCost;
}

/** System Intel Action 3: Decrypt a secret town dossier (also lowers H by 1 and counts toward codex milestones). */
export function decryptTownIntel(state: GameState, docId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const doc = TOWN_INTEL_DOCS.find((d) => d.id === docId);
  if (!doc) return false;
  if (!isIntelDocRevealed(state, doc)) return false;
  state.unlockedIntelIds ??= [];
  if (state.unlockedIntelIds.includes(doc.id)) return false;
  const cost = getLoreDecryptCost(state, doc.costPts);
  if (state.pts < cost) return false;

  state.pts -= cost;
  state.unlockedIntelIds.push(doc.id);
  state.h = Math.max(0, state.h - 1);
  note(
    state,
    `【机密解密】消耗 ${cost} 功德，已解密《${doc.title}》（阴气 −1）。`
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
    9 +
    Math.min(15, state.day) * 3 +
    nightSuccesses * 2 +
    (state.learnedSkills?.length ?? 0) * 2 +
    ((state.unlockedIntelIds?.length ?? 0) + (state.diaryPageIds?.length ?? 0)) +
    (state.upgrades.length + (state.unlockedTools?.length ?? 0)) * 2;
  const pct = Math.max(12, Math.min(99, raw));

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
    comment: '反噬读数逼近临界阈值——契火将满之际，务须以人间善缘与旧日残页镇住死契反噬。',
    glitchWhisper: '【残页噪点】别让反噬读数滑到 100%……集齐五篇前任老板日记残页，莫替它守百年死契！'
  };
}

/**
 * 阵眼底阴：阿契承认度越高，老铺梁木契纹与阴脉共鸣越深，
 * 晨间器物/信物的被动降阴至多将阴气压至该下限（集齐五篇日记可将上限压回 2）。
 * 主动净铺、白昼匠心、城隍堂敬香与破译残页仍可将阴气涤至 0。
 */
export function computePassiveYinFloor(state: GameState): number {
  const { pct } = computeRecognitionState(state);
  let floor = pct >= 82 ? 3 : pct >= 65 ? 2 : pct >= 45 ? 1 : 0;
  if ((state.diaryPageIds?.length ?? 0) >= DIARY_PAGES.length) {
    floor = Math.min(floor, 2);
  }
  return floor;
}

/** Decrypts one of the 5 Former Owner Diary Pages using system pts (lowers H by 1). */
export function decryptDiaryPage(state: GameState, pageId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const page = DIARY_PAGES.find((p) => p.id === pageId);
  if (!page) return false;
  if (!isDiaryPageRevealed(state, page)) return false;
  state.diaryPageIds ??= [];
  if (state.diaryPageIds.includes(page.id)) return false;
  const cost = getLoreDecryptCost(state, page.costPts);
  if (state.pts < cost) return false;

  state.pts -= cost;
  state.diaryPageIds.push(page.id);
  state.h = Math.max(0, state.h - 1);
  note(
    state,
    `【日记残页】消耗 ${cost} 功德，破译前任老板《${page.title}》（阴气 −1，已收录 ${state.diaryPageIds.length}/${DIARY_PAGES.length}）。`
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
  syncCodexMilestones(state);
  return true;
}

export interface SystemDiagnostics {
  tonightOrderTitle: string;
  tonightClient: string;
  tonightPeak: boolean;
  tonightWatched: boolean;
  threatFormulaParts: string[];
  estimatedThreat0: number;
  systemLevel: SystemLevelState;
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
    echoesCount: number;
  };
  trueEndingChecks: Array<{ label: string; current: string; met: boolean }>;
}

export function getSystemDiagnostics(state: GameState): SystemDiagnostics {
  const systemLevel = computeSystemLevel(state);
  const order = getScheduledNightOrder(state.day, state.h, {
    endless: Boolean(state.endless),
    isMaxLevel: systemLevel.isMax
  });
  const { threat: estimatedThreat0, parts } = computeThreatBreakdown(state, order);
  const recognition = computeRecognitionState(state);
  const diaryCount = state.diaryPageIds?.length ?? 0;

  const records = state.visitRecords ?? [];
  let livingDone = 0;
  let eerieSuccess = 0;
  let trapsExposed = 0;
  let totalCash = 0;
  let totalPts = 0;
  for (const r of records) {
    if (r.kind === 'living') livingDone += 1;
    if (r.result === 'night_success') eerieSuccess += 1;
    if (r.result === 'trap_exposed') trapsExposed += 1;
    if (r.cashDelta > 0) totalCash += r.cashDelta;
    if (r.ptsDelta > 0) totalPts += r.ptsDelta;
  }

  return {
    tonightOrderTitle: order.title,
    tonightClient: order.client,
    tonightPeak: Boolean(order.peak),
    tonightWatched: Boolean(order.watched),
    threatFormulaParts: parts,
    estimatedThreat0,
    systemLevel,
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
      toolsTotal: INSPECTION_TOOLS.length,
      echoesCount: state.triggeredEchoIds?.length ?? 0
    },
    trueEndingChecks: [
      { label: '阴气 < 10', current: `现 ${state.h}`, met: state.h < 10 },
      { label: '把柄 = 0', current: `现 ${state.handle}`, met: state.handle === 0 },
      { label: '镇民信任 ≥ 8', current: `现 ${state.ty}`, met: state.ty >= 8 },
      { label: '夜口碑 ≥ 6', current: `现 ${state.tn}`, met: state.tn >= 6 },
      {
        label: '集齐五篇日记',
        current: `${diaryCount}/${DIARY_PAGES.length}`,
        met: diaryCount >= DIARY_PAGES.length
      },
      {
        label: `阿契满阶 Lv.${MAX_SYSTEM_LEVEL}`,
        current: systemLevel.isMax ? '已满阶' : `现 Lv.${systemLevel.level}/${MAX_SYSTEM_LEVEL}`,
        met: systemLevel.isMax
      }
    ]
  };
}

/** Redeems survival supplies or protective talismans using system points (`pts`). */
export function redeemSystemSupply(state: GameState, supplyId: string): boolean {
  if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return false;
  const def = SYSTEM_SUPPLIES.find((s) => s.id === supplyId);
  if (!def) return false;
  if (!isSupplyUnlocked(state, def)) return false;

  const actualCostPts = def.id === 'sys_ward_doll' ? getWardDollCost(state) : def.costPts;
  const actualCostM = def.costM ?? 0;
  if (state.pts < actualCostPts || state.m < actualCostM) return false;
  const extraTurnCap = hasEndlessBlessing(state, 'blessing_blood_pact') ? 3 : 2;
  if (def.id === 'sys_extra_turn' && (state.items.extraTurnCharm ?? 0) >= extraTurnCap) return false;

  state.pts -= actualCostPts;
  state.m -= actualCostM;
  switch (def.id) {
    case 'sys_ration_1':
      state.ration += 1;
      note(state, `【阿契兑换】消耗 ${actualCostPts} 功德，领取生存口粮与净水 ×1（现有 ${state.ration} 份）。`);
      break;
    case 'sys_ration_3':
      state.ration += 3;
      note(state, `【阿契兑换】消耗 ${actualCostPts} 功德，领取三日应急口粮包 ×3（现有 ${state.ration} 份）。`);
      break;
    case 'sys_clean_paper':
      state.s += 4;
      state.h = Math.max(0, state.h - 1);
      note(state, `【阿契兑换】消耗 ${actualCostPts} 功德，补入特供净纸（纸料 +4，阴气 −1）。`);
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
      note(state, `【阿契兑换】消耗 ${actualCostPts} 功德，兑换朱砂安神纸符 ×1。`);
      break;
    case 'sys_ward_doll':
      state.items.wardDoll += 1;
      note(state, `【阿契兑换】消耗 ${actualCostPts} 功德，兑换护身替纸人 ×1（高危夜可压局 −3 或替劫保底）。`);
      break;
    case 'sys_spirit_dew':
      state.h = Math.max(0, state.h - 4);
      state.f += 1;
      if (state.helper.hired) {
        state.helper.nerve = Math.min(10, state.helper.nerve + 2);
      }
      note(
        state,
        `【镇魂清心露】饮罢甘冽清凉（阴气 −4，人情 +1${state.helper.hired ? '，小栓胆量 +2' : ''}）。`
      );
      break;
    case 'sys_cash_ration':
      state.ration += 1;
      note(
        state,
        `【阳钱采买】花 ${actualCostM} 现金自老街购入耐放干粮与净水 ×1（现有口粮 ${state.ration} 份）。`
      );
      break;
    case 'sys_cash_incense':
      state.pts += 14;
      state.h = Math.max(0, state.h - 1);
      note(
        state,
        `【长明香供奉】花 ${actualCostM} 现金燃上等长明香供奉老铺契灵：功德 +14，阴气 −1。`
      );
      break;
    case 'sys_cash_cinnabar':
      state.items.talisman += 1;
      state.s += 2;
      note(
        state,
        `【朱砂符材】花 ${actualCostM} 现金重金置办朱砂符材：安神纸符 +1（现有 ${state.items.talisman}）、纸料 +2。`
      );
      break;
    case 'sys_extra_turn':
      state.items.extraTurnCharm = (state.items.extraTurnCharm ?? 0) + 1;
      note(
        state,
        `【无尽兑换】消耗 ${actualCostPts} 功德，求得「镇煞延更符」×1（现有 ${state.items.extraTurnCharm}/2 张）。`
      );
      break;
    case 'sys_merit_incense':
      state.handle = Math.max(0, state.handle - 1);
      state.h = Math.max(0, state.h - 3);
      state.endlessScore = (state.endlessScore ?? 0) + 150;
      note(
        state,
        `【永安镇旬香】燃香供奉（功德 −${actualCostPts}、现 −${actualCostM}）：把柄 −1、阴气 −3，无尽功绩 +150！`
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
  if (!isUpgradeUnlocked(state, def)) return false;
  if (state.upgrades.includes(upgradeId)) return false;
  if (state.pts < def.costPts || state.m < def.costM) return false;

  state.pts -= def.costPts;
  state.m -= def.costM;
  state.upgrades.push(upgradeId);

  if (upgradeId === 'tall_cabinet' || upgradeId === 'beam_plaque') {
    state.apMax += 1;
    state.ap += 1;
  }

  note(state, `【铺面升级】已装配「${def.title}」，永久生效并在铺面显现。`);
  syncCodexMilestones(state);
  return true;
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
