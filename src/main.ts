import {
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  applyDomI18n,
  getLocale,
  getLocalePreference,
  getSystemDetectedLocale,
  onLocaleChange,
  setLocalePreference,
  t,
  type LocalePreference
} from './i18n';
import { localizeBodyAnomaly, localizeDayMeta } from './i18n/data';
import './styles/game.css';
import { getBodyAnomalyForDay } from './data/immersion';
import { getDayMeta, getNightOrderById, getScheduledNightOrder } from './data/night';
import { STREET_SHOP_META } from './data/streetDialogues';
import { GAMEPLAY_UNLOCK_DAYS } from './data/systemShop';
import type { ActionOption, GameState, StageView, StreetShopId } from './data/types';
import {
  buyInspectionTool,
  buyShopUpgrade,
  clearSavedRun,
  closeNightBoard,
  computeRecognitionState,
  computeSystemLevel,
  createRun,
  decryptDiaryPage,
  decryptTownIntel,
  dismissTutorial,
  flipToNight,
  forecastTomorrowIntel,
  getDayOneGuideTip,
  getStageView,
  hasSkill,
  importBackupCode,
  infuseSystemExp,
  learnSystemSkill,
  leaveStreetShop,
  loadRun,
  openStreetShop,
  redeemSystemSupply,
  saveRun,
  scanTonightTrapIntel,
  setActiveSaveSlot,
  settleNight,
  type CreateRunOptions
} from './engine';
import { createComic2DScene } from './scene/comic2dScene';
import { actionIdToShopFx } from './scene/shopInteractFx';
import { createSfx, resolveAmbientScene, type FolkPreviewKind, type ViralAudioKind } from './ui/audio';
import { buildClockView } from './ui/clock';
import { createDialogsController } from './ui/dialogs';
import type { EndingScreenController } from './ui/endingScreen';
import type { EpilogueController } from './ui/epilogue';
import { createHudController } from './ui/hud';
import type { PrologueController } from './ui/prologue';
import type { RosterController } from './ui/roster';
import { renderStage } from './ui/stage';
import { createSystemMascotController } from './ui/systemMascot';
import { createTitleScreenController } from './ui/titleScreen';

