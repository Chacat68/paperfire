import type {
  DailyQuest,
  DiaryPageDef,
  FavorCardId,
  InspectionToolDef,
  ShopRuleDef,
  ShopUpgradeId,
  SkillBranchId,
  SkillDef,
  TownIntelDoc
} from './types';

export type ShopIconKind =
  | 'ration_1'
  | 'ration_3'
  | 'clean_paper'
  | 'calm_pill'
  | 'talisman'
  | 'ward_doll'
  | 'copper_bell'
  | 'jade_censer'
  | 'iron_bolt'
  | 'tall_cabinet'
  | 'red_thread'
  | 'bronze_mirror';

export interface SystemSupplyDef {
  id: string;
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
  icon: ShopIconKind;
  costPts: number;
  costM?: number;
  minDay?: number;
  endlessOnly?: boolean;
  category: 'survival' | 'talisman';
}

export interface ShopUpgradeDef {
  id: ShopUpgradeId;
  title: string;
  shortTitle: string;
  detail: string;
  effectTags: string[];
  icon: ShopIconKind;
  costPts: number;
  costM: number;
  minDay: number;
}

export interface FavorCardDef {
  id: FavorCardId;
  name: string;
  detail: string;
}

export const SYSTEM_SUPPLIES: SystemSupplyDef[] = [
  {
    id: 'sys_ration_1',
    title: '兑换 · 生存口粮与净水 ×1',
    shortTitle: '生存口粮 ×1',
    detail: '每夜过关必耗 1 份，防断供虚弱',
    effectTags: ['口粮 +1', '防断供'],
    icon: 'ration_1',
    costPts: 12,
    category: 'survival'
  },
  {
    id: 'sys_ration_3',
    title: '兑换 · 三日应急口粮包 ×3',
    shortTitle: '三日口粮包 ×3',
    detail: '一次囤足三日口粮，立省 4 点',
    effectTags: ['口粮 +3', '省 4 点'],
    icon: 'ration_3',
    costPts: 32,
    category: 'survival'
  },
  {
    id: 'sys_clean_paper',
    title: '兑换 · 系统特供净纸包',
    shortTitle: '特供净纸包',
    detail: '不受镇上缺货影响，直补料与洁净',
    effectTags: ['纸料 +4', '洁净 +2'],
    icon: 'clean_paper',
    costPts: 15,
    category: 'survival'
  },
  {
    id: 'sys_calm_pill',
    title: '兑换 · 醒神清心丸',
    shortTitle: '醒神清心丸',
    detail: '压低铺内阴气，并替伙计小栓压惊',
    effectTags: ['阴气 −3', '胆量 +2'],
    icon: 'calm_pill',
    costPts: 16,
    category: 'survival'
  },
  {
    id: 'sys_talisman',
    title: '兑换 · 朱砂安神纸符 ×1',
    shortTitle: '朱砂安神符',
    detail: '夜里履约现场祭出，立压局面',
    effectTags: ['局面 −2', '夜战可用'],
    icon: 'talisman',
    costPts: 18,
    category: 'talisman'
  },
  {
    id: 'sys_ward_doll',
    title: '兑换 · 护身替纸人 ×1',
    shortTitle: '护身替纸人',
    detail: '压局面 −3；中计或失手时自燃替死保命',
    effectTags: ['局面 −3', '替死保底'],
    icon: 'ward_doll',
    costPts: 28,
    minDay: 2,
    category: 'talisman'
  },
  {
    id: 'sys_extra_turn',
    title: '兑换 · 镇煞延更符 ×1',
    shortTitle: '镇煞延更符',
    detail: '无尽专属：夜履约祭出，剩余回合 +1 且局面 −1（上限 2 张）',
    effectTags: ['回合 +1', '局面 −1'],
    icon: 'talisman',
    costPts: 38,
    minDay: 16,
    endlessOnly: true,
    category: 'talisman'
  },
  {
    id: 'sys_merit_incense',
    title: '供奉 · 永安功德香',
    shortTitle: '永安功德香',
    detail: '无尽专属：抹平 1 笔把柄、阴气 −3 并获 +150 功德分',
    effectTags: ['阴气 −3', '把柄 −1', '功德 +150'],
    icon: 'jade_censer',
    costPts: 45,
    costM: 35,
    minDay: 16,
    endlessOnly: true,
    category: 'survival'
  }
];

