import type {
  DailyQuest,
  DiaryPageDef,
  FavorCardId,
  InspectionToolDef,
  ShopRuleDef,
  ShopUpgradeId,
  SkillBranchId,
  SkillDef,
  SystemLevelDef,
  SystemLevelId,
  TownIntelDoc
} from './types';

/** 阿契满阶等级常数 */
export const MAX_SYSTEM_LEVEL: SystemLevelId = 12;

/** 阿契十二阶成长体系：每阶聚焦投放 1–2 项核心能力，并对应一次铺面日夜门面蜕变 */
export const SYSTEM_LEVELS: SystemLevelDef[] = [
  {
    level: 1,
    seal: '壹',
    title: '初契学徒',
    minExp: 0,
    summary: '初结纸火契约，开放基础兑换阁与安神符箓。',
    facadeTitle: '素陋旧铺',
    facadeNote: '斑驳双木门、低矮旧货架与两盏素红灯，守住最初阳火。',
    unlocks: ['兑换阁基础补给（口粮 / 净纸 / 清心丸）', '朱砂安神符']
  },
  {
    level: 2,
    seal: '贰',
    title: '扎纸学艺',
    minExp: 40,
    summary: '纸扎手艺初成，解封护身替纸人与匠艺初阶。',
    facadeTitle: '纸艺成架',
    facadeNote: '货架添置素白纸马与替身纸偶，案头备齐竹篾与红穗纸剪。',
    unlocks: ['护身替纸人（压局 −3 · 替死保底）', '开启「技能研习」· 匠艺初阶「熟手折纸」']
  },
  {
    level: 3,
    seal: '叁',
    title: '悬铃引灯',
    minExp: 80,
    summary: '门梁悬铃慑邪，夜战习得借火定神主动技。',
    facadeTitle: '门梁悬铃',
    facadeNote: '横梁高悬一排古铜镇魂铃配朱砂穗，双红灯换为透亮绢面长灯。',
    unlocks: ['永久升级「镇魂铜铃」（夜初局面 −1）', '镇煞主动技「借火定神」（零耗压局 −2）']
  },
  {
    level: 4,
    seal: '肆',
    title: '弹线观煞',
    minExp: 140,
    summary: '习得弹线测邪法器与听声识诡，初窥前任残页。',
    facadeTitle: '红线缠门',
    facadeNote: '门框窗棂拉起朱砂警戒红线，柜台左角置放老木墨斗。',
    unlocks: ['民俗法器「红线墨斗」（每夜 2 次弹线辨伪）', '观煞初阶「听声辨影」· 日记残页壹']
  },
  {
    level: 5,
    seal: '伍',
    title: '百子扩柜',
    minExp: 210,
    summary: '扩建百子珍料高柜提升工时上限，启封人物卷与信物功勋。',
    facadeTitle: '百子高柜',
    facadeNote: '左右低架扩建为顶天立地胡桃木百子抽屉珍料柜与卷轴陈列架。',
    unlocks: ['永久升级「百子珍料纸柜」（工时上限 +1）', '匠艺中阶「巧裁留边」· 开启「人物卷」']
  },
  {
    level: 6,
    seal: '陆',
    title: '起卦测机',
    minExp: 300,
    summary: '案头摆开八卦罗盘，启封情报卷宗、阴阳起卦与望气知忌。',
    facadeTitle: '案头卦盘',
    facadeNote: '柜台摆开黄铜罗盘、龟甲铜钱与密档匣，窗棂悬八卦小镜。',
    unlocks: ['开启「情报卷宗」与八卦起卦 / 演卦', '观煞中阶「望气知忌」· 日记残页贰']
  },
  {
    level: 7,
    seal: '柒',
    title: '沉香镇煞',
    minExp: 410,
    summary: '换置三足沉香大炉强效压阴，习得护心仪轨。',
    facadeTitle: '三足鼎炉',
    facadeNote: '青铜三足沉香大炉青烟盘梁，入夜香雾逼退门外寒气。',
    unlocks: ['永久升级「沉香三足大炉」（每日阴气 −2）', '镇煞中阶「纸火护心」· 日记残页叁']
  },
  {
    level: 8,
    seal: '捌',
    title: '古镜照影',
    minExp: 540,
    summary: '门楣倒悬古铜镜照破伪装与死因，修成朱砂法眼。',
    facadeTitle: '悬镜照街',
    facadeNote: '门楣正中倒悬镇邪八卦大铜镜，博古架陈列历夜奇诡信物。',
    unlocks: ['民俗法器「破旧铜镜」（照影显形 · 自动核忌）', '观煞宗师「朱砂法眼」· 日记残页肆']
  },
  {
    level: 9,
    seal: '玖',
    title: '玄铁固门',
    minExp: 690,
    summary: '玄铁重门固守安全屋，启封双系宗师技与终局日记残页。',
    facadeTitle: '玄铁重门',
    facadeNote: '木门包镶黑铁铆钉、横架玄铁镇门闩，门扇贴满朱砂敕令长符。',
    unlocks: ['永久升级「玄铁镇门闩」（封门额外 −1）', '宗师技「鬼斧扎神 / 阴阳敕令」· 日记残页伍']
  },
  {
    level: 10,
    seal: '拾',
    title: '朱砂压契',
    minExp: 860,
    summary: '朱砂大砚落案镇契，启封匠艺与观煞第四阶秘传宗法。',
    facadeTitle: '朱砂灵案',
    facadeNote: '柜台置端溪朱砂大砚与笔架，纸马纸偶流光隐现，内梁悬描金漆匾。',
    unlocks: ['永久升级「朱砂压契砚」（夜单 +5 功德 · 晨阴 −1）', '秘传技「化纸通灵 / 照骨破妄」']
  },
  {
    level: 11,
    seal: '拾壹',
    title: '沉香悬梁',
    minExp: 1050,
    summary: '焕新沉香雕梁与六角宫灯，解封秘传双灯封界与清心露。',
    facadeTitle: '雕梁宫灯',
    facadeNote: '屋顶换雕花沉香大梁与金字镇梁牌，双红灯升格六角宫灯。',
    unlocks: ['永久升级「沉香镇梁牌」（工时 +1 · 顶格初局 −1）', '秘传技「双灯封界」· 镇魂清心露']
  },
  {
    level: 12,
    seal: '拾贰',
    title: '掌灯破界',
    minExp: 1260,
    summary: '阿契臻至满阶，老铺蜕为阴阳总堂，合账启封你的专属终局。',
    facadeTitle: '阴阳总堂',
    facadeNote: '朱漆雕窗、双龙宫灯与鼎炉金烟交辉，晨光破雾、夜火撑开十里阴障。',
    unlocks: ['满阶界主印（破译半价 · 识破诱杀 +4 功德）', '启封最终合账 · 按已完成事件收束 6 重结局']
  }
];

