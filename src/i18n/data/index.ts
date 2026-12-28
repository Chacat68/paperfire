import type {
  CharacterProfile,
  DayOrderDef,
  InspectionToolDef,
  NightOrderDef,
  ShopUpgradeId,
  SystemLevelDef
} from '../../data/types';
import type { ShopPropId } from '../../data/shopProps';
import type { AlmanacDayNote } from '../../data/almanac';
import type { BodyAnomalyBeat } from '../../data/immersion';
import type { ScenarioDef } from '../../data/scenarios';
import type { StreetSupplyDef } from '../../data/street';
import type { ShopUpgradeDef, SystemSupplyDef } from '../../data/systemShop';
import { getLocale, type Locale } from '../index';
import { enData } from './en';
import { jaData } from './ja';
import { koData } from './ko';
import { zhTWData } from './zh-TW';
import type {
  AqiPersonalityOverlay,
  EndingOverlay,
  EndingOverlayKey,
  NarrativeOverlay,
  PrologueBeatOverlay,
  ShopPropOverlay,
  StreetShopOverlay
} from './types';

export type {
  AqiPersonalityOverlay,
  EndingOverlay,
  EndingOverlayKey,
  NarrativeOverlay,
  PrologueBeatOverlay,
  ShopPropOverlay,
  StreetShopOverlay
};

const DATA_OVERLAYS: Partial<Record<Locale, NarrativeOverlay>> = {
  'zh-TW': zhTWData,
  en: enData,
  ja: jaData,
  ko: koData
};

function currentOverlay(): NarrativeOverlay | null {
  const loc = getLocale();
  if (loc === 'zh-CN') return null;
  return DATA_OVERLAYS[loc] ?? null;
}

export function localizePrologueBeat<T extends {
  id: string;
  chapter: string;
  title: string;
  speaker: string;
  lines: string[];
  buttonText: string;
  panels: Array<{ speaker?: string; leadText?: string; text: string }>;
  comicSfx: Array<{ text: string }>;
}>(beat: T): T {
  const ov = currentOverlay()?.prologueBeats?.[beat.id];
  if (!ov) return beat;
  return {
    ...beat,
    chapter: ov.chapter,
    title: ov.title,
    speaker: ov.speaker,
    lines: ov.lines,
    buttonText: ov.buttonText,
    panels: beat.panels.map((p, i) => {
      const po = ov.panels[i];
      if (!po) return p;
      return {
        ...p,
        speaker: po.speaker ?? p.speaker,
        leadText: po.leadText ?? p.leadText,
        text: po.text
      };
    }),
    comicSfx: beat.comicSfx.map((s, i) => ({
      ...s,
      text: ov.comicSfx[i] ?? s.text
    }))
  };
}

export function localizeDayMeta<
  T extends { title: string; weather: string; yiDay: string; yiNight: string; dayLine: string; nightLine: string }
>(day: number, meta: T): T {
  const ov = currentOverlay()?.dayMeta?.[day];
  if (!ov) return meta;
  return { ...meta, ...ov };
}

export function localizeAlmanacNote(day: number, note: AlmanacDayNote): AlmanacDayNote {
  const idx = Math.max(0, day - 1);
  const ov = currentOverlay()?.almanacNotes?.[idx];
  if (!ov) return note;
  return { ...note, ...ov };
}

export function localizeDayOrder(order: DayOrderDef): DayOrderDef {
  const ov = currentOverlay()?.dayOrders?.[order.id];
  if (!ov) return order;
  return {
    ...order,
    client: ov.client,
    title: ov.title,
    summary: ov.summary,
    hassleNote: ov.hassleNote,
    lightTaboo: ov.lightTaboo ?? order.lightTaboo,
    storyBeats: ov.storyBeats
  };
}

