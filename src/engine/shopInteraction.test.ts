import { describe, expect, it } from 'vitest';
import { CHARACTER_PROFILES } from '../data/characters';
import { getPortraitForCharacter } from '../data/portraits';
import { STREET_SHOP_META } from '../data/streetDialogues';
import type { GuestVariant, StreetShopId } from '../data/types';
import {
  actionIdToShopFx,
  backdropToScreen,
  createShopInteractController,
  hotspotKeyToProp,
  screenToBackdrop,
  type ShopPropId
} from '../scene/shopInteractFx';
import {
  STREET_STOREFRONTS,
  createWeatherStreetController,
  resolveWeatherVisualSpec
} from '../scene/weatherStreetFx';
import {
  createRun,
  dawn,
  flipToNight,
  getStageView,
  getWeatherEffect,
  openStreetShop,
  settleNight
} from './index';

describe('Shop Props FX & Interactive Street Shopkeeper Conversations', () => {
  const ALL_SHOP_IDS: StreetShopId[] = [
    'grocery',
    'clinic',
    'tailor',
    'incense',
    'teahouse',
    'bookstore',
    'shrine',
    'alley'
  ];

  it('maps all 8 street shopkeepers to valid character profiles and portraits', () => {
    for (const shopId of ALL_SHOP_IDS) {
      const meta = STREET_SHOP_META[shopId];
      expect(meta).toBeDefined();
      const profile = CHARACTER_PROFILES[meta.characterId];
      expect(profile).toBeDefined();
      const portrait = getPortraitForCharacter(meta.characterId, profile.art as GuestVariant);
      expect(portrait).not.toBeNull();
      expect(portrait?.src).toMatch(/^\.\/portraits\/.+\.avif$/);
      expect(meta.chatTopics).toHaveLength(2);
    }
  });

  it('opens a street shop booth, supports zero-cost two-way chat, trade reaction, and farewell exit', () => {
    const state = createRun('d1_full');
    state.dayTab = 'street';
    const apBefore = state.ap;
    const cashBefore = state.m;

    // Street overview only lists independent storefronts (never mixes shop goods or lingering NPCs)
    const initialOverview = getStageView(state, () => {});
    expect(initialOverview.dialogue).toBeUndefined();
    expect(initialOverview.moves.some((m) => m.id === 'enter_shop_grocery')).toBe(true);
    expect(initialOverview.moves.some((m) => m.id === 'enter_shop_tailor')).toBe(true);
    expect(initialOverview.moves.some((m) => m.id === 'supply_small')).toBe(false);
    expect(initialOverview.moves.some((m) => m.id === 'inquire_liu')).toBe(false);

    openStreetShop(state, 'grocery');
    expect(state.activeStreetShop).toBe('grocery');
    expect(state.metCharacterIds).toContain('grocer_zhou');

    const greetView = getStageView(state, () => {});
    expect(greetView.title).toContain('镇集杂货铺');
    expect(greetView.dialogue?.characterId).toBe('grocer_zhou');
    expect(greetView.dialogue?.speaker).toBe('杂货铺周掌柜');
    expect(greetView.dialogue?.line.length).toBeGreaterThan(5);
    expect(greetView.moves.some((m) => m.id === 'supply_small')).toBe(true);
    expect(greetView.moves.some((m) => m.id === 'inquire_liu')).toBe(false);
    expect(greetView.moves.some((m) => m.id === 'leave_street_shop')).toBe(true);

    // Click first zero-cost interactive chat topic
    const chatMove = greetView.moves.find((m) => m.id.startsWith('chat_street_grocery_'));
    expect(chatMove).toBeDefined();
    const seqBefore = state.streetShopReply?.seq ?? 0;
    chatMove!.run();

    expect(state.ap).toBe(apBefore);
    expect(state.m).toBe(cashBefore);
    expect(state.streetShopReply?.seq).toBe(seqBefore + 1);
    expect(state.streetShopReply?.playerLine).toBeTruthy();
    expect(state.streetChatDoneToday?.length).toBe(1);

    const chatView = getStageView(state, () => {});
    expect(chatView.dialogue?.playerLine).toBe(state.streetShopReply?.playerLine);
    expect(chatView.dialogue?.line).toBe(state.streetShopReply?.line);
    const askedChatCard = chatView.moves.find((m) => m.id === chatMove!.id);
    expect(askedChatCard?.visited).toBe(true);
    expect(askedChatCard?.badge).toBe('已聊过');

    // Execute trade inside booth -> shopkeeper stays and replies in character
    const buyMove = chatView.moves.find((m) => m.id === 'supply_small');
    expect(buyMove).toBeDefined();
    buyMove!.run();
    expect(state.activeStreetShop).toBe('grocery');
    expect(state.m).toBe(cashBefore - 10);
    expect(state.streetShopReply?.topicId).toBe('supply_small');
    expect(state.streetShopReply?.playerLine).toBeTruthy();

    // Exit booth via leave_street_shop -> returns cleanly to street overview so player can enter another shop
    const leaveBtn = getStageView(state, () => {}).moves.find((m) => m.id === 'leave_street_shop');
    expect(leaveBtn).toBeDefined();
    leaveBtn!.run();
    expect(state.activeStreetShop).toBeNull();
    expect(state.streetShopReply).toBeNull();
    expect(state.message).toContain('周掌柜');
    const overview = getStageView(state, () => {});
    expect(overview.dialogue).toBeUndefined();
    expect(overview.moves.some((m) => m.id === 'enter_shop_tailor')).toBe(true);
    expect(overview.moves.some((m) => m.id === 'inquire_liu')).toBe(false);

    // Immediately switch to Tailor Shop from street overview -> only Tailor Shop content appears
    overview.moves.find((m) => m.id === 'enter_shop_tailor')!.run();
    const tailorView = getStageView(state, () => {});
    expect(state.activeStreetShop).toBe('tailor');
    expect(tailorView.dialogue?.characterId).toBe('liu_tailor');
    expect(tailorView.moves.some((m) => m.id === 'inquire_liu')).toBe(true);
    expect(tailorView.moves.some((m) => m.id === 'supply_small')).toBe(false);
    expect(tailorView.moves.some((m) => m.id === 'leave_street_shop')).toBe(true);
  });

  it('enforces day unlock gates for incense rival and back-street shops and resets on night/dawn', () => {
    const state = createRun('d1_full');
    state.dayTab = 'street';

    // D1: incense rival (D2) and back street (D3) should not open
    openStreetShop(state, 'incense');
    expect(state.activeStreetShop).toBeUndefined();
    openStreetShop(state, 'teahouse');
    expect(state.activeStreetShop).toBeUndefined();

    // D3: both unlock and open cleanly
    state.day = 3;
    openStreetShop(state, 'teahouse');
    expect(state.activeStreetShop).toBe('teahouse');
    expect(state.streetZone).toBe('back');

    const teahouseChat = getStageView(state, () => {}).moves.find((m) => m.id.startsWith('chat_street_teahouse_'));
    teahouseChat?.run();
    expect(state.streetChatDoneToday?.length).toBe(1);

    // Flipping to night clears active street booth; dawn resets daily chat records
    flipToNight(state);
    expect(state.activeStreetShop).toBeNull();
    expect(state.streetShopReply).toBeNull();

    settleNight(state, 'success');
    dawn(state);
    expect(state.streetChatDoneToday).toHaveLength(0);
  });

  it('maps backdrop coordinates accurately and triggers all 11 interactive shop props across day, night, and high yin', () => {
    // Round-trip projection check on 1280x800 and 1920x1080
    for (const [w, h] of [
      [1280, 800],
      [1920, 1080],
      [760, 900]
    ]) {
      const [sx, sy] = backdropToScreen(0.205, 0.21, w, h);
      const [bx, by] = screenToBackdrop(sx, sy, w, h);
      expect(bx).toBeCloseTo(0.205, 5);
      expect(by).toBeCloseTo(0.21, 5);
    }

    expect(actionIdToShopFx('craft_std_d1_a')).toBe('craft');
    expect(actionIdToShopFx('peak-trim-lamps')).toBe('candle');
    expect(actionIdToShopFx('incense')).toBe('incense');
    expect(actionIdToShopFx('ward-door')).toBe('door_ward');
    expect(hotspotKeyToProp('lamp')).toBe('candle_lamp');
    expect(hotspotKeyToProp('door')).toBe('doorway');

    const ctrl = createShopInteractController();
    const state = createRun('d1_full');
    const allProps: ShopPropId[] = [
      'lantern_left',
      'lantern_right',
      'window_left',
      'window_right',
      'incense_burner',
      'candle_lamp',
      'paper_horse',
      'paper_doll',
      'lintel_bells',
      'counter_wood',
      'doorway'
    ];

    for (const propId of allProps) {
      const dayRes = ctrl.triggerPropFx(propId, 640, 400, 1280, 800, state, false, 1);
      expect(dayRes.title.length).toBeGreaterThan(0);
      expect(dayRes.whisper.length).toBeGreaterThan(4);
      expect(dayRes.clickCount).toBe(1);

      state.h = 10;
      const nightRes = ctrl.triggerPropFx(propId, 640, 400, 1280, 800, state, true, 6);
      expect(nightRes.title.length).toBeGreaterThan(0);
      expect(nightRes.whisper.length).toBeGreaterThan(4);
      expect(nightRes.clickCount).toBe(2);
      state.h = 3;
    }

    const mod = ctrl.update(0.016, 1.0, 1280, 800, false, true, false);
    expect(mod.candleBoost).toBeGreaterThan(0);
    expect(mod.l1Boost).toBeGreaterThan(0);

    // Night kerosene lamp starts unlit, lights up persistently on click or candle action, and resets on daytime
    const lampCtrl = createShopInteractController();
    expect(lampCtrl.isNightLampLit()).toBe(false);
    const unlitHover = lampCtrl.updatePointer(
      ...backdropToScreen(0.781, 0.75, 1280, 800),
      lampCtrl.hitTestProp(
        backdropToScreen(0.781, 0.75, 1280, 800)[0],
        backdropToScreen(0.781, 0.75, 1280, 800)[1],
        { left: 0, top: 0 } as DOMRect,
        1280,
        800
      ),
      1280,
      800,
      state,
      true,
      1
    );
    expect(unlitHover?.propId).toBe('candle_lamp');
    expect(unlitHover?.label).toBe('点亮柜角煤油灯');

    const igniteRes = lampCtrl.triggerPropFx('candle_lamp', 1000, 600, 1280, 800, state, true, 1);
    expect(igniteRes.whisper).toContain('燃起');
    expect(lampCtrl.isNightLampLit()).toBe(true);
    const litMod = lampCtrl.update(0.3, 1.0, 1280, 800, false, true, false);
    expect(litMod.nightLampLitAlpha).toBeGreaterThan(0.9);

    const litHover = lampCtrl.updatePointer(
      ...backdropToScreen(0.781, 0.75, 1280, 800),
      lampCtrl.hitTestProp(
        backdropToScreen(0.781, 0.75, 1280, 800)[0],
        backdropToScreen(0.781, 0.75, 1280, 800)[1],
        { left: 0, top: 0 } as DOMRect,
        1280,
        800
      ),
      1280,
      800,
      state,
      true,
      1
    );
    expect(litHover?.label).toBe('挑亮煤油灯芯');

    // Returning to day resets nightLampLit so the next night starts ready to light again
    const dayResetMod = lampCtrl.update(0.016, 2.0, 1280, 800, false, false, false);
    expect(lampCtrl.isNightLampLit()).toBe(false);
    expect(dayResetMod.nightLampLitAlpha).toBe(0);

    // Night candle gameplay action also lights the kerosene lamp
    lampCtrl.triggerActionFx('candle', 1280, 800, true);
    expect(lampCtrl.isNightLampLit()).toBe(true);
  });

  it('resolves live weather visuals across D1-D15 and updates street living storefront FX', () => {
    for (const shopId of ALL_SHOP_IDS) {
      const anchor = STREET_STOREFRONTS[shopId];
      expect(anchor).toBeDefined();
      expect(anchor.bx).toBeGreaterThan(0);
      expect(anchor.bx).toBeLessThan(1);
      expect(anchor.lanterns.length).toBeGreaterThan(0);
    }

    const categoriesSeen = new Set<string>();
    const ctrl = createWeatherStreetController();
    ctrl.setHoveredStreetShop('grocery');
    ctrl.triggerStreetEnterFx('grocery');

    for (let d = 1; d <= 15; d++) {
      const w = getWeatherEffect(d);
      const spec = resolveWeatherVisualSpec(w);
      categoriesSeen.add(spec.category);
      const res = ctrl.update(0.016, d * 0.7, 1280, 800, d % 2 === 0, d >= 3 && d % 4 === 0, w, false);
      expect(Number.isFinite(res.weatherLanternSway)).toBe(true);
    }
    expect(categoriesSeen.has('fog')).toBe(true);
    expect(categoriesSeen.has('damp')).toBe(true);
    expect(categoriesSeen.has('omen')).toBe(true);
    expect(categoriesSeen.has('finale')).toBe(true);
  });

  it('shows helper Xiaoshuan and Chen Auntie reactions during settle chores and maps settle shop FX', () => {
    expect(actionIdToShopFx('settle_clean_shop')).toBe('incense');
    expect(actionIdToShopFx('settle_tidy_free')).toBe('doll_rite');
    expect(actionIdToShopFx('settle_hire_helper')).toBe('candle');
    expect(actionIdToShopFx('settle_calm_helper')).toBe('candle');
    expect(actionIdToShopFx('settle_wash_handle')).toBe('bell_ring');
    expect(actionIdToShopFx('settle_plan_rest')).toBe('door_ward');
    expect(actionIdToShopFx('settle_use_card_chen')).toBe('upgrade');

    const st = createRun('d1_full');
    st.day = 2;
    st.m = 80;
    flipToNight(st);
    settleNight(st, 'success');

    // Before picking a chore, settle has no leftover ghost dialogue
    const beforeView = getStageView(st, () => {});
    expect(beforeView.dialogue).toBeUndefined();

    // Hire helper Xiaoshuan -> Xiaoshuan appears with spoken greeting
    const hireMove = beforeView.moves.find((m) => m.id === 'settle_hire_helper');
    expect(hireMove).toBeDefined();
    hireMove!.run();

    const afterHire = getStageView(st, () => {});
    expect(afterHire.dialogue?.characterId).toBe('helper_xiaoshuan');
    expect(afterHire.dialogue?.speaker).toBe('伙计小栓');
    expect(afterHire.dialogue?.playerLine).toBeTruthy();

    // Dawn clears settleReaction cleanly
    dawn(st);
    expect(st.settleReaction).toBeNull();

    // Next night settle: calm Xiaoshuan with hot soup
    st.m = 80;
    st.helper.nerve = 5;
    flipToNight(st);
    settleNight(st, 'success');
    const calmMove = getStageView(st, () => {}).moves.find((m) => m.id === 'settle_calm_helper');
    expect(calmMove).toBeDefined();
    calmMove!.run();
    const afterCalm = getStageView(st, () => {});
    expect(afterCalm.dialogue?.characterId).toBe('helper_xiaoshuan');
    expect(afterCalm.dialogue?.line).toContain('胆气回升');
  });
});
