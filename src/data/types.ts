export type Phase = 'day' | 'board' | 'site' | 'settle' | 'end' | 'bad_end';
export type RunDifficulty = 'normal' | 'strict';
export type EndlessEdictId =
  | 'fog_clock'
  | 'heavy_omen'
  | 'double_trap'
  | 'damp_paper'
  | 'hungry_yin'
  | 'sealed_tongue';
export type EndlessBlessingId =
  | 'blessing_ember_lantern'
  | 'blessing_cinnabar_hand'
  | 'blessing_ward_craft'
  | 'blessing_iron_nerve'
  | 'blessing_spirit_well'
  | 'blessing_eye_of_yin'
  | 'blessing_merit_bell'
  | 'blessing_blood_pact';
export type DayTab = 'orders' | 'street';
export type StreetZone = 'front' | 'back';
export type StreetSpotKey =
  | 'grocery'
  | 'clinic'
  | 'tailor'
  | 'teahouse'
  | 'bookstore'
  | 'shrine'
  | 'alley';
export type StreetShopId =
  | 'grocery'
  | 'clinic'
  | 'tailor'
  | 'incense'
  | 'teahouse'
  | 'bookstore'
  | 'shrine'
  | 'alley';
export type DialogueMood = 'warm' | 'pleased' | 'wary' | 'eerie';

export interface StreetShopReplyState {
  shopId: StreetShopId;
  topicId: string;
  playerLine?: string;
  cue: string;
  line: string;
  mood: DialogueMood;
  eerie?: boolean;
  seq: number;
}

export interface SettleReactionState {
  choreId: string;
  characterId: string;
  speaker: string;
  roleTag: string;
  playerLine?: string;
  cue: string;
  line: string;
  mood: DialogueMood;
  eerie?: boolean;
  seq: number;
}
export type CraftMode = 'standard' | 'rush' | 'fine' | 'proxy' | 'ritual';
export type NightOutcome = 'success' | 'failed' | 'refused' | 'pressed' | 'fled' | 'rested' | 'quiet';
export type NightAtmosphereKind = 'quiet' | 'single' | 'mixed' | 'scheduled';

export interface ActiveDayOrder {
  orderId: string;
  acceptedDay: number;
  deadlineDay: number;
  extended?: boolean;
}

export interface PendingNightOrder {
  orderId: string;
  acceptedDay: number;
  deadlineDay: number;
}

export interface NightRandomEvent {
  id: string;
  title: string;
  detail: string;
  kind: 'quiet' | 'boon' | 'omen';
}
export type ScenarioId =
  | 'd1_full'
  | 'd2_story'
  | 'd3_compare'
  | 'd3_tight'
  | 'd4_empty'
  | 'd5_pressure'
  | 'd6_peak'
  | 'd8_viral'
  | 'd10_temple'
  | 'd15_final'
  | 'd16_endless';

export type ShopUpgradeId =
  | 'copper_bell'
  | 'jade_censer'
  | 'iron_bolt'
  | 'tall_cabinet'
  | 'cinnabar_inkstone'
  | 'beam_plaque';
export type InspectionToolId = 'red_thread' | 'bronze_mirror';
export type FavorCardId = 'card_liu' | 'card_chen' | 'card_boy';
export type SkillBranchId = 'craft' | 'sight' | 'ward';
export type SkillId =
  | 'craft_nimble'
  | 'craft_trim'
  | 'craft_master'
  | 'craft_soul'
  | 'sight_echo'
  | 'sight_omen'
  | 'sight_eye'
  | 'sight_truth'
  | 'ward_flame'
  | 'ward_heart'
  | 'ward_decree'
  | 'ward_seal';

export type SystemLevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface SystemLevelDef {
  level: SystemLevelId;
  seal: string;
  title: string;
  minExp: number;
  summary: string;
  facadeTitle: string;
  facadeNote: string;
  unlocks: string[];
}

export interface SkillDef {
  id: SkillId;
  branch: SkillBranchId;
  tier: 1 | 2 | 3 | 4;
  minLevel: SystemLevelId;
  name: string;
  costPts: number;
  prereq?: SkillId;
  tag: string;
  summary: string;
  effects: string[];
  hookNote: string;
}

export type DayGuestArt =
  | 'chen_auntie'
  | 'merchant_woman'
  | 'doctor_lin'
  | 'elder_scholar'
  | 'wu_day'
  | 'ajie_day'
  | 'boatman_day'
  | 'day_villager';

