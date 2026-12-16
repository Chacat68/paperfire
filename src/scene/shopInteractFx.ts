import type { GameState, SystemLevelId } from '../data/types';

export type ShopPropId =
  | 'lantern_left'
  | 'lantern_right'
  | 'window_left'
  | 'window_right'
  | 'incense_burner'
  | 'candle_lamp'
  | 'paper_horse'
  | 'paper_doll'
  | 'lintel_bells'
  | 'counter_wood'
  | 'doorway';

export type ShopActionFxKind =
  | 'craft'
  | 'candle'
  | 'incense'
  | 'door_ward'
  | 'doll_rite'
  | 'upgrade'
  | 'bell_ring'
  | 'omen_chill'
  | 'door_open';

export type ShopPropSfxKind = 'lantern' | 'incense' | 'flame' | 'paper' | 'bell' | 'wood' | 'creak';

export interface ShopPropTriggerResult {
  propId: ShopPropId;
  clickCount: number;
  title: string;
  whisper: string;
  eerie: boolean;
  sfx: ShopPropSfxKind;
  screenX: number;
  screenY: number;
}

export interface ShopPropHoverInfo {
  propId: ShopPropId;
  label: string;
  screenX: number;
  screenY: number;
}

export interface ShopLightingMod {
  l1OffsetX: number;
  l2OffsetX: number;
  l1Boost: number;
  l2Boost: number;
  candleBoost: number;
  roomWarmth: number;
  chillDim: number;
}

interface ShopPropDef {
  id: ShopPropId;
  bx: number;
  by: number;
  rx: number;
  ry: number;
  hoverOffsetY: number;
  auraRgb: string;
  nightAuraRgb: string;
  sfx: ShopPropSfxKind;
}

const SHOP_PROPS: ShopPropDef[] = [
  {
    id: 'lantern_left',
    bx: 0.205,
    by: 0.21,
    rx: 0.058,
    ry: 0.105,
    hoverOffsetY: 0.11,
    auraRgb: '226, 84, 58',
    nightAuraRgb: '238, 72, 52',
    sfx: 'lantern'
  },
  {
    id: 'lantern_right',
    bx: 0.795,
    by: 0.21,
    rx: 0.058,
    ry: 0.105,
    hoverOffsetY: 0.11,
    auraRgb: '226, 84, 58',
    nightAuraRgb: '238, 72, 52',
    sfx: 'lantern'
  },
  {
    id: 'window_left',
    bx: 0.295,
    by: 0.44,
    rx: 0.058,
    ry: 0.175,
    hoverOffsetY: -0.02,
    auraRgb: '154, 206, 206',
    nightAuraRgb: '124, 186, 198',
    sfx: 'wood'
  },
  {
    id: 'window_right',
    bx: 0.705,
    by: 0.44,
    rx: 0.058,
    ry: 0.175,
    hoverOffsetY: -0.02,
    auraRgb: '154, 206, 206',
    nightAuraRgb: '124, 186, 198',
    sfx: 'wood'
  },
  {
    id: 'incense_burner',
    bx: 0.105,
    by: 0.645,
    rx: 0.078,
    ry: 0.095,
    hoverOffsetY: -0.095,
    auraRgb: '124, 186, 184',
    nightAuraRgb: '134, 206, 204',
    sfx: 'incense'
  },
  {
    id: 'candle_lamp',
    bx: 0.875,
    by: 0.655,
    rx: 0.082,
    ry: 0.115,
    hoverOffsetY: -0.105,
    auraRgb: '246, 178, 88',
    nightAuraRgb: '252, 166, 76',
    sfx: 'flame'
  },
  {
    id: 'paper_horse',
    bx: 0.905,
    by: 0.44,
    rx: 0.085,
    ry: 0.145,
    hoverOffsetY: -0.10,
    auraRgb: '224, 212, 182',
    nightAuraRgb: '158, 206, 206',
    sfx: 'paper'
  },
  {
    id: 'paper_doll',
    bx: 0.165,
    by: 0.48,
    rx: 0.068,
    ry: 0.155,
    hoverOffsetY: -0.10,
    auraRgb: '198, 174, 148',
    nightAuraRgb: '188, 78, 66',
    sfx: 'paper'
  },
  {
    id: 'lintel_bells',
    bx: 0.50,
    by: 0.15,
    rx: 0.19,
    ry: 0.082,
    hoverOffsetY: 0.085,
    auraRgb: '228, 176, 98',
    nightAuraRgb: '232, 164, 86',
    sfx: 'bell'
  },
  {
    id: 'doorway',
    bx: 0.50,
    by: 0.47,
    rx: 0.118,
    ry: 0.205,
    hoverOffsetY: 0.0,
    auraRgb: '148, 198, 198',
    nightAuraRgb: '184, 72, 60',
    sfx: 'creak'
  },
  {
    id: 'counter_wood',
    bx: 0.50,
    by: 0.86,
    rx: 0.24,
    ry: 0.082,
    hoverOffsetY: -0.065,
    auraRgb: '214, 158, 96',
    nightAuraRgb: '198, 132, 74',
    sfx: 'wood'
  }
];

interface FxParticle {
  kind: 'ember' | 'smoke' | 'paper' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  age: number;
  life: number;
  rot: number;
  vrot: number;
  rgb: string;
  hasHole?: boolean;
}

interface FxRipple {
  x: number;
  y: number;
  r0: number;
  r1: number;
  age: number;
  life: number;
  rgb: string;
  lineWidth: number;
  squashY: number;
  dashed?: boolean;
}

interface FxSealFlash {
  x: number;
  y: number;
  char: string;
  age: number;
  life: number;
  rgb: string;
  size: number;
}

interface FxGlint {
  x: number;
  y: number;
  age: number;
  life: number;
  rgb: string;
  twinOffset: number;
}

interface FxSweep {
  kind: 'upgrade' | 'ward' | 'omen' | 'warmth' | 'window_beam';
  age: number;
  life: number;
  x?: number;
  y?: number;
  dir?: number;
  eerie?: boolean;
}

const BACKDROP_W = 1600;
const BACKDROP_H = 900;

