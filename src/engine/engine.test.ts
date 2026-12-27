import { afterEach, describe, expect, it } from 'vitest';
import { CHARACTER_LIST, CHARACTER_PROFILES, getCharacterForDayOrder, getCharacterForNightOrder } from '../data/characters';
import { FULL_CHARACTER_LIST } from '../data/characterDossiers';
import { FULL_DIARY_PAGES, FULL_TOWN_INTEL_DOCS, TOKEN_ECHOES } from '../data/codexProse';
import { SCENARIOS } from '../data/scenarios';
import { ALL_NIGHT_ORDERS, DAY_META, NIGHT_ORDERS, getDayMeta, getScheduledNightOrder, getScheduledTrapOrder } from '../data/night';
import { DAY_ORDERS, ORDER_BY_ID } from '../data/orders';
import { getPortraitForCharacter } from '../data/portraits';
import { getShopSceneSrc } from '../scene/comic2dScene';
import { STREET_CAUSAL_ECHOES } from '../data/street';
import {
  DIARY_PAGES,
  INSPECTION_TOOLS,
  SYSTEM_LEVELS,
  SYSTEM_SKILLS,
  TOWN_INTEL_DOCS,
  YONGAN_SHOP_RULES,
  buildDailyQuests,
  getCharacterUnlockLevel,
  isCharacterLevelUnlocked
} from '../data/systemShop';
import { buildClockView } from '../ui/clock';
import { escapeHtml } from '../ui/html';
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
  getDialogueAdvancePrompt,
  paginateDialogueBeats,
  visibleDialogueLength,
  STRICT_DAY_DURATION_SEC,
  STRICT_NIGHT_DURATION_SEC,
  acceptDayOrderLater,
  buildLedgerNotes,
  buildPeepholeObservation,
  buyInspectionTool,
  buyShopUpgrade,
  canContinueSecondNightOrder,
  chooseEndlessBlessing,
  clearMetaArchive,
  clearSavedRun,
  computeInitialThreat,
  computePassiveYinFloor,
  computeRecognitionState,
  computeSystemLevel,
  computeThreatBreakdown,
  continueSecondNightOrder,
  createRun,
  dawn,
  declineDayOrder,
  decryptDiaryPage,
  decryptTownIntel,
  deferNightOrder,
  dismissTutorial,
  enterEndlessMode,
  evaluateEnding,
  getEligibleEndings,
  exportBackupCode,
  exposeNightTrap,
  extendDayOrderDeadline,
  findPendingStreetEcho,
  flipToNight,
  forecastTomorrowIntel,
  fulfillDayOrder,
  getActiveSaveSlot,
  getDayOneGuideTip,
  getDayOrderDueDays,
  getEndlessWave,
  getInheritableTokens,
  getLoreDecryptCost,
  getNightOrderDueDays,
  getPhaseDurationSec,
  passDayDirectly,
  triggerNightTrap,
  triggerMaxLevelEnding,
  getStageView,
  getSystemDiagnostics,
  getSystemProgressUnlocks,
  getTokenCatalog,
  getWardDollCost,
  getWeatherEffect,
  hasEndlessBlessing,
  importBackupCode,
  infuseSystemExp,
  inspectNightGuest,
  isSkillLevelUnlocked,
  learnSystemSkill,
  leaveStreetShop,
  listSaveSlots,
  loadMetaArchive,
  loadRun,
  openStreetShop,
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
import { ENDING_ART_SRC, resolveEpilogueKind } from '../ui/endingMeta';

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
    const initH = state.h;
    const initTy = state.ty;
    const initPts = state.pts;

    fulfillDayOrder(state, order, 'fine');
    expect(state.m).toBe(initM + order.payBase + 4);
    expect(state.s).toBe(initS - (order.needS + 1));
    expect(state.h).toBe(Math.max(0, initH - 1));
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
    state.sysExpBonus = 640; // Lv.9 unlocks tall_cabinet (Lv.5), copper_bell (Lv.3), jade_censer (Lv.7), iron_bolt (Lv.9)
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

    // Jade censer automatically reduces H by 2 on dawn
    const prevH = state.h;
    flipToNight(state);
    settleNight(state, 'success');
    const afterSettleH = state.h;
    dawn(state);
    expect(state.h).toBe(Math.max(0, afterSettleH - 2));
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
    openStreetShop(state, 'tailor');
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

  it('allows optional shop chore during settle or passing directly to dawn', () => {
    const state = createRun('d1_full');
    flipToNight(state);
    settleNight(state, 'success');
    expect(state.phase).toBe('settle');
    expect(state.settleChoreDone).toBe(false);

    // Civilization-style: dawn is unlocked immediately even without picking a settle chore
    const beforeView = getStageView(state, () => {});
    const dawnBefore = beforeView.moves.find((m) => m.id === 'dawn');
    expect(dawnBefore?.reason ?? '').toBe('');

    // Picking '扫灰焚香净铺' still lowers yin cleanly before advancing to dawn
    state.h = 5;
    const prevS = state.s;
    beforeView.moves.find((m) => m.id === 'settle_clean_shop')!.run();
    expect(state.settleChoreDone).toBe(true);
    expect(state.s).toBe(prevS - 1);
    expect(state.h).toBe(3);

    const afterView = getStageView(state, () => {});
    const dawnAfter = afterView.moves.find((m) => m.id === 'dawn');
    expect(dawnAfter?.reason ?? '').toBe('');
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
    expect(FULL_CHARACTER_LIST.length).toBe(CHARACTER_LIST.length);
    expect(FULL_CHARACTER_LIST.length).toBeGreaterThanOrEqual(30);
    for (const profile of FULL_CHARACTER_LIST) {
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
    st.day = 5; // D5 + Lv.7 unlocks scan (Lv.6), forecast (Lv.6), and intel_red_bride (Lv.7 & D5)
    st.sysExpBonus = 360;
    st.pts = 80;
    st.h = 6;

    // 1. Scan tonight's trap & verify night board surfaces warning once trap speech finishes (also auto-claims ms_level_7 +24 pts)
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(st.pts).toBe(94);
    expect(st.scannedTrapDays).toContain(5);
    expect(st.informedDays).toContain(5);
    expect(scanTonightTrapIntel(st)).toBe(false); // cannot scan twice on same day

    // 2. Forecast tomorrow's night guest
    expect(forecastTomorrowIntel(st)).toBe(true);
    expect(st.pts).toBe(86);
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
    expect(st.claimedCodexMilestones).toContain('ms_level_7');
    // 86 - 36 (3 docs) + 15 (ms_intel_3) = 65
    expect(st.pts).toBe(65);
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
    expect(diag.trueEndingChecks).toHaveLength(6);
    expect(diag.trueEndingChecks.some((c) => c.label.includes('五篇日记'))).toBe(true);
  });

  it('enforces skill prerequisites, applies all 3 skill branches across day/night/site/settle, and claims skill milestones', () => {
    const st = createRun('d1_full');
    st.day = 2; // craft_talisman unlocked from D2
    st.sysExpBonus = 680; // Lv.9 unlocks Tier 1–3 skills for testing full branch synergies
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

    // Street craft_talisman costs 0 paper with craft_trim (inside Tailor Shop)
    st.dayTab = 'street';
    openStreetShop(st, 'tailor');
    const sBeforeTalisman = st.s;
    getStageView(st, () => {}).moves.find((m) => m.id === 'craft_talisman')!.run();
    expect(st.s).toBe(sBeforeTalisman);
    expect(st.items.talisman).toBe(1);

    // 2. Sight branch effects: echo trap alert + +10 pts, half-price scan + H-1, omen auto-informs & half-price forecast, eye lowers Threat0
    st.day = 3; // scan (D2) & forecast (D3) unlocked
    st.h = 7;
    expect(learnSystemSkill(st, 'sight_echo')).toBe(true);
    const hBeforeScan = st.h;
    const ptsBeforeScan = st.pts;
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(st.pts).toBe(ptsBeforeScan - 5); // half price (5 pts)
    expect(st.h).toBe(hBeforeScan - 1); // bonus yin reduction -1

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
    stEcho.sysExpBonus = 150; // Lv.4 unlocks sight_echo (听声辨影)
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
    stWard.sysExpBonus = 620; // Lv.9 unlocks Tier 1–3 ward skills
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

    // Turn 1: cast master skill 'skill-ward-decree' (costs S -1; on 3-turn peak night lowers Threat -3 while preserving peak ritual)
    const sBeforeDecree = stWard.s;
    const decreeMove = getStageView(stWard, () => {}).moves.find((m) => m.id === 'skill-ward-decree')!;
    expect(decreeMove.skill).toBe(true);
    decreeMove.run();
    expect(stWard.s).toBe(sBeforeDecree - 1);
    expect(stWard.threat).toBe(1);
    expect(stWard.steps).not.toContain('rite_main');

    // Turn 2: orthodox peak ritual finishes rite_main & drops Threat to 0
    getStageView(stWard, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    expect(stWard.threat).toBe(0);
    expect(stWard.steps).toContain('rite_main');

    // Turn 3: seal -> peak night cleared cleanly!
    getStageView(stWard, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(stWard.phase).toBe('settle');
    expect(stWard.outcomes[6]).toBe('success');

    // On a regular night, ward_decree still auto-completes the core prerequisite step
    const stRegWard = createRun('d1_full');
    stRegWard.day = 7;
    stRegWard.s = 5;
    stRegWard.learnedSkills = ['ward_flame', 'ward_heart', 'ward_decree'];
    stRegWard.activeNightOrderId = 'n7_mirror_guest';
    startSite(stRegWard);
    getStageView(stRegWard, () => {}).moves.find((m) => m.id === 'skill-ward-decree')!.run();
    expect(stRegWard.steps).toContain('rite_main');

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
    openStreetShop(st, 'teahouse');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')!.run();
    expect(st.f).toBe(f0 + 1);
    expect(st.ty).toBe(ty0 + 1);
    expect(st.h).toBe(h0 - 1);
    expect(getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')?.reason).toBeTruthy();

    // 2. Ink Bookshop: +10 pts, +1 C, meets old_scholar (valid profile ID); 2nd cumulative visit auto-decrypts a free town intel doc!
    const pts0 = st.pts;
    openStreetShop(st, 'bookstore');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.pts).toBe(pts0 + 10);
    expect(st.metCharacterIds).toContain('old_scholar');
    expect(st.metCharacterIds).not.toContain('elder_scholar');
    expect(st.bookstoreVisitsTotal).toBe(1);

    // 3. City God Shrine: -3 yin, +1 C, helper nerve +2
    const hBeforeShrine = st.h;
    const nerveBeforeShrine = st.helper.nerve;
    openStreetShop(st, 'shrine');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_shrine')!.run();
    expect(st.h).toBe(Math.max(0, hBeforeShrine - 3));
    expect(st.helper.nerve).toBe(nerveBeforeShrine + 2);

    // 4. Old Locust Alley daily discovery (Day 3 -> talisman +1)
    const talismanBeforeAlley = st.items.talisman;
    openStreetShop(st, 'alley');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_alley')!.run();
    expect(st.items.talisman).toBe(talismanBeforeAlley + 1);

    // Next day resets streetVisitedToday and 2nd bookstore visit unlocks a free intel doc
    flipToNight(st);
    settleNight(st, 'success');
    dawn(st);
    expect(st.streetZone).toBe('front');
    expect(st.streetVisitedToday).toHaveLength(0);

    st.dayTab = 'street';
    openStreetShop(st, 'bookstore');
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
      st.h = 4;
      flipToNight(st, { roll: 0.9 });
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
    openStreetShop(st, 'clinic');
    getStageView(st, () => {}).moves.find((m) => m.id === 'supply_lin_clean')!.run();
    expect(st.metCharacterIds).toContain('doctor_lin');
    openStreetShop(st, 'alley');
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
    openStreetShop(st, 'grocery');
    const mBeforeSupply = st.m;
    getStageView(st, () => {}).moves.find((m) => m.id === 'supply_small')!.run();
    expect(st.m).toBe(mBeforeSupply - 7);

    // 2. ward_badge gives extra -1 yin (total -4 on fog day 3) at City God Shrine (back street opens on Day 3)
    st.day = 3;
    openStreetShop(st, 'shrine');
    const hBeforeShrine = st.h;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_shrine')!.run();
    expect(st.h).toBe(hBeforeShrine - 4);
    leaveStreetShop(st);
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

    // 6. uneasy progress is surfaced explicitly in settle card + ward_badge grants -3 H on clean shop
    st.uneasy = true;
    st.uneasyCleanDays = 0;
    st.h = 6;
    const cleanCard0 = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!;
    expect(cleanCard0.detail).toContain('消煞进度 0/1');
    st.uneasyCleanDays = 1;
    const cleanCard1 = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!;
    expect(cleanCard1.card?.statusStamp).toBe('可消煞');
    const hBeforeClean = st.h;
    cleanCard1.run();
    expect(st.h).toBe(hBeforeClean - 3);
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

    // Day 12 (Lv.9+) unlocks all 5 former-owner diary pages (with dual-gate day >= minDay protection)
    const st = createRun('d1_full');
    st.day = 12;
    st.sysExpBonus = 500; // Lv.9 (198 + 500 = 698 >= 690)
    st.pts = 100;
    st.h = 7;
    for (const page of DIARY_PAGES) {
      expect(decryptDiaryPage(st, page.id)).toBe(true);
    }
    expect(st.diaryPageIds).toHaveLength(5);
    expect(st.h).toBe(2);
    expect(st.claimedCodexMilestones).toContain('ms_diary_5');
    expect(st.claimedCodexMilestones).toContain('ms_level_7');
    // 100 - 50 (5 pages) + 26 (ms_diary_5) + 24 (ms_level_7) = 100
    expect(st.pts).toBe(100);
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
    st.sysExpBonus = 370; // Lv.8 (180 + 370 = 550 >= 540) unlocks Bronze Mirror
    st.pts = 80;
    st.m = 80;
    st.s = 8;
    st.h = 4;

    // 1. Purchase both folk inspection tools
    expect(buyInspectionTool(st, 'red_thread')).toBe(true);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(true);
    expect(buyInspectionTool(st, 'red_thread')).toBe(false);

    // 2. Flip to D11 night -> Drowned Student Girl spawns alongside regular guest & trap
    flipToNight(st, { roll: 0.9 });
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

    // 4. Dawn to D12 -> bridge_lantern_oar lowers H by 1 and lowers D12 Ferryman Threat0 by 1!
    st.h = 5;
    dawn(st);
    expect(st.day).toBe(12);
    expect(st.h).toBe(4);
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

    // Complete first daytime order -> advances to step 2 (system tour: street & night transition, no puzzle spoilers)
    fulfillDayOrder(st, ORDER_BY_ID.d1_chen_white, 'standard');
    expect(getDayOneGuideTip(st)?.step).toBe(2);
    expect(getDayOneGuideTip(st)?.highlightSelector).toContain('open_street');

    // Switch to street -> teaches street system & returning to shop without prescribing puzzle answers
    st.dayTab = 'street';
    expect(getDayOneGuideTip(st)?.highlightSelector).toContain('return_to_shop');
    openStreetShop(st, 'tailor');
    expect(getDayOneGuideTip(st)?.highlightSelector).toContain('leave_street_shop');
    leaveStreetShop(st);

    // Unverified daytime counter never shows unsolicited night forecasts
    st.dayTab = 'orders';
    const dayViewNoForecast = getStageView(st, () => {});
    expect(dayViewNoForecast.notice ?? '').not.toContain('系统预报');
    expect(dayViewNoForecast.notice ?? '').not.toContain('只需在铺内');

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

    // 2. D4 damp: clean shop drops extra -1 H (total -3), night success gains +5 bonus cash
    const d4 = createRun('d1_full');
    d4.day = 4;
    d4.s = 6;
    d4.m = 50;
    expect(getWeatherEffect(4).category).toBe('damp');
    flipToNight(d4, { roll: 0.9 });
    const mBeforeD4 = d4.m;
    settleNight(d4, 'success');
    expect(d4.m).toBe(mBeforeD4 + NIGHT_ORDERS.n4_cross_alley.pay + 5);
    d4.h = 5;
    getStageView(d4, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!.run();
    expect(d4.h).toBe(2);

    // 3. D6 omen/peak: night success gains +6 extra pts, teahouse lowers yin by 2
    const d6 = createRun('d6_peak');
    d6.h = 6;
    d6.triggeredEchoIds = ['echo_d2_wu']; // isolate weather effect from D2 causal echo
    d6.dayTab = 'street';
    openStreetShop(d6, 'teahouse');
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
    st.h = 4;
    openStreetShop(st, 'incense');

    // Dirty cheap paper supply (-8 M, +6 S, +2 H)
    const dirtyMove = getStageView(st, () => {}).moves.find((m) => m.id === 'incense_dirty_supply');
    expect(dirtyMove).toBeDefined();
    expect(dirtyMove?.danger).toBeTruthy();
    dirtyMove!.run();
    expect(st.m).toBe(32);
    expect(st.s).toBe(10);
    expect(st.h).toBe(6);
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
    openStreetShop(d17, 'grocery');
    const mBeforeBuy = d17.m;
    getStageView(d17, () => {}).moves.find((m) => m.id === 'supply_small')!.run();
    expect(d17.m).toBe(mBeforeBuy - 15); // base 10 + damp_paper 5

    // 5. sealed_tongue costs 1 extra F to ask Liu Tailor
    d17.endlessEdicts = ['sealed_tongue'];
    openStreetShop(d17, 'tailor');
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

  it('unlocks Aqi system supplies, upgrades, tools, skills, and lore progressively across Lv.1-Lv.12', () => {
    const st = createRun('d1_full');
    st.pts = 900;
    st.m = 600;

    expect(SYSTEM_LEVELS).toHaveLength(12);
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

    // Infusing system EXP three times on Day 1 pushes Lv.1 -> Lv.2 扎纸学艺 (54 >= 40)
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

    // Lv.2 unlocks ward doll & craft_nimble; copper_bell waits for Lv.3, red_thread waits for Lv.4
    expect(redeemSystemSupply(st, 'sys_ward_doll')).toBe(true);
    expect(learnSystemSkill(st, 'craft_nimble')).toBe(true);
    expect(buyShopUpgrade(st, 'copper_bell')).toBe(false);
    expect(buyInspectionTool(st, 'red_thread')).toBe(false);

    // Lv.3 悬铃引灯 (80): unlocks copper_bell & ward_flame
    st.day = 2;
    st.sysExpBonus = 60;
    expect(computeSystemLevel(st).level).toBe(3);
    expect(buyShopUpgrade(st, 'copper_bell')).toBe(true);
    expect(learnSystemSkill(st, 'ward_flame')).toBe(true);

    // Lv.4 弹线观煞 (140): unlocks red_thread & diary_1
    st.sysExpBonus = 110;
    expect(computeSystemLevel(st).level).toBe(4);
    expect(buyInspectionTool(st, 'red_thread')).toBe(true);
    expect(decryptDiaryPage(st, 'diary_1')).toBe(true);

    // Lv.5 百子扩柜 (210): unlocks tall_cabinet (bronze_mirror still waits for Lv.6)
    st.day = 3;
    st.sysExpBonus = 150;
    expect(computeSystemLevel(st).level).toBe(5);
    expect(buyShopUpgrade(st, 'tall_cabinet')).toBe(true);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(false);

    // Lv.6 起卦测机 (300): unlocks scan, forecast & bronze_mirror
    st.sysExpBonus = 230;
    expect(computeSystemLevel(st).level).toBe(6);
    expect(scanTonightTrapIntel(st)).toBe(true);
    expect(forecastTomorrowIntel(st)).toBe(true);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(true);

    // Lv.7 沉香镇煞 (410): unlocks jade_censer & intel_red_bride
    st.day = 5;
    st.sysExpBonus = 300;
    expect(computeSystemLevel(st).level).toBe(7);
    expect(buyShopUpgrade(st, 'jade_censer')).toBe(true);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(true);

    // Lv.8 古镜照影 (540): mirror resonance + sight_eye unlocked
    st.sysExpBonus = 430;
    expect(computeSystemLevel(st).level).toBe(8);
    expect(isSkillLevelUnlocked(st, SYSTEM_SKILLS.find((s) => s.id === 'sight_eye')!)).toBe(true);

    // Lv.9 玄铁固门 (690): unlocks iron_bolt & intel_true_ending (on D13); Lv.10+ stays gated
    st.day = 13;
    st.sysExpBonus = 430;
    expect(computeSystemLevel(st).level).toBe(9);
    expect(computeSystemLevel(st).isMax).toBe(false);
    expect(buyShopUpgrade(st, 'iron_bolt')).toBe(true);
    expect(buyShopUpgrade(st, 'cinnabar_inkstone')).toBe(false);
    expect(decryptTownIntel(st, 'intel_three_sins')).toBe(false);
    expect(decryptTownIntel(st, 'intel_true_ending')).toBe(true);

    // Lv.10 朱砂压契 (860): unlocks cinnabar_inkstone & intel_three_sins
    st.sysExpBonus = 600;
    expect(computeSystemLevel(st).level).toBe(10);
    expect(buyShopUpgrade(st, 'cinnabar_inkstone')).toBe(true);
    expect(decryptTownIntel(st, 'intel_three_sins')).toBe(true);
    expect(buyShopUpgrade(st, 'beam_plaque')).toBe(false);
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(false);

    // Lv.11 沉香悬梁 (1050): unlocks beam_plaque (+1 apMax), sys_spirit_dew & intel_ancestral_pact
    st.sysExpBonus = 790;
    expect(computeSystemLevel(st).level).toBe(11);
    const apMaxBefore = st.apMax;
    expect(buyShopUpgrade(st, 'beam_plaque')).toBe(true);
    expect(st.apMax).toBe(apMaxBefore + 1);
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(true);
    expect(decryptTownIntel(st, 'intel_ancestral_pact')).toBe(true);

    // Lv.12 掌灯破界 (1260, max): reveals all 7 iron rules, unlocks intel_beyond_fog at half cost, blocks infusion
    st.sysExpBonus = 1020;
    const maxLv = computeSystemLevel(st);
    expect(maxLv.level).toBe(12);
    expect(maxLv.isMax).toBe(true);
    expect(getSystemProgressUnlocks(st).revealedRules).toHaveLength(YONGAN_SHOP_RULES.length);
    const beyondDoc = TOWN_INTEL_DOCS.find((d) => d.id === 'intel_beyond_fog')!;
    expect(getLoreDecryptCost(st, beyondDoc.costPts)).toBe(Math.max(4, Math.ceil(beyondDoc.costPts * 0.5)));
    const ptsBeforeDecrypt = st.pts;
    expect(decryptTownIntel(st, 'intel_beyond_fog')).toBe(true);
    expect(st.pts).toBe(ptsBeforeDecrypt - getLoreDecryptCost(st, beyondDoc.costPts));
    expect(infuseSystemExp(st).ok).toBe(false);
  });

  it('supports Tier-4 secret skills, Lv.10-12 shop/supply/passive synergies, and active site move 双灯封界', () => {
    const st = createRun('d6_peak');
    st.pts = 900;
    st.m = 600;
    st.h = 12; // yinBonus = 2
    st.learnedSkills = [];
    st.upgrades = [];
    st.sysExpBonus = 1250; // Lv.12 (1260+)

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

    // Generic threat reduction is capped at -2 so peak nights stay tense (without cap it would drop to 1)
    const bride = NIGHT_ORDERS.n6_peak_bride;
    const baseThreatWithoutAny = computeInitialThreat(
      { ...st, upgrades: [], learnedSkills: [] },
      bride
    );
    const reducedThreat = computeInitialThreat(st, bride);
    expect(reducedThreat).toBe(Math.max(1, baseThreatWithoutAny - 2));

    // Spirit dew supply: H -4, F +1
    const hBeforeDew = st.h;
    const fBeforeDew = st.f;
    expect(redeemSystemSupply(st, 'sys_spirit_dew')).toBe(true);
    expect(st.h).toBe(Math.max(0, hBeforeDew - 4));
    expect(st.f).toBe(fBeforeDew + 1);

    // Trap expose gets sight_echo (+4) + sight_truth (+6, extra H -1) + Lv.9 (+4)
    flipToNight(st);
    const trapOrder = getScheduledTrapOrder(6);
    st.h = 6;
    const ptsBeforeTrap = st.pts;
    exposeNightTrap(st, trapOrder);
    expect(st.pts).toBe(ptsBeforeTrap + 6 + 4 + 6 + 4);
    expect(st.h).toBe(4); // base -1 + sight_truth -1

    // Active Tier-4 site move: 秘 · 双灯封界 (costs S -1, threat -3, H -2, once per night)
    st.activeNightOrderId = bride.id;
    startSite(st);
    st.threat = 5;
    st.h = 5;
    st.s = 4;
    const sealMove = getStageView(st, () => {}).moves.find((m) => m.id === 'skill-ward-seal');
    expect(sealMove).toBeTruthy();
    expect(sealMove!.reason).toBe('');
    sealMove!.run();
    expect(st.s).toBe(3);
    expect(st.threat).toBe(2);
    expect(st.h).toBe(3);
    // Cannot reuse in the same night
    const sealMoveAgain = getStageView(st, () => {}).moves.find((m) => m.id === 'skill-ward-seal');
    expect(sealMoveAgain?.reason).toContain('双灯封界');

    // Night success grants cinnabar_inkstone (+5 pts) & craft_soul (extra H -1), and dawn lowers H -1
    st.h = 6;
    settleNight(st, 'success');
    expect(st.h).toBe(3); // peak night -2 + craft_soul -1
    expect(st.lastSettleSummary).toContain('朱砂压契砚 +5 功德');
    expect(st.lastSettleSummary).toContain('化纸通灵 额外阴气 −1');
    st.h = 5;
    st.ration = 3;
    st.endless = true; // Keep dawn advancing past Lv.9 to verify cinnabar_inkstone dawn passive
    dawn(st);
    expect(st.h).toBe(4); // cinnabar_inkstone dawn -1
  });

  it('triggers cross-day Old Street causal echoes once per run and tracks echo milestone & EXP', () => {
    expect(STREET_CAUSAL_ECHOES).toHaveLength(9);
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
    openStreetShop(st, 'teahouse');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_teahouse')!.run();
    expect(st.triggeredEchoIds).toContain('echo_d2_wu');
    expect(st.ty).toBe(tyBefore + 2); // base +1 + echo +1

    // 2. Bookstore triggers echo_d3_ajie (m +18, pts +6)
    const mBeforeBook = st.m;
    openStreetShop(st, 'bookstore');
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.triggeredEchoIds).toContain('echo_d3_ajie');
    expect(st.m).toBe(mBeforeBook - 8 + 18);

    // 3. Shrine triggers echo_d5_account (pts +8, f +1) -> 3 echoes unlocks ms_echo_3 (+20 pts)
    const fBeforeShrine = st.f;
    openStreetShop(st, 'shrine');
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
    st.h = 12; // above ritualMaxH = 10

    const movesHighH = getStageView(st, () => {}).moves;
    const ritualLocked = movesHighH.find((m) => m.id === `craft_ritual_${order.id}`);
    expect(ritualLocked).toBeTruthy();
    expect(ritualLocked!.reason).toBe('需阴气≤10');

    // Lower yin & learn craft_soul (化纸通灵)
    st.h = 5;
    st.learnedSkills = ['craft_nimble', 'craft_trim', 'craft_master', 'craft_soul'];
    const mBefore = st.m;
    const ptsBefore = st.pts;
    const tyBefore = st.ty;
    const hBefore = st.h;

    const ritualReady = getStageView(st, () => {}).moves.find((m) => m.id === `craft_ritual_${order.id}`);
    expect(ritualReady!.reason).toBe('');
    ritualReady!.run();

    expect(st.h).toBe(hBefore - 2);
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
      expect(src).toMatch(/^\.\/portraits\/\d{2}-.+\.avif$/);
      expect(seen.has(src), `duplicate portrait ${src} shared by ${seen.get(src)} and ${c.id}`).toBe(false);
      seen.set(src, c.id);
    }
    expect(seen.size).toBe(CHARACTER_LIST.length);
  });

  it('enforces D1-D3 staged feature unlocks, balanced EXP cadence, and anti-spoiler dual gates', () => {
    const st = createRun('d1_full');
    st.m = 120;
    st.s = 12;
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

    // Street on D1: only independent front storefronts (hides incense rival, craft_talisman, street_go_back)
    st.dayTab = 'street';
    const d1StreetIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d1StreetIds).toContain('enter_shop_grocery');
    expect(d1StreetIds).toContain('enter_shop_tailor');
    expect(d1StreetIds).not.toContain('enter_shop_incense');
    expect(d1StreetIds).not.toContain('supply_small');
    expect(d1StreetIds).not.toContain('street_go_back');
    openStreetShop(st, 'tailor');
    expect(getStageView(st, () => {}).moves.map((m) => m.id)).toContain('inquire_liu');
    expect(getStageView(st, () => {}).moves.map((m) => m.id)).not.toContain('craft_talisman');
    leaveStreetShop(st);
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

    // D2 street opens incense rival storefront & craft_talisman inside tailor shop, still hides back street
    st.dayTab = 'street';
    const d2StreetIds = getStageView(st, () => {}).moves.map((m) => m.id);
    expect(d2StreetIds).toContain('enter_shop_incense');
    expect(d2StreetIds).not.toContain('street_go_back');
    openStreetShop(st, 'incense');
    expect(getStageView(st, () => {}).moves.map((m) => m.id)).toContain('incense_dirty_supply');
    openStreetShop(st, 'tailor');
    expect(getStageView(st, () => {}).moves.map((m) => m.id)).toContain('craft_talisman');
    leaveStreetShop(st);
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
    st.sysExpBonus = 1300; // Lv.12 on Day 3
    expect(computeSystemLevel(st).level).toBe(12);
    expect(decryptTownIntel(st, 'intel_red_bride')).toBe(false); // minDay 5
    expect(decryptTownIntel(st, 'intel_true_ending')).toBe(false); // minDay 13
    expect(decryptDiaryPage(st, 'diary_5')).toBe(false); // minDay 12
    expect(getSystemProgressUnlocks(st).revealedRules.some((r) => r.id === 'rule_lamp_eternal')).toBe(false);

    // Bookstore free dossier drop on D3 only pulls from D1–D3 dossiers (never leaks D5+ spoilers)
    st.unlockedIntelIds = ['intel_three_lamps', 'intel_system_origin']; // all minDay <= 3 already unlocked
    openStreetShop(st, 'bookstore');
    st.bookstoreVisitsTotal = 1; // next visit is #2
    const ptsBeforeBook = st.pts;
    getStageView(st, () => {}).moves.find((m) => m.id === 'explore_bookstore')!.run();
    expect(st.unlockedIntelIds).toHaveLength(2); // did NOT leak intel_red_bride!
    expect(st.pts).toBeGreaterThanOrEqual(ptsBeforeBook + 14); // awarded fallback research bonus (+ milestones)
    expect(st.log.some((entry) => entry.includes('考据赏金'))).toBe(true);
  });

  it('unlocks all 58 roster characters monotonically across Aqi Lv.5-Lv.12', () => {
    const countsByLv = ([5, 6, 7, 8, 9, 10, 11, 12] as const).map(
      (lv) => CHARACTER_LIST.filter((c) => isCharacterLevelUnlocked(lv, c)).length
    );
    // Strict monotonic growth from Lv.5 (D1-D2 batch) to Lv.12 (all 58 characters)
    expect(countsByLv[0]).toBeGreaterThan(0);
    for (let i = 1; i < countsByLv.length; i++) {
      expect(countsByLv[i]).toBeGreaterThan(countsByLv[i - 1]);
    }
    expect(countsByLv[countsByLv.length - 1]).toBe(CHARACTER_LIST.length);
    // Every character maps within Lv.5..Lv.12
    for (const c of CHARACTER_LIST) {
      const lv = getCharacterUnlockLevel(c);
      expect(lv).toBeGreaterThanOrEqual(5);
      expect(lv).toBeLessThanOrEqual(12);
    }
  });

  it('matches TOKEN_ECHOES for every single token in catalog and activates temple_bell_charm passive', () => {
    const catalog = getTokenCatalog();
    expect(catalog.length).toBe(12);
    for (const tok of catalog) {
      expect(TOKEN_ECHOES[tok.id], `Missing TOKEN_ECHOES for ${tok.id}`).toBeDefined();
      expect(TOKEN_ECHOES[tok.id].echo.length).toBeGreaterThan(10);
    }

    // D10 temple_bell_charm protects ty on failure and lowers H -1 at dawn
    const st = createRun('d1_full');
    st.day = 7;
    st.ty = 6;
    st.h = 5;
    st.ration = 2;
    st.tokens = [catalog.find((t) => t.id === 'temple_bell_charm')!];
    st.activeNightOrderId = 'n7_mirror_guest';
    settleNight(st, 'failed');
    expect(st.ty).toBe(6); // protected from dropping!
    expect(st.lastSettleSummary).toContain('庙会游神令');
    const hBeforeDawn = st.h;
    dawn(st);
    expect(st.h).toBe(hBeforeDawn - 1);
  });

  it('prevents free UI spoiler leaks in peephole/buttons and wraps D16+ endless traps including double_trap', () => {
    // D1 fresh recognition matches prologue 12%
    const d1 = createRun('d1_full');
    expect(computeRecognitionState(d1).pct).toBe(12);

    // D1 night trap before inspection stays ambiguous (no free spoiler!)
    flipToNight(d1);
    const trapId = d1.todayNightOrders.find((id) => ALL_NIGHT_ORDERS[id]?.isTrap)!;
    getStageView(d1, () => {}).moves.find((m) => m.id === `pick_night_${trapId}`)!.run();
    const uninspectedObs = buildPeepholeObservation(d1);
    expect(uninspectedObs?.knockKind).toBe('ambiguous');
    d1.dialogueStep = 99;
    const acceptMove = getStageView(d1, () => {}).moves.find((m) => m.id === `accept_night_${trapId}`)!;
    expect(acceptMove.detail).toContain('估局');
    expect(acceptMove.detail).not.toContain('照对方要求办');

    // After inspecting with red_thread, peephole reveals trap!
    d1.unlockedTools = ['red_thread'];
    inspectNightGuest(d1, ALL_NIGHT_ORDERS[trapId], 'red_thread');
    expect(buildPeepholeObservation(d1)?.knockKind).toBe('trap');

    // Endless D16+ wraps trap orders properly and handles double_trap 2nd trap
    expect(getScheduledTrapOrder(16).id).toBe('trap_d1_niece');
    expect(getScheduledTrapOrder(17).id).toBe('trap_d2_clerk');
    const endRun = createRun('d16_endless');
    endRun.endlessEdicts = ['double_trap'];
    endRun.unlockedTools = ['red_thread'];
    flipToNight(endRun);
    const trapIds = endRun.todayNightOrders.filter((id) => ALL_NIGHT_ORDERS[id]?.isTrap);
    expect(trapIds).toHaveLength(2);
    // Inspect the 2nd trap and confirm peephole detects it accurately
    endRun.selectedNightOrderId = trapIds[1];
    inspectNightGuest(endRun, ALL_NIGHT_ORDERS[trapIds[1]], 'red_thread');
    expect(buildPeepholeObservation(endRun)?.knockKind).toBe('trap');
  });

  it('delivers D1 paper boy favor card, D14/D15 emotional payoffs, and D15 five-diary burn climax', () => {
    // D1 paper_boy awards card_boy as promised in dialogue
    const d1 = createRun('d1_full');
    d1.activeNightOrderId = 'n1_alley_sendoff';
    settleNight(d1, 'success');
    expect(d1.favorCards).toContain('card_boy');

    // D14 dawn with hired Xiao Shuan triggers hot soup climax
    const d13 = createRun('d1_full');
    d13.day = 13;
    d13.ration = 3;
    d13.helper = { hired: true, name: '伙计小栓', nerve: 4 };
    const ty13 = d13.ty;
    const f13 = d13.f;
    dawn(d13);
    expect(d13.day).toBe(14);
    expect(d13.helper.nerve).toBe(10);
    expect(d13.ty).toBe(ty13 + 1);
    expect(d13.f).toBe(f13 + 1);
    expect(d13.log.some((l) => l.includes('小栓热汤'))).toBe(true);

    // D15 dawn triggers Wang Laosan orthodox incense gift (-3 H)
    d13.h = 6;
    dawn(d13);
    expect(d13.day).toBe(15);
    expect(d13.h).toBe(3);
    expect(d13.log.some((l) => l.includes('王老三'))).toBe(true);

    // D15 finale with 5 diaries unlocks burn-five-diaries climax move
    const fin = createRun('d15_final');
    flipToNight(fin);
    fin.activeNightOrderId = 'n15_final_ledger';
    startSite(fin);
    const burnMove = getStageView(fin, () => {}).moves.find((m) => m.id === 'burn-five-diaries');
    expect(burnMove).toBeTruthy();
    const hBeforeBurn = fin.h;
    burnMove!.run();
    expect(fin.steps).toContain('burned_diaries');
    expect(fin.h).toBe(Math.max(0, hBeforeBurn - 2));
    const deliverMove = getStageView(fin, () => {}).moves.find((m) => m.id === 'deliver')!;
    expect(deliverMove.title).toContain('以人心破契');
  });

  it('supports daytime multi-day deadlines, cross-day pending queue, favor extension, clean declining, and overdue penalty', () => {
    const st = createRun('d1_full');
    st.f = 2;
    st.ration = 4;
    // D1 orders include multi-day orders (apCost 2 -> 2日内)
    const multiId = st.todayOrders.find((id) => getDayOrderDueDays(ORDER_BY_ID[id], 1, 15) >= 2)!;
    expect(multiId).toBeTruthy();
    const multiOrder = ORDER_BY_ID[multiId];

    // Pick & finish dialogue -> accept_later + decline_day are both offered
    getStageView(st, () => {}).moves.find((m) => m.id === `pick_${multiId}`)!.run();
    st.dialogueStep = 99;
    const moves = getStageView(st, () => {}).moves;
    expect(moves.some((m) => m.id === `accept_later_${multiId}`)).toBe(true);
    expect(moves.some((m) => m.id === `decline_day_${multiId}`)).toBe(true);

    // Accept for later delivery (deadlineDay = 2 on a 2-day order)
    expect(acceptDayOrderLater(st, multiOrder)).toBe(true);
    expect(st.activeDayOrders).toHaveLength(1);
    expect(st.activeDayOrders![0].deadlineDay).toBe(2);

    // Decline another daytime order cleanly with zero penalty
    const otherId = st.todayOrders.find((id) => id !== multiId)!;
    const tyBeforeDecline = st.ty;
    declineDayOrder(st, ORDER_BY_ID[otherId]);
    expect(st.declinedDayOrderIds).toContain(otherId);
    expect(st.ty).toBe(tyBeforeDecline);
    const declinedCard = getStageView(st, () => {}).moves.find((m) => m.id === `pick_${otherId}`)!;
    expect(declinedCard.reason).toContain('已婉拒');

    // Dusk on D1 does NOT penalize a D2-deadline pending order
    const tyBeforeD1Night = st.ty;
    flipToNight(st);
    expect(st.ty).toBe(tyBeforeD1Night);
    expect(st.activeDayOrders).toHaveLength(1);

    // Move to D2 dawn: pending order carries over and appears in stage & ledger
    settleNight(st, 'quiet');
    dawn(st);
    expect(st.day).toBe(2);
    expect(st.activeDayOrders).toHaveLength(1);
    const d2Card = getStageView(st, () => {}).moves.find((m) => m.id === `pick_${multiId}`)!;
    expect(d2Card.card?.tag).toBe('待办委托');
    expect(d2Card.card?.statusStamp).toBe('今日截止');
    expect(buildLedgerNotes(st).some(([k]) => k === '活人待办')).toBe(true);

    // Night button warns about urgent deadline
    const d2NightBtn = getStageView(st, () => {}).moves.find((m) => m.id === 'night')!;
    expect(d2NightBtn.danger).toContain('逾期违约');

    // Extend deadline by 1 day using 1 Favor
    expect(extendDayOrderDeadline(st, multiId)).toBe(true);
    expect(st.f).toBe(1);
    expect(st.activeDayOrders![0].deadlineDay).toBe(3);

    // Fast-forward to D3 dusk without fulfilling -> overdue breach Ty -1
    st.day = 3;
    const tyBeforeOverdue = st.ty;
    flipToNight(st);
    expect(st.ty).toBe(tyBeforeOverdue - 1);
    expect(st.activeDayOrders).toHaveLength(0);
    expect(st.log.some((l) => l.includes('逾期违约'))).toBe(true);
  });

  it('supports nighttime deferral across nights, overdue night breach, and safe trap exposure when deferring a lure trap', () => {
    const st = createRun('d1_full');
    st.ration = 4;
    st.h = 3;
    flipToNight(st); // D1 milestone night: has n1_alley_sendoff + trap_d1_niece

    const realOrder = ALL_NIGHT_ORDERS.n1_alley_sendoff;
    const trapOrder = ALL_NIGHT_ORDERS.trap_d1_niece;
    expect(getNightOrderDueDays(realOrder, 1, 15)).toBe(2);
    expect(getNightOrderDueDays(ALL_NIGHT_ORDERS.n6_peak_bride, 6, 15)).toBe(1); // Peak stays same-night

    // Trying to defer the trap exposes it safely (+3 pts, no death)
    const ptsBeforeTrapDefer = st.pts;
    expect(deferNightOrder(st, trapOrder)).toBe(true);
    expect(st.phase).toBe('board');
    expect(st.pts).toBe(ptsBeforeTrapDefer + 3);
    expect(st.rejectedNightOrderIds).toContain(trapOrder.id);

    // Deferring the real order stores it into pendingNightOrders for deadlineDay = 2
    expect(deferNightOrder(st, realOrder)).toBe(true);
    expect(st.pendingNightOrders).toHaveLength(1);
    expect(st.pendingNightOrders![0].deadlineDay).toBe(2);

    // Skip button now settles quietly with zero penalty
    const skipBtn = getStageView(st, () => {}).moves.find((m) => m.id === 'skip')!;
    skipBtn.run();
    expect(st.phase).toBe('settle');
    expect(st.outcomes[1]).toBe('quiet');

    // Dawn to D2, roll a quiet night (roll: 0.05) -> pending night order STILL appears on board!
    dawn(st);
    expect(st.day).toBe(2);
    flipToNight(st, { roll: 0.05 });
    expect(st.nightAtmosphere).toBe('quiet');
    expect(st.todayNightOrders).toContain(realOrder.id);

    // Ignoring the overdue pending night order at D2 settle triggers H +2, Tn -1, handle +1
    const hBefore = st.h;
    const tnBefore = st.tn;
    const handleBefore = st.handle;
    settleNight(st, 'quiet');
    expect(st.pendingNightOrders).toHaveLength(0);
    expect(st.h).toBe(hBefore + 2);
    expect(st.tn).toBe(Math.max(0, tnBefore - 1));
    expect(st.handle).toBe(handleBefore + 1);
  });

  it('rolls probabilistic quiet, single-visitor, and mixed nights on flexible days while keeping milestone nights deterministic', () => {
    // 1. Flexible day (D7, low H) with roll=0.05 -> quiet night with 0 ghosts + quiet midnight event
    const quietRun = createRun('d1_full');
    quietRun.day = 7;
    quietRun.h = 4;
    flipToNight(quietRun, { roll: 0.05 });
    expect(quietRun.nightAtmosphere).toBe('quiet');
    expect(quietRun.todayNightOrders).toHaveLength(0);
    expect(quietRun.tonightEvent?.kind).toBe('quiet');
    const quietView = getStageView(quietRun, () => {});
    expect(quietView.title).toContain('平安静夜');
    expect(quietView.moves.some((m) => m.id === 'quiet_night_card')).toBe(true);
    quietView.moves.find((m) => m.id === 'skip')!.run();
    expect(quietRun.outcomes[7]).toBe('quiet');
    expect(quietRun.phase).toBe('settle');

    // 2. Flexible day (D7, low H) with roll=0.45 -> single random visitor
    const singleRun = createRun('d1_full');
    singleRun.day = 7;
    singleRun.h = 4;
    flipToNight(singleRun, { roll: 0.45 });
    expect(singleRun.nightAtmosphere).toBe('single');
    expect(singleRun.todayNightOrders).toHaveLength(1);

    // 3. Flexible day (D7, low H) with roll=0.90 -> mixed multi-guest night
    const mixedRun = createRun('d1_full');
    mixedRun.day = 7;
    mixedRun.h = 4;
    flipToNight(mixedRun, { roll: 0.9 });
    expect(mixedRun.nightAtmosphere).toBe('mixed');
    expect(mixedRun.todayNightOrders.length).toBeGreaterThanOrEqual(2);

    // 4. Milestone nights (D1, D3, D5, D6, D10, D13, D15) stay scheduled even with roll=0.01
    for (const day of [1, 3, 5, 6, 10, 13, 15]) {
      const mRun = createRun('d1_full');
      mRun.day = day;
      mRun.h = 2;
      flipToNight(mRun, { roll: 0.01 });
      expect(mRun.nightAtmosphere, `Day ${day} should be milestone scheduled`).toBe('scheduled');
      expect(mRun.todayNightOrders.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('supports Civilization-style open-ended day turns past D15, direct pass-day, and Lv.12 max-level victory trigger', () => {
    const st = createRun('d1_full');
    st.ration = 10;

    // 1. Direct pass-day in daytime (doing nothing) advances cleanly to D2
    const passBtn = getStageView(st, () => {}).moves.find((m) => m.id === 'pass_day');
    expect(passBtn).toBeTruthy();
    expect(passBtn!.danger).toBeUndefined();
    passDayDirectly(st);
    expect(st.day).toBe(2);
    expect(st.outcomes[1]).toBe('rested');
    expect(st.phase).toBe('day');

    // 2. Reaching D15 without Lv.9 continues smoothly into D16+ instead of cutting off
    st.day = 15;
    st.sysExpBonus = 0;
    expect(computeSystemLevel(st).isMax).toBe(false);
    passDayDirectly(st);
    expect(st.day).toBe(16);
    expect(st.maxDay).toBeGreaterThanOrEqual(16);
    expect(st.phase).toBe('day');
    expect(st.todayOrders.length).toBeGreaterThanOrEqual(2);

    // 3. Reaching Lv.9 exposes immediate ending button AND triggers ending on dawn
    st.sysExpBonus = 1200;
    expect(computeSystemLevel(st).isMax).toBe(true);
    const maxView = getStageView(st, () => {});
    expect(maxView.moves.some((m) => m.id === 'trigger_max_ending')).toBe(true);
    expect(triggerMaxLevelEnding(st)).toBe(true);
    expect(st.phase).toBe('end');
  });

  it('evaluates all 6 event-driven endings based on completed events when reaching system max level', () => {
    clearMetaArchive();
    const makeMaxRun = () => {
      const r = createRun('d1_full');
      r.day = 18;
      r.maxDay = 18;
      r.sysExpBonus = 1200;
      return r;
    };

    // 1. True Ending: 5 diaries + clean balance + high ty/tn
    const r1 = makeMaxRun();
    r1.diaryPageIds = ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'];
    r1.h = 4;
    r1.handle = 0;
    r1.ty = 9;
    r1.tn = 7;
    expect(evaluateEnding(r1)).toBe('true_ending');

    // 2. Street Patron Ending: >= 4 Old Street echoes + hired helper + ty >= 10 (without 5 diaries)
    const r2 = makeMaxRun();
    r2.diaryPageIds = ['diary_1'];
    r2.triggeredEchoIds = ['echo_d2_wu', 'echo_d3_ajie', 'echo_d5_account', 'echo_d6_bride'];
    r2.helper.hired = true;
    r2.ty = 11;
    r2.h = 6;
    expect(evaluateEnding(r2)).toBe('street_patron');

    // 3. Folklore Warden Ending: >= 3 viral tokens + >= 3 traps exposed + tn >= 7
    const r3 = makeMaxRun();
    r3.tokens = [
      { id: 'courier_receipt', name: '四四四免单回执', desc: '' },
      { id: 'ward_badge', name: '三号病房通行牌', desc: '' },
      { id: 'zodiac_chip', name: '十二生肖铜筹', desc: '' }
    ];
    r3.visitRecords = [
      { id: 'v1', day: 1, period: 'night', characterId: 'trap', guestName: 'a', orderId: 't1', orderTitle: 't1', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' },
      { id: 'v2', day: 2, period: 'night', characterId: 'trap', guestName: 'b', orderId: 't2', orderTitle: 't2', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' },
      { id: 'v3', day: 3, period: 'night', characterId: 'trap', guestName: 'c', orderId: 't3', orderTitle: 't3', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' }
    ];
    r3.tn = 8;
    r3.h = 8;
    expect(evaluateEnding(r3)).toBe('folklore_warden');

    // 4. Steady Foot Ending: clean handle + low H + solid cash/nights
    const r4 = makeMaxRun();
    r4.h = 6;
    r4.handle = 0;
    r4.m = 80;
    expect(evaluateEnding(r4)).toBe('steady_foot');

    // 5. Barely Open Ending: has handle or low cash, moderate H + ty >= 4
    const r5 = makeMaxRun();
    r5.h = 9;
    r5.handle = 1;
    r5.m = 20;
    r5.ty = 5;
    expect(evaluateEnding(r5)).toBe('barely_open');

    // 6. Debt Left Ending: high H >= 12
    const r6 = makeMaxRun();
    r6.h = 14;
    r6.handle = 2;
    r6.ty = 2;
    expect(evaluateEnding(r6)).toBe('debt_left');

    // Verify new endings persist cleanly into MetaArchive
    triggerMaxLevelEnding(r2);
    triggerMaxLevelEnding(r3);
    const meta = loadMetaArchive();
    expect(meta.endingsUnlocked).toContain('street_patron');
    expect(meta.endingsUnlocked).toContain('folklore_warden');
  });

  it('keeps card resources lean (<=3 chips, time/AP separated into header timeMeta) and provides 40+ varied daytime orders', () => {
    expect(DAY_ORDERS.length).toBeGreaterThanOrEqual(40);
    for (const o of DAY_ORDERS) {
      expect(o.storyBeats.length).toBeGreaterThanOrEqual(3);
      expect(getCharacterForDayOrder(o).id).toBeTruthy();
    }

    const st = createRun('d1_full');
    st.day = 4;
    st.s = 8;
    st.m = 100;
    const dayCards = getStageView(st, () => {}).moves.filter((m) => m.presentation === 'card' && m.card);
    expect(dayCards.length).toBeGreaterThanOrEqual(2);
    for (const cardMove of dayCards) {
      expect(cardMove.card!.stats.length).toBeLessThanOrEqual(3);
      expect(cardMove.card!.timeMeta?.length).toBeGreaterThanOrEqual(2);
      expect(cardMove.card!.stats.some((s) => s.label === '工时' || s.label === '工期')).toBe(false);
    }

    // Street front & back cards also keep <= 3 resource chips and separate AP into timeMeta
    st.dayTab = 'street';
    st.streetZone = 'front';
    const frontCards = getStageView(st, () => {}).moves.filter((m) => m.presentation === 'card' && m.card);
    for (const cardMove of frontCards) {
      expect(cardMove.card!.stats.length).toBeLessThanOrEqual(3);
      expect(cardMove.card!.stats.some((s) => s.label === '工时')).toBe(false);
    }
    st.streetZone = 'back';
    const backCards = getStageView(st, () => {}).moves.filter((m) => m.presentation === 'card' && m.card);
    for (const cardMove of backCards) {
      expect(cardMove.card!.stats.length).toBeLessThanOrEqual(3);
      expect(cardMove.card!.stats.some((s) => s.label === '工时')).toBe(false);
    }

    // Night cards also keep <= 2 resource chips and put due/turn into timeMeta
    st.dayTab = 'orders';
    flipToNight(st, { roll: 0.9 });
    const nightCards = getStageView(st, () => {}).moves.filter((m) => m.presentation === 'card' && m.card);
    for (const cardMove of nightCards) {
      expect(cardMove.card!.stats.length).toBeLessThanOrEqual(2);
      expect(cardMove.card!.timeMeta?.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('maps all 12 system levels to focused 1-2 headline unlocks and 24 unique day/night shop scene paths', () => {
    expect(SYSTEM_LEVELS).toHaveLength(12);
    const seenSrcs = new Set<string>();
    for (const def of SYSTEM_LEVELS) {
      expect(def.unlocks.length).toBeGreaterThanOrEqual(1);
      expect(def.unlocks.length).toBeLessThanOrEqual(2);
      expect(def.facadeTitle.length).toBeGreaterThanOrEqual(2);
      expect(def.facadeNote.length).toBeGreaterThanOrEqual(8);

      const dayRel = getShopSceneSrc(def.level, 'day');
      const nightRel = getShopSceneSrc(def.level, 'night');
      expect(dayRel).toMatch(/^\.\/scenes\/shop(-lv\d\d)?-day\.avif$/);
      expect(nightRel).toMatch(/^\.\/scenes\/shop(-lv\d\d)?-night\.avif$/);
      seenSrcs.add(dayRel);
      seenSrcs.add(nightRel);
    }
    expect(seenSrcs.size).toBe(24);
  });

  it('Phase 1 P0 regressions: preserves D16+ free-play saves, uneasy lifecycle, iron_bolt seal, and aftermath flag expiry', () => {
    const origLocal = globalThis.localStorage;
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: () => null,
      length: 0
    };
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      // 1. D16+ non-endless free-play save roundtrip does NOT wipe to Day 1 or force endless=true
      const freeRun = createRun('d1_full');
      freeRun.day = 17;
      freeRun.maxDay = 17;
      freeRun.endless = false;
      freeRun.pts = 88;
      saveRun(freeRun, 1);
      const loadedFree = loadRun(1);
      expect(loadedFree.day).toBe(17);
      expect(loadedFree.endless).toBe(false);
      expect(loadedFree.pts).toBe(88);

      // 2. First peak night failure sets uneasy=true WITHOUT instant bad_end; second peak failure while uneasy triggers peakCrash
      const peakRun = createRun('d1_full');
      peakRun.day = 6;
      peakRun.ration = 5;
      peakRun.h = 4;
      peakRun.items.wardDoll = 0;
      peakRun.activeNightOrderId = 'n6_peak_bride';
      settleNight(peakRun, 'failed');
      expect(peakRun.uneasy).toBe(true);
      expect(peakRun.peakCrashPending).toBeFalsy();
      dawn(peakRun);
      expect(peakRun.phase).toBe('day');
      expect(peakRun.day).toBe(7);

      // Second peak night failure while still uneasy triggers peakCrash bad_end on dawn
      peakRun.day = 10;
      peakRun.ration = 5;
      peakRun.h = 4;
      peakRun.activeNightOrderId = 'n10_temple_fair_peak';
      settleNight(peakRun, 'failed');
      expect(peakRun.peakCrashPending).toBe(true);
      dawn(peakRun);
      expect(peakRun.phase).toBe('bad_end');
      expect(peakRun.badEndReason).toContain('不对劲');

      // 3. iron_bolt allows sealing at threat === 1 on Lv.9+ nights
      const boltRun = createRun('d1_full');
      boltRun.day = 9;
      boltRun.upgrades.push('iron_bolt');
      boltRun.activeNightOrderId = 'n9_lantern_child';
      startSite(boltRun);
      boltRun.steps.push('rite_main');
      boltRun.threat = 1;
      boltRun.turns = 1;
      const sealMove = getStageView(boltRun, () => {}).moves.find((m) => m.id === 'seal')!;
      expect(sealMove.reason).toBe('');
      expect(sealMove.detail).toContain('局面≤1');
      sealMove.run();
      expect(boltRun.phase).toBe('settle');
      expect(boltRun.outcomes[9]).toBe('success');

      // 4. Day-scoped aftermath flags expire properly across days
      const flagRun = createRun('d1_full');
      flagRun.day = 3;
      flagRun.ration = 10;
      flagRun.audit = true;
      flagRun.rumor = true;
      flagRun.m = 0;
      flagRun.s = 0;
      dawn(flagRun); // advances to D4
      expect(flagRun.day).toBe(4);
      expect(flagRun.audit).toBe(false); // D2 audit expires after D3
      expect(flagRun.reliefEligible).toBe(true);
      expect(flagRun.todayOrders).toContain('d4_relief_self');
      dawn(flagRun); // advances to D5
      expect(flagRun.day).toBe(5);
      expect(flagRun.reliefEligible).toBe(false);
      expect(flagRun.todayOrders).not.toContain('d4_relief_self');
      expect(flagRun.rumor).toBe(false);
      flagRun.phase = 'settle';
      flagRun.h = 2;
      expect(getStageView(flagRun, () => {}).moves.some((m) => m.id === 'settle_plan_rest')).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('Phase 1 P0 regressions: enforces maxH, watched-door skip, endless wave gates, anti-spoiler peephole, milestones, and backup hardening', () => {
    const origLocal = globalThis.localStorage;
    const store = new Map<string, string>();
    let throwOnce = false;
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (throwOnce && v.length > 500) {
          throwOnce = false;
          throw new Error('QuotaExceededError');
        }
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: () => null,
      length: 0
    };
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      clearMetaArchive();

      // 1. order.maxH enforced across ALL craft modes (rush, fine, ritual, proxy)
      const hRun = createRun('d1_full');
      hRun.day = 10;
      hRun.ap = 6;
      hRun.s = 10;
      hRun.h = 12; // exceeds d10_temple_dragon maxH (8)
      const picky = ORDER_BY_ID.d10_temple_dragon;
      expect(picky.maxH).toBe(8);
      hRun.todayOrders = [picky.id];
      hRun.selectedOrderId = picky.id;
      hRun.listenedOrderIds = [picky.id];
      hRun.dialogueStep = 99;
      const craftMoves = getStageView(hRun, () => {}).moves.filter((m) => m.id.startsWith('craft_'));
      expect(craftMoves.length).toBeGreaterThanOrEqual(4);
      for (const m of craftMoves) {
        expect(m.reason, `${m.id} should enforce maxH`).toContain('需阴气≤8');
      }

      // 2. Rejecting a non-watched guest then clicking skip still penalizes watchedTonight
      const watchRun = createRun('d1_full');
      watchRun.day = 4;
      watchRun.h = 13;
      watchRun.handle = 0;
      watchRun.phase = 'board';
      watchRun.watchedTonight = true;
      watchRun.todayNightOrders = ['n4_watched_door', 'n_vir_courier'];
      watchRun.activeNightOrderId = 'n4_watched_door';
      watchRun.selectedNightOrderId = 'n_vir_courier';
      watchRun.listenedOrderIds = ['n_vir_courier'];
      watchRun.dialogueStep = 99;
      const rejectViral = getStageView(watchRun, () => {}).moves.find((m) => m.id === 'reject_night_n_vir_courier')!;
      rejectViral.run();
      // Now skip the night via board skip button
      const skipMove = getStageView(watchRun, () => {}).moves.find((m) => m.id === 'skip')!;
      skipMove.run();
      expect(watchRun.handle).toBeGreaterThanOrEqual(1);
      expect(watchRun.h).toBeGreaterThanOrEqual(14);

      // 3. Endless D20: pass_day disabled, morning completedWaves === 0, skipping peak forfeits wave bonus, peak daily quest = 32 pts
      const endRun = createRun('d16_endless');
      endRun.day = 20;
      endRun.maxDay = 20;
      endRun.ration = 5;
      endRun.pts = 10;
      endRun.endlessWave = 1;
      syncMetaFromState(endRun);
      expect(loadMetaArchive().bestEndlessWaves).toBe(0);
      expect(buildDailyQuests(20).find((q) => q.kind === 'night_success')?.rewardPts).toBe(32);
      const passBtn = getStageView(endRun, () => {}).moves.find((m) => m.id === 'pass_day')!;
      expect(passBtn.reason).toContain('不可跳过');
      const scoreBeforePass = endRun.endlessScore ?? 0;
      passDayDirectly(endRun); // even if invoked programmatically, wave bonus is NOT awarded
      expect(endRun.day).toBe(21);
      expect(endRun.endlessScore ?? 0).toBe(scoreBeforePass);
      expect(endRun.log.some((l) => l.includes('守旬大赏作废'))).toBe(true);
      expect(endRun.log.some((l) => l.includes('【守旬大赏】'))).toBe(false);

      // 4. Peephole stays neutral on informed=true alone (no free spoiler between real vs trap)
      const peepRun = createRun('d1_full');
      peepRun.informedDays.push(1);
      flipToNight(peepRun);
      const realId = peepRun.todayNightOrders.find((id) => !ALL_NIGHT_ORDERS[id]?.isTrap)!;
      const trapId = peepRun.todayNightOrders.find((id) => ALL_NIGHT_ORDERS[id]?.isTrap)!;
      peepRun.selectedNightOrderId = realId;
      const realObs = buildPeepholeObservation(peepRun);
      peepRun.selectedNightOrderId = trapId;
      const trapObs = buildPeepholeObservation(peepRun);
      expect(realObs?.knockKind).toBe('ambiguous');
      expect(trapObs?.knockKind).toBe('ambiguous');

      // 5. infuseSystemExp claims ms_level_7 milestone upon crossing Lv.7
      const lvRun = createRun('d1_full');
      const lv7MinExp = SYSTEM_LEVELS.find((l) => l.level === 7)!.minExp;
      lvRun.pts = 200;
      lvRun.sysExpBonus = lv7MinExp - 10;
      expect(computeSystemLevel(lvRun).level).toBe(6);
      const infRes = infuseSystemExp(lvRun);
      expect(infRes.ok).toBe(true);
      expect(infRes.level).toBe(7);
      expect(lvRun.claimedCodexMilestones).toContain('ms_level_7');

      // 6. temple_bell_charm logs only once on dawn
      const charmRun = createRun('d1_full');
      charmRun.day = 10;
      charmRun.h = 5;
      charmRun.ration = 5;
      charmRun.tokens.push({ id: 'temple_bell_charm', name: '庙会游神令', desc: '' });
      dawn(charmRun);
      const charmLogs = charmRun.log.filter((l) => l.includes('【庙会游神令】'));
      expect(charmLogs).toHaveLength(1);

      // 7. Backup import preserves fog_clock duration, sanitizes meta, and saveRun recovers from QuotaExceededError
      const fogRun = createRun('d16_endless');
      fogRun.phase = 'site';
      fogRun.endlessEdicts = ['fog_clock'];
      const code = exportBackupCode(fogRun);
      const imp = importBackupCode(code, 2);
      expect(imp.ok).toBe(true);
      if (imp.ok) {
        expect(imp.state.phase).toBe('board');
        expect(imp.state.phaseRemainingSec).toBe(getPhaseDurationSec('board', 'normal', true));
      }

      // Malformed / XSS strings escaped cleanly by shared escapeHtml
      expect(escapeHtml('<img src=x onerror="alert(1)">\'&')).toBe(
        '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&#39;&amp;'
      );

      // QuotaExceededError recovery trims snapshot & saves successfully
      const bigRun = createRun('d1_full');
      bigRun.log = Array.from({ length: 300 }, (_, i) => `D1 · entry ${i}`);
      bigRun.lastDaySnapshot = 'x'.repeat(2000);
      throwOnce = true;
      saveRun(bigRun, 3);
      const recovered = loadRun(3);
      expect(recovered.log.length).toBeLessThanOrEqual(240);
      expect(recovered.lastDaySnapshot).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('Phase 0 Plan B & Bugfix regressions: dayExp cap, non-endless D15+ free play, dynamic Lv.12 finale, BUG-01 & BUG-02', () => {
    const origLocal = globalThis.localStorage;
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: () => null,
      length: 0
    };
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });

    try {
      // 1. dayExp caps at 15 days (14 * 18 = 252) so passDayDirectly cannot grind Lv.12
      const capRun = createRun('d1_full');
      capRun.day = 15;
      capRun.ration = 40;
      const expAt15 = computeSystemLevel(capRun).exp;
      for (let i = 0; i < 20; i++) {
        passDayDirectly(capRun);
      }
      expect(capRun.day).toBe(35);
      expect(computeSystemLevel(capRun).exp).toBe(expAt15);
      expect(computeSystemLevel(capRun).isMax).toBe(false);

      // 2. Non-endless D15-D20 before Lv.12 does NOT spawn n15_final_ledger / trap_d15_old_keeper or endless wave meta
      const freeRun = createRun('d1_full');
      freeRun.day = 15;
      freeRun.ration = 10;
      freeRun.sysExpBonus = 0;
      freeRun.endless = false;
      expect(getDayMeta(15, { endless: false, isMaxLevel: false }).weather).toBe('阴阳交昼');
      expect(getWeatherEffect(15).category).toBe('finale');
      expect(getDayMeta(16, { endless: false, isMaxLevel: false }).title).toContain('长街续日');
      expect(getDayMeta(16, { endless: false, isMaxLevel: false }).title).not.toContain('旬');
      flipToNight(freeRun, { roll: 0.9 });
      expect(freeRun.todayNightOrders).not.toContain('n15_final_ledger');
      expect(freeRun.todayNightOrders).not.toContain('trap_d15_old_keeper');

      freeRun.day = 20;
      freeRun.phase = 'day';
      freeRun.h = 3;
      flipToNight(freeRun, { roll: 0.01 });
      expect(freeRun.nightAtmosphere).toBe('quiet');

      // 3. Reaching Lv.12 on D12 keeps settle open & dawn advances to D13 (no skipping climax)
      const earlyMax = createRun('d1_full');
      earlyMax.day = 12;
      earlyMax.ration = 5;
      earlyMax.sysExpBonus = 1200;
      earlyMax.finalAuditDone = false;
      earlyMax.activeNightOrderId = 'n12_drowned_ferry';
      settleNight(earlyMax, 'success');
      expect(computeSystemLevel(earlyMax).isMax).toBe(true);
      expect(earlyMax.phase).toBe('settle');
      const settleMoves = getStageView(earlyMax, () => {}).moves;
      expect(settleMoves.some((m) => m.id === 'settle_clean_shop')).toBe(true);
      dawn(earlyMax);
      expect(earlyMax.phase).toBe('day');
      expect(earlyMax.day).toBe(13);
      expect(earlyMax.log.some((l) => l.includes('终审启封'))).toBe(true);

      // On D13 (<15) while max level, night board offers BOTH n13_peak_empty_chair and n15_final_ledger
      flipToNight(earlyMax, { roll: 0.9 });
      expect(earlyMax.todayNightOrders).toContain('n13_peak_empty_chair');
      expect(earlyMax.todayNightOrders).toContain('n15_final_ledger');
      // Deferring/ignoring optional early finale does NOT add handle or yin
      const hBeforeOpt = earlyMax.h;
      const handleBeforeOpt = earlyMax.handle;
      earlyMax.selectedNightOrderId = 'n15_final_ledger';
      earlyMax.dialogueStep = 99;
      getStageView(earlyMax, () => {}).moves.find((m) => m.id === 'reject_night_n15_final_ledger')!.run();
      expect(earlyMax.h).toBe(hBeforeOpt);
      expect(earlyMax.handle).toBe(handleBeforeOpt);

      // Winning n15_final_ledger on D13 sets finalAuditDone and dawn cleanly enters phase='end'
      earlyMax.activeNightOrderId = 'n15_final_ledger';
      earlyMax.h = 4;
      earlyMax.handle = 0;
      earlyMax.ty = 9;
      earlyMax.tn = 7;
      earlyMax.diaryPageIds = ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'];
      settleNight(earlyMax, 'success');
      expect(earlyMax.finalAuditDone).toBe(true);
      dawn(earlyMax);
      expect(earlyMax.phase).toBe('end');
      expect(evaluateEnding(earlyMax)).toBe('true_ending');

      // Winning n15_final_ledger dynamically on D17 also ends cleanly
      const lateMax = createRun('d1_full');
      lateMax.day = 17;
      lateMax.maxDay = 17;
      lateMax.ration = 5;
      lateMax.h = 5;
      lateMax.handle = 0;
      lateMax.m = 90;
      lateMax.sysExpBonus = 1200;
      flipToNight(lateMax, { roll: 0.9 });
      expect(lateMax.todayNightOrders).toContain('n15_final_ledger');
      expect(lateMax.todayNightOrders).toContain('trap_d15_old_keeper');
      lateMax.activeNightOrderId = 'n15_final_ledger';
      settleNight(lateMax, 'success');
      expect(lateMax.finalAuditDone).toBe(true);
      dawn(lateMax);
      expect(lateMax.phase).toBe('end');
      expect(evaluateEnding(lateMax)).toBe('steady_foot');

      // 4. BUG-01: Single-visitor trap night skip settles quietly without logging ghost real guest
      const trapOnlyRun = createRun('d1_full');
      trapOnlyRun.day = 7;
      trapOnlyRun.h = 4;
      trapOnlyRun.metCharacterIds = ['liu_tailor', 'helper_xiaoshuan', 'paper_boy'];
      trapOnlyRun.visitRecords = [];
      // roll=0.50 -> single (pQuiet=0.34, pSingle=0.34), r2=(0.50*7.31+0.13)%1=0.785 >= 0.76 -> trap!
      flipToNight(trapOnlyRun, { roll: 0.5 });
      expect(trapOnlyRun.nightAtmosphere).toBe('single');
      expect(trapOnlyRun.todayNightOrders).toHaveLength(1);
      expect(ALL_NIGHT_ORDERS[trapOnlyRun.todayNightOrders[0]]?.isTrap).toBe(true);
      expect(trapOnlyRun.activeNightOrderId).toBeNull();
      const singleTrap = ALL_NIGHT_ORDERS[trapOnlyRun.todayNightOrders[0]];
      exposeNightTrap(trapOnlyRun, singleTrap);
      const skipTrapBtn = getStageView(trapOnlyRun, () => {}).moves.find((m) => m.id === 'skip')!;
      skipTrapBtn.run();
      expect(trapOnlyRun.outcomes[7]).toBe('quiet');
      expect(trapOnlyRun.lastSettleSummary).toContain('识破门外诱杀邪祟');
      expect(trapOnlyRun.metCharacterIds).not.toContain('mirror_guest');
      expect(trapOnlyRun.visitRecords?.some((v) => v.result === 'night_refused')).toBe(false);

      // 5. BUG-02: seenAnomalyDays persists across save/load & rollback, resets on fresh run
      const anomRun = createRun('d1_full');
      anomRun.seenAnomalyDays = [1, 3];
      saveRun(anomRun, 1);
      expect(loadRun(1).seenAnomalyDays).toEqual([1, 3]);
      const freshRun = createRun('d1_full');
      expect(freshRun.seenAnomalyDays).toEqual([]);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocal, configurable: true, writable: true });
    }
  });

  it('Phase 1 Core Gameplay Depth: indoor rule-breaking traps, de-spoiled dialogues, site taboo decoys, and same-night 2nd order continuation', () => {
    // 1. Upgraded indoor rule-breaking traps (D5/D7/D8/D11/D12/D14) resolve bad_end_trap & red_thread still snaps
    const indoorTrapIds = [
      'trap_d5_messenger',
      'trap_d7_stagehand',
      'trap_d8_seamstress',
      'trap_d11_sweeper',
      'trap_d12_boatman',
      'trap_d14_system_mimic'
    ];
    for (const id of indoorTrapIds) {
      const trap = ALL_NIGHT_ORDERS[id];
      expect(trap?.isTrap).toBe(true);
      expect(trap.trapKillTitle).toContain('诱杀');
      const fullSpeech = trap.storyBeats.map((b) => b.line).join('\n');
      expect(fullSpeech, `${id} should not use outdoor lure`).not.toContain('跨出门槛跟我');

      const st = createRun('d1_full');
      st.day = trap.day;
      st.unlockedTools = ['red_thread'];
      st.phase = 'board';
      const threadMsg = inspectNightGuest(st, trap, 'red_thread');
      expect(threadMsg).toContain('崩');

      triggerNightTrap(st, trap);
      expect(st.phase).toBe('bad_end');
      expect(resolveEpilogueKind(st)).toBe('bad_end_trap');
    }

    // 2. Regular & viral night dialogues no longer include mechanical self-certification giveaway lines
    const giveawayRegex = /不用迈出门一步|绝不不用你跟出门半步|绝不叫你出铺子|决不麻烦掌柜出门|不用你跟我去江边|就在你柜台上扎，绝不骗你出门|绝不进你柜台/;
    for (const ord of Object.values(NIGHT_ORDERS)) {
      const text = ord.storyBeats.map((b) => b.line).join('\n');
      expect(giveawayRegex.test(text), `${ord.id} contains mechanical giveaway line`).toBe(false);
    }

    // 3. Unverified D11 drowned student hides boat spoiler, offers deceptive white-horse move, triggers backlash then recovers
    const d11 = createRun('d1_full');
    d11.day = 11;
    d11.s = 8;
    d11.h = 3;
    d11.activeNightOrderId = 'n_vir_drowned_student';
    startSite(d11);
    const unverifiedView = getStageView(d11, () => {});
    expect(unverifiedView.notice).toContain('禁忌未明');
    expect(unverifiedView.title).toContain('归乡纸器');
    expect(unverifiedView.description).not.toContain('纸船');
    const horseMove = unverifiedView.moves.find((m) => m.id === 'taboo-white-horse')!;
    expect(horseMove).toBeDefined();
    expect(horseMove.badge).toBeUndefined();
    expect(horseMove.danger).toBeUndefined();
    const threatBeforeTaboo = d11.threat;
    const hBeforeTaboo = d11.h;
    const turnsBeforeTaboo = d11.turns;
    horseMove.run();
    expect(d11.threat).toBe(Math.min(6, threatBeforeTaboo + 2));
    expect(d11.h).toBe(hBeforeTaboo + 1);
    expect(d11.turns).toBe(turnsBeforeTaboo - 1);
    expect(d11.steps).toContain('taboo_triggered');
    expect(d11.steps).not.toContain('rite_main');

    // Recover with paper boat + extra-turn charm + talisman + rite-orthodox + seal
    // (blundering a taboo costs 1 real turn and +2 threat, so full recovery demands real countermeasures!)
    d11.items.talisman = 1;
    d11.items.extraTurnCharm = 1;
    getStageView(d11, () => {}).moves.find((m) => m.id === 'vir-paper-boat')!.run();
    getStageView(d11, () => {}).moves.find((m) => m.id === 'use-extra-turn')!.run();
    getStageView(d11, () => {}).moves.find((m) => m.id === 'use-talisman')!.run();
    getStageView(d11, () => {}).moves.find((m) => m.id === 'rite-orthodox')!.run();
    getStageView(d11, () => {}).moves.find((m) => m.id === 'seal')!.run();
    expect(d11.phase).toBe('settle');
    expect(d11.outcomes[11]).toBe('success');

    // 4. Verified D11 drowned student marks taboo danger badge and正策 badge
    const d11Verified = createRun('d1_full');
    d11Verified.day = 11;
    d11Verified.informedDays = [11];
    d11Verified.activeNightOrderId = 'n_vir_drowned_student';
    startSite(d11Verified);
    const verifiedView = getStageView(d11Verified, () => {});
    expect(verifiedView.notice).toContain('已核实禁忌');
    expect(verifiedView.moves.find((m) => m.id === 'taboo-white-horse')?.badge).toBe('破忌警示');
    expect(verifiedView.moves.find((m) => m.id === 'taboo-white-horse')?.danger).toBeTruthy();
    expect(verifiedView.moves.find((m) => m.id === 'vir-paper-boat')?.badge).toBe('已核正策');

    // 5. Bespoke D7–D14 regular night prep steps execute cleanly
    const bespokeCases = [
      { day: 7, orderId: 'n7_mirror_guest', prepId: 'd7-cover-mirror', step: 'mirror_covered' },
      { day: 8, orderId: 'n8_shadow_tailor', prepId: 'd8-hide-scissors', step: 'scissors_hidden' },
      { day: 9, orderId: 'n9_lantern_child', prepId: 'd9-oil-tweezer', step: 'tweezer_oiled' },
      { day: 11, orderId: 'n11_ash_collector', prepId: 'd11-pad-paper', step: 'ash_padded' },
      { day: 12, orderId: 'n12_drowned_ferry', prepId: 'd12-mute-knot', step: 'mute_vow' },
      { day: 14, orderId: 'n14_quiet_borrower', prepId: 'd14-verify-tally', step: 'tally_checked' }
    ];
    for (const bc of bespokeCases) {
      const st = createRun('d1_full');
      st.day = bc.day;
      st.activeNightOrderId = bc.orderId;
      startSite(st);
      const prep = getStageView(st, () => {}).moves.find((m) => m.id === bc.prepId);
      expect(prep, `Missing bespoke prep ${bc.prepId} on ${bc.orderId}`).toBeDefined();
      prep!.run();
      expect(st.steps).toContain(bc.step);
    }

    // 6. Same-night 2nd order continuation: watched D4 refunds provisional penalty & caps at 2 orders
    const multiD4 = createRun('d1_full');
    multiD4.day = 4;
    multiD4.h = 12;
    multiD4.s = 10;
    multiD4.handle = 0;
    flipToNight(multiD4);
    expect(multiD4.watchedTonight).toBe(true);
    expect(multiD4.todayNightOrders).toContain('n_vir_surgeon');
    expect(multiD4.todayNightOrders).toContain('n4_watched_door');

    // Fulfill n_vir_surgeon first -> provisional watched penalty applied, continue_second_night_order offered
    multiD4.activeNightOrderId = 'n_vir_surgeon';
    startSite(multiD4);
    settleNight(multiD4, 'success');
    expect(multiD4.phase).toBe('settle');
    expect(multiD4.handle).toBe(1);
    expect(multiD4.watchedBreachProvisionalTonight).toBe(true);
    expect(canContinueSecondNightOrder(multiD4)).toBe(true);

    // Do settle chore once, then continue to Order #2 -> chore remains done, Order #1 card is stamped 已履约
    getStageView(multiD4, () => {}).moves.find((m) => m.id === 'settle_tidy_free')!.run();
    expect(multiD4.settleChoreDone).toBe(true);
    const continueBtn = getStageView(multiD4, () => {}).moves.find((m) => m.id === 'continue_second_night_order')!;
    expect(continueBtn).toBeDefined();
    continueBtn.run();
    expect(multiD4.phase).toBe('board');

    // Order #2 gets +1 fatigue Threat in computeThreatBreakdown
    const watchedDef = ALL_NIGHT_ORDERS.n4_watched_door;
    const tb = computeThreatBreakdown(multiD4, watchedDef);
    expect(tb.parts.some((p) => p.includes('连夜应门 +1'))).toBe(true);

    // Complete watched door as Order #2 -> refunds provisional handle & H, caps at 2 orders, preserves settleChoreDone
    multiD4.activeNightOrderId = 'n4_watched_door';
    startSite(multiD4);
    settleNight(multiD4, 'success');
    expect(multiD4.phase).toBe('settle');
    expect(multiD4.handle).toBe(0);
    expect(multiD4.watchedBreachProvisionalTonight).toBe(false);
    expect(multiD4.settleChoreDone).toBe(true);
    expect(multiD4.completedNightOrderIdsTonight).toHaveLength(2);
    expect(canContinueSecondNightOrder(multiD4)).toBe(false);
    expect(continueSecondNightOrder(multiD4)).toBe(false);

    // 7. Due cross-night pendingNightOrder deferred past Order #1 can be fulfilled as Order #2 without breach,
    //    or gets penalized at dawn if skipped.
    const dueRun = createRun('d1_full');
    dueRun.day = 6;
    dueRun.s = 10;
    dueRun.h = 4;
    dueRun.ration = 3;
    dueRun.pendingNightOrders = [{ orderId: 'n4_cross_alley', acceptedDay: 5, deadlineDay: 6 }];
    flipToNight(dueRun);
    expect(dueRun.todayNightOrders).toContain('n6_peak_bride');
    expect(dueRun.todayNightOrders).toContain('n4_cross_alley');
    dueRun.activeNightOrderId = 'n6_peak_bride';
    startSite(dueRun);
    settleNight(dueRun, 'success');
    expect(dueRun.pendingNightOrders).toHaveLength(1); // held for Order #2
    expect(getStageView(dueRun, () => {}).moves.find((m) => m.id === 'dawn')?.danger).toContain('跨夜待办');
    continueSecondNightOrder(dueRun);
    dueRun.activeNightOrderId = 'n4_cross_alley';
    startSite(dueRun);
    settleNight(dueRun, 'success');
    expect(dueRun.pendingNightOrders).toHaveLength(0);
    expect(dueRun.handle).toBe(0);

    // Skip Order #2 variant -> dawn enforces overdue breach penalty
    const skipDueRun = createRun('d1_full');
    skipDueRun.day = 6;
    skipDueRun.s = 10;
    skipDueRun.h = 4;
    skipDueRun.ration = 3;
    skipDueRun.handle = 0;
    skipDueRun.pendingNightOrders = [{ orderId: 'n4_cross_alley', acceptedDay: 5, deadlineDay: 6 }];
    flipToNight(skipDueRun);
    skipDueRun.activeNightOrderId = 'n6_peak_bride';
    startSite(skipDueRun);
    settleNight(skipDueRun, 'success');
    expect(skipDueRun.pendingNightOrders).toHaveLength(1);
    dawn(skipDueRun);
    expect(skipDueRun.pendingNightOrders).toHaveLength(0);
    expect(skipDueRun.handle).toBe(1);
  });

  it('Phase 2 Balance, Assets & Bundle regressions: passive Yin floor, 9/9 unique ending AVIFs, scenario presets, and lazy prose parity', () => {
    // 1. Recognition-resonance passive Yin floor tiers & 5-diary cap
    const stLow = createRun('d1_full');
    expect(computeRecognitionState(stLow).pct).toBeLessThan(45);
    expect(computePassiveYinFloor(stLow)).toBe(0);

    const stMid = createRun('d1_full');
    stMid.day = 10; // 9 + 30 = 39
    stMid.learnedSkills = ['craft_nimble', 'craft_trim', 'craft_master']; // +6 -> 45%
    expect(computeRecognitionState(stMid).pct).toBeGreaterThanOrEqual(45);
    expect(computePassiveYinFloor(stMid)).toBe(1);

    const stHigh = createRun('d1_full');
    stHigh.day = 15; // 9 + 45 = 54
    stHigh.upgrades = ['copper_bell', 'jade_censer', 'cinnabar_inkstone', 'iron_bolt']; // +8
    stHigh.unlockedTools = ['red_thread', 'bronze_mirror']; // +4
    stHigh.learnedSkills = ['craft_nimble', 'craft_trim', 'craft_master', 'sight_omen', 'sight_eye']; // +10
    stHigh.unlockedIntelIds = ['intel_three_lamps', 'intel_system_origin', 'intel_red_bride']; // +3
    stHigh.outcomes = { 1: 'success', 2: 'success', 3: 'success' }; // +6 -> 85%
    expect(computeRecognitionState(stHigh).pct).toBeGreaterThanOrEqual(82);
    expect(computePassiveYinFloor(stHigh)).toBe(3);

    // 5 diaries caps floor at 2
    stHigh.diaryPageIds = ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'];
    expect(computePassiveYinFloor(stHigh)).toBe(2);

    // Dawn passive clamping stops at passiveFloor without increasing H if already below
    stHigh.h = 4;
    stHigh.ration = 3;
    stHigh.endless = true;
    dawn(stHigh);
    expect(stHigh.h).toBe(2); // jade_censer (-2) + cinnabar_inkstone (-1) clamped at floor 2
    expect(stHigh.log.some((l) => l.includes('阵眼底阴'))).toBe(true);

    // Active settle cleaning can still reduce H all the way to 0
    stHigh.h = 2;
    stHigh.s = 5;
    stHigh.phase = 'settle';
    stHigh.settleChoreDone = false;
    getStageView(stHigh, () => {}).moves.find((m) => m.id === 'settle_clean_shop')!.run();
    expect(stHigh.h).toBe(0);

    // 2. 9/9 unique ending AVIF artwork mappings (zero duplicates)
    const endingEntries = Object.entries(ENDING_ART_SRC);
    expect(endingEntries).toHaveLength(9);
    const seenArt = new Set<string>();
    for (const [kind, relPath] of endingEntries) {
      expect(relPath, `${kind} should map to ./endings/*.avif`).toMatch(/^\.\/endings\/[a-z_]+\.avif$/);
      expect(seenArt.has(relPath), `Duplicate ending art ${relPath}`).toBe(false);
      seenArt.add(relPath);
    }

    // 3. Every preset in SCENARIOS instantiates cleanly
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(10);
    for (const sc of SCENARIOS) {
      const run = createRun(sc.id);
      expect(run.day).toBeGreaterThanOrEqual(1);
      expect(run.phase).toBe('day');
    }

    // 4. Lazy prose parity checks (58 characters, 9 intel docs, 5 diary pages)
    expect(FULL_CHARACTER_LIST).toHaveLength(CHARACTER_LIST.length);
    expect(FULL_TOWN_INTEL_DOCS).toHaveLength(TOWN_INTEL_DOCS.length);
    for (const doc of FULL_TOWN_INTEL_DOCS) {
      expect(doc.summary.length).toBeGreaterThan(4);
      expect(doc.body.length).toBeGreaterThan(10);
      expect(doc.tip.length).toBeGreaterThan(4);
    }
    expect(FULL_DIARY_PAGES).toHaveLength(DIARY_PAGES.length);
    for (const page of FULL_DIARY_PAGES) {
      expect(page.unlockHint.length).toBeGreaterThan(4);
      expect(page.body.length).toBeGreaterThan(10);
      expect(page.secretNote.length).toBeGreaterThan(4);
    }
  });

  it('Global V1.0.0 end-to-end campaign simulation: D1 through Lv.12 finale, same-night double order, backup round-trip, and D16+ endless wave', () => {
    const origLocal = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true
    });
    try {
      const st = createRun('d1_full');
      st.ration = 6;
      st.s = 20;
      st.m = 200;
      st.pts = 300;
      st.f = 10;

      // D1: daytime crafting (standard) + street inquiry + D1 night delivery & trap expose
      fulfillDayOrder(st, ORDER_BY_ID.d1_chen_white, 'standard');
      st.informedDays.push(1);
      flipToNight(st);
      exposeNightTrap(st, ALL_NIGHT_ORDERS.trap_d1_niece);
      st.activeNightOrderId = 'n1_alley_sendoff';
      startSite(st);
      getStageView(st, () => {}).moves.find((m) => m.id === 'place-horse')!.run();
      getStageView(st, () => {}).moves.find((m) => m.id === 'deliver')!.run();
      expect(st.outcomes[1]).toBe('success');
      dawn(st);

      // D5: fine crafting, indoor trap exposure, backup export/import round-trip
      st.day = 5;
      st.s = 20;
      st.m = 200;
      st.pts = 400;
      st.sysExpBonus = 1200;
      st.diaryPageIds = ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'];
      st.upgrades = ['copper_bell', 'jade_censer', 'cinnabar_inkstone', 'iron_bolt'];
      st.unlockedTools = ['red_thread', 'bronze_mirror'];
      fulfillDayOrder(st, ORDER_BY_ID.d5_temple_prep, 'fine');
      st.pendingNightOrders = [{ orderId: 'n4_cross_alley', acceptedDay: 4, deadlineDay: 5 }];
      flipToNight(st);
      const d5Trap = ALL_NIGHT_ORDERS.trap_d5_messenger;
      expect(d5Trap.isTrap).toBe(true);
      expect(inspectNightGuest(st, d5Trap, 'red_thread')).toContain('崩');
      exposeNightTrap(st, d5Trap);

      // Same-night double order: n5_old_account first, then deferred n4_cross_alley with +1 Threat
      st.activeNightOrderId = 'n5_old_account';
      startSite(st);
      settleNight(st, 'success');
      expect(canContinueSecondNightOrder(st)).toBe(true);
      expect(continueSecondNightOrder(st)).toBe(true);
      const tbSecond = computeThreatBreakdown(st, ALL_NIGHT_ORDERS.n4_cross_alley);
      expect(tbSecond.parts.some((p) => p.includes('连夜应门 +1'))).toBe(true);
      st.activeNightOrderId = 'n4_cross_alley';
      startSite(st);
      settleNight(st, 'success');
      expect(st.pendingNightOrders).toHaveLength(0);
      expect(st.completedNightOrderIdsTonight).toHaveLength(2);

      // Backup export & import round-trip preserves V1.0.0 fields
      const code = exportBackupCode(st);
      const restored = importBackupCode(code, 2);
      expect(restored.ok).toBe(true);
      if (restored.ok) {
        expect(restored.state.diaryPageIds).toHaveLength(5);
        expect(restored.state.completedNightOrderIdsTonight).toHaveLength(2);
      }

      // Check bespoke D7/D8/D11/D12/D14 prep + indoor trap exposure + taboo backlash
      for (const item of [
        { day: 7, trap: 'trap_d7_stagehand', order: 'n7_mirror_guest', prep: 'd7-cover-mirror' },
        { day: 8, trap: 'trap_d8_seamstress', order: 'n8_shadow_tailor', prep: 'd8-hide-scissors' },
        { day: 11, trap: 'trap_d11_sweeper', order: 'n11_ash_collector', prep: 'd11-pad-paper' },
        { day: 12, trap: 'trap_d12_boatman', order: 'n12_drowned_ferry', prep: 'd12-mute-knot' },
        { day: 14, trap: 'trap_d14_system_mimic', order: 'n14_quiet_borrower', prep: 'd14-verify-tally' }
      ]) {
        const cur = createRun('d1_full');
        cur.day = item.day;
        cur.phase = 'board';
        cur.s = 10;
        cur.h = 4;
        exposeNightTrap(cur, ALL_NIGHT_ORDERS[item.trap]);
        cur.activeNightOrderId = item.order;
        startSite(cur);
        getStageView(cur, () => {}).moves.find((m) => m.id === item.prep)!.run();
        const taboo = getStageView(cur, () => {}).moves.find((m) => m.id.startsWith('taboo-'));
        expect(taboo).toBeDefined();
        const threatBefore = cur.threat;
        taboo!.run();
        expect(cur.threat).toBe(Math.min(6, threatBefore + 2));
      }

      // Passive Yin floor clamp & ritual crafting down to 0
      st.h = 5;
      st.ration = 3;
      const expectedFloor = computePassiveYinFloor(st);
      expect(expectedFloor).toBe(1);
      st.endless = false;
      st.finalAuditDone = false;
      dawn(st);
      // After D5 -> D6 with jade_censer (-2) + cinnabar_inkstone (-1), h=5 clamps at floor=1
      expect(st.h).toBe(expectedFloor === 1 ? 2 : expectedFloor);
      st.h = 2;
      dawn(st);
      expect(st.h).toBe(expectedFloor);
      fulfillDayOrder(st, ORDER_BY_ID.d1_chen_white, 'ritual');
      expect(st.h).toBe(0);

      // Lv.12 5-diary burn True Ending -> D16+ endless mode
      st.ty = 10;
      st.tn = 10;
      st.handle = 0;
      st.h = 2;
      st.sysExpBonus = 2000;
      expect(computeSystemLevel(st).isMax).toBe(true);
      st.activeNightOrderId = 'n15_final_ledger';
      startSite(st);
      getStageView(st, () => {}).moves.find((m) => m.id === 'audit-ledger')!.run();
      getStageView(st, () => {}).moves.find((m) => m.id === 'calm-flame')!.run();
      getStageView(st, () => {}).moves.find((m) => m.id === 'burn-five-diaries')!.run();
      getStageView(st, () => {}).moves.find((m) => m.id === 'deliver')!.run();
      expect(st.finalAuditDone).toBe(true);
      dawn(st);
      expect(st.phase).toBe('end');
      expect(evaluateEnding(st)).toBe('true_ending');

      enterEndlessMode(st);
      expect(st.endless).toBe(true);
      expect(st.day).toBeGreaterThanOrEqual(16);
      expect(st.phase).toBe('day');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        value: origLocal,
        configurable: true,
        writable: true
      });
    }
  });

  it('prevents daytime inquiry from spoiling trap identity while preserving tool/skill/scan reveals', () => {
    const st = createRun('d1_full');
    st.informedDays.push(1);
    flipToNight(st);

    // Inspecting trap after daytime inquiry alone must NOT spoil trapClueHint and must match real guest notice
    st.selectedNightOrderId = 'trap_d1_niece';
    st.dialogueStep = 99;
    const trapInformedNotice = getStageView(st, () => {}).notice ?? '';
    expect(trapInformedNotice).not.toContain('识破破绽');
    expect(trapInformedNotice).not.toContain('暴雨');

    st.selectedNightOrderId = 'n1_alley_sendoff';
    st.dialogueStep = 99;
    const realInformedNotice = getStageView(st, () => {}).notice ?? '';
    expect(trapInformedNotice).toBe(realInformedNotice);

    // Using sight_echo skill or red_thread tool DOES reveal the trap flaw
    st.selectedNightOrderId = 'trap_d1_niece';
    st.learnedSkills = ['sight_echo'];
    const trapEchoNotice = getStageView(st, () => {}).notice ?? '';
    expect(trapEchoNotice).toContain('听声辨影');
    expect(trapEchoNotice).toContain('识破破绽');

    st.learnedSkills = [];
    st.unlockedTools = ['red_thread'];
    inspectNightGuest(st, ALL_NIGHT_ORDERS.trap_d1_niece, 'red_thread');
    const trapToolNotice = getStageView(st, () => {}).notice ?? '';
    expect(trapToolNotice).toContain('红线墨斗');
    expect(trapToolNotice).toContain('崩断示警');
  });

  it('pauses the phase clock view during night site fulfillment and keeps settle notice concise', () => {
    const st = createRun('d1_full');
    flipToNight(st);
    st.phaseRemainingSec = 15;
    const boardClock = buildClockView(st, false);
    expect(boardClock.paused).toBe(false);
    expect(boardClock.urgent).toBe(true);
    expect(boardClock.countdownLabel).toBe('距五更天明');

    st.activeNightOrderId = 'n1_alley_sendoff';
    startSite(st);
    const siteClock = buildClockView(st, false);
    expect(siteClock.paused).toBe(true);
    expect(siteClock.urgent).toBe(false);
    expect(siteClock.countdownLabel).toBe('回合履约中');

    settleNight(st, 'success');
    const settleView = getStageView(st, () => {});
    expect(settleView.description).toContain('满意离去');
    expect(settleView.notice).not.toContain('满意离去');
  });

  it('provides explicit open_street button in day controls and notifies pending street echoes', () => {
    const st = createRun('d3_compare');
    st.outcomes[2] = 'success';
    const dayMoves = getStageView(st, () => {}).moves;
    const streetBtn = dayMoves.find((m) => m.id === 'open_street');
    expect(streetBtn).toBeTruthy();
    expect(streetBtn?.presentation).toBe('control');
    expect(streetBtn?.detail).toContain('因果回响');
    streetBtn!.run();
    expect(st.dayTab).toBe('street');
  });

  it('supports mid-dialogue night tool inspection and returning-guest skip without skipping first meetings', () => {
    clearMetaArchive();
    const st = createRun('d1_full');
    // First meeting with daytime guest has no skip_dialogue
    getStageView(st, () => {}).moves.find((m) => m.id === 'pick_d1_chen_white')!.run();
    const firstMeetMoves = getStageView(st, () => {}).moves;
    expect(firstMeetMoves.some((m) => m.id === 'skip_dialogue')).toBe(false);

    // After completing a visit with the same character, subsequent dialogues allow skipping
    st.visitRecords = [
      {
        id: 'v_prev',
        day: 1,
        period: 'day',
        characterId: 'chen_auntie',
        guestName: '陈婶',
        orderId: 'd1_chen_white',
        orderTitle: '旧单',
        kind: 'living',
        result: 'completed_standard',
        cashDelta: 20,
        ptsDelta: 4,
        note: ''
      }
    ];
    const returningMoves = getStageView(st, () => {}).moves;
    const skipDay = returningMoves.find((m) => m.id === 'skip_dialogue');
    expect(skipDay).toBeTruthy();
    skipDay!.run();
    expect(getStageView(st, () => {}).dialogue?.finished).toBe(true);

    // Night mid-dialogue inspection with red_thread works immediately at step 0 and unlocks skip_night_dialogue
    const stNight = createRun('d1_full');
    stNight.unlockedTools = ['red_thread'];
    flipToNight(stNight);
    getStageView(stNight, () => {}).moves.find((m) => m.id === 'pick_night_trap_d1_niece')!.run();
    const midViewBefore = getStageView(stNight, () => {});
    expect(midViewBefore.dialogue?.finished).toBe(false);
    const midRedThread = midViewBefore.moves.find((m) => m.id === 'inspect_red_thread_trap_d1_niece');
    expect(midRedThread).toBeTruthy();
    expect(midViewBefore.moves.some((m) => m.id === 'skip_night_dialogue')).toBe(false);

    midRedThread!.run();
    const midViewAfter = getStageView(stNight, () => {});
    expect(midViewAfter.notice).toContain('红线墨斗');
    expect(midViewAfter.notice).toContain('崩断示警');
    const skipNight = midViewAfter.moves.find((m) => m.id === 'skip_night_dialogue');
    expect(skipNight).toBeTruthy();
    skipNight!.run();
    expect(getStageView(stNight, () => {}).dialogue?.finished).toBe(true);
  });

  it('allows player to choose among multiple simultaneously eligible endings at Lv.12 finale settle', () => {
    const st = createRun('d15_final');
    st.sysExpBonus = 2000;
    st.finalAuditDone = true;
    st.phase = 'settle';
    st.diaryPageIds = ['diary_1', 'diary_2', 'diary_3', 'diary_4', 'diary_5'];
    st.triggeredEchoIds = ['e1', 'e2', 'e3', 'e4'];
    st.helper.hired = true;
    st.ty = 12;
    st.tn = 10;
    st.h = 4;
    st.handle = 0;
    st.tokens = [
      { id: 'courier_receipt', name: '四四四回执', desc: '' },
      { id: 'ward_badge', name: '三号病房通行牌', desc: '' },
      { id: 'elegy_score', name: '断弦红丝谱', desc: '' }
    ];
    st.visitRecords = [
      { id: 't1', day: 1, period: 'night', characterId: 'night_auntie', guestName: '假侄女', orderId: 'trap_d1_niece', orderTitle: '诱杀', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' },
      { id: 't2', day: 2, period: 'night', characterId: 'trap_d2_clerk', guestName: '假办事员', orderId: 'trap_d2_clerk', orderTitle: '诱杀', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' },
      { id: 't3', day: 3, period: 'night', characterId: 'trap_d3_cameraman', guestName: '假搭档', orderId: 'trap_d3_cameraman', orderTitle: '诱杀', kind: 'trap', result: 'trap_exposed', cashDelta: 0, ptsDelta: 6, note: '' }
    ];

    const eligible = getEligibleEndings(st);
    expect(eligible).toContain('true_ending');
    expect(eligible).toContain('street_patron');
    expect(eligible).toContain('folklore_warden');
    expect(evaluateEnding(st)).toBe('true_ending');

    const settleView = getStageView(st, () => {});
    expect(settleView.notice).toContain('多重终局达成');
    const pickStreet = settleView.moves.find((m) => m.id === 'choose_ending_street_patron');
    expect(pickStreet).toBeTruthy();
    pickStreet!.run();

    expect(st.phase).toBe('end');
    expect(st.chosenEndingId).toBe('street_patron');
    expect(evaluateEnding(st)).toBe('street_patron');
  });

  it('unlocks bronze_mirror at Lv.6 and differentiates red_thread vs bronze_mirror inspection mechanics', () => {
    const st = createRun('d1_full');
    st.day = 5;
    st.pts = 100;
    st.m = 100;
    st.h = 6;
    st.sysExpBonus = 150; // Lv.5 (72 + 150 = 222)
    expect(computeSystemLevel(st).level).toBe(5);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(false);

    st.sysExpBonus = 240; // Lv.6 (72 + 240 = 312 >= 300)
    expect(computeSystemLevel(st).level).toBe(6);
    expect(buyInspectionTool(st, 'red_thread')).toBe(true);
    expect(buyInspectionTool(st, 'bronze_mirror')).toBe(true);

    flipToNight(st);
    const trap = ALL_NIGHT_ORDERS.trap_d5_messenger;
    const real = NIGHT_ORDERS.n5_old_account;

    // 1. Red thread on trap: zero yin backlash, +3 bonus pts on expose
    const hBeforeThread = st.h;
    const threadMsg = inspectNightGuest(st, trap, 'red_thread');
    expect(threadMsg).toContain('崩断示警');
    expect(st.h).toBe(hBeforeThread);
    const ptsBeforeExpose = st.pts;
    exposeNightTrap(st, trap);
    // Base 6 + redThread 3 = 9 (plus any weather bonus)
    const weatherBonus = getWeatherEffect(st.day).trapExposeBonusPts;
    expect(st.pts).toBe(ptsBeforeExpose + 6 + 3 + weatherBonus);

    // 2. Bronze mirror on real guest: auto-verifies taboo & lowers initial Threat by -1 (even beyond -2 passive cap!)
    st.upgrades = ['copper_bell', 'beam_plaque'];
    st.learnedSkills = ['sight_eye'];
    st.h = 8;
    const beforeMirrorThreat = computeInitialThreat(st, real);
    const mirrorRealMsg = inspectNightGuest(st, real, 'bronze_mirror');
    expect(mirrorRealMsg).toContain('照影破执');
    expect(st.informedDays).toContain(5);
    const afterMirrorBreakdown = computeThreatBreakdown(st, real);
    expect(afterMirrorBreakdown.parts.some((p) => p.includes('铜镜破执 −1'))).toBe(true);
    expect(afterMirrorBreakdown.threat).toBe(Math.max(1, beforeMirrorThreat - 1));

    // 3. Bronze mirror on trap triggers mirror backlash (+1 H)
    const stTrapMirror = createRun('d1_full');
    stTrapMirror.unlockedTools = ['bronze_mirror'];
    stTrapMirror.h = 4;
    flipToNight(stTrapMirror);
    const hBeforeBacklash = stTrapMirror.h;
    const backlashMsg = inspectNightGuest(stTrapMirror, ALL_NIGHT_ORDERS.trap_d1_niece, 'bronze_mirror');
    expect(backlashMsg).toContain('阴气 +1');
    expect(stTrapMirror.h).toBe(hBeforeBacklash + 1);

    // 4. Lv.8+ mirror resonance additionally drops H by 1 on real guest
    const stLv8 = createRun('d1_full');
    stLv8.day = 8;
    stLv8.sysExpBonus = 500;
    expect(computeSystemLevel(stLv8).level).toBeGreaterThanOrEqual(8);
    stLv8.unlockedTools = ['bronze_mirror'];
    flipToNight(stLv8, { roll: 0.9 });
    stLv8.h = 6;
    const resMsg = inspectNightGuest(stLv8, NIGHT_ORDERS.n8_shadow_tailor, 'bronze_mirror');
    expect(resMsg).toContain('古镜成阵');
    expect(stLv8.h).toBe(5);
  });

  it('provides mid-to-late game cash conversion sinks in system exchange and settle phase', () => {
    const st = createRun('d1_full');
    st.day = 6;
    st.pts = 0; // intentionally 0 pts to verify pure-cash purchases work
    st.m = 200;
    st.s = 2;
    st.h = 6;
    st.ration = 1;
    st.sysExpBonus = 300; // Lv.6
    expect(computeSystemLevel(st).level).toBe(6);

    // 1. sys_cash_ration: 28 cash -> +1 ration
    expect(redeemSystemSupply(st, 'sys_cash_ration')).toBe(true);
    expect(st.m).toBe(172);
    expect(st.ration).toBe(2);

    // 2. sys_cash_incense: 36 cash -> +14 pts, -1 H
    expect(redeemSystemSupply(st, 'sys_cash_incense')).toBe(true);
    expect(st.m).toBe(136);
    expect(st.pts).toBe(14);
    expect(st.h).toBe(5);

    // 3. sys_cash_cinnabar: 42 cash -> +1 talisman, +2 S
    expect(redeemSystemSupply(st, 'sys_cash_cinnabar')).toBe(true);
    expect(st.m).toBe(94);
    expect(st.items.talisman).toBe(1);
    expect(st.s).toBe(4);

    // 4. Settle chore settle_lamp_oil appears on D6+ (and not on D3)
    const d3 = createRun('d3_compare');
    d3.phase = 'settle';
    expect(getStageView(d3, () => {}).moves.some((m) => m.id === 'settle_lamp_oil')).toBe(false);

    st.phase = 'settle';
    st.dailyQuests.forEach((q) => {
      q.claimed = true;
    });
    const lampBtn = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_lamp_oil');
    expect(lampBtn).toBeTruthy();
    const tyBefore = st.ty;
    lampBtn!.run();
    expect(st.m).toBe(64);
    expect(st.pts).toBe(24);
    expect(st.h).toBe(3);
    expect(st.ty).toBe(tyBefore + 1);
  });

  it('offers 3-choice endless blessings per wave and applies their persistent and recurring effects', () => {
    const st = createRun('d16_endless');
    expect(st.endlessWave).toBe(1);
    expect(st.pendingEndlessBlessingChoices?.length).toBe(3);
    expect(new Set(st.pendingEndlessBlessingChoices).size).toBe(3);

    // Stage view on Wave 1 Day 1 (D16) presents 3 blessing cards
    const wave1View = getStageView(st, () => {});
    expect(wave1View.title).toContain('第 1 旬赐福');
    const blessingCards = wave1View.moves.filter((m) => m.id.startsWith('choose_blessing_'));
    expect(blessingCards.length).toBe(3);

    // Pick first blessing -> activates immediately, clears pending choices, returns to day orders
    const chosenId = st.pendingEndlessBlessingChoices![0];
    blessingCards[0].run();
    expect(hasEndlessBlessing(st, chosenId)).toBe(true);
    expect(st.pendingEndlessBlessingChoices).toHaveLength(0);
    expect(buildLedgerNotes(st).some(([k]) => k === '赐福')).toBe(true);
    expect(getStageView(st, () => {}).moves.some((m) => m.id === 'night')).toBe(true);

    // Verify mechanical effects of specific blessings
    st.endlessBlessings = [
      'blessing_ember_lantern',
      'blessing_cinnabar_hand',
      'blessing_ward_craft',
      'blessing_spirit_well',
      'blessing_merit_bell',
      'blessing_blood_pact'
    ];
    // ember_lantern reduces Threat0 by -1
    const tb = computeThreatBreakdown(st, NIGHT_ORDERS.n7_mirror_guest);
    expect(tb.parts.some((p) => p.includes('长明灯芯 −1'))).toBe(true);

    // cinnabar_hand grants +8 cash & +3 pts on day order
    const dayOrd = ORDER_BY_ID[st.todayOrders[0]];
    st.s = 20;
    const mBefore = st.m;
    const ptsBefore = st.pts;
    fulfillDayOrder(st, dayOrd, 'standard');
    expect(st.m).toBeGreaterThanOrEqual(mBefore + dayOrd.payBase + 8);
    expect(st.pts).toBeGreaterThanOrEqual(ptsBefore + (dayOrd.ptsReward ?? 4) + 3);

    // ward_craft boosts use-paper power in site & blood_pact prevents handle on press
    st.activeNightOrderId = 'n7_mirror_guest';
    startSite(st);
    st.threat = 4;
    st.turns = 4;
    st.tokens = [];
    const usePaperBtn = getStageView(st, () => {}).moves.find((m) => m.id === 'use-paper')!;
    usePaperBtn.run();
    expect(st.threat).toBe(2); // -2 instead of -1

    st.handle = 0;
    st.f = 4;
    settleNight(st, 'pressed');
    expect(st.handle).toBe(0); // blessing_blood_pact avoids handle

    // Entering Wave 2 (D20 -> D21) grants recurring supplies and rolls 3 new unowned choices
    st.day = 20;
    st.endlessWave = 1;
    st.ration = 3;
    st.s = 4;
    st.items.talisman = 0;
    st.outcomes[20] = 'success';
    dawn(st);
    expect(st.day).toBe(21);
    expect(st.endlessWave).toBe(2);
    expect(st.items.talisman).toBeGreaterThanOrEqual(1); // blessing_ward_craft recurring
    expect(st.ration).toBeGreaterThanOrEqual(4); // 3 - 1 + 2 from blessing_spirit_well
    expect(st.s).toBeGreaterThanOrEqual(8); // 4 + 4 from blessing_spirit_well
    // Only 2 unowned blessings left out of 8 (since we manually set 6 owned), so offers remaining 2 unowned
    expect(st.pendingEndlessBlessingChoices?.length).toBe(2);
    expect(chooseEndlessBlessing(st, st.pendingEndlessBlessingChoices![0])).toBe(true);
  });

  it('never repeats identical advance prompts consecutively across all day and night dialogues', () => {
    const checkOrder = (beats: Array<{ speaker: string; cue: string; line: string }>, isNight: boolean) => {
      const paged = paginateDialogueBeats(beats);
      let prevTitle = '';
      for (let i = 0; i < paged.length - 1; i++) {
        const prompt = getDialogueAdvancePrompt(paged, i, isNight);
        expect(prompt.title).not.toBe(prevTitle);
        expect(prompt.badge).toContain(`${i + 1}/${paged.length}`);
        expect(prompt.detail).toContain(`${i + 1}/${paged.length}`);
        prevTitle = prompt.title;
      }
    };
    for (const o of DAY_ORDERS) checkOrder(o.storyBeats, false);
    for (const o of Object.values(ALL_NIGHT_ORDERS)) checkOrder(o.storyBeats, true);
  });
});
