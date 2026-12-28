import { getShopPropOverlay } from '../i18n/data';
import type { GameState, SystemLevelId } from './types';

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

export type ShopPropSfxKind = 'lantern' | 'incense' | 'flame' | 'paper' | 'bell' | 'wood' | 'creak';

export interface ShopPropDef {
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

export const SHOP_PROPS: ShopPropDef[] = [
  {
    id: 'lantern_left',
    bx: 0.25,
    by: 0.16,
    rx: 0.056,
    ry: 0.11,
    hoverOffsetY: 0.115,
    auraRgb: '226, 84, 58',
    nightAuraRgb: '238, 72, 52',
    sfx: 'lantern'
  },
  {
    id: 'lantern_right',
    bx: 0.75,
    by: 0.16,
    rx: 0.056,
    ry: 0.11,
    hoverOffsetY: 0.115,
    auraRgb: '226, 84, 58',
    nightAuraRgb: '238, 72, 52',
    sfx: 'lantern'
  },
  {
    id: 'window_left',
    bx: 0.25,
    by: 0.44,
    rx: 0.068,
    ry: 0.175,
    hoverOffsetY: -0.02,
    auraRgb: '154, 206, 206',
    nightAuraRgb: '124, 186, 198',
    sfx: 'wood'
  },
  {
    id: 'window_right',
    bx: 0.75,
    by: 0.44,
    rx: 0.068,
    ry: 0.175,
    hoverOffsetY: -0.02,
    auraRgb: '154, 206, 206',
    nightAuraRgb: '124, 186, 198',
    sfx: 'wood'
  },
  {
    id: 'incense_burner',
    bx: 0.14,
    by: 0.835,
    rx: 0.068,
    ry: 0.088,
    hoverOffsetY: -0.095,
    auraRgb: '124, 186, 184',
    nightAuraRgb: '134, 206, 204',
    sfx: 'incense'
  },
  {
    id: 'candle_lamp',
    bx: 0.798,
    by: 0.758,
    rx: 0.088,
    ry: 0.135,
    hoverOffsetY: -0.14,
    auraRgb: '246, 178, 88',
    nightAuraRgb: '252, 166, 76',
    sfx: 'flame'
  },
  {
    id: 'paper_horse',
    bx: 0.92,
    by: 0.56,
    rx: 0.075,
    ry: 0.14,
    hoverOffsetY: -0.10,
    auraRgb: '224, 212, 182',
    nightAuraRgb: '158, 206, 206',
    sfx: 'paper'
  },
  {
    id: 'paper_doll',
    bx: 0.16,
    by: 0.515,
    rx: 0.058,
    ry: 0.175,
    hoverOffsetY: -0.11,
    auraRgb: '198, 174, 148',
    nightAuraRgb: '188, 78, 66',
    sfx: 'paper'
  },
  {
    id: 'lintel_bells',
    bx: 0.50,
    by: 0.215,
    rx: 0.17,
    ry: 0.085,
    hoverOffsetY: 0.085,
    auraRgb: '228, 176, 98',
    nightAuraRgb: '232, 164, 86',
    sfx: 'bell'
  },
  {
    id: 'doorway',
    bx: 0.50,
    by: 0.52,
    rx: 0.12,
    ry: 0.235,
    hoverOffsetY: 0.0,
    auraRgb: '148, 198, 198',
    nightAuraRgb: '184, 72, 60',
    sfx: 'creak'
  },
  {
    id: 'counter_wood',
    bx: 0.50,
    by: 0.90,
    rx: 0.24,
    ry: 0.075,
    hoverOffsetY: -0.065,
    auraRgb: '214, 158, 96',
    nightAuraRgb: '198, 132, 74',
    sfx: 'wood'
  }
];

export function propDefById(id: ShopPropId): ShopPropDef {
  return SHOP_PROPS.find((p) => p.id === id) ?? SHOP_PROPS[0];
}

export function getPropLabel(
  id: ShopPropId,
  state: GameState,
  night: boolean,
  shopLevel: SystemLevelId,
  nightLampLit = false
): string {
  const ov = getShopPropOverlay(id);
  if (ov) {
    return night ? ov.labelNight : ov.labelDay;
  }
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
      return night ? (nightLampLit ? '挑亮煤油灯芯' : '点亮柜角煤油灯') : '拨亮煤油灯芯';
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

export function pickPropWhisper(
  id: ShopPropId,
  state: GameState,
  night: boolean,
  shopLevel: SystemLevelId,
  count: number,
  nightLampLit = false
): { title: string; whisper: string; eerie: boolean } {
  const highYin = state.h >= 8;
  const hasBell = state.upgrades.includes('copper_bell') || shopLevel >= 6;
  const hasBolt = state.upgrades.includes('iron_bolt');
  const hasCabinet = state.upgrades.includes('tall_cabinet') || shopLevel >= 5;

  const pick = (arr: string[]) => arr[count % arr.length];

  const ov = getShopPropOverlay(id);
  if (ov) {
    const list = night ? ov.whisperNight : ov.whisperDay;
    return {
      title: night ? ov.titleNight : ov.titleDay,
      whisper: pick(list),
      eerie: night || highYin
    };
  }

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
      const title = '柜角煤油灯';
      if (night && !nightLampLit) {
        return {
          title,
          eerie: highYin,
          whisper: highYin
            ? '火柴擦亮三回才堪堪引燃灯芯，火苗泛青一颤，总算在玻璃罩里稳稳亮起。'
            : '擦亮火柴凑近灯芯，一豆暖黄火苗在玻璃罩里稳稳燃起，照亮了半张木案。'
        };
      }
      if (highYin) {
        return {
          title,
          eerie: true,
          whisper: pick([
            '挑亮灯芯的刹那，火苗泛青一颤，玻璃罩内壁映出模糊人影。',
            '灯火猛地蹿高，映得你身后影子拉长到天花板上。',
            '灯罩内壁凝起薄霜，火舌噼啪爆出一粒血红灯花。'
          ])
        };
      }
      if (night) {
        return {
          title,
          eerie: false,
          whisper: pick([
            '旋高铜轮挑亮灯芯，玻璃罩里暖橙火舌猛地一涨，照亮整张木案。',
            '火苗噼啪轻爆，四下潜伏的阴冷黑影齐齐往墙角退了一寸。',
            '煤油灯与平安红烛双火同明，是子夜守铺最靠得住的一线阳火。'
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
