import { t } from '../i18n';
import { getStreetShopOverlay, localizeCharacter, localizeDayMeta, localizeDayOrder, localizeNightOrder } from '../i18n/data';
import {
  CHARACTER_PROFILES,
  getCharacterForDayOrder,
  getCharacterForNightOrder
} from '../data/characters';
import { NIGHT_ORDERS, getDayMeta, getNightOrderById, getScheduledNightOrder } from '../data/night';
import { ORDER_BY_ID } from '../data/orders';
import { STREET_SHOP_META } from '../data/streetDialogues';
import {
  DIARY_PAGES,
  FAVOR_CARDS,
  GAMEPLAY_UNLOCK_DAYS,
  INSPECTION_TOOLS,
  SHOP_UPGRADES,
  SYSTEM_SKILLS
} from '../data/systemShop';
import type { GameState, StageView } from '../data/types';
import { buildDayOrderMoves, buildStreetMoves } from './dayLoop';
import {
  MAX_DIALOGUE_LINE_CHARS,
  getDialogueAdvancePrompt,
  paginateDialogueBeats,
  splitDialogueLine,
  visibleDialogueLength
} from './dialogue';
import {
  formatEndlessBlessingsSummary,
  formatEndlessEdictsSummary,
  getEndlessRankTitle,
  getEndlessWave,
  getWaveDayIndex
} from './endless';
import { evaluateEnding, getEligibleEndings } from './meta';
import {
  buildNightBoardMoves,
  enterEndlessMode,
  getNightInspectionFeedback
} from './nightLoop';
import { getDayOrderDueDays, getNightOrderDueDays } from './nightRandom';
import { buildSettleShopMoves } from './settleLoop';
import { buildSiteMoves, isNightTabooVerified } from './siteLoop';
import { OUTCOME_LABELS, hasSkill } from './state';
import { computeSystemLevel, rollbackToLastDay } from './systemEngine';
import { getWeatherEffect } from './weather';

export {
  MAX_DIALOGUE_LINE_CHARS,
  getDialogueAdvancePrompt,
  paginateDialogueBeats,
  splitDialogueLine,
  visibleDialogueLength
};

export {
  createRun,
  loadRun,
  saveRun,
  clearSavedRun,
  listSaveSlots,
  getActiveSaveSlot,
  setActiveSaveSlot,
  exportBackupCode,
  importBackupCode,
  note,
  hasSkill,
  hasToken,
  OUTCOME_LABELS,
  DAY_DURATION_SEC,
  NIGHT_DURATION_SEC,
  STRICT_DAY_DURATION_SEC,
  STRICT_NIGHT_DURATION_SEC,
  getPhaseDurationSec,
  type CreateRunOptions,
  type SaveSlotId,
  type SaveSlotSummary
} from './state';
export {
  META_STORAGE_KEY,
  VIRAL_TOKEN_IDS,
  ENDING_LABELS,
  evaluateEnding,
  getEligibleEndings,
  loadMetaArchive,
  saveMetaArchive,
  clearMetaArchive,
  syncMetaFromState,
  getTokenCatalog,
  getTokenById,
  getInheritableTokens,
  type EndingId,
  type MetaArchive
} from './meta';
export {
  dismissTutorial,
  getDayOneGuideTip,
  type DayOneGuideTip
} from './tutorial';
export { getWeatherEffect, type WeatherCategory, type WeatherEffect } from './weather';
export {
  fulfillDayOrder,
  acceptDayOrderLater,
  declineDayOrder,
  extendDayOrderDeadline,
  passDayDirectly,
  flipToNight,
  findPendingStreetEcho,
  tryTriggerStreetEcho,
  openStreetShop,
  leaveStreetShop,
  MAX_ACTIVE_DAY_ORDERS
} from './dayLoop';
export {
  startSite,
  settleNight,
  dawn,
  triggerMaxLevelEnding,
  enterEndlessMode,
  chooseEndlessBlessing,
  retireEndlessRun,
  computeThreatBreakdown,
  computeInitialThreat,
  triggerNightTrap,
  exposeNightTrap,
  rejectRealNightOrder,
  deferNightOrder,
  inspectNightGuest,
  getNightInspectionFeedback,
  getRemainingSecondNightOrderIds,
  canContinueSecondNightOrder,
  continueSecondNightOrder,
  closeNightBoard,
  MAX_NIGHT_TOOL_USES,
  MAX_PENDING_NIGHT_ORDERS,
  MAX_NIGHT_ORDERS_PER_NIGHT
} from './nightLoop';
export { isNightTabooVerified } from './siteLoop';
export {
  getDayOrderDueDays,
  getNightOrderDueDays,
  rollTonightNightPlan,
  type RolledNightPlan
} from './nightRandom';
export {
  ENDLESS_EDICTS,
  ENDLESS_EDICT_LIST,
  ENDLESS_BLESSINGS,
  ENDLESS_BLESSING_LIST,
  getEndlessWave,
  getWaveDayIndex,
  isEndlessPeakDay,
  isEndlessViralDay,
  rollEndlessEdicts,
  hasEndlessEdict,
  hasEndlessBlessing,
  rollEndlessBlessingChoices,
  formatEndlessBlessingsSummary,
  getWardDollCost,
  computeEndlessWaveBonus,
  getEndlessDayMeta,
  formatEndlessEdictsSummary,
  getEndlessRankTitle,
  type EndlessEdictDef,
  type EndlessBlessingDef
} from './endless';
export {
  resolveAqiPersonality,
  buildPeepholeObservation,
  type AqiPersonalityView,
  type PeepholeObservation
} from './immersionEngine';
export {
  syncAndClaimDailyQuests,
  syncCodexMilestones,
  learnSystemSkill,
  getIntelScanCost,
  getIntelForecastCost,
  getLoreDecryptCost,
  scanTonightTrapIntel,
  forecastTomorrowIntel,
  decryptTownIntel,
  decryptDiaryPage,
  buyInspectionTool,
  computeSystemLevel,
  infuseSystemExp,
  isSupplyUnlocked,
  isUpgradeUnlocked,
  isSkillLevelUnlocked,
  computeRecognitionState,
  computePassiveYinFloor,
  getSystemProgressUnlocks,
  isIntelDocRevealed,
  isDiaryPageRevealed,
  isRuleRevealed,
  isToolRevealed,
  getSystemDiagnostics,
  redeemSystemSupply,
  buyShopUpgrade,
  snapshotDayStart,
  rollbackToLastDay,
  type SystemLevelState,
  type RecognitionState,
  type SystemProgressUnlocks
} from './systemEngine';

