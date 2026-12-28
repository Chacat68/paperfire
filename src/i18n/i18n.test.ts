import { afterEach, describe, expect, it } from 'vitest';
import { getAlmanacDailyNote } from '../data/almanac';
import { CHARACTER_PROFILES } from '../data/characters';
import { getBodyAnomalyForDay } from '../data/immersion';
import { NIGHT_ORDERS, NIGHT_TRAP_ORDERS, getDayMeta } from '../data/night';
import { ORDER_BY_ID } from '../data/orders';
import { STREET_SHOP_META } from '../data/streetDialogues';
import type { StreetShopId } from '../data/types';
import { createRun, getDayOneGuideTip, getStageView, splitDialogueLine } from '../engine';
import { buildClockView } from '../ui/clock';
import { resolveAmbientScene } from '../ui/soundscape';
import {
  SUPPORTED_LOCALES,
  detectSystemLocale,
  getLocale,
  onLocaleChange,
  resetLocaleForTest,
  setLocalePreference,
  t,
  type UiKey
} from './index';
import {
  localizeAlmanacNote,
  localizeBodyAnomaly,
  localizeCharacter,
  localizeDayMeta,
  localizeDayOrder,
  localizeEndingPresentation,
  localizeNightOrder,
  localizePrologueBeat,
  type EndingOverlayKey
} from './data';
import { enData } from './data/en';
import { jaData } from './data/ja';
import { koData } from './data/ko';
import { zhTWData } from './data/zh-TW';
import { en } from './locales/en';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { zhCN } from './locales/zh-CN';
import { zhTW } from './locales/zh-TW';

const PACKS = { 'zh-CN': zhCN, 'zh-TW': zhTW, en, ja, ko } as const;
const NARRATIVE_PACKS = { 'zh-TW': zhTWData, en: enData, ja: jaData, ko: koData } as const;
const ALL_ENDING_KEYS: EndingOverlayKey[] = [
  'true_ending',
  'street_patron',
  'folklore_warden',
  'steady_foot',
  'barely_open',
  'debt_left',
  'endless_retired',
  'bad_end_trap',
  'bad_end_collapse'
];
const DAY_GATED_SHOP_TOPICS: Array<{ shopId: StreetShopId; topicId: string }> = [
  { shopId: 'grocery', topicId: 'abacus' },
  { shopId: 'clinic', topicId: 'former' },
  { shopId: 'tailor', topicId: 'red_thread' },
  { shopId: 'bookstore', topicId: 'ledger_lore' },
  { shopId: 'alley', topicId: 'camera' }
];

function extractPlaceholders(str: string): string[] {
  return Array.from(str.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (m) => m[1]).sort();
}