export function localizeNightOrder(order: NightOrderDef): NightOrderDef {
  const ov = currentOverlay()?.nightOrders?.[order.id];
  if (!ov) return order;
  return {
    ...order,
    client: ov.client,
    title: ov.title,
    boardTitle: ov.boardTitle,
    boardDesc: ov.boardDesc,
    siteTitle: ov.siteTitle,
    siteDesc: ov.siteDesc,
    siteIntro: ov.siteIntro,
    taboo: ov.taboo,
    storyBeats: ov.storyBeats,
    intelHintUnverified: ov.intelHintUnverified ?? order.intelHintUnverified,
    intelHintVerified: ov.intelHintVerified ?? order.intelHintVerified,
    steps: ov.steps ?? order.steps,
    failNote: ov.failNote ?? order.failNote,
    trapClueHint: ov.trapClueHint ?? order.trapClueHint,
    trapKillTitle: ov.trapKillTitle ?? order.trapKillTitle,
    trapKillNarrative: ov.trapKillNarrative ?? order.trapKillNarrative,
    trapExposeText: ov.trapExposeText ?? order.trapExposeText
  };
}

export function localizeCharacter(profile: CharacterProfile): CharacterProfile {
  const ov = currentOverlay()?.characters?.[profile.id];
  if (!ov) return profile;
  return {
    ...profile,
    name: ov.name,
    title: ov.title,
    traits: ov.traits,
    bubbleIdentity: ov.bubbleIdentity,
    bubbleTraits: ov.bubbleTraits,
    appearance: ov.appearance ?? profile.appearance,
    bio: ov.bio ?? profile.bio,
    background: ov.background ?? profile.background,
    rumor: ov.rumor ?? profile.rumor,
    ruleOrHabit: ov.ruleOrHabit ?? profile.ruleOrHabit,
    quote: ov.quote ?? profile.quote
  };
}

export function localizeBodyAnomaly(beat: BodyAnomalyBeat): BodyAnomalyBeat {
  const ov = currentOverlay()?.bodyAnomalies?.[beat.id];
  if (!ov) return beat;
  return { ...beat, ...ov };
}

export function localizeStreetSupply(def: StreetSupplyDef): StreetSupplyDef {
  const ov = currentOverlay()?.streetSupplies?.[def.id];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function getStreetShopOverlay(shopId: string): StreetShopOverlay | null {
  return currentOverlay()?.streetShops?.[shopId] ?? null;
}

export function localizeSystemSupply(def: SystemSupplyDef): SystemSupplyDef {
  const ov = currentOverlay()?.systemSupplies?.[def.id];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function localizeShopUpgrade(def: ShopUpgradeDef): ShopUpgradeDef {
  const ov = currentOverlay()?.shopUpgrades?.[def.id as ShopUpgradeId];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function localizeInspectionTool(def: InspectionToolDef): InspectionToolDef {
  const ov = currentOverlay()?.inspectionTools?.[def.id];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function localizeSystemLevel(def: SystemLevelDef): SystemLevelDef {
  const ov = currentOverlay()?.systemLevels?.[def.level];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function localizeScenario(def: ScenarioDef): ScenarioDef {
  const ov = currentOverlay()?.scenarios?.[def.id];
  if (!ov) return def;
  return { ...def, ...ov };
}

export function getShopPropOverlay(id: ShopPropId): ShopPropOverlay | null {
  return currentOverlay()?.shopProps?.[id] ?? null;
}

export function localizeAqiPersonality(stage: number): AqiPersonalityOverlay | null {
  return currentOverlay()?.aqiPersonality?.[stage] ?? null;
}

export function localizeDailyQuestTitle(kind: string, fallback: string): string {
  return currentOverlay()?.dailyQuestKinds?.[kind] ?? fallback;
}

function interpolateOverlay(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const val = params[name];
    return val !== undefined ? String(val) : match;
  });
}

export function localizeEndingPresentation<
  T extends { seal: string; badge: string; title: string; subtitle: string; story: string }
>(kind: EndingOverlayKey, fallback: T, params?: Record<string, string | number>): T {
  const ov = currentOverlay()?.endings?.[kind];
  if (!ov) return fallback;
  return {
    ...fallback,
    seal: ov.seal,
    badge: interpolateOverlay(ov.badge, params),
    title: interpolateOverlay(ov.title, params),
    subtitle: interpolateOverlay(ov.subtitle, params),
    story: interpolateOverlay(ov.story, params)
  };
}
