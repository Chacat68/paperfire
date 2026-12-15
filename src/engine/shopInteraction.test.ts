import { describe, expect, it } from 'vitest';
import { CHARACTER_PROFILES } from '../data/characters';
import { getPortraitForCharacter } from '../data/portraits';
import { STREET_SHOP_META } from '../data/streetDialogues';
import type { StreetShopId } from '../data/types';
import type { GuestVariant } from '../scene/comic2d/characters';
import {
  actionIdToShopFx,
  backdropToScreen,
  createShopInteractController,
  hotspotKeyToProp,
  screenToBackdrop,
  type ShopPropId
} from '../scene/shopInteractFx';
import {
  createRun,
  dawn,
  flipToNight,
  getStageView,
  leaveStreetShop,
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
      expect(portrait?.src).toMatch(/^\.\/portraits\/.+\.jpg$/);
      expect(meta.chatTopics).toHaveLength(2);
    }
  });

  it('opens a street shop booth, supports zero-cost two-way chat, trade reaction, and farewell exit', () => {
    const state = createRun('d1_full');
    state.dayTab = 'street';
    const apBefore = state.ap;
    const cashBefore = state.m;

    openStreetShop(state, 'grocery');
    expect(state.activeStreetShop).toBe('grocery');
    expect(state.metCharacterIds).toContain('grocer_zhou');

    const greetView = getStageView(state, () => {});
    expect(greetView.title).toContain('镇集杂货铺');
    expect(greetView.dialogue?.characterId).toBe('grocer_zhou');
    expect(greetView.dialogue?.speaker).toBe('杂货铺周掌柜');
    expect(greetView.dialogue?.line.length).toBeGreaterThan(5);
    expect(greetView.moves.some((m) => m.id === 'supply_small')).toBe(true);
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

    // Execute trade inside booth -> shopkeeper stays and replies in character
    const buyMove = chatView.moves.find((m) => m.id === 'supply_small');
    expect(buyMove).toBeDefined();
    buyMove!.run();
    expect(state.activeStreetShop).toBe('grocery');
    expect(state.m).toBe(cashBefore - 10);
    expect(state.streetShopReply?.topicId).toBe('supply_small');
    expect(state.streetShopReply?.playerLine).toBeTruthy();

    // Exit booth -> farewell message and street overview restored
    leaveStreetShop(state);
    expect(state.activeStreetShop).toBeNull();
    expect(state.streetShopReply).toBeNull();
    expect(state.message).toContain('周掌柜');
    const overview = getStageView(state, () => {});
    expect(overview.moves.some((m) => m.id === 'inquire_liu')).toBe(true);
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

      state.h = 10;
      const nightRes = ctrl.triggerPropFx(propId, 640, 400, 1280, 800, state, true, 6);
      expect(nightRes.title.length).toBeGreaterThan(0);
      expect(nightRes.whisper.length).toBeGreaterThan(4);
      state.h = 3;
    }

    const mod = ctrl.update(0.016, 1.0, 1280, 800, false, true, false);
    expect(mod.candleBoost).toBeGreaterThan(0);
    expect(mod.l1Boost).toBeGreaterThan(0);
  });
});
