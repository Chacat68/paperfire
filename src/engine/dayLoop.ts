import { t } from '../i18n';
import { getStreetShopOverlay, localizeDayOrder, localizeStreetSupply } from '../i18n/data';
import { getCharacterForDayOrder } from '../data/characters';
import { getNightOrderById, getScheduledNightOrder } from '../data/night';
import { ORDER_BY_ID } from '../data/orders';
import {
  ALLEY_FINDS,
  STREET_CAUSAL_ECHOES,
  STREET_SUPPLIES,
  TEAHOUSE_GOSSIPS,
  type StreetCausalEchoDef,
  type StreetEchoSpot
} from '../data/street';
import { STREET_SHOP_META, getShopActionReaction } from '../data/streetDialogues';
import { GAMEPLAY_UNLOCK_DAYS, TOWN_INTEL_DOCS } from '../data/systemShop';
import type { ActionOption, CardIconKind, CraftMode, DayOrderDef, GameState, StreetShopId } from '../data/types';
import { getDialogueAdvancePrompt, paginateDialogueBeats } from './dialogue';
import { loadMetaArchive } from './meta';
import { getPhaseDurationSec, hasSkill, hasToken, markCharacterMet, note, recordVisit } from './state';
import { ENDLESS_BLESSINGS, getWaveDayIndex, hasEndlessBlessing, hasEndlessEdict } from './endless';
import { chooseEndlessBlessing, dawn, resolveOverduePendingNightOrders, triggerMaxLevelEnding } from './nightLoop';
import { getDayOrderDueDays, rollTonightNightPlan } from './nightRandom';
import { computeSystemLevel, syncAndClaimDailyQuests, syncCodexMilestones } from './systemEngine';
import { getWeatherEffect } from './weather';

export const MAX_ACTIVE_DAY_ORDERS = 3;

function pickDayOrderIcon(order: DayOrderDef): CardIconKind {
  if (order.id.includes('horse') || order.id.includes('tea_merchant')) return 'horse';
  if (order.id.includes('wu') || order.id.includes('doorgod') || order.id.includes('pawnshop') || order.id.includes('silk')) return 'plaque';
  if (order.id.includes('charm') || order.id.includes('li_house') || order.id.includes('herb') || order.id.includes('dock') || order.id.includes('fortune')) return 'charm';
  if (order.id.includes('scissors') || order.id.includes('comb') || order.id.includes('post') || order.id.includes('clock')) return 'scissors';
  if (order.id.includes('bookstore') || order.id.includes('scroll') || order.id.includes('mount') || order.id.includes('night_school')) return 'bookstore';
  if (order.id.includes('teahouse_fan') || order.id.includes('noodle')) return 'teahouse';
  if (order.id.includes('opera') || order.id.includes('photo')) return 'opera';
  if (order.id.includes('dragon') || order.id.includes('coffin') || order.id.includes('wedding') || order.id.includes('bell_temple')) return 'deity';
  if (order.id.includes('fisherman') || order.id.includes('ferry') || order.id.includes('bridge')) return 'umbrella';
  return 'lantern';
}

function shortClientName(client: string): string {
  return client.replace(/（[^）]*）/g, '').trim();
}

export function findPendingStreetEcho(
  state: GameState,
  spot: StreetEchoSpot
): StreetCausalEchoDef | undefined {
  const triggered = state.triggeredEchoIds ?? [];
  return STREET_CAUSAL_ECHOES.find(
    (e) =>
      e.spot === spot &&
      state.day >= e.minDay &&
      !triggered.includes(e.id) &&
      (e.requiredSuccessDay === undefined || state.outcomes[e.requiredSuccessDay] === 'success') &&
      (!e.requiredTokenId || hasToken(state, e.requiredTokenId))
  );
}

export function tryTriggerStreetEcho(
  state: GameState,
  spot: StreetEchoSpot
): StreetCausalEchoDef | null {
  const echo = findPendingStreetEcho(state, spot);
  if (!echo) return null;
  state.triggeredEchoIds ??= [];
  state.triggeredEchoIds.push(echo.id);
  const d = echo.delta;
  if (d.m) state.m = Math.max(0, state.m + d.m);
  if (d.s) state.s = Math.max(0, state.s + d.s);
  if (d.h) state.h = Math.max(0, state.h + d.h);
  if (d.f) state.f = Math.max(0, state.f + d.f);
  if (d.ty) state.ty = Math.max(0, state.ty + d.ty);
  if (d.pts) state.pts = Math.max(0, state.pts + d.pts);
  note(state, `【老街回响 · ${echo.title}】${echo.narrative}`);
  syncCodexMilestones(state);
  return echo;
}

export function costReason(state: GameState, ap: number, material = 0, cash = 0): string {
  if (state.ap < ap) return '工时不足';
  if (state.s < material) return '纸料不足';
  if (state.m < cash) return '现金不足';
  return '';
}

/** Single source of truth for a daytime order's effective base cash pay (including audit & weather). */
function computeDayOrderBasePay(state: GameState, order: DayOrderDef): { basePay: number; weatherCashNote: string } {
  let pay = order.dayToNight ? order.dayToNight.deposit : order.payBase;
  if (state.audit && !order.dayToNight && !order.reliefOnly) {
    pay = Math.max(8, Math.round(pay * 0.78));
  }
  const weather = getWeatherEffect(state.day);
  let weatherCashNote = '';
  if (weather.dayOrderBonusCash > 0 && !order.dayToNight) {
    pay += weather.dayOrderBonusCash;
    weatherCashNote = `（天象·${weather.label} +${weather.dayOrderBonusCash} 现）`;
  }
  return { basePay: pay, weatherCashNote };
}

function resolveOverdueDayOrders(state: GameState, contextPhrase: string): void {
  state.activeDayOrders ??= [];
  const overdueDayOrders = state.activeDayOrders.filter((p) => p.deadlineDay <= state.day);
  if (overdueDayOrders.length === 0) return;
  state.activeDayOrders = state.activeDayOrders.filter((p) => p.deadlineDay > state.day);
  for (const p of overdueDayOrders) {
    const ord = ORDER_BY_ID[p.orderId];
    state.ty = Math.max(0, state.ty - 1);
    note(
      state,
      `【逾期违约】跨日活人单「${ord?.title ?? p.orderId}」${contextPhrase}仍未交货，街坊颇有怨言（镇民信任 −1）。`
    );
  }
}

export function fulfillDayOrder(state: GameState, order: DayOrderDef, mode: CraftMode): void {
  const hasNimble = hasSkill(state, 'craft_nimble');
  const hasTrim = hasSkill(state, 'craft_trim');
  const hasMaster = hasSkill(state, 'craft_master');
  const hasSoul = hasSkill(state, 'craft_soul');
  const hasRedZhong = hasToken(state, 'red_zhong_die');
  const baseAp = hasMaster ? Math.max(1, order.apCost - 1) : order.apCost;
  let apCost = baseAp;
  let needS = order.needS;
  const { basePay, weatherCashNote } = computeDayOrderBasePay(state, order);
  let pay = basePay;
  let tyGain = order.tyReward;
  let hDelta = 0;
  let modeLabel = '标准工艺';

  let zhongNote = '';
  if (hasRedZhong && !order.dayToNight && (mode === 'standard' || mode === 'fine' || mode === 'ritual')) {
    pay += 4;
    zhongNote = '（红中老千骰 +4 现）';
  }

  if (mode === 'rush') {
    apCost = Math.max(1, baseAp - 1);
    hDelta = hasNimble ? 0 : 1;
    modeLabel = hasNimble ? '赶工省时（熟手免增阴）' : '赶工省时';
  } else if (mode === 'fine') {
    needS = hasNimble ? order.needS : order.needS + 1;
    hDelta = -1;
    tyGain += 1;
    pay += 4;
    modeLabel = hasNimble ? '精工细作（熟手免加料）' : '精工细作';
  } else if (mode === 'ritual') {
    needS = hasNimble ? order.needS : order.needS + 1;
    hDelta = -2;
    tyGain += 2;
    pay += 8;
    modeLabel = hasNimble ? '匠心守规（熟手免加料）' : '匠心守规';
  } else if (mode === 'proxy') {
    needS = 0;
    tyGain = Math.max(-1, tyGain - 1);
    hDelta = 1;
    state.usedProxyToday = true;
    modeLabel = '替代料应急';
  }

  let soulNote = '';
  let soulPtsBonus = 0;
  if (hasSoul && (mode === 'fine' || mode === 'ritual')) {
    pay += 15;
    soulPtsBonus = 4;
    soulNote = '（化纸通灵 +15现/+4功德）';
  }

  let cinnabarBlessNote = '';
  let cinnabarBlessPts = 0;
  if (hasEndlessBlessing(state, 'blessing_cinnabar_hand')) {
    pay += 8;
    cinnabarBlessPts = 3;
    cinnabarBlessNote = '（朱砂快手 +8现/+3功德）';
  }

  state.ap = Math.max(0, state.ap - apCost);
  state.s = Math.max(0, state.s - needS);
  state.m += pay;
  state.h = Math.max(0, state.h + hDelta);
  state.ty = Math.max(0, state.ty + tyGain);

  let trimNote = '';
  if (hasTrim) {
    state.craftOrderCounter = (state.craftOrderCounter ?? 0) + 1;
    if (state.craftOrderCounter % 2 === 0) {
      state.s += 1;
      trimNote = '（巧裁留边回收纸料 +1）';
    }
  }

  const ptsBonus =
    (order.ptsReward ?? 4) +
    (mode === 'fine' ? 2 : mode === 'ritual' ? 6 : 0) +
    soulPtsBonus +
    cinnabarBlessPts;
  state.pts += ptsBonus;

  if (!state.completedOrders.includes(order.id)) {
    state.completedOrders.push(order.id);
  }
  state.activeDayOrders = (state.activeDayOrders ?? []).filter((p) => p.orderId !== order.id);
  state.declinedDayOrderIds = (state.declinedDayOrderIds ?? []).filter((id) => id !== order.id);
  state.completedDayHistory ??= {};
  state.completedDayHistory[order.id] = state.day;
  if (order.reliefOnly) {
    state.reliefDone = true;
  }
  if (order.dayToNight) {
    state.promiseWu = true;
    state.deposit = order.dayToNight.deposit;
  }
  state.selectedOrderId = null;
  state.dialogueStep = 0;

  const extra = order.dayToNight
    ? '，今夜借面诡客已记入夜账。'
    : mode === 'proxy'
      ? '，用了替代料，街坊略有挑刺，今夜诡异风险抬高一截。'
      : mode === 'ritual'
        ? '，依足老辈匠心规矩成活，阴气大退、口碑倍涨。'
        : mode === 'fine'
          ? '，活计敞亮，压去一丝阴气，口碑与赏金一并见长。'
          : '。';
  const profile = getCharacterForDayOrder(order);
  markCharacterMet(state, profile.id);
  recordVisit(state, {
    day: state.day,
    period: 'day',
    characterId: profile.id,
    guestName: profile.name,
    orderId: order.id,
    orderTitle: order.title,
    kind: 'living',
    result:
      mode === 'ritual'
        ? 'completed_ritual'
        : mode === 'fine'
          ? 'completed_fine'
          : mode === 'rush'
            ? 'completed_rush'
            : mode === 'proxy'
              ? 'completed_proxy'
              : 'completed_standard',
    cashDelta: pay,
    ptsDelta: ptsBonus,
    note: `${modeLabel}交付${soulNote}${cinnabarBlessNote}${trimNote}${zhongNote}${order.dayToNight ? '（已约今夜）' : ''}`
  });
  note(state, `以「${modeLabel}」满足活人订单「${order.title}」，收 ${pay} 现金、+${ptsBonus} 功德${soulNote}${cinnabarBlessNote}${trimNote}${zhongNote}${weatherCashNote}${extra}`);
  syncAndClaimDailyQuests(state);
}