export type EerieGuestArt =
  | 'paper_boy'
  | 'lantern_child'
  | 'masked_wu'
  | 'ajie_night'
  | 'umbrella'
  | 'ferry_ghost'
  | 'old_accountant'
  | 'paper_bride'
  | 'mirror_guest'
  | 'tailor_ghost'
  | 'ash_collector'
  | 'temple_deity'
  | 'opera_ghost'
  | 'night_auntie'
  | 'zodiac_goat'
  | 'midnight_courier'
  | 'smiling_surgeon'
  | 'crimson_senior'
  | 'zuowang_jester'
  | 'puppet_twins'
  | 'drowned_student';

export type GuestVariant = DayGuestArt | EerieGuestArt | 'wu_night';

export type CharacterCamp = 'resident' | 'living' | 'eerie' | 'trap';

export interface CharacterDossier {
  appearance: string;
  /** Signature line or verbal tic shown as epigraph in roster dossier */
  quote?: string;
  bio: string;
  /** Deeper personal history & web of ties to Yongan Town / former shopkeeper */
  background?: string;
  /** Street gossip or former-owner ledger margin note */
  rumor?: string;
  ruleOrHabit: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  camp: CharacterCamp;
  art: DayGuestArt | EerieGuestArt;
  sealChar: string;
  firstDay: number;
  appearance?: string;
  traits: string[];
  quote?: string;
  bio?: string;
  background?: string;
  rumor?: string;
  ruleOrHabit?: string;
  /** Non-spoiling short identity shown inside live speech bubble */
  bubbleIdentity: string;
  /** Non-spoiling visual/behavioral clues shown inside live speech bubble */
  bubbleTraits: string[];
}

export type FullCharacterProfile = CharacterProfile & CharacterDossier;

export interface DialogueBeat {
  speaker: string;
  cue: string;
  line: string;
}

export interface DayOrderDef {
  id: string;
  dayMin: number;
  dayMax: number;
  fixedDay?: number;
  client: string;
  characterId?: string;
  title: string;
  summary: string;
  guestArt: DayGuestArt;
  hassleNote?: string;
  storyBeats: DialogueBeat[];
  payBase: number;
  apCost: number;
  needS: number;
  /** 挑剔活人主顾可接受的铺面阴气上限（超过则心虚不敢接货） */
  maxH?: number;
  /** 任务工期（天数，1 = 当日内，2 = 次日落锁前，3 = 三日内） */
  dueDays?: number;
  tyReward: number;
  ptsReward?: number;
  dayToNight?: {
    deposit: number;
    nightOrderId: string;
    warning: string;
  };
  lightTaboo?: string;
  reliefOnly?: boolean;
  priority?: number;
}

export interface SiteStepDef {
  key: string;
  label: string;
}

export interface NightOrderDef {
  id: string;
  day: number;
  client: string;
  characterId?: string;
  title: string;
  boardTitle: string;
  boardDesc: string;
  siteTitle: string;
  siteDesc: string;
  siteIntro: string;
  taboo: string;
  pay: number;
  ptsReward: number;
  risk: number;
  turns: number;
  /** 夜单宽限晚数（1 = 今夜即办，2 = 可先接下改至次夜履约） */
  dueDays?: number;
  peak?: boolean;
  specialViral?: boolean;
  watched?: boolean;
  promisedKey?: 'wu_d2';
  guestArt: EerieGuestArt;
  storyBeats: DialogueBeat[];
  isTrap?: boolean;
  trapClueHint?: string;
  trapKillTitle?: string;
  trapKillNarrative?: string;
  trapExposeText?: string;
  inspection?: {
    redThread?: string;
    bronzeMirror?: string;
  };
  intelHintUnverified: string;
  intelHintVerified: string;
  steps: SiteStepDef[];
  tokenReward?: {
    id: string;
    name: string;
    desc: string;
  };
  favorCardReward?: FavorCardId;
  failNote: string;
  aftermathFlag?: 'audit' | 'rumor' | 'watched_debt';
}

export type CardIconKind =
  | 'lantern'
  | 'horse'
  | 'charm'
  | 'plaque'
  | 'doll'
  | 'umbrella'
  | 'ledger'
  | 'bride'
  | 'mirror'
  | 'deity'
  | 'opera'
  | 'supply'
  | 'clinic'
  | 'tailor'
  | 'scissors'
  | 'rumor'
  | 'broom'
  | 'helper'
  | 'wash'
  | 'rest'
  | 'teahouse'
  | 'bookstore'
  | 'shrine';

export interface ActionCardStat {
  label: string;
  value: string;
  tone?: 'cost' | 'gain' | 'pts' | 'warn';
}