export const SHOP_UPGRADES: ShopUpgradeDef[] = [
  {
    id: 'copper_bell',
    title: '门梁挂 · 镇魂铜铃',
    shortTitle: '镇魂铜铃',
    detail: '高悬铺门横梁，夜客登门先慑三分',
    effectTags: ['夜初局面 −1', '门梁显现'],
    icon: 'copper_bell',
    costPts: 30,
    costM: 35,
    minDay: 2
  },
  {
    id: 'jade_censer',
    title: '换置 · 沉香三足大炉',
    shortTitle: '沉香三足大炉',
    detail: '天亮自动清降阴气并增洁净',
    effectTags: ['每日阴气 −1', '洁净 +1'],
    icon: 'jade_censer',
    costPts: 34,
    costM: 40,
    minDay: 4
  },
  {
    id: 'iron_bolt',
    title: '加固 · 玄铁镇门闩',
    shortTitle: '玄铁镇门闩',
    detail: '封门、落闩、镇门动作额外压稳局面',
    effectTags: ['封门额外 −1', '木门加固'],
    icon: 'iron_bolt',
    costPts: 32,
    costM: 38,
    minDay: 5
  },
  {
    id: 'tall_cabinet',
    title: '扩建 · 百子珍料纸柜',
    shortTitle: '百子珍料纸柜',
    detail: '理顺备料动线，白天工时上限永久提升',
    effectTags: ['工时上限 +1', '纸柜增层'],
    icon: 'tall_cabinet',
    costPts: 28,
    costM: 30,
    minDay: 3
  }
];

export const FAVOR_CARDS: Record<FavorCardId, FavorCardDef> = {
  card_liu: {
    id: 'card_liu',
    name: '请柳裁缝出面',
    detail: '一次性具名人情卡 · 局面 −3，并稳住当前诡异忌讳'
  },
  card_chen: {
    id: 'card_chen',
    name: '陈婶街坊圆场',
    detail: '一次性具名人情卡 · 镇民信任 +2，消解镇群传闻余波'
  },
  card_boy: {
    id: 'card_boy',
    name: '纸马童引路带门',
    detail: '一次性具名人情卡 · 局面 −2，跳过一道前置交涉直接推进'
  }
};

export function buildDailyQuests(day: number): DailyQuest[] {
  const isPeak = day === 6 || day === 10 || day === 13;
  return [
    {
      id: `q_day_${day}`,
      title: '白天指标 · 满足活人需求',
      detail: '今日白天完成至少 1 笔活人订单',
      rewardPts: 10,
      kind: 'day_order',
      done: false,
      claimed: false
    },
    {
      id: `q_night_${day}`,
      title: isPeak ? '顶格悬赏 · 熬过顶格诡异夜' : '夜间指标 · 满足诡异需求',
      detail: isPeak ? '今夜成功交付顶格诡异订单' : '今夜成功完成诡异来客的履约需求',
      rewardPts: isPeak ? 32 : 16,
      kind: 'night_success',
      done: false,
      claimed: false
    },
    {
      id: `q_yin_${day}`,
      title: '安全屋红线 · 压住阴气',
      detail: '收摊结算时铺面阴气维持在 10 以下',
      rewardPts: 8,
      kind: 'keep_yin',
      done: false,
      claimed: false
    }
  ];
}

export const SYSTEM_INTEL_COSTS = {
  scanTrap: 10,
  forecastNext: 8
} as const;

/** 各系统功能模块的渐进解封节点（按天数逐步显现，避免首日剧透与信息过载） */
export const SYSTEM_UNLOCK_DAYS = {
  scanTrap: 2,
  forecastNext: 3,
  recognition: 3,
  finalAuditChecks: 5,
  diaryTruthHint: 12,
  metaArchive: 2
} as const;