/** Maps normalized 0..1 coordinates on the 16:9 shop backdrop to screen pixels (matching object-fit: cover; object-position: 50% 48%) */
export function backdropToScreen(
  bx: number,
  by: number,
  viewW: number,
  viewH: number
): [number, number] {
  const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
  const drawW = BACKDROP_W * scale;
  const drawH = BACKDROP_H * scale;
  const offX = (viewW - drawW) * 0.5;
  const offY = (viewH - drawH) * 0.48;
  return [offX + bx * drawW, offY + by * drawH];
}

export function screenToBackdrop(
  sx: number,
  sy: number,
  viewW: number,
  viewH: number
): [number, number] {
  const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
  const drawW = BACKDROP_W * scale;
  const drawH = BACKDROP_H * scale;
  const offX = (viewW - drawW) * 0.5;
  const offY = (viewH - drawH) * 0.48;
  return [(sx - offX) / drawW, (sy - offY) / drawH];
}

export function hotspotKeyToProp(key: string | null | undefined): ShopPropId | null {
  switch (key) {
    case 'lamp':
      return 'candle_lamp';
    case 'doll':
      return 'paper_doll';
    case 'paper':
      return 'paper_horse';
    case 'door':
      return 'doorway';
    case 'book':
    case 'plaque':
    case 'phone':
      return 'counter_wood';
    default:
      return null;
  }
}

export function actionIdToShopFx(actionId: string): ShopActionFxKind | null {
  if (actionId.startsWith('craft_')) return 'craft';
  if (
    actionId === 'peak-trim-lamps' ||
    actionId === 'calm-flame' ||
    actionId === 'skill-ward-flame' ||
    actionId === 'use-strip' ||
    actionId === 'guard' ||
    actionId === 'settle_hire_helper' ||
    actionId === 'settle_calm_helper'
  ) {
    return 'candle';
  }
  if (actionId === 'incense' || actionId === 'use-talisman' || actionId === 'settle_clean_shop') return 'incense';
  if (actionId === 'ward-door' || actionId === 'seal' || actionId === 'night' || actionId === 'settle_plan_rest') {
    return 'door_ward';
  }
  if (actionId === 'open_street') return 'door_open';
  if (actionId === 'settle_use_card_chen') return 'upgrade';
  if (
    actionId === 'seat' ||
    actionId === 'improvise' ||
    actionId === 'place-horse' ||
    actionId === 'use-ward-doll' ||
    actionId === 'rite-orthodox' ||
    actionId === 'peak-veil-ward' ||
    actionId === 'use-paper' ||
    actionId === 'deliver' ||
    actionId === 'identify' ||
    actionId === 'settle_tidy_free'
  ) {
    return 'doll_rite';
  }
  if (
    actionId.startsWith('vir-') ||
    actionId === 'burn-five-diaries' ||
    actionId === 'skill-ward-decree' ||
    actionId === 'settle_wash_handle'
  ) {
    return 'bell_ring';
  }
  return null;
}