export function acceptDayOrderLater(state: GameState, order: DayOrderDef): boolean {
  const dueDays = getDayOrderDueDays(order, state.day, state.maxDay, state.endless);
  state.activeDayOrders ??= [];
  if (dueDays <= 1) return false;
  if (state.activeDayOrders.some((p) => p.orderId === order.id)) return false;
  if (state.activeDayOrders.length >= MAX_ACTIVE_DAY_ORDERS) return false;

  const deadlineDay = state.day + dueDays - 1;
  state.activeDayOrders.push({
    orderId: order.id,
    acceptedDay: state.day,
    deadlineDay
  });
  state.declinedDayOrderIds = (state.declinedDayOrderIds ?? []).filter((id) => id !== order.id);
  if (!state.listenedOrderIds.includes(order.id)) {
    state.listenedOrderIds.push(order.id);
  }
  state.selectedOrderId = null;
  state.dialogueStep = 0;
  markCharacterMet(state, getCharacterForDayOrder(order).id);
  note(
    state,
    `【挂账待办】已先接下活人委托「${order.title}」，最迟第 ${deadlineDay} 日落锁前交货即可（跨日可办，不占今日工时）。`
  );
  return true;
}

export function declineDayOrder(state: GameState, order: DayOrderDef): void {
  state.declinedDayOrderIds ??= [];
  if (!state.declinedDayOrderIds.includes(order.id)) {
    state.declinedDayOrderIds.push(order.id);
  }
  state.selectedOrderId = null;
  state.dialogueStep = 0;
  note(state, `你礼貌婉拒了活人委托「${order.title}」，今日不再候办。`);
}

export function extendDayOrderDeadline(state: GameState, orderId: string): boolean {
  state.activeDayOrders ??= [];
  const pending = state.activeDayOrders.find((p) => p.orderId === orderId);
  const order = ORDER_BY_ID[orderId];
  if (!pending || !order || pending.extended) return false;
  if (!state.endless && state.maxDay <= 5 && pending.deadlineDay >= state.maxDay) return false;
  if (state.f < 1) return false;

  state.f -= 1;
  pending.deadlineDay += 1;
  pending.extended = true;
  note(
    state,
    `【人情宽限】托老街人情与「${shortClientName(order.client)}」商量宽限 1 日，「${order.title}」改至第 ${pending.deadlineDay} 日落锁前交付（人情 −1）。`
  );
  return true;
}

/** 文明式自由过日：白天可直接跳过今日（不接单也可直接推进到次日天明） */
export function passDayDirectly(state: GameState): void {
  // 1. 结算今日到期的活人跨日待办
  resolveOverdueDayOrders(state, `至第 ${state.day} 日`);

  // 2. 若白天已收吴支书订金却直接跳日，记作失约抽查
  if (state.day === 2 && state.promiseWu && !state.outcomes[2]) {
    state.audit = true;
    note(state, '【失约余波】未按约在今夜招待借面客，次日仍将引来镇里抽查。');
  }

  // 3. 结算今夜到期的跨夜待办
  resolveOverduePendingNightOrders(state);

  state.selectedOrderId = null;
  state.selectedNightOrderId = null;
  state.activeStreetShop = null;
  state.streetShopReply = null;
  state.dialogueStep = 0;
  state.outcomes[state.day] = 'rested';
  state.lastSettleSummary = `第 ${state.day} 日静度休整，提前闭门落闩，安稳度过至次日天明。`;
  note(state, `【静度此日】未再接办杂务，提前闭门休整，推进至下一日。`);
  syncAndClaimDailyQuests(state);
  dawn(state);
}

export function flipToNight(state: GameState, options?: { roll?: number }): void {
  // 落锁前先结算今日到期的活人跨日待办
  resolveOverdueDayOrders(state, `到第 ${state.day} 日落锁`);

  state.phase = 'board';
  state.phaseRemainingSec = getPhaseDurationSec(
    'board',
    state.difficulty,
    hasEndlessEdict(state, 'fog_clock')
  );
  state.selectedOrderId = null;
  state.selectedNightOrderId = null;
  state.activeStreetShop = null;
  state.streetShopReply = null;
  state.dialogueStep = 0;
  state.rejectedNightOrderIds = [];
  state.inspectedNightOrderIds = {};
  state.nightToolUsesToday = 0;
  state.completedNightOrderIdsTonight = [];
  state.wuBreachProvisionalTonight = false;
  state.watchedBreachProvisionalTonight = false;
  state.uneasyCleanCountedTonight = false;
  state.tonightEvent = null;
  state.nightAtmosphere = undefined;

  const schedOpts = { endless: Boolean(state.endless), isMaxLevel: computeSystemLevel(state).isMax };
  const scheduled = getScheduledNightOrder(state.day, state.h, schedOpts);
  const hasUrgentPendingNight = (state.pendingNightOrders ?? []).some((p) => p.deadlineDay <= state.day);

  if (state.restTonight && state.h < 12 && !scheduled.peak && !hasUrgentPendingNight) {
    state.watchedTonight = false;
    state.activeNightOrderId = scheduled.id;
    state.todayNightOrders = [];
    state.outcomes[state.day] = 'rested';
    state.phase = 'settle';
    state.phaseRemainingSec = 0;
    state.settleChoreDone = false;
    state.settleChosenId = null;
    state.settleReaction = null;
    state.lastSettleSummary = '你早早落锁熄灯，今夜没有承接普通诡异单，屋里安稳到天亮。';
    note(state, '铺门早早落锁，今夜闭门歇了一晚。');
    syncAndClaimDailyQuests(state);
    return;
  }

  const plan = rollTonightNightPlan(state, options?.roll);
  state.nightAtmosphere = plan.atmosphere;
  state.tonightEvent = plan.event;
  state.todayNightOrders = plan.orders;
  state.watchedTonight = plan.orders.some((id) => {
    if (!state.endless && state.day < 15 && id === 'n15_final_ledger') return false;
    return Boolean(getNightOrderById(id)?.watched);
  });
  const firstRegularReal = plan.orders.find((id) => {
    const o = getNightOrderById(id);
    return Boolean(o && !o.isTrap && id !== 'n15_final_ledger');
  });
  const firstReal =
    firstRegularReal ??
    plan.orders.find((id) => {
      const o = getNightOrderById(id);
      return Boolean(o && !o.isTrap);
    });
  state.activeNightOrderId = firstReal ?? null;

  if (plan.atmosphere === 'quiet') {
    if (plan.orders.length > 0) {
      note(state, '【静夜无新诡】今夜门外风平雾静并无新客叩门，仅余你此前记入夜账的跨日待办。');
    } else {
      note(state, '【平安静夜】活人散尽，门外始终风平雾静，无诡叩门。可直接落闩安稳歇夜。');
    }
  } else if (plan.atmosphere === 'single') {
    note(state, '【单客偶访】落锁翻开夜账，今夜老街格外寂静，门外只隐约传来一位夜客叩门声。');
  } else {
    note(state, '活人散尽，落锁翻开夜账。门外响起不同叩门声，请先逐位听清来意再接单。');
  }
}