export const TOWN_INTEL_DOCS: TownIntelDoc[] = [
  {
    id: 'intel_three_lamps',
    code: '密档 · 零壹',
    title: '双红灯、平安烛与安全屋界碑',
    category: '镇界规则',
    costPts: 12,
    minDay: 1,
    summary: '为何诱杀诡无论开价多高，都死活要哄你跨出铺门？',
    body: '老纸扎铺门楣悬着的「纸」「火」双红灯与柜台上的平安蜡烛，合称整座诡异小镇仅存的几处合法「阳火界碑」之一。凡在灯烛照耀的柜台之内，无论登门诡客位格多高，皆受阴阳契约约束、须按旧例交割；一旦掌柜自愿卸闩、吹灯或跨出门槛，系统安全屋庇护即刻失效。',
    tip: '实战结论：一切「诱你离铺/吹灯/赴外地办事」的夜单 100% 为致命诱杀诡，果断识破拒接可稳赚 +6 纸火点与 −1 阴气。'
  },
  {
    id: 'intel_system_origin',
    code: '密档 · 零贰',
    title: '纸火经营系统绑定备忘',
    category: '系统底档',
    costPts: 12,
    minDay: 1,
    summary: '十五日试用期的真实目的，以及生存口粮为何只能在系统兑换。',
    body: '这座小镇已被旧时代民俗怪谈与现代规则缝合接管。外来者若无合法铺面身份，子时一过便会被阴雾同化。经营系统将无主老铺覆写给你，借你之手平顺十五日阴阳流水；每日所耗生存口粮实为「阳气锚定剂」，连续两日断供便会失去锚定、被小镇彻底吞没。',
    tip: '实战结论：任何时候至少预留 1 份口粮在手，临近 0 份时优先在兑换阁囤入三日应急口粮包（省 4 点）。'
  },
  {
    id: 'intel_red_bride',
    code: '密档 · 零叁',
    title: '北巷无轿纸新娘旧卷',
    category: '顶格档案',
    costPts: 12,
    minDay: 5,
    summary: 'D6 顶格夜无声唢呐的来历与保命仪轨。',
    body: '民国二十四年冬，北巷有户大户替早逝女儿扎素纸花轿配冥婚，却因轿夫偷工少扎了轿底，新娘魂影自此无轿可乘，每逢红白冲煞便伴无声唢呐游街讨轿。她虽位格极高，但最恨旁人偷窥红盖头之下；只要垂目不视、挂朱砂红帐隔目并献素轿，便愿赠合卺红绳结相谢。',
    tip: '实战结论：D6 顶格夜开局可用专属奇策「挂朱砂红帐隔目」免耗洁净压局 −2，并留洁净 ≥ 3 走正统献轿。'
  },
  {
    id: 'intel_temple_market',
    code: '密档 · 零肆',
    title: '十里阴市与百戏游神律',
    category: '顶格档案',
    costPts: 12,
    minDay: 9,
    summary: 'D10 大庙会为何白天欢腾、入夜成阴市借道。',
    body: '老镇城隍庙会素有「昼迎阳客、夜借阴途」的古约。第十日入夜后，百戏游神统领阴市仪仗过街，沿途商铺须把门前头两盏朱砂红灯挑得通亮以示敬道。凡有邪祟冒充锣手催你吹灯钻暗巷，实乃趁游神威压浑水摸鱼的索命纸面诡。',
    tip: '实战结论：D10 先手「挑亮前两盏朱砂长明灯」既压局 −2，又能让后续正统献三牲额外降 1 阴气。'
  },
  {
    id: 'intel_empty_chair',
    code: '密档 · 零伍',
    title: '民国县志残页 · 空太师椅',
    category: '顶格档案',
    costPts: 12,
    minDay: 12,
    summary: 'D13 屋里凭空多出的老太师椅究竟坐着谁？',
    body: '据镇志老学究藏本记载，每次十五日大清算前两夜，古戏楼旧灵必移一把空太师椅至纸火铺灯影处听三折纸偶戏。椅上究竟坐着一位还是满堂旧魂，活人绝不可回头细数——一旦数清人数，多出来的那张空座便会自动补上掌柜的名字。',
    tip: '实战结论：D13 先手「摊账掩目 · 绝不数屋里人」零消耗压局 −2，再摆三折纸戏偶鸣锣散戏，可赢「戏面残玉」直降终审初始局面。'
  },
  {
    id: 'intel_true_ending',
    code: '密档 · 零陆',
    title: '十五日终审 · 真结局核销细则',
    category: '终局密卷',
    costPts: 12,
    minDay: 13,
    summary: '公开永安纸扎铺解除强制绑定、通往「真结局 · 阴阳两安」的全部核销条件。',
    body: '第十五夜总清算时，镇魂契约将从五项硬指标与「前任老板五篇日记残页」一并核验：终审大账成功落印、阴气低于 10、把柄清零、镇民信任 ≥ 8、夜口碑 ≥ 6；若已集齐五篇日记识破系统真相，便能以人间善缘与阴客感恩破除死契、超度前任残魂，真正以活人之身长留永安。',
    tip: '实战结论：D14 为最后缓冲日，务必清把柄、压阴气，并集齐 5 篇《前任老板日记残页》防被 100% 承认度吞入宿命循环！'
  }
];