export function createShopInteractController() {
  const particles: FxParticle[] = [];
  const ripples: FxRipple[] = [];
  const seals: FxSealFlash[] = [];
  const glints: FxGlint[] = [];
  const sweeps: FxSweep[] = [];

  const clickCounters = new Map<ShopPropId, number>();

  // Pendulum & lighting energies
  let leftLanternAmp = 0;
  let leftLanternPhase = 0;
  let rightLanternAmp = 0;
  let rightLanternPhase = 0;
  let candleEnergy = 0;
  let roomWarmth = 0;
  let chillDim = 0;
  let incenseBoost = 0;
  let nextAmbientSmokeAt = 0;

  // Hover state
  let hoveredProp: ShopPropId | null = null;
  let linkedProp: ShopPropId | null = null;
  let hoverFade = 0;
  let lastFocusedProp: ShopPropId | null = null;
  let nextHoverSparkAt = 0;

  // Pointer wake for subtle dust disturbance
  let pointerX = -9999;
  let pointerY = -9999;
  let pointerVx = 0;
  let pointerVy = 0;

  function clampParticles() {
    while (particles.length > 140) particles.shift();
    while (ripples.length > 26) ripples.shift();
    while (seals.length > 6) seals.shift();
    while (glints.length > 6) glints.shift();
    while (sweeps.length > 4) sweeps.shift();
  }

  function propDefById(id: ShopPropId): ShopPropDef {
    return SHOP_PROPS.find((p) => p.id === id) ?? SHOP_PROPS[0];
  }

  function getPropLabel(id: ShopPropId, state: GameState, night: boolean, shopLevel: SystemLevelId): string {
    switch (id) {
      case 'lantern_left':
        return night ? '晃动「纸」灯笼' : '轻拂左檐红灯';
      case 'lantern_right':
        return night ? '晃动「火」灯笼' : '轻拂右檐红灯';
      case 'window_left':
        return night ? '贴窗窥看西巷' : '轻叩左格木窗';
      case 'window_right':
        return night ? '贴窗窥看东巷' : '轻叩右格木窗';
      case 'incense_burner':
        return night ? '拨灰续定神香' : '拂烟看铜香炉';
      case 'candle_lamp':
        return night ? '挑亮平安红烛' : '拨亮煤油灯芯';
      case 'paper_horse':
        return shopLevel >= 10 ? '查看右珍料柜' : '轻抚架上白纸马';
      case 'paper_doll':
        return shopLevel >= 5 || state.upgrades.includes('tall_cabinet')
          ? '叩看百子纸柜'
          : '打量龛中纸人';
      case 'lintel_bells':
        return shopLevel >= 6 || state.upgrades.includes('copper_bell')
          ? '轻振门楣铜铃'
          : '仰观永安门楣';
      case 'doorway':
        return night
          ? state.upgrades.includes('iron_bolt')
            ? '试探玄铁门闩'
            : '隔门缝察外雾'
          : '窥看门外街雾';
      case 'counter_wood':
        return '轻叩老榆木柜台';
    }
  }

  function pickPropWhisper(
    id: ShopPropId,
    state: GameState,
    night: boolean,
    shopLevel: SystemLevelId,
    count: number
  ): { title: string; whisper: string; eerie: boolean } {
    const highYin = state.h >= 8;
    const hasBell = state.upgrades.includes('copper_bell') || shopLevel >= 6;
    const hasBolt = state.upgrades.includes('iron_bolt');
    const hasCabinet = state.upgrades.includes('tall_cabinet') || shopLevel >= 5;

    const pick = (arr: string[]) => arr[count % arr.length];

    switch (id) {
      case 'lantern_left':
      case 'lantern_right': {
        const title = id === 'lantern_left' ? '檐下「纸」灯' : '檐下「火」灯';
        if (highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '红灯微晃，灯面纸壳上隐约浮出一只湿冷掌印。',
              '灯芯骤缩成豆，摇曳的红影竟比人多出一道。',
              '红光扫过梁柱，暗处仿佛有什么连忙缩回阴影里。'
            ])
          };
        }
        if (night) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '红灯轻轻晃了三下，门外青雾被朱砂灯晕逼退半步。',
              '灯穗沙沙拂动，照得门槛上的水汽泛起暗红微光。',
              '暖红灯影一荡，长街深处似乎有脚步顿了一拍。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '轻推红纸灯笼，竹骨微微作响，暖光在梁间晃开一圈。',
            '宣纸灯面还留着陈年浆糊与檀香的旧味。',
            '两盏红灯一左一右悬着，替阴冷老街撑出一点阳气。'
          ])
        };
      }

      case 'window_left':
      case 'window_right': {
        const title = id === 'window_left' ? '西侧步步锦窗' : '东侧步步锦窗';
        if (highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '指尖刚触到窗纸，外头猛地贴上一道湿冷掌影，转瞬又化进浓雾。',
              '窗纸无风鼓动，像是有人正隔着一层薄宣纸朝里吹气。',
              '格窗缝隙渗入刺骨寒雾，窗棂上凝起一层极细的白霜。'
            ])
          };
        }
        if (night) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '贴近木格往外细看，对面骑楼屋檐下似有道瘦长黑影刚转过身去。',
              '冷白月光斜透窗纸，把步步锦格子投成一道道细密墨影。',
              '轻叩窗棂两声，巷子深处立刻静得连风声都停了半拍。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '指节轻叩步步锦窗棂，薄宣窗纸微微发颤，一缕青白晨雾斜斜透进。',
            '透过窗格望见骑楼青瓦湿润发亮，老镇街市刚透出几分人声。',
            '老窗棂涂过桐油，防潮避湿，是守住满屋纸扎的头一道屏风。'
          ])
        };
      }

      case 'incense_burner': {
        const title = '柜台铜香炉';
        if (highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '指尖轻拨香灰，三缕青烟竟笔直拧成一股，直往门缝里钻。',
              '香头忽明忽暗，炉壁摸上去冰凉得像刚从井底捞出。',
              '香灰无风自陷半寸，仿佛暗处有人替你摁灭了半截。'
            ])
          };
        }
        if (night) {
          return {
            title,
            eerie: false,
            whisper: pick([
              '轻叩炉耳，三点朱红香头齐齐一亮，清苦檀香散开满堂。',
              '青烟打着旋升向横梁，胸口那股发沉的寒意松了几分。',
              '老铜炉嗡地轻鸣一声，门边浮动的冷雾微微散开。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '拨平炉中旧灰，一缕细直青烟袅袅升上梁头。',
            '铜炉虽旧，却擦得油亮，淡淡松烟味让人心神渐定。',
            '炉腹刻着模糊的「永安」小篆，指腹拂过尚有余温。'
          ])
        };
      }

      case 'candle_lamp': {
        const title = night ? '案头平安烛' : '柜角煤油灯';
        if (highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '挑亮灯芯的刹那，火苗泛青一颤，蜡泪无风滚落半寸。',
              '烛火猛地蹿高，映得你身后影子拉长到天花板上。',
              '灯罩内壁凝起薄霜，火舌噼啪爆出一粒血红灯花。'
            ])
          };
        }
        if (night) {
          return {
            title,
            eerie: false,
            whisper: pick([
              '稳手挑亮平安红烛，暖橙火舌猛地一涨，照亮整张木案。',
              '火苗噼啪轻爆，四下潜伏的阴冷黑影齐齐往墙角退了一寸。',
              '平安烛火稳如豆珠，是子夜守铺最靠得住的一线阳火。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '微微拧高灯芯，琥珀暖光在玻璃罩里明亮了一圈。',
            '一缕温热煤油香散开，手边剪刀与红纸都镀上暖边。',
            '白天也留着一豆长明火，老辈说纸扎铺最忌断火。'
          ])
        };
      }

      case 'paper_horse': {
        const title = shopLevel >= 10 ? '珍料百子右柜' : '架上白纸马';
        if (shopLevel >= 10) {
          return {
            title,
            eerie: false,
            whisper: pick([
              '轻推珍料屉角，上等朱砂宣纸叠得齐整，隐有墨香。',
              '高阶百子柜分门别类，镇煞符纸与贡品净料一应俱全。'
            ])
          };
        }
        if (night || highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '指尖刚掠过纸马竹骨，它未点的纸眼竟似朝门口偏了半分。',
              '架上白纸马纹丝未动，耳畔却恍惚闪过一声极轻的蹄响。',
              '纸马背鞍落了层细灰，摸上去却带着一丝说不清的潮气。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '竹篾骨架绑得紧实，白宣纸面还留着刚刷过浆糊的清气。',
            '纸马眼眶留白未点——老师傅交待过，未到送行切莫点睛。',
            '轻拂马鬃，几星细碎白纸屑顺着光柱缓缓飘落。'
          ])
        };
      }

      case 'paper_doll': {
        const title = hasCabinet ? '百子珍料纸柜' : '左龛红衣纸人';
        if (hasCabinet) {
          return {
            title,
            eerie: night && highYin,
            whisper:
              night && highYin
                ? '柜屉深处忽然传来极轻的抓挠纸响，拉开却只见一叠黄表纸。'
                : pick([
                    '轻叩百子柜门，满柜净纸与朱砂卷沙沙轻应，家底愈发厚实。',
                    '铜环拉手擦得锃亮，每个红签格里都码满防潮净纸。'
                  ])
          };
        }
        if (night || highYin) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '纸人低眉敛目坐于左龛，袖口褶皱竟似比方才前挪了半寸。',
              '指节轻触龛边，纸人面颊的朱砂腮红在暗光里格外刺眼。',
              '冷风穿过纸袍下摆，发出极像人轻叹的沙沙声。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '左龛里的旧红衣纸偶神态端肃，据说是前任掌柜亲手扎成。',
            '纸人双手交叠在袖中，仔细看去，指节折痕逼真得吓人。',
            '轻拂龛檐浮尘，纸偶衣摆微微一颤，又归于死寂。'
          ])
        };
      }

      case 'lintel_bells': {
        const title = hasBell ? '门楣镇魂铜铃' : '永安老梁门楣';
        if (hasBell) {
          return {
            title,
            eerie: false,
            whisper: pick([
              '铜铃清脆一振，悠远金石余音顺着门梁荡出街外。',
              '一排古铜铃依次轻响，满屋浮躁的阴寒之气顿时沉静几分。',
              night
                ? '子夜铃响如水波荡开，无形门禁在门框上微亮一瞬。'
                : '清风拂铃，叮当声里带着镇宅安神的沉稳气韵。'
            ])
          };
        }
        return {
          title,
          eerie: night,
          whisper: pick([
            '老杉木门梁熏得乌亮，梁缝里还夹着多年前的旧朱砂符角。',
            '轻弹梁木，几缕陈年浮尘伴着微光簌簌飘下。',
            night ? '仰头看去，横梁阴影深得像藏着另一双眼睛。' : '老铺虽窄，四梁八柱却咬合得稳稳当当。'
          ])
        };
      }

      case 'doorway': {
        const title = hasBolt ? '铺门与玄铁闩' : '铺门与门槛';
        if (hasBolt && night) {
          return {
            title,
            eerie: false,
            whisper: pick([
              '手掌按在玄铁镇门闩上，沉甸甸的冷铁让人心头安定不少。',
              '门外雾气翻涌，门闩却纹丝不动，把寒风死死挡在门外。'
            ])
          };
        }
        if (night) {
          return {
            title,
            eerie: true,
            whisper: pick([
              '隔着门缝往外望，湿漉漉的青石板尽头雾色如墨，不见人影。',
              '冷风从门缝挤进来，带着一股潮湿纸灰与河泥的气味。',
              '木门吱呀微震，仿佛门外刚有人把耳朵从门板上移开。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '门外长街雾气未散，隐约能听见前街杂货铺开板的动静。',
            '门槛磨得光滑圆润，不知迎送过多少阳客与夜客。'
          ])
        };
      }

      case 'counter_wood': {
        const title = '老榆木柜台';
        if (night || highYin) {
          return {
            title,
            eerie: highYin,
            whisper: pick([
              '指节轻叩老木案，闷声回响里竟似从柜底传来极轻的应和。',
              '木案边缘一道旧朱砂印痕在烛光下泛起暗红微芒。',
              '柜面微凉，不知曾摊开过多少笔阴阳两界的旧账。'
            ])
          };
        }
        return {
          title,
          eerie: false,
          whisper: pick([
            '轻叩老榆木柜台，木声厚实沉稳，上头留着几代掌柜磨出的包浆。',
            '案角还沾着点点剪纸银屑与干涸的朱砂印泥。',
            '手掌拂过木纹，纸火铺的一日营生便全凭这三尺案头。'
          ])
        };
      }
    }
  }

  function spawnEmbers(x: number, y: number, count: number, rgb: string, spread = 42, riseSpeed = 52) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
      const spd = 16 + Math.random() * riseSpeed;
      particles.push({
        kind: 'ember',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * (spread * 0.5),
        vx: Math.cos(ang) * spd * 0.85,
        vy: -Math.abs(Math.sin(ang) * spd) - 12,
        size: 1.8 + Math.random() * 2.8,
        alpha: 0.72 + Math.random() * 0.28,
        age: 0,
        life: 0.75 + Math.random() * 0.95,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        rgb
      });
    }
    clampParticles();
  }

  function spawnSmoke(x: number, y: number, count: number, rgb: string, spread = 20, scale = 1) {
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 18,
        vy: -(24 + Math.random() * 26) * scale,
        size: (12 + Math.random() * 14) * scale,
        alpha: 0.22 + Math.random() * 0.16,
        age: 0,
        life: 1.4 + Math.random() * 1.1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.8,
        rgb
      });
    }
    clampParticles();
  }

  function spawnPaperScraps(x: number, y: number, count: number, night: boolean, withHole = false) {
    for (let i = 0; i < count; i++) {
      const isRed = Math.random() < 0.24;
      particles.push({
        kind: 'paper',
        x: x + (Math.random() - 0.5) * 58,
        y: y + (Math.random() - 0.5) * 44,
        vx: (Math.random() - 0.5) * 56,
        vy: -(24 + Math.random() * 48),
        size: 6.5 + Math.random() * 5.5,
        alpha: 0.72 + Math.random() * 0.22,
        age: 0,
        life: 1.25 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.2,
        rgb: isRed ? '208, 62, 48' : night ? '214, 212, 186' : '236, 224, 196',
        hasHole: withHole && !isRed
      });
    }
    clampParticles();
  }

  function spawnRipple(
    x: number,
    y: number,
    r0: number,
    r1: number,
    rgb: string,
    life = 0.85,
    lineWidth = 1.6,
    squashY = 1,
    dashed = false
  ) {
    ripples.push({ x, y, r0, r1, age: 0, life, rgb, lineWidth, squashY, dashed });
    clampParticles();
  }

  function triggerPropFx(
    propId: ShopPropId,
    clickX: number,
    clickY: number,
    viewW: number,
    viewH: number,
    state: GameState,
    night: boolean,
    shopLevel: SystemLevelId
  ): ShopPropTriggerResult {
    const def = propDefById(propId);
    const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
    const count = clickCounters.get(propId) ?? 0;
    clickCounters.set(propId, count + 1);
    const info = pickPropWhisper(propId, state, night, shopLevel, count);

    switch (propId) {
      case 'lantern_left':
        leftLanternAmp = Math.min(1.45, leftLanternAmp + 0.95);
        leftLanternPhase = 0;
        spawnEmbers(px, py + 12, 12, '244, 128, 78', 36, 42);
        spawnRipple(px, py, 14, 118, '228, 86, 58', 0.92, 1.8);
        spawnRipple(px, py, 8, 78, '246, 188, 108', 0.72, 1.2);
        break;

      case 'lantern_right':
        rightLanternAmp = Math.min(1.45, rightLanternAmp + 0.95);
        rightLanternPhase = 0;
        spawnEmbers(px, py + 12, 12, '244, 128, 78', 36, 42);
        spawnRipple(px, py, 14, 118, '228, 86, 58', 0.92, 1.8);
        spawnRipple(px, py, 8, 78, '246, 188, 108', 0.72, 1.2);
        break;

      case 'window_left':
      case 'window_right': {
        const dir = propId === 'window_left' ? 1 : -1;
        const eerieWin = night || state.h >= 8;
        spawnSmoke(px, py + 14, 8, eerieWin ? '106, 174, 186' : '184, 214, 212', 42, 1.05);
        spawnRipple(clickX, clickY, 8, 92, eerieWin ? '132, 198, 208' : '228, 214, 182', 0.85, 1.45);
        sweeps.push({
          kind: 'window_beam',
          age: 0,
          life: 1.15,
          x: px,
          y: py,
          dir,
          eerie: eerieWin
        });
        if (state.h >= 8) {
          glints.push({
            x: px,
            y: py - 12,
            age: 0,
            life: 0.9,
            rgb: '218, 68, 56',
            twinOffset: 16
          });
        }
        break;
      }

      case 'incense_burner':
        incenseBoost = Math.min(1.5, incenseBoost + 1.0);
        spawnSmoke(px, py - 24, 11, state.h >= 8 ? '122, 186, 194' : '188, 214, 212', 26, 1.15);
        spawnEmbers(px, py - 20, 9, '248, 122, 74', 22, 58);
        spawnRipple(px, py - 10, 10, 104, '136, 202, 198', 1.05, 1.4, 0.42);
        spawnRipple(px, py - 26, 6, 68, '232, 184, 118', 0.85, 1.1, 0.36);
        break;

      case 'candle_lamp':
        candleEnergy = Math.min(1.5, candleEnergy + 1.05);
        roomWarmth = Math.min(1.2, roomWarmth + 0.85);
        spawnEmbers(px, py - 18, 16, state.h >= 10 ? '138, 212, 224' : '255, 202, 108', 24, 72);
        spawnRipple(px, py - 14, 12, 134, '248, 184, 92', 0.95, 1.8);
        sweeps.push({ kind: 'warmth', age: 0, life: 1.05 });
        break;

      case 'paper_horse':
        spawnPaperScraps(px, py, 10, night, false);
        spawnRipple(px, py, 12, 92, night ? '156, 208, 208' : '232, 216, 182', 0.82, 1.3);
        if (night || state.h >= 8) {
          glints.push({
            x: px - 22,
            y: py - 28,
            age: 0,
            life: 0.95,
            rgb: state.h >= 8 ? '234, 72, 58' : '176, 224, 224',
            twinOffset: 10
          });
        }
        break;

      case 'paper_doll':
        spawnPaperScraps(px, py, 9, night, true);
        spawnSmoke(px, py + 12, 7, '118, 174, 178', 36, 0.95);
        spawnRipple(px, py, 14, 102, night ? '208, 66, 54' : '212, 188, 154', 0.88, 1.4);
        if (night && shopLevel < 5 && !state.upgrades.includes('tall_cabinet')) {
          glints.push({
            x: px,
            y: py - 34,
            age: 0,
            life: 0.9,
            rgb: '234, 76, 62',
            twinOffset: 9
          });
        }
        break;

      case 'lintel_bells': {
        const hasBell = state.upgrades.includes('copper_bell') || shopLevel >= 6;
        const countWaves = hasBell ? 3 : 2;
        for (let i = 0; i < countWaves; i++) {
          const bxOff = (i - (countWaves - 1) * 0.5) * 0.08;
          const [bx, by] = backdropToScreen(def.bx + bxOff, def.by, viewW, viewH);
          spawnRipple(bx, by, 10, 124 + i * 16, '236, 186, 98', 1.05 + i * 0.14, 1.6);
          spawnEmbers(bx, by + 6, 5, '248, 212, 134', 44, 22);
        }
        leftLanternAmp = Math.min(1.2, leftLanternAmp + 0.35);
        rightLanternAmp = Math.min(1.2, rightLanternAmp + 0.35);
        break;
      }

      case 'doorway':
        spawnSmoke(px, py + 70, 10, '124, 182, 188', 110, 1.15);
        spawnRipple(px, py, 18, 152, night ? '212, 68, 54' : '152, 206, 206', 0.96, 1.5, 1.15);
        if (night && state.upgrades.includes('iron_bolt')) {
          seals.push({ x: px, y: py, char: '镇', age: 0, life: 0.95, rgb: '228, 86, 62', size: 42 });
        }
        break;

      case 'counter_wood':
        spawnRipple(clickX, clickY, 8, 96, '232, 178, 108', 0.8, 1.7, 0.38);
        spawnRipple(clickX, clickY, 16, 138, '198, 72, 56', 0.92, 1.1, 0.35, true);
        spawnEmbers(clickX, clickY - 4, 8, '236, 192, 128', 32, 34);
        if (count % 3 === 1) {
          seals.push({
            x: clickX,
            y: clickY - 12,
            char: night ? '账' : '安',
            age: 0,
            life: 0.95,
            rgb: '214, 64, 52',
            size: 32
          });
        }
        break;
    }

    return {
      propId,
      clickCount: count + 1,
      title: info.title,
      whisper: info.whisper,
      eerie: info.eerie,
      sfx: def.sfx,
      screenX: propId === 'counter_wood' ? clickX : px,
      screenY: propId === 'counter_wood' ? clickY - 22 : py + def.hoverOffsetY * Math.min(viewW, viewH) * 0.45
    };
  }

  function triggerTapRipple(x: number, y: number, night: boolean) {
    spawnRipple(x, y, 6, 56, night ? '138, 194, 198' : '222, 186, 134', 0.65, 1.25);
    spawnEmbers(x, y, 4, night ? '164, 212, 214' : '242, 208, 148', 18, 22);
  }

  function triggerActionFx(kind: ShopActionFxKind, viewW: number, viewH: number, night: boolean) {
    const [cx, cy] = backdropToScreen(0.5, 0.82, viewW, viewH);
    const [dx, dy] = backdropToScreen(0.5, 0.48, viewW, viewH);
    const [lx1, ly1] = backdropToScreen(0.205, 0.205, viewW, viewH);
    const [lx2, ly2] = backdropToScreen(0.795, 0.205, viewW, viewH);
    const [ix, iy] = backdropToScreen(0.136, 0.78, viewW, viewH);
    const [kx, ky] = backdropToScreen(0.882, 0.76, viewW, viewH);

    switch (kind) {
      case 'craft':
        spawnPaperScraps(cx, cy - 24, 18, night, false);
        spawnEmbers(cx, cy - 10, 14, '244, 188, 104', 110, 62);
        spawnRipple(cx, cy, 18, 185, '234, 178, 102', 0.95, 1.8, 0.36);
        seals.push({ x: cx, y: cy - 42, char: '成', age: 0, life: 1.05, rgb: '218, 68, 52', size: 46 });
        roomWarmth = Math.min(1.2, roomWarmth + 0.5);
        break;

      case 'candle':
        candleEnergy = 1.5;
        roomWarmth = 1.25;
        leftLanternAmp = Math.min(1.3, leftLanternAmp + 0.65);
        rightLanternAmp = Math.min(1.3, rightLanternAmp + 0.85);
        spawnEmbers(kx, ky - 16, 24, '255, 206, 114', 44, 96);
        spawnRipple(kx, ky - 12, 16, 190, '252, 186, 88', 1.05, 2.0);
        spawnRipple(lx1, ly1, 12, 120, '238, 92, 62', 0.9, 1.4);
        spawnRipple(lx2, ly2, 12, 120, '238, 92, 62', 0.9, 1.4);
        sweeps.push({ kind: 'warmth', age: 0, life: 1.2 });
        break;

      case 'incense':
        incenseBoost = 1.5;
        spawnSmoke(ix, iy - 14, 16, '156, 212, 210', 36, 1.35);
        spawnEmbers(ix, iy - 16, 14, '248, 134, 82', 32, 74);
        spawnRipple(ix, iy - 10, 14, 168, '142, 208, 204', 1.15, 1.6, 0.42);
        seals.push({ x: ix + 24, y: iy - 68, char: '定', age: 0, life: 1.05, rgb: '148, 208, 206', size: 38 });
        break;

      case 'door_ward':
        spawnRipple(dx, dy, 24, 230, '224, 68, 52', 1.05, 2.2);
        spawnRipple(dx, dy, 12, 165, '246, 194, 112', 0.92, 1.4, 1, true);
        spawnEmbers(dx, dy, 18, '238, 96, 68', 120, 56);
        seals.push({ x: dx, y: dy, char: '封', age: 0, life: 1.1, rgb: '224, 64, 52', size: 54 });
        sweeps.push({ kind: 'ward', age: 0, life: 0.95 });
        break;

      case 'door_open':
        spawnSmoke(dx, dy + 60, 14, '166, 214, 214', 140, 1.2);
        spawnRipple(dx, dy, 20, 220, '182, 224, 224', 0.85, 1.8);
        break;

      case 'doll_rite': {
        const [pdx, pdy] = backdropToScreen(0.155, 0.5, viewW, viewH);
        const [phx, phy] = backdropToScreen(0.92, 0.48, viewW, viewH);
        spawnPaperScraps(pdx, pdy, 12, night, true);
        spawnPaperScraps(phx, phy, 12, night, false);
        spawnRipple(dx, dy, 18, 170, '234, 184, 108', 0.95, 1.5, 1, true);
        break;
      }

      case 'upgrade':
        leftLanternAmp = 1.4;
        rightLanternAmp = 1.4;
        candleEnergy = 1.4;
        roomWarmth = 1.3;
        incenseBoost = 1.2;
        spawnEmbers(lx1, ly1, 14, '252, 204, 114', 44, 54);
        spawnEmbers(lx2, ly2, 14, '252, 204, 114', 44, 54);
        spawnEmbers(cx, cy - 20, 22, '248, 196, 104', 180, 76);
        spawnRipple(dx, dy - 60, 24, 280, '248, 198, 108', 1.2, 2.2);
        spawnRipple(dx, dy - 60, 16, 210, '226, 74, 56', 1.05, 1.5, 1, true);
        sweeps.push({ kind: 'upgrade', age: 0, life: 1.3 });
        break;

      case 'bell_ring': {
        const [bx, by] = backdropToScreen(0.5, 0.14, viewW, viewH);
        spawnRipple(bx, by, 14, 260, '244, 194, 106', 1.15, 2.0);
        spawnRipple(bx, by, 8, 180, '142, 208, 206', 0.95, 1.4);
        spawnEmbers(bx, by + 12, 16, '248, 210, 128', 140, 32);
        leftLanternAmp = Math.min(1.25, leftLanternAmp + 0.55);
        rightLanternAmp = Math.min(1.25, rightLanternAmp + 0.55);
        break;
      }

      case 'omen_chill':
        chillDim = 1.0;
        leftLanternAmp = Math.min(1.3, leftLanternAmp + 0.9);
        rightLanternAmp = Math.min(1.3, rightLanternAmp + 0.9);
        spawnSmoke(dx, dy + 80, 16, '72, 126, 138', 180, 1.3);
        spawnRipple(dx, dy, 26, 250, '196, 46, 40', 1.05, 2.0);
        sweeps.push({ kind: 'omen', age: 0, life: 1.05 });
        break;
    }
  }

  function hitTestProp(
    clientX: number,
    clientY: number,
    hostRect: DOMRect,
    viewW: number,
    viewH: number
  ): ShopPropDef | null {
    const mx = clientX - hostRect.left;
    const my = clientY - hostRect.top;
    const [bx, by] = screenToBackdrop(mx, my, viewW, viewH);
    for (const prop of SHOP_PROPS) {
      const dx = (bx - prop.bx) / prop.rx;
      const dy = (by - prop.by) / prop.ry;
      if (dx * dx + dy * dy <= 1.0) {
        return prop;
      }
    }
    return null;
  }

  function updatePointer(
    mx: number,
    my: number,
    prop: ShopPropDef | null,
    viewW: number,
    viewH: number,
    state: GameState | null,
    night: boolean,
    shopLevel: SystemLevelId
  ): ShopPropHoverInfo | null {
    if (pointerX > -9000) {
      pointerVx = (mx - pointerX) * 0.55 + pointerVx * 0.45;
      pointerVy = (my - pointerY) * 0.55 + pointerVy * 0.45;
    }
    pointerX = mx;
    pointerY = my;
    hoveredProp = prop?.id ?? null;

    if (!prop || !state) return null;
    const [px, py] = backdropToScreen(prop.bx, prop.by, viewW, viewH);
    return {
      propId: prop.id,
      label: getPropLabel(prop.id, state, night, shopLevel),
      screenX: px,
      screenY: py + prop.hoverOffsetY * Math.min(viewW, viewH) * 0.42
    };
  }

  function clearPointer() {
    pointerX = -9999;
    pointerY = -9999;
    pointerVx = 0;
    pointerVy = 0;
    hoveredProp = null;
  }

  function setLinkedProp(propId: ShopPropId | null) {
    linkedProp = propId;
  }

  function getPointerWake() {
    return { x: pointerX, y: pointerY, vx: pointerVx, vy: pointerVy };
  }

  function update(
    dt: number,
    seconds: number,
    viewW: number,
    viewH: number,
    inStreet: boolean,
    night: boolean,
    slow: boolean
  ): ShopLightingMod {
    // Decay pointer velocity
    pointerVx *= Math.exp(-9 * dt);
    pointerVy *= Math.exp(-9 * dt);

    // Decay dynamic energies
    leftLanternAmp *= Math.exp(-1.55 * dt);
    rightLanternAmp *= Math.exp(-1.55 * dt);
    if (leftLanternAmp > 0.005) leftLanternPhase += dt * 6.4;
    if (rightLanternAmp > 0.005) rightLanternPhase += dt * 6.1;

    candleEnergy = Math.max(0, candleEnergy - dt * 0.72);
    roomWarmth = Math.max(0, roomWarmth - dt * 0.55);
    chillDim = Math.max(0, chillDim - dt * 0.78);
    incenseBoost = Math.max(0, incenseBoost - dt * 0.55);

    const activeFocus = linkedProp ?? hoveredProp;
    if (activeFocus) {
      lastFocusedProp = activeFocus;
      hoverFade = Math.min(1, hoverFade + dt * 5.2);
      if (!inStreet && !slow && seconds >= nextHoverSparkAt) {
        const def = propDefById(activeFocus);
        const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
        const rgb = night ? def.nightAuraRgb : def.auraRgb;
        spawnEmbers(px, py, 1, rgb, 42, 22);
        nextHoverSparkAt = seconds + 0.24;
      }
    } else {
      hoverFade = Math.max(0, hoverFade - dt * 4.2);
      if (hoverFade <= 0.01) lastFocusedProp = null;
    }

    // Gentle living ambient incense wisp rising from the bronze burner
    if (!inStreet && !slow && seconds >= nextAmbientSmokeAt) {
      const [ix, iy] = backdropToScreen(0.112, 0.665, viewW, viewH);
      spawnSmoke(ix, iy, 1, night ? '156, 206, 208' : '198, 214, 210', 12, 0.68 + incenseBoost * 0.35);
      nextAmbientSmokeAt = seconds + (incenseBoost > 0.2 ? 0.16 : 0.58);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'smoke') {
        p.x += (p.vx + Math.sin(seconds * 1.8 + p.rot) * 14) * dt;
        p.y += p.vy * dt;
        p.size += dt * 16;
        p.rot += p.vrot * dt;
      } else if (p.kind === 'paper') {
        p.vy += 42 * dt; // soft paper flutter gravity
        p.x += (p.vx + Math.sin(seconds * 3.2 + p.rot) * 24) * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-1.2 * dt);
        p.rot += p.vrot * dt;
      } else {
        p.x += (p.vx + Math.sin(seconds * 4.5 + p.rot) * 10) * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.vy -= 8 * dt;
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }
    for (let i = seals.length - 1; i >= 0; i--) {
      seals[i].age += dt;
      if (seals[i].age >= seals[i].life) seals.splice(i, 1);
    }
    for (let i = glints.length - 1; i >= 0; i--) {
      glints[i].age += dt;
      if (glints[i].age >= glints[i].life) glints.splice(i, 1);
    }
    for (let i = sweeps.length - 1; i >= 0; i--) {
      sweeps[i].age += dt;
      if (sweeps[i].age >= sweeps[i].life) sweeps.splice(i, 1);
    }

    return {
      l1OffsetX: slow ? 0 : Math.sin(leftLanternPhase) * leftLanternAmp * 26,
      l2OffsetX: slow ? 0 : Math.sin(rightLanternPhase) * rightLanternAmp * 26,
      l1Boost: leftLanternAmp * 0.22,
      l2Boost: rightLanternAmp * 0.22,
      candleBoost: candleEnergy * 0.26,
      roomWarmth,
      chillDim
    };
  }

  function draw(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    seconds: number,
    inStreet: boolean,
    night: boolean,
    slow: boolean
  ) {
    ctx.save();

    // 1. Focused prop hover / linked aura (soft cinematic additive light + delicate rim)
    if (!inStreet && lastFocusedProp && hoverFade > 0.01) {
      const def = propDefById(lastFocusedProp);
      const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
      const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
      const rad = Math.max(def.rx * BACKDROP_W, def.ry * BACKDROP_H) * scale * 0.92;
      const pulse = slow ? 0.85 : 0.8 + 0.2 * Math.sin(seconds * 3.8);
      const rgb = night ? def.nightAuraRgb : def.auraRgb;
      const isLinked = Boolean(linkedProp && linkedProp === lastFocusedProp);
      const strength = (isLinked ? 0.28 : 0.17) * hoverFade * pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad * 1.18);
      g.addColorStop(0, `rgba(${rgb}, ${strength.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(${rgb}, ${(strength * 0.42).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle breathing dashed focus ring for linked gameplay actions
      if (isLinked) {
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb}, ${(0.42 * hoverFade * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.ellipse(
          px,
          py,
          def.rx * BACKDROP_W * scale * 0.72,
          def.ry * BACKDROP_H * scale * 0.72,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Full-room warmth / ward / upgrade / omen sweeps
    for (const sw of sweeps) {
      const p = sw.age / sw.life;
      const env = Math.sin(p * Math.PI);
      ctx.save();
      if (sw.kind === 'warmth') {
        ctx.globalCompositeOperation = 'screen';
        const [kx, ky] = backdropToScreen(0.88, 0.78, viewW, viewH);
        const g = ctx.createRadialGradient(kx, ky, 16, kx, ky, Math.max(viewW, viewH) * 0.85);
        g.addColorStop(0, `rgba(248, 186, 98, ${(0.18 * env).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(218, 128, 56, ${(0.07 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'upgrade') {
        ctx.globalCompositeOperation = 'screen';
        const bandY = viewH * (1.1 - p * 1.35);
        const g = ctx.createLinearGradient(0, bandY - 120, 0, bandY + 120);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(0.5, `rgba(246, 198, 114, ${(0.24 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'ward') {
        ctx.globalCompositeOperation = 'screen';
        const [dx, dy] = backdropToScreen(0.5, 0.5, viewW, viewH);
        const r = 40 + p * Math.min(viewW, viewH) * 0.45;
        const g = ctx.createRadialGradient(dx, dy, r * 0.2, dx, dy, r);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.75, `rgba(224, 72, 54, ${(0.24 * (1 - p)).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'omen') {
        const rad = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.48,
          Math.min(viewW, viewH) * 0.18,
          viewW * 0.5,
          viewH * 0.48,
          Math.max(viewW, viewH) * 0.72
        );
        rad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rad.addColorStop(1, `rgba(12, 26, 34, ${(0.56 * env).toFixed(3)})`);
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'window_beam' && sw.x !== undefined && sw.y !== undefined) {
        ctx.globalCompositeOperation = 'screen';
        const dir = sw.dir ?? 1;
        const beamRGB = sw.eerie ? '128, 198, 206' : '236, 218, 178';
        const bx = sw.x;
        const by = sw.y - 90;
        const g = ctx.createLinearGradient(bx, by, bx + dir * 210, by + 290);
        g.addColorStop(0, `rgba(${beamRGB}, ${(0.24 * env).toFixed(3)})`);
        g.addColorStop(0.65, `rgba(${beamRGB}, ${(0.09 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 52, by);
        ctx.lineTo(bx + 52, by);
        ctx.lineTo(bx + dir * 220 + 78, by + 290);
        ctx.lineTo(bx + dir * 130 - 52, by + 290);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Expanding ripples (acoustic bell waves, wood knocks, ward rings, mist taps)
    for (const r of ripples) {
      const p = r.age / r.life;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const radius = r.r0 + (r.r1 - r.r0) * ease;
      const alpha = (1 - p) * 0.62;
      ctx.save();
      ctx.strokeStyle = `rgba(${r.rgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = r.lineWidth * (1 - p * 0.45);
      if (r.dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, radius, radius * r.squashY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles (incense smoke, embers, fluttering paper scraps)
    for (const pt of particles) {
      const p = pt.age / pt.life;
      const env = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      const a = Math.max(0, pt.alpha * env);
      if (a <= 0.008) continue;

      if (pt.kind === 'smoke') {
        const g = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, pt.size);
        g.addColorStop(0, `rgba(${pt.rgb}, ${(a * 0.72).toFixed(3)})`);
        g.addColorStop(0.6, `rgba(${pt.rgb}, ${(a * 0.25).toFixed(3)})`);
        g.addColorStop(1, `rgba(${pt.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'paper') {
        const tilt = 0.28 + 0.72 * Math.abs(Math.cos(pt.rot * 1.4));
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.scale(1, tilt);
        ctx.fillStyle = `rgba(${pt.rgb}, ${a.toFixed(3)})`;
        ctx.fillRect(-pt.size * 0.55, -pt.size * 0.8, pt.size * 1.1, pt.size * 1.6);
        if (pt.hasHole) {
          ctx.fillStyle = 'rgba(8, 12, 16, 0.65)';
          ctx.fillRect(-pt.size * 0.16, -pt.size * 0.16, pt.size * 0.32, pt.size * 0.32);
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const halo = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, pt.size * 3.1);
        halo.addColorStop(0, `rgba(255, 246, 224, ${a.toFixed(3)})`);
        halo.addColorStop(0.42, `rgba(${pt.rgb}, ${(a * 0.78).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${pt.rgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. Eerie twin-eye glints on paper horse / paper doll
    for (const gl of glints) {
      const p = gl.age / gl.life;
      const env = Math.sin(p * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const ox of [-gl.twinOffset * 0.5, gl.twinOffset * 0.5]) {
        const g = ctx.createRadialGradient(gl.x + ox, gl.y, 0.5, gl.x + ox, gl.y, 11);
        g.addColorStop(0, `rgba(255, 240, 232, ${(0.95 * env).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(${gl.rgb}, ${(0.72 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(gl.x + ox, gl.y, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Subtle cinnabar/jade seal watermarks on counter/door/burner
    for (const sl of seals) {
      const p = sl.age / sl.life;
      const fade = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.3);
      const sc = 1.24 - Math.min(1, p * 2.5) * 0.24;
      const half = sl.size * 0.5;
      ctx.save();
      ctx.translate(sl.x, sl.y - p * 12);
      ctx.scale(sc, sc);
      ctx.globalAlpha = fade * 0.62;
      ctx.strokeStyle = `rgba(${sl.rgb}, 0.92)`;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-half, -half, sl.size, sl.size);
      ctx.strokeRect(-half + 3.5, -half + 3.5, sl.size - 7, sl.size - 7);
      ctx.fillStyle = `rgba(${sl.rgb}, 0.96)`;
      ctx.font = `700 ${Math.round(sl.size * 0.56)}px "Songti SC","STSong","Noto Serif CJK SC",serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sl.char, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    hitTestProp,
    updatePointer,
    clearPointer,
    setLinkedProp,
    getPointerWake,
    triggerPropFx,
    triggerTapRipple,
    triggerActionFx,
    update,
    draw
  };
}
