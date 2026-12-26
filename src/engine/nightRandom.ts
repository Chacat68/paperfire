import {
  POPULAR_NIGHT_ORDERS,
  buildTonightNightOrders,
  getNightOrderById,
  getScheduledNightOrder,
  getScheduledTrapOrder,
  getScheduledViralNightOrder
} from '../data/night';
import type {
  DayOrderDef,
  GameState,
  NightAtmosphereKind,
  NightOrderDef,
  NightRandomEvent
} from '../data/types';
import { isEndlessPeakDay, isEndlessViralDay } from './endless';
import { note } from './state';
import { computeSystemLevel } from './systemEngine';

/** 计算活人委托的任务期限（天数）：1=当日内，2=2日内，3=3日内 */
export function getDayOrderDueDays(
  order: DayOrderDef,
  currentDay: number,
  maxDay: number,
  endless?: boolean
): number {
  let raw = order.dueDays;
  if (raw === undefined) {
    if (order.reliefOnly || order.dayToNight || order.fixedDay === 15 || order.apCost <= 1) {
      raw = 1;
    } else if (order.apCost >= 3) {
      raw = 3;
    } else {
      raw = 2;
    }
  }
  const clamped = Math.max(1, Math.min(3, raw));
  // 开放回合制（非短局体验模式）无 15 日硬上限，工期不再在第 15 日被强制截断
  if (endless || maxDay > 5) return clamped;
  return Math.max(1, Math.min(clamped, maxDay - currentDay + 1));
}

/** 计算夜单的宽限晚数：顶格/被盯/日接夜交/D15终审必须今夜即办，其余常规与奇客单可宽限至 2 晚内 */
export function getNightOrderDueDays(
  order: NightOrderDef,
  currentDay: number,
  maxDay: number,
  endless?: boolean
): number {
  const isShortCapped = !endless && maxDay <= 5;
  if (
    order.peak ||
    order.watched ||
    order.promisedKey ||
    order.id === 'n15_final_ledger' ||
    order.turns === 3 ||
    (isShortCapped && currentDay >= maxDay)
  ) {
    return 1;
  }
  const raw = order.dueDays ?? 2;
  const clamped = Math.max(1, Math.min(2, raw));
  if (!isShortCapped) return clamped;
  return Math.max(1, Math.min(clamped, maxDay - currentDay + 1));
}

interface QuietEventSpec {
  id: string;
  title: string;
  detail: string;
  apply: (state: GameState) => void;
}

const QUIET_NIGHT_EVENTS: QuietEventSpec[] = [
  {
    id: 'quiet_candle_bloom',
    title: '灯芯结花 · 静夜安神',
    detail: '今夜门外雾平风静，并无新诡叩门。柜台平安烛忽结一朵暖红灯花（阴气 −2）。',
    apply: (s) => {
      s.h = Math.max(0, s.h - 2);
    }
  },
  {
    id: 'quiet_boy_paper',
    title: '纸马童理料 · 静夜添纸',
    detail: '今夜老街无诡敲门，纸马童趁静从暗格替你理出两刀未受潮的上好宣纸（纸料 +2）。',
    apply: (s) => {
      s.s += 2;
    }
  },
  {
    id: 'quiet_fog_trace',
    title: '静夜听风 · 记雾入账',
    detail: '子夜无事，你听更夫梆声录下老街雾潮时刻，阿契记作巡夜功劳（功德 +8）。',
    apply: (s) => {
      s.pts += 8;
    }
  },
  {
    id: 'quiet_calm_rest',
    title: '双灯无惊 · 平安度夜',
    detail: '更鼓远去，门外青雾里始终未见黑影停步。趁这难得静夜整备待办或早早安歇（阴气 −1）。',
    apply: (s) => {
      s.h = Math.max(0, s.h - 1);
    }
  }
];