function playStreetEnterSfx(shopId: StreetShopId, fallback: 'paper' | 'wood' = 'wood') {
  const meta = STREET_SHOP_META[shopId];
  if (meta?.enterSfx === 'abacus') sfx.abacus();
  else if (meta?.enterSfx === 'tea') sfx.teaPour();
  else if (meta?.enterSfx === 'bell') sfx.bellChime();
  else if (meta?.enterSfx === 'incense') sfx.incenseTap();
  else if (meta?.enterSfx === 'wood') sfx.woodTap();
  else if (fallback === 'paper') sfx.paper();
  else sfx.woodTap();
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const sfx = createSfx();
const hud = createHudController();

// 按需懒加载水墨序幕与终局卷轴，避免 ~79 KB 剧场渲染代码阻塞首屏
let prologueCtrl: PrologueController | null = null;
let prologuePromise: Promise<PrologueController> | null = null;
let prologueLoading = false;
function loadPrologue(): Promise<PrologueController> {
  if (prologueCtrl) return Promise.resolve(prologueCtrl);
  if (!prologuePromise) {
    prologuePromise = import('./ui/prologue')
      .then(({ createPrologueController }) => {
        prologueCtrl = createPrologueController(sfx);
        return prologueCtrl;
      })
      .catch((err) => {
        prologuePromise = null;
        throw err;
      });
  }
  return prologuePromise;
}
const prologue = {
  play(onComplete: () => void) {
    if (prologueCtrl) {
      prologueCtrl.play(onComplete);
      return;
    }
    if (prologueLoading) return;
    prologueLoading = true;
    syncClockHud();
    void loadPrologue()
      .then((ctrl) => {
        prologueLoading = false;
        ctrl.play(onComplete);
        syncClockHud();
      })
      .catch(() => {
        prologueLoading = false;
        onComplete();
        syncClockHud();
      });
  },
  isOpen(): boolean {
    return prologueLoading || Boolean(prologueCtrl?.isOpen());
  }
};

let epilogueCtrl: EpilogueController | null = null;
let epiloguePromise: Promise<EpilogueController> | null = null;
let epilogueLoading = false;
function loadEpilogue(): Promise<EpilogueController> {
  if (epilogueCtrl) return Promise.resolve(epilogueCtrl);
  if (!epiloguePromise) {
    epiloguePromise = import('./ui/epilogue')
      .then(({ createEpilogueController }) => {
        epilogueCtrl = createEpilogueController(sfx);
        return epilogueCtrl;
      })
      .catch((err) => {
        epiloguePromise = null;
        throw err;
      });
  }
  return epiloguePromise;
}
const epilogue = {
  play(curState: GameState, onComplete?: () => void) {
    if (epilogueCtrl) {
      epilogueCtrl.play(curState, onComplete);
      return;
    }
    if (epilogueLoading) return;
    epilogueLoading = true;
    syncClockHud();
    void loadEpilogue()
      .then((ctrl) => {
        epilogueLoading = false;
        ctrl.play(curState, onComplete);
        syncClockHud();
      })
      .catch(() => {
        epilogueLoading = false;
        onComplete?.();
        syncClockHud();
      });
  },
  exportSummaryCard(curState: GameState, onExported: () => void) {
    void loadEpilogue()
      .then((ctrl) => {
        if (ctrl.exportSummaryCard(curState)) onExported();
      })
      .catch(() => {
        // ignore transient dynamic import failure
      });
  },
  isOpen(): boolean {
    return epilogueLoading || Boolean(epilogueCtrl?.isOpen());
  }
};
let endingScreenCtrl: EndingScreenController | null = null;
let endingScreenPromise: Promise<EndingScreenController> | null = null;
let pendingEndingSync: { screen: StageView; onRunMove: (move: ActionOption) => void } | null = null;
function loadEndingScreen(): Promise<EndingScreenController> {
  if (endingScreenCtrl) return Promise.resolve(endingScreenCtrl);
  if (!endingScreenPromise) {
    endingScreenPromise = import('./ui/endingScreen')
      .then(({ createEndingScreenController }) => {
        endingScreenCtrl = createEndingScreenController((kind) => {
          if (kind === 'ledger') byId('open-ledger').click();
          else if (kind === 'settings') byId('open-settings').click();
          else {
            sfx.paper();
            dialogs.openSystemShop(state);
            syncClockHud();
          }
        });
        return endingScreenCtrl;
      })
      .catch((err) => {
        endingScreenPromise = null;
        throw err;
      });
  }
  return endingScreenPromise;
}
const endingScreen = {
  sync(curState: GameState, screen: StageView, onRunMove: (move: ActionOption) => void) {
    const isEnded = curState.phase === 'end' || curState.phase === 'bad_end';
    if (!isEnded) {
      pendingEndingSync = null;
      endingScreenCtrl?.sync(curState, screen, onRunMove);
      return;
    }
    if (endingScreenCtrl) {
      endingScreenCtrl.sync(curState, screen, onRunMove);
      return;
    }
    pendingEndingSync = { screen, onRunMove };
    void loadEndingScreen()
      .then((ctrl) => {
        if (pendingEndingSync && (state.phase === 'end' || state.phase === 'bad_end')) {
          ctrl.sync(state, pendingEndingSync.screen, pendingEndingSync.onRunMove);
          syncClockHud();
        }
      })
      .catch(() => {
        // ignore transient dynamic import failure
      });
  },
  isActive(): boolean {
    return Boolean(endingScreenCtrl?.isActive());
  },
  setFxPaused(paused: boolean) {
    endingScreenCtrl?.setFxPaused(paused);
  }
};

let rosterCtrl: RosterController | null = null;
let rosterPromise: Promise<RosterController> | null = null;
function loadRoster(): Promise<RosterController> {
  if (rosterCtrl) return Promise.resolve(rosterCtrl);
  if (!rosterPromise) {
    rosterPromise = import('./ui/roster')
      .then(({ createRosterController }) => {
        rosterCtrl = createRosterController(() => sfx.paper());
        return rosterCtrl;
      })
      .catch((err) => {
        rosterPromise = null;
        throw err;
      });
  }
  return rosterPromise;
}
const roster = {
  sync(curState: GameState, initialCharId?: string) {
    if (rosterCtrl) {
      rosterCtrl.sync(curState, initialCharId);
      return;
    }
    void loadRoster()
      .then((ctrl) => {
        ctrl.sync(state, initialCharId);
      })
      .catch(() => {});
  },
  selectCharacter(curState: GameState, charId: string) {
    if (rosterCtrl) {
      rosterCtrl.selectCharacter(curState, charId);
      return;
    }
    void loadRoster()
      .then((ctrl) => {
        ctrl.selectCharacter(state, charId);
      })
      .catch(() => {});
  }
};
const systemMascot = createSystemMascotController(() => {
  sfx.paper();
  dialogs.openSystemShop(state);
  syncClockHud();
});
const titleScreen = createTitleScreenController({
  onContinue: () => {
    sfx.paper();
    syncAmbientAudio();
    syncClockHud();
    syncGuideRibbon();
    document.getElementById('stage-title')?.focus({ preventScroll: true });
  },
  onNewGame: (difficulty) => {
    startFreshRun({ difficulty }, true);
  },
  onEndless: () => {
    hideBodyAnomalyBanner();
    clearSavedRun();
    state = createRun('d16_endless');
    state.introSeen = true;
    hud.resetDeltas();
    dialogs.markLogSeen(state.log.length);
    sfx.stamp();
    render();
    byId('stage').scrollTop = 0;
  },
  onOpenSettings: () => {
    sfx.paper();
    dialogs.openSettings(state);
    syncClockHud();
  },
  onReplayPrologue: () => {
    prologue.play(() => {
      state.introSeen = true;
      saveRun(state);
      syncClockHud();
      syncGuideRibbon();
    });
    syncClockHud();
  }
});
document.getElementById('aqi-live-strip')?.addEventListener('click', (event) => {
  if ((event.target as HTMLElement).closest('#guide-dismiss')) return;
  const strip = event.currentTarget as HTMLElement;
  if (strip.dataset.mode === 'guide') return;
  sfx.paper();
  dialogs.openSystemShop(state);
  syncClockHud();
});
document.body.classList.add('style-comic2d');
const sceneCtrl = createComic2DScene(
  byId('game-world'),
  byId('scene'),
  byId('world-markers'),
  (kind) => {
    if (kind === 'door_knock') sfx.knock();
    else if (kind === 'cold_draft') sfx.gust();
    else if (kind === 'window_handprint') sfx.slap();
    else if (kind === 'horse_glance' || kind === 'doll_tilt') sfx.creak();
  },
  () => {
    if (state.phase !== 'day' || state.selectedOrderId) return;
    state.dayTab = 'street';
    state.dialogueStep = 0;
    sfx.creak();
    sfx.paper();
    render();
  },
  (propSfx) => {
    if (propSfx === 'lantern') sfx.lanternSway();
    else if (propSfx === 'incense') sfx.incenseTap();
    else if (propSfx === 'flame') sfx.flameFlare();
    else if (propSfx === 'bell') sfx.bellChime();
    else if (propSfx === 'wood') sfx.woodTap();
    else if (propSfx === 'creak') sfx.creak();
    else sfx.paper();
  },
  (shopId: StreetShopId) => {
    if (state.phase !== 'day' || state.dayTab !== 'street') return;
    openStreetShop(state, shopId);
    playStreetEnterSfx(shopId, 'paper');
    render();
  },
  (eerie: boolean) => sfx.talkTick(eerie),
  (propId, clickCount, night) => {
    systemMascot.reactToShopProp(propId, clickCount, night);
  }
);

let state: GameState = loadRun();
let currentActions = new Map<string, ActionOption>();

function isModalPaused(): boolean {
  return titleScreen.isOpen() || prologue.isOpen() || epilogue.isOpen() || Boolean(dialogs.isAnyOpen()) || document.hidden;
}

function isReadingDialogue(): boolean {
  return (
    (state.phase === 'day' && state.dayTab === 'orders' && Boolean(state.selectedOrderId)) ||
    (state.phase === 'day' && state.dayTab === 'street' && Boolean(state.activeStreetShop)) ||
    (state.phase === 'board' && Boolean(state.selectedNightOrderId))
  );
}

function isClockPaused(): boolean {
  return isModalPaused() || isReadingDialogue() || state.phase === 'site';
}

function syncClockHud() {
  const modalPaused = isModalPaused();
  const inSite = !modalPaused && state.phase === 'site';
  const reading = !modalPaused && !inSite && isReadingDialogue();
  sceneCtrl?.setPaused(modalPaused || endingScreen.isActive());
  systemMascot.setPaused(modalPaused || endingScreen.isActive());
  endingScreen.setFxPaused(modalPaused);
  const pauseTag = inSite
    ? t('clock.pauseSite')
    : reading
      ? t('clock.pauseRead')
      : t('clock.pauseGeneric');
  hud.renderClock(buildClockView(state, modalPaused || inSite || reading, pauseTag));
}

function startFreshRun(options: CreateRunOptions = {}, playPrologue = true) {
  titleScreen.close();
  hideBodyAnomalyBanner();
  clearSavedRun();
  state = createRun('d1_full', options);
  if (!playPrologue) {
    state.introSeen = true;
  }
  hud.resetDeltas();
  dialogs.markLogSeen(state.log.length);
  sfx.stamp();
  render();
  byId('stage').scrollTop = 0;
  if (playPrologue) {
    prologue.play(() => {
      state.introSeen = true;
      saveRun(state);
      syncClockHud();
      syncGuideRibbon();
      document.getElementById('stage-title')?.focus({ preventScroll: true });
    });
  }
  syncClockHud();
  syncGuideRibbon();
}

const dialogs = createDialogsController(
  (supplyId) => {
    if (redeemSystemSupply(state, supplyId)) {
      sfx.reward();
      render();
      return true;
    }
    return false;
  },
  (upgradeId) => {
    if (buyShopUpgrade(state, upgradeId)) {
      sfx.stamp();
      sfx.bellChime();
      sceneCtrl?.triggerShopActionFx('upgrade');
      render();
      return true;
    }
    return false;
  },
  () => {
    prologue.play(() => {
      state.introSeen = true;
      saveRun(state);
      syncClockHud();
    });
    syncClockHud();
  },
  startFreshRun,
  () => sfx.paper(),
  {
    onLearnSkill: (skillId) => {
      if (learnSystemSkill(state, skillId)) {
        sfx.stamp();
        sfx.reward();
        render();
        return true;
      }
      return false;
    },
    onIntelScan: () => {
      if (scanTonightTrapIntel(state)) {
        sfx.reward();
        render();
        return true;
      }
      return false;
    },
    onIntelForecast: () => {
      if (forecastTomorrowIntel(state)) {
        sfx.reward();
        render();
        return true;
      }
      return false;
    },
    onDecryptIntel: (docId) => {
      if (decryptTownIntel(state, docId)) {
        sfx.stamp();
        render();
        return true;
      }
      return false;
    },
    onDecryptDiary: (pageId) => {
      if (decryptDiaryPage(state, pageId)) {
        sfx.stamp();
        sfx.omen();
        render();
        return true;
      }
      return false;
    },
    onBuyTool: (toolId) => {
      if (buyInspectionTool(state, toolId)) {
        sfx.stamp();
        sfx.reward();
        sceneCtrl?.triggerShopActionFx('upgrade');
        render();
        return true;
      }
      return false;
    },
    onInfuseExp: () => {
      const res = infuseSystemExp(state);
      if (res.ok) {
        if (res.leveledUp) {
          sfx.stamp();
          sfx.reward();
          sfx.bellChime();
          sceneCtrl?.triggerShopActionFx('upgrade');
          if (res.level >= 12 && !state.endless) {
            state.message = t('hud.maxLevelMsg');
          }
        } else {
          sfx.paper();
        }
        render();
      }
      return res;
    },
    onInspectCharacter: (characterId) => {
      sfx.paper();
      roster.selectCharacter(state, characterId);
    },
    onSyncRoster: (st) => {
      roster.sync(st);
    },
    onStartConfiguredRun: (options) => {
      titleScreen.close();
      startFreshRun(options, false);
    },
    onStartEndlessRun: (options) => {
      titleScreen.close();
      hideBodyAnomalyBanner();
      clearSavedRun();
      state = createRun('d16_endless', options);
      state.introSeen = true;
      hud.resetDeltas();
      dialogs.markLogSeen(state.log.length);
      sfx.stamp();
      syncAmbientAudio();
      render();
      syncClockHud();
      syncGuideRibbon();
      byId('stage').scrollTop = 0;
    },
    onStartScenario: (scenarioId) => {
      titleScreen.close();
      hideBodyAnomalyBanner();
      state = createRun(scenarioId);
      state.introSeen = scenarioId !== 'd1_full';
      saveRun(state);
      hud.resetDeltas();
      dialogs.markLogSeen(state.log.length);
      sfx.stamp();
      syncAmbientAudio();
      render();
      syncClockHud();
      syncGuideRibbon();
      byId('stage').scrollTop = 0;
    },
    onSwitchSaveSlot: (slot) => {
      titleScreen.close();
      hideBodyAnomalyBanner();
      setActiveSaveSlot(slot);
      state = loadRun(slot);
      hud.resetDeltas();
      dialogs.markLogSeen(state.log.length);
      sfx.paper();
      syncAmbientAudio();
      render();
      syncClockHud();
      syncGuideRibbon();
      byId('stage').scrollTop = 0;
    },
    onSaveToSlot: (slot) => {
      saveRun(state, slot);
      sfx.stamp();
      state.message = t('settings.slotSavedMsg', { slot });
      titleScreen.refresh(state);
      render();
    },
    onClearSaveSlot: (slot) => {
      clearSavedRun(slot);
      titleScreen.refresh(state);
      sfx.paper();
    },
    onImportBackup: (code) => {
      const res = importBackupCode(code);
      if (!res.ok) {
        sfx.warn();
        return { ok: false, message: res.error };
      }
      titleScreen.close();
      hideBodyAnomalyBanner();
      state = res.state;
      hud.resetDeltas();
      dialogs.markLogSeen(state.log.length);
      sfx.stamp();
      render();
      byId('stage').scrollTop = 0;
      return { ok: true, message: t('settings.backupImported') };
    },
    onTearSound: () => sfx.paperTear(),
    onTokenEchoSound: (sound) => {
      if (sound === 'paper') sfx.paper();
      else if (sound === 'stamp') sfx.stamp();
      else if (sound === 'reward') sfx.reward();
      else if (sound === 'creak') sfx.creak();
      else if (sound === 'knock') sfx.knock();
      else if (sound === 'omen') sfx.omen();
    }
  }
);

  const anomalyBannerEl = document.getElementById('body-anomaly-banner') as HTMLElement | null;
  const anomalyTagEl = document.getElementById('ba-tag') as HTMLElement | null;
  const anomalyTextEl = document.getElementById('ba-text') as HTMLElement | null;
  const anomalyCloseEl = document.getElementById('ba-close') as HTMLButtonElement | null;
  const craftToastEl = document.getElementById('craft-ritual-toast') as HTMLElement | null;
  const stageFxLayerEl = document.getElementById('stage-fx-layer') as HTMLElement | null;
  let anomalyTimer = 0;
  let craftTimers: number[] = [];

  function hideBodyAnomalyBanner() {
    window.clearTimeout(anomalyTimer);
    if (anomalyBannerEl) anomalyBannerEl.hidden = true;
  }

  function triggerStageFx(kind: 'seal' | 'banish' | 'omen', sealChar = '镇') {
    if (!stageFxLayerEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = document.createElement('div');
    node.className = `stage-fx-pulse fx-${kind}`;
    if (kind === 'seal') {
      node.innerHTML = `<span class="sfx-ring"></span><span class="sfx-ring delay"></span><span class="sfx-seal">${sealChar}</span>`;
    } else if (kind === 'banish') {
      node.innerHTML = `<span class="sfx-banish-wave"></span><span class="sfx-seal banish">${sealChar}</span>`;
    } else {
      node.innerHTML = `<span class="sfx-omen-wash"></span>`;
    }
    stageFxLayerEl.append(node);
    window.setTimeout(() => node.remove(), 1150);
  }

  anomalyCloseEl?.addEventListener('click', () => {
    if (anomalyBannerEl) anomalyBannerEl.hidden = true;
    window.clearTimeout(anomalyTimer);
  });

  function syncRecognitionImmersion() {
    const recog = computeRecognitionState(state);
    const diaryCount = (state.diaryPageIds ?? []).length;
    const tier =
      diaryCount >= 5
        ? 'normal'
        : recog.pct >= 85
          ? 'critical'
          : recog.pct >= 60
            ? 'uneasy'
            : 'normal';
    document.body.dataset.recogTier = tier;
  }

  function maybeShowBodyAnomaly() {
    if (!anomalyBannerEl || !anomalyTagEl || !anomalyTextEl) return;
    if (titleScreen.isOpen() || prologue.isOpen() || epilogue.isOpen() || endingScreen.isActive()) return;
    if (state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end') return;
    state.seenAnomalyDays ??= [];
    if (state.seenAnomalyDays.includes(state.day)) return;
    const rawBeat = getBodyAnomalyForDay(state.day);
    if (!rawBeat) return;
    const beat = localizeBodyAnomaly(rawBeat);
    state.seenAnomalyDays.push(state.day);
    const logLine = `D${state.day} · 【${t('hud.anomalyTag')} · ${beat.title}】${beat.whisper}`;
    if (!state.log.includes(logLine)) {
      state.log.push(logLine);
    }
    anomalyTagEl.textContent = t('hud.anomalyTagPrefix', { title: beat.title });
    anomalyTextEl.textContent = beat.whisper;
    anomalyBannerEl.hidden = false;
    window.clearTimeout(anomalyTimer);
    anomalyTimer = window.setTimeout(() => {
      if (anomalyBannerEl) anomalyBannerEl.hidden = true;
    }, 9000);
  }

  function playCraftRitualToast() {
    if (!craftToastEl) return;
    for (const t of craftTimers) window.clearTimeout(t);
    craftTimers = [];
    const steps = Array.from(craftToastEl.querySelectorAll<HTMLElement>('.cr-step'));
    steps.forEach((s) => s.classList.remove('lit'));
    craftToastEl.hidden = false;
    steps.forEach((step, idx) => {
      craftTimers.push(
        window.setTimeout(() => {
          step.classList.add('lit');
        }, idx * 240)
      );
    });
    craftTimers.push(
      window.setTimeout(() => {
        craftToastEl.hidden = true;
      }, 1150)
    );
  }

function syncAmbientAudio() {
  const spec = resolveAmbientScene(state, document.hidden);
  sfx.setAmbient(spec.mode, { rainy: spec.rainy, label: spec.label });
  hud.syncAudioUI(sfx);
}

function syncGuideRibbon() {
  const aqiStrip = document.getElementById('aqi-live-strip');
  const aqiTag = document.getElementById('aqi-live-tag');
  const aqiText = document.getElementById('aqi-live-text');
  const dismissBtn = document.getElementById('guide-dismiss');
  document.querySelectorAll('.guide-pulse').forEach((el) => el.classList.remove('guide-pulse'));
  if (!aqiStrip || !aqiText) return;

  const isUrgent = (state.ration === 0 || state.h >= 12) && state.phase !== 'end' && state.phase !== 'bad_end';
  const tip = prologue.isOpen() || epilogue.isOpen() ? null : getDayOneGuideTip(state);
  if (!tip) {
    if (aqiStrip.dataset.mode === 'guide') {
      aqiStrip.hidden = true;
      delete aqiStrip.dataset.mode;
    }
    if (dismissBtn) dismissBtn.hidden = true;
    return;
  }

  if (!isUrgent) {
    aqiStrip.hidden = false;
    aqiStrip.dataset.tone = 'guide';
    aqiStrip.dataset.mode = 'guide';
    if (aqiTag) aqiTag.textContent = t('hud.aqiStepTag', { step: tip.step, total: tip.total });
    aqiText.textContent = t('hud.aqiQuote', { text: tip.text });
    if (dismissBtn) dismissBtn.hidden = false;
  }

  if (tip.highlightSelector) {
    const target = document.querySelector<HTMLElement>(tip.highlightSelector);
    if (target && !target.hidden) {
      target.classList.add('guide-pulse');
    }
  }
}

function render() {
  const screen = getStageView(
    state,
    () => {
      startFreshRun();
    },
    {
      onReplayEpilogue: () => {
        epilogue.play(state, () => {
          syncClockHud();
          syncGuideRibbon();
        });
        syncClockHud();
      },
      onExportSummaryCard: () => {
        epilogue.exportSummaryCard(state, () => {
          sfx.stamp();
          state.message = t('hud.exportedMsg');
          render();
        });
      }
    }
  );
  hud.render(state, screen);
  syncAmbientAudio();
  currentActions = renderStage(
    byId('stage'),
    state,
    screen,
    Boolean(byId('scene').dataset.renderer),
    (actionId, active) => sceneCtrl?.highlight(actionId, active)
  );
  dialogs.renderLedger(state);
  dialogs.renderSystemShop(state);
  systemMascot.sync(state);
  endingScreen.sync(state, screen, runMove);
  sceneCtrl?.sync(state, screen.moves, screen.dialogue);
  syncRecognitionImmersion();
  maybeShowBodyAnomaly();
  syncClockHud();
  syncGuideRibbon();
  saveRun(state);
}

function resolveViralAudio(moveId: string): ViralAudioKind | null {
  if (moveId === 'pick_night_n_vir_courier' || moveId === 'vir-five-star') return 'courier';
  if (moveId === 'pick_night_n_vir_surgeon' || moveId === 'vir-refuse-pill') return 'surgeon';
  if (moveId === 'pick_night_n_vir_senior' || moveId === 'vir-listen-elegy') return 'senior';
  if (moveId === 'pick_night_n_vir_zodiac_goat' || moveId === 'vir-rule-bet') return 'zodiac_goat';
  if (moveId === 'pick_night_n_vir_jester' || moveId === 'vir-counter-bluff') return 'jester';
  if (moveId === 'pick_night_n_vir_puppets' || moveId === 'vir-cut-echo') return 'puppets';
  if (moveId === 'pick_night_n_vir_drowned_student' || moveId === 'vir-paper-boat') return 'drowned_student';
  return null;
}

function runMove(move: ActionOption) {
  const prevPhase = state.phase;
  const prevDay = state.day;
  const prevPts = state.pts;
  const prevThreat = state.threat;
  const viralAudio = resolveViralAudio(move.id);
  move.run();
  if (dialogs.isAnyOpen()?.id === 'settings-dialog') return;

  if (state.phase === 'bad_end' && prevPhase !== 'bad_end') {
    sfx.badEnd();
    sfx.threatThump(true);
    sceneCtrl?.triggerScreenShake('heavy');
    render();
    epilogue.play(state, () => {
      syncClockHud();
      syncGuideRibbon();
      document.getElementById('stage-title')?.focus({ preventScroll: true });
    });
    syncClockHud();
    return;
  } else if (state.phase === 'end' && prevPhase !== 'end') {
    sfx.stamp();
    render();
    epilogue.play(state, () => {
      syncClockHud();
      syncGuideRibbon();
      document.getElementById('stage-title')?.focus({ preventScroll: true });
    });
    syncClockHud();
    return;
  } else if (prevPhase === 'day' && state.phase === 'board') {
    sfx.lock();
    sceneCtrl?.triggerShopActionFx('door_ward');
    const nextNight = getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    const atm = state.nightAtmosphere;
    hud.showTransition(
      atm === 'quiet'
        ? t('transition.quietSeal')
        : nextNight.peak
          ? t('transition.peakSeal')
          : t('transition.nightSeal'),
      t('transition.nightKicker'),
      atm === 'quiet'
        ? state.todayNightOrders.length === 0
          ? t('transition.nightTitleQuietEmpty')
          : t('transition.nightTitleQuietPending')
        : atm === 'single'
          ? t('transition.nightTitleSingle')
          : nextNight.peak
            ? t('transition.nightTitlePeak')
            : t('transition.nightTitleNormal'),
      atm === 'quiet'
        ? state.tonightEvent?.detail ?? t('transition.nightSubQuiet')
        : nextNight.peak
          ? t('transition.nightSubPeak')
          : t('transition.nightSubNormal')
    );
  } else if (prevPhase === 'settle' && state.phase === 'board') {
    sfx.lock();
    sceneCtrl?.triggerShopActionFx('door_ward');
    hud.showTransition(
      t('transition.secondNightSeal'),
      t('transition.secondNightKicker'),
      t('transition.secondNightTitle'),
      t('transition.secondNightSub')
    );
  } else if (prevPhase === 'site' && state.phase === 'site' && state.threat > prevThreat) {
    sfx.omen();
    sfx.threatThump(true);
    triggerStageFx('omen', '忌');
    sceneCtrl?.triggerShopActionFx('omen_chill');
    sceneCtrl?.triggerScreenShake('heavy');
  } else if (prevPhase === 'board' && state.phase === 'site') {
    sfx.omen();
    sfx.threatThump(true);
    sceneCtrl?.triggerScreenShake('light');
    const meta = getDayMeta(state.day, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    hud.showTransition(
      t('transition.siteSeal'),
      t('transition.siteKicker'),
      localizeDayMeta(state.day, meta).title,
      t('transition.siteSub')
    );
  } else if (prevPhase !== 'settle' && state.phase === 'settle') {
    if (
      state.outcomes[state.day] === 'success' ||
      state.outcomes[state.day] === 'rested' ||
      state.outcomes[state.day] === 'quiet'
    ) {
      sfx.reward();
    } else {
      sfx.omen();
    }
  } else if (prevDay !== state.day) {
    sfx.dawn();
    render();
    dialogs.openDawnRitual(state, prevDay, state.outcomes[prevDay], () => {
      sfx.paper();
      syncClockHud();
      document.getElementById('stage-title')?.focus({ preventScroll: true });
      byId('stage').scrollTop = 0;
    });
    return;
  } else if (move.id.startsWith('defer_night_') && state.pts > prevPts) {
    sfx.reward();
    sfx.gust();
    triggerStageFx('banish', '破');
    sceneCtrl?.triggerShopActionFx('bell_ring');
    sceneCtrl?.triggerScreenShake('light');
  } else if (
    move.id.startsWith('accept_later_') ||
    move.id.startsWith('extend_day_') ||
    move.id.startsWith('defer_night_')
  ) {
    sfx.stamp();
  } else if (move.id.startsWith('reject_night_') && state.pts > prevPts) {
    sfx.reward();
    sfx.gust();
    triggerStageFx('banish', '破');
    sceneCtrl?.triggerShopActionFx('bell_ring');
    sceneCtrl?.triggerScreenShake('light');
  } else if (move.id.startsWith('reject_night_')) {
    sfx.omen();
    sfx.threatThump(true);
    triggerStageFx('omen', '忌');
    sceneCtrl?.triggerShopActionFx('omen_chill');
    sceneCtrl?.triggerScreenShake('heavy');
  } else if (move.id.startsWith('choose_blessing_')) {
    sfx.reward();
    sfx.stamp();
    triggerStageFx('banish', '福');
  } else if (move.id.startsWith('inspect_red_thread_')) {
    sfx.redThreadSnap();
    const targetOrderId = move.id.slice('inspect_red_thread_'.length);
    const isTrap = Boolean(getNightOrderById(targetOrderId)?.isTrap);
    sceneCtrl?.triggerInspectFx('red_thread', isTrap);
  } else if (move.id.startsWith('inspect_bronze_mirror_')) {
    sfx.mirrorReveal();
    const targetOrderId = move.id.slice('inspect_bronze_mirror_'.length);
    const isTrap = Boolean(getNightOrderById(targetOrderId)?.isTrap);
    sceneCtrl?.triggerInspectFx('bronze_mirror', isTrap);
  } else if (move.id.startsWith('pick_night_')) {
    const targetOrderId = move.id.slice('pick_night_'.length);
    const pickedOrder = getNightOrderById(targetOrderId);
    const mainOrder = getScheduledNightOrder(state.day, state.h, {
      endless: Boolean(state.endless),
      isMaxLevel: computeSystemLevel(state).isMax
    });
    const canSenseTrapSound = hasSkill(state, 'sight_echo') || (state.scannedTrapDays ?? []).includes(state.day);
    if (viralAudio) sfx.viralCue(viralAudio);
    else if (pickedOrder?.isTrap && canSenseTrapSound) {
      sfx.knock();
      window.setTimeout(() => sfx.creak(), 160);
    } else if (mainOrder.peak && (pickedOrder?.peak || pickedOrder?.isTrap)) {
      sfx.omen();
    } else {
      sfx.knock();
    }
  } else if (move.id === 'burn-five-diaries') {
    sfx.stamp();
    sfx.reward();
    sfx.threatThump(true);
    triggerStageFx('banish', '破');
    sceneCtrl?.triggerShopActionFx('bell_ring');
    sceneCtrl?.triggerScreenShake('heavy');
  } else if (move.id.startsWith('vir-') && viralAudio) {
    sfx.viralCue(viralAudio);
    sfx.stamp();
    triggerStageFx('seal', '契');
    sceneCtrl?.triggerShopActionFx('bell_ring');
    sceneCtrl?.triggerScreenShake('light');
  } else if (move.id === 'advance_night_dialogue') {
    sfx.creak();
  } else if (move.id === 'leave_street_shop') {
    sfx.creak();
  } else if (move.id.startsWith('enter_shop_')) {
    const sid = move.id.slice('enter_shop_'.length) as StreetShopId;
    playStreetEnterSfx(sid, 'wood');
  } else if (move.id.startsWith('chat_street_')) {
    const mood = state.streetShopReply?.mood;
    if (mood === 'eerie') sfx.creak();
    else if (mood === 'pleased') sfx.woodTap();
    else sfx.paper();
  } else if (move.id === 'supply_small' || move.id === 'supply_large') {
    sfx.abacus();
  } else if (move.id === 'explore_teahouse') {
    sfx.teaPour();
  } else if (move.id === 'explore_shrine') {
    sfx.bellChime();
  } else if (move.id === 'incense_dirty_supply' || move.id === 'incense_shift_heat') {
    sfx.incenseTap();
  } else if (move.id === 'settle_clean_shop') {
    sfx.incenseTap();
    sfx.bellChime();
    sceneCtrl?.triggerShopActionFx('incense');
    triggerStageFx('banish', '净');
  } else if (move.id === 'settle_tidy_free') {
    sfx.paper();
    sceneCtrl?.triggerShopActionFx('doll_rite');
  } else if (move.id === 'settle_hire_helper') {
    sfx.reward();
    sceneCtrl?.triggerShopActionFx('candle');
  } else if (move.id === 'settle_calm_helper') {
    sfx.teaPour();
    sceneCtrl?.triggerShopActionFx('candle');
  } else if (move.id === 'settle_wash_handle') {
    sfx.stamp();
    sfx.bellChime();
    sceneCtrl?.triggerShopActionFx('bell_ring');
    triggerStageFx('seal', '清');
  } else if (move.id === 'settle_plan_rest') {
    sfx.lock();
    sceneCtrl?.triggerShopActionFx('door_ward');
    triggerStageFx('seal', '歇');
  } else if (move.id === 'settle_use_card_chen') {
    sfx.reward();
    sceneCtrl?.triggerShopActionFx('upgrade');
  } else if (move.id === 'return_to_shop' || move.id === 'open_street') {
    sfx.creak();
    sfx.paper();
  } else if (state.pts > prevPts) {
    if (move.id.startsWith('craft_')) {
      playCraftRitualToast();
      sceneCtrl?.triggerShopActionFx('craft');
    } else {
      const shopFxKind = actionIdToShopFx(move.id);
      if (shopFxKind) sceneCtrl?.triggerShopActionFx(shopFxKind);
    }
    sfx.reward();
  } else if (
    move.id.startsWith('craft_') ||
    move.id.startsWith('vir-') ||
    [
      'seal',
      'deliver',
      'use-strip',
      'seat',
      'ward-door',
      'rite-orthodox',
      'use-ward-doll',
      'peak-veil-ward',
      'peak-trim-lamps',
      'peak-avert-chair',
      'skill-ward-flame',
      'skill-ward-decree',
      'incense',
      'calm-flame',
      'place-horse'
    ].includes(move.id)
  ) {
    if (move.id.startsWith('craft_')) {
      playCraftRitualToast();
      sceneCtrl?.triggerShopActionFx('craft');
    } else {
      triggerStageFx('seal', move.id === 'deliver' ? '交' : move.id === 'seal' ? '封' : '镇');
      const shopFxKind = actionIdToShopFx(move.id);
      if (shopFxKind) sceneCtrl?.triggerShopActionFx(shopFxKind);
    }
    sfx.stamp();
  } else {
    const shopFxKind = actionIdToShopFx(move.id);
    if (shopFxKind) sceneCtrl?.triggerShopActionFx(shopFxKind);
    sfx.paper();
  }

  // 夜履约局面升高（吃忌或压迫反噬）时触发克制震屏与闷响
  if (state.phase === 'site' && prevPhase === 'site') {
    if (state.threat > prevThreat) {
      sfx.threatThump(state.threat >= 4);
      sceneCtrl?.triggerScreenShake(state.threat >= 4 ? 'heavy' : 'light');
      sceneCtrl?.triggerShopActionFx('omen_chill');
    } else if (
      move.id === 'use-ward-doll' ||
      move.id === 'skill-ward-decree' ||
      move.id === 'skill-ward-seal' ||
      move.id === 'rite-orthodox'
    ) {
      sceneCtrl?.triggerScreenShake('light');
    }
  }

  render();

  if (prevPhase !== state.phase || prevDay !== state.day) {
    document.getElementById('stage-title')?.focus({ preventScroll: true });
    byId('stage').scrollTop = 0;
  } else {
    const actionsEl = document.getElementById('actions');
    const button = actionsEl?.querySelector<HTMLButtonElement>(`button[data-action="${move.id}"]`);
    if (button && !button.disabled) button.focus({ preventScroll: true });
    else document.getElementById('feedback')?.focus({ preventScroll: true });
  }
}

function tickPhaseClock() {
  const paused = isClockPaused();
  if (paused || (state.phase !== 'day' && state.phase !== 'board' && state.phase !== 'site')) {
    syncClockHud();
    return;
  }

  state.phaseRemainingSec = Math.max(0, state.phaseRemainingSec - 1);
  if (state.phaseRemainingSec > 0) {
    // 节流存盘：仅每 10 秒同步写入一次 localStorage，降低主线程序列化开销（切后台与卸载时另有兜底保存）
    if (state.phaseRemainingSec % 10 === 0) {
      saveRun(state, undefined, { syncMeta: false });
    }
    syncClockHud();
    return;
  }

  // 倒计时归零：自动切入下一时段
  if (state.phase === 'day') {
    flipToNight(state);
    sfx.lock();
    hud.showTransition(
      t('transition.autoNightSeal'),
      t('transition.autoNightKicker'),
      t('transition.autoNightTitle'),
      t('transition.autoNightSub')
    );
    render();
  } else if (state.phase === 'board') {
    const prevOutcomeCount = state.completedNightOrderIdsTonight?.length ?? 0;
    closeNightBoard(state);
    if (prevOutcomeCount >= 1 || state.outcomes[state.day] === 'quiet') {
      sfx.reward();
    } else {
      sfx.omen();
    }
    render();
  } else if (state.phase === 'site') {
    settleNight(state, 'failed');
    sfx.omen();
    render();
  }
}

document.getElementById('guide-dismiss')?.addEventListener('click', (event) => {
  event.stopPropagation();
  sfx.paper();
  dismissTutorial(state);
  saveRun(state);
  syncGuideRibbon();
});

byId('open-settings').addEventListener('click', () => {
  sfx.paper();
  dialogs.openSettings(state);
  syncClockHud();
});

byId('open-ledger').addEventListener('click', () => {
  sfx.paper();
  hud.renderLedgerResources(state);
  dialogs.openLedger(state);
  syncClockHud();
});

document.getElementById('hud-status-flags')?.addEventListener('click', (event) => {
  if (!(event.target as HTMLElement).closest('.hud-flag')) return;
  byId('open-ledger').click();
});

document.getElementById('almanac-day-progress')?.addEventListener('click', () => {
  sfx.paper();
  dialogs.openSystemShop(state, 'level');
  syncClockHud();
});

byId('toggle-audio').addEventListener('click', () => {
  sfx.toggle();
  syncAmbientAudio();
});

const audioVolumeEl = document.getElementById('audio-volume') as HTMLInputElement | null;
audioVolumeEl?.addEventListener('input', () => {
  sfx.setVolume(Number(audioVolumeEl.value) / 100);
  syncAmbientAudio();
});
audioVolumeEl?.addEventListener('change', () => {
  if (sfx.enabled && sfx.volume > 0) sfx.paper();
});

const audioAmbientEl = document.getElementById('audio-ambient-volume') as HTMLInputElement | null;
audioAmbientEl?.addEventListener('input', () => {
  sfx.setAmbientVolume(Number(audioAmbientEl.value) / 100);
  syncAmbientAudio();
});
audioAmbientEl?.addEventListener('change', () => {
  if (sfx.enabled && sfx.ambientVolume > 0) sfx.previewFolkCue('guqin');
});

const audioSfxEl = document.getElementById('audio-sfx-volume') as HTMLInputElement | null;
audioSfxEl?.addEventListener('input', () => {
  sfx.setSfxVolume(Number(audioSfxEl.value) / 100);
  hud.syncAudioUI(sfx);
});
audioSfxEl?.addEventListener('change', () => {
  if (sfx.enabled && sfx.sfxVolume > 0) sfx.stamp();
});

document.querySelectorAll<HTMLButtonElement>('[data-folk-preview]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.folkPreview as FolkPreviewKind | undefined;
    if (!kind) return;
    sfx.previewFolkCue(kind);
  });
});

byId('stage').addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  const move = button ? currentActions.get(button.dataset.action ?? '') : null;
  if (!move || move.reason) return;
  if (move.danger) {
    sfx.warn();
    dialogs.confirmDanger(move.danger, () => runMove(move));
    syncClockHud();
  } else {
    runMove(move);
  }
});