export function isNightPhase(phase: GameState['phase']): boolean {
  return phase === 'board' || phase === 'site' || phase === 'settle' || phase === 'bad_end';
}

export function getStageView(
  state: GameState,
  onRestart: () => void,
  outcomeHooks?: {
    onReplayEpilogue?: () => void;
    onExportSummaryCard?: () => void;
  }
): StageView {
  if (state.phase === 'bad_end') {
    const isIronman = Boolean(state.endless && state.difficulty === 'strict');
    const moves: StageView['moves'] = [];
    if (!isIronman) {
      moves.push({
        id: 'rollback_day',
        title: t('engine.action.rollback'),
        detail: '回到今日卯时清晨快照，优先兑换生存口粮与净纸稳住局势',
        primary: true,
        run: () => {
          if (!rollbackToLastDay(state)) onRestart();
        }
      });
    }
    moves.push({
      id: 'replay',
      title: t('engine.action.replay'),
      detail: '清除本局进度，从第一日清晨重新开启永安纸扎铺',
      primary: isIronman,
      run: onRestart
    });
    if (outcomeHooks?.onReplayEpilogue) {
      moves.push({
        id: 'replay_epilogue',
        title: t('engine.action.replayEpilogue'),
        detail: '重温方才的黑白水墨凶兆过场',
        run: outcomeHooks.onReplayEpilogue
      });
    }
    const endlessNote = state.endless
      ? `（无尽守铺止步第 ${state.day} 日 · 第 ${state.endlessWave ?? getEndlessWave(state.day)} 旬 · 功绩 ${state.endlessScore ?? 0}，最高纪录已自动记入永久总卷。）`
      : '';
    return {
      title: isIronman ? '加严无尽 · 铁人封卷' : '灯火俱灭 · 规则清算',
      description: `${state.badEndReason || '铺子没撑过这一晚，门楣双红灯与平安烛齐齐熄灭。'}${endlessNote}`,
      notice: isIronman
        ? '加严无尽为硬核铁人模式：不提供清晨回溯，本次守铺纪录已永久封存。'
        : '坏结局过场：小品允许回溯至上一日日初重整经营，不提供当前履约中途重 roll。',
      moves
    };
  }

  if (state.phase === 'site') {
    const rawOrder =
      (state.activeNightOrderId && NIGHT_ORDERS[state.activeNightOrderId]) ||
      getScheduledNightOrder(state.day, state.h, {
        endless: Boolean(state.endless),
        isMaxLevel: computeSystemLevel(state).isMax
      });
    const order = localizeNightOrder(rawOrder);
    const tabooVerified = isNightTabooVerified(state, order.id, state.day);
    const tabooTriggered = state.steps.includes('taboo_triggered');
    const isDrownedStudent = order.id === 'n_vir_drowned_student';
    const revealDrownedTruth = tabooVerified || state.steps.includes('vir_tactic') || tabooTriggered;
    const notice =
      tabooVerified || tabooTriggered
        ? `【已核实禁忌】${order.taboo}`
        : '禁忌未明 · 请自行斟酌择招。';
    return {
      title: isDrownedStudent && !revealDrownedTruth ? '南旧桥夜雾 · 归乡纸器' : order.siteTitle,
      description:
        isDrownedStudent && !revealDrownedTruth
          ? '女学生红着眼急求一匹高头白纸马冲过南旧桥，帆布鞋边却不断渗出冰冷河泥，湿漉漉的衣角滴落阵阵寒水。'
          : order.siteDesc,
      notice,
      steps:
        isDrownedStudent && !revealDrownedTruth
          ? [
              { key: 'rite_main', label: '备妥归乡纸器' },
              { key: 'done', label: '送女学生归乡' }
            ]
          : order.steps,
      moves: buildSiteMoves(state)
    };
  }

  if (state.phase === 'board') {
    const informed = state.informedDays.includes(state.day);
    const rawSelectedNight = getNightOrderById(state.selectedNightOrderId);
    const selectedNight = rawSelectedNight ? localizeNightOrder(rawSelectedNight) : undefined;

    if (selectedNight && !state.rejectedNightOrderIds.includes(selectedNight.id)) {
      const beats = paginateDialogueBeats(selectedNight.storyBeats);
      const totalBeats = Math.max(1, beats.length);
      const stepIdx = Math.max(0, Math.min(state.dialogueStep, totalBeats - 1));
      const beat = beats[stepIdx] ?? {
        speaker: selectedNight.client,
        cue: '',
        line: selectedNight.boardDesc
      };
      const finished = stepIdx >= totalBeats - 1;
      const promised = !selectedNight.isTrap && selectedNight.promisedKey === 'wu_d2' && state.promiseWu;

      const scannedTrap = Boolean(state.scannedTrapDays?.includes(state.day));
      const echoSense = hasSkill(state, 'sight_echo');
      const inspectFeedback = getNightInspectionFeedback(state, selectedNight);
      const notice = inspectFeedback
        ? inspectFeedback
        : !finished
          ? '夜客正在讲述来意。'
          : selectedNight.isTrap && scannedTrap
            ? `【系统侦测警示】${selectedNight.trapClueHint ?? selectedNight.intelHintVerified}`
            : selectedNight.isTrap && echoSense
              ? `【听声辨影 · 破绽预警】${selectedNight.trapClueHint ?? selectedNight.intelHintVerified}`
              : promised
                ? `日接夜交｜已收 ${state.deposit} 订金，结清可得尾款 ${selectedNight.pay - state.deposit}。`
                : informed
                  ? '今夜已核忌 · 请自行决断接单、延办或拒接。'
                  : selectedNight.peak
                    ? `【高危 · ${selectedNight.turns} 回合】已听完来意，请自行决断。`
                    : '已听完来意，请自行决断接单、延办或拒接。';

      const profile = localizeCharacter(getCharacterForNightOrder(selectedNight));
      const pendingNightRec = (state.pendingNightOrders ?? []).find((p) => p.orderId === selectedNight.id);
      const nightDueDays = getNightOrderDueDays(selectedNight, state.day, state.maxDay, state.endless);
      const nightDueText = pendingNightRec
        ? pendingNightRec.deadlineDay <= state.day
          ? '今夜截止'
          : `最迟第 ${pendingNightRec.deadlineDay} 夜`
        : nightDueDays > 1
          ? `可宽限 ${nightDueDays} 晚`
          : '须今夜即办';
      return {
        title: selectedNight.boardTitle,
        description: selectedNight.boardDesc,
        notice,
        dialogue: {
          speaker: beat.speaker,
          roleTag: '',
          identity: profile.bubbleIdentity,
          traits: profile.bubbleTraits,
          characterId: profile.id,
          cue: beat.cue,
          line: beat.line,
          step: stepIdx + 1,
          total: totalBeats,
          finished,
          eerie: true,
          summaryNote: finished
            ? `诉求摘要：${selectedNight.title}（承诺 ${selectedNight.pay} 现金 · 功德 +${selectedNight.ptsReward} · ${nightDueText}）`
            : undefined
        },
        moves: buildNightBoardMoves(state)
      };
    }

    const mainOrder =
      (state.activeNightOrderId && NIGHT_ORDERS[state.activeNightOrderId]) ||
      getScheduledNightOrder(state.day, state.h, {
        endless: Boolean(state.endless),
        isMaxLevel: computeSystemLevel(state).isMax
      });
    const isQuietEmpty = state.todayNightOrders.length === 0;
    const allHandled =
      state.todayNightOrders.length > 0 &&
      state.todayNightOrders.every((id) => state.rejectedNightOrderIds.includes(id));
    const eventPrefix = state.tonightEvent
      ? `【${state.tonightEvent.title}】${state.tonightEvent.detail} `
      : '';
    const boardTitle = isQuietEmpty
      ? '今夜 · 平安静夜'
      : state.nightAtmosphere === 'single'
        ? '今夜 · 独客偶访'
        : state.nightAtmosphere === 'quiet'
          ? '今夜 · 静夜清账'
          : '今夜 · 门外叩门来客';
    const boardNotice = isQuietEmpty
      ? `${eventPrefix}今夜无新客叩门，可直接落闩歇夜。`
      : allHandled
        ? '今夜门外来客均已处置，点击右侧「落闩收摊」进入收尾结账。'
        : `${eventPrefix}${informed ? `已核夜忌｜${mainOrder.taboo}` : '点卡听清门外来客的来意，再决定接单、延办或拒接。'}`;
    return {
      title: boardTitle,
      description: '',
      notice: boardNotice,
      moves: buildNightBoardMoves(state)
    };
  }

  if (state.phase === 'settle') {
    const outcome = state.outcomes[state.day];
    const sysLv = computeSystemLevel(state);
    const isMaxLvEnd = !state.endless && sysLv.isMax && Boolean(state.finalAuditDone);
    const isLast =
      !state.endless &&
      ((state.maxDay <= 5 && state.day >= state.maxDay) || isMaxLvEnd);
    const eligibleCount = isMaxLvEnd ? getEligibleEndings(state).length : 0;
    const rationWarn =
      !isLast && state.ration <= 0
        ? '【口粮告急】现余 0 份！请先点左上角纸火契灵 (S) 换粮，铺务整理可自愿选择。'
        : !isLast
          ? sysLv.isMax && !state.finalAuditDone
            ? '【阿契已满阶】天亮后可从容补齐残页，今夜落锁即可开启「满阶终审 · 阴阳合账」！'
            : state.settleChoreDone
              ? `铺务整理已定，天亮将耗 1 份口粮（余 ${state.ration} 份）。点右侧迎接明日！`
              : `每日收尾：可自愿选 1 项铺务整理，或直接点右侧「迎接明日天明」（天亮耗 1 份口粮，余 ${state.ration} 份）。`
          : sysLv.isMax
            ? eligibleCount >= 2
              ? `【多重终局达成】本局同时满足 ${eligibleCount} 卷结局条件，请在左侧择一落印定局！`
              : `纸火契灵已晋升满级 Lv.${sysLv.level}「掌灯破界」，合账启封你的专属结局！`
            : '纸火大账已至收束，合账查看终局评级。';
    const settleReaction = state.settleReaction;
    const settleProfile = settleReaction ? CHARACTER_PROFILES[settleReaction.characterId] : undefined;
    return {
      title: isLast
        ? `${OUTCOME_LABELS[outcome] ?? '夜账已结'} · ${sysLv.isMax ? '满阶终局' : '终审收官'}`
        : `每日收尾 · 铺务整理（${OUTCOME_LABELS[outcome] ?? '夜账已结'}）`,
      description: state.lastSettleSummary || state.message,
      notice: rationWarn,
      dialogue: settleReaction
        ? {
            speaker: settleReaction.speaker,
            roleTag: settleReaction.roleTag,
            identity: settleProfile?.bubbleIdentity,
            traits: settleProfile?.bubbleTraits,
            characterId: settleReaction.characterId,
            cue: settleReaction.cue,
            line: settleReaction.line,
            playerLine: settleReaction.playerLine,
            mood: settleReaction.mood,
            seq: settleReaction.seq,
            step: 1,
            total: 1,
            finished: true,
            eerie: Boolean(settleReaction.eerie)
          }
        : undefined,
      moves: buildSettleShopMoves(state)
    };
  }

  if (state.phase === 'end') {
    if (state.endless) {
      const wave = state.endlessWave ?? getEndlessWave(state.day);
      const score = state.endlessScore ?? 0;
      const rank = getEndlessRankTitle(state.day, score);
      const endMoves: StageView['moves'] = [
        {
          id: 'replay',
          title: '重新开铺 · 开启新一周目',
          detail: '保留跨周目永久总卷、无尽纪录与人物图谱，从第一日再启永安纸扎铺',
          primary: true,
          run: onRestart
        }
      ];
      if (outcomeHooks?.onReplayEpilogue) {
        endMoves.push({
          id: 'replay_epilogue',
          title: '重看无尽挂印水墨画',
          detail: '再次欣赏「长夜永安 · 功成挂印」水墨收尾画',
          run: outcomeHooks.onReplayEpilogue
        });
      }
      if (outcomeHooks?.onExportSummaryCard) {
        endMoves.push({
          id: 'export_summary_card',
          title: '保存无尽守铺总账 PNG',
          detail: '生成并下载盖有朱砂「长」印的《永安无尽守铺总账》战绩卡',
          run: outcomeHooks.onExportSummaryCard
        });
      }
      return {
        title: `【长夜永安 · 功成挂印】${rank}`,
        description: `你在冥墟潮汐中安然守铺至第 ${state.day} 日（闯过 ${wave} 旬大煞），功成挂印体面合账。累计无尽功绩 ${score} 分 · 结余现金 ${state.m} · 功德 ${state.pts} · 信物 ${state.tokens.length} 件 · 赐福 ${state.endlessBlessings?.length ?? 0} 项。`,
        notice: '无尽守铺荣誉纪录已记入纸火系统「信息收集」永久总卷！',
        moves: endMoves
      };
    }

    const endingId = evaluateEnding(state);
    const diaryCount = state.diaryPageIds?.length ?? 0;
    const echoCount = state.triggeredEchoIds?.length ?? 0;

    const title =
      endingId === 'true_ending'
        ? '【真结局 · 阴阳两安】焚契超度 · 纸火长明'
        : endingId === 'street_patron'
          ? '【烟火结局 · 老街灯火】人间情义 · 长街不散'
          : endingId === 'folklore_warden'
            ? '【异闻结局 · 百诡共契】奇客执契 · 冥市共尊'
            : endingId === 'steady_foot'
              ? '【宿命结局 · 永安镇魂】承认度 100% · 百年守铺'
              : endingId === 'barely_open'
                ? '【破局结局 · 焚铺游方】柳火断契 · 独行夜雾'
                : '【沉沦结局 · 冥墟易主】红灯尽暗 · 鬼市据铺';

    const storyBranch =
      endingId === 'true_ending'
        ? '纸火系统臻至满阶之际，你摊开前任老板留下的五篇日记残页，以活人街坊的真心信赖与满街亡魂的善缘香火冲破了「镇魂契约残灵」的死局。角落红袍纸人化作一缕青烟微笑散去，系统承认度轰然归零——你以血肉活人之身真正执掌永安纸扎铺。'
        : endingId === 'street_patron'
          ? `纸火满阶之夜，你虽未独自焚断冥契，却在老街种下了 ${echoCount} 段温热因果回响。陈婶、林医生、柳裁缝、老船工与小栓守在双红灯外替你撑起满街人间烟火——浓雾退散三里，整条骑楼老街成了你最牢不可破的阳间锚点。`
          : endingId === 'folklore_warden'
            ? `历时 ${state.day} 日，你收存了 ${state.tokens.length} 件两界信物、识破重重诱杀，连四点四十四分骑手、三号病房诡医与十二生肖「人羊」都对你伏首称规。系统满阶落印时，十里阴市共推你为阴阳掌灯执契人，百诡过街皆须先礼后行。`
            : endingId === 'steady_foot'
              ? `系统满阶顺遂合账，但你仅解开 ${diaryCount}/${DIARY_PAGES.length} 篇前任日记残页，未能识破镇魂契约的真正代价。承认度悄然跃至 100%——你亲手替老镇封固了百年阵眼，自身魂影却坐进了柜角竹凳，静候许多年后的雨夜推门人……`
              : endingId === 'barely_open'
                ? '系统满阶瞬间，你不愿被困死在永安阵眼与红灯规矩里，点起柳木真火焚断旧账，拎起半捆朱砂纸料踏入茫茫夜雾。从此老镇少了一位守铺掌柜，诡异长街上却多了一位来去无踪的游方纸扎匠。'
                : '系统满阶时阴气压过阳火，门楣「纸」「火」双红灯在五更前齐齐转青。永安纸扎铺失去活人锚定，沦为冥墟鬼市在人间的新据点。';

    const handleLine =
      state.handle > 0 ? `账上尚留 ${state.handle} 笔把柄。` : '账上把柄已清。';
    const tokenLine =
      state.tokens.length > 0
        ? `收存信物：${state.tokens.map((t) => t.name).join('、')}。`
        : '';

    const canContinueEndless = state.maxDay > 5 && endingId !== 'debt_left';
    const endMoves: StageView['moves'] = [];
    if (canContinueEndless) {
      endMoves.push({
        id: 'enter_endless',
        title: '续燃纸火 · 继续自由守铺',
        detail: '保留本局全部设施、技能与信物，开启无尽长夜与冥墟律令挑战',
        primary: true,
        run: () => enterEndlessMode(state)
      });
    }
    endMoves.push({
      id: 'replay',
      title: '重新开铺 · 开启新一周目',
      detail: '保留跨周目永久总卷与人物图谱，从第一日清晨再启永安纸扎铺',
      primary: !canContinueEndless,
      run: onRestart
    });
    if (outcomeHooks?.onReplayEpilogue) {
      endMoves.push({
        id: 'replay_epilogue',
        title: '重看结局水墨连环画',
        detail: '再次欣赏本局对应的水墨终局收尾画',
        run: outcomeHooks.onReplayEpilogue
      });
    }
    if (outcomeHooks?.onExportSummaryCard) {
      endMoves.push({
        id: 'export_summary_card',
        title: '保存结业总账纪念图',
        detail: '生成并下载民国线装宣纸「结业总账」PNG 战绩卡',
        run: outcomeHooks.onExportSummaryCard
      });
    }

    return {
      title,
      description: `${storyBranch} ${handleLine}${tokenLine}（历时 ${state.day} 日 · 日记 ${diaryCount}/${DIARY_PAGES.length} · 回响 ${echoCount} · 功德 ${state.pts} · 信任 ${state.ty} · 夜口碑 ${state.tn}）`,
      notice: `阿契系统已达满阶（共 6 种事件驱动结局）。不同路线事件（集齐五篇日记 / 深耕老街回响 / 收齐异闻信物与破诡 / 稳健镇魂 / 焚铺游方）将导向截然不同的终局！`,
      moves: endMoves
    };
  }

  // 白天经营阶段（面向活人的需求：柜台接单 / 街巷走动；铺务整理归入每日收尾）
  const nightOrder = getScheduledNightOrder(state.day, state.h, {
    endless: Boolean(state.endless),
    isMaxLevel: computeSystemLevel(state).isMax
  });
  const informedToday = state.informedDays.includes(state.day);

  if (state.dayTab === 'street') {
    const backUnlocked = state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet;
    const activeShop = state.activeStreetShop ?? null;
    const isBack = activeShop
      ? STREET_SHOP_META[activeShop].zone === 'back'
      : backUnlocked && state.streetZone === 'back';
    const visitedCount = (state.streetVisitedToday ?? []).length;

    let streetDialogue: StageView['dialogue'] = undefined;
    if (activeShop && STREET_SHOP_META[activeShop]) {
      const meta = STREET_SHOP_META[activeShop];
      const ov = getStreetShopOverlay(activeShop);
      const profile = localizeCharacter(CHARACTER_PROFILES[meta.characterId]);
      const reply =
        state.streetShopReply && state.streetShopReply.shopId === activeShop
          ? state.streetShopReply
          : { ...(ov ? { ...ov.greetDefault, mood: 'warm' as const, eerie: false } : meta.greet(state)), shopId: activeShop, topicId: 'greet', seq: 0 };
      streetDialogue = {
        speaker: ov ? ov.speaker : meta.speaker,
        roleTag: ov ? ov.roleTag : meta.roleTag,
        identity: profile?.bubbleIdentity,
        traits: profile?.bubbleTraits,
        characterId: meta.characterId,
        cue: reply.cue,
        line: reply.line,
        playerLine: reply.playerLine,
        mood: reply.mood,
        seq: reply.seq,
        step: 1,
        total: 1,
        finished: true,
        eerie: Boolean(reply.eerie)
      };
    }

    const activeMeta = activeShop ? STREET_SHOP_META[activeShop] : null;
    const activeShopOv = activeShop ? getStreetShopOverlay(activeShop) : null;
    const activeShopName = activeShopOv?.shopName ?? activeMeta?.shopName ?? '';
    const activeShopSpeaker = activeShopOv?.speaker ?? activeMeta?.speaker ?? '';
    return {
      title: activeMeta
        ? t('street.shopHeaderTitle', { shop: activeShopName })
        : isBack
          ? t('street.backHeaderTitle', { visited: visitedCount })
          : t('street.frontHeaderTitle', { supply: state.streetSupplyUses, intel: state.streetIntelUses }),
      description: '',
      notice: activeMeta
        ? t('street.shopNotice', { speaker: activeShopSpeaker, shop: activeShopName })
        : isBack
          ? t('street.backNotice')
          : informedToday
            ? t('street.frontNoticeInformed', { taboo: nightOrder.taboo })
            : backUnlocked
              ? t('street.frontNoticeBackUnlocked')
              : t('street.frontNoticeDefault'),
      dialogue: streetDialogue,
      moves: buildStreetMoves(state)
    };
  }

  if (state.selectedOrderId && ORDER_BY_ID[state.selectedOrderId]) {
    const order = localizeDayOrder(ORDER_BY_ID[state.selectedOrderId]);
    const beats = paginateDialogueBeats(order.storyBeats);
    const totalBeats = Math.max(1, beats.length);
    const stepIdx = Math.max(0, Math.min(state.dialogueStep, totalBeats - 1));
    const beat = beats[stepIdx] ?? {
      speaker: order.client,
      cue: '',
      line: order.summary
    };
    const finished = stepIdx >= totalBeats - 1;
    const notice = !finished
      ? '客人正在柜台前讲述这单的经过与要求——听完后再决定接不接单。'
      : order.dayToNight
        ? order.dayToNight.warning
        : order.hassleNote
          ? order.hassleNote
          : order.lightTaboo
            ? `阳间轻忌｜${order.lightTaboo}`
            : '白天活人单无性命之虞，最多费些工时料子。选择工艺档位接单，或放回柜台。';

    const dayProfile = localizeCharacter(getCharacterForDayOrder(order));
    const pendingDayRec = (state.activeDayOrders ?? []).find((p) => p.orderId === order.id);
    const dayDueDays = getDayOrderDueDays(order, state.day, state.maxDay, state.endless);
    const dayDueText = pendingDayRec
      ? pendingDayRec.deadlineDay <= state.day
        ? '今日截止'
        : `最迟第 ${pendingDayRec.deadlineDay} 日`
      : dayDueDays > 1
        ? `工期 ${dayDueDays} 日内`
        : '当日须办';
    return {
      title: `登门主顾 · ${order.title}`,
      description: order.summary,
      notice,
      dialogue: {
        speaker: beat.speaker,
        roleTag: '',
        identity: dayProfile.bubbleIdentity,
        traits: dayProfile.bubbleTraits,
        characterId: dayProfile.id,
        cue: beat.cue,
        line: beat.line,
        step: stepIdx + 1,
        total: totalBeats,
        finished,
        eerie: false,
        summaryNote: finished
          ? `单子要点：工时 ${order.apCost} · 纸料 ${order.needS}${order.maxH !== undefined ? ` · 忌阴气>${order.maxH}` : ''} · 报酬 ${order.dayToNight ? `订金 ${order.dayToNight.deposit}` : `${order.payBase} 现金`} · ${dayDueText}`
          : undefined
      },
      moves: buildDayOrderMoves(state)
    };
  }

  const pendingBlessingChoices = state.pendingEndlessBlessingChoices ?? [];
  if (
    state.endless &&
    getWaveDayIndex(state.day) === 1 &&
    pendingBlessingChoices.length > 0 &&
    !state.selectedOrderId
  ) {
    const wave = state.endlessWave ?? getEndlessWave(state.day);
    return {
      title: `第 ${wave} 旬赐福 · 三选一`,
      description: '',
      notice: `【启旬择运】本旬律令：${formatEndlessEdictsSummary(state.endlessEdicts)}。请从下方三道纸火赐福中择一，永久护持本局无尽守铺！`,
      moves: buildDayOrderMoves(state)
    };
  }

  const pendingDayCount = (state.activeDayOrders ?? []).length;
  const urgentDayCount = (state.activeDayOrders ?? []).filter((p) => p.deadlineDay <= state.day).length;
  const sysLvDay = computeSystemLevel(state);
  const freePlayNeedsExp = !state.endless && state.maxDay > 5 && state.day >= 15 && !sysLvDay.isMax;
  const dayNotice =
    state.ration === 0
      ? '【生存警报】当前口粮为 0！请点左上角阿契 (S) 用功德换取口粮，避免明早断供！'
      : urgentDayCount > 0
        ? `【待办提醒】尚有 ${urgentDayCount} 笔跨日活人委托今日落锁到期，可按期交付或托人情宽限 1 日。`
        : freePlayNeedsExp
          ? `【自由守铺】阿契当前 Lv.${sysLvDay.level}/12（距满阶差 ${Math.max(0, 1260 - sysLvDay.exp)} 历练），可继续接单或按 S 进「等阶凝火」冲阶启封终审！`
          : state.audit && state.day === 3
          ? '余波｜镇里抽查生效中，普通白单回款减少。'
          : state.rumor && state.day === 4
            ? state.calmDone
              ? '已请阿杰在镇群圆场。今天少掉的那张单仍记在账上。'
              : '余波｜镇群传闻导致今日少 1 张普通单。'
            : informedToday
              ? `今夜已核忌｜${nightOrder.taboo}`
              : '';

  return {
    title: pendingDayCount > 0 ? `${t('engine.dayBoardTitle')} · ${pendingDayCount}` : t('engine.dayBoardTitle'),
    description: '',
    notice: dayNotice,
    moves: buildDayOrderMoves(state)
  };
}

