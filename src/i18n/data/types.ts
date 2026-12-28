import type { DialogueBeat, ShopUpgradeId, SystemLevelId } from '../../data/types';
import type { ShopPropId } from '../../data/shopProps';

export interface PrologueBeatOverlay {
  chapter: string;
  title: string;
  speaker: string;
  lines: string[];
  buttonText: string;
  panels: Array<{
    speaker?: string;
    leadText?: string;
    text: string;
  }>;
  comicSfx: string[];
}

export interface DayMetaOverlay {
  title: string;
  weather: string;
  yiDay: string;
  yiNight: string;
  dayLine: string;
  nightLine: string;
}

export interface AlmanacNoteOverlay {
  ganzhi: string;
  yi: string;
  ji: string;
  proverb: string;
}

export interface DayOrderOverlay {
  client: string;
  title: string;
  summary: string;
  hassleNote: string;
  lightTaboo?: string;
  storyBeats: DialogueBeat[];
}

export interface NightOrderOverlay {
  client: string;
  title: string;
  boardTitle: string;
  boardDesc: string;
  siteTitle: string;
  siteDesc: string;
  siteIntro: string;
  taboo: string;
  storyBeats: DialogueBeat[];
  intelHintUnverified?: string;
  intelHintVerified?: string;
  steps?: Array<{ key: string; label: string }>;
  failNote?: string;
  trapClueHint?: string;
  trapKillTitle?: string;
  trapKillNarrative?: string;
  trapExposeText?: string;
}

export interface CharacterOverlay {
  name: string;
  title: string;
  traits: string[];
  bubbleIdentity: string;
  bubbleTraits: string[];
  appearance?: string;
  bio?: string;
  background?: string;
  rumor?: string;
  ruleOrHabit?: string;
  quote?: string;
}

export interface StreetSupplyOverlay {
  vendor: string;
  title: string;
  detail: string;
}

export type EndingOverlayKey =
  | 'true_ending'
  | 'street_patron'
  | 'folklore_warden'
  | 'steady_foot'
  | 'barely_open'
  | 'debt_left'
  | 'endless_retired'
  | 'bad_end_trap'
  | 'bad_end_collapse';

export interface EndingOverlay {
  seal: string;
  badge: string;
  title: string;
  subtitle: string;
  story: string;
}

export interface StreetShopOverlay {
  shopName: string;
  speaker: string;
  roleTag: string;
  farewell: string;
  greetDefault: { cue: string; line: string };
  greetLowPaper?: { cue: string; line: string };
  greetHighYin?: { cue: string; line: string };
  chats: Record<
    string,
    {
      buttonTitle: string;
      buttonDetail: string;
      playerLine: string;
      reply: { cue: string; line: string };
      replyLate?: { cue: string; line: string };
    }
  >;
}

export interface BodyAnomalyOverlay {
  title: string;
  whisper: string;
}

export interface SystemSupplyOverlay {
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
}

export interface ShopUpgradeOverlay {
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
}

export interface InspectionToolOverlay {
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
}

export interface SystemLevelOverlay {
  title: string;
  summary: string;
  facadeTitle: string;
  facadeNote: string;
  unlocks: string[];
}

export interface ScenarioOverlay {
  title: string;
  detail: string;
}

export interface ShopPropOverlay {
  labelDay: string;
  labelNight: string;
  titleDay: string;
  titleNight: string;
  whisperDay: string[];
  whisperNight: string[];
  banterDay?: string[];
  banterNight?: string[];
}

export interface AqiPersonalityOverlay {
  label: string;
  mascotWhisper: string;
  panelBroadcast: string;
}

export interface NarrativeOverlay {
  prologueBeats?: Record<string, PrologueBeatOverlay>;
  dayMeta?: Record<number, DayMetaOverlay>;
  almanacNotes?: Record<number, AlmanacNoteOverlay>;
  dayOrders?: Record<string, DayOrderOverlay>;
  nightOrders?: Record<string, NightOrderOverlay>;
  characters?: Record<string, CharacterOverlay>;
  streetSupplies?: Record<string, StreetSupplyOverlay>;
  streetShops?: Record<string, StreetShopOverlay>;
  bodyAnomalies?: Record<string, BodyAnomalyOverlay>;
  systemSupplies?: Record<string, SystemSupplyOverlay>;
  shopUpgrades?: Partial<Record<ShopUpgradeId, ShopUpgradeOverlay>>;
  inspectionTools?: Record<string, InspectionToolOverlay>;
  systemLevels?: Partial<Record<SystemLevelId, SystemLevelOverlay>>;
  scenarios?: Record<string, ScenarioOverlay>;
  shopProps?: Partial<Record<ShopPropId, ShopPropOverlay>>;
  aqiPersonality?: Record<number, AqiPersonalityOverlay>;
  dailyQuestKinds?: Record<string, string>;
  endings?: Partial<Record<EndingOverlayKey, EndingOverlay>>;
}
