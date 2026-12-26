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