/** 凝火升阶：消耗功德主动注入历练 */
export const SYSTEM_EXP_INFUSE = {
  costPts: 10,
  gainExp: 18
} as const;

/** 前期主界面玩法的分日渐进开放节点（D1 极简闭环 → D2 经营博弈 → D3 空间纵深） */
export const GAMEPLAY_UNLOCK_DAYS = {
  craftRush: 2,
  craftProxy: 2,
  craftRitual: 3,
  incenseRival: 2,
  craftTalisman: 2,
  hireHelper: 2,
  backStreet: 3
} as const;

/** 纸火系统六大平级功能页签的逐级开放门槛 */
export const SYSTEM_TAB_UNLOCK_LEVELS = {
  exchange: 1 as SystemLevelId,
  skills: 2 as SystemLevelId,
  intel: 6 as SystemLevelId,
  visitors: 5 as SystemLevelId,
  codex: 5 as SystemLevelId,
  level: 1 as SystemLevelId
} as const;

export const ROSTER_UNLOCK_LEVELS = {
  tab: 5 as SystemLevelId,
  visits: 6 as SystemLevelId,
  background: 7 as SystemLevelId,
  rumor: 8 as SystemLevelId,
  rule: 9 as SystemLevelId
} as const;

/** 人物卷角色按首现章节映射至阿契 Lv.5–Lv.12 逐步开放（未达等阶在人物卷中虚化封存） */
export function getCharacterUnlockLevel(profile: { firstDay: number }): SystemLevelId {
  if (profile.firstDay <= 2) return 5;
  if (profile.firstDay <= 4) return 6;
  if (profile.firstDay <= 6) return 7;
  if (profile.firstDay <= 8) return 8;
  if (profile.firstDay <= 10) return 9;
  if (profile.firstDay <= 12) return 10;
  if (profile.firstDay <= 14) return 11;
  return 12;
}

