import type { CardIconKind, EndlessBlessingId, EndlessEdictId, GameState } from './types';

export interface EndlessEdictDef {
  id: EndlessEdictId;
  name: string;
  shortTag: string;
  detail: string;
}

export const ENDLESS_EDICTS: Record<EndlessEdictId, EndlessEdictDef> = {
  fog_clock: {
    id: 'fog_clock',
    name: '寒雾压灯',
    shortTag: '时辰−15%',
    detail: '本旬白昼与入夜倒计时额外缩短 15%，须更果断决策。'
  },
  heavy_omen: {
    id: 'heavy_omen',
    name: '重煞压局',
    shortTag: '夜局+1',
    detail: '本旬所有诡异夜单初始局面额外 +1（无尽夜上限 6），备足纸符与替纸人方稳妥。'
  },
  double_trap: {
    id: 'double_trap',
    name: '双诡叩门',
    shortTag: '双诱杀',
    detail: '本旬每晚混入 2 位诱杀诡与 1 位真诡客，谨防看走眼跨出门槛。'
  },
  damp_paper: {
    id: 'damp_paper',
    name: '纸贵潮湿',
    shortTag: '进货+5现·天明阴+1',
    detail: '本旬前街正规进货价格 +5 现金，且每日天明受潮阴气额外 +1。'
  },
  hungry_yin: {
    id: 'hungry_yin',
    name: '贪阴噬粮',
    shortTag: '旬末双耗粮',
    detail: '本旬第 5 日大煞夜结束后天明额外多耗 1 份生存口粮，务必提前囤粮。'
  },
  sealed_tongue: {
    id: 'sealed_tongue',
    name: '闭口禁言',
    shortTag: '问忌耗1人情',
    detail: '本旬向柳裁缝打听今夜禁忌须额外消耗 1 点人情，善用茶楼维系街坊往来。'
  }
};

export const ENDLESS_EDICT_LIST: EndlessEdictDef[] = Object.values(ENDLESS_EDICTS);

const EDICT_ORDER: EndlessEdictId[] = [
  'heavy_omen',
  'double_trap',
  'damp_paper',
  'fog_clock',
  'hungry_yin',
  'sealed_tongue'
];

/** D16–D20 = 第 1 旬，D21–D25 = 第 2 旬…… */
export function getEndlessWave(day: number): number {
  if (day <= 15) return 0;
  return Math.floor((day - 16) / 5) + 1;
}

/** 旬内日序：1, 2, 3（异闻潮）, 4, 5（大煞顶格夜） */
export function getWaveDayIndex(day: number): number {
  if (day <= 15) return 0;
  return ((day - 16) % 5) + 1;
}

export function isEndlessPeakDay(day: number): boolean {
  return day > 15 && getWaveDayIndex(day) === 5;
}

export function isEndlessViralDay(day: number): boolean {
  return day > 15 && getWaveDayIndex(day) === 3;
}

/** 1–3 旬激活 1 条律令，第 4 旬（D31+）起同时叠加 2 条律令 */
export function rollEndlessEdicts(wave: number): EndlessEdictId[] {
  if (wave <= 0) return [];
  const first = EDICT_ORDER[(wave - 1) % EDICT_ORDER.length];
  if (wave < 4) return [first];
  const second = EDICT_ORDER[(wave * 2 + 1) % EDICT_ORDER.length];
  if (second === first) {
    return [first, EDICT_ORDER[(wave * 2 + 2) % EDICT_ORDER.length]];
  }
  return [first, second];
}

export function hasEndlessEdict(state: Pick<GameState, 'endless' | 'endlessEdicts'>, id: EndlessEdictId): boolean {
  return Boolean(state.endless && state.endlessEdicts?.includes(id));
}

export function getWardDollCost(state: Pick<GameState, 'endless' | 'endlessWave'>): number {
  if (!state.endless) return 28;
  const wave = Math.max(1, state.endlessWave ?? 1);
  return 28 + wave * 4;
}

