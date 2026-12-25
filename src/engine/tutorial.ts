import type { GameState } from '../data/types';

export interface DayOneGuideTip {
  step: number;
  total: number;
  badge: string;
  text: string;
  highlightSelector?: string;
}

export function dismissTutorial(state: GameState): void {
  state.tutorialDismissed = true;
}

export function getDayOneGuideTip(state: GameState): DayOneGuideTip | null {
  if (state.day !== 1 || state.tutorialDismissed) return null;
  if (state.phase === 'end' || state.phase === 'bad_end') return null;

  const total = 5;

  if (state.phase === 'day') {
    const hasDoneOrder = state.completedOrders.length > 0;
    const informed = state.informedDays.includes(1);

    if (!hasDoneOrder) {
      if (state.dayTab === 'street') {
        return {
          step: 1,
          total,
          badge: '开铺指引 1/5',
          text: '可先点「返回纸扎铺 (G)」接下第 1 笔活人纸扎单赚现钱与功德，或先向柳裁缝打听今夜禁忌。',
          highlightSelector: '[data-action="inquire_liu"], [data-action="open_street_shop:tailor"], [data-action="return_to_shop"]'
        };
      }
      if (state.selectedOrderId) {
        const listened = state.listenedOrderIds.includes(state.selectedOrderId);
        return listened
          ? {
              step: 1,
              total,
              badge: '开铺指引 1/5',
              text: '已听清街坊要求：择一项工艺交付（标准稳妥，精工可额外降阴气与加功德）。',
              highlightSelector: '#normal-actions .move.main:not(:disabled)'
            }
          : {
              step: 1,
              total,
              badge: '开铺指引 1/5',
              text: '点击人物身侧气泡或按 1 听完来意，再决定接单工艺或退回柜台。',
              highlightSelector: '#speech-bubble'
            };
      }
      return {
        step: 1,
        total,
        badge: '开铺指引 1/5',
        text: '先点选左侧任意一张活人委托卡（或按 1），听完来意再接单攒现钱与功德。',
        highlightSelector: '.card-hand .order-card:not(:disabled)'
      };
    }

    if (!informed) {
      if (state.dayTab === 'street') {
        return {
          step: 2,
          total,
          badge: '开铺指引 2/5',
          text: '点击「柳记裁缝铺」向柳裁缝打听今夜禁忌，问清破绽后再回铺面落锁入夜。',
          highlightSelector: '[data-action="inquire_liu"], [data-action="open_street_shop:tailor"]'
        };
      }
      return {
        step: 2,
        total,
        badge: '开铺指引 2/5',
        text: '首单已办妥！点击画面中央木门「推门外出街巷」（或按 G 键），去柳记裁缝铺问清今夜禁忌。',
        highlightSelector: '[data-action="open_street"]'
      };
    }

    if (state.dayTab === 'street') {
      return {
        step: 2,
        total,
        badge: '开铺指引 2/5',
        text: '今夜禁忌已探明！按 G 或点右侧「返回纸扎铺」，准备落锁翻开夜账。',
        highlightSelector: '[data-action="return_to_shop"]'
      };
    }
    return {
      step: 2,
      total,
      badge: '开铺指引 2/5',
      text: '禁忌已记入账本。可趁余下工时再接一单，或点右侧「落锁入夜」开启诡异营业。',
      highlightSelector: '[data-action="night"]'
    };
  }

  if (state.phase === 'board') {
    return {
      step: 3,
      total,
      badge: '开铺指引 3/5',
      text: '门外叩门声不止一处，有人或许意不在买纸活——逐张点卡听清来意，听出破绽果断拒接奖 +6 功德，守规来客再开门履约。',
      highlightSelector: state.selectedNightOrderId ? undefined : '.card-hand .order-card:not(:disabled)'
    };
  }

  if (state.phase === 'site') {
    return {
      step: 4,
      total,
      badge: '开铺指引 4/5',
      text: '夜履约现场：先按规矩将顶栏「局面」压至 0，最后执行交付动作即可收酬领赏。',
      highlightSelector: '#normal-actions .move:not(:disabled)'
    };
  }

  // settle
  if (!state.settleChoreDone) {
    return {
      step: 5,
      total,
      badge: '开铺指引 5/5',
      text:
        state.ration <= 0
          ? '【口粮告急】先按 S 打开阿契换取生存口粮，再从左侧选定 1 项收尾铺务！'
          : '每日收尾：先从左侧选定 1 项「铺务整理」决策，再点「迎接明日天明」（天亮耗 1 份口粮，按 S 可换粮）。',
      highlightSelector:
        state.ration <= 0 ? '#sys-mascot' : '.card-hand .order-card:not(:disabled)'
    };
  }

  return {
    step: 5,
    total,
    badge: '开铺指引 5/5',
    text: '铺务已定！点击右侧「迎接明日天明」签核存活，开启第 2 日营业。',
    highlightSelector: '[data-action="dawn"]'
  };
}