export function buildDayOrderMoves(state: GameState): ActionOption[] {
  // 无尽模式每旬第 1 日（D16/D21/D26…）启旬先展示三选一赐福卡
  const pendingBlessings = state.pendingEndlessBlessingChoices ?? [];
  if (
    state.endless &&
    getWaveDayIndex(state.day) === 1 &&
    pendingBlessings.length > 0 &&
    !state.selectedOrderId
  ) {
    const blessingMoves: ActionOption[] = pendingBlessings
      .map((id, idx) => {
        const def = ENDLESS_BLESSINGS[id];
        if (!def) return null;
        return {
          id: `choose_blessing_${id}`,
          title: def.name,
          detail: def.detail,
          primary: idx === 0,
          presentation: 'card' as const,
          card: {
            kind: 'shop_chore' as const,
            tag: def.tag,
            client: def.shortEffect,
            icon: def.icon,
            stats: def.stats,
            statusStamp: '三选一'
          },
          run: () => {
            chooseEndlessBlessing(state, id);
          }
        };
      })
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    if (blessingMoves.length > 0) {
      blessingMoves.push({
        id: 'skip_endless_blessing',
        title: '放弃本旬赐福',
        detail: '不取赐福直接开铺接单',
        presentation: 'control',
        danger: '每旬赐福完全免费且永久生效，确定放弃本旬三选一赐福直接开铺？',
        run: () => {
          state.pendingEndlessBlessingChoices = [];
          note(state, '你婉拒了本旬纸火赐福，照常开铺接单。');
        }
      });
      return blessingMoves;
    }
  }

  if (state.selectedOrderId) {
    const order = ORDER_BY_ID[state.selectedOrderId];
    if (!order || state.completedOrders.includes(order.id)) {
      state.selectedOrderId = null;
      state.dialogueStep = 0;
    } else {
      const beats = paginateDialogueBeats(order.storyBeats);
      const totalBeats = Math.max(1, beats.length);
      const stepIdx = Math.max(0, Math.min(state.dialogueStep, totalBeats - 1));
      const finished = stepIdx >= totalBeats - 1;

      if (!finished) {
        const dayProfile = getCharacterForDayOrder(order);
        const meta = loadMetaArchive();
        const hasSeenBefore =
          Boolean(state.endless) ||
          Boolean(state.completedDayHistory?.[order.id]) ||
          (state.visitRecords ?? []).some((r) => r.characterId === dayProfile.id) ||
          (meta.runsCompleted > 0 && meta.metCharacterIds.includes(dayProfile.id));
        const advance = getDialogueAdvancePrompt(beats, stepIdx, false);
        const dialogueMoves: ActionOption[] = [
          {
            id: 'advance_dialogue',
            title: advance.title,
            detail: advance.detail,
            badge: advance.badge,
            primary: true,
            run: () => {
              state.dialogueStep = Math.min(totalBeats - 1, state.dialogueStep + 1);
              if (state.dialogueStep >= totalBeats - 1 && !state.listenedOrderIds.includes(order.id)) {
                state.listenedOrderIds.push(order.id);
              }
            }
          }
        ];
        if (hasSeenBefore) {
          dialogueMoves.push({
            id: 'skip_dialogue',
            title: '直入正题',
            detail: '老熟人略过寒暄 · 直接择工艺',
            presentation: 'control',
            run: () => {
              state.dialogueStep = totalBeats - 1;
              if (!state.listenedOrderIds.includes(order.id)) {
                state.listenedOrderIds.push(order.id);
              }
            }
          });
        }
        dialogueMoves.push({
          id: 'back_to_orders',
          title: '放回单子',
          detail: '返回柜台选单',
          presentation: 'control',
          run: () => {
            state.selectedOrderId = null;
            state.dialogueStep = 0;
          }
        });
        return dialogueMoves;
      }

      if (!state.listenedOrderIds.includes(order.id)) {
        state.listenedOrderIds.push(order.id);
      }

      const hasNimble = hasSkill(state, 'craft_nimble');
      const hasMaster = hasSkill(state, 'craft_master');
      const hasSoul = hasSkill(state, 'craft_soul');
      const hasRedZhong = hasToken(state, 'red_zhong_die');
      const baseAp = hasMaster ? Math.max(1, order.apCost - 1) : order.apCost;
      const { basePay } = computeDayOrderBasePay(state, order);
      const zhongExtra = hasRedZhong && !order.dayToNight ? 4 : 0;
      const soulCash = hasSoul ? 15 : 0;
      const soulPts = hasSoul ? 4 : 0;
      const hasSightEye = hasSkill(state, 'sight_eye');
      const rushAp = Math.max(1, baseAp - 1);
      const fineNeedS = hasNimble ? order.needS : order.needS + 1;
      const canRush = state.day >= GAMEPLAY_UNLOCK_DAYS.craftRush && baseAp > 1 && !order.reliefOnly;
      const canFine = !order.reliefOnly;
      const canRitual =
        state.day >= GAMEPLAY_UNLOCK_DAYS.craftRitual &&
        Boolean((order.maxH || order.apCost >= 2) && !order.reliefOnly && !order.dayToNight);
      const ritualMaxH = 10 + (hasSightEye ? 4 : 0);
      const effectiveRitualMaxH = order.maxH !== undefined ? Math.min(ritualMaxH, order.maxH) : ritualMaxH;
      const orderMaxHReason =
        order.maxH !== undefined && state.h > order.maxH ? `需阴气≤${order.maxH}` : '';
      const canProxy = state.day >= GAMEPLAY_UNLOCK_DAYS.craftProxy && order.needS > 0 && !order.reliefOnly;
      const basePts = order.ptsReward ?? 4;

      const moves: ActionOption[] = [
        {
          id: `craft_std_${order.id}`,
          title: order.dayToNight ? '接单 · 收订金' : hasMaster ? '普通工艺 · 鬼斧省时' : '普通工艺',
          detail: `工时−${baseAp}${order.needS ? ` · 料−${order.needS}` : ' · 自带料'} · 现+${basePay + zhongExtra}${zhongExtra ? '(老千骰)' : ''} · 功德+${basePts}`,
          primary: true,
          reason: costReason(state, baseAp, order.needS) || orderMaxHReason,
          run: () => fulfillDayOrder(state, order, 'standard')
        }
      ];

      if (canRush) {
        moves.push({
          id: `craft_rush_${order.id}`,
          title: hasNimble ? '赶工省时 · 熟手免增阴' : '赶工省时',
          detail: `工时−${rushAp} · 料−${order.needS}${hasNimble ? ' · 免增阴气' : ' · 阴气+1'} · 现+${basePay}`,
          reason: costReason(state, rushAp, order.needS) || orderMaxHReason,
          run: () => fulfillDayOrder(state, order, 'rush')
        });
      }

      if (canFine) {
        moves.push({
          id: `craft_fine_${order.id}`,
          title: hasNimble ? '精工细作 · 熟手免加料' : '精工细作',
          detail: `工时−${baseAp} · 料−${fineNeedS} · 阴气−1 · 现+${basePay + 4 + zhongExtra + soulCash} · 功德+${basePts + 2 + soulPts}`,
          reason: costReason(state, baseAp, fineNeedS) || orderMaxHReason,
          run: () => fulfillDayOrder(state, order, 'fine')
        });
      }

      if (canRitual) {
        moves.push({
          id: `craft_ritual_${order.id}`,
          title: '匠心守规',
          detail: `工时−${baseAp} · 料−${fineNeedS} · 阴气−2 · 现+${basePay + 8 + zhongExtra + soulCash} · 功德+${basePts + 6 + soulPts}`,
          reason:
            costReason(state, baseAp, fineNeedS) ||
            (state.h > effectiveRitualMaxH ? `需阴气≤${effectiveRitualMaxH}` : ''),
          run: () => fulfillDayOrder(state, order, 'ritual')
        });
      }

      if (canProxy) {
        moves.push({
          id: `craft_proxy_${order.id}`,
          title: '替代料应急',
          detail: `工时−${baseAp} · 免料 · 阴气+1 · 夜局面+1`,
          danger: '使用替代料应急不耗纸料，但会抬高阴气，且今夜诡异履约初始局面 +1。确定如此交货？',
          reason: costReason(state, baseAp, 0) || orderMaxHReason,
          run: () => fulfillDayOrder(state, order, 'proxy')
        });
      }

      const pendingRec = (state.activeDayOrders ?? []).find((p) => p.orderId === order.id);
      const dueDays = getDayOrderDueDays(order, state.day, state.maxDay, state.endless);
      const pendingFull = (state.activeDayOrders?.length ?? 0) >= MAX_ACTIVE_DAY_ORDERS;

      if (!pendingRec && dueDays > 1) {
        const deadlineDay = state.day + dueDays - 1;
        moves.push({
          id: `accept_later_${order.id}`,
          title: '先接单挂账 · 改日交货',
          detail: `工时 0 · 期限 ${dueDays} 日（最迟第 ${deadlineDay} 日）`,
          reason: pendingFull ? `待办已满（最多 ${MAX_ACTIVE_DAY_ORDERS} 单）` : '',
          run: () => {
            acceptDayOrderLater(state, order);
          }
        });
      }

      if (
        pendingRec &&
        pendingRec.deadlineDay <= state.day &&
        !pendingRec.extended &&
        (state.endless || state.maxDay > 5 || pendingRec.deadlineDay < state.maxDay)
      ) {
        moves.push({
          id: `extend_day_${order.id}`,
          title: '托人情宽限 1 日',
          detail: `人情 −1 · 顺延至第 ${pendingRec.deadlineDay + 1} 日交货`,
          reason: state.f < 1 ? '人情不足（需 1 点）' : '',
          run: () => {
            extendDayOrderDeadline(state, order.id);
          }
        });
      }

      if (!pendingRec) {
        moves.push({
          id: `decline_day_${order.id}`,
          title: '婉拒此单',
          detail: '今日不再候办 · 无惩',
          presentation: 'control',
          run: () => declineDayOrder(state, order)
        });
      }

      moves.push(
        {
          id: 'back_to_orders',
          title: pendingRec ? '稍后再办' : '暂放柜台',
          detail: '返回柜台选单',
          presentation: 'control',
          run: () => {
            state.selectedOrderId = null;
            state.dialogueStep = 0;
          }
        },
        {
          id: 'replay_dialogue',
          title: '重听经过',
          detail: '从头复听',
          presentation: 'control',
          run: () => {
            state.dialogueStep = 0;
          }
        }
      );
      return moves;
    }
  }

  const moves: ActionOption[] = [];
  const activePendingList = state.activeDayOrders ?? [];
  const pendingIds = new Set(activePendingList.map((p) => p.orderId));
  const declinedIds = new Set(state.declinedDayOrderIds ?? []);

  const pushDayOrderCard = (order: DayOrderDef, pendingRec?: { acceptedDay: number; deadlineDay: number; extended?: boolean }) => {
    const done = state.completedOrders.includes(order.id);
    const declined = !pendingRec && declinedIds.has(order.id);
    const heard = Boolean(pendingRec) || state.listenedOrderIds.includes(order.id);
    const { basePay: payVal } = computeDayOrderBasePay(state, order);
    const tag = pendingRec
      ? t('card.tagPending')
      : order.dayToNight
        ? t('card.tagDayToNight')
        : order.reliefOnly
          ? t('card.tagRelief')
          : t('card.tagLiving');
    const displayAp = hasSkill(state, 'craft_master') ? Math.max(1, order.apCost - 1) : order.apCost;
    const dueDays = getDayOrderDueDays(order, state.day, state.maxDay, state.endless);
    const remDays = pendingRec ? pendingRec.deadlineDay - state.day : dueDays - 1;
    const duePill: { text: string; tone?: 'time' | 'pts' | 'warn' } = pendingRec
      ? remDays <= 0
        ? { text: t('card.dueToday'), tone: 'warn' }
        : { text: t('card.dueRemDays', { n: remDays + 1 }), tone: 'pts' }
      : dueDays > 1
        ? { text: t('card.dueWithinDays', { n: dueDays }), tone: 'pts' }
        : { text: t('card.dueSameDay'), tone: 'time' };

    // 工时与工期独立置于卡头，底部资源条精简为「1 负增益 + 2 正增益」
    const timeMeta: Array<{ text: string; tone?: 'time' | 'pts' | 'warn' }> = [
      { text: t('card.apCost', { n: displayAp }), tone: 'time' },
      duePill
    ];
    const cardStats: Array<{ label: string; value: string; tone?: 'cost' | 'gain' | 'pts' | 'warn' }> = [
      { label: t('card.statPaper'), value: order.needS ? `−${order.needS}` : t('card.statOwnPaper'), tone: order.needS ? 'cost' : 'gain' },
      { label: order.dayToNight ? t('card.statDeposit') : t('card.statCash'), value: `+${payVal}`, tone: 'gain' },
      { label: t('card.statMerit'), value: `+${order.ptsReward ?? 4}`, tone: 'pts' }
    ];
    const clientLine = order.maxH !== undefined
      ? `${shortClientName(order.client)} · ${t('card.tabooMaxYin', { n: order.maxH })}`
      : shortClientName(order.client);
    const stamp = done
      ? t('card.stampDone')
      : declined
        ? t('card.stampDeclined')
        : pendingRec
          ? remDays <= 0
            ? t('card.dueToday')
            : t('card.stampPending')
          : heard
            ? t('card.stampHeard')
            : undefined;
    moves.push({
      id: `pick_${order.id}`,
      title: order.title,
      detail: `${shortClientName(order.client)} · ${done ? t('card.detailDone') : declined ? t('card.detailDeclined') : pendingRec ? t('card.detailPendingDue', { day: pendingRec.deadlineDay }) : heard ? t('card.detailHeard') : t('card.detailListen')}`,
      primary: Boolean(pendingRec && remDays <= 0 && !done),
      reason: done ? t('card.reasonDone') : declined ? t('card.reasonDeclined') : '',
      presentation: 'card',
      card: {
        kind: 'day_order',
        tag,
        client: clientLine,
        icon: pickDayOrderIcon(order),
        timeMeta,
        stats: cardStats,
        statusStamp: stamp
      },
      run: () => {
        state.selectedOrderId = order.id;
        state.dialogueStep = heard ? Math.max(0, paginateDialogueBeats(order.storyBeats).length - 1) : 0;
        markCharacterMet(state, getCharacterForDayOrder(order).id);
        state.message = pendingRec
          ? `查看挂账待办「${order.title}」（最迟第 ${pendingRec.deadlineDay} 日交货）。`
          : heard
            ? `已听清${shortClientName(order.client)}诉求。`
            : `${shortClientName(order.client)}走进铺门……`;
      }
    });
  };

  // 先展示跨日挂账待办，再展示今日新登门委托
  for (const pending of activePendingList) {
    const raw = ORDER_BY_ID[pending.orderId];
    if (raw) pushDayOrderCard(localizeDayOrder(raw), pending);
  }
  for (const orderId of state.todayOrders) {
    if (pendingIds.has(orderId)) continue;
    const raw = ORDER_BY_ID[orderId];
    if (raw) pushDayOrderCard(localizeDayOrder(raw));
  }

  const urgentDayDeadlines = activePendingList.filter((p) => p.deadlineDay <= state.day);
  const urgentNightDeadlines = (state.pendingNightOrders ?? []).filter((p) => p.deadlineDay <= state.day);
  const sysLv = computeSystemLevel(state);
  const nightPreview = getScheduledNightOrder(state.day, state.h, {
    endless: Boolean(state.endless),
    isMaxLevel: sysLv.isMax
  });
  const nightDetail =
    urgentDayDeadlines.length > 0
      ? `警告：${urgentDayDeadlines.length} 笔待办今日到期`
      : !state.endless && sysLv.isMax && !state.finalAuditDone
        ? '阿契已满阶 · 入夜迎终审大账'
        : state.day === 2 && state.promiseWu
          ? '今夜已约借面客'
          : state.day === 3 && state.items.strip > 0
            ? '已备窄纸带'
            : state.restTonight && state.h < 12 && !nightPreview.peak
              ? '闭门歇铺度夜'
              : '翻开夜账迎客';

  const hasAnyPendingEcho = (['teahouse', 'bookstore', 'shrine', 'alley', 'tailor'] as const).some((spot) =>
    Boolean(findPendingStreetEcho(state, spot))
  );
  const backStreetOpen = state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet;
  moves.push({
    id: 'open_street',
    title: t('engine.action.openStreet'),
    detail: hasAnyPendingEcho
      ? '街上有待触发因果回响 · 进货问忌'
      : backStreetOpen
        ? '前街进货问忌 · 深街旧坊'
        : '镇集进货 · 诊所净料 · 柳记问忌',
    presentation: 'control',
    run: () => {
      state.dayTab = 'street';
      state.streetZone = 'front';
      state.activeStreetShop = null;
      state.streetShopReply = null;
      state.dialogueStep = 0;
    }
  });

  if (!state.endless && sysLv.isMax) {
    moves.push({
      id: 'trigger_max_ending',
      title: '阿契满阶 · 启封终局',
      detail: state.finalAuditDone
        ? `终审已结 · 合账定局`
        : `已达满阶 Lv.${sysLv.level} · 跳过终审直接合账`,
      primary: Boolean(state.finalAuditDone),
      presentation: 'control',
      danger: state.finalAuditDone
        ? undefined
        : '入夜即可亲历「满阶终审 · 阴阳合账」（集齐五篇残页还可焚笺破契）。确定跳过终审夜，直接合账结算结局吗？',
      run: () => triggerMaxLevelEnding(state)
    });
  }

  moves.push({
    id: 'night',
    title: t('engine.action.flipToNight'),
    detail: nightDetail,
    primary: state.endless || !sysLv.isMax || !state.finalAuditDone,
    presentation: 'control',
    danger:
      urgentDayDeadlines.length > 0
        ? `你尚有 ${urgentDayDeadlines.length} 笔跨日活人待办今日到期！现在落锁将视为逾期违约（每单镇民信任 −1）。确定直接入夜？`
        : undefined,
    run: () => flipToNight(state)
  });

  const passDayWarnings: string[] = [];
  if (state.ration <= 0) passDayWarnings.push('当前口粮为 0，直接过日将触发断供警告（阴气 +2、明日工时 −1）');
  if (urgentDayDeadlines.length > 0) {
    passDayWarnings.push(`${urgentDayDeadlines.length} 笔活人待办今日到期（每单镇民信任 −1）`);
  }
  if (urgentNightDeadlines.length > 0) {
    passDayWarnings.push(`${urgentNightDeadlines.length} 笔跨夜待办今夜到期（每单阴气 +2、夜口碑 −1、把柄 +1）`);
  }
  if (state.day === 2 && state.promiseWu && !state.outcomes[2]) {
    passDayWarnings.push('今日已收吴支书订金，跳过今夜将引来次日抽查');
  }

  const endlessPeakLock = Boolean(state.endless && state.day > 15 && (state.day - 15) % 5 === 0);
  moves.push({
    id: 'pass_day',
    title: t('day.passDayTitle'),
    detail: endlessPeakLock
      ? t('day.passDayDetailEndless')
      : state.ration > 0
        ? t('day.passDayDetailNormal')
        : t('day.passDayDetailStarve'),
    presentation: 'control',
    reason: endlessPeakLock ? t('day.passDayReasonEndless') : '',
    danger:
      passDayWarnings.length > 0
        ? `直接跳过今日将面临以下后果：${passDayWarnings.join('；')}。确定静度此日？`
        : undefined,
    run: () => passDayDirectly(state)
  });

  return moves;
}

