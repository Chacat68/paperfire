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

    if (!hasDoneOrder) {
      if (state.dayTab === 'street') {
        return {
          step: 1,
          total,
          badge: '开铺指引 1/5',
          text: '老街各家商铺独立经营，可按需进店补货或闲聊；点「返回纸扎铺 (G)」即可回柜台接单。',
          highlightSelector: '[data-action="return_to_shop"]'
        };
      }
      if (state.selectedOrderId) {
        const listened = state.listenedOrderIds.includes(state.selectedOrderId);
        return listened
          ? {
              step: 1,
              total,
              badge: '开铺指引 1/5',
              text: '听完诉求后，可择一项工艺交货，或先挂账 / 放回柜台。',
              highlightSelector: '#normal-actions .move.main:not(:disabled)'
            }
          : {
              step: 1,
              total,
              badge: '开铺指引 1/5',
              text: '点击气泡或下方回话卡（或按 1）听完来意，再决定如何处置。',
              highlightSelector: '#speech-bubble'
            };
      }
      return {
        step: 1,
        total,
        badge: '开铺指引 1/5',
        text: '先点选左侧任意一张活人委托卡（或按 1），听完来意再择工艺交货，赚取现钱与功德。',
        highlightSelector: '.card-hand .order-card:not(:disabled)'
      };
    }

    if (state.dayTab === 'street') {
      if (state.activeStreetShop) {
        return {
          step: 2,
          total,
          badge: '开铺指引 2/5',
          text: '店内左侧为本店买卖/正事，右侧可免费搭话；点「走出店铺」可回街换店，或直接返回纸扎铺。',
          highlightSelector: '[data-action="leave_street_shop"]'
        };
      }
      return {
        step: 2,
        total,
        badge: '开铺指引 2/5',
        text: '点击街边店铺卡可独立入店补货或闲聊；办妥后按 G 或点右侧「返回纸扎铺」即可落锁入夜。',
        highlightSelector: '[data-action="return_to_shop"]'
      };
    }
    return {
      step: 2,
      total,
      badge: '开铺指引 2/5',
      text: '首单已办妥！可趁工时继续接单、点铺门（或按 G）去老街逛铺补货，也可直接点「落锁入夜」翻开夜账。',
      highlightSelector: '[data-action="open_street"], [data-action="night"]'
    };
  }

  if (state.phase === 'board') {
    return {
      step: 3,
      total,
      badge: '开铺指引 3/5',
      text: '入夜翻开夜账：点卡可听清门外来客的诉求，听完后可选择接单履约、延办或拒接。',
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
