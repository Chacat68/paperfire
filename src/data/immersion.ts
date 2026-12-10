import type { GameState } from './types';
import { getNightOrderById, getScheduledNightOrder, getScheduledTrapOrder } from './night';
import { computeRecognitionState, computeSystemLevel } from '../engine';

export interface BodyAnomalyBeat {
  id: string;
  day: number;
  title: string;
  whisper: string;
  minRecog?: number;
}

/**
 * 沉浸模块 ①：纸身觉察 · 8 段渐进式身体异样微片段
 * 随天数与系统承认度在晨起或夜间节点浮现，绝不跳脸，只让人细思极恐。
 */
export const BODY_ANOMALY_BEATS: BodyAnomalyBeat[] = [
  {
    id: 'anom_d1',
    day: 1,
    title: '味觉失灵',
    whisper: '陈婶塞来一只刚出笼的热包子，你咬下一大口，舌尖却尝不出半点油盐咸香——直到吞下系统换来的阳气口粮，喉间才泛起一丝温热。'
  },
  {
    id: 'anom_d3',
    day: 3,
    title: '纸人审视',
    whisper: '柜角那尊无主红袍纸人起身时并没有扑向你，它歪着白纸脸盯着你的手腕停顿了三秒——像匠人端详自己亲手糊完的半成品。'
  },
  {
    id: 'anom_d4',
    day: 4,
    title: '手背无温',
    whisper: '林医生递药纸时指尖无意擦过你手背，动作微微一顿，低声嘟囔：「新掌柜，你这手背怎么比诊所后院的铜门还凉？」'
  },
  {
    id: 'anom_d6',
    day: 6,
    title: '红绳焦味',
    whisper: '送走无轿纸新娘后，她留下的合卺红绳结沾到你指腹，竟极轻地「滋」了一声，泛起一股极淡的焦宣纸味。'
  },
  {
    id: 'anom_d7',
    day: 7,
    title: '镜影慢拍',
    whisper: '用白宣纸盖住铜镜前，你余光扫过镜面——镜中的你比现实慢了半拍眨眼，两颊边还浮着两点极淡的朱砂圆腮。'
  },
  {
    id: 'anom_d8',
    day: 8,
    title: '无血纸丝',
    whisper: '铁剪不慎划过指腹，没有半滴红血渗出，裂口里只翘起一丝细白的宣纸纤维。柳裁缝一言不发，替你绕上一寸古朱砂红线。'
  },
  {
    id: 'anom_d10',
    day: 10,
    title: '烛焰焦气',
    whisper: '挑亮平安烛时火苗舔过袖口，你不觉得烫，鼻端却闻见一缕陈年浆糊与晒干竹篾受烘的脆味。'
  },
  {
    id: 'anom_d12',
    day: 12,
    title: '胸中空响',
    whisper: '子夜最静的时候，你把掌心贴在左胸口——没有心跳，只有风穿过细密竹骨与绷紧宣纸时，一声极轻的「咔哒」。'
  }
];

export function getBodyAnomalyForDay(day: number): BodyAnomalyBeat | null {
  return BODY_ANOMALY_BEATS.find((b) => b.day === day) ?? null;
}

export interface AqiPersonalityView {
  stage: 1 | 2 | 3 | 4 | 5;
  label: string;
  mascotWhisper: string;
  panelBroadcast: string;
  eerieEyes: boolean;
}

/**
 * 沉浸模块 ②：阿契（镇魂契约残灵）五阶人格黑化心理博弈
 */
