export interface StreetSupplyDef {
  id: string;
  vendor: string;
  title: string;
  costAp: number;
  costM: number;
  gainS: number;
  dropYin: number;
  detail: string;
}

export const STREET_SUPPLIES: StreetSupplyDef[] = [
  {
    id: 'supply_small',
    vendor: '镇集杂货',
    title: '进一小捆普通纸料',
    costAp: 1,
    costM: 10,
    gainS: 4,
    dropYin: 0,
    detail: '工时 −1 · 现金 −10 · 纸料 +4'
  },
  {
    id: 'supply_large',
    vendor: '镇集杂货',
    title: '进一大捆普通纸料',
    costAp: 1,
    costM: 22,
    gainS: 10,
    dropYin: 0,
    detail: '工时 −1 · 现金 −22 · 纸料 +10'
  },
  {
    id: 'supply_lin_clean',
    vendor: '林医生诊所',
    title: '特配药香纸料包',
    costAp: 1,
    costM: 18,
    gainS: 3,
    dropYin: 1,
    detail: '工时 −1 · 现金 −18 · 纸料 +3 · 阴气 −1'
  }
];

export const TEAHOUSE_GOSSIPS: string[] = [
  '茶客压低嗓音说：北巷每逢红白冲煞便闻无声唢呐，切记只看灯影莫看红盖头。',
  '老掌柜邻座念叨：这整条骑楼街唯有纸扎铺门楣「纸」「火」双红灯与柜台平安烛常年不灭，出了门槛便不作数。',
  '跑码头客商嘀咕：镇西城隍香火堂的铁炉压煞最灵，手头阴气重时去上三炷香比吃药还管用。',
  '几个老街坊议论：墨香书肆的老学究藏着几册民国旧县志，里头记着老镇十里阴市的旧约。',
  '茶博士倒茶时顺口提点：夜里叩门若有人催你吹灯出门办事，十成十是披皮索命的诱杀诡。',
  '靠窗的老篾匠叹气：大庙会前后的夜单最耗心神，早些在系统里研习本领或备好安神符才稳妥。'
];

export interface AlleyFindDef {
  id: string;
  title: string;
  rewardKind: 'paper' | 'cash' | 'talisman' | 'pts';
  amount: number;
  narrative: string;
}

export const ALLEY_FINDS: AlleyFindDef[] = [
  {
    id: 'alley_paper',
    title: '石龛后拾得无主净纸',
    rewardKind: 'paper',
    amount: 2,
    narrative: '你在老槐巷土地小龛后翻出半捆防潮油纸包着的净宣纸（纸料 +2）。'
  },
  {
    id: 'alley_cash',
    title: '青石缝捡到旧铜洋',
    rewardKind: 'cash',
    amount: 14,
    narrative: '在老槐树根石缝里摸出一小袋蒙尘旧铜钱与银毫，拿到杂货铺换了现钱（现金 +14）。'
  },
  {
    id: 'alley_talisman',
    title: '旧瓦檐下得残存安神符',
    rewardKind: 'talisman',
    amount: 1,
    narrative: '从石牌坊旧檐缝里抽出一张朱砂未褪的老师傅安神纸符，修整后堪用（安神纸符 +1）。'
  },
  {
    id: 'alley_trace',
    title: '巷壁发现诡异旧刻痕',
    rewardKind: 'pts',
    amount: 8,
    narrative: '你在深巷青砖壁上拓下一段罕见民俗诡纹，阿契自动收录结算（功德 +8）。'
  }
];

export type StreetEchoSpot = 'teahouse' | 'bookstore' | 'shrine' | 'alley' | 'tailor';

export interface StreetCausalEchoDef {
  id: string;
  spot: StreetEchoSpot;
  minDay: number;
  requiredSuccessDay?: number;
  requiredTokenId?: string;
  title: string;
  narrative: string;
  delta: {
    m?: number;
    s?: number;
    h?: number;
    f?: number;
    ty?: number;
    pts?: number;
  };
}

