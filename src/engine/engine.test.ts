import { afterEach, describe, expect, it } from 'vitest';
import { CHARACTER_LIST, CHARACTER_PROFILES, getCharacterForDayOrder, getCharacterForNightOrder } from '../data/characters';
import { ALL_NIGHT_ORDERS, DAY_META, NIGHT_ORDERS, getScheduledNightOrder, getScheduledTrapOrder } from '../data/night';
import { DAY_ORDERS, ORDER_BY_ID } from '../data/orders';
import { getPortraitForCharacter } from '../data/portraits';
import { STREET_CAUSAL_ECHOES } from '../data/street';
import {
  DIARY_PAGES,
  INSPECTION_TOOLS,
  SYSTEM_LEVELS,
  SYSTEM_SKILLS,
  TOWN_INTEL_DOCS,
  YONGAN_SHOP_RULES,
  getCharacterUnlockLevel,
  isCharacterLevelUnlocked
} from '../data/systemShop';
import {
  computeGuestEntrancePose,
  getGuestEntranceDuration,
  resolveGuestEntranceId,
  type GuestEntranceId
} from '../scene/comic2d/guestEntrances';
import {
  DAY_DURATION_SEC,
  MAX_DIALOGUE_LINE_CHARS,
  NIGHT_DURATION_SEC,
  paginateDialogueBeats,
  visibleDialogueLength,
  STRICT_DAY_DURATION_SEC,
  STRICT_NIGHT_DURATION_SEC,
  buyInspectionTool,
  buyShopUpgrade,
  clearMetaArchive,
  clearSavedRun,
  computeInitialThreat,
  computeRecognitionState,
  computeSystemLevel,
  createRun,
  dawn,
  decryptDiaryPage,
  decryptTownIntel,
  dismissTutorial,
  evaluateEnding,
  exportBackupCode,
  exposeNightTrap,
  findPendingStreetEcho,
  flipToNight,
  forecastTomorrowIntel,
  fulfillDayOrder,
  getActiveSaveSlot,
  getDayOneGuideTip,
  getEndlessWave,
  getInheritableTokens,
  getLoreDecryptCost,
  getPhaseDurationSec,
  getStageView,
  getSystemDiagnostics,
  getSystemProgressUnlocks,
  getTokenCatalog,
  getWardDollCost,
  getWeatherEffect,
  importBackupCode,
  infuseSystemExp,
  learnSystemSkill,
  listSaveSlots,
  loadMetaArchive,
  loadRun,
  redeemSystemSupply,
  retireEndlessRun,
  rollbackToLastDay,
  rollEndlessEdicts,
  saveRun,
  scanTonightTrapIntel,
  setActiveSaveSlot,
  settleNight,
  startSite,
  syncMetaFromState
} from './index';
import { LEGACY_STORAGE_KEY, STORAGE_KEY, refreshDayOrders } from './state';
import { createSfx, resolveAmbientScene } from '../ui/audio';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

