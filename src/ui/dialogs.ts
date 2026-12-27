import { CN_NUM, getAlmanacDailyNote } from '../data/almanac';
import { getNightOrderById, getScheduledNightOrder } from '../data/night';
import { SCENARIOS } from '../data/scenarios';
import {
  INSPECTION_TOOLS,
  SHOP_UPGRADES,
  SYSTEM_EXP_INFUSE,
  SYSTEM_LEVELS,
  SYSTEM_SUPPLIES,
  SYSTEM_TAB_UNLOCK_LEVELS,
  type ShopIconKind
} from '../data/systemShop';
import type {
  GameState,
  InspectionToolId,
  NightOutcome,
  RunDifficulty,
  ScenarioId,
  ShopUpgradeId,
  SkillId
} from '../data/types';
import {
  OUTCOME_LABELS,
  computePassiveYinFloor,
  computeRecognitionState,
  computeSystemLevel,
  exportBackupCode,
  getActiveSaveSlot,
  getInheritableTokens,
  getSystemProgressUnlocks,
  getWardDollCost,
  hasEndlessBlessing,
  listSaveSlots,
  loadMetaArchive,
  type CreateRunOptions,
  type SaveSlotId
} from '../engine';
import { escapeHtml } from './html';
import { createLedgerDialogController } from './ledgerDialog';
import type {
  SystemPanelController,
  SystemTabId,
  VisitorFilterKind
} from './systemPanel';

const SHOP_ITEM_ICONS: Record<ShopIconKind, string> = {
  ration_1:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h22a11 11 0 0 1-22 0Z"/><path d="M10 17c1-3.5 3.5-5 6-5s5 1.5 6 5"/><path d="M12 8.5c0-1.5 1-2.5 1-3.5M16 9c0-1.5 1-2.5 1-4M20 8.5c0-1.5 1-2.5 1-3.5"/><path d="M10 27.5h12"/></svg>',
  ration_3:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11h14l3 14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3l3-14Z"/><path d="M11 11 9 6h14l-2 5"/><path d="M8.5 15.5h15M16 11v17"/><circle cx="16" cy="15.5" r="2" fill="currentColor"/></svg>',
  clean_paper:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12 16 7l10 5-10 5-10-5Z"/><path d="M6 17l10 5 10-5M6 22l10 5 10-5"/><path d="M16 7v20"/></svg>',
  calm_pill:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5h8v3.5l4.5 5.5A8 8 0 0 1 22 27H10a8 8 0 0 1-2.5-13L12 8.5V5Z"/><path d="M11 5h10M11 18.5h10"/><circle cx="16" cy="22" r="2.2" fill="currentColor"/></svg>',
  talisman:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="14" height="25" rx="1.5"/><path d="M12.5 8h7M16 8v15M12.5 13h7M13 18h6M16 23l-2.5 2M16 23l2.5 2"/></svg>',
  ward_doll:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="8.5" r="4"/><path d="M8.5 16l4-2.5h7l4 2.5-2.5 3-2-1.2 1.5 10.2h-9l1.5-10.2-2 1.2-2.5-3Z"/><circle cx="14.5" cy="8.2" r=".7" fill="currentColor"/><circle cx="17.5" cy="8.2" r=".7" fill="currentColor"/><path d="M16 14v13"/></svg>',
  copper_bell:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h22M16 7v4"/><path d="M10 20c0-5 2.5-9 6-9s6 4 6 9l2 3H8l2-3Z"/><circle cx="16" cy="25.5" r="2"/><path d="M16 27.5V30"/></svg>',
  jade_censer:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15h18l-2 8H9l-2-8Z"/><path d="M5 15c0-2 1.5-3 3-3M27 15c0-2-1.5-3-3-3"/><path d="M10 23l-1.5 5M16 23v5.5M22 23l1.5 5"/><path d="M12 11c0-2 1.2-3 0-5M16 12c0-2.5 1.4-3.5 0-6M20 11c0-2 1.2-3 0-5"/></svg>',
  iron_bolt:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="13" width="24" height="6" rx="1"/><path d="M9 8v16M23 8v16"/><circle cx="13" cy="16" r="1.2" fill="currentColor"/><circle cx="19" cy="16" r="1.2" fill="currentColor"/><path d="M25 11v10"/></svg>',
  tall_cabinet:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="20" height="24" rx="1"/><path d="M6 12h20M6 20h20M16 4v24"/><path d="M10 8h2M20 8h2M10 16h2M20 16h2M10 24h2M20 24h2"/></svg>',
  red_thread:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="13" width="12" height="10" rx="2"/><circle cx="11" cy="18" r="2.2"/><path d="M17 18h10M24 14l3 4-3 4"/><path d="M9 13V8h4v5"/></svg>',
  bronze_mirror:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="13" r="8"/><circle cx="16" cy="13" r="5"/><path d="M16 21v7M12 28h8M13.5 10.5l5 5"/></svg>',
  spirit_dew:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 4.5c4.5 6.2 7.5 10.2 7.5 14a7.5 7.5 0 0 1-15 0c0-3.8 3-7.8 7.5-14Z"/><path d="M13 19.5c.6 1.8 2 2.8 3.8 2.8"/><path d="M16 11v4"/></svg>',
  cinnabar_inkstone:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="22" height="14" rx="2.5"/><ellipse cx="13" cy="17" rx="4.5" ry="3.2"/><path d="M20 14h4M20 17h4M20 20h3"/><path d="M9 7h14"/></svg>',
  beam_plaque:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="24" height="14" rx="1.5"/><path d="M8 9V6M24 9V6M12 13v6M16 12v8M20 13v6"/><path d="M10 16h12"/></svg>'
};

export interface DialogsController {
  renderLedger(state: GameState): void;
  renderSystemShop(state: GameState): void;
  openLedger(state: GameState): void;
  flipLedgerPage(delta: number): void;
  openSystemShop(state: GameState, initialTab?: SystemTabId): void;
  getActiveSystemTab(): SystemTabId;
  openSettings(state?: GameState): void;
  openDawnRitual(state: GameState, survivedDay: number, prevOutcome: NightOutcome | undefined, onClose?: () => void): void;
  confirmDanger(text: string, onConfirm: () => void): void;
  isAnyOpen(): HTMLDialogElement | null;
  markLogSeen(count: number): void;
}

export interface SystemDialogHooks {
  onLearnSkill?: (skillId: SkillId) => boolean;
  onIntelScan?: () => boolean;
  onIntelForecast?: () => boolean;
  onDecryptIntel?: (docId: string) => boolean;
  onDecryptDiary?: (pageId: string) => boolean;
  onBuyTool?: (toolId: InspectionToolId) => boolean;
  onInfuseExp?: () => { ok: boolean; leveledUp: boolean; level: number; title: string };
  onInspectCharacter?: (characterId: string) => void;
  onSyncRoster?: (state: GameState) => void;
  onStartConfiguredRun?: (options: CreateRunOptions) => void;
  onStartEndlessRun?: (options: CreateRunOptions) => void;
  onStartScenario?: (scenarioId: ScenarioId) => void;
  onSwitchSaveSlot?: (slot: SaveSlotId) => void;
  onSaveToSlot?: (slot: SaveSlotId) => void;
  onClearSaveSlot?: (slot: SaveSlotId) => void;
  onImportBackup?: (code: string) => { ok: boolean; message: string };
  onTearSound?: () => void;
  onTokenEchoSound?: (sound: 'paper' | 'stamp' | 'reward' | 'creak' | 'knock' | 'omen') => void;
}