/** 老街跨日因果回响：昨夜履约与善缘在次日老街茶楼、书肆、城隍堂、后巷与裁缝铺留下真实回声 */
export const STREET_CAUSAL_ECHOES: StreetCausalEchoDef[] = [
  {
    id: 'echo_d2_wu',
    spot: 'teahouse',
    minDay: 3,
    requiredSuccessDay: 2,
    title: '抽查告示被撕',
    narrative: '茶楼熟客压低嗓音聊起：镇府贴在街口的移风易俗抽查告示，今早不知被谁悄悄撕了半截（信任 +1 · 阴气 −1）。',
    delta: { ty: 1, h: -1 }
  },
  {
    id: 'echo_d3_ajie',
    spot: 'bookstore',
    minDay: 4,
    requiredSuccessDay: 3,
    title: '阿杰改剪致敬短片',
    narrative: '书肆老学究举着手机笑：阿杰连夜把探店片改成《永安老手艺》，引来几个慕名逛街的外乡客（现金 +18 · 功德 +6）。',
    delta: { m: 18, pts: 6 }
  },
  {
    id: 'echo_d5_account',
    spot: 'shrine',
    minDay: 6,
    requiredSuccessDay: 5,
    title: '香案旧铜钱',
    narrative: '五日旧账清白落印后，城隍香案边莫名多出两枚沾着微温朱砂的古铜钱（功德 +8 · 人情 +1）。',
    delta: { pts: 8, f: 1 }
  },
  {
    id: 'echo_d6_bride',
    spot: 'teahouse',
    minDay: 7,
    requiredSuccessDay: 6,
    title: '茉莉压惊茶',
    narrative: '茶馆老板娘神色复杂地多斟了一盏滚热茉莉茶：“昨夜北巷那声唢呐……全街就你铺子的红灯没抖。”（阴气 −2 · 人情 +1）',
    delta: { h: -2, f: 1 }
  },
  {
    id: 'echo_d8_tailor',
    spot: 'tailor',
    minDay: 9,
    requiredSuccessDay: 8,
    title: '柳裁缝的半卷净宣',
    narrative: '柳裁缝指尖掠过你手背，停顿半秒轻声问：“这双手裁起纸来，是不是一点不疼？”临走塞给你两卷上好净宣（纸料 +2 · 阴气 −1）。',
    delta: { s: 2, h: -1 }
  },
  {
    id: 'echo_d10_temple',
    spot: 'shrine',
    minDay: 11,
    requiredSuccessDay: 10,
    title: '城隍长明灯自行挑亮',
    narrative: '十里阴市安然过境次日，城隍案前长明灯无风自明，香灰凝作一线青烟（阴气 −2 · 功德 +10）。',
    delta: { h: -2, pts: 10 }
  },
  {
    id: 'echo_d11_boatman',
    spot: 'alley',
    minDay: 12,
    requiredTokenId: 'bridge_lantern_oar',
    title: '渡口空船不再下沉',
    narrative: '老船工红着眼眶托人捎来湿漉漉的竹篾与净纸：“渡口拴着那艘空乌篷船……三十年来头一回，昨夜没自己往下沉两寸。”（纸料 +2 · 信任 +2 · 阴气 −1）',
    delta: { s: 2, ty: 2, h: -1 }
  },
  {
    id: 'echo_d13_opera',
    spot: 'alley',
    minDay: 14,
    requiredSuccessDay: 13,
    title: '后台半张朱砂戏单',
    narrative: '古戏楼后巷石阶上压着半张《游园惊梦》朱砂旧戏单，折痕里封着一缕安神沉香（功德 +12 · 阴气 −2）。',
    delta: { pts: 12, h: -2 }
  },
  {
    id: 'echo_d14_liu_thread',
    spot: 'tailor',
    minDay: 14,
    title: '左腕十年压线红绳',
    narrative: '柳裁缝抬起老铁剪，亲手剪下左腕那截陪了她十年的沈清晏朱砂红线，细细系在你铺门门闩上：“十年前我没留住老沈，明夜换这条线替你压门。”（阴气 −3 · 人情 +1）',
    delta: { h: -3, f: 1 }
  }
];