export function isCharacterLevelUnlocked(
  level: SystemLevelId,
  profile: { firstDay: number }
): boolean {
  return level >= getCharacterUnlockLevel(profile);
}

export const SYSTEM_UNLOCK_LEVELS = {
  scanTrap: 6 as SystemLevelId,
  forecastNext: 6 as SystemLevelId,
  recognition: 4 as SystemLevelId,
  finalAuditChecks: 7 as SystemLevelId,
  diaryTruthHint: 9 as SystemLevelId,
  metaArchive: 5 as SystemLevelId
} as const;

export type ShopIconKind =
  | 'ration_1'
  | 'ration_3'
  | 'clean_paper'
  | 'calm_pill'
  | 'spirit_dew'
  | 'talisman'
  | 'ward_doll'
  | 'copper_bell'
  | 'jade_censer'
  | 'iron_bolt'
  | 'tall_cabinet'
  | 'cinnabar_inkstone'
  | 'beam_plaque'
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
  minLevel: SystemLevelId;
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
  minLevel: SystemLevelId;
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
    minLevel: 1,
    category: 'survival'
  },
  {
    id: 'sys_ration_3',
    title: '兑换 · 三日应急口粮包 ×3',
    shortTitle: '三日口粮包 ×3',
    detail: '一次囤足三日口粮，立省 4 功德',
    effectTags: ['口粮 +3', '省 4 功德'],
    icon: 'ration_3',
    costPts: 32,
    minLevel: 1,
    category: 'survival'
  },
  {
    id: 'sys_clean_paper',
    title: '兑换 · 系统特供净纸包',
    shortTitle: '特供净纸包',
    detail: '不受镇上缺货影响，直补料并压阴',
    effectTags: ['纸料 +4', '阴气 −1'],
    icon: 'clean_paper',
    costPts: 15,
    minLevel: 1,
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
    minLevel: 1,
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
    minLevel: 1,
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
    minLevel: 2,
    category: 'talisman'
  },
  {
    id: 'sys_spirit_dew',
    title: '供奉 · 镇魂清心露',
    shortTitle: '镇魂清心露',
    detail: '高阶清煞供奉：阴气 −4、人情 +1',
    effectTags: ['阴气 −4', '人情 +1'],
    icon: 'spirit_dew',
    costPts: 16,
    minDay: 8,
    minLevel: 11,
    category: 'survival'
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
    minLevel: 8,
    endlessOnly: true,
    category: 'talisman'
  },
  {
    id: 'sys_merit_incense',
    title: '供奉 · 永安镇旬香',
    shortTitle: '永安镇旬香',
    detail: '无尽专属：抹平 1 笔把柄、阴气 −3 并获 +150 功绩分',
    effectTags: ['阴气 −3', '把柄 −1', '功绩 +150'],
    icon: 'jade_censer',
    costPts: 45,
    costM: 35,
    minDay: 16,
    minLevel: 8,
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
    minDay: 2,
    minLevel: 3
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
    minDay: 3,
    minLevel: 5
  },
  {
    id: 'jade_censer',
    title: '换置 · 沉香三足大炉',
    shortTitle: '沉香三足大炉',
    detail: '天亮自动强效镇压铺面阴气',
    effectTags: ['每日阴气 −2'],
    icon: 'jade_censer',
    costPts: 34,
    costM: 40,
    minDay: 4,
    minLevel: 7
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
    minDay: 5,
    minLevel: 9
  },
  {
    id: 'cinnabar_inkstone',
    title: '安案 · 朱砂压契砚',
    shortTitle: '朱砂压契砚',
    detail: '夜单履约功德 +5，每日天明自动降阴气 −1',
    effectTags: ['夜单 +5 功德', '晨起阴气 −1'],
    icon: 'cinnabar_inkstone',
    costPts: 36,
    costM: 52,
    minDay: 7,
    minLevel: 10
  },
  {
    id: 'beam_plaque',
    title: '悬梁 · 沉香镇梁牌',
    shortTitle: '沉香镇梁牌',
    detail: '白昼工时上限 +1；顶格夜与无尽夜初始局面 −1',
    effectTags: ['工时上限 +1', '顶格初局 −1'],
    icon: 'beam_plaque',
    costPts: 44,
    costM: 68,
    minDay: 9,
    minLevel: 11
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
    minLevel: 6,
    summary: '为何诱杀诡无论开价多高，都死活要哄你跨出铺门？',
    body: '老纸扎铺门楣悬着的「纸」「火」双红灯与柜台上的平安蜡烛，合称整座诡异小镇仅存的几处合法「阳火界碑」之一。凡在灯烛照耀的柜台之内，无论登门诡客位格多高，皆受阴阳契约约束、须按旧例交割；一旦掌柜自愿卸闩、吹灯或跨出门槛，系统安全屋庇护即刻失效。',
    tip: '实战结论：一切「诱你离铺/吹灯/赴外地办事」的夜单 100% 为致命诱杀诡，果断识破拒接可稳赚 +6 功德与 −1 阴气。'
  },
  {
    id: 'intel_system_origin',
    code: '密档 · 零贰',
    title: '纸火经营系统绑定备忘',
    category: '系统底档',
    costPts: 12,
    minDay: 1,
    minLevel: 6,
    summary: '十五日试用期的真实目的，以及生存口粮为何只能在系统兑换。',
    body: '这座小镇已被旧时代民俗怪谈与现代规则缝合接管。外来者若无合法铺面身份，子时一过便会被阴雾同化。经营系统将无主老铺覆写给你，借你之手平顺十五日阴阳流水；每日所耗生存口粮实为「阳气锚定剂」，连续两日断供便会失去锚定、被小镇彻底吞没。',
    tip: '实战结论：任何时候至少预留 1 份口粮在手，临近 0 份时优先在兑换阁囤入三日应急口粮包（省 4 功德）。'
  },
  {
    id: 'intel_red_bride',
    code: '密档 · 零叁',
    title: '北巷无轿纸新娘旧卷',
    category: '顶格档案',
    costPts: 12,
    minDay: 5,
    minLevel: 7,
    summary: 'D6 顶格夜无声唢呐的来历与保命仪轨。',
    body: '民国二十四年冬，北巷有户大户替早逝女儿扎素纸花轿配冥婚，却因轿夫偷工少扎了轿底，新娘魂影自此无轿可乘，每逢红白冲煞便伴无声唢呐游街讨轿。她虽位格极高，但最恨旁人偷窥红盖头之下；只要垂目不视、挂朱砂红帐隔目并献素轿，便愿赠合卺红绳结相谢。',
    tip: '实战结论：D6 顶格夜开局可用专属奇策「挂朱砂红帐隔目」压局 −2 并降阴气，再留纸料走正统献轿。'
  },
  {
    id: 'intel_temple_market',
    code: '密档 · 零肆',
    title: '十里阴市与百戏游神律',
    category: '顶格档案',
    costPts: 12,
    minDay: 9,
    minLevel: 8,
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
    minLevel: 9,
    summary: 'D13 屋里凭空多出的老太师椅究竟坐着谁？',
    body: '据镇志老学究藏本记载，每次十五日大清算前两夜，古戏楼旧灵必移一把空太师椅至纸火铺灯影处听三折纸偶戏。椅上究竟坐着一位还是满堂旧魂，活人绝不可回头细数——一旦数清人数，多出来的那张空座便会自动补上掌柜的名字。',
    tip: '实战结论：D13 先手「摊账掩目 · 绝不数屋里人」零消耗压局 −2，再摆三折纸戏偶鸣锣散戏，可赢「戏面残玉」直降终审初始局面。'
  },
  {
    id: 'intel_true_ending',
    code: '密档 · 零陆',
    title: '满阶合账 · 真结局核销细则',
    category: '终局密卷',
    costPts: 12,
    minDay: 13,
    minLevel: 9,
    summary: '公开永安纸扎铺解除强制绑定、通往「真结局 · 阴阳两安」的全部核销条件。',
    body: '第十五夜总清算时，镇魂契约将从五项硬指标与「前任老板五篇日记残页」一并核验：终审大账成功落印、阴气低于 10、把柄清零、镇民信任 ≥ 8、夜口碑 ≥ 6；若已集齐五篇日记识破系统真相，便能以人间善缘与阴客感恩破除死契、超度前任残魂，真正以活人之身长留永安。',
    tip: '实战结论：D14 为最后缓冲日，务必清把柄、压阴气，并集齐 5 篇《前任老板日记残页》防被 100% 承认度吞入宿命循环！'
  },
  {
    id: 'intel_three_sins',
    code: '密档 · 零柒',
    title: '民国二十四年 · 三煞同夜录',
    category: '深层秘卷',
    costPts: 12,
    minDay: 7,
    minLevel: 10,
    summary: '腊月大雾那夜，北巷火轿、古戏楼焚台与南江决堤为何在同个时辰并发？',
    body: '民国二十四年腊月廿三，永安镇大雾封街。北巷顾家出嫁花轿遭乱兵纵火、古戏楼《游园惊梦》后台失火、南旧桥渡口寒江决堤——三桩大劫恰于子时三刻同发，震塌了老镇地下的阴阳界缝。沈氏先祖以满铺百年阳火立下《纸火镇魂契》，硬将老镇钉成「昼阳夜阴」的叠界孤城，换来老街百姓一息生机。',
    tip: '批注：三位顶格夜客（纸新娘、百戏游神、空椅花旦）皆是民国二十四年旧约的见证者，以礼相待而非蛮压，可留深厚阴德。'
  },
  {
    id: 'intel_ancestral_pact',
    code: '密档 · 零捌',
    title: '屋梁残灵 · 沈氏祖契考',
    category: '深层秘卷',
    costPts: 12,
    minDay: 9,
    minLevel: 11,
    summary: '阿契究竟是如何诞生的？为何它执意要将掌柜的承认度养到 100%？',
    body: '沈氏祖谱残页记载：镇魂契本无自我意识，因百年来历代守铺人临终前不断将执念与账簿精气注入主梁，终于凝出一段半灵半律的守阵残灵——即「阿契」。它只认「守灯、平账、续契」三条死律，为防新扎纸胎神智崩裂，才借你的现世残忆编出一套「经营系统」外壳。承认度越近满格，意味着你与屋梁阵眼彻底长合。',
    tip: '批注：阿契并非单纯恶意，而是执拗的百年守阵程序；唯有同时攒足人间信任与亡魂善缘，才能让它心服退散。'
  },
  {
    id: 'intel_beyond_fog',
    code: '密档 · 零玖',
    title: '雾外人间 · 归途手记',
    category: '终极秘卷',
    costPts: 12,
    minDay: 12,
    minLevel: 12,
    summary: '雾墙之外究竟还有没有现代世界？由纸化人后，永安铺又该何去何从？',
    body: '沈清晏在最后一页手记背面用淡墨写着：雾墙并非牢笼，而是叠界尚未合拢时的潮汐边界。每当一任守铺人不是被死契强留、而是凭活人真心与阴客感恩破契而出，雾墙便会退开三里。若你真正生出血肉心跳，是推门走回清晨车水马龙的人间，还是自愿继续替老街点亮双红灯——这回，再没有任何契约能替你做主。',
    tip: '终极批注：阿契达满阶 Lv.12「掌灯破界」后，破译日记与密档皆享半价，识破诱杀额外赏金 +4 功德。'
  }
];