describe('i18n core', () => {
  afterEach(() => {
    resetLocaleForTest('zh-CN');
  });

  it('detectSystemLocale matches exact tags, regional variants, priority, and falls back to en', () => {
    expect(detectSystemLocale(['zh-CN'])).toBe('zh-CN');
    expect(detectSystemLocale(['zh-SG'])).toBe('zh-CN');
    expect(detectSystemLocale(['zh-Hans-CN'])).toBe('zh-CN');
    expect(detectSystemLocale(['zh'])).toBe('zh-CN');

    expect(detectSystemLocale(['zh-TW'])).toBe('zh-TW');
    expect(detectSystemLocale(['zh-HK'])).toBe('zh-TW');
    expect(detectSystemLocale(['zh-MO'])).toBe('zh-TW');
    expect(detectSystemLocale(['zh-Hant'])).toBe('zh-TW');
    expect(detectSystemLocale(['zh-Hant-TW'])).toBe('zh-TW');

    expect(detectSystemLocale(['en'])).toBe('en');
    expect(detectSystemLocale(['en-GB'])).toBe('en');
    expect(detectSystemLocale(['en_US'])).toBe('en');

    expect(detectSystemLocale(['ja'])).toBe('ja');
    expect(detectSystemLocale(['ja-JP'])).toBe('ja');

    expect(detectSystemLocale(['ko'])).toBe('ko');
    expect(detectSystemLocale(['ko-KR'])).toBe('ko');

    // Multi-tag priority
    expect(detectSystemLocale(['fr-FR', 'ko-KR', 'en-US'])).toBe('ko');
    expect(detectSystemLocale(['de-DE', 'ja-JP'])).toBe('ja');

    // Unsupported or empty fall back to English
    expect(detectSystemLocale(['fr-FR', 'de-DE'])).toBe('en');
    expect(detectSystemLocale([])).toBe('en');
  });

  it('all 5 locale packs contain every UiKey with non-empty values and matching placeholders', () => {
    const keys = Object.keys(zhCN) as UiKey[];
    expect(keys.length).toBeGreaterThan(200);

    for (const loc of SUPPORTED_LOCALES) {
      const pack = PACKS[loc];
      for (const key of keys) {
        const val = pack[key];
        expect(typeof val, `${loc}.${key} type`).toBe('string');
        expect(val.trim().length, `${loc}.${key} non-empty`).toBeGreaterThan(0);

        const expectedVars = extractPlaceholders(zhCN[key]);
        const actualVars = extractPlaceholders(val);
        expect(actualVars, `${loc}.${key} placeholders`).toEqual(expectedVars);
      }
    }
  });

  it('interpolates parameters and notifies listeners on locale change', () => {
    const seen: string[] = [];
    const off = onLocaleChange((loc) => seen.push(loc));

    setLocalePreference('en', false);
    expect(getLocale()).toBe('en');
    expect(t('hud.ptsGainBanner', { diff: 12 })).toBe('+12 Merit');

    setLocalePreference('ja', false);
    expect(t('hud.ptsGainBanner', { diff: 12 })).toBe('+12 功徳');

    setLocalePreference('ko', false);
    expect(t('hud.ptsGainBanner', { diff: 12 })).toBe('+12 공덕');

    setLocalePreference('zh-TW', false);
    expect(t('hud.ptsGainBanner', { diff: 12 })).toBe('+12 功德');

    off();
    expect(seen).toEqual(['en', 'ja', 'ko', 'zh-TW']);
  });

  it('provides full proofread Day 1/street/ending narrative overlays across zh-TW, en, ja, ko', () => {
    const shopIds = Object.keys(STREET_SHOP_META) as StreetShopId[];
    const sampleEndingParams = {
      day: 10,
      wave: 2,
      score: 180,
      rank: 'Lantern Keeper',
      echoCount: 5,
      tokenCount: 4,
      trapsCount: 3,
      diaryCount: 2,
      diaryTotal: 5
    };
    const fallbackEnding = { seal: 'x', badge: 'b', title: 't', subtitle: 's', story: 'st' };

    for (const loc of ['zh-TW', 'en', 'ja', 'ko'] as const) {
      setLocalePreference(loc, false);
      const data = NARRATIVE_PACKS[loc];

      // All 5 prologue beats
      for (const id of ['beat-1', 'beat-2', 'beat-3', 'beat-4', 'beat-5']) {
        const beat = data.prologueBeats?.[id];
        expect(beat, `${loc} prologue ${id}`).toBeDefined();
        expect(beat!.title.trim().length, `${loc} prologue ${id} title`).toBeGreaterThan(0);
        expect(beat!.lines.length, `${loc} prologue ${id} lines`).toBeGreaterThan(0);
        expect(beat!.panels.length, `${loc} prologue ${id} panels`).toBeGreaterThan(0);
      }

      // Day 1 meta, almanac, anomaly, living orders, night order & trap
      expect(data.dayMeta?.[1]?.title.trim().length, `${loc} dayMeta[1]`).toBeGreaterThan(0);
      expect(data.almanacNotes?.[0]?.ganzhi.trim().length, `${loc} almanacNotes[0]`).toBeGreaterThan(0);
      expect(data.bodyAnomalies?.anom_d1?.title.trim().length, `${loc} anom_d1`).toBeGreaterThan(0);

      for (const orderId of ['d1_chen_white', 'd1_li_house', 'd1_ajie_prop']) {
        const ov = data.dayOrders?.[orderId];
        expect(ov, `${loc} dayOrder ${orderId}`).toBeDefined();
        expect(ov!.storyBeats.length, `${loc} dayOrder ${orderId} beats`).toBeGreaterThan(0);
      }

      expect(data.nightOrders?.n1_alley_sendoff?.title.trim().length, `${loc} n1_alley_sendoff`).toBeGreaterThan(0);
      const trap = data.nightOrders?.trap_d1_niece;
      expect(trap, `${loc} trap_d1_niece`).toBeDefined();
      const trapText = trap!.storyBeats.map((b) => b.line).join(' ');
      expect(trapText, `${loc} trap_d1_niece preserves bold deduction cues`).toMatch(/\*\*[^*]+\*\*/);

      // All 8 street shops with exact 1-to-1 topic IDs
      expect(Object.keys(data.streetShops ?? {}).sort(), `${loc} streetShops`).toEqual([...shopIds].sort());
      for (const shopId of shopIds) {
        const expectedTopics = STREET_SHOP_META[shopId].chatTopics.map((ct) => ct.id).sort();
        const actualTopics = Object.keys(data.streetShops?.[shopId]?.chats ?? {}).sort();
        expect(actualTopics, `${loc} streetShop ${shopId} topic IDs`).toEqual(expectedTopics);
      }

      // Day-gated replyLate topics
      for (const { shopId, topicId } of DAY_GATED_SHOP_TOPICS) {
        const late = data.streetShops?.[shopId]?.chats?.[topicId]?.replyLate;
        expect(late?.line.trim().length, `${loc} ${shopId}.${topicId}.replyLate`).toBeGreaterThan(0);
      }

      // All 9 endings with zero unreplaced placeholders
      for (const kind of ALL_ENDING_KEYS) {
        expect(data.endings?.[kind], `${loc} ending ${kind}`).toBeDefined();
        const locEnd = localizeEndingPresentation(kind, fallbackEnding, sampleEndingParams);
        for (const field of [locEnd.seal, locEnd.badge, locEnd.title, locEnd.subtitle, locEnd.story]) {
          expect(field.trim().length, `${loc} ending ${kind} non-empty`).toBeGreaterThan(0);
          expect(field, `${loc} ending ${kind} no unreplaced placeholder`).not.toMatch(/\{[a-zA-Z0-9_]+\}/);
        }
      }

      // Untranslated Day 2 order still falls back smoothly to source Chinese
      const d2Order = localizeDayOrder(ORDER_BY_ID.d2_zhang_horse);
      expect(d2Order.title, `${loc} fallback d2_zhang_horse`).toBe(ORDER_BY_ID.d2_zhang_horse.title);
    }

    // Specific spot checks for proofread English wording & clue parity
    setLocalePreference('en', false);
    expect(localizeDayMeta(1, getDayMeta(1)).title).toBe('Grand Opening');
    expect(localizeDayMeta(1, getDayMeta(1)).weather).toBe('Thick Mist');
    expect(localizeAlmanacNote(1, getAlmanacDailyNote(1)).ganzhi).toContain('Yihai');
    expect(localizeDayOrder(ORDER_BY_ID.d1_chen_white).title).toContain('Funeral Baskets');
    expect(localizeDayOrder(ORDER_BY_ID.d1_chen_white).storyBeats[0].speaker).toBe('Auntie Chen');
    expect(localizeNightOrder(NIGHT_ORDERS.n1_alley_sendoff).title).toContain('Paper Horse');
    expect(localizeNightOrder(NIGHT_TRAP_ORDERS.trap_d1_niece).trapKillTitle).toContain('Lured');
    expect(localizeBodyAnomaly(getBodyAnomalyForDay(1)!).title).toBe('Fading Taste');
    expect(localizeCharacter(CHARACTER_PROFILES.chen_auntie).name).toBe('Auntie Chen');
    expect(
      localizePrologueBeat({
        id: 'beat-1',
        chapter: '序幕 · 其一',
        title: '凌晨两点半',
        speaker: '旁白',
        lines: ['中文'],
        buttonText: '继续',
        panels: [{ text: '中文' }, { text: '中文' }],
        comicSfx: [{ text: '滋啦' }, { text: '沙沙' }]
      }).title
    ).toContain('Remnant Memory Awakens');

    // Guard zh-TW narrative pack against accidental simplified-only strings
    const zhTwBlob = JSON.stringify(zhTWData);
    for (const simplified of ['扎铺', '柜台', '伙计', '阴气', '诡异']) {
      expect(zhTwBlob, `zh-TW should not contain simplified "${simplified}"`).not.toContain(simplified);
    }
  });

  it('renders Day 1 core views, clock, tutorial, ambient label, and Latin line wrapping in English', () => {
    setLocalePreference('en', false);

    const state = createRun('d1_full');
    expect(state.message).toContain('[Aqi]');

    const tip = getDayOneGuideTip(state);
    expect(tip?.badge).toContain('Guide');
    expect(tip?.text).toContain('Cash & Merit');

    const clock = buildClockView(state, false);
    expect(clock.periodText).toContain('Day ·');
    expect(clock.shortCountdownLabel).toBe('To Dusk');

    const amb = resolveAmbientScene(state, false);
    expect(amb.label).toContain('Guqin');

    const view = getStageView(state, () => {});
    expect(view.title).toContain('Counter');
    const chenCard = view.moves.find((m) => m.id === 'pick_d1_chen_white');
    expect(chenCard?.title).toContain('Funeral Baskets');

    const longLine =
      '"At two thirty in the morning, the progress bar froze firmly at ninety-nine percent, thunder died abruptly outside, and every white bulb went dark with a quiet click."';
    const chunks = splitDialogueLine(longLine);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      // Must preserve balanced quotes and never split inside words like "ninety-nine"
      expect(c.startsWith('"') && c.endsWith('"')).toBe(true);
      expect(c.includes('ning ')).toBe(false);
    }
  });
});
