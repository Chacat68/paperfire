import type { GameState } from '../data/types';
import { t } from '../i18n';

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
          badge: t('tutorial.stepBadge', { step: 1, total }),
          text: t('tutorial.d1StreetNoOrder'),
          highlightSelector: '[data-action="return_to_shop"]'
        };
      }
      if (state.selectedOrderId) {
        const listened = state.listenedOrderIds.includes(state.selectedOrderId);
        return listened
          ? {
              step: 1,
              total,
              badge: t('tutorial.stepBadge', { step: 1, total }),
              text: t('tutorial.d1OrderListened'),
              highlightSelector: '#normal-actions .move.main:not(:disabled)'
            }
          : {
              step: 1,
              total,
              badge: t('tutorial.stepBadge', { step: 1, total }),
              text: t('tutorial.d1OrderListening'),
              highlightSelector: '#speech-bubble'
            };
      }
      return {
        step: 1,
        total,
        badge: t('tutorial.stepBadge', { step: 1, total }),
        text: t('tutorial.d1PickOrder'),
        highlightSelector: '.card-hand .order-card:not(:disabled)'
      };
    }

    if (state.dayTab === 'street') {
      if (state.activeStreetShop) {
        return {
          step: 2,
          total,
          badge: t('tutorial.stepBadge', { step: 2, total }),
          text: t('tutorial.d1StreetShop'),
          highlightSelector: '[data-action="leave_street_shop"]'
        };
      }
      return {
        step: 2,
        total,
        badge: t('tutorial.stepBadge', { step: 2, total }),
        text: t('tutorial.d1StreetHub'),
        highlightSelector: '[data-action="return_to_shop"]'
      };
    }
    return {
      step: 2,
      total,
      badge: t('tutorial.stepBadge', { step: 2, total }),
      text: t('tutorial.d1AfterFirstOrder'),
      highlightSelector: '[data-action="open_street"], [data-action="night"]'
    };
  }

  if (state.phase === 'board') {
    return {
      step: 3,
      total,
      badge: t('tutorial.stepBadge', { step: 3, total }),
      text: t('tutorial.d1NightBoard'),
      highlightSelector: state.selectedNightOrderId ? undefined : '.card-hand .order-card:not(:disabled)'
    };
  }

  if (state.phase === 'site') {
    return {
      step: 4,
      total,
      badge: t('tutorial.stepBadge', { step: 4, total }),
      text: t('tutorial.d1Site'),
      highlightSelector: '#normal-actions .move:not(:disabled)'
    };
  }

  // settle
  if (!state.settleChoreDone) {
    return {
      step: 5,
      total,
      badge: t('tutorial.stepBadge', { step: 5, total }),
      text: state.ration <= 0 ? t('tutorial.d1SettleRationZero') : t('tutorial.d1SettleChore'),
      highlightSelector:
        state.ration <= 0 ? '#sys-mascot' : '.card-hand .order-card:not(:disabled)'
    };
  }

  return {
    step: 5,
    total,
    badge: t('tutorial.stepBadge', { step: 5, total }),
    text: t('tutorial.d1SettleDawn'),
    highlightSelector: '[data-action="dawn"]'
  };
}