const ACTIVE_MIDNIGHT_EVENTS: QuietEventSpec[] = [
  {
    id: 'omen_stray_charm',
    title: '门缝遗符',
    detail: '落锁不久，门缝下悄然滑进一张旧朱砂安神纸符，不知是哪位受过恩惠的旧客暗中相赠（安神纸符 +1）。',
    apply: (s) => {
      s.items.talisman += 1;
    }
  },
  {
    id: 'omen_watchman_tip',
    title: '远巷更夫报信',
    detail: '三更梆声掠过檐角，隐约听见老更夫压低嗓音念出今夜忌讳（已自动核实今夜禁忌）。',
    apply: (s) => {
      if (!s.informedDays.includes(s.day)) {
        s.informedDays.push(s.day);
      }
    }
  },
  {
    id: 'omen_cold_gust',
    title: '穿堂阴风 · 险中加赏',
    detail: '子时阴风卷过门楣，阿契追加一笔子夜守灯险赏（功德 +6 · 阴气 +1）。',
    apply: (s) => {
      s.pts += 6;
      s.h += 1;
    }
  },
  {
    id: 'omen_tea_warmth',
    title: '香炉余温 · 净案护心',
    detail: '白日香灰余温未散，门楣双红灯格外安稳（阴气 −1 · 功德 +4）。',
    apply: (s) => {
      s.h = Math.max(0, s.h - 1);
      s.pts += 4;
    }
  }
];

function isFixedMilestoneNight(state: GameState, isMaxLevel: boolean): boolean {
  if (state.endless) {
    if (isEndlessPeakDay(state.day) || isEndlessViralDay(state.day)) return true;
    if (state.endlessEdicts?.includes('double_trap')) return true;
    return false;
  }
  const d = state.day;
  // 满阶 Lv.12 且尚未完成终审之夜（D15+）：强制开启终审里程碑夜
  if (isMaxLevel && !state.finalAuditDone && d >= 15) {
    return true;
  }
  // D16+ 未满阶自由守铺日：按自由常规夜概率抽取静夜/独客/多客
  if (d > 15) {
    return false;
  }
  if (d === 1 || d === 3 || d === 5 || d === 6 || d === 10 || d === 13 || d === 15) return true;
  if (d === 2 && state.promiseWu) return true;
  if (d === 4 && state.h >= 12) return true;
  if (d === 8 && state.log.some((entry) => entry.includes('异闻奇客夜开启'))) return true;
  return false;
}

function pickRandomViralCandidate(state: GameState, roll: number): string | null {
  const scheduled = getScheduledViralNightOrder(state.day);
  if (scheduled && !state.tokens.some((t) => t.id === scheduled.tokenReward?.id)) {
    return scheduled.id;
  }
  if (state.day < 2) return null;
  const pool = Object.values(POPULAR_NIGHT_ORDERS).filter(
    (o) =>
      o.day <= state.day + 2 &&
      !state.tokens.some((t) => t.id === o.tokenReward?.id) &&
      !(state.pendingNightOrders ?? []).some((p) => p.orderId === o.id)
  );
  if (pool.length === 0) return scheduled?.id ?? null;
  const idx = Math.floor(roll * pool.length) % pool.length;
  return pool[idx].id;
}

export interface RolledNightPlan {
  atmosphere: NightAtmosphereKind;
  orders: string[];
  event: NightRandomEvent | null;
}

/**
 * 夜间概率随机事件生成器：
 * - 主线关键大夜（D1/D3/D5/D6/D10/D13/D15、D2 吴支书承诺、D4 高阴被盯、无尽大煞/奇客/双诡夜）保持稳妥结构；
 * - 其余常规自由夜按阴气动态概率在「平安静夜 / 单客偶访 / 多客叩门」间随机抽取，并偶发子夜微奇遇；
 * - 玩家已接下暂缓履约的跨日夜单（pendingNightOrders）始终置顶出现在今晚夜账中。
 */
