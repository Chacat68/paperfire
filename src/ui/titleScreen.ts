import { CHARACTER_LIST } from '../data/characters';
import type { GameState, RunDifficulty } from '../data/types';
import {
  getActiveSaveSlot,
  listSaveSlots,
  loadMetaArchive
} from '../engine';
import { t } from '../i18n';
import { escapeHtml } from './html';
import { handleFocusTrapKeydown } from './focusTrap';

export interface TitleScreenCallbacks {
  onContinue: () => void;
  onNewGame: (difficulty: RunDifficulty) => void;
  onEndless: () => void;
  onOpenSettings: () => void;
  onReplayPrologue: () => void;
}

export interface TitleScreenController {
  open(state: GameState): void;
  close(): void;
  isOpen(): boolean;
  refresh(state: GameState): void;
}

/**
 * 《纸火》民国水墨开场标题页（MAIN_MENU）
 * 提供「继续守铺 / 新开一周目（常规·加严） / 无尽长夜 / 存档与设置 / 重看序幕」入口，
 * 并展示跨周目永久总卷进度。
 */
export function createTitleScreenController(
  callbacks: TitleScreenCallbacks
): TitleScreenController {
  const root = document.getElementById('title-screen') as HTMLElement | null;
  const continueBtn = document.getElementById('ts-continue') as HTMLButtonElement | null;
  const continueMeta = document.getElementById('ts-continue-meta') as HTMLElement | null;
  const newGameBtn = document.getElementById('ts-new-game') as HTMLButtonElement | null;
  const diffToggleBtn = document.getElementById('ts-diff-toggle') as HTMLButtonElement | null;
  const endlessBtn = document.getElementById('ts-endless') as HTMLButtonElement | null;
  const settingsBtn = document.getElementById('ts-settings') as HTMLButtonElement | null;
  const prologueBtn = document.getElementById('ts-prologue') as HTMLButtonElement | null;
  const archiveStrip = document.getElementById('ts-archive-strip') as HTMLElement | null;

  let visible = false;
  let selectedDiff: RunDifficulty = 'normal';

  function syncDiffLabel() {
    if (!diffToggleBtn) return;
    const isStrict = selectedDiff === 'strict';
    diffToggleBtn.innerHTML = `<span class="ts-diff-k">${escapeHtml(t('title.diffLabel'))}</span><strong class="ts-diff-v">${escapeHtml(t(isStrict ? 'title.diffStrict' : 'title.diffNormal'))}</strong>`;
    diffToggleBtn.classList.toggle('strict', isStrict);
    diffToggleBtn.setAttribute('aria-pressed', String(isStrict));
    const newGameSub = newGameBtn?.querySelector('small');
    if (newGameSub) {
      newGameSub.textContent = t(isStrict ? 'title.newGameStrictSub' : 'title.newGameSub');
    }
  }

  function refresh(state: GameState) {
    if (!root) return;
    const activeSlot = getActiveSaveSlot();
    const slots = listSaveSlots();
    const activeSummary = slots.find((s) => s.slot === activeSlot);
    const hasProgress =
      state.introSeen ||
      state.day > 1 ||
      state.completedOrders.length > 0 ||
      (state.visitRecords?.length ?? 0) > 0 ||
      Boolean(state.endless);
    const hasOtherSlot = slots.some((s) => s.slot !== activeSlot && !s.empty);
    const hasSave = hasProgress || hasOtherSlot;
    const meta = loadMetaArchive();

    if (continueBtn) {
      continueBtn.hidden = !hasSave;
      continueBtn.classList.toggle('primary', hasSave);
    }
    if (newGameBtn) {
      newGameBtn.classList.toggle('primary', !hasSave);
    }
    if (continueMeta && hasSave) {
      const d = activeSummary && !activeSummary.empty ? activeSummary.day : state.day;
      const m = activeSummary && !activeSummary.empty ? activeSummary.m : state.m;
      const pts = activeSummary && !activeSummary.empty ? activeSummary.pts : state.pts;
      const isEndless = activeSummary && !activeSummary.empty ? activeSummary.endless : Boolean(state.endless);
      const isStrict = (activeSummary && !activeSummary.empty ? activeSummary.difficulty : state.difficulty) === 'strict';
      continueMeta.textContent = t('title.continueMeta', {
        slot: activeSlot,
        day: d,
        endless: isEndless ? t('title.endlessTag') : '',
        strict: isStrict ? t('title.strictTag') : '',
        m,
        pts
      });
    }

    const endlessUnlocked = meta.runsCompleted > 0 || meta.endingsUnlocked.length > 0 || meta.bestEndlessDay >= 16;
    if (endlessBtn) {
      endlessBtn.hidden = !endlessUnlocked;
    }

    if (archiveStrip) {
      const parts: string[] = [
        t('title.archiveStrip', {
          endings: meta.endingsUnlocked.length,
          chars: meta.metCharacterIds.length,
          totalChars: CHARACTER_LIST.length,
          tokens: meta.collectedTokenIds.length
        })
      ];
      if (meta.bestEndlessDay >= 16) {
        parts.push(t('title.archiveBestEndless', { day: meta.bestEndlessDay }));
      }
      archiveStrip.textContent = parts.join(' · ');
    }

    syncDiffLabel();
  }

  function close() {
    if (!root) return;
    visible = false;
    root.classList.remove('show');
    root.hidden = true;
    document.body.classList.remove('title-active');
  }

  function open(state: GameState) {
    if (!root) return;
    const bgImg = document.getElementById('ts-backdrop-img') as HTMLImageElement | null;
    if (bgImg && !bgImg.getAttribute('src') && bgImg.dataset.src) {
      bgImg.setAttribute('src', bgImg.dataset.src);
    }
    visible = true;
    refresh(state);
    root.hidden = false;
    document.body.classList.add('title-active');
    requestAnimationFrame(() => {
      if (visible) root.classList.add('show');
    });
    const focusTarget = continueBtn && !continueBtn.hidden ? continueBtn : newGameBtn;
    focusTarget?.focus({ preventScroll: true });
  }

  continueBtn?.addEventListener('click', () => {
    close();
    callbacks.onContinue();
  });

  newGameBtn?.addEventListener('click', () => {
    close();
    callbacks.onNewGame(selectedDiff);
  });

  diffToggleBtn?.addEventListener('click', () => {
    selectedDiff = selectedDiff === 'normal' ? 'strict' : 'normal';
    syncDiffLabel();
  });

  endlessBtn?.addEventListener('click', () => {
    close();
    callbacks.onEndless();
  });

  settingsBtn?.addEventListener('click', () => {
    callbacks.onOpenSettings();
  });

  prologueBtn?.addEventListener('click', () => {
    close();
    callbacks.onReplayPrologue();
  });

  document.addEventListener('keydown', (event) => {
    if (!visible || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const anyDialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (anyDialog) return;
    if (handleFocusTrapKeydown(root, event)) return;
    if (event.key === 'Enter') {
      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest('button, a, input, textarea, select')) return;
      event.preventDefault();
      const target = continueBtn && !continueBtn.hidden ? continueBtn : newGameBtn;
      target?.click();
    }
  });

  return {
    open,
    close,
    isOpen: () => visible,
    refresh
  };
}