export function computeEndlessWaveBonus(wave: number): { pts: number; cash: number; score: number } {
  const w = Math.max(1, wave);
  return {
    pts: 18 + Math.min(24, w * 3),
    cash: 24 + Math.min(36, w * 4),
    score: 200 + w * 60
  };
}

const PEAK_ROTATION = [
  {
    orderId: 'n6_peak_bride',
    title: '纸新娘重临',
    weather: '血月唢呐',
    yiDay: '宜 净铺·备替纸人',
    yiNight: '【大煞】忌 掀红盖头',
    dayLine: '北巷再度飘来无声唢呐，本旬大煞夜将至，务必攒齐纸符与口粮。',
    nightLine: '红盖头与暗影并立门外，熬过今夜便可择机功成挂印或续守下一旬。'
  },
  {
    orderId: 'n10_temple_fair_peak',
    title: '百戏阴市再境',
    weather: '十里阴市',
    yiDay: '宜 备净纸·留工时',
    yiNight: '【大煞】忌 熄前两灯',
    dayLine: '长街鼓点未歇，十里阴市再度借路，本旬大煞夜即将压境。',
    nightLine: '游神仪仗再压门楣，稳住双红灯与平安烛方能闯过此旬！'
  },
  {
    orderId: 'n13_peak_empty_chair',
    title: '空椅残戏重开',
    weather: '残月戏风',
    yiDay: '宜 养神·备延更符',
    yiNight: '【大煞】忌 数屋里人',
    dayLine: '屋角又多出一把吱呀作响的空太师椅，本旬大煞夜须格外沉心。',
    nightLine: '冷清戏腔穿透青瓦，只看戏、莫数人，扛过三回合即破旬关！'
  },
  {
    orderId: 'n15_final_ledger',
    title: '冥墟巡账复审',
    weather: '阴阳交昼',
    yiDay: '宜 清把柄·囤口粮',
    yiNight: '【大煞】冥墟总账复审',
    dayLine: '纸马童提示冥墟账司今夜复审老铺，把柄未清将额外增压。',
    nightLine: '总账复审再临，稳住双灯与平安烛，守住永安百年招牌！'
  }
] as const;

const REGULAR_ROTATION = [
  'n7_mirror_guest',
  'n8_shadow_tailor',
  'n9_lantern_child',
  'n11_ash_collector',
  'n12_drowned_ferry',
  'n14_quiet_borrower',
  'n5_old_account',
  'n4_cross_alley'
] as const;

const VIRAL_ROTATION = [
  'n_vir_courier',
  'n_vir_surgeon',
  'n_vir_senior',
  'n_vir_zodiac_goat',
  'n_vir_jester',
  'n_vir_drowned_student',
  'n_vir_puppets'
] as const;

const ENDLESS_WEATHERS = ['浓雾封街', '细雨寒剪', '阴风低气压', '霜雾还旧', '寒江涨潮'] as const;

export function getEndlessPeakSpec(wave: number) {
  return PEAK_ROTATION[(Math.max(1, wave) - 1) % PEAK_ROTATION.length];
}

export function getEndlessRegularNightOrderId(day: number): string {
  const wave = getEndlessWave(day);
  const idx = getWaveDayIndex(day);
  if (idx === 5) {
    return getEndlessPeakSpec(wave).orderId;
  }
  const offset = (wave - 1) * 4 + (idx - 1);
  return REGULAR_ROTATION[offset % REGULAR_ROTATION.length];
}

export function getEndlessViralNightOrderId(day: number): string | null {
  if (!isEndlessViralDay(day)) return null;
  const wave = getEndlessWave(day);
  return VIRAL_ROTATION[(wave - 1) % VIRAL_ROTATION.length];
}