export function createDialogsController(
  onRedeemSupply: (supplyId: string) => boolean,
  onBuyUpgrade: (upgradeId: ShopUpgradeId) => boolean,
  onReplayPrologue: () => void,
  onResetRun: () => void,
  onFlipSound?: () => void,
  systemHooks: SystemDialogHooks = {}
): DialogsController {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const ledger = createLedgerDialogController(onFlipSound);
  const ledgerDialog = ledger.dialog;
  const systemDialog = byId<HTMLDialogElement>('system-shop');
  const settingsDialog = byId<HTMLDialogElement>('settings-dialog');
  const confirmDialog = byId<HTMLDialogElement>('confirmation');
  const dawnDialog = byId<HTMLDialogElement>('dawn-ritual');
  let systemPanelCtrl: SystemPanelController | null = null;
  let systemPanelPromise: Promise<SystemPanelController> | null = null;
  const loadSystemPanel = (): Promise<SystemPanelController> => {
    if (systemPanelCtrl) return Promise.resolve(systemPanelCtrl);
    if (!systemPanelPromise) {
      systemPanelPromise = import('./systemPanel')
        .then(({ createSystemPanelController }) => {
          systemPanelCtrl = createSystemPanelController(systemHooks.onTokenEchoSound);
          return systemPanelCtrl;
        })
        .catch((err) => {
          systemPanelPromise = null;
          throw err;
        });
    }
    return systemPanelPromise;
  };
  const syncSystemPanel = (state: GameState, tab: SystemTabId) => {
    if (systemPanelCtrl) {
      systemPanelCtrl.render(state, freshUnlockLevels, tab);
      return;
    }
    void loadSystemPanel()
      .then((ctrl) => {
        if (systemDialog.open && lastSystemState) {
          ctrl.render(lastSystemState, freshUnlockLevels, activeSystemTab);
        }
      })
      .catch(() => {
        // ignore transient dynamic import failure
      });
  };
  const safeShowModal = (dlg: HTMLDialogElement) => {
    if (!dlg.open) dlg.showModal();
  };

  let pendingConfirm: (() => void) | null = null;
  let pendingDawnClose: (() => void) | null = null;
  let toastTimer = 0;
  let lastSystemState: GameState | null = null;
  let activeSystemTab: SystemTabId = 'exchange';
  let activeExchangeSub: 'supplies' | 'facilities' = 'supplies';
  let revealedMaxLevel: number | null = null;
  const freshUnlockLevels = new Set<number>();

  systemDialog.addEventListener('close', () => {
    freshUnlockLevels.clear();
  });

  const SYS_TAB_TITLES: Record<SystemTabId, string> = {
    exchange: '兑换阁',
    skills: '技能研习',
    intel: '情报卷宗',
    visitors: '人物卷',
    codex: '情报卷宗',
    level: '阿契等阶'
  };

  function setSystemTab(tab: SystemTabId) {
    const normalized: SystemTabId = tab === 'codex' ? 'intel' : tab;
    activeSystemTab = normalized;
    const tabsEl = byId('system-tabs');
    tabsEl.querySelectorAll<HTMLButtonElement>('button[data-sys-tab]').forEach((btn) => {
      const active = btn.dataset.sysTab === normalized;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    systemDialog.querySelectorAll<HTMLElement>('.sys-tab-panel[data-sys-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.sysPanel !== normalized;
    });
    const headingEl = document.getElementById('sys-section-heading');
    if (headingEl) {
      headingEl.textContent = SYS_TAB_TITLES[normalized] ?? '阿契';
    }
    const lvToggle = document.getElementById('sys-level-toggle');
    if (lvToggle) {
      lvToggle.classList.toggle('open', normalized === 'level');
      lvToggle.setAttribute('aria-pressed', String(normalized === 'level'));
    }
    if (normalized !== 'visitors') {
      const sideDrawer = document.getElementById('roster-side-drawer');
      if (sideDrawer) sideDrawer.hidden = true;
      systemDialog.classList.remove('has-roster-drawer');
    }
  }

  function setExchangeSubtab(sub: 'supplies' | 'facilities') {
    activeExchangeSub = sub;
    systemDialog.querySelectorAll<HTMLButtonElement>('#sys-exchange-subtabs .sys-subtab').forEach((btn) => {
      const on = btn.dataset.exSub === sub;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    systemDialog.querySelectorAll<HTMLElement>('.sys-ex-pane[data-ex-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.exPane !== sub;
    });
    const panel = systemDialog.querySelector<HTMLElement>('.sys-tab-panel[data-sys-panel="exchange"]');
    if (panel) panel.scrollTop = 0;
  }

  document.getElementById('sys-exchange-subtabs')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('.sys-subtab');
    const sub = btn?.dataset.exSub as 'supplies' | 'facilities' | undefined;
    if (sub) setExchangeSubtab(sub);
  });

  function showShopToast(text: string) {
    const el = document.getElementById('system-shop-toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('show', 'flash');
    void el.offsetWidth;
    el.classList.add('show', 'flash');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.classList.remove('show', 'flash');
      el.hidden = true;
    }, 2400);
  }

  byId('system-tabs').addEventListener('click', (event) => {
    const tabBtn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-sys-tab]');
    if (!tabBtn) return;
    const tab = tabBtn.dataset.sysTab as SystemTabId;
    if (tab && tab !== activeSystemTab) {
      setSystemTab(tab);
      if (lastSystemState) {
        renderSystemShopContent(lastSystemState);
      }
      onFlipSound?.();
    }
  });

  systemDialog.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;

    if (target.closest('.sys-close-btn')) {
      event.preventDefault();
      systemDialog.close();
      return;
    }

    const lvToggle = target.closest<HTMLButtonElement>('#sys-level-toggle');
    if (lvToggle) {
      const nextTab: SystemTabId = activeSystemTab === 'level' ? 'exchange' : 'level';
      setSystemTab(nextTab);
      if (lastSystemState) {
        renderSystemShopContent(lastSystemState);
      }
      onFlipSound?.();
      return;
    }

    const filterBtn = target.closest<HTMLButtonElement>('button[data-visitor-filter]');
    if (filterBtn) {
      const nextFilter = filterBtn.dataset.visitorFilter as VisitorFilterKind;
      if (nextFilter && lastSystemState) {
        void loadSystemPanel()
          .then((ctrl) => {
            ctrl.setVisitorFilter(nextFilter);
            if (lastSystemState) ctrl.render(lastSystemState, freshUnlockLevels, 'visitors');
          })
          .catch(() => {});
        onFlipSound?.();
      }
      return;
    }

    const charBtn = target.closest<HTMLButtonElement>('button[data-open-char]');
    if (charBtn) {
      const charId = charBtn.dataset.openChar;
      if (charId) {
        systemHooks.onInspectCharacter?.(charId);
      }
      return;
    }

    const button = target.closest<HTMLButtonElement>('button[data-action]');
    if (!button || button.disabled) return;
    const actionId = button.dataset.action ?? '';
    const cardName = button.dataset.cardTitle ?? '';
    if (actionId === 'sys_infuse_exp') {
      const res = systemHooks.onInfuseExp?.();
      if (res?.ok) {
        showShopToast(
          res.leveledUp
            ? `★ 系统晋升至 Lv.${res.level}「${res.title}」，新权限与物资已解封！`
            : `✓ 已凝火注入历练 +${SYSTEM_EXP_INFUSE.gainExp}`
        );
      }
    } else if (actionId.startsWith('sys_')) {
      if (onRedeemSupply(actionId) && cardName) {
        showShopToast(`✓ 已兑换：${cardName}`);
      }
    } else if (actionId.startsWith('upg_')) {
      if (onBuyUpgrade(actionId.slice(4) as ShopUpgradeId) && cardName) {
        showShopToast(`✓ 已永久装配：${cardName}`);
      }
    } else if (actionId.startsWith('skill_')) {
      const skillId = actionId.slice('skill_'.length) as SkillId;
      if (systemHooks.onLearnSkill?.(skillId)) {
        showShopToast(`✓ 已习得技能「${cardName}」`);
      }
    } else if (actionId === 'intel_scan_trap') {
      if (systemHooks.onIntelScan?.()) {
        showShopToast('✓ 破绽扫描完成：已核实今夜禁忌并截取诱杀破绽');
      }
    } else if (actionId === 'intel_forecast_next') {
      if (systemHooks.onIntelForecast?.()) {
        showShopToast('✓ 天机预演完成：明日夜客与禁忌已归档');
      }
    } else if (actionId.startsWith('intel_doc_')) {
      const docId = actionId.slice('intel_doc_'.length);
      if (systemHooks.onDecryptIntel?.(docId)) {
        showShopToast(`✓ 已解密《${cardName}》（阴气 −1）`);
      }
    } else if (actionId.startsWith('intel_diary_')) {
      const pageId = actionId.slice('intel_diary_'.length);
      if (systemHooks.onDecryptDiary?.(pageId)) {
        showShopToast(`✓ 已破译日记残页《${cardName}》（阴气 −1）`);
      }
    } else if (actionId.startsWith('tool_')) {
      const toolId = actionId.slice('tool_'.length) as InspectionToolId;
      if (systemHooks.onBuyTool?.(toolId)) {
        showShopToast(`✓ 已请得法器「${cardName}」（入夜可一键勘验）`);
      }
    }
  });

  byId('replay-prologue').addEventListener('click', () => {
    settingsDialog.close();
    onReplayPrologue();
  });

  byId('reset-run').addEventListener('click', () => {
    settingsDialog.close();
    pendingConfirm = onResetRun;
    byId('consequence').textContent = '确定清除本地保存的本周目进度与剩余时辰，从第一日清晨重新开铺吗？';
    safeShowModal(confirmDialog);
  });

  const phaseNames: Record<string, string> = {
    day: '白昼营业',
    board: '入夜叩门',
    site: '履约现场',
    settle: '收尾结账',
    end: '终审已结',
    bad_end: '灯火俱灭'
  };

  let lastSettingsState: GameState | null = null;
  let activeSettingsTab: 'general' | 'saves' | 'runs' = 'general';

  function setSettingsTab(tab: 'general' | 'saves' | 'runs') {
    activeSettingsTab = tab;
    settingsDialog.querySelectorAll<HTMLButtonElement>('[data-settings-tab]').forEach((btn) => {
      const on = btn.dataset.settingsTab === tab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    settingsDialog.querySelectorAll<HTMLElement>('[data-settings-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.settingsPane !== tab;
    });
    const body = settingsDialog.querySelector<HTMLElement>('.settings-body');
    if (body) body.scrollTop = 0;
  }

  document.getElementById('settings-tabs')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-settings-tab]');
    const next = btn?.dataset.settingsTab as 'general' | 'saves' | 'runs' | undefined;
    if (next && next !== activeSettingsTab) {
      setSettingsTab(next);
    }
  });

  function renderSettingsPanel(state?: GameState | null) {
    if (state) lastSettingsState = state;
    const current = lastSettingsState;

    // 1. 传家信物下拉菜单（跨周目已收集信物）
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    if (tokenSelect) {
      const inheritable = getInheritableTokens();
      tokenSelect.replaceChildren();
      const noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent =
        inheritable.length > 0
          ? `不携带（可选 ${inheritable.length} 件）`
          : '暂无已收集信物';
      tokenSelect.append(noneOpt);
      for (const tok of inheritable) {
        const opt = document.createElement('option');
        opt.value = tok.id;
        opt.textContent = `${tok.name} · ${tok.desc}`;
        tokenSelect.append(opt);
      }
      if (current?.inheritedTokenId && inheritable.some((t) => t.id === current.inheritedTokenId)) {
        tokenSelect.value = current.inheritedTokenId;
      }
    }

    // 2. 难度单选同步当前状态
    const diffNormal = document.getElementById('diff-normal') as HTMLInputElement | null;
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    if (diffNormal && diffStrict && current) {
      diffStrict.checked = current.difficulty === 'strict';
      diffNormal.checked = current.difficulty !== 'strict';
    }

    // 2.5 直入无尽守铺按钮解锁态（通关任意结局后解锁）
    const endlessBtn = document.getElementById('start-endless-run') as HTMLButtonElement | null;
    const endlessHint = document.getElementById('start-endless-hint');
    const meta = loadMetaArchive();
    const postClearUnlocked =
      meta.endingsUnlocked.length > 0 || meta.runsCompleted > 0 || meta.bestEndlessDay > 0;
    if (endlessBtn && endlessHint) {
      endlessBtn.disabled = !postClearUnlocked;
      endlessHint.textContent = postClearUnlocked
        ? `最高 D${Math.max(15, meta.bestEndlessDay)} · 满备入场`
        : '通关任意结局解锁';
    }

    // 2.6 章节演练选段（复用 SCENARIOS，通关任意结局后解锁）
    const scenarioSelect = document.getElementById('scenario-practice-select') as HTMLSelectElement | null;
    const scenarioDesc = document.getElementById('scenario-practice-desc');
    const scenarioBtn = document.getElementById('start-scenario-btn') as HTMLButtonElement | null;
    const scenarioPill = document.getElementById('scenario-unlock-pill');
    const practiceList = SCENARIOS.filter((s) => s.id !== 'd1_full');
    if (scenarioSelect) {
      const prevVal = scenarioSelect.value;
      if (scenarioSelect.options.length === 0) {
        scenarioSelect.replaceChildren(
          ...practiceList.map((s) => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = s.title;
            return opt;
          })
        );
      }
      if (prevVal && practiceList.some((s) => s.id === prevVal)) {
        scenarioSelect.value = prevVal;
      }
      scenarioSelect.disabled = !postClearUnlocked;
      const curDef = practiceList.find((s) => s.id === scenarioSelect.value) ?? practiceList[0];
      if (scenarioDesc && curDef) {
        scenarioDesc.textContent = curDef.detail;
      }
    }
    if (scenarioBtn) scenarioBtn.disabled = !postClearUnlocked;
    if (scenarioPill) {
      scenarioPill.textContent = postClearUnlocked ? `已解锁 · ${practiceList.length} 段` : '通关任意结局解锁';
    }

    // 3. 三槽位存档横向精简列表
    const slotGrid = document.getElementById('save-slot-grid');
    if (slotGrid) {
      const activeSlot = getActiveSaveSlot();
      const slots = listSaveSlots();
      const cnSlot = ['', '槽一', '槽二', '槽三'];
      slotGrid.replaceChildren(
        ...slots.map((s) => {
          const isCurrent = s.slot === activeSlot;
          const row = document.createElement('div');
          row.className = `save-slot-row${isCurrent ? ' active' : ''}${s.empty ? ' empty' : ''}`;

          const info = document.createElement('div');
          info.className = 'save-slot-info';

          const head = document.createElement('div');
          head.className = 'save-slot-head';
          const slotTag = isCurrent
            ? '当前槽'
            : s.empty
              ? '空槽'
              : s.endless
                ? s.difficulty === 'strict'
                  ? '无尽·严'
                  : '无尽'
                : s.difficulty === 'strict'
                  ? '加严'
                  : '常规';
          head.innerHTML = `<strong>${cnSlot[s.slot]}</strong><span class="save-slot-tag${isCurrent ? ' current' : ''}">${slotTag}</span>`;

          const meta = document.createElement('div');
          meta.className = 'save-slot-meta';
          if (s.empty) {
            meta.innerHTML = '<span class="slot-empty-txt">暂无存档记录</span>';
          } else {
            const dayText = s.endless
              ? `无尽 D${s.day}`
              : s.maxDay <= 5
                ? `第 ${s.day}/${s.maxDay} 日`
                : `第 ${s.day} 日`;
            const phaseText = phaseNames[s.phase] ?? s.phase;
            meta.innerHTML = `<span>${escapeHtml(dayText)} · ${escapeHtml(phaseText)}</span><span class="slot-nums">现 ${escapeHtml(s.m)} · 功德 ${escapeHtml(s.pts)}</span>`;
          }
          info.append(head, meta);

          const btns = document.createElement('div');
          btns.className = 'save-slot-btns';

          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = `quiet slot-act-btn${isCurrent ? '' : ' accent-txt'}`;
          loadBtn.textContent = isCurrent ? '重读' : s.empty ? '开新局' : '载入';
          loadBtn.addEventListener('click', () => {
            settingsDialog.close();
            systemHooks.onSwitchSaveSlot?.(s.slot);
          });

          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'quiet slot-act-btn';
          saveBtn.textContent = '存入';
          saveBtn.disabled = Boolean(current && current.phase === 'site');
          saveBtn.addEventListener('click', () => {
            systemHooks.onSaveToSlot?.(s.slot);
            renderSettingsPanel(lastSettingsState);
          });

          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'quiet slot-act-btn danger-txt';
          clearBtn.textContent = '清空';
          clearBtn.disabled = s.empty;
          clearBtn.addEventListener('click', () => {
            systemHooks.onClearSaveSlot?.(s.slot);
            renderSettingsPanel(lastSettingsState);
          });

          btns.append(loadBtn, saveBtn, clearBtn);
          row.append(info, btns);
          return row;
        })
      );
    }
  }

  document.getElementById('start-configured-run')?.addEventListener('click', () => {
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    const difficulty: RunDifficulty = diffStrict?.checked ? 'strict' : 'normal';
    const inheritedTokenId = tokenSelect?.value || undefined;
    pendingConfirm = () => {
      settingsDialog.close();
      systemHooks.onStartConfiguredRun?.({ difficulty, inheritedTokenId });
    };
    byId('consequence').textContent = `确定以【${difficulty === 'strict' ? '加严守铺' : '常规守铺'}】${inheritedTokenId ? '并携带所选传家信物' : ''}开启新一周目吗？当前存档槽进度将被覆盖（跨周目图鉴总卷会保留）。`;
    safeShowModal(confirmDialog);
  });

  document.getElementById('start-endless-run')?.addEventListener('click', () => {
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    const difficulty: RunDifficulty = diffStrict?.checked ? 'strict' : 'normal';
    const inheritedTokenId = tokenSelect?.value || undefined;
    pendingConfirm = () => {
      settingsDialog.close();
      systemHooks.onStartEndlessRun?.({ difficulty, inheritedTokenId });
    };
    byId('consequence').textContent = `确定以【${difficulty === 'strict' ? '加严无尽（铁人禁回溯）' : '常规无尽'}】直接从第 16 日开启无尽守铺吗？当前存档槽进度将被覆盖。`;
    safeShowModal(confirmDialog);
  });

  document.getElementById('scenario-practice-select')?.addEventListener('change', (ev) => {
    const sel = ev.currentTarget as HTMLSelectElement;
    const desc = document.getElementById('scenario-practice-desc');
    const def = SCENARIOS.find((s) => s.id === sel.value);
    if (desc && def) desc.textContent = def.detail;
  });

  document.getElementById('start-scenario-btn')?.addEventListener('click', () => {
    const sel = document.getElementById('scenario-practice-select') as HTMLSelectElement | null;
    const def = SCENARIOS.find((s) => s.id === sel?.value && s.id !== 'd1_full');
    if (!def) return;
    pendingConfirm = () => {
      settingsDialog.close();
      systemHooks.onStartScenario?.(def.id);
    };
    byId('consequence').textContent = `确定载入章节演练【${def.title}】吗？当前存档槽进度将被覆盖（跨周目图鉴总卷会保留）。`;
    safeShowModal(confirmDialog);
  });

  document.getElementById('export-backup-btn')?.addEventListener('click', () => {
    const input = document.getElementById('backup-code-input') as HTMLTextAreaElement | null;
    const status = document.getElementById('backup-status');
    if (!lastSettingsState || !input || !status) return;
    const code = exportBackupCode(lastSettingsState);
    input.value = code;
    input.select();
    navigator.clipboard?.writeText(code).catch(() => {});
    status.textContent = '已生成完整存档备份码（含当前局与跨周目图鉴），并已尝试复制至剪贴板。';
  });

  document.getElementById('import-backup-btn')?.addEventListener('click', () => {
    const input = document.getElementById('backup-code-input') as HTMLTextAreaElement | null;
    const status = document.getElementById('backup-status');
    if (!input || !status) return;
    const res = systemHooks.onImportBackup?.(input.value);
    if (!res) return;
    status.textContent = res.message;
    if (res.ok) {
      settingsDialog.close();
    }
  });

  byId('confirm-action').addEventListener('click', () => {
    const fn = pendingConfirm;
    pendingConfirm = null;
    confirmDialog.close();
    if (fn) fn();
  });
  confirmDialog.addEventListener('close', () => {
    pendingConfirm = null;
  });

  let dawnTearing = false;
  let dawnTearTimer = 0;
  const calStackEl = document.getElementById('cal-stack');
  const calBoardEl = dawnDialog.querySelector<HTMLElement>('.cal-board');
  const calDogearEl = document.getElementById('cal-dogear');

  function triggerDawnTear() {
    if (dawnTearing) return;
    dawnTearing = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const confirmBtn = byId<HTMLButtonElement>('dawn-ritual-confirm');
    confirmBtn.disabled = true;
    systemHooks.onTearSound?.();
    calStackEl?.classList.add('is-tearing');
    calBoardEl?.classList.add('is-tearing');
    window.clearTimeout(dawnTearTimer);
    dawnTearTimer = window.setTimeout(() => {
      dawnDialog.close();
    }, reduced ? 240 : 1260);
  }

  byId('dawn-ritual-confirm').addEventListener('click', triggerDawnTear);
  calDogearEl?.addEventListener('click', triggerDawnTear);

  dawnDialog.addEventListener('close', () => {
    window.clearTimeout(dawnTearTimer);
    dawnTearing = false;
    calStackEl?.classList.remove('is-tearing');
    calBoardEl?.classList.remove('is-tearing');
    const confirmBtn = document.getElementById('dawn-ritual-confirm') as HTMLButtonElement | null;
    if (confirmBtn) confirmBtn.disabled = false;
    const fn = pendingDawnClose;
    pendingDawnClose = null;
    if (fn) fn();
  });

  function renderSystemShopContent(state: GameState) {
    lastSystemState = state;
    const inSite = state.phase === 'site';
    const unlocks = getSystemProgressUnlocks(state);
    const lv = unlocks.levelState;
    const recog = computeRecognitionState(state);
    const recogLevel =
      unlocks.recognitionRevealed && recog.pct >= 75
        ? 'danger'
        : unlocks.recognitionRevealed && recog.pct >= 45
          ? 'watch'
          : 'calm';
    systemDialog.dataset.recogLevel = recogLevel;
    systemDialog.dataset.starve = state.ration === 0 ? 'true' : 'false';

    // 顶部状态徽标与网文「【叮】」实时播报
    const liveBadge = document.getElementById('system-live-badge');
    if (liveBadge) {
      if (state.ration === 0) {
        liveBadge.textContent = '断粮';
        liveBadge.dataset.tone = 'danger';
      } else if (recogLevel === 'danger') {
        liveBadge.textContent = '异动';
        liveBadge.dataset.tone = 'danger';
      } else if (state.h >= 12) {
        liveBadge.textContent = '阴重';
        liveBadge.dataset.tone = 'warn';
      } else if (state.endless) {
        liveBadge.textContent = '无尽';
        liveBadge.dataset.tone = 'endless';
      } else {
        liveBadge.textContent = '契约中';
        liveBadge.dataset.tone = 'ok';
      }
    }

    // 模块一：系统标题 + 时间周期 + 等级历练 + 承认度监控
    if (revealedMaxLevel === null || lv.level < revealedMaxLevel) {
      revealedMaxLevel = lv.level;
      freshUnlockLevels.clear();
    } else if (lv.level > revealedMaxLevel) {
      for (let next = revealedMaxLevel + 1; next <= lv.level; next++) {
        freshUnlockLevels.add(next);
      }
      revealedMaxLevel = lv.level;
    }
    const cyclePill = document.getElementById('system-cycle-pill');
    if (cyclePill) {
      cyclePill.textContent = state.endless
        ? `无尽 · 第 ${state.day} 日`
        : state.maxDay <= 5
          ? `第 ${state.day}/${state.maxDay} 日`
          : `第 ${state.day} 日`;
    }
    const meritValEl = document.getElementById('system-merit-val');
    if (meritValEl) {
      meritValEl.textContent = String(state.pts);
    }
    const moodEl = document.getElementById('system-mood-meter');
    if (moodEl) {
      const barPct = Math.max(6, Math.min(100, unlocks.recognitionRevealed ? recog.pct : 12));
      const moodStateText = unlocks.recognitionRevealed
        ? `${recog.stageLabel} ${recog.pct}%`
        : recogLevel === 'danger'
          ? '反噬逼近'
          : state.h >= 8
            ? '躁动'
            : '平静';
      moodEl.innerHTML = `
        <div class="shm-cell shm-recog${recogLevel === 'danger' ? ' danger' : ''}">
          <div class="shm-row">
            <b>${unlocks.recognitionRevealed ? '契灵反噬' : '情绪监测'}</b>
            <strong>${escapeHtml(moodStateText)}</strong>
          </div>
          <i class="shm-bar" aria-hidden="true"><em style="width:${barPct}%"></em></i>
        </div>
      `;
    }
    const hostMetaEl = document.getElementById('system-host-meta');
    if (hostMetaEl) {
      const onLevelTab = activeSystemTab === 'level';
      hostMetaEl.innerHTML = `
        <button type="button" class="shm-level-btn${onLevelTab ? ' open' : ''}${lv.isMax ? ' max' : ''}" id="sys-level-toggle" aria-pressed="${onLevelTab}">
          <div class="shm-row">
            <span class="shm-lv-tag">Lv.${lv.level}</span>
            <strong class="shm-lv-title">${escapeHtml(lv.title)}</strong>
            <span class="shm-lv-exp">${lv.isMax ? '满阶' : `${lv.exp}/${lv.nextDef!.minExp}`}</span>
          </div>
          <i class="shm-lv-bar" aria-hidden="true"><em style="width:${lv.progressPct}%"></em></i>
        </button>
      `;
    }

    // 四大主功能页签按系统等级逐级显现（系统升级统一由左下角等级卡唤出）
    const tabNumerals = ['壹', '贰', '叁', '肆'];
    const tabsEl = byId('system-tabs');
    let visibleTabIdx = 0;
    const levelCountEl = document.getElementById('sys-count-level');
    if (levelCountEl) {
      levelCountEl.textContent = lv.isMax ? '满阶' : `Lv.${lv.level}`;
    }
    const levelTabBtn = document.getElementById('sys-tab-level');
    if (levelTabBtn) {
      const nudgeInfuse = !state.endless && state.day >= 14 && !lv.isMax && state.pts >= SYSTEM_EXP_INFUSE.costPts;
      levelTabBtn.classList.toggle('sys-just-unlocked', nudgeInfuse);
    }

    tabsEl.querySelectorAll<HTMLButtonElement>('button[data-sys-tab]').forEach((btn) => {
      const tabId = btn.dataset.sysTab as SystemTabId | undefined;
      if (!tabId) return;
      const minLv = SYSTEM_TAB_UNLOCK_LEVELS[tabId];
      const unlocked = lv.level >= minLv;
      btn.hidden = !unlocked;
      btn.classList.toggle('sys-just-unlocked', unlocked && minLv > 1 && freshUnlockLevels.has(minLv));
      if (unlocked) {
        const idxEl = btn.querySelector<HTMLElement>('.sys-tab-idx');
        if (idxEl) idxEl.textContent = tabNumerals[visibleTabIdx] ?? String(visibleTabIdx + 1);
        visibleTabIdx += 1;
      }
    });
    if (lv.level < SYSTEM_TAB_UNLOCK_LEVELS[activeSystemTab]) {
      activeSystemTab = 'exchange';
    }
    setSystemTab(activeSystemTab);

    if (activeSystemTab === 'level') {
      const drawerEl = document.getElementById('sys-level-drawer');
      if (drawerEl) {
        const infuseDisabled = inSite
          ? '现场禁用'
          : lv.isMax
            ? '已至满级'
            : state.pts < SYSTEM_EXP_INFUSE.costPts
              ? `需 ${SYSTEM_EXP_INFUSE.costPts} 功德`
              : '';
        const cardsHtml = SYSTEM_LEVELS.map((def) => {
          const isCurrent = def.level === lv.level;
          const isUnlocked = def.level <= lv.level;
          const justNew = freshUnlockLevels.has(def.level);
          if (!isUnlocked) {
            const widths = ['78%', '62%', '84%', '54%'];
            const rowCount = Math.min(4, Math.max(3, def.unlocks.length));
            const veilRows = Array.from(
              { length: rowCount },
              (_, i) => `<span class="sld-blur-line" style="width:${widths[i % widths.length]}"></span>`
            ).join('');
            return `<div class="sld-card locked" aria-label="Lv.${def.level} 需历练 ${def.minExp}">
              <div class="sld-card-top">
                <span class="sld-lv">Lv.${def.level}</span>
                <i class="sld-state sld-req">历练 ${def.minExp}</i>
              </div>
              <div class="sld-blur-body" aria-hidden="true">
                <div class="sld-blur-lines">${veilRows}</div>
                <span class="sld-blur-mist"></span>
              </div>
            </div>`;
          }
          const statusLabel = isCurrent ? '当前阶位' : '已启封';
          return `<div class="sld-card${isCurrent ? ' current' : ' unlocked'}${justNew ? ' sys-just-unlocked' : ''}">
            <div class="sld-card-top">
              <span class="sld-lv">Lv.${def.level}</span>
              <strong>${escapeHtml(def.title)}</strong>
              <i class="sld-state">${statusLabel}</i>
            </div>
            <p class="sld-facade"><b>铺面 · ${escapeHtml(def.facadeTitle)}</b><span>${escapeHtml(def.facadeNote)}</span></p>
            <ul class="sld-unlocks">${def.unlocks.map((u) => `<li>${escapeHtml(u)}</li>`).join('')}</ul>
          </div>`;
        }).join('');

        const revealedRules = unlocks.revealedRules;
        const rulesSectionHtml =
          revealedRules.length > 0
            ? `<section class="sld-rules-sec" aria-label="永安铁律">
                <div class="ch-sec-head">
                  <h4>永安铁律</h4>
                  <span>${revealedRules.length} 条</span>
                </div>
                <div class="ch-rules-grid">
                  ${revealedRules
                    .map(
                      (r) => `<article class="intel-rule-card${freshUnlockLevels.has(r.minLevel) ? ' sys-just-unlocked' : ''}">
                        <div class="intel-rc-head">
                          <span class="intel-rc-num">${escapeHtml(r.num)}</span>
                          <h4>${escapeHtml(r.title)}</h4>
                        </div>
                        <p class="intel-rc-body">${escapeHtml(r.rule)}</p>
                        <p class="intel-rc-warn">※ ${escapeHtml(r.warning)}</p>
                      </article>`
                    )
                    .join('')}
                </div>
              </section>`
            : '';

        drawerEl.innerHTML = `
          ${
            lv.isMax
              ? `<div class="sld-head sld-head-compact">
                  <span class="sld-progress-note">已臻满阶 Lv.${lv.level}「${escapeHtml(lv.title)}」 · 累计历练 ${lv.exp}</span>
                </div>`
              : `<div class="sld-head sld-head-compact">
                  <span class="sld-progress-note">当前 Lv.${lv.level}「${escapeHtml(lv.title)}」 · 历练 ${lv.exp}/${lv.nextDef?.minExp ?? lv.exp}（距 Lv.${lv.nextDef?.level ?? lv.level} 差 ${lv.expToNext}）</span>
                  <button type="button" class="sld-infuse-btn" data-action="sys_infuse_exp" data-card-title="凝火升阶" ${infuseDisabled ? 'disabled' : ''}>
                    ${escapeHtml(infuseDisabled || `凝火升阶 · ${SYSTEM_EXP_INFUSE.costPts} 功德 (+${SYSTEM_EXP_INFUSE.gainExp} 历练)`)}
                  </button>
                </div>`
          }
          <div class="sld-grid">${cardsHtml}</div>
          ${rulesSectionHtml}
        `;
      }
    }

    if (activeSystemTab === 'exchange') {
      byId('system-quests').innerHTML = state.dailyQuests
        .map(
          (q) =>
            `<li class="${q.done ? 'quest-done' : ''}">
              <span class="sq-mark">${q.done ? '✓' : '○'}</span>
              <strong>${escapeHtml(q.title.replace(/^[^·]+·\s*/, ''))}</strong>
              ${q.done ? '' : `<b>+${escapeHtml(q.rewardPts)}</b>`}
            </li>`
        )
        .join('');

      const buildShopCard = (opts: {
        actionId: string;
        categoryClass: 'survival' | 'talisman' | 'upgrade';
        title: string;
        detail: string;
        effectTags: string[];
        icon: ShopIconKind;
        priceText: string;
        ownedText?: string;
        levelTag?: string;
        justUnlocked?: boolean;
        ctaText: string;
        highlight?: boolean;
        ownedStamp?: string;
        disabledReason?: string;
      }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
          'shop-card',
          `cat-${opts.categoryClass}`,
          opts.highlight ? 'urgent-card' : '',
          opts.ownedStamp ? 'owned-card' : '',
          opts.justUnlocked ? 'sys-just-unlocked' : ''
        ]
          .filter(Boolean)
          .join(' ');
        btn.dataset.action = opts.actionId;
        btn.dataset.cardTitle = opts.title;
        btn.disabled = Boolean(opts.disabledReason);

        const shortEffect = opts.effectTags.slice(0, 2).join(' · ');
        btn.innerHTML = `<div class="sc-emblem">${SHOP_ITEM_ICONS[opts.icon]}</div>
          <div class="sc-main">
            <div class="sc-title-row">
              <strong class="sc-title">${escapeHtml(opts.title)}</strong>
              ${opts.justUnlocked ? '<span class="sc-new-pill">新</span>' : ''}
              ${opts.ownedText ? `<span class="sc-owned">${escapeHtml(opts.ownedText)}</span>` : ''}
            </div>
            <p class="sc-desc">${escapeHtml(shortEffect)}</p>
          </div>
          <div class="sc-side">
            <span class="sc-price">${escapeHtml(opts.priceText)}</span>
            <span class="sc-cta">${escapeHtml(opts.disabledReason ? opts.disabledReason : opts.ctaText)}</span>
          </div>
          ${opts.ownedStamp ? `<span class="sc-stamp">${escapeHtml(opts.ownedStamp)}</span>` : ''}`;
        return btn;
      };

      const survivalCards = SYSTEM_SUPPLIES.filter(
        (s) => s.category === 'survival' && (!s.endlessOnly || state.endless) && lv.level >= s.minLevel
      ).map((sup) => {
        const costM = sup.costM ?? 0;
        const reason = inSite
          ? '现场禁用'
          : sup.costPts > 0 && state.pts < sup.costPts
            ? '功德不足'
            : costM > 0 && state.m < costM
              ? '现金不足'
              : '';
        const priceText =
          sup.costPts === 0 && costM > 0
            ? `${costM} 现金`
            : costM > 0
              ? `${sup.costPts}功德 + ${costM}现`
              : `${sup.costPts} 功德`;
        return buildShopCard({
          actionId: sup.id,
          categoryClass: 'survival',
          title: sup.shortTitle,
          detail: sup.detail,
          effectTags: sup.effectTags,
          icon: sup.icon,
          levelTag: sup.minLevel > 1 ? `Lv.${sup.minLevel}` : undefined,
          justUnlocked: freshUnlockLevels.has(sup.minLevel),
          priceText,
          ctaText: sup.endlessOnly || sup.id === 'sys_cash_incense' ? '供奉' : sup.costPts === 0 ? '采买' : '兑换',
          highlight: (sup.id === 'sys_ration_1' || sup.id === 'sys_cash_ration') && state.ration === 0 && !reason,
          disabledReason: reason
        });
      });

      const talismanCards = SYSTEM_SUPPLIES.filter(
        (s) => s.category === 'talisman' && (!s.endlessOnly || state.endless) && lv.level >= s.minLevel
      ).map((sup) => {
        const actualCostPts = sup.id === 'sys_ward_doll' ? getWardDollCost(state) : sup.costPts;
        const costM = sup.costM ?? 0;
        const count =
          sup.id === 'sys_talisman' || sup.id === 'sys_cash_cinnabar'
            ? state.items.talisman
            : sup.id === 'sys_extra_turn'
              ? state.items.extraTurnCharm ?? 0
              : state.items.wardDoll;
        const extraTurnCap = hasEndlessBlessing(state, 'blessing_blood_pact') ? 3 : 2;
        const atCap = sup.id === 'sys_extra_turn' && count >= extraTurnCap;
        const reason = atCap
          ? `已满 ${extraTurnCap} 张`
          : inSite
            ? '现场禁用'
            : actualCostPts > 0 && state.pts < actualCostPts
              ? '功德不足'
              : costM > 0 && state.m < costM
                ? '现金不足'
                : '';
        const priceText =
          actualCostPts === 0 && costM > 0
            ? `${costM} 现金`
            : costM > 0
              ? `${actualCostPts}功德 + ${costM}现`
              : `${actualCostPts} 功德`;
        return buildShopCard({
          actionId: sup.id,
          categoryClass: 'talisman',
          title: sup.shortTitle,
          detail: sup.detail,
          effectTags: sup.effectTags,
          icon: sup.icon,
          levelTag: sup.minLevel > 1 ? `Lv.${sup.minLevel}` : undefined,
          justUnlocked: freshUnlockLevels.has(sup.minLevel),
          priceText,
          ownedText: sup.id === 'sys_extra_turn' ? `${count}/${extraTurnCap}` : `×${count}`,
          ctaText: actualCostPts === 0 ? '采办' : '兑换',
          disabledReason: reason
        });
      });

      const upgradeCards = SHOP_UPGRADES.filter(
        (upg) => lv.level >= upg.minLevel || state.upgrades.includes(upg.id)
      )
        .sort((a, b) => a.minLevel - b.minLevel)
        .map((upg) => {
          const owned = state.upgrades.includes(upg.id);
          const reason = owned
            ? '已装配'
            : inSite
              ? '现场禁用'
              : state.pts < upg.costPts
                ? '功德不足'
                : state.m < upg.costM
                  ? '现金不足'
                  : '';
          return buildShopCard({
            actionId: `upg_${upg.id}`,
            categoryClass: 'upgrade',
            title: upg.shortTitle,
            detail: upg.detail,
            effectTags: upg.effectTags,
            icon: upg.icon,
            levelTag: `Lv.${upg.minLevel}`,
            justUnlocked: !owned && freshUnlockLevels.has(upg.minLevel),
            priceText: `${upg.costPts}功德 + ${upg.costM}现`,
            ctaText: '装配',
            ownedStamp: owned ? '已装' : undefined,
            disabledReason: reason
          });
        });

      const toolCards = INSPECTION_TOOLS.filter(
        (tool) => lv.level >= tool.minLevel || Boolean(state.unlockedTools?.includes(tool.id))
      )
        .sort((a, b) => a.minLevel - b.minLevel)
        .map((tool) => {
          const owned = Boolean(state.unlockedTools?.includes(tool.id));
          const reason = owned
            ? '已入柜'
            : inSite
              ? '现场禁用'
              : state.pts < tool.costPts
                ? '功德不足'
                : state.m < tool.costM
                  ? '现金不足'
                  : '';
          return buildShopCard({
            actionId: `tool_${tool.id}`,
            categoryClass: 'talisman',
            title: tool.shortTitle,
            detail: tool.detail,
            effectTags: tool.effectTags,
            icon: tool.id,
            levelTag: `Lv.${tool.minLevel}`,
            justUnlocked: !owned && freshUnlockLevels.has(tool.minLevel),
            priceText: `${tool.costPts}功德 + ${tool.costM}现`,
            ctaText: '请入',
            ownedStamp: owned ? '已备' : undefined,
            disabledReason: reason
          });
        });

      byId('system-survival').replaceChildren(...survivalCards);
      byId('system-talisman').replaceChildren(...talismanCards);
      byId('system-upgrades').replaceChildren(...upgradeCards);

      const upgradesSection = byId('system-upgrades').closest<HTMLElement>('.sys-block');
      if (upgradesSection) upgradesSection.hidden = upgradeCards.length === 0;

      const toolsEl = document.getElementById('system-tools');
      if (toolsEl) {
        toolsEl.replaceChildren(...toolCards);
        const toolsSection = toolsEl.closest<HTMLElement>('.sys-block');
        if (toolsSection) toolsSection.hidden = toolCards.length === 0;
      }

      const hasFacilities = upgradeCards.length > 0 || toolCards.length > 0;
      const facilitiesBtn = systemDialog.querySelector<HTMLButtonElement>('#sys-exchange-subtabs [data-ex-sub="facilities"]');
      if (facilitiesBtn) {
        facilitiesBtn.hidden = !hasFacilities;
        facilitiesBtn.classList.toggle('sys-just-unlocked', hasFacilities && freshUnlockLevels.has(2));
      }
      if (!hasFacilities && activeExchangeSub === 'facilities') {
        setExchangeSubtab('supplies');
      } else {
        setExchangeSubtab(activeExchangeSub);
      }
    }

    syncSystemPanel(state, activeSystemTab);
    if (activeSystemTab === 'visitors') {
      systemHooks.onSyncRoster?.(state);
    }
  }

  return {
    markLogSeen(count: number) {
      ledger.markLogSeen(count);
    },
    isAnyOpen() {
      if (confirmDialog.open) return confirmDialog;
      if (dawnDialog.open) return dawnDialog;
      if (settingsDialog.open) return settingsDialog;
      if (systemDialog.open) return systemDialog;
      if (ledgerDialog.open) return ledgerDialog;
      return null;
    },
    openSettings(state?: GameState) {
      renderSettingsPanel(state ?? lastSettingsState);
      setSettingsTab(activeSettingsTab);
      const status = document.getElementById('backup-status');
      if (status) status.textContent = '';
      safeShowModal(settingsDialog);
    },
    openLedger(state: GameState) {
      ledger.open(state);
    },
    flipLedgerPage(delta: number) {
      ledger.flipPage(delta);
    },
    openSystemShop(state: GameState, initialTab?: SystemTabId) {
      const lv = computeSystemLevel(state);
      let lockedMsg = '';
      if (initialTab) {
        const targetTab: SystemTabId = initialTab === 'codex' ? 'intel' : initialTab;
        const minLv = SYSTEM_TAB_UNLOCK_LEVELS[targetTab];
        if (lv.level >= minLv) {
          activeSystemTab = targetTab;
        } else {
          activeSystemTab = 'level';
          lockedMsg = `「${SYS_TAB_TITLES[targetTab] ?? targetTab}」需阿契升至 Lv.${minLv} 方可启封。`;
        }
      }
      renderSystemShopContent(state);
      safeShowModal(systemDialog);
      if (lockedMsg) {
        showShopToast(lockedMsg);
      }
    },
    getActiveSystemTab() {
      return activeSystemTab;
    },
    confirmDanger(text: string, onConfirm: () => void) {
      pendingConfirm = onConfirm;
      byId('consequence').textContent = text;
      safeShowModal(confirmDialog);
    },
    openDawnRitual(
      state: GameState,
      survivedDay: number,
      prevOutcome: NightOutcome | undefined,
      onClose?: () => void
    ) {
      pendingDawnClose = onClose ?? null;
      const prevNight =
        getNightOrderById(state.nightOrderHistory?.[survivedDay]) ??
        getScheduledNightOrder(survivedDay, state.h, {
          endless: Boolean(state.endless),
          isMaxLevel: computeSystemLevel(state).isMax
        });
      const almanac = getAlmanacDailyNote(state.day);
      const starved = state.starveStreak > 0;
      const survivedPeak = Boolean(prevNight.peak && prevOutcome === 'success');

      const seal = starved ? '危' : survivedPeak ? '胜' : '存';
      const title = starved
        ? '今天惊险活下来了 · 急需补粮'
        : survivedPeak
          ? '顶格诡夜生还 · 今天成功活下来了！'
          : '今天成功活下来了';

      const quoteByOutcome: Record<string, string> = {
        success: '门外诡影随晨雾散尽，门楣「纸」「火」双红灯与平安烛安稳燃至五更。阿契已核销昨夜阴账，又从诡异小镇手里抢回一天性命。',
        quiet: '昨夜门外风平雾静，邪祟未敢轻犯界碑。双红灯与平安烛静静燃到鸡鸣破晓，又安稳度过一宿。',
        rested: '昨夜早早落闩熄灯，铺门紧闭未沾半点阴风。鸡鸣声起时门缝透进微光，你在静寂中安然熬到了天明。',
        refused: '你死守门闩未让诡异得逞，虽少挣一笔夜赏，但总算平平安安把这条命留到了天亮。',
        pressed: '昨夜借人情强行压住了局面，账上虽添一笔暗债，好歹又把白昼盼了回来。',
        failed: '昨夜惊魂险些失守，所幸红灯未绝、性命尚在——今日务必净铺整备，莫让阴气继续蔓延。',
        fled: '昨夜退避保住一命，天明雾散后铺门犹在，重新打起精神应对今日阳账吧。'
      };

      const sealEl = byId('dawn-seal');
      sealEl.textContent = seal;
      sealEl.classList.remove('stamp-drop');
      void sealEl.offsetWidth;
      sealEl.classList.add('stamp-drop');

      byId('dawn-kicker').textContent = '鸡鸣卯时 · 今日存活签核';
      byId('dawn-ritual-title').textContent = title;
      byId('dawn-quote').textContent = quoteByOutcome[prevOutcome ?? 'success'] ?? quoteByOutcome.success;

      byId('dawn-survived-label').textContent = '熬过时辰：戌 → 亥 → 子 → 丑 → 寅 → 卯';
      byId('dawn-remaining-label').textContent = '卯时 06:00 · 天色已明';
      byId('dawn-progress-fill').style.width = '100%';

      const outcomeText = OUTCOME_LABELS[prevOutcome ?? ''] ?? '平安度夜';
      const rationText = starved
        ? `断供警告（${state.starveStreak}/2）· 工时 −1`
        : `已耗 1 份 · 余 ${state.ration} 份`;
      const dawnPassives: string[] = [];
      if (state.upgrades.includes('jade_censer')) dawnPassives.push('沉香炉：阴气−2');
      if (state.upgrades.includes('cinnabar_inkstone')) dawnPassives.push('朱砂压契砚：阴气−1');
      if (dawnPassives.length > 0) {
        const yinFloor = computePassiveYinFloor(state);
        if (yinFloor > 0 && state.h <= yinFloor) {
          dawnPassives.push(`阵眼底阴 ${yinFloor}`);
        }
      }
      const censerBonus = dawnPassives.length > 0 ? `（${dawnPassives.join(' · ')}）` : '';

      const items: Array<[string, string, boolean?]> = [
        ['昨夜结账', outcomeText, prevOutcome === 'failed' || prevOutcome === 'fled'],
        ['生存口粮', rationText, starved || state.ration === 0],
        ['铺面阴气', `阴气 ${state.h}${censerBonus}`, state.h >= 12],
        ['当前资产', `现金 ${state.m} · 功德 ${state.pts} · 纸料 ${state.s}`, false]
      ];
      byId('dawn-tally').innerHTML = items
        .map(
          ([k, v, warn]) =>
            `<div class="${warn ? 'warn' : ''}"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`
        )
        .join('');

      dawnTearing = false;
      window.clearTimeout(dawnTearTimer);
      calStackEl?.classList.remove('is-tearing');
      calBoardEl?.classList.remove('is-tearing');
      const confirmBtn = byId<HTMLButtonElement>('dawn-ritual-confirm');
      confirmBtn.disabled = false;

      const prevNumEl = document.getElementById('cal-prev-num');
      const prevCnEl = document.getElementById('cal-prev-cn');
      const nextNumEl = document.getElementById('cal-next-num');
      const nextCnEl = document.getElementById('cal-next-cn');
      if (prevNumEl) prevNumEl.textContent = String(survivedDay).padStart(2, '0');
      if (prevCnEl) prevCnEl.textContent = `第 ${CN_NUM[survivedDay] ?? survivedDay} 日`;
      if (nextNumEl) nextNumEl.textContent = String(state.day).padStart(2, '0');
      if (nextCnEl) nextCnEl.textContent = `第 ${CN_NUM[state.day] ?? state.day} 日`;

      byId('dawn-next-badge').textContent = '通胜新页';
      byId('dawn-next-title').textContent = almanac.ganzhi;
      byId('dawn-next-yi').textContent = `${almanac.yi} · ${almanac.ji}`;
      byId('dawn-next-line').textContent = almanac.proverb;
      const previewTitleEl = document.getElementById('cal-preview-title');
      const previewYiEl = document.getElementById('cal-preview-yi');
      if (previewTitleEl) previewTitleEl.textContent = almanac.yi;
      if (previewYiEl) previewYiEl.textContent = almanac.ji;
      byId('dawn-confirm-label').textContent = '撕下旧黄历 · 迎明日开铺';

      safeShowModal(dawnDialog);
      confirmBtn.focus({ preventScroll: true });
    },
    renderSystemShop(state: GameState) {
      lastSystemState = state;
      if (revealedMaxLevel === null) {
        revealedMaxLevel = computeSystemLevel(state).level;
      }
      if (!systemDialog.open) return;
      renderSystemShopContent(state);
    },
    renderLedger(state: GameState) {
      ledger.render(state);
    }
  };
}