export const YONGAN_SHOP_RULES: ShopRuleDef[] = [
  {
    id: 'rule_money',
    num: '铁律 · 壹',
    title: '收钱规矩',
    minDay: 1,
    rule: '活人付阳间现钱，诡异付冥纸阴钞；柜台只认规矩，不认情面。',
    warning: '夜里若有来客递阳间大钞或开出离谱天价，非有大冤便是诱杀陷阱。'
  },
  {
    id: 'rule_eye',
    num: '铁律 · 贰',
    title: '点睛禁忌',
    minDay: 3,
    rule: '死人纸偶严忌朱砂点睛，唯有活人替身或镇煞器物方可轻点朱砂。',
    warning: '凡要求扎一尊「与自己一模一样」并点双瞳的，实乃替死夺舍之局。'
  },
  {
    id: 'rule_bone',
    num: '铁律 · 叁',
    title: '料骨对应',
    minDay: 7,
    rule: '溺亡水厄扎乌篷纸船（马过不去），火煞须用柳木骨，枉死惊魂扎引路幡。',
    warning: '若亡魂因恐惧撒谎错讨纸马，掌柜须看破死因改扎正器方能化解怨气。'
  },
  {
    id: 'rule_lantern',
    num: '铁律 · 肆',
    title: '红灯界碑',
    minDay: 1,
    rule: '门楣「纸」「火」双红灯与柜台平安烛照耀之处，即永安铺安全屋界碑。',
    warning: '子时后绝不吹灯、绝不卸闩、绝不跨出门槛半步，违规即失庇护。'
  }
];

export const INSPECTION_TOOLS: InspectionToolDef[] = [
  {
    id: 'red_thread',
    title: '民俗法器 · 红线墨斗',
    shortTitle: '红线墨斗',
    detail: '夜间听完来客话音后一键弹线测邪：遇诱杀伪装红线寸断，遇正客紧绷不颤',
    effectTags: ['辨别诱杀', '每夜2次免费'],
    costPts: 14,
    costM: 10,
    minDay: 2
  },
  {
    id: 'bronze_mirror',
    title: '民俗法器 · 破旧铜镜',
    shortTitle: '破旧铜镜',
    detail: '夜间一键照影显形：照破伪装破绽，或直接映出正规诡客的真实死因与禁忌',
    effectTags: ['照影显形', '自动核忌'],
    costPts: 20,
    costM: 15,
    minDay: 4
  }
];