export function buildLedgerNotes(state: GameState): Array<[string, string]> {
  const lines: Array<[string, string]> = [];
  const weather = getWeatherEffect(state.day);
  lines.push(['天象', `${weather.label} · ${weather.shortRule}`]);
  if (state.endless) {
    const wave = state.endlessWave ?? getEndlessWave(state.day);
    lines.push([
      '无尽',
      `第 ${wave} 旬 · 功绩 ${state.endlessScore ?? 0} 分 · 律令：${formatEndlessEdictsSummary(state.endlessEdicts)}`
    ]);
    if ((state.endlessBlessings?.length ?? 0) > 0) {
      lines.push(['赐福', formatEndlessBlessingsSummary(state.endlessBlessings)]);
    }
  }
  if (state.difficulty === 'strict') {
    lines.push(['模式', '加严守铺 · 倒计时缩短 20%、高危夜局面 +1、夜单功德赏金 +30%']);
  }
  // 今日系统指标
  for (const q of state.dailyQuests) {
    lines.push([q.done ? '指标✓' : '指标', `${q.title}（+${q.rewardPts} 功德）· ${q.detail}`]);
  }
  lines.push([
    '生存',
    `生存口粮 ×${state.ration}（每日天亮耗 1） · 功德 ${state.pts}${state.starveStreak > 0 ? ` · 断供警告 ${state.starveStreak}/2` : ''}`
  ]);
  if (state.helper.hired) {
    lines.push(['伙计', `${state.helper.name} · 胆量 ${state.helper.nerve}/10（≤2 拒上夜班）`]);
  }
  if (state.upgrades.length > 0) {
    const names = state.upgrades
      .map((id) => SHOP_UPGRADES.find((u) => u.id === id)?.title ?? id)
      .join('、');
    lines.push(['升级', names]);
  }
  if (state.unlockedTools && state.unlockedTools.length > 0) {
    const toolNames = state.unlockedTools
      .map((id) => INSPECTION_TOOLS.find((t) => t.id === id)?.shortTitle ?? id)
      .join('、');
    lines.push(['法器', `${toolNames}（每夜免费勘验 2 次）`]);
  }
  if (state.diaryPageIds && state.diaryPageIds.length > 0) {
    lines.push(['残页', `前任老板日记已收集 ${state.diaryPageIds.length}/${DIARY_PAGES.length} 篇（见系统「情报打探」）`]);
  }
  if (state.learnedSkills && state.learnedSkills.length > 0) {
    const skillNames = state.learnedSkills
      .map((id) => SYSTEM_SKILLS.find((s) => s.id === id)?.name ?? id)
      .join('、');
    lines.push(['技能', `${skillNames}（已研习 ${state.learnedSkills.length}/${SYSTEM_SKILLS.length}）`]);
  }
  for (const cid of state.favorCards) {
    const c = FAVOR_CARDS[cid];
    lines.push(['人情卡', `${c.name} · ${c.detail}`]);
  }
  if ((state.items.extraTurnCharm ?? 0) > 0) {
    lines.push(['延更', `镇煞延更符 ×${state.items.extraTurnCharm} · 夜履约祭出剩余回合 +1 且局面 −1`]);
  }
  if (state.items.wardDoll > 0) {
    lines.push(['保命', `护身替纸人 ×${state.items.wardDoll} · 夜履约局面 −3 或失手自动替劫`]);
  }
  if (state.items.strip > 0) {
    lines.push(['备料', `窄纸带 ×${state.items.strip} · 可在「第三盏灯」第一手封灯并安座`]);
  }
  if (state.items.talisman > 0) {
    lines.push(['备料', `安神纸符 ×${state.items.talisman} · 夜履约可用（局面 −2）`]);
  }
  if (state.promiseWu && !state.outcomes[2]) {
    lines.push(['已承诺', '借面诡客替身纸牌 · 今夜须交差，否则次日抽查']);
  }
  for (const p of state.activeDayOrders ?? []) {
    const ord = ORDER_BY_ID[p.orderId];
    const rem = p.deadlineDay - state.day;
    lines.push([
      '活人待办',
      `${ord?.title ?? p.orderId} · 最迟第 ${p.deadlineDay} 日交货（${rem <= 0 ? '今日截止' : `余 ${rem + 1} 日`}）`
    ]);
  }
  for (const p of state.pendingNightOrders ?? []) {
    const ord = getNightOrderById(p.orderId);
    const rem = p.deadlineDay - state.day;
    lines.push([
      '夜账待办',
      `${ord?.title ?? p.orderId} · 最迟第 ${p.deadlineDay} 夜履约（${rem <= 0 ? '今夜截止' : `余 ${rem + 1} 晚`}）`
    ]);
  }
  if (state.tonightEvent) {
    lines.push(['今夜奇遇', `${state.tonightEvent.title} · ${state.tonightEvent.detail}`]);
  }
  if (state.informedDays.includes(state.day)) {
    const n = getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    lines.push(['今夜忌', n.taboo]);
  }
  if (state.uneasy) {
    lines.push([
      '不对劲',
      state.uneasyCleanDays >= 1
        ? '消煞进度 1/1：今晚收尾选「扫灰焚香净铺」即可彻底清除'
        : '消煞进度 0/1：须先稳过一晚常规夜或去城隍堂上香，再于收尾扫灰净铺清除'
    ]);
  }
  if (state.audit) lines.push(['余波', '镇里抽查 · 今日普通白单回款减少']);
  if (state.rumor && state.day === 4) lines.push(['余波', '阿杰传闻 · 今日普通白单少 1 张']);
  for (const token of state.tokens) {
    lines.push(['信物', `${token.name} · ${token.desc}`]);
  }
  if (state.handle > 0) {
    lines.push(['把柄', `还留着 ${state.handle} 笔暗债，可在每晚收尾「铺务整理」花钱洗掉`]);
  }
  const startD = Math.max(1, state.day - 14);
  const endD = state.day;
  const metaOpts = { endless: Boolean(state.endless), isMaxLevel: computeSystemLevel(state).isMax };
  for (let d = startD; d <= endD; d++) {
    const out = state.outcomes[d];
    if (out) {
      lines.push([`D${d}`, `${localizeDayMeta(d, getDayMeta(d, metaOpts)).title} · ${OUTCOME_LABELS[out] ?? out}`]);
    }
  }
  return lines;
}