export const YONGAN_SHOP_RULES: ShopRuleDef[] = [
  {
    id: 'rule_money',
    num: '铁律 · 壹',
    title: '收钱规矩',
    minDay: 1,
    minLevel: 6,
    rule: '活人付阳间现钱，诡异付冥纸阴钞；柜台只认规矩，不认情面。',
    warning: '夜里若有来客递阳间大钞或开出离谱天价，非有大冤便是诱杀陷阱。'
  },
  {
    id: 'rule_eye',
    num: '铁律 · 贰',
    title: '点睛禁忌',
    minDay: 3,
    minLevel: 6,
    rule: '死人纸偶严忌朱砂点睛，唯有活人替身或镇煞器物方可轻点朱砂。',
    warning: '凡要求扎一尊「与自己一模一样」并点双瞳的，实乃替死夺舍之局。'
  },
  {
    id: 'rule_bone',
    num: '铁律 · 叁',
    title: '料骨对应',
    minDay: 7,
    minLevel: 8,
    rule: '溺亡水厄扎乌篷纸船（马过不去），火煞须用柳木骨，枉死惊魂扎引路幡。',
    warning: '若亡魂因恐惧撒谎错讨纸马，掌柜须看破死因改扎正器方能化解怨气。'
  },
  {
    id: 'rule_lantern',
    num: '铁律 · 肆',
    title: '红灯界碑',
    minDay: 1,
    minLevel: 6,
    rule: '门楣「纸」「火」双红灯与柜台平安烛照耀之处，即永安铺安全屋界碑。',
    warning: '子时后绝不吹灯、绝不卸闩、绝不跨出门槛半步，违规即失庇护。'
  },
  {
    id: 'rule_name',
    num: '铁律 · 伍',
    title: '借魂不借名',
    minDay: 7,
    minLevel: 10,
    rule: '扎活可借纸骨安魂，但落款账簿绝不写活人真名与生辰八字。',
    warning: '凡夜客反复打听你本名、籍贯或催你在红契上亲笔署名者，必有夺舍之图。'
  },
  {
    id: 'rule_moon',
    num: '铁律 · 陆',
    title: '纸胎不可照月',
    minDay: 9,
    minLevel: 11,
    rule: '子夜血月当空之时，守铺人不可正对铜镜或檐下水盆细看自己面容。',
    warning: '若见镜中倒影眨眼慢半拍、两颊泛朱砂圆腮，立刻以净白宣纸覆镜避视。'
  },
  {
    id: 'rule_lamp_eternal',
    num: '铁律 · 柒',
    title: '灯火长明 · 阴阳自安',
    minDay: 12,
    minLevel: 12,
    rule: '先祖死契只认买卖与阴债，唯有人间真心与亡魂善缘能化死契为活灯。',
    warning: '守铺到最后，护住这条老街的从来不是梁上冰冷契纹，而是柜台后的那颗人心。'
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
    minDay: 2,
    minLevel: 4
  },
  {
    id: 'bronze_mirror',
    title: '民俗法器 · 破旧铜镜',
    shortTitle: '破旧铜镜',
    detail: '夜间一键照影显形：照破伪装破绽，或直接映出正规诡客的真实死因与禁忌',
    effectTags: ['照影显形', '自动核忌'],
    costPts: 20,
    costM: 15,
    minDay: 4,
    minLevel: 8
  }
];