function nextStreetSeq(state: GameState): number {
  return (state.streetShopReply?.seq ?? 0) + 1;
}

function setShopActionReply(state: GameState, shopId: StreetShopId, actionId: string) {
  const rx = getShopActionReaction(shopId, actionId, state);
  state.streetShopReply = {
    shopId,
    topicId: actionId,
    playerLine: rx.playerLine,
    cue: rx.cue,
    line: rx.line,
    mood: rx.mood,
    eerie: rx.eerie,
    seq: nextStreetSeq(state)
  };
}

export function openStreetShop(state: GameState, shopId: StreetShopId): void {
  const meta = STREET_SHOP_META[shopId];
  if (!meta) return;
  if (shopId === 'incense' && state.day < GAMEPLAY_UNLOCK_DAYS.incenseRival) return;
  if (meta.zone === 'back' && state.day < GAMEPLAY_UNLOCK_DAYS.backStreet) return;
  state.dayTab = 'street';
  state.streetZone = meta.zone;
  state.activeStreetShop = shopId;
  markCharacterMet(state, meta.characterId);
  const ov = getStreetShopOverlay(shopId);
  const g = ov
    ? state.s <= 2 && ov.greetLowPaper
      ? { ...ov.greetLowPaper, mood: 'pleased' as const, eerie: false }
      : state.h >= 8 && ov.greetHighYin
        ? { ...ov.greetHighYin, mood: 'wary' as const, eerie: false }
        : { ...ov.greetDefault, mood: 'warm' as const, eerie: false }
    : meta.greet(state);
  state.streetShopReply = {
    shopId,
    topicId: 'greet',
    cue: g.cue,
    line: g.line,
    mood: g.mood,
    eerie: g.eerie,
    seq: nextStreetSeq(state)
  };
  state.message = '';
}