export function getEndlessDayMeta(day: number): {
  title: string;
  weather: string;
  yiDay: string;
  yiNight: string;
  dayLine: string;
  nightLine: string;
} {
  const wave = getEndlessWave(day);
  const idx = getWaveDayIndex(day);
  if (idx === 5) {
    const peak = getEndlessPeakSpec(wave);
    return {
      title: `第${wave}旬 · ${peak.title}`,
      weather: peak.weather,
      yiDay: peak.yiDay,
      yiNight: peak.yiNight,
      dayLine: peak.dayLine,
      nightLine: peak.nightLine
    };
  }
  const weather = ENDLESS_WEATHERS[(day - 16) % ENDLESS_WEATHERS.length];
  if (idx === 3) {
    return {
      title: `第${wave}旬 · 异闻奇客潮`,
      weather,
      yiDay: '宜 备符·用法器',
      yiNight: '忌 轻信出门·三客同至',
      dayLine: `无尽第 ${wave} 旬中段，老街传闻四起，今夜将有异闻奇客与诱杀诡齐叩铺门。`,
      nightLine: '异闻奇客踏雾登门，先听清经过、善用红绳铜镜辨真伪再决断。'
    };
  }
  return {
    title: `第${wave}旬 · 长夜守铺`,
    weather,
    yiDay: '宜 轮换接单·整备资粮',
    yiNight: '忌 失守禁忌·盲目开门',
    dayLine: `无尽守铺第 ${day} 日（第 ${wave} 旬 · ${idx}/5），趁白昼积攒现金、纸料与口粮应对旬末大煞。`,
    nightLine: `第 ${wave} 旬夜色深沉，门外叩门声再起，听清来意再定接拒。`
  };
}

export function formatEndlessEdictsSummary(edicts: EndlessEdictId[] | undefined): string {
  if (!edicts || edicts.length === 0) return '无额外律令';
  return edicts.map((id) => `${ENDLESS_EDICTS[id].name}（${ENDLESS_EDICTS[id].shortTag}）`).join(' · ');
}

export function getEndlessRankTitle(day: number, score: number): string {
  if (day >= 35 || score >= 1800) return '百年镇魂宗师';
  if (day >= 25 || score >= 1000) return '长夜定鼎掌柜';
  if (day >= 20 || score >= 500) return '永安守旬名匠';
  return '无尽守灯新人';
}

export interface EndlessBlessingDef {
  id: EndlessBlessingId;
  name: string;
  tag: string;
  icon: CardIconKind;
  shortEffect: string;
  detail: string;
  stats: Array<{ label: string; value: string; tone: 'gain' | 'pts' }>;
}