export function rollTonightNightPlan(
  state: GameState,
  rollOverride?: number
): RolledNightPlan {
  const r = rollOverride !== undefined ? Math.max(0, Math.min(0.9999, rollOverride)) : Math.random();
  const r2 = rollOverride !== undefined ? (r * 7.31 + 0.13) % 1 : Math.random();
  const r3 = rollOverride !== undefined ? (r * 13.17 + 0.29) % 1 : Math.random();

  const pendingIds = (state.pendingNightOrders ?? [])
    .map((p) => p.orderId)
    .filter((id) => Boolean(getNightOrderById(id)));
  const isMaxLevel = computeSystemLevel(state).isMax;
  const schedOpts = { endless: Boolean(state.endless), isMaxLevel };
  const needsEarlyFinalAudit =
    !state.endless && state.maxDay > 5 && isMaxLevel && !state.finalAuditDone && state.day < 15;

  const mergePending = (list: string[]): string[] => {
    const out = [...pendingIds];
    for (const id of list) {
      if (!out.includes(id)) out.push(id);
    }
    if (needsEarlyFinalAudit && !out.includes('n15_final_ledger')) {
      out.push('n15_final_ledger');
    }
    return out;
  };

  // 1. 主线关键大夜 / 无尽特殊夜
  if (isFixedMilestoneNight(state, isMaxLevel)) {
    const base = buildTonightNightOrders(state.day, state.h, state.endlessEdicts ?? [], schedOpts);
    return {
      atmosphere: 'scheduled',
      orders: mergePending(base),
      event: null
    };
  }

  // 2. 常规自由夜：动态概率（阴气越低越易迎来平安静夜，阴气高则诡客更密集）
  const pQuiet = state.h >= 12 ? 0 : state.h <= 5 ? 0.34 : state.h >= 9 ? 0.15 : 0.26;
  const pSingle = 0.34;

  if (r < pQuiet) {
    // 平安静夜：无新诡叩门 + 1 条静夜小奇遇
    const spec = QUIET_NIGHT_EVENTS[Math.floor(r2 * QUIET_NIGHT_EVENTS.length) % QUIET_NIGHT_EVENTS.length];
    spec.apply(state);
    const ev: NightRandomEvent = {
      id: spec.id,
      title: spec.title,
      detail: spec.detail,
      kind: 'quiet'
    };
    note(state, `【子夜奇遇 · ${ev.title}】${ev.detail}`);
    return {
      atmosphere: 'quiet',
      orders: mergePending([]),
      event: ev
    };
  }

  if (r < pQuiet + pSingle) {
    // 单客偶访：只来 1 位随机夜客（正单 / 惊喜异闻奇客 / 独行诱杀诡）
    const scheduledMain = getScheduledNightOrder(state.day, state.h, schedOpts);
    const trap = getScheduledTrapOrder(state.day, schedOpts);
    const viralId = pickRandomViralCandidate(state, r3);

    let chosenId = scheduledMain.id;
    if (r2 >= 0.76) {
      chosenId = trap.id;
    } else if (r2 >= 0.48 && viralId) {
      chosenId = viralId;
    }

    let ev: NightRandomEvent | null = null;
    if (r3 < 0.42) {
      const spec = ACTIVE_MIDNIGHT_EVENTS[Math.floor(r2 * 10) % ACTIVE_MIDNIGHT_EVENTS.length];
      spec.apply(state);
      ev = {
        id: spec.id,
        title: spec.title,
        detail: spec.detail,
        kind: spec.id === 'omen_cold_gust' ? 'omen' : 'boon'
      };
      note(state, `【子夜微兆 · ${ev.title}】${ev.detail}`);
    }

    return {
      atmosphere: 'single',
      orders: mergePending([chosenId]),
      event: ev
    };
  }

  // 多客叩门：真假并至（并有机会偶发惊喜异闻奇客 + 子夜微兆）
  const base = buildTonightNightOrders(state.day, state.h, state.endlessEdicts ?? [], schedOpts);
  const hasViralAlready = base.some((id) => Boolean(getNightOrderById(id)?.specialViral));
  if (!hasViralAlready && state.day >= 4 && r2 < 0.38) {
    const surpriseViral = pickRandomViralCandidate(state, r3);
    if (surpriseViral && !base.includes(surpriseViral)) {
      base.push(surpriseViral);
    }
  }

  let ev: NightRandomEvent | null = null;
  if (r3 < 0.55) {
    const spec = ACTIVE_MIDNIGHT_EVENTS[Math.floor(r2 * 10) % ACTIVE_MIDNIGHT_EVENTS.length];
    spec.apply(state);
    ev = {
      id: spec.id,
      title: spec.title,
      detail: spec.detail,
      kind: spec.id === 'omen_cold_gust' ? 'omen' : 'boon'
    };
    note(state, `【子夜微兆 · ${ev.title}】${ev.detail}`);
  }

  return {
    atmosphere: 'mixed',
    orders: mergePending(base),
    event: ev
  };
}