export interface ActionCardTimeMeta {
  text: string;
  tone?: 'time' | 'pts' | 'warn';
}

export interface ActionCardMeta {
  kind: 'day_order' | 'night_order' | 'street_spot' | 'shop_chore';
  tag: string;
  client: string;
  icon: CardIconKind;
  timeMeta?: ActionCardTimeMeta[];
  stats: ActionCardStat[];
  statusStamp?: string;
}

export interface ActionOption {
  id: string;
  title: string;
  detail: string;
  primary?: boolean;
  skill?: boolean;
  visited?: boolean;
  danger?: string;
  reason?: string;
  badge?: string;
  presentation?: 'card' | 'control';
  card?: ActionCardMeta;
  run: () => void;
}

export interface ActiveToken {
  id: string;
  name: string;
  desc: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  detail: string;
  rewardPts: number;
  kind: 'day_order' | 'night_success' | 'keep_yin';
  done: boolean;
  claimed: boolean;
}

export interface HelperState {
  hired: boolean;
  name: string;
  nerve: number;
}

export type VisitResultKind =
  | 'completed_standard'
  | 'completed_rush'
  | 'completed_fine'
  | 'completed_ritual'
  | 'completed_proxy'
  | 'night_success'
  | 'night_pressed'
  | 'night_failed'
  | 'night_fled'
  | 'night_refused'
  | 'trap_exposed'
  | 'trap_survived'
  | 'trap_killed';

export interface VisitRecord {
  id: string;
  day: number;
  period: 'day' | 'night';
  characterId: string;
  guestName: string;
  orderId: string;
  orderTitle: string;
  kind: 'living' | 'eerie' | 'trap';
  result: VisitResultKind;
  cashDelta: number;
  ptsDelta: number;
  note: string;
}

export interface TownIntelProse {
  summary: string;
  body: string;
  tip: string;
}

export interface TownIntelDoc {
  id: string;
  code: string;
  title: string;
  category: string;
  costPts: number;
  minDay: number;
  minLevel: SystemLevelId;
  summary?: string;
  body?: string;
  tip?: string;
}

export type FullTownIntelDoc = TownIntelDoc & TownIntelProse;

export interface DiaryPageProse {
  unlockHint: string;
  body: string;
  secretNote: string;
}

export interface DiaryPageDef {
  id: string;
  code: string;
  stage: 1 | 2 | 3 | 4;
  title: string;
  costPts: number;
  minDay: number;
  minLevel: SystemLevelId;
  prereqId?: string;
  unlockHint?: string;
  body?: string;
  secretNote?: string;
}

export type FullDiaryPageDef = DiaryPageDef & DiaryPageProse;

export interface ShopRuleDef {
  id: string;
  num: string;
  title: string;
  minDay: number;
  minLevel: SystemLevelId;
  rule: string;
  warning: string;
}

export interface InspectionToolDef {
  id: InspectionToolId;
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
  costPts: number;
  costM: number;
  minDay: number;
  minLevel: SystemLevelId;
}

export interface GameState {
  day: number;
  maxDay: number;
  difficulty?: RunDifficulty;
  inheritedTokenId?: string;
  endless?: boolean;
  endlessWave?: number;
  endlessEdicts?: EndlessEdictId[];
  endlessBlessings?: EndlessBlessingId[];
  pendingEndlessBlessingChoices?: EndlessBlessingId[];
  endlessScore?: number;
  endlessRetired?: boolean;
  phase: Phase;
  phaseRemainingSec: number;
  dayTab: DayTab;
  selectedOrderId: string | null;
  selectedNightOrderId: string | null;
  dialogueStep: number;
  listenedOrderIds: string[];

  // 核心经营与生存资源
  ap: number;
  apMax: number;
  m: number; // 现金
  s: number; // 纸料
  h: number; // 阴气
  f: number; // 人情
  ty: number; // 镇民信任
  tn: number; // 夜口碑

  // 穿越系统与生存物资（P0）
  pts: number; // 阿契奖励「功德」
  sysExpBonus?: number; // 通过凝火升阶注入的额外系统历练
  ration: number; // 生存口粮（每日过夜消耗 1）
  starveStreak: number; // 连续断供天数
  introSeen: boolean;
  dailyQuests: DailyQuest[];

  // 铺面升级、伙计胆量与具名人情卡（P2）
  upgrades: ShopUpgradeId[];
  helper: HelperState;
  favorCards: FavorCardId[];
  uneasy: boolean;
  uneasyCleanDays: number;
  /** 本夜顶格失守前若已身负「不对劲」，次晨触发二次顶格崩盘坏结局 */
  peakCrashPending?: boolean;