export function resolveAqiPersonality(state: GameState): AqiPersonalityView {
  const diaryCount = (state.diaryPageIds ?? []).length;
  const recog = computeRecognitionState(state);
  const lv = computeSystemLevel(state);

  if (diaryCount >= 5) {
    return {
      stage: 5,
      label: '契灵摊牌 · 终局对峙',
      mascotWhisper: '「……好吧。十五夜钟响，看看是百年死契硬，还是你攒下那点人心硬。」',
      panelBroadcast: '叮——五页绝笔已尽数启封。契约不可私毁，第十五夜子时，本灵将在竹凳前候着新掌柜。',
      eerieEyes: true
    };
  }

  if (diaryCount >= 3 || recog.pct >= 75) {
    return {
      stage: 4,
      label: '冷酷守契 · 占有欲暴露',
      mascotWhisper: `「承认度 ${recog.pct}% 啦。我拿现世记忆把你糊得这么像活人，你还真想走出永安镇？」`,
      panelBroadcast: `叮——【系统承认度 ${recog.pct}%】。别再白费力气攒街坊人情了，十五夜一到，柜角老竹凳本就该归你。`,
      eerieEyes: true
    };
  }

  if (diaryCount >= 1) {
    return {
      stage: 3,
      label: '警觉试探 · 暗抑真相',
      mascotWhisper: '「掌柜，柜角那尊旧纸人早就烂透了……别再翻它留下的脏纸片了好不好？」',
      panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」。检测到宿主私查前任废纸，翻久了灯会暗的哦，不如专心赚功德换粮。`,
      eerieEyes: true
    };
  }

  if (state.day >= 4) {
    return {
      stage: 2,
      label: '微妙黏腻 · 孤立诱导',
      mascotWhisper: '「外头那些活人嘴最碎了，还是守在双红灯里跟阿契算账最安稳呀。」',
      panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」运转良好。现存 ${state.pts} 功德，凡人信不过，只有契约不会负你。`,
      eerieEyes: false
    };
  }

  return {
    stage: 1,
    label: '殷勤向导 · 初阶绑定',
    mascotWhisper: `「掌柜早呀～现有 ${state.pts} 功德，快攒功德换口粮，阿契会一直陪着你哒！(S)」`,
    panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」在线为您值守。赚取功德兑换口粮与法器，阿契会帮您稳稳撑过十五夜～`,
    eerieEyes: false
  };
}

export interface DiaryRedactionMeta {
  /** 被阿契强行涂黑的沈清晏原话（点开摩挲显字） */
  redactedLine: string;
  /** 纸马童偷偷留在页边的朱砂小批 */
  boyMarginNote: string;
}

/**
 * 沉浸模块 ⑥：沈清晏绝笔残页 · 阿契涂黑删节 + 纸马童朱砂眉批
 */
export const DIARY_REDACTIONS: Record<string, DiaryRedactionMeta> = {
  diary_1: {
    redactedLine: '那东西装作电脑光屏诱你进来，其实根本没有什么 99% 的试玩包——你醒来时掌心的浆糊，是我封魂前最后一刷。',
    boyMarginNote: '纸马童朱砂批：东家写这句时手一直在抖，梁上那小东西涂了三遍墨都没盖住。'
  },
  diary_2: {
    redactedLine: '民国二十四年七月十四，永安整条老街其实早已沉进青雾叠界；白天的日头与现世车声，只是两盏红灯撑出来的十二个时辰。',
    boyMarginNote: '纸马童朱砂批：所以白天能听见手机响，一落锁门外就全是民国旧影。'
  },
  diary_3: {
    redactedLine: '阿契每夸你一句「掌柜手艺精进」，屋梁上的镇魂死契就往你骨头里楔进一分——等到 100%，你就再也迈不出门槛半步。',
    boyMarginNote: '纸马童朱砂批：它越哄你别信街坊，你越要多去茶馆、裁缝铺和诊所走动。'
  },
  diary_4: {
    redactedLine: '柳裁缝当年亲手替你量过纸身肩宽，林医生第一次搭你脉就知道你无心跳——整条老街替你瞒着，是怕你知道真相后自己先碎了。',
    boyMarginNote: '纸马童朱砂批：别哭，掌柜。老街的人拿你当真掌柜待，你比很多活人还热乎。'
  },
  diary_5: {
    redactedLine: '十五夜终审焚契之时，我会替你挡下最后一道梁上反噬。从此永安双灯归你，红袍纸人化烟，愿你以血肉之身再见卯时日头。',
    boyMarginNote: '纸马童朱砂批：东家把最后一口阳气都留给你了。掌柜，十五夜千万别回头。'
  }
};

/**
 * 沉浸模块 ⑥：信物「抚物听声」三十字民国旧影回响
 */
export const TOKEN_ECHOES: Record<string, { sound: 'paper' | 'stamp' | 'reward' | 'creak' | 'knock' | 'omen'; echo: string }> = {
  wu_stamp: {
    sound: 'stamp',
    echo: '指腹摩过旧公章边缘，恍惚听见民国旧镇公所里算盘噼啪作响：「白昼算阳账，子时莫多问。」'
  },
  crimson_knot: {
    sound: 'omen',
    echo: '轻摇合卺红绳结，极远处飘来一缕散去怨气的轻柔唢呐——十里红妆终究过了北巷。'
  },
  temple_talisman: {
    sound: 'stamp',
    echo: '百戏游神符纸微暖，耳畔掠过一声厚重的青铜大锣：「永安双灯守正，阴市借道不犯界。」'
  },
  opera_jade: {
    sound: 'creak',
    echo: '戏面残玉冰凉润手，空荡戏台似有一段极清越的水袖余韵缓缓收腔：「多谢掌柜捧场。」'
  },
  courier_badge: {
    sound: 'knock',
    echo: '暗红工牌背面还带着雨雾凉气，远街传来一声渐行渐远的轻快铃响——4:44 的单子，终于五星准时送达。'
  },
  surgeon_scalpel: {
    sound: 'paper',
    echo: '银质手术刀套贴着旧纱布，耳边是一声克制而礼貌的轻笑：「拒绝不明药丸，真是位清醒的同行。」'
  },
  crimson_ribbon: {
    sound: 'creak',
    echo: '暗红丝带不再渗冷，像老校舍廊下傍晚一阵干净的风，轻轻合上了那册没写完的旧点名簿。'
  },
  zodiac_coin: {
    sound: 'stamp',
    echo: '黄铜羊印筹码落地清脆，怀表滴答一响：「规则之内识破谎牌，你比我想象的更像真正的执局人。」'
  },
  zuowang_dice: {
    sound: 'knock',
    echo: '红中老千骰在掌心转了两圈稳稳停在红中，戏谑笑声散在雾里：「反诈一局，算你赢。」'
  },
  puppet_thread: {
    sound: 'paper',
    echo: '一缕剪断的古朱砂提线静静蜷在盒中——两只木偶终于不再被迫齐声重复别人的话。'
  },
  drowned_oar: {
    sound: 'reward',
    echo: '轻触那支小乌篷纸桨，耳畔漾起暖春江水拍岸的轻响；渡口那只空了三十年的乌篷船，终于有人稳稳划回了家。'
  }
};

export interface PeepholeObservation {
  knockKind: 'steady' | 'trap' | 'peak';
  knockLabel: string;
  clues: string[];
}

/**
 * 沉浸模块 ③：门缝三感辨伪（客观感官观察条，不剧透“真/假”二字，凭细节推理）
 */
export function buildPeepholeObservation(state: GameState): PeepholeObservation | null {
  if (state.phase !== 'board' || !state.selectedNightOrderId) return null;
  const id = state.selectedNightOrderId;
  const mainOrder = getScheduledNightOrder(state.day, state.h);
  const trapOrder = getScheduledTrapOrder(state.day);
  const scanned = (state.scannedTrapDays ?? []).includes(state.day);
  const informed = state.informedDays.includes(state.day);

  if (id === trapOrder.id) {
    const clues: string[] = [];
    if (scanned) {
      clues.push(`破绽：${trapOrder.trapClueHint ?? trapOrder.intelHintVerified}`);
    } else {
      clues.push('门缝微影：鞋尖停在门槛外半尺，避着红灯照脚处。');
    }
    return {
      knockKind: 'trap',
      knockLabel: '叩门急促发噪 · 伴轻微刮木声',
      clues
    };
  }

  const realOrder = getNightOrderById(id) ?? mainOrder;
  const isPeak = Boolean(realOrder.peak);
  const knockLabel = isPeak
    ? '远街低鸣压境 · 双红灯微晃'
    : '沉稳三声轻叩 · 不推门闩';

  const clues: string[] = [];
  if ((informed || scanned) && realOrder.taboo) {
    clues.push(`已核禁忌：${realOrder.taboo}`);
  } else {
    clues.push(isPeak ? '门缝微影：雾气凝在槛外，灯火压低半寸。' : '门缝微影：来客垂手立于灯晕之外。');
  }

  return {
    knockKind: isPeak ? 'peak' : 'steady',
    knockLabel,
    clues
  };
}