export const DIARY_PAGES: DiaryPageDef[] = [
  {
    id: 'diary_1',
    code: '残页 · 壹',
    stage: 1,
    title: '前任老板的血字警告',
    costPts: 10,
    minDay: 2,
    unlockHint: 'D3 熬过第三盏灯自动拾得，或消耗 10 纸火点破译',
    body: '「后来者：这间铺子旧名叫『永安纸扎铺』，建在冥墟与人间的缝口上。别被那个冰冷声音唬住——无论它夸你手艺多神速、给多少纸火点，千万记住一句话：不要让系统承认度走到 100%……」',
    secretNote: '批注：纸页边缘残留干涸朱砂指印，似乎写得极为仓促。'
  },
  {
    id: 'diary_2',
    code: '残页 · 贰',
    stage: 2,
    title: '永安铺即镇魂阵眼',
    costPts: 10,
    minDay: 4,
    prereqId: 'diary_1',
    unlockHint: 'D5 过阴差对簿关自动拾得，或消耗 10 纸火点破译',
    body: '「街坊们都说上任老掌柜一夜间人间蒸发了。错了——我根本没能走出老镇。永安纸扎铺本就是镇压冥墟的唯一『镇魂阵眼』，百鬼躁动那夜，我不得不亲手把残魂封进柜角那尊红袍纸人里，替整条老街硬顶了十年。」',
    secretNote: '批注：难怪那尊角落纸人偶尔会歪头看你——那不是杀意，是守望。'
  },
  {
    id: 'diary_3',
    code: '残页 · 叁',
    stage: 3,
    title: '所谓「系统」的真面目',
    costPts: 10,
    minDay: 6,
    prereqId: 'diary_2',
    unlockHint: 'D6 熬过无轿纸新娘自动拾得，或消耗 10 纸火点破译',
    body: '「别再以为自己真是『点开怪谈试玩包』才穿越进来的。你脑海里那个颁布日夜指标、用纸火点吊着你命的『纸火经营系统』，根本不是什么穿越金手指——它是建铺先祖刻在梁木上的【镇魂契约残灵】。」',
    secretNote: '批注：当承认度逼近 100%，契约便判定新守铺人已成器，可永久封入阵眼。'
  },
  {
    id: 'diary_4',
    code: '残页 · 肆',
    stage: 3,
    title: '纸身画皮 · 你的来历',
    costPts: 10,
    minDay: 9,
    prereqId: 'diary_3',
    unlockHint: 'D10 熬过百戏游神夜自动拾得，或消耗 10 纸火点破译',
    body: '「你从没怀疑过吗？为何一个外行头一天就能扎出老匠十年功的纸马？为何你吃镇上饭菜不顶饿，非得每日吞一粒系统换来的口粮（阳气锚定剂）？——因为你本就是我封魂前，用最后一口阳气与半生记忆糊出的【有灵完美替身纸人】。」',
    secretNote: '批注：纸页泪痕与墨迹晕开——「孩子，我本想借你替我撑十五天，却不忍你也困死在红灯底下。」'
  },
  {
    id: 'diary_5',
    code: '残页 · 伍',
    stage: 4,
    title: '破契之法 · 阴阳两安',
    costPts: 10,
    minDay: 12,
    prereqId: 'diary_4',
    unlockHint: 'D13 熬过空椅听戏诡自动拾得，或消耗 10 纸火点破译',
    body: '「镇魂契约残灵有一条连先祖都未算到的破绽：它只认阴债与交易，不认活人真心与亡魂感恩。若你到第十五夜能攒下街坊信任（≥8）与夜客口碑（≥6）、清零把柄并压稳阴气（<10），便能以人间香火超度我这缕残魂、焚毁死契，由纸化人、真正自由留在永安！」',
    secretNote: '终局密钥：集齐五篇残页并达成五项硬指标，D15 将开启【真结局 · 阴阳两安】！'
  }
];

export interface CodexMilestoneDef {
  id: string;
  title: string;
  detail: string;
  rewardPts: number;
  target: number;
  kind: 'met' | 'intel' | 'traps' | 'skills' | 'viral_tokens' | 'diary';
}