describe('Paperfire D1–D15 Engine (P0/P1/P2 Full Suite)', () => {
  it('initializes D1 full run with daytime living order pool and initial system state', () => {
    const state = createRun('d1_full');
    expect(state.day).toBe(1);
    expect(state.maxDay).toBe(15);
    expect(state.phase).toBe('day');
    expect(state.pts).toBe(24);
    expect(state.ration).toBe(2);
    expect(state.introSeen).toBe(false);
    expect(state.dailyQuests.length).toBe(3);
    expect(state.todayOrders.length).toBeGreaterThanOrEqual(2);
    expect(state.todayOrders).toContain('d1_chen_white');
  });

  it('supports crafting modes (standard, rush, fine, proxy) and auto-claims daytime system quest pts', () => {
    const state = createRun('d1_full');
    const order = ORDER_BY_ID.d1_chen_white;
    const initM = state.m;
    const initS = state.s;
    const initC = state.c;
    const initTy = state.ty;
    const initPts = state.pts;

    fulfillDayOrder(state, order, 'fine');
    expect(state.m).toBe(initM + order.payBase + 4);
    expect(state.s).toBe(initS - (order.needS + 1));
    expect(state.c).toBe(initC + 1);
    expect(state.ty).toBe(initTy + order.tyReward + 1);
    expect(state.completedOrders).toContain(order.id);
    // Order ptsReward (6) + fine bonus (2) + daytime quest reward (10) = +18 pts
    expect(state.pts).toBe(initPts + 18);
    expect(state.dailyQuests.find((q) => q.kind === 'day_order')?.claimed).toBe(true);
  });

  it('redeems survival supplies and ward doll via system points', () => {
    const state = createRun('d1_full');
    state.pts = 60;
    expect(redeemSystemSupply(state, 'sys_ration_1')).toBe(true);
    expect(state.ration).toBe(3);
    expect(state.pts).toBe(48);

    // Ward doll is gated until Lv.2 (50 EXP)
    expect(redeemSystemSupply(state, 'sys_ward_doll')).toBe(false);
    state.day = 2;
    state.sysExpBonus = 36; // 18 + 36 = 54 >= 50 (Lv.2)
    expect(redeemSystemSupply(state, 'sys_ward_doll')).toBe(true);
    expect(state.items.wardDoll).toBe(1);
    expect(state.pts).toBe(20);

    expect(redeemSystemSupply(state, 'sys_ration_3')).toBe(false); // costs 32 > 20
  });

  it('purchases permanent shop upgrades and applies passive effects', () => {
    const state = createRun('d1_full');
    state.day = 5;
    state.sysExpBonus = 270; // Lv.5 unlocks tall_cabinet, copper_bell, jade_censer, iron_bolt
    state.pts = 150;
    state.m = 200;

    expect(buyShopUpgrade(state, 'tall_cabinet')).toBe(true);
    expect(state.apMax).toBe(7);
    expect(state.ap).toBe(7);

    expect(buyShopUpgrade(state, 'copper_bell')).toBe(true);
    expect(buyShopUpgrade(state, 'jade_censer')).toBe(true);
    expect(buyShopUpgrade(state, 'iron_bolt')).toBe(true);
    expect(buyShopUpgrade(state, 'copper_bell')).toBe(false); // already owned

    // Copper bell reduces initial night threat by 1
    state.h = 6; // risk 2 + floor(6/6)=1 - bell(1) = 2
    expect(computeInitialThreat(state, NIGHT_ORDERS.n3_third_lamp)).toBe(2);

    // Jade censer automatically reduces H and raises C on dawn
    const prevH = state.h;
    const prevC = state.c;
    flipToNight(state);
    settleNight(state, 'success');
    const afterSettleH = state.h;
    dawn(state);
    expect(state.h).toBe(Math.max(0, afterSettleH - 1));
    expect(state.c).toBe(prevC + 1);
    expect(prevH).toBe(6);
  });

  it('consumes daily ration on dawn, penalizes starvation, triggers bad_end after 2 starved nights, and supports rollback', () => {
    const state = createRun('d1_full');
    state.ration = 0;

    // Night 1 starved -> starveStreak = 1, ap drops to apMax - 1, H +2
    flipToNight(state);
    settleNight(state, 'refused');
    const hBeforeDawn = state.h;
    dawn(state);
    expect(state.phase).toBe('day');
    expect(state.day).toBe(2);
    expect(state.starveStreak).toBe(1);
    expect(state.ap).toBe(state.apMax - 1);
    expect(state.h).toBe(hBeforeDawn + 2);

    // Night 2 starved again -> starveStreak = 2 -> bad_end!
    flipToNight(state);
    settleNight(state, 'refused');
    dawn(state);
    expect(state.phase).toBe('bad_end');
    expect(state.badEndReason).toContain('生存口粮');

    // Rollback restores Day 2 morning snapshot cleanly
    expect(rollbackToLastDay(state)).toBe(true);
    expect(state.phase).toBe('day');
    expect(state.day).toBe(2);
    expect(state.badEndReason).toBe('');
  });

  it('calculates Threat0 using design formula including proxy penalty and H scaling', () => {
    const state = createRun('d3_tight');
    state.usedProxyToday = true;
    // risk=2, H=12 -> floor(12/6)=2, proxy=+1 -> 5
    expect(computeInitialThreat(state, NIGHT_ORDERS.n3_third_lamp)).toBe(5);
  });

  it('completes D3 third lamp via prepared narrow strip route', () => {
    const state = createRun('d3_compare');
    state.dayTab = 'street';
    const streetMoves = getStageView(state, () => {}).moves;
    streetMoves.find((m) => m.id === 'inquire_liu')!.run();
    expect(state.informedDays).toContain(3);

    const streetMoves2 = getStageView(state, () => {}).moves;
    streetMoves2.find((m) => m.id === 'prepare_strip')!.run();
    expect(state.items.strip).toBe(1);

    flipToNight(state);
    startSite(state);
    expect(state.threat).toBe(3);

    getStageView(state, () => {}).moves.find((m) => m.id === 'use-strip')!.run();
    expect(state.threat).toBe(1);
    expect(state.steps).toContain('lamp');
    expect(state.steps).toContain('seated');

    getStageView(state, () => {}).moves.find((m) => m.id === 'use-paper')!.run();
    expect(state.threat).toBe(0);

    getStageView(state, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(state.phase).toBe('settle');
    expect(state.outcomes[3]).toBe('success');
    expect(state.favorCards).toContain('card_liu');
  });

  it('supports D4 empty-warehouse QA-07 recovery and resting scheduled from D3 settle avoids watched order', () => {
    const state = createRun('d4_empty');
    expect(state.m).toBe(0);
    expect(state.s).toBe(0);
    expect(state.todayOrders).toContain('d4_relief_self');

    fulfillDayOrder(state, ORDER_BY_ID.d4_relief_self, 'standard');
    expect(state.m).toBe(12);
    expect(state.s).toBe(0);
    // Use calm pill to drop H below 12 and avoid watched_door
    expect(redeemSystemSupply(state, 'sys_calm_pill')).toBe(true);
    expect(state.h).toBe(10);

    // Also verify scheduling rest during D3 settle carries into D4 and rests cleanly
    const d3State = createRun('d3_tight');
    flipToNight(d3State);
    settleNight(d3State, 'success'); // h drops to 11 (>= 10 -> settle_plan_rest available)
    getStageView(d3State, () => {}).moves.find((m) => m.id === 'settle_plan_rest')!.run();
    expect(d3State.restNextNight).toBe(true);
    expect(d3State.h).toBe(9);
    dawn(d3State);
    expect(d3State.day).toBe(4);
    expect(d3State.restTonight).toBe(true);

    flipToNight(d3State);
    expect(d3State.phase).toBe('settle');
    expect(d3State.outcomes[4]).toBe('rested');
  });

  it('waives audit automatically on dawn if player holds Wu stamp token', () => {
    const state = createRun('d2_story');
    state.tokens.push({ id: 'wu_stamp', name: '支书盖章卡', desc: '免抽查' });
    state.audit = true;
    dawn(state);
    expect(state.day).toBe(3);
    expect(state.audit).toBe(false);
    expect(state.tokens.some((t) => t.id === 'wu_stamp')).toBe(false);
  });

  it('reaches end summary cleanly after D5 short-run night settlement', () => {
    const state = createRun('d5_pressure');
    flipToNight(state);
    settleNight(state, 'success');
    dawn(state);
    expect(state.phase).toBe('end');
  });

  it('supports hiring helper in settle, nerve refusal <= 2, calming helper, and named favor cards', () => {
    const state = createRun('d1_full');
    state.day = 2; // Helper hiring opens from Day 2
    flipToNight(state);
    settleNight(state, 'success');
    getStageView(state, () => {}).moves.find((m) => m.id === 'settle_hire_helper')!.run();
    expect(state.helper.hired).toBe(true);
    expect(state.helper.nerve).toBe(6);

    dawn(state);
    // Lower nerve to 2 -> refused in night site
    state.helper.nerve = 2;
    flipToNight(state);
    startSite(state);
    const helperMove = getStageView(state, () => {}).moves.find((m) => m.id === 'helper-assist');
    expect(helperMove?.reason).toContain('拒上夜班');

    // Restore nerve & verify assist lowers threat
    state.helper.nerve = 5;
    state.threat = 2;
    getStageView(state, () => {}).moves.find((m) => m.id === 'helper-assist')!.run();
    expect(state.threat).toBe(1);
    expect(state.helper.nerve).toBe(4);

    // Calm helper during settle
    settleNight(state, 'success');
    getStageView(state, () => {}).moves.find((m) => m.id === 'settle_calm_helper')!.run();
    expect(state.helper.nerve).toBe(6);
  });

  it('completes D6 3-turn peak night (Paper Bride) using wardDoll/favor card and awards crimson_knot token', () => {
    const state = createRun('d6_peak');
    flipToNight(state);
    startSite(state);
    expect(state.turns).toBe(3);
    expect(state.threat).toBe(4); // risk 3 + floor(6/6)=1

    // Turn 1: use Liu favor card (-3 -> 1)
    getStageView(state, () => {}).moves.find((m) => m.id === 'use-card-liu')!.run();
    expect(state.threat).toBe(1);

    // Turn 2: orthodox rite (-3 -> 0, records rite_main)
    getStageView(state, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(state.threat).toBe(0);
    expect(state.steps).toContain('rite_main');

    // Turn 3: seal -> success + crimson_knot token!
    getStageView(state, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(state.phase).toBe('settle');
    expect(state.outcomes[6]).toBe('success');
    expect(state.tokens.some((t) => t.id === 'crimson_knot')).toBe(true);
  });

  it('auto-consumes wardDoll to absorb failure penalty on night fail', () => {
    const state = createRun('d6_peak');
    state.items.wardDoll = 1;
    const initTy = state.ty;
    flipToNight(state);
    settleNight(state, 'failed');
    expect(state.items.wardDoll).toBe(0);
    expect(state.ty).toBe(initTy); // reputation protected!
    expect(state.uneasy).toBe(false); // uneasy mark avoided!
    expect(state.lastSettleSummary).toContain('护身替纸人');
  });

  it('reaches D15 true ending cleanly after final grand ledger settlement', () => {
    const state = createRun('d15_final');
    flipToNight(state);
    startSite(state);
    // Copper bell (-1) + opera_mask_jade (-1) reduce threat from 3 -> 1
    expect(state.threat).toBe(1);

    getStageView(state, () => {}).moves.find((m) => m.id === 'audit-ledger')!.run();
    expect(state.threat).toBe(0);
    getStageView(state, () => {}).moves.find((m) => m.id === 'calm-flame')!.run();
    getStageView(state, () => {}).moves.find((m) => m.id === 'deliver')!.run();
    expect(state.phase).toBe('settle');
    expect(state.outcomes[15]).toBe('success');

    dawn(state);
    expect(state.phase).toBe('end');
    const endView = getStageView(state, () => {});
    expect(endView.title).toContain('真结局');
  });

  it('requires listening to daytime guest dialogue beats before accepting or declining an order', () => {
    const state = createRun('d1_full');
    const listMoves = getStageView(state, () => {}).moves;
    listMoves.find((m) => m.id === 'pick_d1_chen_white')!.run();
    expect(state.selectedOrderId).toBe('d1_chen_white');
    expect(state.dialogueStep).toBe(0);

    // While guest is still telling story, crafting buttons are locked behind advance_dialogue
    let view = getStageView(state, () => {});
    expect(view.dialogue?.speaker).toBe('陈婶');
    expect(view.dialogue?.finished).toBe(false);
    expect(view.dialogue!.total).toBeGreaterThan(3); // Long intro lines auto-paginate into crisp short boxes
    expect(view.moves.some((m) => m.id === 'advance_dialogue')).toBe(true);
    expect(view.moves.some((m) => m.id.startsWith('craft_std_'))).toBe(false);

    // Advance through all paginated boxes until finished
    let guard = 0;
    while (!view.dialogue?.finished && guard++ < 15) {
      view.moves.find((m) => m.id === 'advance_dialogue')!.run();
      view = getStageView(state, () => {});
    }

    // Now finished: accept/craft options and decline button are unlocked!
    expect(view.dialogue?.finished).toBe(true);
    expect(view.moves.some((m) => m.id === 'craft_std_d1_chen_white')).toBe(true);
    expect(view.moves.some((m) => m.id === 'back_to_orders')).toBe(true);
  });

  it('presents both real eerie order and lethal lure trap at night; exposing trap rewards pts and lowers yin', () => {
    const state = createRun('d1_full');
    flipToNight(state);
    expect(state.phase).toBe('board');
    expect(state.todayNightOrders.length).toBe(2);
    expect(state.todayNightOrders).toContain('n1_alley_sendoff');
    expect(state.todayNightOrders).toContain('trap_d1_niece');

    // Pick the trap guest and listen through all paginated beats
    const boardView = getStageView(state, () => {});
    boardView.moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    expect(state.selectedNightOrderId).toBe('trap_d1_niece');

    let v = getStageView(state, () => {});
    expect(v.dialogue?.finished).toBe(false);
    let guard = 0;
    while (!v.dialogue?.finished && guard++ < 15) {
      v.moves.find((m) => m.id === 'advance_night_dialogue')!.run();
      v = getStageView(state, () => {});
    }
    expect(v.dialogue?.finished).toBe(true);

    // Expose / reject the trap -> +6 pts, H -1, trap marked rejected, returns to board
    const prevPts = state.pts;
    const prevH = state.h;
    v.moves.find((m) => m.id === 'reject_night_trap_d1_niece')!.run();
    expect(state.phase).toBe('board');
    expect(state.selectedNightOrderId).toBe(null);
    expect(state.rejectedNightOrderIds).toContain('trap_d1_niece');
    expect(state.pts).toBe(prevPts + 6);
    expect(state.h).toBe(Math.max(0, prevH - 1));
  });

  it('triggers lethal bad_end if lured outside by a night trap without wardDoll, or consumes wardDoll to survive', () => {
    // Case 1: No wardDoll -> killed outside -> bad_end
    const state1 = createRun('d1_full');
    flipToNight(state1);
    getStageView(state1, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    state1.dialogueStep = 99;
    getStageView(state1, () => {}).moves.find((m) => m.id === 'accept_night_trap_d1_niece')!.run();
    expect(state1.phase).toBe('bad_end');
    expect(state1.badEndReason).toContain('诱杀毙命');

    // Case 2: Holding wardDoll -> burns to pull player back inside -> settle
    const state2 = createRun('d1_full');
    state2.items.wardDoll = 1;
    flipToNight(state2);
    getStageView(state2, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    state2.dialogueStep = 99;
    getStageView(state2, () => {}).moves.find((m) => m.id === 'accept_night_trap_d1_niece')!.run();
    expect(state2.phase).toBe('settle');
    expect(state2.items.wardDoll).toBe(0);
    expect(state2.lastSettleSummary).toContain('替纸人救主');
  });

  it('requires an end-of-day shop chore decision during settle before unlocking dawn to next day', () => {
    const state = createRun('d1_full');
    flipToNight(state);
    settleNight(state, 'success');
    expect(state.phase).toBe('settle');
    expect(state.settleChoreDone).toBe(false);

    // Before picking a shop chore, dawn button is locked
    const beforeView = getStageView(state, () => {});
    const dawnBefore = beforeView.moves.find((m) => m.id === 'dawn');
    expect(dawnBefore?.reason).toContain('铺务');

    // Pick '扫灰焚香净铺' -> applies clean/yin effect and unlocks dawn!
    const prevS = state.s;
    const prevC = state.c;
    beforeView.moves.find((m) => m.id === 'settle_clean_shop')!.run();
    expect(state.settleChoreDone).toBe(true);
    expect(state.s).toBe(prevS - 1);
    expect(state.c).toBe(prevC + 2);

    const afterView = getStageView(state, () => {});
    const dawnAfter = afterView.moves.find((m) => m.id === 'dawn');
    expect(dawnAfter?.reason).toBe('');
    dawnAfter!.run();
    expect(state.phase).toBe('day');
    expect(state.day).toBe(2);
    expect(state.settleChoreDone).toBe(false);
    expect(state.phaseRemainingSec).toBe(DAY_DURATION_SEC);
  });

  it('keeps player on night board when mistakenly rejecting real order before exposing trap, and warns after trap is exposed', () => {
    // Case 1: Mistakenly reject real order FIRST -> stays in board so player can still inspect & expose trap
    const state1 = createRun('d1_full');
    flipToNight(state1);
    expect(state1.phaseRemainingSec).toBe(NIGHT_DURATION_SEC);

    getStageView(state1, () => {}).moves.find((m) => m.id === 'pick_night_n1_alley_sendoff')!.run();
    state1.dialogueStep = 99;
    const realViewBeforeTrap = getStageView(state1, () => {});
    const rejectRealBeforeTrap = realViewBeforeTrap.moves.find(
      (m) => m.id === 'reject_night_n1_alley_sendoff'
    )!;
    // Must not spoil trap identity before trap is exposed
    expect(rejectRealBeforeTrap.danger).toBeUndefined();
    rejectRealBeforeTrap.run();

    expect(state1.phase).toBe('board');
    expect(state1.rejectedNightOrderIds).toContain('n1_alley_sendoff');
    const boardAfterRealReject = getStageView(state1, () => {});
    const realCard = boardAfterRealReject.moves.find((m) => m.id === 'pick_night_n1_alley_sendoff');
    expect(realCard?.card?.statusStamp).toBe('已婉拒');

    // Player can still listen to & expose the remaining trap
    boardAfterRealReject.moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    state1.dialogueStep = 99;
    const prevPts = state1.pts;
    getStageView(state1, () => {}).moves.find((m) => m.id === 'reject_night_trap_d1_niece')!.run();
    expect(state1.phase).toBe('board');
    expect(state1.pts).toBe(prevPts + 6);

    // Once both guests are handled, skip button becomes primary and settles cleanly
    const boardAllHandled = getStageView(state1, () => {});
    const skipMove = boardAllHandled.moves.find((m) => m.id === 'skip')!;
    expect(skipMove.primary).toBe(true);
    skipMove.run();
    expect(state1.phase).toBe('settle');
    expect(state1.outcomes[1]).toBe('refused');

    // Case 2: Expose trap FIRST, then reject real order -> warns with danger and settles directly
    const state2 = createRun('d1_full');
    flipToNight(state2);
    getStageView(state2, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    state2.dialogueStep = 99;
    getStageView(state2, () => {}).moves.find((m) => m.id === 'reject_night_trap_d1_niece')!.run();

    getStageView(state2, () => {}).moves.find((m) => m.id === 'pick_night_n1_alley_sendoff')!.run();
    state2.dialogueStep = 99;
    const rejectRealAfterTrap = getStageView(state2, () => {}).moves.find(
      (m) => m.id === 'reject_night_n1_alley_sendoff'
    )!;
    expect(rejectRealAfterTrap.danger).toContain('正规诡客');
    rejectRealAfterTrap.run();
    expect(state2.phase).toBe('settle');
    expect(state2.outcomes[1]).toBe('refused');
  });

  describe('Persistence (localStorage, legacy migration, and phase clock)', () => {
    const origLocal = globalThis.localStorage;
    const origSession = globalThis.sessionStorage;

    afterEach(() => {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true });
      Object.defineProperty(globalThis, 'sessionStorage', { value: origSession, configurable: true });
    });

    it('persists run state and remaining phase clock in localStorage, skips saving in site, and migrates legacy v3 saves', () => {
      const mockLocal = createMemoryStorage();
      const mockSession = createMemoryStorage();
      Object.defineProperty(globalThis, 'localStorage', { value: mockLocal, configurable: true });
      Object.defineProperty(globalThis, 'sessionStorage', { value: mockSession, configurable: true });

      const run = createRun('d1_full');
      run.phaseRemainingSec = 77;
      run.pts = 45;
      saveRun(run);

      const loaded = loadRun();
      expect(loaded.phaseRemainingSec).toBe(77);
      expect(loaded.pts).toBe(45);

      // Saving inside site phase must NOT overwrite checkpoint
      flipToNight(run);
      startSite(run);
      run.pts = 999;
      saveRun(run);
      expect(loadRun().phase).toBe('day');
      expect(loadRun().pts).toBe(45);

      // Clear saved run & verify legacy sessionStorage v3 migration + shop tab normalization
      clearSavedRun();
      expect(mockLocal.getItem(STORAGE_KEY)).toBeNull();
      const legacy = { ...createRun('d2_story'), dayTab: 'shop', phaseRemainingSec: undefined };
      mockSession.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy));
      const migrated = loadRun();
      expect(migrated.day).toBe(2);
      expect(migrated.dayTab).toBe('orders');
      expect(migrated.phaseRemainingSec).toBe(DAY_DURATION_SEC);
    });
  });

  it('provides 15 unique night trap orders across D1–D15 with complete story beats and clues', () => {
    const trapIds = new Set<string>();
    for (let day = 1; day <= 15; day++) {
      expect(DAY_META[day]).toBeDefined();
      const real = getScheduledNightOrder(day, 4);
      const trap = getScheduledTrapOrder(day);
      expect(real.isTrap).toBeFalsy();
      expect(trap.isTrap).toBe(true);
      expect(trap.day).toBe(day);
      expect(trap.storyBeats.length).toBeGreaterThanOrEqual(3);
      expect(trap.trapClueHint).toBeTruthy();
      expect(trap.trapKillTitle).toBeTruthy();
      expect(trap.trapKillNarrative).toBeTruthy();
      expect(trap.trapExposeText).toBeTruthy();
      trapIds.add(trap.id);
    }
    expect(trapIds.size).toBe(15);
  });

  it('supports dedicated tactical moves on all three 3-turn peak nights (D6, D10, D13)', () => {
    // D6: peak-veil-ward (-2 threat, -1 H) + rite-orthodox (-3 threat) + seal
    const d6 = createRun('d6_peak');
    d6.favorCards = [];
    d6.items.wardDoll = 0;
    d6.items.talisman = 0;
    flipToNight(d6);
    startSite(d6);
    const hBeforeD6 = d6.h;
    expect(d6.threat).toBe(4);
    getStageView(d6, () => {}).moves.find((m) => m.id === 'peak-veil-ward')!.run();
    expect(d6.threat).toBe(2);
    expect(d6.h).toBe(hBeforeD6 - 1);
    getStageView(d6, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(d6.threat).toBe(0);
    getStageView(d6, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(d6.outcomes[6]).toBe('success');

    // D10: peak-trim-lamps (-2 threat) + rite-orthodox (-3 threat & -1 bonus H) + seal
    const d10 = createRun('d10_temple');
    d10.favorCards = [];
    d10.items.wardDoll = 0;
    d10.items.talisman = 0;
    flipToNight(d10);
    startSite(d10);
    const hBeforeD10 = d10.h;
    getStageView(d10, () => {}).moves.find((m) => m.id === 'peak-trim-lamps')!.run();
    getStageView(d10, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(d10.h).toBe(hBeforeD10 - 1);
    expect(d10.threat).toBe(0);
    getStageView(d10, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(d10.outcomes[10]).toBe('success');
    expect(d10.tokens.some((t) => t.id === 'temple_bell_charm')).toBe(true);

    // D13: peak-avert-chair (-2 threat, free) + rite-orthodox (-3 threat) + seal
    const d13 = createRun('d10_temple');
    d13.day = 13;
    d13.h = 6;
    d13.c = 6;
    d13.s = 6;
    d13.favorCards = [];
    d13.items.wardDoll = 0;
    d13.items.talisman = 0;
    flipToNight(d13);
    startSite(d13);
    getStageView(d13, () => {}).moves.find((m) => m.id === 'peak-avert-chair')!.run();
    getStageView(d13, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(d13.threat).toBe(0);
    getStageView(d13, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(d13.outcomes[13]).toBe('success');
    expect(d13.tokens.some((t) => t.id === 'opera_mask_jade')).toBe(true);
  });

  it('verifies all daytime orders and all 16 real night orders have consistent step keys and are completable to success', () => {
    // 1. Validate every daytime order definition
    for (const order of DAY_ORDERS) {
      expect(ORDER_BY_ID[order.id]).toBe(order);
      expect(order.dayMin).toBeLessThanOrEqual(order.dayMax);
      expect(order.apCost).toBeGreaterThanOrEqual(1);
      expect(order.storyBeats.length).toBeGreaterThanOrEqual(2);
    }

    // 2. Drive every single real night order through buildSiteMoves to verify step-key alignment & solvability
    const finishIds = new Set(['deliver', 'seal']);
    const skipIds = new Set(['press', 'flee', 'improvise', 'rite-improvise', 'use-paper', 'use-talisman', 'use-ward-doll', 'use-card-liu', 'use-card-boy', 'helper-assist']);

    for (const order of Object.values(NIGHT_ORDERS)) {
      const st = createRun('d1_full');
      st.day = order.day;
      st.s = 10;
      st.c = 10;
      st.h = order.id === 'n4_watched_door' ? 12 : 2;
      st.items.strip = order.id === 'n3_third_lamp' ? 1 : 0;
      st.items.talisman = order.watched ? 1 : 0;
      st.activeNightOrderId = order.id;
      startSite(st);

      let safety = 10;
      while (st.phase === 'site' && safety-- > 0) {
        const moves = getStageView(st, () => {}).moves.filter((m) => !m.reason);
        // Prefer finishing when unlocked, otherwise pick first orthodox/signature step, falling back to talisman / paper
        const nextMove =
          moves.find((m) => finishIds.has(m.id)) ??
          moves.find((m) => !skipIds.has(m.id)) ??
          moves.find((m) => m.id === 'use-talisman') ??
          moves.find((m) => m.id === 'use-paper');
        expect(nextMove, `Expected playable move for ${order.id} (turns=${st.turns}, threat=${st.threat}, steps=${st.steps.join(',')})`).toBeDefined();
        nextMove!.run();
      }

      expect(st.phase, `${order.id} should reach settle`).toBe('settle');
      expect(st.outcomes[order.day], `${order.id} should succeed`).toBe('success');
      for (const step of order.steps) {
        expect(st.steps, `${order.id} missing step key "${step.key}"`).toContain(step.key);
      }
    }
  });

  it('maps every day order and night/trap order to a complete character profile and populates bubble metadata', () => {
    expect(CHARACTER_LIST.length).toBeGreaterThanOrEqual(30);
    for (const profile of CHARACTER_LIST) {
      expect(profile.name).toBeTruthy();
      expect(profile.title).toBeTruthy();
      expect(profile.appearance).toBeTruthy();
      expect(profile.bio).toBeTruthy();
      expect(profile.ruleOrHabit).toBeTruthy();
      expect(profile.bubbleIdentity).toBeTruthy();
      expect(profile.bubbleTraits.length).toBeGreaterThanOrEqual(2);
    }

    for (const dayOrder of DAY_ORDERS) {
      const p = getCharacterForDayOrder(dayOrder);
      expect(p.id).toBeTruthy();
    }
    for (const nightOrder of Object.values(ALL_NIGHT_ORDERS)) {
      const p = getCharacterForNightOrder(nightOrder);
      expect(p.id).toBeTruthy();
    }

    // Verify picking a daytime order records met character & populates dialogue identity + traits
    const st = createRun('d1_full');
    getStageView(st, () => {}).moves.find((m) => m.id === 'pick_d1_chen_white')!.run();
    expect(st.metCharacterIds).toContain('chen_auntie');
    const dlg = getStageView(st, () => {}).dialogue;
    expect(dlg?.identity).toContain('巷尾');
    expect(dlg?.traits?.length).toBeGreaterThanOrEqual(2);
  });

  it('tracks visitor history records across living orders, night settlement, trap exposure, and ward-doll survival', () => {
    const st = createRun('d1_full');
    fulfillDayOrder(st, ORDER_BY_ID.d1_chen_white, 'fine');
    expect(st.visitRecords?.length).toBe(1);
    expect(st.visitRecords?.[0].kind).toBe('living');
    expect(st.visitRecords?.[0].result).toBe('completed_fine');
    expect(st.visitRecords?.[0].characterId).toBe('chen_auntie');

    flipToNight(st);
    getStageView(st, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    st.dialogueStep = 99;
    getStageView(st, () => {}).moves.find((m) => m.id === 'reject_night_trap_d1_niece')!.run();
    expect(st.visitRecords?.length).toBe(2);
    expect(st.visitRecords?.[1].kind).toBe('trap');
    expect(st.visitRecords?.[1].result).toBe('trap_exposed');

    settleNight(st, 'success');
    expect(st.visitRecords?.length).toBe(3);
    expect(st.visitRecords?.[2].kind).toBe('eerie');
    expect(st.visitRecords?.[2].result).toBe('night_success');

    // Ward-doll trap survival also logs a visit record
    const st2 = createRun('d1_full');
    st2.items.wardDoll = 1;
    flipToNight(st2);
    getStageView(st2, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    st2.dialogueStep = 99;
    getStageView(st2, () => {}).moves.find((m) => m.id === 'accept_night_trap_d1_niece')!.run();
    expect(st2.visitRecords?.some((v) => v.result === 'trap_survived')).toBe(true);
  });

  it('supports system intel scanning, tomorrow forecasting, town dossier decryption, codex milestones, and diagnostics', () => {
    const st = createRun('d1_full');
    st.day = 5; // D5 + Lv.5 unlocks scan (Lv.3), forecast (Lv.3), and intel_red_bride (Lv.5 & D5)
    st.sysExpBonus = 270;
    st.pts = 80;
    st.h = 6;

    // 1. Scan tonight's trap & verify night board surfaces warning once trap speech finishes
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(st.pts).toBe(70);
    expect(st.scannedTrapDays).toContain(5);
    expect(st.informedDays).toContain(5);
    expect(scanTonightTrapIntel(st)).toBe(false); // cannot scan twice on same day

    // 2. Forecast tomorrow's night guest
    expect(forecastTomorrowIntel(st)).toBe(true);
    expect(st.pts).toBe(62);
    expect(st.forecastDays).toContain(6);
    expect(forecastTomorrowIntel(st)).toBe(false);

    // 3. Decrypt 3 secret dossiers -> each lowers H by 1 and 3rd auto-claims ms_intel_3 (+15 pts)
    expect(decryptTownIntel(st, 'intel_three_lamps')).toBe(true);
    expect(st.h).toBe(5);
    expect(decryptTownIntel(st, 'intel_system_origin')).toBe(true);
    expect(st.h).toBe(4);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(true);
    expect(st.h).toBe(3);
    expect(st.claimedCodexMilestones).toContain('ms_intel_3');
    // 62 - 36 (3 docs) + 15 (ms_intel_3) = 41
    expect(st.pts).toBe(41);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(false); // duplicate blocked

    // 4. Verify scanned trap clue shows system alert in night board after trap finishes speaking
    flipToNight(st);
    const d5TrapId = st.todayNightOrders.find((id) => id.startsWith('trap_'))!;
    getStageView(st, () => {}).moves.find((m) => m.id === `pick_night_${d5TrapId}`)!.run();
    st.dialogueStep = 99;
    const scannedBoardView = getStageView(st, () => {});
    expect(scannedBoardView.notice).toContain('系统侦测警示');

    // 5. Diagnostics reflect threat, progress, and D15 true-ending checklist
    const diag = getSystemDiagnostics(st);
    expect(diag.estimatedThreat0).toBeGreaterThanOrEqual(1);
    expect(diag.codexProgress.intelCount).toBe(3);
    expect(diag.codexProgress.scannedCount).toBe(1);
    expect(diag.trueEndingChecks).toHaveLength(5);
  });

  it('enforces skill prerequisites, applies all 3 skill branches across day/night/site/settle, and claims skill milestones', () => {
    const st = createRun('d1_full');
    st.day = 2; // craft_talisman unlocked from D2
    st.sysExpBonus = 210; // Lv.4 unlocks Tier 1–3 skills for testing full branch synergies
    st.pts = 300;
    st.h = 6;

    // 1. Prerequisite enforcement
    expect(learnSystemSkill(st, 'craft_trim')).toBe(false); // requires craft_nimble
    expect(learnSystemSkill(st, 'craft_nimble')).toBe(true);
    expect(learnSystemSkill(st, 'craft_trim')).toBe(true);
    expect(learnSystemSkill(st, 'craft_master')).toBe(true);
    // 3rd skill auto-claims ms_skill_3 (+14 pts)
    expect(st.claimedCodexMilestones).toContain('ms_skill_3');

    // Craft branch effects: fine needs no extra paper, AP -1, every 2 orders refunds +1 paper, street talisman is free
    const order1 = ORDER_BY_ID.d1_chen_white;
    const sBefore1 = st.s;
    const apBefore1 = st.ap;
    fulfillDayOrder(st, order1, 'fine');
    expect(st.s).toBe(sBefore1 - order1.needS); // no +1 paper for fine
    expect(st.ap).toBe(apBefore1 - Math.max(1, order1.apCost - 1)); // craft_master AP -1

    // 2nd daytime order triggers craft_trim +1 paper refund
    const order2 = ORDER_BY_ID[st.todayOrders.find((id) => id !== order1.id)!];
    const sBefore2 = st.s;
    fulfillDayOrder(st, order2, 'standard');
    expect(st.s).toBe(sBefore2 - order2.needS + 1);

    // Street craft_talisman costs 0 paper with craft_trim
    st.dayTab = 'street';
    const sBeforeTalisman = st.s;
    getStageView(st, () => {}).moves.find((m) => m.id === 'craft_talisman')!.run();
    expect(st.s).toBe(sBeforeTalisman);
    expect(st.items.talisman).toBe(1);

    // 2. Sight branch effects: echo trap alert + +10 pts, half-price scan + C+1, omen auto-informs & half-price forecast, eye lowers Threat0
    st.day = 3; // scan (D2) & forecast (D3) unlocked
    expect(learnSystemSkill(st, 'sight_echo')).toBe(true);
    const cBeforeScan = st.c;
    const ptsBeforeScan = st.pts;
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(st.pts).toBe(ptsBeforeScan - 5); // half price (5 pts)
    expect(st.c).toBe(cBeforeScan + 1); // bonus cleanliness +1

    expect(learnSystemSkill(st, 'sight_omen')).toBe(true);
    const ptsBeforeForecast = st.pts;
    expect(forecastTomorrowIntel(st)).toBe(true);
    expect(st.pts).toBe(ptsBeforeForecast - 4); // half price (4 pts)

    expect(learnSystemSkill(st, 'sight_eye')).toBe(true);
    // 6th skill auto-claims ms_skill_6 (+24 pts)
    expect(st.claimedCodexMilestones).toContain('ms_skill_6');

    // sight_eye lowers Threat0 by 1 (n3 risk 2 + floor(6/6)=1 - eye 1 = 2)
    expect(computeInitialThreat(st, NIGHT_ORDERS.n3_third_lamp)).toBe(2);

    // sight_echo triggers warning on night board even without scanning (test on fresh state)
    const stEcho = createRun('d1_full');
    stEcho.sysExpBonus = 50; // Lv.2 unlocks 技能研习
    stEcho.pts = 30;
    expect(learnSystemSkill(stEcho, 'sight_echo')).toBe(true);
    flipToNight(stEcho);
    getStageView(stEcho, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    stEcho.dialogueStep = 99;
    expect(getStageView(stEcho, () => {}).notice).toContain('听声辨影');
    const ptsBeforeExpose = stEcho.pts;
    getStageView(stEcho, () => {}).moves.find((m) => m.id === 'reject_night_trap_d1_niece')!.run();
    expect(stEcho.pts).toBe(ptsBeforeExpose + 10); // 6 base + 4 echo bonus

    // 3. Ward branch effects: active site skills (ward_flame & ward_decree), ward_heart free nerve & double clean & no yin on improvise, half-price unlimited handle wash
    const stWard = createRun('d6_peak');
    stWard.sysExpBonus = 150; // Lv.4 unlocks Tier 1–3 ward skills
    stWard.pts = 150;
    stWard.favorCards = [];
    stWard.items.talisman = 0;
    stWard.items.wardDoll = 0;
    stWard.handle = 2;
    stWard.helper = { hired: true, name: '伙计小栓', nerve: 6 };
    expect(learnSystemSkill(stWard, 'ward_flame')).toBe(true);
    expect(learnSystemSkill(stWard, 'ward_heart')).toBe(true);
    expect(learnSystemSkill(stWard, 'ward_decree')).toBe(true);

    flipToNight(stWard);
    startSite(stWard);
    expect(stWard.threat).toBe(4);

    // Turn 1: helper assist does NOT drop nerve (first time per night with ward_heart)
    getStageView(stWard, () => {}).moves.find((m) => m.id === 'helper-assist')!.run();
    expect(stWard.helper.nerve).toBe(6);
    expect(stWard.threat).toBe(3);

    // Turn 2: cast master skill 'skill-ward-decree' -> completes rite_main + threat -3 -> 0!
    const decreeMove = getStageView(stWard, () => {}).moves.find((m) => m.id === 'skill-ward-decree')!;
    expect(decreeMove.skill).toBe(true);
    decreeMove.run();
    expect(stWard.threat).toBe(0);
    expect(stWard.steps).toContain('rite_main');

    // Turn 3: seal -> peak night cleared using learned skills!
    getStageView(stWard, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(stWard.phase).toBe('settle');
    expect(stWard.outcomes[6]).toBe('success');

    // In settle: wash handle costs only 12 cash with ward_decree
    const mBeforeWash = stWard.m;
    getStageView(stWard, () => {}).moves.find((m) => m.id === 'settle_wash_handle')!.run();
    expect(stWard.m).toBe(mBeforeWash - 12);
    expect(stWard.handle).toBe(1);
    expect(stWard.washedHandleThisRun).toBe(false); // unlimited with ward_decree
  });

  it('supports strolling between front and back Qilou street blocks and exploring teahouse, bookstore, shrine, and alley', () => {
    const st = createRun('d1_full');
    st.day = 3; // Back street opens on Day 3
    st.dayTab = 'street';
    st.h = 6;
    st.helper = { hired: true, name: '伙计小栓', nerve: 5 };

    // Front block has go-back control
    const frontMoves = getStageView(st, () => {}).moves;
    expect(frontMoves.some((m) => m.id === 'street_go_back')).toBe(true);
    frontMoves.find((m) => m.id === 'street_go_back')!.run();
    expect(st.streetZone).toBe('back');

    // 1. Dechang Teahouse: +1 favor, +1 trust, -1 yin
    const f0 = st.f;
    const ty0 = st.ty;
    const h0 = st.h;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')!.run();
    expect(st.f).toBe(f0 + 1);
    expect(st.ty).toBe(ty0 + 1);
    expect(st.h).toBe(h0 - 1);
    expect(getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')?.reason).toBeTruthy();

    // 2. Ink Bookshop: +10 pts, +1 C, meets old_scholar (valid profile ID); 2nd cumulative visit auto-decrypts a free town intel doc!
    const pts0 = st.pts;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.pts).toBe(pts0 + 10);
    expect(st.metCharacterIds).toContain('old_scholar');
    expect(st.metCharacterIds).not.toContain('elder_scholar');
    expect(st.bookstoreVisitsTotal).toBe(1);

    // 3. City God Shrine: -3 yin, +1 C, helper nerve +2
    const hBeforeShrine = st.h;
    const nerveBeforeShrine = st.helper.nerve;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_shrine')!.run();
    expect(st.h).toBe(Math.max(0, hBeforeShrine - 3));
    expect(st.helper.nerve).toBe(nerveBeforeShrine + 2);

    // 4. Old Locust Alley daily discovery (Day 3 -> talisman +1)
    const talismanBeforeAlley = st.items.talisman;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_alley')!.run();
    expect(st.items.talisman).toBe(talismanBeforeAlley + 1);

    // Next day resets streetVisitedToday and 2nd bookstore visit unlocks a free intel doc
    flipToNight(st);
    settleNight(st, 'success');
    dawn(st);
    expect(st.streetZone).toBe('front');
    expect(st.streetVisitedToday).toHaveLength(0);

    st.dayTab = 'street';
    st.streetZone = 'back';
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.bookstoreVisitsTotal).toBe(2);
    expect(st.unlockedIntelIds?.length).toBe(1);
  });

  it('spawns all 6 viral eerie guests on scheduled nights and completes signature tactics with unique tokens', () => {
    const cases: Array<{ day: number; orderId: string; tacticId: string; tokenId: string; bonusPts?: number }> = [
      { day: 2, orderId: 'n_vir_courier', tacticId: 'vir-five-star', tokenId: 'courier_receipt' },
      { day: 4, orderId: 'n_vir_surgeon', tacticId: 'vir-refuse-pill', tokenId: 'ward_badge' },
      { day: 7, orderId: 'n_vir_senior', tacticId: 'vir-listen-elegy', tokenId: 'elegy_score' },
      { day: 8, orderId: 'n_vir_zodiac_goat', tacticId: 'vir-rule-bet', tokenId: 'zodiac_chip', bonusPts: 6 },
      { day: 9, orderId: 'n_vir_jester', tacticId: 'vir-counter-bluff', tokenId: 'red_zhong_die', bonusPts: 8 },
      { day: 12, orderId: 'n_vir_puppets', tacticId: 'vir-cut-echo', tokenId: 'puppet_cross' }
    ];

    for (const c of cases) {
      const st = createRun(c.day === 8 ? 'd8_viral' : 'd1_full');
      st.day = c.day;
      st.s = 8;
      st.c = 8;
      st.h = 4;
      flipToNight(st);
      expect(st.todayNightOrders).toContain(c.orderId);

      // Select & finish 3-beat dialogue, then enter site
      getStageView(st, () => {}).moves.find((m) => m.id === `pick_night_${c.orderId}`)!.run();
      st.dialogueStep = 99;
      getStageView(st, () => {}).moves.find((m) => m.id === `accept_night_${c.orderId}`)!.run();
      expect(st.phase).toBe('site');

      const ptsBefore = st.pts;
      const tactic = getStageView(st, () => {}).moves.find((m) => m.id === c.tacticId);
      expect(tactic, `Missing signature move ${c.tacticId} for ${c.orderId}`).toBeDefined();
      tactic!.run();
      if (c.bonusPts) {
        expect(st.pts).toBe(ptsBefore + c.bonusPts);
      }

      getStageView(st, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
      expect(st.threat).toBe(0);
      getStageView(st, () => {}).moves.find((m) => m.id === 'seal')!.run();

      expect(st.phase).toBe('settle');
      expect(st.outcomes[c.day]).toBe('success');
      expect(st.nightOrderHistory?.[c.day]).toBe(c.orderId);
      expect(st.tokens.some((t) => t.id === c.tokenId)).toBe(true);
    }
  });

  it('prevents bypassing D2 Wu promise or D4 watched door via viral guests, keeps 3-card board copy accurate, and guards site actions', () => {
    // 1. D2 Wu promise + switching to viral courier still triggers D3 audit and warns before accepting
    const d2 = createRun('d2_story');
    d2.promiseWu = true;
    d2.deposit = 18;
    d2.s = 8;
    d2.c = 8;
    flipToNight(d2);
    expect(d2.todayNightOrders).toContain('n_vir_courier');
    getStageView(d2, () => {}).moves.find((m) => m.id === 'pick_night_n_vir_courier')!.run();
    d2.dialogueStep = 99;
    const d2Accept = getStageView(d2, () => {}).moves.find((m) => m.id === 'accept_night_n_vir_courier')!;
    expect(d2Accept.danger).toContain('借面客');
    d2Accept.run();
    expect(d2.phase).toBe('site');

    // System supply & upgrade redemption are blocked inside site phase
    d2.pts = 100;
    d2.m = 100;
    expect(redeemSystemSupply(d2, 'sys_ration_1')).toBe(false);
    expect(buyShopUpgrade(d2, 'copper_bell')).toBe(false);

    // card_boy is disabled once threat is 0 and all pre-steps are met
    d2.favorCards = ['card_boy'];
    d2.threat = 0;
    d2.steps = ['rite_main'];
    const boyCardMove = getStageView(d2, () => {}).moves.find((m) => m.id === 'use-card-boy');
    expect(boyCardMove?.reason).toBeTruthy();

    getStageView(d2, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(d2.phase).toBe('settle');
    expect(d2.outcomes[2]).toBe('success');
    expect(d2.nightOrderHistory?.[2]).toBe('n_vir_courier');
    expect(d2.audit).toBe(true);

    // 2. D4 watched door (h >= 12) + switching to viral surgeon warns and applies watched penalty
    const d4 = createRun('d1_full');
    d4.day = 4;
    d4.h = 12;
    d4.s = 8;
    d4.c = 8;
    flipToNight(d4);
    expect(d4.watchedTonight).toBe(true);
    // Exposing D4 trap should NOT say rejecting n_vir_surgeon ends the night while n4_watched_door remains
    const trapId = d4.todayNightOrders.find((id) => id.startsWith('trap_'))!;
    getStageView(d4, () => {}).moves.find((m) => m.id === `pick_night_${trapId}`)!.run();
    d4.dialogueStep = 99;
    getStageView(d4, () => {}).moves.find((m) => m.id === `reject_night_${trapId}`)!.run();

    getStageView(d4, () => {}).moves.find((m) => m.id === 'pick_night_n_vir_surgeon')!.run();
    d4.dialogueStep = 99;
    const d4Moves = getStageView(d4, () => {}).moves;
    expect(d4Moves.find((m) => m.id === 'accept_night_n_vir_surgeon')?.danger).toContain('把柄');
    expect(d4Moves.find((m) => m.id === 'reject_night_n_vir_surgeon')?.danger).toBeUndefined();
    expect(d4Moves.find((m) => m.id === 'reject_night_n_vir_surgeon')?.detail).toContain('转听别家');

    const handleBefore = d4.handle;
    d4Moves.find((m) => m.id === 'accept_night_n_vir_surgeon')!.run();
    settleNight(d4, 'success');
    expect(d4.handle).toBe(handleBefore + 1);
    expect(d4.nightOrderHistory?.[4]).toBe('n_vir_surgeon');

    // 3. Street clinic & rumor calming mark doctor_lin and ajie_day, and legacy elder_scholar migrates cleanly
    const st = createRun('d1_full');
    st.day = 4;
    st.rumor = true;
    st.dayTab = 'street';
    getStageView(st, () => {}).moves.find((m) => m.id === 'supply_lin_clean')!.run();
    expect(st.metCharacterIds).toContain('doctor_lin');
    st.streetZone = 'back';
    getStageView(st, () => {}).moves.find((m) => m.id === 'calm_rumor')!.run();
    expect(st.metCharacterIds).toContain('ajie_day');
    for (const cid of st.metCharacterIds ?? []) {
      expect(CHARACTER_PROFILES[cid], `Invalid characterId in metCharacterIds: ${cid}`).toBeDefined();
    }

    // 4. Legacy saves containing typo 'elder_scholar' migrate cleanly to 'old_scholar'
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });
    const legacy = createRun('d1_full');
    legacy.metCharacterIds = ['liu_tailor', 'elder_scholar'];
    mem.setItem(STORAGE_KEY, JSON.stringify(legacy));
    const loaded = loadRun();
    expect(loaded.metCharacterIds).toContain('old_scholar');
    expect(loaded.metCharacterIds).not.toContain('elder_scholar');
    expect(loaded.nightOrderHistory).toEqual({});
  });

  it('activates all 7 newly wired token passives, viral token milestone, uneasy progress text, and cross-run meta archive', () => {
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });
    clearMetaArchive();

    const st = createRun('d1_full');
    st.m = 80;
    st.s = 10;
    st.c = 6;
    st.h = 9;
    st.ration = 3;
    st.tokens.push(
      { id: 'bronze_clasp', name: '旧账铜扣', desc: '' },
      { id: 'courier_receipt', name: '四四四免单回执', desc: '' },
      { id: 'ward_badge', name: '三号病房通行牌', desc: '' },
      { id: 'elegy_score', name: '断弦红丝谱', desc: '' },
      { id: 'zodiac_chip', name: '十二生肖铜筹', desc: '' },
      { id: 'red_zhong_die', name: '红中老千骰', desc: '' },
      { id: 'puppet_cross', name: '双生提线木栓', desc: '' }
    );

    // 1. courier_receipt reduces front-street supply cost by 3 cash (10 -> 7)
    st.dayTab = 'street';
    const mBeforeSupply = st.m;
    getStageView(st, () => {}).moves.find((m) => m.id === 'supply_small')!.run();
    expect(st.m).toBe(mBeforeSupply - 7);

    // 2. ward_badge gives +2 C (instead of +1) at City God Shrine (back street opens on Day 3)
    st.day = 3;
    st.streetZone = 'back';
    const cBeforeShrine = st.c;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_shrine')!.run();
    expect(st.c).toBe(cBeforeShrine + 2);
    st.day = 1;

    // 3. red_zhong_die adds +4 cash to daytime standard/fine fulfillment + auto-claims ms_viral_3 milestone (+22 pts)
    st.dayTab = 'orders';
    const d1Order = ORDER_BY_ID['d1_chen_white'];
    const mBeforeOrder = st.m;
    const ptsBeforeOrder = st.pts;
    fulfillDayOrder(st, d1Order, 'standard');
    expect(st.m).toBe(mBeforeOrder + d1Order.payBase + 4);
    expect(st.claimedCodexMilestones).toContain('ms_viral_3');
    expect(st.pts).toBeGreaterThanOrEqual(ptsBeforeOrder + (d1Order.ptsReward ?? 4) + 22);

    // 4. zodiac_chip adds +4 pts when exposing night trap (base 6 + 4 = 10)
    flipToNight(st);
    const trapId = st.todayNightOrders.find((id) => id.startsWith('trap_'))!;
    getStageView(st, () => {}).moves.find((m) => m.id === `pick_night_${trapId}`)!.run();
    st.dialogueStep = 99;
    const ptsBeforeExpose = st.pts;
    getStageView(st, () => {}).moves.find((m) => m.id === `reject_night_${trapId}`)!.run();
    expect(st.pts).toBe(ptsBeforeExpose + 10);

    // 5. puppet_cross boosts first use-paper in site from -1 to -2 threat, and bronze_clasp adds +10 cash on success
    st.activeNightOrderId = 'n1_alley_sendoff';
    startSite(st);
    st.threat = 3;
    getStageView(st, () => {}).moves.find((m) => m.id === 'use-paper')!.run();
    expect(st.threat).toBe(1); // -2 from puppet_cross boost!
    // Second use-paper returns to -1
    getStageView(st, () => {}).moves.find((m) => m.id === 'use-paper')!.run();
    expect(st.threat).toBe(0);

    const mBeforeNight = st.m;
    settleNight(st, 'success');
    expect(st.m).toBe(mBeforeNight + NIGHT_ORDERS.n1_alley_sendoff.pay + 10);

    // 6. uneasy progress is surfaced explicitly in settle card + ward_badge grants +3 C on clean shop
    st.uneasy = true;
    st.uneasyCleanDays = 0;
    const cleanCard0 = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!;
    expect(cleanCard0.detail).toContain('消煞进度 0/1');
    st.uneasyCleanDays = 1;
    const cleanCard1 = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!;
    expect(cleanCard1.card?.statusStamp).toBe('可消煞');
    const cBeforeClean = st.c;
    cleanCard1.run();
    expect(st.c).toBe(cBeforeClean + 3);
    expect(st.uneasy).toBe(false);

    // 7. elegy_score lowers H by 1 on dawn when H >= 8
    st.h = 9;
    dawn(st);
    expect(st.h).toBe(8);

    // 8. Cross-run meta archive persists met characters, tokens, intel, and unlocked endings across clearSavedRun
    const endRun = createRun('d15_final');
    endRun.metCharacterIds = ['liu_tailor', 'zodiac_goat'];
    endRun.unlockedIntelIds = ['intel_three_lamps'];
    endRun.tokens.push({ id: 'zodiac_chip', name: '十二生肖铜筹', desc: '' });
    endRun.outcomes[15] = 'success';
    endRun.phase = 'end';
    saveRun(endRun);
    syncMetaFromState(endRun); // idempotent on repeated sync
    clearSavedRun();

    const meta = loadMetaArchive();
    expect(meta.metCharacterIds).toContain('zodiac_goat');
    expect(meta.unlockedIntelIds).toContain('intel_three_lamps');
    expect(meta.collectedTokenIds).toContain('zodiac_chip');
    expect(meta.endingsUnlocked).toContain('true_ending');
    expect(meta.runsCompleted).toBe(1);
    expect(meta.bestPts).toBe(endRun.pts);
  });

  it('supports system recognition meter, 5 former-owner diary pages, 4 iron rules, weather tags, and 4 dark-line endings', () => {
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });
    clearMetaArchive();

    // 1. 7 Iron Shop Rules & daily weather tags for all 15 days
    expect(YONGAN_SHOP_RULES).toHaveLength(7);
    expect(DIARY_PAGES).toHaveLength(5);
    expect(INSPECTION_TOOLS).toHaveLength(2);
    for (let d = 1; d <= 15; d++) {
      expect(DAY_META[d].weather).toBeTruthy();
    }

    // 2. System Recognition scales cleanly and triggers >= 75% glitch whisper in late game
    const early = createRun('d1_full');
    const earlyRecog = computeRecognitionState(early);
    expect(earlyRecog.pct).toBeGreaterThanOrEqual(8);
    expect(earlyRecog.pct).toBeLessThan(30);
    expect(earlyRecog.glitchWhisper).toBeUndefined();

    const late = createRun('d15_final');
    const lateRecog = computeRecognitionState(late);
    expect(lateRecog.pct).toBeGreaterThanOrEqual(75);
    expect(lateRecog.glitchWhisper).toContain('100%');

    // 3. Decrypting all 5 diary pages lowers H, unlocks ms_diary_5 (+26 pts), and persists in MetaArchive
    // First verify Day 1 hides future diaries, dossiers, tools, rules & recognition!
    const d1 = createRun('d1_full');
    d1.pts = 100;
    d1.m = 100;
    const d1Unlocks = getSystemProgressUnlocks(d1);
    expect(d1Unlocks.recognitionRevealed).toBe(false);
    expect(d1Unlocks.canScanTrap).toBe(false);
    expect(d1Unlocks.canForecastNext).toBe(false);
    expect(d1Unlocks.finalAuditRevealed).toBe(false);
    expect(d1Unlocks.revealedRules).toHaveLength(0);
    expect(d1Unlocks.revealedIntelDocs).toHaveLength(0);
    expect(d1Unlocks.revealedDiaryPages).toHaveLength(0);
    expect(d1Unlocks.revealedTools).toHaveLength(0);
    expect(decryptDiaryPage(d1, 'diary_1')).toBe(false);
    expect(decryptTownIntel(d1, 'intel_red_bride')).toBe(false);
    expect(buyInspectionTool(d1, 'red_thread')).toBe(false);
    expect(buyShopUpgrade(d1, 'copper_bell')).toBe(false);
    expect(scanTonightTrapIntel(d1)).toBe(false);

    // Day 12 (Lv.6+) unlocks all 5 former-owner diary pages (with dual-gate day >= minDay protection)
    const st = createRun('d1_full');
    st.day = 12;
    st.sysExpBonus = 300; // Lv.6 (198 + 300 = 498 >= 490)
    st.pts = 100;
    st.h = 7;
    for (const page of DIARY_PAGES) {
      expect(decryptDiaryPage(st, page.id)).toBe(true);
    }
    expect(st.diaryPageIds).toHaveLength(5);
    expect(st.h).toBe(2);
    expect(st.claimedCodexMilestones).toContain('ms_diary_5');
    // 100 - 50 (5 pages) + 26 (ms_diary_5) = 76
    expect(st.pts).toBe(76);
    expect(decryptDiaryPage(st, 'diary_1')).toBe(false);
    saveRun(st);
    expect(loadMetaArchive().collectedDiaryIds).toHaveLength(5);

    // 4. All 4 endings evaluate accurately (True Ending requires 5 diary pages; missing diaries falls into Fated Seal)
    const trueEnd = createRun('d15_final');
    trueEnd.outcomes[15] = 'success';
    trueEnd.phase = 'end';
    expect(evaluateEnding(trueEnd)).toBe('true_ending');
    expect(getStageView(trueEnd, () => {}).title).toContain('阴阳两安');
    expect(computeRecognitionState(trueEnd).pct).toBe(0);

    const fatedEnd = createRun('d15_final');
    fatedEnd.diaryPageIds = ['diary_1', 'diary_2']; // incomplete truth
    fatedEnd.outcomes[15] = 'success';
    fatedEnd.phase = 'end';
    expect(evaluateEnding(fatedEnd)).toBe('steady_foot');
    expect(getStageView(fatedEnd, () => {}).title).toContain('永安镇魂');
    expect(computeRecognitionState(fatedEnd).pct).toBe(100);

    const burnEnd = createRun('d15_final');
    burnEnd.handle = 1;
    burnEnd.h = 9;
    burnEnd.ty = 6;
    burnEnd.phase = 'end';
    expect(evaluateEnding(burnEnd)).toBe('barely_open');
    expect(getStageView(burnEnd, () => {}).title).toContain('焚铺游方');

    const fallenEnd = createRun('d15_final');
    fallenEnd.h = 15;
    fallenEnd.phase = 'end';
    expect(evaluateEnding(fallenEnd)).toBe('debt_left');
    expect(getStageView(fallenEnd, () => {}).title).toContain('冥墟易主');
  });

  it('supports Red Thread / Bronze Mirror nighttime inspection and D11 Lying Drowned Student Girl twist + oar passives', () => {
    const st = createRun('d1_full');
    st.day = 11;
    st.sysExpBonus = 60; // Lv.4 (180 + 60 = 240 >= 220) unlocks Bronze Mirror
    st.pts = 80;
    st.m = 80;
    st.s = 8;
    st.c = 8;
    st.h = 4;

    // 1. Purchase both folk inspection tools
    expect(buyInspectionTool(st, 'red_thread')).toBe(true);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(true);
    expect(buyInspectionTool(st, 'red_thread')).toBe(false);

    // 2. Flip to D11 night -> Drowned Student Girl spawns alongside regular guest & trap
    flipToNight(st);
    expect(st.todayNightOrders).toContain('n_vir_drowned_student');

    // Inspect D11 trap with Red Thread -> snaps and surfaces warning in notice
    const trapId = st.todayNightOrders.find((id) => id.startsWith('trap_'))!;
    getStageView(st, () => {}).moves.find((m) => m.id === `pick_night_${trapId}`)!.run();
    st.dialogueStep = 99;
    const trapView = getStageView(st, () => {});
    trapView.moves.find((m) => m.id === `inspect_red_thread_${trapId}`)!.run();
    expect(getStageView(st, () => {}).notice).toContain('崩');
    expect(st.nightToolUsesToday).toBe(1);

    // Switch to Drowned Student Girl -> inspect with Bronze Mirror -> reveals South Old Bridge drowning & auto-informs taboo!
    getStageView(st, () => {}).moves.find((m) => m.id === 'back_to_night_board')!.run();
    getStageView(st, () => {}).moves.find((m) => m.id === 'pick_night_n_vir_drowned_student')!.run();
    st.dialogueStep = 99;
    getStageView(st, () => {}).moves.find((m) => m.id === 'inspect_bronze_mirror_n_vir_drowned_student')!.run();
    expect(getStageView(st, () => {}).notice).toContain('乌篷纸船');
    expect(st.informedDays).toContain(11);
    expect(st.nightToolUsesToday).toBe(2);

    // 3rd tool use on same night is locked (2 uses per night max)
    const threadOnGirl = getStageView(st, () => {}).moves.find(
      (m) => m.id === 'inspect_red_thread_n_vir_drowned_student'
    );
    expect(threadOnGirl?.reason).toContain('用尽');

    // 3. Accept Drowned Student Girl -> play signature paper-boat twist -> completes with bridge_lantern_oar token!
    getStageView(st, () => {}).moves.find((m) => m.id === 'accept_night_n_vir_drowned_student')!.run();
    expect(st.phase).toBe('site');
    const ptsBeforeBoat = st.pts;
    getStageView(st, () => {}).moves.find((m) => m.id === 'vir-paper-boat')!.run();
    expect(st.pts).toBe(ptsBeforeBoat + 6);
    expect(st.message).toContain('桥下水冷，马过不去，坐船回家吧');

    getStageView(st, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(st.threat).toBe(0);
    getStageView(st, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(st.phase).toBe('settle');
    expect(st.outcomes[11]).toBe('success');
    expect(st.tokens.some((t) => t.id === 'bridge_lantern_oar')).toBe(true);

    // 4. Dawn to D12 -> bridge_lantern_oar grants +1 C and lowers D12 Ferryman Threat0 by 1!
    const cBeforeDawn = st.c;
    dawn(st);
    expect(st.day).toBe(12);
    expect(st.c).toBe(cBeforeDawn + 1);
    expect(st.nightToolUsesToday).toBe(0);
    // D12 Ferryman risk=3, h<6 (+0), bridge_lantern_oar (-1) -> Threat0 = 2
    st.h = 3;
    expect(computeInitialThreat(st, NIGHT_ORDERS.n12_drowned_ferry)).toBe(2);
  });

  it('rotates expanded daytime orders across D4–D14 without back-to-back repeats of non-fixed orders', () => {
    expect(DAY_ORDERS.length).toBeGreaterThanOrEqual(26);
    const st = createRun('d1_full');
    st.ty = 8; // 3 orders per day

    const nonFixedIds = (ids: string[]) =>
      ids.filter((id) => {
        const def = ORDER_BY_ID[id];
        return Boolean(def && !def.fixedDay && !def.reliefOnly);
      });

    let prevNonFixed: string[] = [];
    const seenAcrossMidLate = new Set<string>();
    for (let d = 4; d <= 14; d++) {
      st.day = d;
      refreshDayOrders(st);
      const currNonFixed = nonFixedIds(st.todayOrders);
      expect(currNonFixed.length).toBeGreaterThan(0);
      // Consecutive days must not repeat yesterday's non-fixed order when fresh candidates exist
      for (const id of currNonFixed) {
        expect(prevNonFixed).not.toContain(id);
        seenAcrossMidLate.add(id);
      }
      // Simulate completing the first daytime order so history cooldown also engages
      const firstOrder = ORDER_BY_ID[st.todayOrders[0]];
      st.ap = 6;
      st.s = 10;
      st.c = 8;
      fulfillDayOrder(st, firstOrder, 'standard');
      expect(st.completedDayHistory?.[firstOrder.id]).toBe(d);
      prevNonFixed = currNonFixed;
    }

    // Broad variety of distinct non-fixed guests should appear across mid/late game
    expect(seenAcrossMidLate.size).toBeGreaterThanOrEqual(9);
  });

  it('guides D1 players through 5 non-blocking steps, supports dismissal, and auto-hides on D2', () => {
    const st = createRun('d1_full');
    expect(getDayOneGuideTip(st)?.step).toBe(1);

    // Complete first daytime order -> advances to step 2 (street intel)
    fulfillDayOrder(st, ORDER_BY_ID.d1_chen_white, 'standard');
    expect(getDayOneGuideTip(st)?.step).toBe(2);
    expect(getDayOneGuideTip(st)?.highlightSelector).toContain('open_street');

    // Switch to street -> highlights Liu Tailor
    st.dayTab = 'street';
    expect(getDayOneGuideTip(st)?.highlightSelector).toContain('intel_liu');

    // Flip to night board -> step 3
    st.dayTab = 'orders';
    flipToNight(st);
    expect(getDayOneGuideTip(st)?.step).toBe(3);

    // Enter night site -> step 4
    startSite(st);
    expect(getDayOneGuideTip(st)?.step).toBe(4);

    // Settle night -> step 5
    settleNight(st, 'success');
    expect(getDayOneGuideTip(st)?.step).toBe(5);
    expect(getDayOneGuideTip(st)?.text).toContain('铺务整理');

    // Dismissing hides immediately
    dismissTutorial(st);
    expect(getDayOneGuideTip(st)).toBeNull();

    // Even without dismissal, D2 auto-hides guide
    const st2 = createRun('d1_full');
    st2.day = 2;
    expect(getDayOneGuideTip(st2)).toBeNull();
  });

  it('exposes epilogue replay and summary card export hooks on end and bad_end stages', () => {
    const st = createRun('d15_final');
    st.phase = 'end';
    let replayed = false;
    let exported = false;
    const endView = getStageView(st, () => {}, {
      onReplayEpilogue: () => {
        replayed = true;
      },
      onExportSummaryCard: () => {
        exported = true;
      }
    });
    const replayBtn = endView.moves.find((m) => m.id === 'replay_epilogue');
    const exportBtn = endView.moves.find((m) => m.id === 'export_summary_card');
    expect(replayBtn).toBeDefined();
    expect(exportBtn).toBeDefined();
    replayBtn!.run();
    exportBtn!.run();
    expect(replayed).toBe(true);
    expect(exported).toBe(true);

    st.phase = 'bad_end';
    replayed = false;
    const badView = getStageView(st, () => {}, {
      onReplayEpilogue: () => {
        replayed = true;
      }
    });
    expect(badView.moves.some((m) => m.id === 'replay_epilogue')).toBe(true);
    expect(badView.moves.some((m) => m.id === 'export_summary_card')).toBe(false);
  });

  it('applies weather & almanac mechanics across fog, damp, omen, and finale days', () => {
    // 1. D3 fog: exposing trap gives +2 bonus pts (total +8), alley search gives +2 bonus pts
    const d3 = createRun('d1_full');
    d3.day = 3;
    expect(getWeatherEffect(3).category).toBe('fog');
    expect(getWeatherEffect(3).trapExposeBonusPts).toBe(2);
    flipToNight(d3);
    const d3Trap = d3.todayNightOrders.find((id) => id.startsWith('trap_'))!;
    getStageView(d3, () => {}).moves.find((m) => m.id === `pick_night_${d3Trap}`)!.run();
    d3.dialogueStep = 99;
    const ptsBeforeTrap = d3.pts;
    getStageView(d3, () => {}).moves.find((m) => m.id === `reject_night_${d3Trap}`)!.run();
    expect(d3.pts).toBe(ptsBeforeTrap + 8);

    // 2. D4 damp: clean shop gains +1 extra C (total +3), night success gains +5 bonus cash
    const d4 = createRun('d1_full');
    d4.day = 4;
    d4.s = 6;
    d4.c = 5;
    d4.m = 50;
    expect(getWeatherEffect(4).category).toBe('damp');
    flipToNight(d4);
    const mBeforeD4 = d4.m;
    settleNight(d4, 'success');
    expect(d4.m).toBe(mBeforeD4 + NIGHT_ORDERS.n4_cross_alley.pay + 5);
    const cBeforeClean = d4.c;
    getStageView(d4, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!.run();
    expect(d4.c).toBe(cBeforeClean + 3);

    // 3. D6 omen/peak: night success gains +6 extra pts, teahouse lowers yin by 2
    const d6 = createRun('d6_peak');
    d6.h = 6;
    d6.triggeredEchoIds = ['echo_d2_wu']; // isolate weather effect from D2 causal echo
    d6.dayTab = 'street';
    d6.streetZone = 'back';
    getStageView(d6, () => {}).moves.find((m) => m.id === 'explore_teahouse')!.run();
    expect(d6.h).toBe(4); // base -1 + omen -1

    // 4. D15 finale: daytime order gains +5 bonus cash
    const d15 = createRun('d15_final');
    const mBeforeD15 = d15.m;
    fulfillDayOrder(d15, ORDER_BY_ID.d15_grand_closing, 'standard');
    expect(d15.m).toBe(mBeforeD15 + ORDER_BY_ID.d15_grand_closing.payBase + 5);
  });

  it('supports opposing incense shop grey deals and next-day rival grudge aftermath', () => {
    const st = createRun('d2_story');
    st.dayTab = 'street';
    st.m = 40;
    st.s = 4;
    st.c = 6;
    st.h = 4;

    // Dirty cheap paper supply (-8 M, +6 S, -1 C, +1 H)
    const dirtyMove = getStageView(st, () => {}).moves.find((m) => m.id === 'incense_dirty_supply');
    expect(dirtyMove).toBeDefined();
    expect(dirtyMove?.danger).toBeTruthy();
    dirtyMove!.run();
    expect(st.m).toBe(32);
    expect(st.s).toBe(10);
    expect(st.c).toBe(5);
    expect(st.h).toBe(5);
    expect(st.incenseDealToday).toBe(true);
    expect(st.metCharacterIds).toContain('incense_rival');

    // Shift handle on next day (-14 M, -1 handle, -1 ty, triggers next-day rival grudge -6 M on dawn)
    st.day = 3;
    st.incenseDealToday = false;
    st.handle = 1;
    st.ty = 5;
    st.m = 40;
    st.ap = 6;
    const shiftMove = getStageView(st, () => {}).moves.find((m) => m.id === 'incense_shift_heat');
    expect(shiftMove).toBeDefined();
    shiftMove!.run();
    expect(st.handle).toBe(0);
    expect(st.ty).toBe(4);
    expect(st.incenseRivalGrudge).toBe(true);

    const mBeforeDawn = st.m;
    st.ration = 2;
    flipToNight(st);
    settleNight(st, 'refused');
    dawn(st);
    expect(st.incenseRivalGrudge).toBe(false);
    expect(st.m).toBe(mBeforeDawn - 6);
  });

  it('supports strict difficulty rules and NG+ inherited token on new run', () => {
    expect(getTokenCatalog().length).toBeGreaterThanOrEqual(12);
    const st = createRun('d1_full', { difficulty: 'strict', inheritedTokenId: 'bronze_clasp' });
    expect(st.difficulty).toBe('strict');
    expect(st.phaseRemainingSec).toBe(STRICT_DAY_DURATION_SEC);
    expect(getPhaseDurationSec('board', 'strict')).toBe(STRICT_NIGHT_DURATION_SEC);
    expect(st.m).toBe(45);
    expect(st.s).toBe(7);
    expect(st.pts).toBe(16);
    expect(st.ration).toBe(1);
    expect(st.tokens.some((t) => t.id === 'bronze_clasp')).toBe(true);

    // Strict adds +1 Threat0 on risk >= 2 night orders
    const normalSt = createRun('d1_full');
    normalSt.h = 4;
    st.h = 4;
    expect(computeInitialThreat(st, NIGHT_ORDERS.n3_third_lamp)).toBe(
      computeInitialThreat(normalSt, NIGHT_ORDERS.n3_third_lamp) + 1
    );

    // Strict awards +30% extra pts on night success (+ bronze_clasp +10 cash) compared to normal run
    flipToNight(st);
    flipToNight(normalSt);
    const strictPtsBefore = st.pts;
    const normalPtsBefore = normalSt.pts;
    const mBefore = st.m;
    settleNight(st, 'success');
    settleNight(normalSt, 'success');
    const baseOrder = NIGHT_ORDERS.n1_alley_sendoff;
    expect(st.pts - strictPtsBefore - (normalSt.pts - normalPtsBefore)).toBe(
      Math.ceil(baseOrder.ptsReward * 0.3)
    );
    expect(st.m).toBe(mBefore + baseOrder.pay + 10);
  });

  it('supports 3 independent save slots and UTF-8 backup code export/import with meta merge', () => {
    const origLocal = globalThis.localStorage;
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      clearMetaArchive();
      const s1 = createRun('d1_full');
      s1.m = 123;
      saveRun(s1, 1);

      const s2 = createRun('d6_peak', { difficulty: 'strict' });
      s2.pts = 222;
      setActiveSaveSlot(2);
      saveRun(s2, 2);
      expect(getActiveSaveSlot()).toBe(2);

      const slots = listSaveSlots();
      expect(slots[0].empty).toBe(false);
      expect(slots[0].m).toBe(123);
      expect(slots[1].empty).toBe(false);
      expect(slots[1].pts).toBe(222);
      expect(slots[1].difficulty).toBe('strict');
      expect(slots[2].empty).toBe(true);

      // Export slot 2 backup code, wipe storage, then import into slot 3
      const code = exportBackupCode(s2);
      expect(code.startsWith('PAPERFIRE5:')).toBe(true);
      mem.clear();

      const imported = importBackupCode(code, 3);
      expect(imported.ok).toBe(true);
      if (imported.ok) {
        expect(imported.state.day).toBe(6);
        expect(imported.state.pts).toBe(222);
        expect(imported.state.difficulty).toBe('strict');
      }
      expect(loadRun(3).pts).toBe(222);
      expect(getInheritableTokens(loadMetaArchive()).some((t) => t.id === 'bronze_clasp')).toBe(true);

      // Corrupted code returns safe error
      const bad = importBackupCode('PAPERFIRE5:!!!not-base64!!!', 3);
      expect(bad.ok).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('resolves all 8 folk ambient soundscape scenes and rainy damp overlay accurately', () => {
    const st = createRun('d1_full');
    expect(resolveAmbientScene(st).mode).toBe('day');
    expect(resolveAmbientScene(st).rainy).toBe(false);

    // Daytime street stroll switches to street soundscape
    st.dayTab = 'street';
    expect(resolveAmbientScene(st).mode).toBe('street');

    // D4 damp weather activates rainy overlay across day & night
    st.day = 4;
    st.dayTab = 'orders';
    const d4Day = resolveAmbientScene(st);
    expect(d4Day.mode).toBe('day');
    expect(d4Day.rainy).toBe(true);
    expect(d4Day.label).toContain('细雨');

    flipToNight(st);
    expect(resolveAmbientScene(st).mode).toBe('night');
    expect(resolveAmbientScene(st).rainy).toBe(true);

    startSite(st);
    expect(resolveAmbientScene(st).mode).toBe('site');

    // Three peak nights map to dedicated folk themes: suona / temple drums / erhu opera
    const d6 = createRun('d6_peak');
    flipToNight(d6);
    expect(resolveAmbientScene(d6).mode).toBe('peak_bride');
    expect(resolveAmbientScene(d6).label).toContain('唢呐');

    const d10 = createRun('d10_temple');
    flipToNight(d10);
    expect(resolveAmbientScene(d10).mode).toBe('peak_temple');
    expect(resolveAmbientScene(d10).label).toContain('锣鼓');

    const d13 = createRun('d1_full');
    d13.day = 13;
    flipToNight(d13);
    expect(resolveAmbientScene(d13).mode).toBe('peak_opera');
    expect(resolveAmbientScene(d13).label).toContain('二胡');

    // Hidden tab or outcome phases turn ambient off
    expect(resolveAmbientScene(d13, true).mode).toBe('off');
    d13.phase = 'end';
    expect(resolveAmbientScene(d13).mode).toBe('off');
  });

  it('persists independent master, ambient, and sfx volumes with safe clamping', () => {
    const origLocal = globalThis.localStorage;
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      const a1 = createSfx();
      expect(a1.setVolume(1.5)).toBe(1);
      expect(a1.setAmbientVolume(0.45)).toBe(0.45);
      expect(a1.setSfxVolume(-0.2)).toBe(0);
      a1.setAmbient('peak_bride', { rainy: true, label: '北巷红妆 · 远方唢呐' });
      expect(a1.ambientMode).toBe('peak_bride');
      expect(a1.ambientLabel).toContain('唢呐');

      // Reloaded engine restores persisted separate volume levels
      const a2 = createSfx();
      expect(a2.volume).toBe(1);
      expect(a2.ambientVolume).toBe(0.45);
      expect(a2.sfxVolume).toBe(0);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('transitions cleanly from D15 ending into D16+ endless mode and supports direct d16_endless scenario', () => {
    const st = createRun('d15_final');
    flipToNight(st);
    settleNight(st, 'success');
    dawn(st);
    expect(st.phase).toBe('end');

    const endView = getStageView(st, () => {});
    const enterBtn = endView.moves.find((m) => m.id === 'enter_endless');
    expect(enterBtn).toBeDefined();
    enterBtn!.run();

    expect(st.endless).toBe(true);
    expect(st.day).toBe(16);
    expect(st.phase).toBe('day');
    expect(st.endlessWave).toBe(1);
    expect((st.endlessEdicts ?? []).length).toBe(1);
    expect(st.items.extraTurnCharm).toBeGreaterThanOrEqual(1);
    expect(st.todayOrders.length).toBe(3);

    // Direct d16_endless scenario starts ready for endless loop
    const direct = createRun('d16_endless');
    expect(direct.endless).toBe(true);
    expect(direct.day).toBe(16);
    expect(direct.upgrades.length).toBe(4);
    expect(direct.todayOrders.length).toBe(3);
  });

  it('enforces 5-day endless waves, viral tide (day 3), peak night (day 5), and all 6 endless edicts', () => {
    // Wave 4+ stacks 2 distinct edicts
    expect(rollEndlessEdicts(1).length).toBe(1);
    expect(rollEndlessEdicts(4).length).toBe(2);
    expect(new Set(rollEndlessEdicts(4)).size).toBe(2);

    // 1. fog_clock shortens phase duration by 15%
    expect(getPhaseDurationSec('day', 'normal', true)).toBe(Math.floor(DAY_DURATION_SEC * 0.85));

    // 2. heavy_omen adds +1 initial Threat0
    const st = createRun('d16_endless');
    st.endlessEdicts = [];
    st.h = 4;
    const baseThreat = computeInitialThreat(st, NIGHT_ORDERS.n7_mirror_guest);
    st.endlessEdicts = ['heavy_omen'];
    expect(computeInitialThreat(st, NIGHT_ORDERS.n7_mirror_guest)).toBe(Math.min(5, baseThreat + 1));

    // 3. double_trap spawns 2 distinct trap guests at night
    st.endlessEdicts = ['double_trap'];
    flipToNight(st);
    const trapIds = st.todayNightOrders.filter((id) => id.startsWith('trap_'));
    expect(trapIds.length).toBe(2);
    expect(new Set(trapIds).size).toBe(2);

    // 4. damp_paper raises street supply cost by +5 and lowers C by 1 on dawn
    const d17 = createRun('d16_endless');
    d17.day = 17;
    d17.endlessEdicts = ['damp_paper'];
    d17.dayTab = 'street';
    d17.tokens = []; // remove courier discount
    const mBeforeBuy = d17.m;
    getStageView(d17, () => {}).moves.find((m) => m.id === 'supply_small')!.run();
    expect(d17.m).toBe(mBeforeBuy - 15); // base 10 + damp_paper 5

    // 5. sealed_tongue costs 1 extra F to ask Liu Tailor
    d17.endlessEdicts = ['sealed_tongue'];
    const fBeforeAsk = d17.f;
    getStageView(d17, () => {}).moves.find((m) => m.id === 'inquire_liu')!.run();
    expect(d17.f).toBe(fBeforeAsk - 1);

    // 6. Day 18 (wave day 3) spawns viral guest; Day 20 (wave day 5) spawns peak guest + peak soundscape + hungry_yin consumes 2 rations on dawn
    const d18 = createRun('d16_endless');
    d18.day = 18;
    d18.endlessEdicts = [];
    flipToNight(d18);
    expect(d18.todayNightOrders.some((id) => id.startsWith('n_vir_'))).toBe(true);

    const d20 = createRun('d16_endless');
    d20.day = 20;
    d20.endlessEdicts = ['hungry_yin'];
    d20.ration = 3;
    flipToNight(d20);
    expect(getScheduledNightOrder(20, d20.h).peak).toBe(true);
    expect(resolveAmbientScene(d20).mode).toBe('peak_bride');
    settleNight(d20, 'success');
    const scoreBeforeWave2 = d20.endlessScore ?? 0;
    dawn(d20);
    expect(d20.day).toBe(21);
    expect(d20.endlessWave).toBe(2);
    expect(d20.ration).toBe(1); // consumed 1 base + 1 hungry_yin
    expect((d20.endlessScore ?? 0)).toBeGreaterThan(scoreBeforeWave2);
  });

  it('supports endless-only supplies (extra turn charm, merit incense, dynamic ward doll pricing) and site extra turn', () => {
    const st = createRun('d16_endless');
    st.pts = 200;
    st.m = 100;
    st.handle = 1;
    st.h = 8;
    st.items.extraTurnCharm = 1;

    // Dynamic ward doll cost scales with wave: 28 + wave*4 = 32 on wave 1
    expect(getWardDollCost(st)).toBe(32);
    const ptsBeforeDoll = st.pts;
    expect(redeemSystemSupply(st, 'sys_ward_doll')).toBe(true);
    expect(st.pts).toBe(ptsBeforeDoll - 32);

    // Extra turn charm caps at 2
    expect(redeemSystemSupply(st, 'sys_extra_turn')).toBe(true);
    expect(st.items.extraTurnCharm).toBe(2);
    expect(redeemSystemSupply(st, 'sys_extra_turn')).toBe(false);

    // Merit incense clears handle, lowers yin, and adds +150 endlessScore
    const scoreBefore = st.endlessScore ?? 0;
    expect(redeemSystemSupply(st, 'sys_merit_incense')).toBe(true);
    expect(st.handle).toBe(0);
    expect(st.h).toBe(5);
    expect(st.endlessScore).toBe(scoreBefore + 150);

    // Using extra turn charm inside night site grants net +1 turn and -1 threat
    flipToNight(st);
    startSite(st);
    st.threat = 3;
    const turnsBefore = st.turns;
    getStageView(st, () => {}).moves.find((m) => m.id === 'use-extra-turn')!.run();
    expect(st.turns).toBe(turnsBefore + 1);
    expect(st.threat).toBe(2);
    expect(st.items.extraTurnCharm).toBe(1);
  });

  it('supports wave-5 endless retirement, strict endless ironman no-rollback, D20+ persistence, and meta endless records', () => {
    const origLocal = globalThis.localStorage;
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      clearMetaArchive();
      // 1. Wave-5 peak settle offers retire_endless and records meta endless high scores
      const st = createRun('d16_endless');
      st.day = 20;
      st.maxDay = 20;
      st.endlessWave = getEndlessWave(20);
      flipToNight(st);
      settleNight(st, 'success');
      const settleView = getStageView(st, () => {});
      const retireMove = settleView.moves.find((m) => m.id === 'retire_endless');
      expect(retireMove).toBeDefined();
      retireEndlessRun(st);
      expect(st.phase).toBe('end');
      expect(st.endlessRetired).toBe(true);

      const meta = loadMetaArchive();
      expect(meta.bestEndlessDay).toBe(20);
      expect(meta.bestEndlessWaves).toBe(1);
      expect(meta.bestEndlessScore).toBeGreaterThan(0);

      // 2. D22 endless state persists and reloads cleanly (>15 days allowed)
      const d22 = createRun('d16_endless');
      d22.day = 22;
      d22.maxDay = 22;
      d22.endlessWave = 2;
      saveRun(d22, 1);
      const reloaded = loadRun(1);
      expect(reloaded.endless).toBe(true);
      expect(reloaded.day).toBe(22);

      // 3. Strict + Endless is Ironman (no rollback), whereas normal Endless allows rollback
      const ironman = createRun('d16_endless', { difficulty: 'strict' });
      ironman.phase = 'bad_end';
      expect(rollbackToLastDay(ironman)).toBe(false);
      expect(getStageView(ironman, () => {}).moves.some((m) => m.id === 'rollback_day')).toBe(false);

      const normalEndless = createRun('d16_endless', { difficulty: 'normal' });
      normalEndless.phase = 'bad_end';
      expect(rollbackToLastDay(normalEndless)).toBe(true);
      expect(normalEndless.phase).toBe('day');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('auto-paginates long dialogue beats across all day and night orders into compact boxes with balanced highlights', () => {
    const allBeatGroups = [
      ...DAY_ORDERS.map((o) => o.storyBeats),
      ...Object.values(ALL_NIGHT_ORDERS).map((o) => o.storyBeats)
    ];
    let splitCount = 0;
    for (const group of allBeatGroups) {
      const paged = paginateDialogueBeats(group);
      expect(paged.length).toBeGreaterThanOrEqual(group.length);
      if (paged.length > group.length) splitCount++;
      for (const beat of paged) {
        // Every paginated dialogue box stays crisp & readable (within limit + small orphan tolerance)
        expect(visibleDialogueLength(beat.line)).toBeLessThanOrEqual(MAX_DIALOGUE_LINE_CHARS + 8);
        // Highlight ** markers must always stay balanced in pairs
        const stars = beat.line.match(/\*\*/g)?.length ?? 0;
        expect(stars % 2).toBe(0);
      }
    }
    expect(splitCount).toBeGreaterThan(10);
  });

  it('assigns a unique valid entrance choreography to every character variant and special night order', () => {
    const resolved = new Set<GuestEntranceId>();
    for (const order of DAY_ORDERS) {
      const id = resolveGuestEntranceId(order.guestArt, order.id);
      expect(id).toBeTruthy();
      resolved.add(id!);
    }
    for (const order of Object.values(ALL_NIGHT_ORDERS)) {
      const id = resolveGuestEntranceId(order.guestArt, order.id);
      expect(id).toBeTruthy();
      resolved.add(id!);
    }
    // Includes special overrides for watched door, quiet borrower, and final audit
    expect(resolved.has('watched_door')).toBe(true);
    expect(resolved.has('quiet_borrower')).toBe(true);
    expect(resolved.has('final_audit')).toBe(true);
    expect(resolved.size).toBeGreaterThanOrEqual(30);

    for (const id of resolved) {
      const dur = getGuestEntranceDuration(id);
      expect(dur).toBeGreaterThanOrEqual(1.4);
      expect(dur).toBeLessThanOrEqual(2.5);
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        const pose = computeGuestEntrancePose(id, p, 652, 1.2, false);
        expect(Number.isFinite(pose.x)).toBe(true);
        expect(Number.isFinite(pose.offsetY)).toBe(true);
        expect(Number.isFinite(pose.scaleX)).toBe(true);
        expect(Number.isFinite(pose.scaleY)).toBe(true);
        expect(Math.abs(pose.scaleX)).toBeGreaterThanOrEqual(0.05);
        expect(Math.abs(pose.scaleY)).toBeGreaterThanOrEqual(0.05);
        expect(pose.alpha).toBeGreaterThanOrEqual(0);
        expect(pose.alpha).toBeLessThanOrEqual(1);
      }
      const endPose = computeGuestEntrancePose(id, 1, 652, 2.0, false);
      expect(endPose.x).toBe(652);
      expect(endPose.alpha).toBe(1);
      expect(endPose.scaleX).toBe(1);
      expect(endPose.scaleY).toBe(1);
    }
  });

  it('unlocks Aqi system supplies, upgrades, tools, skills, and lore progressively across Lv.1-Lv.9', () => {
    const st = createRun('d1_full');
    st.pts = 900;
    st.m = 600;

    expect(SYSTEM_LEVELS).toHaveLength(9);
    expect(SYSTEM_SKILLS).toHaveLength(12);
    expect(TOWN_INTEL_DOCS).toHaveLength(9);

    // Fresh Day 1 starts at Lv.1 初契学徒
    expect(computeSystemLevel(st).level).toBe(1);
    expect(redeemSystemSupply(st, 'sys_ward_doll')).toBe(false);
    expect(buyShopUpgrade(st, 'copper_bell')).toBe(false);
    expect(buyInspectionTool(st, 'red_thread')).toBe(false);
    expect(learnSystemSkill(st, 'craft_nimble')).toBe(false);
    expect(scanTonightTrapIntel(st)).toBe(false);
    expect(decryptDiaryPage(st, 'diary_1')).toBe(false);

    // Infusing system EXP three times on Day 1 pushes Lv.1 -> Lv.2 引灯掌柜 (54 >= 50)
    const r1 = infuseSystemExp(st);
    expect(r1.ok).toBe(true);
    expect(r1.leveledUp).toBe(false);
    const r2 = infuseSystemExp(st);
    expect(r2.ok).toBe(true);
    expect(r2.leveledUp).toBe(false);
    const r3 = infuseSystemExp(st);
    expect(r3.ok).toBe(true);
    expect(r3.leveledUp).toBe(true);
    expect(r3.level).toBe(2);

    // Lv.2 unlocks ward doll, copper bell & red thread
    expect(redeemSystemSupply(st, 'sys_ward_doll')).toBe(true);
    expect(buyShopUpgrade(st, 'copper_bell')).toBe(true);
    expect(buyInspectionTool(st, 'red_thread')).toBe(true);
    // Still Lv.2 until reaching 120 EXP
    expect(computeSystemLevel(st).level).toBe(2);

    // Advance to D3 + Lv.3 (120): unlocks scan, forecast, diary_1 & tall_cabinet
    st.day = 3;
    st.sysExpBonus = 70; // 36 + 24 + 70 = 130 >= 120 (Lv.3)
    expect(computeSystemLevel(st).level).toBe(3);
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(decryptDiaryPage(st, 'diary_1')).toBe(true);
    expect(buyShopUpgrade(st, 'tall_cabinet')).toBe(true);
    expect(forecastTomorrowIntel(st)).toBe(true);

    // Advance to D4 + Lv.4 观煞行家 (220): unlocks bronze_mirror & jade_censer
    st.day = 4;
    st.sysExpBonus = 150;
    expect(computeSystemLevel(st).level).toBe(4);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(true);
    expect(buyShopUpgrade(st, 'jade_censer')).toBe(true);

    // Advance to D5 + Lv.5 镇魂敕主 (340): unlocks iron_bolt & intel_red_bride
    st.day = 5;
    st.sysExpBonus = 230;
    expect(computeSystemLevel(st).level).toBe(5);
    expect(buyShopUpgrade(st, 'iron_bolt')).toBe(true);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(true);

    // Advance to D13 + Lv.6 永安界主 (490 <= exp < 670): Lv.7+ upgrades & dossiers stay gated
    st.day = 13;
    st.sysExpBonus = 230;
    expect(computeSystemLevel(st).level).toBe(6);
    expect(computeSystemLevel(st).isMax).toBe(false);
    expect(buyShopUpgrade(st, 'cinnabar_inkstone')).toBe(false);
    expect(decryptTownIntel(st, 'intel_three_sins')).toBe(false);
    expect(decryptTownIntel(st, 'intel_true_ending')).toBe(true);

    // Lv.7 司夜巡灯 (670): unlocks cinnabar_inkstone, intel_three_sins & rule_name
    st.sysExpBonus = 400;
    expect(computeSystemLevel(st).level).toBe(7);
    expect(buyShopUpgrade(st, 'cinnabar_inkstone')).toBe(true);
    expect(decryptTownIntel(st, 'intel_three_sins')).toBe(true);
    expect(buyShopUpgrade(st, 'beam_plaque')).toBe(false);
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(false);

    // Lv.8 阴阳司簿 (880): unlocks beam_plaque (+1 apMax), sys_spirit_dew & intel_ancestral_pact
    st.sysExpBonus = 600;
    expect(computeSystemLevel(st).level).toBe(8);
    const apMaxBefore = st.apMax;
    expect(buyShopUpgrade(st, 'beam_plaque')).toBe(true);
    expect(st.apMax).toBe(apMaxBefore + 1);
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(true);
    expect(decryptTownIntel(st, 'intel_ancestral_pact')).toBe(true);

    // Lv.9 掌灯破界 (1120, max): reveals all 7 iron rules, unlocks intel_beyond_fog at half cost, blocks infusion
    st.sysExpBonus = 860;
    const maxLv = computeSystemLevel(st);
    expect(maxLv.level).toBe(9);
    expect(maxLv.isMax).toBe(true);
    expect(getSystemProgressUnlocks(st).revealedRules).toHaveLength(YONGAN_SHOP_RULES.length);
    const beyondDoc = TOWN_INTEL_DOCS.find((d) => d.id === 'intel_beyond_fog')!;
    expect(getLoreDecryptCost(st, beyondDoc.costPts)).toBe(Math.max(4, Math.ceil(beyondDoc.costPts * 0.5)));
    const ptsBeforeDecrypt = st.pts;
    expect(decryptTownIntel(st, 'intel_beyond_fog')).toBe(true);
    expect(st.pts).toBe(ptsBeforeDecrypt - getLoreDecryptCost(st, beyondDoc.costPts));
    expect(infuseSystemExp(st).ok).toBe(false);
  });

  it('supports Tier-4 secret skills, Lv.7-9 shop/supply/passive synergies, and active site move 双灯封界', () => {
    const st = createRun('d6_peak');
    st.pts = 900;
    st.m = 600;
    st.h = 12; // yinBonus = 2
    st.c = 4;
    st.learnedSkills = [];
    st.upgrades = [];
    st.sysExpBonus = 1100; // Lv.9 (1120+)

    // Learn all 3 branches up through Tier-4 秘传
    expect(learnSystemSkill(st, 'craft_nimble')).toBe(true);
    expect(learnSystemSkill(st, 'craft_trim')).toBe(true);
    expect(learnSystemSkill(st, 'craft_master')).toBe(true);
    expect(learnSystemSkill(st, 'craft_soul')).toBe(true);

    expect(learnSystemSkill(st, 'sight_echo')).toBe(true);
    expect(learnSystemSkill(st, 'sight_omen')).toBe(true);
    expect(learnSystemSkill(st, 'sight_eye')).toBe(true);
    expect(learnSystemSkill(st, 'sight_truth')).toBe(true);

    expect(learnSystemSkill(st, 'ward_flame')).toBe(true);
    expect(learnSystemSkill(st, 'ward_heart')).toBe(true);
    expect(learnSystemSkill(st, 'ward_decree')).toBe(true);
    expect(learnSystemSkill(st, 'ward_seal')).toBe(true);
    expect(st.claimedCodexMilestones).toContain('ms_skill_9');
    expect(st.claimedCodexMilestones).toContain('ms_level_7');

    // Buy Lv.7 cinnabar_inkstone & Lv.8 beam_plaque
    expect(buyShopUpgrade(st, 'cinnabar_inkstone')).toBe(true);
    expect(buyShopUpgrade(st, 'beam_plaque')).toBe(true);

    // Threat reduction stacks beam_plaque (peak -1) + sight_truth (yinBonus > 0 -> -1) + sight_eye (-1)
    const bride = NIGHT_ORDERS.n6_peak_bride;
    const baseThreatWithoutNew = computeInitialThreat(
      { ...st, upgrades: [], learnedSkills: ['sight_eye'] },
      bride
    );
    const reducedThreat = computeInitialThreat(st, bride);
    expect(reducedThreat).toBe(Math.max(1, baseThreatWithoutNew - 2));

    // Spirit dew supply: H -3, C +2, F +1
    const hBeforeDew = st.h;
    const cBeforeDew = st.c;
    const fBeforeDew = st.f;
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(true);
    expect(st.h).toBe(Math.max(0, hBeforeDew - 3));
    expect(st.c).toBe(cBeforeDew + 2);
    expect(st.f).toBe(fBeforeDew + 1);

    // Trap expose gets sight_echo (+4) + sight_truth (+6, extra H -1) + Lv.9 (+4)
    flipToNight(st);
    const trapOrder = getScheduledTrapOrder(6);
    st.h = 6;
    const ptsBeforeTrap = st.pts;
    exposeNightTrap(st, trapOrder);
    expect(st.pts).toBe(ptsBeforeTrap + 6 + 4 + 6 + 4);
    expect(st.h).toBe(4); // base -1 + sight_truth -1

    // Active Tier-4 site move: 秘 · 双灯封界 (threat -3, H -1, C +2, once per night)
    st.activeNightOrderId = bride.id;
    startSite(st);
    st.threat = 5;
    st.h = 5;
    const cSiteBefore = st.c;
    const sealMove = getStageView(st, () => {}).moves.find((m) => m.id === 'skill-ward-seal');
    expect(sealMove).toBeTruthy();
    expect(sealMove!.reason).toBe('');
    sealMove!.run();
    expect(st.threat).toBe(2);
    expect(st.h).toBe(4);
    expect(st.c).toBe(cSiteBefore + 2);
    // Cannot reuse in the same night
    const sealMoveAgain = getStageView(st, () => {}).moves.find((m) => m.id === 'skill-ward-seal');
    expect(sealMoveAgain?.reason).toContain('双灯封界');

    // Night success grants cinnabar_inkstone (+5 pts) & craft_soul (C +1), and dawn lowers H -1
    const cBeforeSettle = st.c;
    settleNight(st, 'success');
    expect(st.c).toBe(cBeforeSettle + 1);
    expect(st.lastSettleSummary).toContain('朱砂压契砚 +5 功德');
    expect(st.lastSettleSummary).toContain('化纸通灵 洁净 +1');
    st.h = 5;
    st.ration = 3;
    dawn(st);
    expect(st.h).toBe(4); // cinnabar_inkstone dawn -1
  });

  it('triggers cross-day Old Street causal echoes once per run and tracks echo milestone & EXP', () => {
    expect(STREET_CAUSAL_ECHOES).toHaveLength(8);
    const st = createRun('d6_peak');
    st.day = 9;
    st.ap = 6;
    st.m = 120;
    st.h = 8;
    st.outcomes[2] = 'success';
    st.outcomes[3] = 'success';
    st.outcomes[5] = 'success';
    st.outcomes[8] = 'success';

    expect(findPendingStreetEcho(st, 'teahouse')?.id).toBe('echo_d2_wu');
    expect(findPendingStreetEcho(st, 'bookstore')?.id).toBe('echo_d3_ajie');
    expect(findPendingStreetEcho(st, 'shrine')?.id).toBe('echo_d5_account');
    expect(findPendingStreetEcho(st, 'tailor')?.id).toBe('echo_d8_tailor');

    const expBefore = computeSystemLevel(st).exp;
    st.dayTab = 'street';
    st.streetZone = 'back';

    // 1. Teahouse triggers echo_d2_wu (ty +1, h -1)
    const tyBefore = st.ty;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')!.run();
    expect(st.triggeredEchoIds).toContain('echo_d2_wu');
    expect(st.ty).toBe(tyBefore + 2); // base +1 + echo +1

    // 2. Bookstore triggers echo_d3_ajie (m +18, pts +6)
    const mBeforeBook = st.m;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.triggeredEchoIds).toContain('echo_d3_ajie');
    expect(st.m).toBe(mBeforeBook - 8 + 18);

    // 3. Shrine triggers echo_d5_account (pts +8, f +1) -> 3 echoes unlocks ms_echo_3 (+20 pts)
    const fBeforeShrine = st.f;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_shrine')!.run();
    expect(st.triggeredEchoIds).toContain('echo_d5_account');
    expect(st.f).toBe(fBeforeShrine + 1);
    expect(st.claimedCodexMilestones).toContain('ms_echo_3');
    expect(computeSystemLevel(st).exp).toBeGreaterThanOrEqual(expBefore + 24); // 3 * 8 EXP
  });

  it('offers 匠心守规 (ritual) craftsmanship choice on key folklore daytime orders and stacks with 化纸通灵', () => {
    const st = createRun('d6_peak');
    st.day = 7;
    const order = ORDER_BY_ID.d7_opera_crown;
    st.todayOrders = [order.id];
    st.selectedOrderId = order.id;
    st.dialogueStep = 99; // finished listening
    st.ap = 4;
    st.s = 6;
    st.c = 1; // below ritualMinC = 2
    st.h = 5;

    const movesLowC = getStageView(st, () => {}).moves;
    const ritualLocked = movesLowC.find((m) => m.id === `craft_ritual_${order.id}`);
    expect(ritualLocked).toBeTruthy();
    expect(ritualLocked!.reason).toBe('洁净≥2');

    // Raise cleanliness & learn craft_soul (化纸通灵)
    st.c = 3;
    st.learnedSkills = ['craft_nimble', 'craft_trim', 'craft_master', 'craft_soul'];
    const mBefore = st.m;
    const ptsBefore = st.pts;
    const tyBefore = st.ty;
    const hBefore = st.h;
    const cBefore = st.c;

    const ritualReady = getStageView(st, () => {}).moves.find((m) => m.id === `craft_ritual_${order.id}`);
    expect(ritualReady!.reason).toBe('');
    ritualReady!.run();

    expect(st.h).toBe(hBefore - 1);
    expect(st.c).toBe(cBefore + 2);
    expect(st.ty).toBe(tyBefore + order.tyReward + 2);
    expect(st.m).toBe(mBefore + order.payBase + 8 + 15);
    expect(st.pts).toBeGreaterThanOrEqual(ptsBefore + (order.ptsReward ?? 4) + 6 + 4);
    expect(st.visitRecords?.[0].result).toBe('completed_ritual');
  });

  it('assigns a unique portrait asset to every single character in CHARACTER_LIST (58/58 zero duplicates)', () => {
    const seen = new Map<string, string>();
    for (const c of CHARACTER_LIST) {
      const asset = getPortraitForCharacter(c.id, c.art, c.camp);
      expect(asset, `missing portrait for ${c.id}`).toBeTruthy();
      const src = asset!.src;
      expect(src).toMatch(/^\.\/portraits\/\d{2}-.+\.jpg$/);
      expect(seen.has(src), `duplicate portrait ${src} shared by ${seen.get(src)} and ${c.id}`).toBe(false);
      seen.set(src, c.id);
    }
    expect(seen.size).toBe(CHARACTER_LIST.length);
  });

  it('enforces D1-D3 staged feature unlocks, balanced EXP cadence, and anti-spoiler dual gates', () => {
    const st = createRun('d1_full');
    st.m = 120;
    st.s = 12;
    st.c = 6;
    st.ration = 5;

    // --- Day 1: Minimal Core Loop ---
    // Daytime counter shows ONLY standard & fine (hides rush, proxy, ritual)
    const d1Order = ORDER_BY_ID.d1_chen_white;
    st.selectedOrderId = d1Order.id;
    st.dialogueStep = 99;
    const d1CraftIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d1CraftIds).toContain(`craft_std_${d1Order.id}`);
    expect(d1CraftIds).toContain(`craft_fine_${d1Order.id}`);
    expect(d1CraftIds).not.toContain(`craft_rush_${d1Order.id}`);
    expect(d1CraftIds).not.toContain(`craft_proxy_${d1Order.id}`);
    expect(d1CraftIds).not.toContain(`craft_ritual_${d1Order.id}`);
    st.selectedOrderId = null;

    // Street on D1: only front street core (hides incense rival, craft_talisman, street_go_back)
    st.dayTab = 'street';
    const d1StreetIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d1StreetIds).toContain('supply_small');
    expect(d1StreetIds).toContain('inquire_liu');
    expect(d1StreetIds).not.toContain('incense_dirty_supply');
    expect(d1StreetIds).not.toContain('craft_talisman');
    expect(d1StreetIds).not.toContain('street_go_back');
    st.dayTab = 'orders';

    // Complete full Day 1 (2 living + 1 trap exposed + 1 night success = 38 EXP) -> STILL Lv.1 on D1!
    fulfillDayOrder(st, d1Order, 'standard');
    const secondD1 = ORDER_BY_ID[st.todayOrders.find((id) => id !== d1Order.id)!];
    fulfillDayOrder(st, secondD1, 'standard');
    flipToNight(st);
    const d1Trap = getScheduledTrapOrder(1);
    exposeNightTrap(st, d1Trap);
    settleNight(st, 'success');
    expect(computeSystemLevel(st).exp).toBe(38);
    expect(computeSystemLevel(st).level).toBe(1);

    // D1 settle hides helper hire
    const d1SettleIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d1SettleIds).not.toContain('settle_hire_helper');

    // --- Day 2 Dawn: Crosses to Lv.2 (56 >= 50) & unlocks risk/reward mechanics ---
    dawn(st);
    expect(st.day).toBe(2);
    expect(computeSystemLevel(st).level).toBe(2);
    expect(st.message).toContain('阿契启封');

    // D2 counter opens rush & proxy, still hides ritual
    const d2Order = ORDER_BY_ID.d2_wu_cleanse;
    st.selectedOrderId = d2Order.id;
    st.dialogueStep = 99;
    const d2CraftIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d2CraftIds).toContain(`craft_rush_${d2Order.id}`);
    expect(d2CraftIds).toContain(`craft_proxy_${d2Order.id}`);
    expect(d2CraftIds).not.toContain(`craft_ritual_${d2Order.id}`);
    st.selectedOrderId = null;

    // D2 street opens incense rival & craft_talisman, still hides back street
    st.dayTab = 'street';
    const d2StreetIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d2StreetIds).toContain('incense_dirty_supply');
    expect(d2StreetIds).toContain('craft_talisman');
    expect(d2StreetIds).not.toContain('street_go_back');
    st.dayTab = 'orders';

    // D2 settle opens helper hire
    flipToNight(st);
    settleNight(st, 'success');
    expect(getStageView(st, () => {}).moves.some((m) => m.id === 'settle_hire_helper')).toBe(true);

    // --- Day 3 Dawn: Back street & ritual craftsmanship unlock, Bookstore respects anti-spoiler minDay ---
    dawn(st);
    expect(st.day).toBe(3);
    expect(st.message).toContain('深街旧坊');
    st.dayTab = 'street';
    expect(getStageView(st, () => {}).moves.some((m) => m.id === 'street_go_back')).toBe(true);

    // Even if player rushes high EXP on D3, future chapter dossiers/diaries/rules stay sealed by minDay!
    st.sysExpBonus = 1200; // Lv.9 on Day 3
    expect(computeSystemLevel(st).level).toBe(9);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(false); // minDay 5
    expect(decryptTownIntel(st, 'intel_true_ending')).toBe(false); // minDay 13
    expect(decryptDiaryPage(st, 'diary_5')).toBe(false); // minDay 12
    expect(getSystemProgressUnlocks(st).revealedRules.some((r) => r.id === 'rule_lamp_eternal')).toBe(false);

    // Bookstore free dossier drop on D3 only pulls from D1–D3 dossiers (never leaks D5+ spoilers)
    st.unlockedIntelIds = ['intel_three_lamps', 'intel_system_origin']; // all minDay <= 3 already unlocked
    st.streetZone = 'back';
    st.bookstoreVisitsTotal = 1; // next visit is #2
    const ptsBeforeBook = st.pts;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.unlockedIntelIds).toHaveLength(2); // did NOT leak intel_red_bride!
    expect(st.pts).toBeGreaterThanOrEqual(ptsBeforeBook + 14); // awarded fallback research bonus (+ milestones)
    expect(st.log.some((entry) => entry.includes('考据赏金'))).toBe(true);
  });

  it('unlocks all 58 roster characters monotonically across Aqi Lv.4-Lv.9', () => {
    const countsByLv = ([4, 5, 6, 7, 8, 9] as const).map(
      (lv) => CHARACTER_LIST.filter((c) => isCharacterLevelUnlocked(lv, c)).length
    );
    // Strict monotonic growth from Lv.4 (D1-D3 batch) to Lv.9 (all 58 characters)
    expect(countsByLv[0]).toBe(16);
    for (let i = 1; i < countsByLv.length; i++) {
      expect(countsByLv[i]).toBeGreaterThan(countsByLv[i - 1]);
    }
    expect(countsByLv[countsByLv.length - 1]).toBe(CHARACTER_LIST.length);
    // Every character maps within Lv.4..Lv.9
    for (const c of CHARACTER_LIST) {
      const lv = getCharacterUnlockLevel(c);
      expect(lv).toBeGreaterThanOrEqual(4);
      expect(lv).toBeLessThanOrEqual(9);
    }
  });
});