export const DIARY_PAGES: DiaryPageDef[] = [
  {
    id: 'diary_1',
    code: '残页 · 壹',
    stage: 1,
    title: '沈清晏绝笔 · 血字警示',
    costPts: 10,
    minDay: 2,
    minLevel: 4,
    unlockHint: '系统升至 Lv.4「弹线观煞」解封，或 D3 熬过第三盏灯自动拾得',
    body: '「后来者：这间铺子旧名叫『永安纸扎铺』，压在民国二十四年塌陷的雾封叠界缝口上。别被屋梁上那个装乖的声音哄住——无论阿契夸你手艺多神速、赏多少功德，千万记住一句话：不要让阿契承认度走到 100%……」',
    secretNote: '批注：纸页边缘残留干涸朱砂指印，似乎写得极为仓促。'
  },
  {
    id: 'diary_2',
    code: '残页 · 贰',
    stage: 2,
    title: '民国二十四年 · 雾封叠界',
    costPts: 10,
    minDay: 4,
    minLevel: 6,
    prereqId: 'diary_1',
    unlockHint: '系统升至 Lv.6「起卦测机」或破译残页壹后显现',
    body: '「街坊们都说我沈清晏十日前一夜人间蒸发了。错了——我根本没能走出永安老街。永安纸扎铺本就是锁住民国二十四年三煞潮汐的唯一『镇魂阵眼』，百鬼躁动那夜，我不得不亲手把残魂封进柜角那尊红袍纸人里，替整条老街硬顶了十年。」',
    secretNote: '批注：难怪柜角红袍纸人起身时只是凝视你的手腕——那不是杀意，是守望。'
  },
  {
    id: 'diary_3',
    code: '残页 · 叁',
    stage: 3,
    title: '梁上契灵 · 阿契真面目',
    costPts: 10,
    minDay: 6,
    minLevel: 7,
    prereqId: 'diary_2',
    unlockHint: '系统升至 Lv.7「沉香镇煞」或破译残页贰后显现',
    body: '「别再以为自己真是凌晨两点半『点开怪谈试玩包』才穿越进来的。你脑海里那个颁布日夜指标、用功德吊着你命的『阿契』，根本不是什么穿越金手指——它是沈氏先祖刻在梁木上的【镇魂契约残灵】。」',
    secretNote: '批注：当反噬读数逼近 100%，契约便判定新守铺人已成器，可永久封上老竹凳。'
  },
  {
    id: 'diary_4',
    code: '残页 · 肆',
    stage: 3,
    title: '纸身画皮 · 你的真实来历',
    costPts: 10,
    minDay: 9,
    minLevel: 8,
    prereqId: 'diary_3',
    unlockHint: '系统升至 Lv.8「古镜照影」或破译残页叁后显现',
    body: '「你从没怀疑过吗？为何头一天就能扎出老匠十年功的纸马？为何热包子尝不出味、指腹划破不见红血，非得每日吞一粒阳气锚定剂？——因为你本就是我沈清晏封魂前，不忍再拖无辜活人填契，用最后一口魂气与半生记忆糊出的【有灵完美替身纸人】。」',
    secretNote: '批注：泪痕与墨迹晕开——「孩子，我本想借你撑过此劫，却不忍你也困死在双红灯下。」'
  },
  {
    id: 'diary_5',
    code: '残页 · 伍',
    stage: 4,
    title: '破契之法 · 由纸化人',
    costPts: 10,
    minDay: 12,
    minLevel: 9,
    prereqId: 'diary_4',
    unlockHint: '系统升至 Lv.9「玄铁固门」或破译残页肆后显现',
    body: '「梁上契灵有一条连先祖都未算到的破绽：它只认阴债与交易，不认活人真心与亡魂感恩。若你到满阶合账时能攒下街坊信任（≥8）与夜客口碑（≥6）、清零把柄并压稳阴气（<10），便能以人间香火超度我这缕残魂、焚毁死契，由纸化人、生出真切心跳！」',
    secretNote: '终局密钥：集齐五篇沈清晏绝笔并达成五项硬指标，满阶合账将开启【真结局 · 阴阳两安】！'
  }
];