document.addEventListener('keydown', (event) => {
  if (titleScreen.isOpen() || prologue.isOpen() || epilogue.isOpen()) return;
  const targetEl = event.target as HTMLElement | null;
  if (targetEl?.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (byId('transition-curtain').classList.contains('show')) hud.hideTransition();
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  const openDialog = dialogs.isAnyOpen();
  const k = event.key.toLowerCase();

  if (openDialog?.id === 'ledger' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    dialogs.flipLedgerPage(event.key === 'ArrowRight' ? 1 : -1);
    return;
  }

  if (k === 'l') {
    if (openDialog && openDialog.id !== 'ledger') return;
    event.preventDefault();
    if (openDialog) openDialog.close();
    else byId('open-ledger').click();
  } else if (k === 's') {
    if (openDialog && openDialog.id !== 'system-shop') return;
    event.preventDefault();
    if (openDialog) openDialog.close();
    else {
      sfx.paper();
      dialogs.openSystemShop(state);
      syncClockHud();
    }
  } else if (k === 'o') {
    if (openDialog && openDialog.id !== 'settings-dialog') return;
    event.preventDefault();
    if (openDialog) openDialog.close();
    else byId('open-settings').click();
  } else if (k === 'r') {
    if (openDialog && openDialog.id !== 'system-shop') return;
    event.preventDefault();
    if (openDialog && dialogs.getActiveSystemTab() === 'visitors') {
      openDialog.close();
    } else {
      sfx.paper();
      const screen = getStageView(state, () => {});
      dialogs.openSystemShop(state, 'visitors');
      if (dialogs.getActiveSystemTab() === 'visitors') {
        roster.sync(state, screen.dialogue?.characterId);
      }
      syncClockHud();
    }
  } else if (k === 'escape' && !openDialog && state.phase === 'day' && state.dayTab === 'street' && state.activeStreetShop) {
    event.preventDefault();
    leaveStreetShop(state);
    sfx.creak();
    render();
  } else if (k === 'g' && !openDialog && state.phase === 'day' && !state.selectedOrderId) {
    event.preventDefault();
    state.dayTab = state.dayTab === 'street' ? 'orders' : 'street';
    state.streetZone = 'front';
    state.activeStreetShop = null;
    state.streetShopReply = null;
    state.dialogueStep = 0;
    sfx.creak();
    sfx.paper();
    render();
  } else if (
    !openDialog &&
    state.phase === 'day' &&
    state.dayTab === 'street' &&
    !state.activeStreetShop &&
    (event.key === 'ArrowRight' || k === 'd')
  ) {
    if (state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && state.streetZone !== 'back') {
      event.preventDefault();
      state.streetZone = 'back';
      state.streetShopReply = null;
      state.message = t('transition.streetEnterBack');
      sfx.paper();
      render();
    }
  } else if (
    !openDialog &&
    state.phase === 'day' &&
    state.dayTab === 'street' &&
    !state.activeStreetShop &&
    (event.key === 'ArrowLeft' || k === 'a')
  ) {
    if (state.streetZone === 'back') {
      event.preventDefault();
      state.streetZone = 'front';
      state.streetShopReply = null;
      state.message = t('transition.streetEnterFront');
      sfx.paper();
      render();
    }
  } else if (k === 'm') {
    if (openDialog && openDialog.id !== 'settings-dialog') return;
    event.preventDefault();
    byId('toggle-audio').click();
  } else if (!openDialog && /^[1-9]$/.test(event.key)) {
    if (endingScreen.isActive()) {
      const idx = Number(event.key) - 1;
      document.querySelectorAll<HTMLButtonElement>('#ending-actions .es-action-btn')[idx]?.click();
    } else {
      document.querySelector<HTMLButtonElement>(`#actions [data-key="${event.key}"]`)?.click();
    }
  }
});

document.querySelectorAll<HTMLDialogElement>('dialog').forEach((dlg) => {
  dlg.addEventListener('close', syncClockHud);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveRun(state);
  syncClockHud();
  syncAmbientAudio();
});
window.addEventListener('pagehide', () => saveRun(state));

function populateLocaleSelect(sel: HTMLSelectElement | null) {
  if (!sel) return;
  const pref = getLocalePreference();
  sel.replaceChildren();
  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = `${t('lang.auto')} (${LOCALE_NATIVE_NAMES[getSystemDetectedLocale()]})`;
  sel.append(autoOpt);
  for (const loc of SUPPORTED_LOCALES) {
    const opt = document.createElement('option');
    opt.value = loc;
    opt.textContent = LOCALE_NATIVE_NAMES[loc];
    sel.append(opt);
  }
  sel.value = pref;
}

function syncLocaleSelectors() {
  const tsSel = document.getElementById('ts-locale-select') as HTMLSelectElement | null;
  const settingsSel = document.getElementById('settings-locale-select') as HTMLSelectElement | null;
  populateLocaleSelect(tsSel);
  populateLocaleSelect(settingsSel);
  const hint = document.getElementById('settings-locale-hint');
  if (hint) {
    const pref = getLocalePreference();
    const curName = LOCALE_NATIVE_NAMES[getLocale()];
    hint.textContent =
      pref === 'auto'
        ? t('lang.autoDetected', { lang: curName })
        : t('lang.manual', { lang: curName });
  }
}

for (const id of ['ts-locale-select', 'settings-locale-select'] as const) {
  document.getElementById(id)?.addEventListener('change', (ev) => {
    const next = (ev.currentTarget as HTMLSelectElement).value as LocalePreference;
    sfx.paper();
    setLocalePreference(next);
  });
}

onLocaleChange(() => {
  applyDomI18n();
  syncLocaleSelectors();
  titleScreen.refresh(state);
  syncAmbientAudio();
  render();
  if (dialogs.isAnyOpen()?.id === 'settings-dialog') {
    dialogs.refreshSettings(state);
  }
  if (dialogs.isAnyOpen()?.id === 'system-shop' && rosterCtrl) {
    rosterCtrl.sync(state);
  }
  prologueCtrl?.redraw();
});

applyDomI18n();
syncLocaleSelectors();
dialogs.markLogSeen(state.log.length);
hud.syncAudioUI(sfx);
render();
window.setInterval(tickPhaseClock, 1000);
titleScreen.open(state);
syncClockHud();