export interface SkillBranchMeta {
  id: SkillBranchId;
  name: string;
  seal: string;
  subtitle: string;
  accent: 'craft' | 'sight' | 'ward';
}

export const SKILL_BRANCHES: SkillBranchMeta[] = [
  {
    id: 'craft',
    name: '纸扎匠艺',
    seal: '匠',
    subtitle: '白昼省工省料 · 稳步滚雪球',
    accent: 'craft'
  },
  {
    id: 'sight',
    name: '观煞辩伪',
    seal: '观',
    subtitle: '听声识破诱杀 · 先手洞悉禁忌',
    accent: 'sight'
  },
  {
    id: 'ward',
    name: '镇煞仪轨',
    seal: '敕',
    subtitle: '解锁夜战主动技 · 靠本领从容过关',
    accent: 'ward'
  }
];

export const SYSTEM_SKILLS: SkillDef[] = [
  // 一、纸扎匠艺
  {
    id: 'craft_nimble',
    branch: 'craft',
    tier: 1,
    name: '熟手折纸',
    costPts: 18,
    tag: '初阶 · 匠艺',
    summary: '练熟老铺折纸手法，赶工不糙、精工省料。',
    effects: ['赶工省时不再扣洁净', '精工加净免额外耗料'],
    hookNote: '白天柜台工艺选择直接生效'
  },
  {
    id: 'craft_trim',
    branch: 'craft',
    tier: 2,
    prereq: 'craft_nimble',
    name: '巧裁留边',
    costPts: 28,
    tag: '中阶 · 匠艺',
    summary: '善用边角余纸循环备料，借朱砂案免费折符。',
    effects: ['每完 2 笔白单回收纸料 +1', '街巷折安神符免料且上限升至 5'],
    hookNote: '白昼交货与街巷裁缝铺案台生效'
  },
  {
    id: 'craft_master',
    branch: 'craft',
    tier: 3,
    prereq: 'craft_trim',
    name: '鬼斧扎神',
    costPts: 42,
    tag: '宗师 · 匠艺',
    summary: '扎活信手拈来，白昼倍速接单、入夜仪轨不费纸料。',
    effects: ['白天活人单工时 −1（最低 1）', '夜战正统仪轨/镇门免耗纸料', '夜单成功额外 +4 纸火点'],
    hookNote: '白天接单与夜战正统仪轨全程生效'
  },

  // 二、观煞辩伪
  {
    id: 'sight_echo',
    branch: 'sight',
    tier: 1,
    name: '听声辨影',
    costPts: 18,
    tag: '初阶 · 观煞',
    summary: '辨出话音里的阴气破绽，诱杀诡一开口便露马脚。',
    effects: ['听完诱杀台词自动弹出破绽提示', '识破诱杀额外 +4 纸火点', '破绽扫描半价(5点)且赠洁净 +1'],
    hookNote: '入夜听对话与情报扫描直接生效'
  },
  {
    id: 'sight_omen',
    branch: 'sight',
    tier: 2,
    prereq: 'sight_echo',
    name: '望气知忌',
    costPts: 28,
    tag: '中阶 · 观煞',
    summary: '晨起望一眼门楣雾色，便知今夜来客忌讳。',
    effects: ['每日天明自动核实当夜禁忌', '免跑裁缝铺省 1 工时（含 D3 窄纸带）', '明日天机预演半价（4 点）'],
    hookNote: '习得即刻生效，此后每日天明自动触发'
  },
  {
    id: 'sight_eye',
    branch: 'sight',
    tier: 3,
    prereq: 'sight_omen',
    name: '朱砂法眼',
    costPts: 42,
    tag: '宗师 · 观煞',
    summary: '一眼看透诡客命门，未动手先压低对方三分气焰。',
    effects: ['夜战初始局面 Threat0 −1（与铜铃叠加）', '全部夜战正统仪轨洁净门槛 −1'],
    hookNote: '所有常规夜与顶格夜入场即时生效'
  },

  // 三、镇煞仪轨
  {
    id: 'ward_flame',
    branch: 'ward',
    tier: 1,
    name: '借火定神',
    costPts: 18,
    tag: '初阶 · 主动技',
    summary: '借门楣双红灯与平安烛阳火稳住心神，无符亦能压场。',
    effects: ['夜战解锁主动技「技 · 借灯定神」', '每夜 1 次 · 零消耗 · 局面 −2 且洁净 +1'],
    hookNote: '夜里履约现场直接出现技能按钮'
  },
  {
    id: 'ward_heart',
    branch: 'ward',
    tier: 2,
    prereq: 'ward_flame',
    name: '纸火护心',
    costPts: 28,
    tag: '中阶 · 仪轨',
    summary: '以内火护住心脉与伙计，歪办不染阴、收尾多降煞。',
    effects: ['夜战应急歪办不再增加阴气', '小栓每夜首次搭手不掉胆量', '收尾扫灰净铺额外阴气 −1'],
    hookNote: '夜战现场与每日收尾铺务全程生效'
  },
  {
    id: 'ward_decree',
    branch: 'ward',
    tier: 3,
    prereq: 'ward_heart',
    name: '阴阳敕令',
    costPts: 42,
    tag: '宗师 · 主动技',
    summary: '执老铺朱砂总敕行令，一手定乾坤、暗债随时可清。',
    effects: ['夜战解锁终极技「技 · 阴阳敕令」', '每夜 1 次 · 零消耗 · 直推核心步骤且局面 −3', '收尾洗把柄半价（12 现）且不限次数'],
    hookNote: '常规/顶格夜战现场与收尾清账生效'
  }
];