export interface CodexMilestoneDef {
  id: string;
  title: string;
  detail: string;
  rewardPts: number;
  target: number;
  kind: 'met' | 'intel' | 'traps' | 'skills' | 'viral_tokens' | 'diary' | 'level' | 'echoes';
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
    minLevel: 2,
    name: '熟手折纸',
    costPts: 18,
    tag: '初阶 · 匠艺',
    summary: '练熟老铺折纸手法，赶工不糙、精工省料。',
    effects: ['赶工省时不再增加阴气', '精工细作免额外耗料'],
    hookNote: '白天柜台工艺选择直接生效'
  },
  {
    id: 'craft_trim',
    branch: 'craft',
    tier: 2,
    minLevel: 5,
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
    minLevel: 9,
    prereq: 'craft_trim',
    name: '鬼斧扎神',
    costPts: 42,
    tag: '宗师 · 匠艺',
    summary: '扎活信手拈来，白昼倍速接单、入夜仪轨不费纸料。',
    effects: ['白天活人单工时 −1（最低 1）', '夜战正统仪轨/镇门免耗纸料', '夜单成功额外 +4 功德'],
    hookNote: '白天接单与夜战正统仪轨全程生效'
  },
  {
    id: 'craft_soul',
    branch: 'craft',
    tier: 4,
    minLevel: 10,
    prereq: 'craft_master',
    name: '化纸通灵',
    costPts: 56,
    tag: '秘传 · 匠艺',
    summary: '以心火入宣纸，纸活自带一分温润阳气，昼夜皆得厚报。',
    effects: ['白天精工/匠心交付额外 +15 现 · +4 功德', '夜单成功额外降阴气 −1'],
    hookNote: '白天精工交付与夜单结账生效'
  },

  // 二、观煞辩伪
  {
    id: 'sight_echo',
    branch: 'sight',
    tier: 1,
    minLevel: 4,
    name: '听声辨影',
    costPts: 18,
    tag: '初阶 · 观煞',
    summary: '辨出话音里的阴气破绽，诱杀诡一开口便露马脚。',
    effects: ['听完诱杀台词自动弹出破绽提示', '识破诱杀额外 +4 功德', '破绽扫描半价(5功德)且降阴气 −1'],
    hookNote: '入夜听对话与情报扫描直接生效'
  },
  {
    id: 'sight_omen',
    branch: 'sight',
    tier: 2,
    minLevel: 6,
    prereq: 'sight_echo',
    name: '望气知忌',
    costPts: 28,
    tag: '中阶 · 观煞',
    summary: '晨起望一眼门楣雾色，便知今夜来客忌讳。',
    effects: ['每日天明自动核实当夜禁忌', '免跑裁缝铺省 1 工时（含 D3 窄纸带）', '明日天机预演半价（4 功德）'],
    hookNote: '习得即刻生效，此后每日天明自动触发'
  },
  {
    id: 'sight_eye',
    branch: 'sight',
    tier: 3,
    minLevel: 8,
    prereq: 'sight_omen',
    name: '朱砂法眼',
    costPts: 42,
    tag: '宗师 · 观煞',
    summary: '一眼看透诡客命门，未动手先压低对方三分气焰。',
    effects: ['夜战初始局面 Threat0 −1（与铜铃叠加）', '白天「匠心守规」可容忍的阴气上限放宽 +4'],
    hookNote: '所有常规夜与顶格夜入场即时生效'
  },
  {
    id: 'sight_truth',
    branch: 'sight',
    tier: 4,
    minLevel: 10,
    prereq: 'sight_eye',
    name: '照骨破妄',
    costPts: 56,
    tag: '秘传 · 观煞',
    summary: '一眼照见皮囊之下的旧骨执念，伪装无所遁形。',
    effects: ['识破诱杀额外 +6 功德 · 阴气 −1', '夜初局面若因阴气增压则额外减压 −1'],
    hookNote: '识破诱杀与高阴气入夜生效'
  },

  // 三、镇煞仪轨
  {
    id: 'ward_flame',
    branch: 'ward',
    tier: 1,
    minLevel: 3,
    name: '借火定神',
    costPts: 18,
    tag: '初阶 · 主动技',
    summary: '借门楣双红灯与平安烛阳火稳住心神，无符亦能压场。',
    effects: ['夜战解锁主动技「技 · 借灯定神」', '每夜 1 次 · 零消耗 · 局面 −2 且阴气 −1'],
    hookNote: '夜里履约现场直接出现技能按钮'
  },
  {
    id: 'ward_heart',
    branch: 'ward',
    tier: 2,
    minLevel: 7,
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
    minLevel: 9,
    prereq: 'ward_heart',
    name: '阴阳敕令',
    costPts: 42,
    tag: '宗师 · 主动技',
    summary: '执老铺朱砂总敕行令，一手定乾坤、暗债随时可清。',
    effects: ['夜战解锁终极技「技 · 阴阳敕令」', '耗纸料 1 · 常规夜直推核心步骤且局面 −3（顶格夜局面 −3）', '收尾洗把柄半价（12 现）且不限次数'],
    hookNote: '常规/顶格夜战现场与收尾清账生效'
  },
  {
    id: 'ward_seal',
    branch: 'ward',
    tier: 4,
    minLevel: 11,
    prereq: 'ward_decree',
    name: '双灯封界',
    costPts: 56,
    tag: '秘传 · 主动技',
    summary: '合门楣双红灯与梁上镇魂契共鸣，立成无漏阳火界域。',
    effects: ['夜战解锁秘传技「秘 · 双灯封界」', '耗纸料 1 · 每夜 1 次 · 局面 −3 · 阴气 −2'],
    hookNote: '夜里履约现场直接出现秘传技能按钮'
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
  },
  {
    id: 'ms_level_7',
    title: '沉香镇煞 · 阿契升至 Lv.7',
    detail: '阿契等阶晋升至 Lv.7「沉香镇煞」',
    rewardPts: 24,
    target: 7,
    kind: 'level'
  },
  {
    id: 'ms_skill_9',
    title: '三系通玄 · 研习 9 项技能',
    detail: '在技能研习中学会 9 项纸火铺本领',
    rewardPts: 32,
    target: 9,
    kind: 'skills'
  },
  {
    id: 'ms_intel_9',
    title: '永安通志 · 集齐 9 份密档',
    detail: '解密全部 9 份小镇机密与深层秘卷',
    rewardPts: 35,
    target: 9,
    kind: 'intel'
  },
  {
    id: 'ms_echo_3',
    title: '人间烟火 · 触发 3 段老街因果回响',
    detail: '在老街茶楼、书肆、城隍堂或后巷听见 3 段昨夜因果回响',
    rewardPts: 18,
    target: 3,
    kind: 'echoes'
  }
];