  // 当日经营状态
  todayOrders: string[];
  completedOrders: string[];
  /** 已接下但暂缓至后续数日交付的跨日活人待办单 */
  activeDayOrders?: ActiveDayOrder[];
  /** 今日明确婉拒不接的活人委托 */
  declinedDayOrderIds?: string[];
  recentDayOrderIds?: string[];
  completedDayHistory?: Record<string, number>;
  todayNightOrders: string[];
  rejectedNightOrderIds: string[];
  /** 已接下暂缓至后续夜履约的跨日夜账待办单 */
  pendingNightOrders?: PendingNightOrder[];
  /** 今夜随机格局（静夜 / 单客 / 多客 / 主线大夜）与随机子夜事件 */
  nightAtmosphere?: NightAtmosphereKind;
  tonightEvent?: NightRandomEvent | null;
  usedProxyToday: boolean;
  streetSupplyUses: number;
  streetIntelUses: number;
  incenseDealToday?: boolean;
  incenseRivalGrudge?: boolean;
  washedHandleThisRun: boolean;
  tutorialDismissed?: boolean;

  // 剧情/承诺/准备/道具/余波状态
  promiseWu: boolean;
  deposit: number;
  informedDays: number[];
  items: {
    strip: number; // 窄纸带（D3 封灯并安座）
    talisman: number; // 安神纸符（夜履约局面 -2）
    wardDoll: number; // 护身替纸人（系统兑换：夜履约局面 -3 / 失败替劫保底）
    extraTurnCharm?: number; // 镇煞延更符（无尽专属：夜履约回合 +1 且局面 -1）
  };
  tokens: ActiveToken[];
  audit: boolean;
  rumor: boolean;
  watchedTonight: boolean;
  reliefEligible: boolean;
  reliefDone: boolean;
  calmDone: boolean;
  restTonight: boolean;
  restNextNight: boolean;
  settleChoreDone: boolean;
  settleChosenId: string | null;
  settleReaction?: SettleReactionState | null;
  handle: number;
  d6Previewed: boolean;

  // 夜履约现场状态
  activeNightOrderId: string | null;
  turns: number;
  threat: number;
  steps: string[];
  outcomes: Record<number, NightOutcome>;
  nightOrderHistory?: Record<number, string>;
  metaRecordedEnd?: boolean;
  lastSettleSummary: string;
  badEndReason: string;
  lastDaySnapshot: string | null;
  metCharacterIds?: string[];
  visitRecords?: VisitRecord[];
  scannedTrapDays?: number[];
  forecastDays?: number[];
  unlockedIntelIds?: string[];
  diaryPageIds?: string[];
  unlockedTools?: InspectionToolId[];
  inspectedNightOrderIds?: Record<string, InspectionToolId[]>;
  nightToolUsesToday?: number;
  claimedCodexMilestones?: string[];
  learnedSkills?: SkillId[];
  skillUsesTonight?: string[];
  craftOrderCounter?: number;
  streetZone?: StreetZone;
  activeStreetShop?: StreetShopId | null;
  streetShopReply?: StreetShopReplyState | null;
  streetChatDoneToday?: string[];
  streetVisitedToday?: string[];
  bookstoreVisitsTotal?: number;
  triggeredEchoIds?: string[];
  finalAuditDone?: boolean;
  chosenEndingId?: 'true_ending' | 'street_patron' | 'folklore_warden' | 'steady_foot' | 'barely_open' | 'debt_left';
  seenAnomalyDays?: number[];
  /** 今夜已进入现场并结算的真实夜单 ID 列表（最多 2 单） */
  completedNightOrderIdsTonight?: string[];
  /** 第一单绕开吴支书承诺或被盯大单时挂起的临时罚项（第二单补完则撤销） */
  wuBreachProvisionalTonight?: boolean;
  watchedBreachProvisionalTonight?: boolean;
  /** 防止同夜连办两单重复叠加 uneasyCleanDays */
  uneasyCleanCountedTonight?: boolean;
  log: string[];
  message: string;
}

export interface StageDialogueView {
  speaker: string;
  roleTag: string;
  identity?: string;
  traits?: string[];
  characterId?: string;
  cue: string;
  line: string;
  playerLine?: string;
  mood?: DialogueMood;
  seq?: number;
  step: number;
  total: number;
  finished: boolean;
  eerie?: boolean;
  summaryNote?: string;
}

export interface StageView {
  title: string;
  description: string;
  notice?: string;
  dialogue?: StageDialogueView;
  steps?: SiteStepDef[];
  moves: ActionOption[];
}