export const CODEX_MILESTONES: CodexMilestoneDef[] = [
  {
    id: 'ms_met_8',
    title: '初识老街 · 照面 8 位人物',
    detail: '人物卷中已照面角色达到 8 位',
    rewardPts: 12,
    target: 8,
    kind: 'met'
  },
  {
    id: 'ms_met_18',
    title: '通晓阴阳 · 照面 18 位人物',
    detail: '人物卷中已照面角色达到 18 位',
    rewardPts: 20,
    target: 18,
    kind: 'met'
  },
  {
    id: 'ms_trap_3',
    title: '慧眼破妄 · 识破 3 次诱杀诡',
    detail: '累计在夜间成功识破并驱离 3 位诱杀诡',
    rewardPts: 14,
    target: 3,
    kind: 'traps'
  },
  {
    id: 'ms_skill_3',
    title: '初窥门径 · 研习 3 项技能',
    detail: '在技能研习中学会 3 项纸火铺本领',
    rewardPts: 14,
    target: 3,
    kind: 'skills'
  },
  {
    id: 'ms_skill_6',
    title: '纸火大成 · 研习 6 项技能',
    detail: '在技能研习中学会 6 项纸火铺本领',
    rewardPts: 24,
    target: 6,
    kind: 'skills'
  },
  {
    id: 'ms_intel_3',
    title: '镇档初成 · 解密 3 份机密档案',
    detail: '在情报打探中解密 3 份小镇机密档案',
    rewardPts: 15,
    target: 3,
    kind: 'intel'
  },
  {
    id: 'ms_intel_6',
    title: '全卷通明 · 集齐 6 份机密档案',
    detail: '集齐全部 6 份《诡异小镇深层档案》',
    rewardPts: 25,
    target: 6,
    kind: 'intel'
  },
  {
    id: 'ms_viral_3',
    title: '异闻赏鉴 · 集齐 3 件异闻信物',
    detail: '完成 3 位「奇诡特邀」异闻奇客夜单并收齐信物',
    rewardPts: 22,
    target: 3,
    kind: 'viral_tokens'
  },
  {
    id: 'ms_diary_5',
    title: '永安真相 · 集齐 5 篇前任日记',
    detail: '找齐全部 5 篇《前任老板日记残页》，揭开永安纸扎铺与自身来历',
    rewardPts: 26,
    target: 5,
    kind: 'diary'
  }
];