export const ENDLESS_BLESSINGS: Record<EndlessBlessingId, EndlessBlessingDef> = {
  blessing_ember_lantern: {
    id: 'blessing_ember_lantern',
    name: '长明灯芯',
    tag: '镇煞赐福',
    icon: 'lantern',
    shortEffect: '夜初局面 −1 · 晨阴 −1',
    detail: '每夜进场初始局面额外 −1（不占被动上限），每日天明额外清阴 −1，立清阴气 −1。',
    stats: [
      { label: '夜初局', value: '−1', tone: 'pts' },
      { label: '每日阴', value: '−1', tone: 'gain' }
    ]
  },
  blessing_cinnabar_hand: {
    id: 'blessing_cinnabar_hand',
    name: '朱砂快手',
    tag: '经营赐福',
    icon: 'scissors',
    shortEffect: '白单现+8 · 功德+3',
    detail: '白昼每完成 1 笔活人委托额外获现金 +8、功德 +3，立赠上等纸料 +2。',
    stats: [
      { label: '白单现', value: '+8', tone: 'gain' },
      { label: '白单德', value: '+3', tone: 'pts' }
    ]
  },
  blessing_ward_craft: {
    id: 'blessing_ward_craft',
    name: '替身纸工',
    tag: '仪轨赐福',
    icon: 'charm',
    shortEffect: '净纸压局+1 · 每旬赠符',
    detail: '夜战「用净纸稳住局面」压局效果额外 +1；立赠且此后每旬初另赠朱砂安神符 ×1。',
    stats: [
      { label: '净纸压局', value: '+1', tone: 'pts' },
      { label: '每旬符', value: '+1', tone: 'gain' }
    ]
  },
  blessing_iron_nerve: {
    id: 'blessing_iron_nerve',
    name: '镇魂胆气',
    tag: '帮手赐福',
    icon: 'helper',
    shortEffect: '小栓免怯 · 搭手压局+1',
    detail: '伙计小栓夜班搭手免掉胆量且压局额外 +1（立回满胆量；未雇小栓则立赠 35 现金）。',
    stats: [
      { label: '小栓压局', value: '+1', tone: 'pts' },
      { label: '夜班胆量', value: '免损', tone: 'gain' }
    ]
  },
  blessing_spirit_well: {
    id: 'blessing_spirit_well',
    name: '灵泉供米',
    tag: '资粮赐福',
    icon: 'supply',
    shortEffect: '每旬赠粮+2 · 纸料+4',
    detail: '立赠且此后每旬初补给生存口粮 +2、纸料 +4，从容化解「贪阴噬粮」与「纸贵潮湿」。',
    stats: [
      { label: '每旬口粮', value: '+2', tone: 'pts' },
      { label: '每旬纸料', value: '+4', tone: 'gain' }
    ]
  },
  blessing_eye_of_yin: {
    id: 'blessing_eye_of_yin',
    name: '照煞阴眼',
    tag: '观煞赐福',
    icon: 'mirror',
    shortEffect: '每日知忌 · 破诡+6德',
    detail: '每日天明自动洞察今夜正规禁忌；识破门外诱杀诡额外奖功德 +6、无尽功绩 +60。',
    stats: [
      { label: '自动知忌', value: '常驻', tone: 'gain' },
      { label: '破诡加赏', value: '+6德', tone: 'pts' }
    ]
  },
  blessing_merit_bell: {
    id: 'blessing_merit_bell',
    name: '功德金铃',
    tag: '厚赏赐福',
    icon: 'deity',
    shortEffect: '夜单成功 +8德/+80分',
    detail: '每场诡异夜单履约成功额外赏赐功德 +8、无尽功绩 +80，立赠功德 +8。',
    stats: [
      { label: '夜单功德', value: '+8', tone: 'pts' },
      { label: '无尽功绩', value: '+80', tone: 'gain' }
    ]
  },
  blessing_blood_pact: {
    id: 'blessing_blood_pact',
    name: '借更延寿',
    tag: '底牌赐福',
    icon: 'ledger',
    shortEffect: '每旬延更符 · 压下免把柄',
    detail: '立赠且此后每旬初赠镇煞延更符 ×1（上限升至 3 张）；夜战「托人压下」不再留把柄。',
    stats: [
      { label: '每旬延更', value: '+1', tone: 'pts' },
      { label: '托人压下', value: '免把柄', tone: 'gain' }
    ]
  }
};

export const ENDLESS_BLESSING_LIST: EndlessBlessingDef[] = Object.values(ENDLESS_BLESSINGS);

const BLESSING_ORDER: EndlessBlessingId[] = [
  'blessing_ember_lantern',
  'blessing_cinnabar_hand',
  'blessing_ward_craft',
  'blessing_spirit_well',
  'blessing_eye_of_yin',
  'blessing_merit_bell',
  'blessing_iron_nerve',
  'blessing_blood_pact'
];

export function hasEndlessBlessing(
  state: Pick<GameState, 'endless' | 'endlessBlessings'>,
  id: EndlessBlessingId
): boolean {
  return Boolean(state.endless && state.endlessBlessings?.includes(id));
}

export function rollEndlessBlessingChoices(
  wave: number,
  owned: EndlessBlessingId[] = []
): EndlessBlessingId[] {
  const pool = BLESSING_ORDER.filter((id) => !owned.includes(id));
  if (pool.length <= 3) return [...pool];
  const start = (Math.max(1, wave) * 3 - 2) % pool.length;
  const picked: EndlessBlessingId[] = [];
  const step = pool.length >= 6 ? 2 : 1;
  let idx = start;
  while (picked.length < 3) {
    const candidate = pool[idx % pool.length];
    if (!picked.includes(candidate)) {
      picked.push(candidate);
    }
    idx += step;
  }
  return picked;
}

export function formatEndlessBlessingsSummary(blessings: EndlessBlessingId[] | undefined): string {
  if (!blessings || blessings.length === 0) return '尚未择取赐福';
  return blessings.map((id) => ENDLESS_BLESSINGS[id]?.name ?? id).join(' · ');
}