export function leaveStreetShop(state: GameState): void {
  const prev = state.activeStreetShop;
  state.activeStreetShop = null;
  state.streetShopReply = null;
  if (prev && STREET_SHOP_META[prev]) {
    const ov = getStreetShopOverlay(prev);
    state.message = ov ? ov.farewell : STREET_SHOP_META[prev].farewell(state);
  }
}

export function buildStreetMoves(state: GameState): ActionOption[] {
  const backUnlocked = state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet;
  const activeShop = state.activeStreetShop ?? null;
  const zone = activeShop
    ? STREET_SHOP_META[activeShop].zone
    : backUnlocked && state.streetZone === 'back'
      ? 'back'
      : 'front';
  const visitedToday = state.streetVisitedToday ?? [];
  const supplyLimitReached = state.streetSupplyUses >= 2;
  const supplyLeft = Math.max(0, 2 - state.streetSupplyUses);
  const intelLimitReached = state.streetIntelUses >= 2;
  const informedToday = state.informedDays.includes(state.day);
  const hasCourierDiscount = hasToken(state, 'courier_receipt');
  const dampPaperSurcharge = hasEndlessEdict(state, 'damp_paper') ? 5 : 0;
  const weatherToday = getWeatherEffect(state.day);

  const returnToShopControl = (primary: boolean): ActionOption => ({
    id: 'return_to_shop',
    title: t('engine.action.returnToShop'),
    detail: '回柜台接单或落锁',
    primary,
    presentation: 'control',
    run: () => {
      state.dayTab = 'orders';
      state.streetZone = 'front';
      state.activeStreetShop = null;
      state.streetShopReply = null;
      state.selectedOrderId = null;
      state.dialogueStep = 0;
    }
  });

  // ===== Level 1：街道总览（仅展示各家独立店铺入口，绝不混放各铺买卖与对话） =====
  if (!activeShop) {
    const storefrontCards: ActionOption[] = [];

    if (zone === 'back') {
      const didTeahouse = visitedToday.includes('teahouse');
      const didBookstore = visitedToday.includes('bookstore');
      const didShrine = visitedToday.includes('shrine');
      const didAlley = visitedToday.includes('alley_search');
      const teahouseYinDrop = 1 + weatherToday.streetCalmBonusYin;
      const teahouseEcho = findPendingStreetEcho(state, 'teahouse');
      const lockedDocs = TOWN_INTEL_DOCS.filter(
        (d) => state.day >= d.minDay && !(state.unlockedIntelIds ?? []).includes(d.id)
      );
      const willUnlockDoc = lockedDocs.length > 0 && ((state.bookstoreVisitsTotal ?? 0) + 1) % 2 === 0;
      const bookstoreEcho = findPendingStreetEcho(state, 'bookstore');
      const shrineBadgeBonus = hasToken(state, 'ward_badge') ? 1 : 0;
      const shrineTotalYinDrop = 3 + weatherToday.streetCalmBonusYin + shrineBadgeBonus;
      const shrineEcho = findPendingStreetEcho(state, 'shrine');
      const alleyEcho = findPendingStreetEcho(state, 'alley');
      const hasRumorToday = Boolean(state.rumor && state.day === 4 && !state.calmDone);

      storefrontCards.push(
        {
          id: 'enter_shop_teahouse',
          title: getStreetShopOverlay('teahouse')?.shopName ?? STREET_SHOP_META.teahouse.shopName,
          detail: '推门入茶楼：可沏茶叙旧增人情降阴气，也可与老板娘免费搭话。',
          presentation: 'card',
          card: {
            kind: 'street_spot',
            tag: '清茶听风',
            client: '茶楼老板娘 · 叙旧听风',
            icon: 'teahouse',
            timeMeta: [{ text: '独立茶楼', tone: 'pts' }],
            stats: [
              { label: '人情', value: '+1', tone: 'pts' },
              { label: '阴气', value: `−${teahouseYinDrop}`, tone: 'gain' }
            ],
            statusStamp: didTeahouse
              ? '已叙茶'
              : teahouseEcho
                ? '因果回响'
                : weatherToday.streetCalmBonusYin > 0
                  ? '天象加成'
                  : undefined
          },
          run: () => openStreetShop(state, 'teahouse')
        },
        {
          id: 'enter_shop_bookstore',
          title: getStreetShopOverlay('bookstore')?.shopName ?? STREET_SHOP_META.bookstore.shopName,
          detail: '推门入书肆：可翻检旧县志赚功德解密档，也可向老学究免费讨教。',
          presentation: 'card',
          card: {
            kind: 'street_spot',
            tag: '古籍密档',
            client: willUnlockDoc ? '老学究 · 本次翻卷必得密档' : '老学究 · 淘古籍赚功德',
            icon: 'bookstore',
            timeMeta: [{ text: '独立书肆', tone: 'pts' }],
            stats: [
              { label: '功德', value: '+10', tone: 'pts' },
              { label: '阴气', value: '−1', tone: 'gain' }
            ],
            statusStamp: didBookstore ? '已翻卷' : bookstoreEcho ? '因果回响' : willUnlockDoc ? '密档' : undefined
          },
          run: () => openStreetShop(state, 'bookstore')
        },
        {
          id: 'enter_shop_shrine',
          title: getStreetShopOverlay('shrine')?.shopName ?? STREET_SHOP_META.shrine.shopName,
          detail: '踏入城隍古庙：可敬三炷清香强效压阴，也可与庙祝免费叙话。',
          presentation: 'card',
          card: {
            kind: 'street_spot',
            tag: '上香镇煞',
            client: state.helper.hired ? '镇西古庙 · 压阴静心并护伙计' : '镇西古庙 · 上香镇煞压阴气',
            icon: 'shrine',
            timeMeta: [{ text: '古庙殿堂', tone: 'pts' }],
            stats: [
              { label: '阴气', value: `−${shrineTotalYinDrop}`, tone: 'pts' },
              ...(state.helper.hired ? [{ label: '胆量', value: '+2', tone: 'gain' as const }] : [])
            ],
            statusStamp: didShrine
              ? '已上香'
              : shrineEcho
                ? '因果回响'
                : weatherToday.streetCalmBonusYin > 0
                  ? '天象加成'
                  : undefined
          },
          run: () => openStreetShop(state, 'shrine')
        },
        {
          id: 'enter_shop_alley',
          title: getStreetShopOverlay('alley')?.shopName ?? STREET_SHOP_META.alley.shopName,
          detail: hasRumorToday
            ? '去老槐巷口找阿杰：可巡查拾遗，也可递话压平镇群谣言。'
            : '去老槐巷口找阿杰：可免费巡查石牌坊奇遇，也可与阿杰闲聊镇情。',
          presentation: 'card',
          card: {
            kind: 'street_spot',
            tag: '深巷拾遗',
            client: hasRumorToday ? '阿杰 · 拾遗奇遇 · 可递话圆场' : '阿杰 · 每日免费深巷奇遇',
            icon: hasRumorToday ? 'rumor' : 'lantern',
            timeMeta: [{ text: '老槐坊口', tone: 'pts' }],
            stats: [
              { label: '拾遗', value: '免费', tone: 'gain' },
              ...(weatherToday.alleyBonusPts > 0
                ? [{ label: '雾迹', value: `+${weatherToday.alleyBonusPts}功德`, tone: 'pts' as const }]
                : [{ label: '奇遇', value: didAlley ? '已寻' : '可探', tone: 'pts' as const }])
            ],
            statusStamp: hasRumorToday
              ? '谣言待平'
              : didAlley
                ? '已寻毕'
                : alleyEcho
                  ? '因果回响'
                  : weatherToday.alleyBonusPts > 0
                    ? '雾天加成'
                    : undefined
          },
          run: () => openStreetShop(state, 'alley')
        },
        {
          id: 'street_go_front',
          title: '折返前街市集',
          detail: '杂货铺 · 林氏诊所 · 柳记裁缝',
          presentation: 'control',
          run: () => {
            state.streetZone = 'front';
            state.activeStreetShop = null;
            state.streetShopReply = null;
            state.message = '你沿着骑楼廊道走回前街市集。';
          }
        },
        returnToShopControl(true)
      );

      return storefrontCards;
    }

    // ===== 前街 · 独立商铺入口 =====
    const tailorEcho = findPendingStreetEcho(state, 'tailor');
    const smallCostM = Math.max(4, 10 - (hasCourierDiscount ? 3 : 0) + dampPaperSurcharge);
    const clinicCostM = Math.max(4, 18 - (hasCourierDiscount ? 3 : 0) + dampPaperSurcharge);

    storefrontCards.push(
      {
        id: 'enter_shop_grocery',
        title: getStreetShopOverlay('grocery')?.shopName ?? STREET_SHOP_META.grocery.shopName,
        detail: t('street.card.groceryDetail'),
        presentation: 'card',
        card: {
          kind: 'street_spot',
          tag: t('street.card.groceryTag'),
          client: t('street.card.groceryClient'),
          icon: 'supply',
          timeMeta: [{ text: t('street.card.supplyLeft', { left: supplyLeft }), tone: supplyLeft > 0 ? 'time' : 'warn' }],
          stats: [
            { label: t('card.statCashFrom'), value: `−${smallCostM}`, tone: 'cost' },
            { label: t('card.statPaper'), value: '+4/+10', tone: 'gain' }
          ],
          statusStamp: supplyLimitReached ? t('street.card.limitReached') : hasCourierDiscount ? t('street.card.courierDiscount') : undefined
        },
        run: () => openStreetShop(state, 'grocery')
      },
      {
        id: 'enter_shop_clinic',
        title: getStreetShopOverlay('clinic')?.shopName ?? STREET_SHOP_META.clinic.shopName,
        detail: t('street.card.clinicDetail'),
        presentation: 'card',
        card: {
          kind: 'street_spot',
          tag: t('street.card.clinicTag'),
          client: t('street.card.clinicClient'),
          icon: 'clinic',
          timeMeta: [{ text: t('street.card.supplyLeft', { left: supplyLeft }), tone: supplyLeft > 0 ? 'time' : 'warn' }],
          stats: [
            { label: t('card.statCash'), value: `−${clinicCostM}`, tone: 'cost' },
            { label: t('card.statPaper'), value: '+3', tone: 'gain' },
            { label: t('card.statYin'), value: '−1', tone: 'pts' }
          ],
          statusStamp: supplyLimitReached ? t('street.card.limitReached') : hasCourierDiscount ? t('street.card.courierDiscount') : undefined
        },
        run: () => openStreetShop(state, 'clinic')
      },
      {
        id: 'enter_shop_tailor',
        title: getStreetShopOverlay('tailor')?.shopName ?? STREET_SHOP_META.tailor.shopName,
        detail:
          state.day === 3
            ? t('street.card.tailorDetailStrip')
            : state.day >= GAMEPLAY_UNLOCK_DAYS.craftTalisman
              ? t('street.card.tailorDetailTalisman')
              : t('street.card.tailorDetailDefault'),
        primary: !informedToday && state.day <= 3,
        presentation: 'card',
        card: {
          kind: 'street_spot',
          tag: t('street.card.tailorTag'),
          client:
            state.day === 3
              ? t('street.card.tailorClientStrip')
              : state.day >= GAMEPLAY_UNLOCK_DAYS.craftTalisman
                ? t('street.card.tailorClientTalisman')
                : t('street.card.tailorClientDefault'),
          icon: 'tailor',
          timeMeta: [{ text: informedToday ? t('street.card.informed') : t('street.card.notInformed'), tone: informedToday ? 'time' : 'pts' }],
          stats: [
            { label: t('street.card.oldTaboo'), value: informedToday ? t('street.card.tabooKnown') : t('street.card.tabooCanAsk'), tone: 'pts' },
            ...(state.day === 3
              ? [{ label: t('street.card.prepLabel'), value: state.items.strip > 0 ? t('street.card.stripReady') : t('street.card.stripCanCut'), tone: 'gain' as const }]
              : state.day >= GAMEPLAY_UNLOCK_DAYS.craftTalisman
                ? [{ label: t('street.card.talismanLabel'), value: t('street.card.talismanCount', { n: state.items.talisman }), tone: 'gain' as const }]
                : [])
          ],
          statusStamp: informedToday ? t('street.card.askedStamp') : tailorEcho ? t('street.card.echoStamp') : undefined
        },
        run: () => openStreetShop(state, 'tailor')
      }
    );

    if (state.day >= GAMEPLAY_UNLOCK_DAYS.incenseRival) {
      const dirtyDone = Boolean(state.incenseDealToday);
      const canShift = state.handle > 0 || state.h >= 8;
      storefrontCards.push({
        id: 'enter_shop_incense',
        title: getStreetShopOverlay('incense')?.shopName ?? STREET_SHOP_META.incense.shopName,
        detail: t('street.card.incenseDetail'),
        presentation: 'card',
        card: {
          kind: 'street_spot',
          tag: t('street.card.incenseTag'),
          client: canShift ? t('street.card.incenseClientShift') : t('street.card.incenseClientDefault'),
          icon: 'wash',
          timeMeta: [{ text: dirtyDone ? t('street.card.incenseDone') : t('street.card.incenseRival'), tone: 'warn' }],
          stats: [
            { label: t('street.card.incenseDirtyLabel'), value: t('street.card.incenseDirtyVal'), tone: 'gain' },
            { label: t('street.card.incenseCostLabel'), value: t('street.card.incenseCostVal'), tone: 'warn' }
          ],
          statusStamp: dirtyDone ? t('street.card.incenseDone') : t('street.card.incenseGreyStamp')
        },
        run: () => openStreetShop(state, 'incense')
      });
    }

    const backUnvisited = 4 - visitedToday.length;
    if (backUnlocked) {
      storefrontCards.push({
        id: 'street_go_back',
        title: t('street.goBackTitle'),
        detail:
          state.rumor && state.day === 4 && !state.calmDone
            ? '阿杰在老槐巷 · 另有茶楼/书肆/香火堂'
            : `茶楼 · 书肆 · 香火堂 · 老槐巷（余 ${Math.max(0, backUnvisited)} 处）`,
        presentation: 'control',
        run: () => {
          state.streetZone = 'back';
          state.activeStreetShop = null;
          state.streetShopReply = null;
          state.message = '你穿过骑楼拱廊，步入烟火深处的后街旧坊。';
        }
      });
    }
    storefrontCards.push(returnToShopControl(true));
    return storefrontCards;
  }

  // ===== Level 2：独立店铺内部（只展示本店买卖/正事 + 本店老板搭话 + 走出店铺回街） =====
  const meta = STREET_SHOP_META[activeShop];
  const shopBusinessMoves: ActionOption[] = [];
  const markVisited = (key: string) => {
    state.streetVisitedToday ??= [];
    if (!state.streetVisitedToday.includes(key)) state.streetVisitedToday.push(key);
  };

  if (activeShop === 'grocery' || activeShop === 'clinic') {
    const supplies = STREET_SUPPLIES.filter((sup) =>
      activeShop === 'clinic' ? sup.id === 'supply_lin_clean' : sup.id !== 'supply_lin_clean'
    );
    for (const rawSup of supplies) {
      const sup = localizeStreetSupply(rawSup);
      const isClinic = sup.id === 'supply_lin_clean';
      const actualCostM = Math.max(4, sup.costM - (hasCourierDiscount ? 3 : 0) + dampPaperSurcharge);
      shopBusinessMoves.push({
        id: sup.id,
        title: sup.title,
        detail:
          hasCourierDiscount || dampPaperSurcharge > 0
            ? `工时 −${sup.costAp} · 现金 −${actualCostM}${hasCourierDiscount ? '（回执−3）' : ''}${dampPaperSurcharge ? '（纸贵+5）' : ''} · 纸料 +${sup.gainS}${sup.dropYin ? ` · 阴气 −${sup.dropYin}` : ''}`
            : sup.detail,
        reason: supplyLimitReached
          ? '今日进货已达 2 次上限'
          : costReason(state, sup.costAp, 0, actualCostM),
        run: () => {
          state.ap -= sup.costAp;
          state.m -= actualCostM;
          state.s += sup.gainS;
          if (sup.dropYin > 0) state.h = Math.max(0, state.h - sup.dropYin);
          state.streetSupplyUses += 1;
          if (isClinic) markCharacterMet(state, 'doctor_lin');
          note(
            state,
            `在${sup.vendor}补了货（花 ${actualCostM} 现${hasCourierDiscount ? '，四四四回执立减 3' : ''}）：纸料 +${sup.gainS}${sup.dropYin ? `，阴气 −${sup.dropYin}` : ''}。`
          );
          setShopActionReply(state, activeShop, sup.id);
        }
      });
    }
  } else if (activeShop === 'tailor') {
    const nightOrder = getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    const sealedTongueCostF = hasEndlessEdict(state, 'sealed_tongue') ? 1 : 0;
    shopBusinessMoves.push({
      id: 'inquire_liu',
      title: '打听今夜旧忌',
      detail:
        sealedTongueCostF > 0
          ? '工时 −1 · 人情 −1（闭口禁言律令）· 向柳裁缝打听今夜旧忌'
          : '工时 −1 · 向柳裁缝打听今夜旧忌',
      primary: !informedToday,
      reason: informedToday
        ? '今天已打听清楚'
        : intelLimitReached
          ? '今日打听已达上限'
          : sealedTongueCostF > 0 && state.f < sealedTongueCostF
            ? '人情不足（闭口禁言律令需 1 人情）'
            : costReason(state, 1),
      run: () => {
        state.ap -= 1;
        if (sealedTongueCostF > 0) state.f = Math.max(0, state.f - sealedTongueCostF);
        state.streetIntelUses += 1;
        state.informedDays.push(state.day);
        if (state.day === 5) state.d6Previewed = true;
        note(
          state,
          `柳裁缝点破了今夜诡异忌讳：「${nightOrder.taboo}」${sealedTongueCostF > 0 ? '（闭口禁言律令额外耗 1 人情）' : ''}`
        );
        setShopActionReply(state, 'tailor', 'inquire_liu');
        tryTriggerStreetEcho(state, 'tailor');
      }
    });

    if (state.day === 3) {
      shopBusinessMoves.push({
        id: 'prepare_strip',
        title: '裁一条窄纸带',
        detail: '工时 −1 · 纸料 −1 · 裁一条朱砂窄纸带备用',
        primary: informedToday && state.items.strip === 0,
        reason:
          state.items.strip > 0
            ? '已备好窄纸带'
            : !informedToday
              ? '先向柳裁缝打听怎么备料'
              : costReason(state, 1, 1),
        run: () => {
          state.ap -= 1;
          state.s -= 1;
          state.items.strip += 1;
          note(state, '窄纸带折好，夹进了夜里那本账。');
          setShopActionReply(state, 'tailor', 'prepare_strip');
        }
      });
    } else if (state.day >= GAMEPLAY_UNLOCK_DAYS.craftTalisman) {
      const hasTrim = hasSkill(state, 'craft_trim');
      const talismanCap = hasTrim ? 5 : 3;
      const talismanPaperCost = hasTrim ? 0 : 1;
      shopBusinessMoves.push({
        id: 'craft_talisman',
        title: hasTrim ? '预折安神纸符 · 巧裁免料' : '预折安神纸符',
        detail: hasTrim
          ? `工时 −1 · 免耗纸料 · 局面 −2（现有 ×${state.items.talisman}/${talismanCap}）`
          : `工时 −1 · 纸料 −1 · 局面 −2（现有 ×${state.items.talisman}/${talismanCap}）`,
        reason:
          state.items.talisman >= talismanCap
            ? `手头已备足 ${talismanCap} 张纸符`
            : costReason(state, 1, talismanPaperCost),
        run: () => {
          state.ap -= 1;
          state.s -= talismanPaperCost;
          state.items.talisman += 1;
          note(
            state,
            hasTrim
              ? '巧用边角料折好一张朱砂安神纸符（免耗纸料），留着夜里压局面用。'
              : '提前折好一张朱砂安神纸符，留着夜里压局面用。'
          );
          setShopActionReply(state, 'tailor', 'craft_talisman');
          tryTriggerStreetEcho(state, 'tailor');
        }
      });
    }
  } else if (activeShop === 'incense' && state.day >= GAMEPLAY_UNLOCK_DAYS.incenseRival) {
    const dirtyDone = Boolean(state.incenseDealToday);
    shopBusinessMoves.push({
      id: 'incense_dirty_supply',
      title: '收低价脏纸料',
      detail: '工时 −1 · 现金 −8 · 纸料 +6 · 阴气 +2',
      danger: '王老三兜售的是发潮带阴灰的低价次料：虽只花 8 现得 6 料，但阴气 +2。确认进这批脏料？',
      reason: dirtyDone
        ? '今日已和对门香火店打过交道'
        : supplyLimitReached
          ? '今日进货已达 2 次上限'
          : costReason(state, 1, 0, 8),
      run: () => {
        state.ap -= 1;
        state.m -= 8;
        state.s += 6;
        state.h += 2;
        state.streetSupplyUses += 1;
        state.incenseDealToday = true;
        markCharacterMet(state, 'incense_rival');
        note(
          state,
          '【对门香火店】你趁着没人低价收了王老三一捆受潮脏纸料（现 −8，纸料 +6，阴气 +2）。'
        );
        setShopActionReply(state, 'incense', 'incense_dirty_supply');
      }
    });

    if (state.handle > 0 || state.h >= 8) {
      const canShiftHandle = state.handle > 0;
      shopBusinessMoves.push({
        id: 'incense_shift_heat',
        title: canShiftHandle ? '花钱转嫁暗债把柄' : '借炉分摊铺内阴气',
        detail: canShiftHandle
          ? '工时 −1 · 现金 −14 · 把柄 −1 · 信任 −1'
          : '工时 −1 · 现金 −14 · 阴气 −2 · 信任 −1',
        danger: canShiftHandle
          ? '花 14 现金让对门香火店替你扛下 1 笔把柄，但王老三嘴碎记仇，会令镇民信任 −1 且次日暗中抬价抢客。确认交易？'
          : '花 14 现金借对门香火店炉火分摊铺中阴气 −2，但会令镇民信任 −1 且王老三次日记恨。确认交易？',
        reason: dirtyDone ? '今日已和对门香火店打过交道' : costReason(state, 1, 0, 14),
        run: () => {
          state.ap -= 1;
          state.m -= 14;
          state.ty = Math.max(0, state.ty - 1);
          state.incenseDealToday = true;
          state.incenseRivalGrudge = true;
          markCharacterMet(state, 'incense_rival');
          if (canShiftHandle) {
            state.handle = Math.max(0, state.handle - 1);
            note(
              state,
              '【对门香火店】你塞了 14 块现钱请王老三替你扛下一笔暗债把柄（把柄 −1，信任 −1），他收钱时眼神却阴测测的。'
            );
          } else {
            state.h = Math.max(0, state.h - 2);
            note(
              state,
              '【对门香火店】你花 14 块借王老三大香炉分摊了铺里阴气（阴气 −2，信任 −1），但他转头就在街口嘀咕你铺子生意不顺。'
            );
          }
          setShopActionReply(state, 'incense', 'incense_shift_heat');
        }
      });
    }
  } else if (activeShop === 'teahouse') {
    const didTeahouse = visitedToday.includes('teahouse');
    const teahouseYinDrop = 1 + weatherToday.streetCalmBonusYin;
    shopBusinessMoves.push({
      id: 'explore_teahouse',
      title: '沏茶听街坊闲谈',
      detail:
        weatherToday.streetCalmBonusYin > 0
          ? `工时 −1 · 现金 −6 · 人情 +1 · 信任 +1 · 阴气 −${teahouseYinDrop}`
          : '工时 −1 · 现金 −6 · 人情 +1 · 信任 +1 · 阴气 −1',
      reason: didTeahouse ? '今日已在茶楼坐过一回' : costReason(state, 1, 0, 6),
      run: () => {
        state.ap -= 1;
        state.m -= 6;
        state.f += 1;
        state.ty += 1;
        state.h = Math.max(0, state.h - teahouseYinDrop);
        markVisited('teahouse');
        const rumor = TEAHOUSE_GOSSIPS[(state.day - 1) % TEAHOUSE_GOSSIPS.length];
        note(
          state,
          `你在德昌茶楼沏茶叙旧（人情 +1，信任 +1，阴气 −${teahouseYinDrop}${weatherToday.streetCalmBonusYin > 0 ? `，含天象·${weatherToday.label}` : ''}）。${rumor}`
        );
        setShopActionReply(state, 'teahouse', 'explore_teahouse');
        tryTriggerStreetEcho(state, 'teahouse');
      }
    });
  } else if (activeShop === 'bookstore') {
    const didBookstore = visitedToday.includes('bookstore');
    const lockedDocs = TOWN_INTEL_DOCS.filter(
      (d) => state.day >= d.minDay && !(state.unlockedIntelIds ?? []).includes(d.id)
    );
    const willUnlockDoc = lockedDocs.length > 0 && ((state.bookstoreVisitsTotal ?? 0) + 1) % 2 === 0;
    shopBusinessMoves.push({
      id: 'explore_bookstore',
      title: '翻检旧县志残卷',
      detail: willUnlockDoc
        ? '工时 −1 · 现金 −8 · 功德 +10 · 阴气 −1 · 必得 1 份密档'
        : '工时 −1 · 现金 −8 · 功德 +10 · 阴气 −1',
      reason: didBookstore ? '今日已翻检过书肆残卷' : costReason(state, 1, 0, 8),
      run: () => {
        state.ap -= 1;
        state.m -= 8;
        state.pts += 10;
        state.h = Math.max(0, state.h - 1);
        state.bookstoreVisitsTotal = (state.bookstoreVisitsTotal ?? 0) + 1;
        markVisited('bookstore');
        markCharacterMet(state, 'old_scholar');

        const remainingDocs = TOWN_INTEL_DOCS.filter(
          (d) => state.day >= d.minDay && !(state.unlockedIntelIds ?? []).includes(d.id)
        );
        if (remainingDocs.length > 0 && state.bookstoreVisitsTotal % 2 === 0) {
          const unlocked = remainingDocs[0];
          state.unlockedIntelIds ??= [];
          state.unlockedIntelIds.push(unlocked.id);
          note(
            state,
            `你在墨香书肆淘出孤本残页（功德 +10，阴气 −1），并意外免费破译小镇密档《${unlocked.title}》！`
          );
        } else if (remainingDocs.length === 0 && state.bookstoreVisitsTotal % 2 === 0) {
          state.pts += 4;
          note(state, '墨香书肆的老学究见你识货，另赠一笔考据赏金（功德 +14，阴气 −1）。');
        } else {
          note(state, '你在墨香书肆翻阅民国旧县志，记下几段镇界掌故（功德 +10，阴气 −1）。');
        }
        setShopActionReply(state, 'bookstore', 'explore_bookstore');
        tryTriggerStreetEcho(state, 'bookstore');
        syncCodexMilestones(state);
      }
    });
  } else if (activeShop === 'shrine') {
    const didShrine = visitedToday.includes('shrine');
    const shrineBadgeBonus = hasToken(state, 'ward_badge') ? 1 : 0;
    const shrineTotalYinDrop = 3 + weatherToday.streetCalmBonusYin + shrineBadgeBonus;
    shopBusinessMoves.push({
      id: 'explore_shrine',
      title: '敬三炷清香压煞',
      detail: state.helper.hired
        ? `工时 −1 · 现金 −10 · 阴气 −${shrineTotalYinDrop} · 小栓胆量 +2`
        : `工时 −1 · 现金 −10 · 阴气 −${shrineTotalYinDrop}`,
      reason: didShrine ? '今日已敬过香火' : costReason(state, 1, 0, 10),
      run: () => {
        state.ap -= 1;
        state.m -= 10;
        state.h = Math.max(0, state.h - shrineTotalYinDrop);
        if (state.helper.hired) {
          state.helper.nerve = Math.min(10, state.helper.nerve + 2);
        }
        if (state.uneasy) {
          state.uneasyCleanDays += 1;
        }
        markVisited('shrine');
        note(
          state,
          `你在城隍香火堂虔诚敬上三炷清香：阴气 −${shrineTotalYinDrop}${weatherToday.streetCalmBonusYin > 0 ? `（含天象·${weatherToday.label} −1）` : ''}${shrineBadgeBonus > 0 ? '（三号病房通行牌额外 −1）' : ''}${state.helper.hired ? '，顺带替小栓求得平安符（胆量 +2）' : ''}。`
        );
        setShopActionReply(state, 'shrine', 'explore_shrine');
        tryTriggerStreetEcho(state, 'shrine');
      }
    });
  } else if (activeShop === 'alley') {
    const didAlley = visitedToday.includes('alley_search');
    const todayFind = ALLEY_FINDS[(state.day - 1) % ALLEY_FINDS.length];
    shopBusinessMoves.push({
      id: 'explore_alley',
      title: '石牌坊巡查拾遗',
      detail:
        weatherToday.alleyBonusPts > 0
          ? `工时 −1 · 免费 · 雾天额外功德 +${weatherToday.alleyBonusPts}`
          : '工时 −1 · 免费 · 每日偶得不同收获',
      reason: didAlley ? '今日已巡查过老槐巷口' : costReason(state, 1),
      run: () => {
        state.ap -= 1;
        markVisited('alley_search');
        if (todayFind.rewardKind === 'paper') {
          state.s += todayFind.amount;
        } else if (todayFind.rewardKind === 'cash') {
          state.m += todayFind.amount;
        } else if (todayFind.rewardKind === 'talisman') {
          state.items.talisman += todayFind.amount;
        } else {
          state.pts += todayFind.amount;
        }
        if (weatherToday.alleyBonusPts > 0) {
          state.pts += weatherToday.alleyBonusPts;
        }
        note(
          state,
          `【老槐巷拾遗】${todayFind.narrative}${weatherToday.alleyBonusPts > 0 ? `（天象·${weatherToday.label}显露旧雾印记，额外功德 +${weatherToday.alleyBonusPts}！）` : ''}`
        );
        setShopActionReply(state, 'alley', 'explore_alley');
        tryTriggerStreetEcho(state, 'alley');
        syncCodexMilestones(state);
      }
    });

    if (state.rumor && state.day === 4) {
      shopBusinessMoves.push({
        id: 'calm_rumor',
        title: '镇群里递话圆场',
        detail: '工时 −1 · 现金 −8 · 镇民信任 +1',
        reason: state.calmDone ? '今天已经圆过场' : costReason(state, 1, 0, 8),
        run: () => {
          state.ap -= 1;
          state.m -= 8;
          state.ty += 1;
          state.calmDone = true;
          markCharacterMet(state, 'ajie_day');
          note(state, '阿杰在镇群里接了句圆场话，街坊对铺子松了点口风。');
          setShopActionReply(state, 'alley', 'calm_rumor');
        }
      });
    }
  }

  const chatDone = state.streetChatDoneToday ?? [];
  const shopOv = getStreetShopOverlay(activeShop);
  const useLateChatReply = (shopId: StreetShopId, topicId: string, day: number): boolean => {
    if (shopId === 'grocery' && topicId === 'abacus') return day >= 5;
    if (shopId === 'clinic' && topicId === 'former') return day >= 4;
    if (shopId === 'tailor' && topicId === 'red_thread') return day >= 8;
    if (shopId === 'bookstore' && topicId === 'ledger_lore') return day >= 6;
    if (shopId === 'alley' && topicId === 'camera') return day >= 3;
    return false;
  };
  const chatMoves: ActionOption[] = meta.chatTopics.map((topic) => {
    const chatKey = `${activeShop}:${topic.id}`;
    const asked = chatDone.includes(chatKey);
    const chatOv = shopOv?.chats?.[topic.id];
    const rawDetail = chatOv?.buttonDetail ?? topic.buttonDetail;
    const baseTopicHint = rawDetail.replace(/\s*·\s*(?:免工时|免工時|Free|無料|무료)/i, '').trim();
    return {
      id: `chat_street_${activeShop}_${topic.id}`,
      title: chatOv?.buttonTitle ?? topic.buttonTitle,
      detail: asked ? `${baseTopicHint} · ${t('street.replayHint')}` : rawDetail,
      badge: asked ? t('street.chattedBadge') : undefined,
      visited: asked,
      run: () => {
        state.streetChatDoneToday ??= [];
        if (!state.streetChatDoneToday.includes(chatKey)) {
          state.streetChatDoneToday.push(chatKey);
        }
        const ans = topic.reply(state);
        const ovReply = chatOv
          ? useLateChatReply(activeShop, topic.id, state.day) && chatOv.replyLate
            ? chatOv.replyLate
            : chatOv.reply
          : null;
        state.streetShopReply = {
          shopId: activeShop,
          topicId: topic.id,
          playerLine: chatOv?.playerLine ?? topic.playerLine,
          cue: ovReply?.cue ?? ans.cue,
          line: ovReply?.line ?? ans.line,
          mood: ans.mood,
          eerie: ans.eerie,
          seq: nextStreetSeq(state)
        };
        state.message = '';
      }
    };
  });

  const controls: ActionOption[] = [
    {
      id: 'leave_street_shop',
      title: shopOv ? t('engine.action.leaveStreetShop') : `走出${meta.shopName}`,
      detail: meta.zone === 'back' ? '返回深街旧坊 · 逛其他店铺' : '返回前街骑楼 · 逛其他店铺',
      primary: true,
      presentation: 'control',
      run: () => leaveStreetShop(state)
    },
    returnToShopControl(false)
  ];

  return [...shopBusinessMoves, ...chatMoves, ...controls];
}
