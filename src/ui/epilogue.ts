import type { GameState } from '../data/types';
import { DIARY_PAGES } from '../data/systemShop';
import { getEndlessRankTitle, getEndlessWave } from '../engine/endless';
import {
  ENDING_LABELS,
  evaluateEnding,
  loadMetaArchive,
  type EndingId
} from '../engine/meta';
import {
  CINNABAR,
  INK,
  createComicPatterns,
  drawComicSfx,
  drawInkWashBlot,
  drawRedSeal,
  drawRepublicanFrameCorners,
  dryBrushLine
} from '../scene/comic2d/textures';
import type { SfxEngine } from './audio';

export type EpilogueKind = EndingId | 'endless_retired' | 'bad_end_trap' | 'bad_end_collapse';

export const ENDING_ART_SRC: Record<EpilogueKind, string> = {
  true_ending: './endings/true_ending.jpg',
  street_patron: './endings/endless_retired.jpg',
  folklore_warden: './endings/true_ending.jpg',
  steady_foot: './endings/steady_foot.jpg',
  barely_open: './endings/barely_open.jpg',
  debt_left: './endings/debt_left.jpg',
  endless_retired: './endings/endless_retired.jpg',
  bad_end_trap: './endings/bad_end_trap.jpg',
  bad_end_collapse: './endings/bad_end_collapse.jpg'
};

type PanelStyle = 'narrator' | 'system' | 'boy';

interface EpiloguePanelSpec {
  x: number;
  y: number;
  width: number;
  style: PanelStyle;
  speaker?: string;
  sealChar?: string;
  text: string;
  tailTo?: [number, number];
  delay: number;
}

interface EpilogueSfxSpec {
  text: string;
  x: number;
  y: number;
  size: number;
  tint: 'bone' | 'crimson' | 'jade';
  tilt: number;
}

interface EpilogueBeat {
  seal: string;
  chapter: string;
  title: string;
  speaker: string;
  speakerKind: PanelStyle;
  lines: string[];
  sfx: 'omen' | 'gust' | 'reward' | 'stamp' | 'badEnd';
  buttonText: string;
  artKind: EpilogueKind;
  fxMode: 'dawn' | 'rain' | 'embers' | 'spectral' | 'retreat' | 'trap' | 'collapse';
  zoomFrom: number;
  zoomTo: number;
  panX: number;
  panY: number;
  panels: EpiloguePanelSpec[];
  comicSfx: EpilogueSfxSpec[];
}

export interface EpilogueController {
  play(state: GameState, onComplete?: () => void): void;
  exportSummaryCard(state: GameState): boolean;
  isOpen(): boolean;
}

const CANVAS_W = 960;
const CANVAS_H = 540;
const SERIF_FONT = '"Songti SC","STSong","Noto Serif CJK SC",SimSun,serif';
const NO_LINE_START = new Set('，。、：；！？…」】》）—·.,:;!?');

interface StyledChar {
  ch: string;
  accent: boolean;
}

const HIGHLIGHT_RE = /(【[^】]+】|《[^》]+》|「(?:永安纸扎铺|纸|火)」|100%|归零|五篇|功成挂印|第 \d+ 日|第 \d+ 旬)/g;

function tokenizeRichText(text: string): StyledChar[] {
  const out: StyledChar[] = [];
  let last = 0;
  HIGHLIGHT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HIGHLIGHT_RE.exec(text)) !== null) {
    if (match.index > last) {
      for (const ch of text.slice(last, match.index)) out.push({ ch, accent: false });
    }
    for (const ch of match[0]) out.push({ ch, accent: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    for (const ch of text.slice(last)) out.push({ ch, accent: false });
  }
  return out;
}

function layoutStyledLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): StyledChar[][] {
  const chars = tokenizeRichText(text);
  const units: StyledChar[][] = [];
  for (let i = 0; i < chars.length; i++) {
    const cur = chars[i];
    const next = chars[i + 1];
    if (next && ((cur.ch === '—' && next.ch === '—') || (cur.ch === '…' && next.ch === '…'))) {
      units.push([cur, next]);
      i++;
    } else if (next && (cur.ch === '。' || cur.ch === '！' || cur.ch === '？') && next.ch === '」') {
      units.push([cur, next]);
      i++;
    } else {
      units.push([cur]);
    }
  }

  const lines: StyledChar[][] = [];
  let current: StyledChar[] = [];
  let lineWidth = 0;

  for (const unit of units) {
    const w = unit.reduce((sum, c) => sum + ctx.measureText(c.ch).width, 0);
    const firstCh = unit[0].ch;
    if (current.length > 0 && lineWidth + w > maxWidth) {
      if (NO_LINE_START.has(firstCh) && lineWidth + w <= maxWidth + 20) {
        current.push(...unit);
        lines.push(current);
        current = [];
        lineWidth = 0;
        continue;
      }
      lines.push(current);
      current = [...unit];
      lineWidth = w;
    } else {
      current.push(...unit);
      lineWidth += w;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function easeOutCubic(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return 1 - (1 - c) ** 3;
}

export function resolveEpilogueKind(state: GameState): EpilogueKind {
  if (state.phase === 'bad_end') {
    const reason = state.badEndReason || '';
    if (reason.includes('诱杀') || reason.includes('骗出') || reason.includes('跨出') || reason.includes('出门')) {
      return 'bad_end_trap';
    }
    return 'bad_end_collapse';
  }
  if (state.endless) {
    return 'endless_retired';
  }
  return evaluateEnding(state);
}

function buildEpilogueBeats(kind: EpilogueKind, state: GameState): EpilogueBeat[] {
  const diaryCount = state.diaryPageIds?.length ?? 0;

  if (kind === 'endless_retired') {
    const wave = state.endlessWave ?? getEndlessWave(state.day);
    const score = state.endlessScore ?? 0;
    const rank = getEndlessRankTitle(state.day, score);
    return [
      {
        seal: '长',
        chapter: `无尽守铺 · 第 ${wave} 旬挂印`,
        title: '百鬼退潮 · 长夜永安',
        speaker: '纸马童',
        speakerKind: 'boy',
        lines: [
          `第 ${wave} 旬大煞夜散去，冥墟雾墙缓缓退回十里之外。你亲手将朱砂大印合上总账，稳守老铺至第 ${state.day} 日。`,
          `「掌柜好本事——无尽功绩 ${score} 分，获评【${rank}】，这长街上下阴阳两界，再无谁敢轻慢永安双灯。」`
        ],
        sfx: 'reward',
        buttonText: '推门眺望破晓长街',
        artKind: 'endless_retired',
        fxMode: 'retreat',
        zoomFrom: 1.07,
        zoomTo: 1.02,
        panX: 0,
        panY: -8,
        panels: [
          {
            x: 24,
            y: 66,
            width: 396,
            style: 'narrator',
            text: `第 ${wave} 旬大煞夜散去，冥墟雾墙缓缓退回十里之外。你亲手将朱砂大印合上总账，稳守老铺至第 ${state.day} 日。`,
            delay: 0.08
          },
          {
            x: 516,
            y: 416,
            width: 420,
            style: 'boy',
            speaker: '纸马童 · 拱手拜别',
            text: `「掌柜好本事——无尽功绩 ${score} 分，获评【${rank}】，这长街上下阴阳两界，再无谁敢轻慢永安双灯。」`,
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '落印！', x: 902, y: 112, size: 22, tint: 'crimson', tilt: 0.06 }]
      },
      {
        seal: '安',
        chapter: '功成挂印 · 体面结业',
        title: '灯火不息 · 守铺传奇',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '檐下「纸」「火」双红灯在晨雾中静静长明，老镇青石街恢复安宁，你带着满囊信物与口碑功成身退。',
          `本次无尽守铺最高纪录（第 ${state.day} 日 · 第 ${wave} 旬 · 功绩 ${score} 分）已永久刻入跨周目总卷！`
        ],
        sfx: 'stamp',
        buttonText: '展开终卷 · 查阅无尽总账',
        artKind: 'endless_retired',
        fxMode: 'dawn',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: 0,
        panY: 6,
        panels: [
          {
            x: 24,
            y: 420,
            width: 446,
            style: 'narrator',
            text: '檐下「纸」「火」双红灯在晨雾中静静长明，老镇青石街恢复安宁，你带着满囊信物与口碑功成身退。',
            delay: 0.08
          },
          {
            x: 536,
            y: 66,
            width: 400,
            style: 'system',
            speaker: '永安总卷 · 永载',
            sealChar: '长',
            text: `本次无尽守铺纪录（第 ${state.day} 日 · 过 ${wave} 旬 · 功绩 ${score} 分）已永久刻入跨周目总卷！`,
            delay: 0.28
          }
        ],
        comicSfx: [{ text: '永安', x: 480, y: 74, size: 20, tint: 'bone', tilt: 0 }]
      }
    ];
  }

  if (kind === 'true_ending') {
    return [
      {
        seal: '真',
        chapter: '终局 · 其一 · 真结局',
        title: '五页焚契 · 承认归零',
        speaker: '纸马童',
        speakerKind: 'boy',
        lines: [
          '你将五篇《前任老板日记残页》一字排开，以活人街坊的真心信赖与满街亡魂的善缘香火点燃了柜台前的旧契。',
          '脑海里那冰冷的【系统承认度】寸寸崩裂归零，柜角红袍纸人微笑着朝你深深一揖，化作一缕清烟散入晨风。'
        ],
        sfx: 'reward',
        buttonText: '推开晨光铺门',
        artKind: 'true_ending',
        fxMode: 'dawn',
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panX: -14,
        panY: 4,
        panels: [
          {
            x: 24,
            y: 66,
            width: 392,
            style: 'narrator',
            text: '你将五篇《前任老板日记残页》一字排开，以活人街坊的真心信赖与满街亡魂的善缘香火点燃了柜台前的旧契。',
            delay: 0.08
          },
          {
            x: 514,
            y: 414,
            width: 422,
            style: 'boy',
            speaker: '纸马童 · 含笑相送',
            text: '脑海里那冰冷的【系统承认度】寸寸崩裂归零，柜角红袍纸人微笑着朝你深深一揖，化作一缕清烟散入晨风。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '散…', x: 288, y: 248, size: 21, tint: 'crimson', tilt: -0.08 }]
      },
      {
        seal: '安',
        chapter: '终局 · 其二 · 阴阳两安',
        title: '朝阳骑楼 · 纸火长明',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '卯时朝阳漫过青石骑楼，檐下「纸」「火」双红灯与平安蜡烛安稳长明，不再是困人的阵眼，而成了镇子阴阳两界真正的界碑。',
          `你终于以血肉活人之身真正执掌了永安纸扎铺（日记 ${diaryCount}/${DIARY_PAGES.length} · 功德 ${state.pts} · 信物 ${state.tokens.length} 件）。`
        ],
        sfx: 'stamp',
        buttonText: '展开终卷 · 查阅真结局总账',
        artKind: 'true_ending',
        fxMode: 'dawn',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: 10,
        panY: -4,
        panels: [
          {
            x: 24,
            y: 406,
            width: 446,
            style: 'narrator',
            text: '卯时朝阳漫过青石骑楼，檐下「纸」「火」双红灯与平安蜡烛安稳长明，不再是困人的阵眼，而成了镇子阴阳两界真正的界碑。',
            delay: 0.08
          },
          {
            x: 544,
            y: 66,
            width: 392,
            style: 'system',
            speaker: '纸火解契 · 阴阳两安',
            sealChar: '真',
            text: `你终于以血肉活人之身真正执掌了永安纸扎铺（日记 ${diaryCount}/${DIARY_PAGES.length} · 功德 ${state.pts} · 信物 ${state.tokens.length} 件）。`,
            delay: 0.28
          }
        ],
        comicSfx: [{ text: '天明', x: 892, y: 230, size: 20, tint: 'bone', tilt: 0.04 }]
      }
    ];
  }

  if (kind === 'street_patron') {
    const echoCount = state.triggeredEchoIds?.length ?? 0;
    return [
      {
        seal: '烟',
        chapter: '终局 · 其一 · 烟火结局',
        title: '老街灯火 · 众望成锚',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          `纸火契灵晋至满阶之际，你在这条青石老街留下的 ${echoCount} 段善缘回响悄然连成一片暖光。`,
          '陈婶提着热粥、林医生揣着药箱、柳裁缝捧着朱砂红线，连小栓也扛起竹梯站到门楣下——活人的烟火把整条长街照得通亮。'
        ],
        sfx: 'reward',
        buttonText: '望向散雾的骑楼街',
        artKind: 'street_patron',
        fxMode: 'dawn',
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panX: -12,
        panY: 4,
        panels: [
          {
            x: 24,
            y: 66,
            width: 404,
            style: 'narrator',
            text: `纸火契灵晋至满阶之际，你在这条青石老街留下的 ${echoCount} 段善缘回响悄然连成一片暖光。`,
            delay: 0.08
          },
          {
            x: 506,
            y: 416,
            width: 430,
            style: 'narrator',
            text: '陈婶、林医生、柳裁缝与小栓齐聚双红灯外——人间烟火化作最坚实的阳间锚点，浓雾退散三里。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '喧暖', x: 472, y: 112, size: 22, tint: 'bone', tilt: -0.04 }]
      },
      {
        seal: '安',
        chapter: '终局 · 其二 · 人间永安',
        title: '双灯长明 · 街坊常伴',
        speaker: '阿契',
        speakerKind: 'system',
        lines: [
          '阿契静静合上旧契，不再强求冰冷的百年替身规矩——有满街活人真心相认，永安纸扎铺早已稳稳扎根人间。',
          `历时 ${state.day} 日，你以烟火人心护住老镇（老街回响 ${echoCount} 处 · 阳信 ${state.ty} · 功德 ${state.pts}）。`
        ],
        sfx: 'stamp',
        buttonText: '展开终卷 · 查阅老街总账',
        artKind: 'street_patron',
        fxMode: 'dawn',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: 10,
        panY: 0,
        panels: [
          {
            x: 24,
            y: 416,
            width: 444,
            style: 'narrator',
            text: '有满街活人真心相认，永安纸扎铺不再是冰冷孤灯，而是长街晨昏最暖的一盏烟火。',
            delay: 0.08
          },
          {
            x: 536,
            y: 66,
            width: 400,
            style: 'system',
            speaker: '烟火结局 · 老街灯火',
            sealChar: '烟',
            text: `历时 ${state.day} 日晋升满阶，达成【老街灯火】（回响 ${echoCount} 处 · 阳信 ${state.ty}）。`,
            delay: 0.28
          }
        ],
        comicSfx: [{ text: '天明', x: 892, y: 226, size: 20, tint: 'bone', tilt: 0.04 }]
      }
    ];
  }

  if (kind === 'folklore_warden') {
    const trapsCount = (state.visitRecords ?? []).filter((r) => r.result === 'trap_exposed').length;
    return [
      {
        seal: '诡',
        chapter: '终局 · 其一 · 异闻结局',
        title: '百诡执契 · 十里共尊',
        speaker: '纸马童',
        speakerKind: 'boy',
        lines: [
          `纸火系统臻至满阶之夜，你柜台里收存的 ${state.tokens.length} 件异闻信物齐齐发出朱砂微鸣。`,
          '四点四十四分骑手熄火停步，三号病房诡医收起手术刀，连十二生肖「人羊」都摘帽微躬——整条冥市记住了你的规矩。'
        ],
        sfx: 'reward',
        buttonText: '落印执掌阴阳界碑',
        artKind: 'folklore_warden',
        fxMode: 'retreat',
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panX: 12,
        panY: -4,
        panels: [
          {
            x: 24,
            y: 66,
            width: 404,
            style: 'boy',
            speaker: '纸马童',
            sealChar: '诡',
            text: `「${state.tokens.length} 件两界信物齐鸣，${trapsCount} 回破尽门外诱杀——这十里阴市，往后只认你立的规矩！」`,
            delay: 0.08
          },
          {
            x: 506,
            y: 416,
            width: 430,
            style: 'narrator',
            text: '异闻奇客与过路亡魂在双红灯外依序排开，再无邪祟诱杀敢越门槛半寸。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '敕令', x: 472, y: 112, size: 22, tint: 'crimson', tilt: -0.05 }]
      },
      {
        seal: '契',
        chapter: '终局 · 其二 · 百诡共契',
        title: '掌灯执契 · 两界通行',
        speaker: '阿契',
        speakerKind: 'system',
        lines: [
          '你不再只是受契约驱使的学徒，而是以手艺、眼力与胆识折服两界异闻的「永安掌灯执契人」。',
          `历时 ${state.day} 日晋升满阶，达成【百诡共契】（信物 ${state.tokens.length} 件 · 破诡 ${trapsCount} 次 · 夜口碑 ${state.tn}）。`
        ],
        sfx: 'stamp',
        buttonText: '展开终卷 · 查阅异闻总账',
        artKind: 'folklore_warden',
        fxMode: 'retreat',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: -8,
        panY: 4,
        panels: [
          {
            x: 24,
            y: 416,
            width: 444,
            style: 'narrator',
            text: '红灯之下，活人买卖与百诡夜约井然有序，你成了民国老镇最传奇的阴阳掌灯人。',
            delay: 0.08
          },
          {
            x: 536,
            y: 66,
            width: 400,
            style: 'system',
            speaker: '异闻结局 · 百诡共契',
            sealChar: '契',
            text: `历时 ${state.day} 日晋升满阶（信物 ${state.tokens.length} 件 · 破诡 ${trapsCount} 次 · 夜口碑 ${state.tn}）。`,
            delay: 0.28
          }
        ],
        comicSfx: [{ text: '共尊', x: 892, y: 226, size: 20, tint: 'bone', tilt: 0.04 }]
      }
    ];
  }

  if (kind === 'steady_foot') {
    return [
      {
        seal: '镇',
        chapter: '终局 · 其一 · 宿命结局',
        title: '承认百成 · 百年镇魂',
        speaker: '阿契',
        speakerKind: 'system',
        lines: [
          `「十五日大账顺利结清，但宿主仅解开 ${diaryCount}/${DIARY_PAGES.length} 篇前任残页，未能识破镇魂契约之真意。」`,
          '脑海里的【系统承认度】悄然跃至 100%——你亲手替老镇封固了百年阵眼，自身魂影却缓缓落座于柜角老竹凳上。'
        ],
        sfx: 'omen',
        buttonText: '望向许多年后的雨夜',
        artKind: 'steady_foot',
        fxMode: 'rain',
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panX: -18,
        panY: 2,
        panels: [
          {
            x: 24,
            y: 66,
            width: 392,
            style: 'system',
            speaker: '阿契 · 100%',
            sealChar: '契',
            text: `「十五日大账顺利结清，但宿主仅解开 ${diaryCount}/${DIARY_PAGES.length} 篇前任残页，未能识破镇魂契约之真意。」`,
            delay: 0.08
          },
          {
            x: 508,
            y: 414,
            width: 428,
            style: 'narrator',
            text: '脑海里的【系统承认度】悄然跃至 100%——你亲手替老镇封固了百年阵眼，自身魂影却缓缓落座于柜角老竹凳上。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '铛…', x: 468, y: 120, size: 22, tint: 'crimson', tilt: -0.06 }]
      },
      {
        seal: '轮',
        chapter: '终局 · 其二 · 永安轮回',
        title: '雨夜木门 · 又迎新客',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '许多年后的某个冷雨子夜，门楣「纸」「火」双红灯微颤，又一道迷茫的「穿越者」推开了永安纸扎铺的老木门。',
          '你在灯影暗处静静望着那张酷似当年自己的脸，轻轻推去了一支沾满朱砂的毛笔……'
        ],
        sfx: 'gust',
        buttonText: '展开终卷 · 查阅宿命总账',
        artKind: 'steady_foot',
        fxMode: 'rain',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: 16,
        panY: -4,
        panels: [
          {
            x: 24,
            y: 416,
            width: 444,
            style: 'narrator',
            text: '许多年后的某个冷雨子夜，门楣「纸」「火」双红灯微颤，又一道迷茫的「穿越者」推开了永安纸扎铺的老木门。',
            delay: 0.08
          },
          {
            x: 534,
            y: 66,
            width: 402,
            style: 'narrator',
            text: '你在灯影暗处静静望着那张酷似当年自己的脸，轻轻推去了一支沾满朱砂的毛笔……',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '咯吱…', x: 750, y: 210, size: 20, tint: 'bone', tilt: 0.08 }]
      }
    ];
  }

  if (kind === 'barely_open') {
    return [
      {
        seal: '破',
        chapter: '终局 · 其一 · 破局结局',
        title: '柳火焚账 · 破契而出',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '你不愿任由冰冷系统摆布、困死在永安阵眼与红灯规矩里，趁终审交接的刹那点起柳木真火，一把烧断了旧账死契。',
          '朱砂烈焰映亮满屋纸马，门闩轰然弹开，老镇束缚你十五日的无形界线应声而裂。'
        ],
        sfx: 'gust',
        buttonText: '提灯踏入长街',
        artKind: 'barely_open',
        fxMode: 'embers',
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panX: 16,
        panY: 0,
        panels: [
          {
            x: 24,
            y: 66,
            width: 408,
            style: 'narrator',
            text: '你不愿任由冰冷系统摆布、困死在永安阵眼与红灯规矩里，趁终审交接的刹那点起柳木真火，一把烧断了旧账死契。',
            delay: 0.08
          },
          {
            x: 24,
            y: 422,
            width: 432,
            style: 'narrator',
            text: '朱砂烈焰映亮满屋纸马，门闩轰然弹开，老镇束缚你十五日的无形界线应声而裂。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '轰！', x: 896, y: 120, size: 26, tint: 'crimson', tilt: 0.1 }]
      },
      {
        seal: '游',
        chapter: '终局 · 其二 · 焚铺游方',
        title: '孤灯夜雾 · 游方纸匠',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '你拎起半捆朱砂净纸与一盏不灭红灯，大步走入民国老镇之外的茫茫夜雾。',
          '从此永安镇少了一位守铺掌柜，十里诡异长街上却多了一位来去无踪、自定规矩的游方纸扎匠。'
        ],
        sfx: 'stamp',
        buttonText: '展开终卷 · 查阅游方总账',
        artKind: 'barely_open',
        fxMode: 'embers',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: -10,
        panY: 4,
        panels: [
          {
            x: 24,
            y: 66,
            width: 396,
            style: 'narrator',
            text: '你拎起半捆朱砂净纸与一盏不灭红灯，大步走入民国老镇之外的茫茫夜雾。',
            delay: 0.08
          },
          {
            x: 510,
            y: 420,
            width: 426,
            style: 'narrator',
            text: '从此永安镇少了一位守铺掌柜，十里诡异长街上却多了一位来去无踪、自定规矩的游方纸扎匠。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '猎猎…', x: 560, y: 204, size: 19, tint: 'bone', tilt: -0.06 }]
      }
    ];
  }

  if (kind === 'debt_left') {
    return [
      {
        seal: '冥',
        chapter: '终局 · 其一 · 沉沦结局',
        title: '双灯转青 · 阴气漫铺',
        speaker: '阿契',
        speakerKind: 'system',
        lines: [
          '「终审失衡，阴气压过阳火——永安纸扎铺活人锚定失效。」',
          '五更未至，门楣「纸」「火」双红灯齐齐褪赤转青，柜台平安蜡烛发出一声轻响后彻底熄灭。'
        ],
        sfx: 'badEnd',
        buttonText: '注视门外黑影',
        artKind: 'debt_left',
        fxMode: 'spectral',
        zoomFrom: 1.07,
        zoomTo: 1.02,
        panX: -12,
        panY: 0,
        panels: [
          {
            x: 24,
            y: 66,
            width: 396,
            style: 'system',
            speaker: '阿契 · 失衡',
            sealChar: '熄',
            text: '「终审失衡，阴气压过阳火——永安纸扎铺活人锚定失效。」',
            delay: 0.08
          },
          {
            x: 516,
            y: 422,
            width: 420,
            style: 'narrator',
            text: '五更未至，门楣「纸」「火」双红灯齐齐褪赤转青，柜台平安蜡烛发出一声轻响后彻底熄灭。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '嗤…', x: 184, y: 230, size: 22, tint: 'jade', tilt: -0.08 }]
      },
      {
        seal: '易',
        chapter: '终局 · 其二 · 冥墟易主',
        title: '纸马自列 · 鬼市据铺',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          '架上素白纸马自行踏地出列，长街浓雾里无数无面长衫影鱼贯步入老铺。',
          '永安纸扎铺从此彻底沦为冥墟鬼市在人间的新据点，等待下一次不知何年的重燃。'
        ],
        sfx: 'omen',
        buttonText: '展开终卷 · 查阅沉沦总账',
        artKind: 'debt_left',
        fxMode: 'spectral',
        zoomFrom: 1.02,
        zoomTo: 1.0,
        panX: 12,
        panY: 2,
        panels: [
          {
            x: 526,
            y: 66,
            width: 410,
            style: 'narrator',
            text: '架上素白纸马自行踏地出列，长街浓雾里无数无面长衫影鱼贯步入老铺。',
            delay: 0.08
          },
          {
            x: 24,
            y: 422,
            width: 438,
            style: 'narrator',
            text: '永安纸扎铺从此彻底沦为冥墟鬼市在人间的新据点，等待下一次不知何年的重燃。',
            delay: 0.3
          }
        ],
        comicSfx: [{ text: '哒哒…', x: 650, y: 266, size: 20, tint: 'jade', tilt: 0.06 }]
      }
    ];
  }

  if (kind === 'bad_end_trap') {
    return [
      {
        seal: '凶',
        chapter: '凶兆 · 诱杀身殒',
        title: '错跨门槛 · 红灯坠碎',
        speaker: '旁白',
        speakerKind: 'narrator',
        lines: [
          state.badEndReason || '你轻信了门外诡客的托词，一步跨出了双红灯庇护的门槛。',
          '老木门在身后猛然合拢，手里的红灯笼跌碎在湿冷青石巷口——还好阿契尚存一线余烬，容你回溯至今日清晨重新审辨。'
        ],
        sfx: 'badEnd',
        buttonText: '展开残卷 · 选择回溯或重开',
        artKind: 'bad_end_trap',
        fxMode: 'trap',
        zoomFrom: 1.08,
        zoomTo: 1.0,
        panX: 0,
        panY: 6,
        panels: [
          {
            x: 24,
            y: 66,
            width: 424,
            style: 'narrator',
            text: state.badEndReason || '你轻信了门外诡客的托词，一步跨出了双红灯庇护的门槛。',
            delay: 0.08
          },
          {
            x: 492,
            y: 408,
            width: 444,
            style: 'system',
            speaker: '纸火余烬 · 尚可回溯',
            sealChar: '凶',
            text: '老木门在身后猛然合拢，手里的红灯笼跌碎在湿冷青石巷口——还好阿契尚存一线余烬，容你回溯至今日清晨重新审辨。',
            delay: 0.32
          }
        ],
        comicSfx: [{ text: '啪嚓！', x: 468, y: 292, size: 25, tint: 'crimson', tilt: -0.12 }]
      }
    ];
  }

  return [
    {
      seal: '灭',
      chapter: '终焉 · 规则清算',
      title: '平安烛灭 · 灯火俱熄',
      speaker: '阿契',
      speakerKind: 'system',
      lines: [
        state.badEndReason || '生存口粮断供或铺面阳火耗尽，永安纸扎铺没能撑过这一晚。',
        '冷月穿过窗棂照在空荡柜台上，残烛飘起最后一缕细烟。你仍可回溯至今日卯时清晨，重整备料与口粮再战一局。'
      ],
      sfx: 'badEnd',
      buttonText: '展开残卷 · 选择回溯或重开',
      artKind: 'bad_end_collapse',
      fxMode: 'collapse',
      zoomFrom: 1.07,
      zoomTo: 1.0,
      panX: 0,
      panY: 0,
      panels: [
        {
          x: 24,
          y: 66,
          width: 416,
          style: 'system',
          speaker: '阿契 · 清算',
          sealChar: '灭',
          text: state.badEndReason || '生存口粮断供或铺面阳火耗尽，永安纸扎铺没能撑过这一晚。',
          delay: 0.08
        },
        {
          x: 492,
          y: 412,
          width: 444,
          style: 'narrator',
          text: '冷月穿过窗棂照在空荡柜台上，残烛飘起最后一缕细烟。你仍可回溯至今日卯时清晨，重整备料与口粮再战一局。',
          delay: 0.32
        }
      ],
      comicSfx: [{ text: '熄…', x: 356, y: 240, size: 24, tint: 'jade', tilt: 0.08 }]
    }
  ];
}

export function createEpilogueController(sfx: SfxEngine): EpilogueController {
  const overlay = document.getElementById('epilogue-stage') as HTMLElement;
  const canvas = document.getElementById('epilogue-canvas') as HTMLCanvasElement;
  const titleEl = document.getElementById('epilogue-title') as HTMLElement;
  const a11yEl = document.getElementById('epilogue-a11y') as HTMLElement | null;
  const dotsEl = document.getElementById('epilogue-dots') as HTMLElement;
  const prevBtn = document.getElementById('epilogue-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('epilogue-next') as HTMLButtonElement;
  const skipBtn = document.getElementById('epilogue-skip') as HTMLButtonElement;
  const exportBtn = document.getElementById('epilogue-export') as HTMLButtonElement | null;

  const ctx = canvas.getContext('2d')!;
  const patterns = createComicPatterns(ctx);
  const paperPattern = ctx.createPattern(patterns.paperTile, 'repeat');

  // Preload all 7 bespoke ending illustrations lazily/early
  const artCache = new Map<EpilogueKind, HTMLImageElement>();
  function getEndingImage(kind: EpilogueKind): HTMLImageElement {
    let img = artCache.get(kind);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.addEventListener('load', () => {
        if (open) drawScene(performance.now());
      });
      img.src = ENDING_ART_SRC[kind];
      artCache.set(kind, img);
    }
    return img;
  }

  let open = false;
  let beats: EpilogueBeat[] = [];
  let beatIdx = 0;
  let beatStart = 0;
  let raf = 0;
  let finishCb: (() => void) | null = null;
  let activeState: GameState | null = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function renderDots() {
    dotsEl.innerHTML = beats
      .map(
        (b, i) =>
          `<button type="button" class="p-dot-btn" data-beat="${i}" role="tab" aria-selected="${
            i === beatIdx ? 'true' : 'false'
          }" aria-label="${b.chapter}：${b.title}" title="${b.chapter} · ${b.title}"><i class="p-dot${
            i === beatIdx ? ' active' : i < beatIdx ? ' done' : ''
          }"></i></button>`
      )
      .join('');
  }

  function applyBeat(idx: number) {
    beatIdx = idx;
    beatStart = performance.now();
    const beat = beats[idx];
    if (!beat) return;
    getEndingImage(beat.artKind);
    titleEl.textContent = `${beat.chapter} · ${beat.title}`;
    if (a11yEl) {
      a11yEl.textContent = `${beat.speaker}：${beat.lines.join(' ')}`;
    }
    if (prevBtn) prevBtn.hidden = idx === 0;
    nextBtn.textContent = beat.buttonText;
    if (exportBtn) {
      const canExport = Boolean(activeState && activeState.phase === 'end' && idx === beats.length - 1);
      exportBtn.hidden = !canExport;
    }
    renderDots();

    if (beat.sfx === 'omen') sfx.omen();
    else if (beat.sfx === 'gust') sfx.gust();
    else if (beat.sfx === 'reward') sfx.reward();
    else if (beat.sfx === 'badEnd') sfx.badEnd();
    else sfx.stamp();

    drawScene(performance.now());
  }

  function closeEpilogue() {
    if (!open) return;
    open = false;
    cancelAnimationFrame(raf);
    overlay.classList.remove('show');
    overlay.hidden = true;
    const cb = finishCb;
    finishCb = null;
    if (cb) cb();
  }

  function advance() {
    if (!open) return;
    if (beatIdx + 1 < beats.length) {
      applyBeat(beatIdx + 1);
    } else {
      sfx.stamp();
      closeEpilogue();
    }
  }

  function goPrev() {
    if (!open || beatIdx <= 0) return;
    applyBeat(beatIdx - 1);
  }

  nextBtn.addEventListener('click', advance);
  prevBtn?.addEventListener('click', goPrev);
  canvas.addEventListener('click', advance);
  skipBtn.addEventListener('click', () => {
    sfx.paper();
    closeEpilogue();
  });
  dotsEl.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('.p-dot-btn');
    if (!btn) return;
    const targetIdx = Number(btn.dataset.beat);
    if (!Number.isNaN(targetIdx) && targetIdx >= 0 && targetIdx < beats.length && targetIdx !== beatIdx) {
      applyBeat(targetIdx);
    }
  });
  exportBtn?.addEventListener('click', () => {
    if (!activeState) return;
    if (exportSummaryCard(activeState)) {
      sfx.stamp();
      exportBtn.textContent = '已保存结业总账 PNG ✓';
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!open || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      sfx.paper();
      closeEpilogue();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === ' ' || event.key === 'Enter' || event.key === 'ArrowRight') {
      event.preventDefault();
      advance();
    }
  });

  function drawScene(now: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
      canvas.width = CANVAS_W * dpr;
      canvas.height = CANVAS_H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const t = reducedMotion.matches ? 1.8 : (now - beatStart) * 0.001;
    const beat = beats[beatIdx];
    if (!beat) return;

    ctx.fillStyle = '#0d0c0c';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Full-bleed bespoke illustration with gentle Ken Burns breath
    const img = getEndingImage(beat.artKind);
    const camP = easeOutCubic(Math.min(1, t / 7.5));
    const zoom = beat.zoomFrom + (beat.zoomTo - beat.zoomFrom) * camP;
    const ox = beat.panX * camP;
    const oy = beat.panY * camP;

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.3 + t * 2.6);
    if (img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const baseScale = Math.max(CANVAS_W / iw, CANVAS_H / ih) * zoom;
      const dw = iw * baseScale;
      const dh = ih * baseScale;
      ctx.drawImage(img, (CANVAS_W - dw) * 0.5 + ox, (CANVAS_H - dh) * 0.5 + oy, dw, dh);
    }
    ctx.restore();

    // 2. Subtle atmospheric overlay tailored to each ending mood
    drawEndingAtmosphere(ctx, beat.fxMode, t, reducedMotion.matches);

    // 3. Soft edge vignette for high-contrast readability of inked comic panels
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      CANVAS_W * 0.24,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      CANVAS_W * 0.66
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.75, 'rgba(8,7,7,0.22)');
    vig.addColorStop(1, 'rgba(8,7,7,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 4. Subtle Xuan paper grain
    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // 5. Comic SFX inked inside scene
    for (const sfxSpec of beat.comicSfx) {
      const a = Math.min(0.88, Math.max(0, (t - 0.16) * 2.2));
      drawComicSfx(ctx, sfxSpec.text, sfxSpec.x, sfxSpec.y, sfxSpec.size, a, sfxSpec.tint, sfxSpec.tilt);
    }

    // 6. Chapter cartouche with carved cinnabar seal
    drawChapterCartouche(ctx, 22, 16, beat.seal, beat.chapter, beat.title, Math.min(1, t * 3.4));

    // 7. In-frame comic narration / system talisman / Paper Boy panels
    for (const panel of beat.panels) {
      const pAlpha = easeOutCubic(Math.min(1, Math.max(0, (t - panel.delay) / 0.34)));
      if (pAlpha <= 0.01) continue;
      drawComicPanel(ctx, panel, pAlpha);
    }

    // 8. Republican double ink border & cinnabar key-fret corners
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);
    ctx.strokeStyle = 'rgba(232, 224, 206, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(10, 10, CANVAS_W - 20, CANVAS_H - 20);
    drawRepublicanFrameCorners(ctx, CANVAS_W, CANVAS_H, 'rgba(206, 52, 40, 0.65)');
  }

  function loop(now: number) {
    if (!open) return;
    drawScene(now);
    raf = requestAnimationFrame(loop);
  }

  function exportSummaryCard(state: GameState): boolean {
    try {
      const W = 760;
      const H = 1040;
      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const c = off.getContext('2d');
      if (!c) return false;

      const endingId = evaluateEnding(state);
      const meta = loadMetaArchive();
      const diaryCount = state.diaryPageIds?.length ?? 0;

      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#f3ead6');
      bg.addColorStop(0.5, '#ede0c6');
      bg.addColorStop(1, '#e4d4b4');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      const ptn = createComicPatterns(c);
      const pp = c.createPattern(ptn.paperTile, 'repeat');
      if (pp) {
        c.save();
        c.globalAlpha = 0.45;
        c.fillStyle = pp;
        c.fillRect(0, 0, W, H);
        c.restore();
      }

      c.strokeStyle = '#181412';
      c.lineWidth = 4;
      c.strokeRect(24, 24, W - 48, H - 48);
      c.strokeStyle = '#9c2f24';
      c.lineWidth = 1.6;
      c.strokeRect(34, 34, W - 68, H - 68);
      drawRepublicanFrameCorners(c, W, H, '#a82c20');

      const isEndlessEnd = Boolean(state.endless);
      const wave = state.endlessWave ?? getEndlessWave(state.day);
      const score = state.endlessScore ?? 0;
      const rank = getEndlessRankTitle(state.day, score);

      c.fillStyle = '#9c2f24';
      c.font = '700 18px "Songti SC","Noto Serif SC",serif';
      c.textAlign = 'center';
      c.fillText(
        isEndlessEnd ? '永安老镇 · 永安纸扎铺 · 无尽守铺总账' : '永安老镇 · 永安纸扎铺 · 民国线装结业总账',
        W / 2,
        82
      );

      c.fillStyle = '#181412';
      c.font = '900 38px "Songti SC","Noto Serif SC",serif';
      c.fillText(
        isEndlessEnd ? `长夜永安 · ${rank}` : ENDING_LABELS[endingId] ?? '十五日终审总账',
        W / 2,
        134
      );

      const sealChar = isEndlessEnd
        ? '长'
        : endingId === 'true_ending'
          ? '安'
          : endingId === 'street_patron'
            ? '烟'
            : endingId === 'folklore_warden'
              ? '诡'
              : endingId === 'steady_foot'
                ? '魂'
                : endingId === 'barely_open'
                  ? '游'
                  : '冥';
      drawRedSeal(c, W - 92, 92, 54, sealChar);
      if (state.difficulty === 'strict') {
        drawRedSeal(c, 92, 92, 42, '严');
      }

      c.strokeStyle = '#9c2f24';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(54, 162);
      c.lineTo(W - 54, 162);
      c.moveTo(54, 167);
      c.lineTo(W - 54, 167);
      c.stroke();

      const stats: Array<[string, string]> = isEndlessEnd
        ? [
            ['无尽守铺日数', `第 ${state.day} 日${state.difficulty === 'strict' ? '（加严铁人）' : ''}`],
            ['闯过冥墟潮汐', `第 ${wave} 旬`],
            ['累计无尽功绩', `${score} 分`],
            ['结余现金 / 功德', `${state.m} 现 / ${state.pts} 功德`],
            ['阳间信任 / 夜口碑', `${state.ty} / ${state.tn}`],
            ['铺面阴气', `${state.h}`],
            ['账上把柄', state.handle > 0 ? `留有 ${state.handle} 笔` : '全数清零'],
            ['跨周目无尽纪录', `最高 D${Math.max(meta.bestEndlessDay, state.day)}`]
          ]
        : [
            ['守铺历时', `第 ${state.day} 日满阶${state.difficulty === 'strict' ? '（加严）' : ''}`],
            ['结余现金', `${state.m} 块`],
            ['功德', `${state.pts}`],
            ['阳间信任 / 夜口碑', `${state.ty} / ${state.tn}`],
            ['铺面阴气', `${state.h}`],
            ['前任日记残页', `${diaryCount} / ${DIARY_PAGES.length} 篇`],
            ['账上把柄', state.handle > 0 ? `留有 ${state.handle} 笔` : '全数清零'],
            ['跨周目已解结局', `${meta.endingsUnlocked.length} / 6 个`]
          ];

      const gx = 56;
      const gy = 192;
      const cw = (W - 112) / 2;
      const ch = 74;
      for (let i = 0; i < stats.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = gx + col * cw;
        const y = gy + row * ch;
        c.strokeStyle = 'rgba(156, 47, 36, 0.45)';
        c.lineWidth = 1;
        c.strokeRect(x, y, cw, ch);

        c.textAlign = 'left';
        c.fillStyle = '#6f4e37';
        c.font = '600 15px "Songti SC","Noto Serif SC",serif';
        c.fillText(stats[i][0], x + 18, y + 27);

        c.fillStyle = '#181412';
        c.font = '700 23px "Songti SC","Noto Serif SC",serif';
        c.fillText(stats[i][1], x + 18, y + 57);
      }

      const tokY = 516;
      c.textAlign = 'left';
      c.fillStyle = '#9c2f24';
      c.font = '700 18px "Songti SC","Noto Serif SC",serif';
      c.fillText('一 · 本局收存信物', 58, tokY);

      const tokenNames =
        state.tokens.length > 0 ? state.tokens.map((t) => `【${t.name}】`).join(' ') : '本局未收存特殊信物';
      c.fillStyle = '#241e1a';
      c.font = '16px "Songti SC","Noto Serif SC",serif';
      drawWrappedText(c, tokenNames, 58, tokY + 30, W - 116, 26, 3);

      const skillY = 632;
      c.fillStyle = '#9c2f24';
      c.font = '700 18px "Songti SC","Noto Serif SC",serif';
      c.fillText('二 · 铺面设施与本领', 58, skillY);
      const facilitySummary = `铺面永久升级 ${state.upgrades.length}/6 项 · 勘验法器 ${state.unlockedTools?.length ?? 0}/2 件 · 研习技能 ${state.learnedSkills?.length ?? 0}/12 项 · 照面人物 ${state.metCharacterIds?.length ?? 0} 位`;
      c.fillStyle = '#241e1a';
      c.font = '16px "Songti SC","Noto Serif SC",serif';
      drawWrappedText(c, facilitySummary, 58, skillY + 30, W - 116, 26, 2);

      const quoteY = 720;
      c.fillStyle = 'rgba(24, 20, 18, 0.05)';
      c.fillRect(56, quoteY, W - 112, 186);
      c.strokeStyle = 'rgba(24, 20, 18, 0.35)';
      c.lineWidth = 1.2;
      c.strokeRect(56, quoteY, W - 112, 186);

      c.fillStyle = '#9c2f24';
      c.font = '700 18px "Songti SC","Noto Serif SC",serif';
      c.fillText('三 · 阴阳合账判词', 76, quoteY + 34);

      const verdict = isEndlessEnd
        ? `终审之后再守长夜，于重重冥墟律令与大煞潮汐中安稳熬过第 ${wave} 旬（第 ${state.day} 日），功绩累计 ${score} 分。今朝功成挂印、体面合账，永安双灯百年常明。`
        : endingId === 'true_ending'
          ? '五页残笺焚断百年死契，活人信任与亡魂善缘共护灯火。自此永安纸扎铺门楣双红灯温润长明，掌柜以活人之身立于阴阳缝口。'
          : endingId === 'steady_foot'
            ? '十五日账目无亏，然旧契真相未尽。系统承认度满格之际，新掌柜化为老铺新镇魂，静候下一个雨夜推门人。'
            : endingId === 'barely_open'
              ? '宁焚旧账不作笼中纸偶，一盏红灯半捆净纸破雾而出，从此诡异长街多了一位自定规矩的游方纸扎匠。'
              : '五更前双灯转青，阴气漫过阳火，永安纸扎铺暂别活人烟火，沉入冥墟鬼市待后人重燃。';
      c.fillStyle = '#1d1714';
      c.font = '18px "Songti SC","Noto Serif SC",serif';
      drawWrappedText(c, verdict, 76, quoteY + 70, W - 152, 30, 4);

      c.strokeStyle = '#9c2f24';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(56, H - 98);
      c.lineTo(W - 56, H - 98);
      c.stroke();

      c.fillStyle = '#5a4636';
      c.font = '15px "Songti SC","Noto Serif SC",serif';
      c.textAlign = 'left';
      c.fillText('《纸火》Paper Fire · 民国水墨民俗经营单机', 58, H - 64);
      c.textAlign = 'right';
      c.fillText('永安纸扎铺掌柜  押印存证', W - 58, H - 64);

      const url = off.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = isEndlessEnd
        ? `paperfire-无尽总账-D${state.day}-W${wave}.png`
        : `paperfire-结业总账-D${state.day}-${endingId}.png`;
      document.body.append(a);
      a.click();
      a.remove();
      return true;
    } catch {
      return false;
    }
  }

  return {
    isOpen() {
      return open;
    },
    exportSummaryCard,
    play(state: GameState, onComplete?: () => void) {
      activeState = state;
      const kind = resolveEpilogueKind(state);
      beats = buildEpilogueBeats(kind, state);
      finishCb = onComplete ?? null;
      open = true;
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add('show'));
      if (exportBtn) {
        exportBtn.textContent = '保存结业总账纪念图 (PNG)';
      }
      applyBeat(0);
      nextBtn.focus({ preventScroll: true });
      cancelAnimationFrame(raf);
      if (!reducedMotion.matches) {
        raf = requestAnimationFrame(loop);
      }
    }
  };
}

function drawChapterCartouche(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seal: string,
  chapter: string,
  title: string,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 13px ${SERIF_FONT}`;
  const cw = ctx.measureText(chapter).width;
  ctx.font = `700 17px ${SERIF_FONT}`;
  const tw = ctx.measureText(title).width;
  const boxW = Math.min(520, Math.max(220, cw + tw + 74));
  const boxH = 38;

  ctx.fillStyle = 'rgba(18, 15, 13, 0.88)';
  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeStyle = 'rgba(226, 206, 174, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, boxW, boxH);
  ctx.strokeStyle = CINNABAR;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3, y + 3, boxW - 6, boxH - 6);

  drawRedSeal(ctx, x + 21, y + boxH / 2, 22, seal);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e88b76';
  ctx.font = `700 12.5px ${SERIF_FONT}`;
  ctx.fillText(chapter, x + 40, y + boxH / 2 + 0.5);

  ctx.fillStyle = '#f8f0df';
  ctx.font = `700 16.5px ${SERIF_FONT}`;
  ctx.fillText(title, x + 48 + cw, y + boxH / 2 + 0.5);
  ctx.restore();
}

function drawComicPanel(ctx: CanvasRenderingContext2D, panel: EpiloguePanelSpec, alpha: number) {
  const padX = 14;
  const padY = 11;
  const fontSize = 14.5;
  const lineH = 22;
  const hasHeader = Boolean(panel.speaker);
  const headerH = hasHeader ? 22 : 0;

  ctx.save();
  ctx.font = `600 ${fontSize}px ${SERIF_FONT}`;
  const lines = layoutStyledLines(ctx, panel.text, panel.width - padX * 2);
  const boxH = padY * 2 + headerH + lines.length * lineH;
  const drawY = Math.min(CANVAS_H - boxH - 16, panel.y + (1 - alpha) * 8);

  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(8, 7, 7, 0.52)';
  ctx.fillRect(panel.x + 5, drawY + 5, panel.width, boxH);

  if (panel.style === 'system') {
    ctx.fillStyle = 'rgba(18, 12, 12, 0.92)';
    ctx.fillRect(panel.x, drawY, panel.width, boxH);
    ctx.strokeStyle = '#c83a2c';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, drawY, panel.width, boxH);
    ctx.strokeStyle = 'rgba(234, 178, 111, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panel.x + 4, drawY + 4, panel.width - 8, boxH - 8);
    if (panel.sealChar) {
      drawRedSeal(ctx, panel.x + panel.width - 18, drawY + 18, 18, panel.sealChar);
    }
  } else if (panel.style === 'boy') {
    ctx.fillStyle = 'rgba(246, 239, 222, 0.95)';
    ctx.fillRect(panel.x, drawY, panel.width, boxH);
    ctx.strokeStyle = '#181412';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(panel.x, drawY, panel.width, boxH);
    ctx.fillStyle = CINNABAR;
    ctx.fillRect(panel.x, drawY, 5, boxH);
  } else {
    ctx.fillStyle = 'rgba(244, 236, 218, 0.93)';
    ctx.fillRect(panel.x, drawY, panel.width, boxH);
    ctx.strokeStyle = '#1a1614';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, drawY, panel.width, boxH);
    ctx.strokeStyle = 'rgba(164, 46, 36, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panel.x + 4, drawY + 4, panel.width - 8, boxH - 8);
  }

  let curY = drawY + padY + 9;
  if (hasHeader && panel.speaker) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 12.5px ${SERIF_FONT}`;
    ctx.fillStyle = panel.style === 'system' ? '#f2a186' : '#a8281e';
    ctx.fillText(panel.speaker, panel.x + padX, curY);
    curY += headerH;
  }

  ctx.font = `600 ${fontSize}px ${SERIF_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const baseFill = panel.style === 'system' ? '#f6ebd4' : '#1b1613';
  const accentFill = panel.style === 'system' ? '#ff8b6e' : '#a8221a';

  for (const line of lines) {
    let cx = panel.x + padX;
    for (const ch of line) {
      ctx.fillStyle = ch.accent ? accentFill : baseFill;
      ctx.fillText(ch.ch, cx, curY);
      cx += ctx.measureText(ch.ch).width;
    }
    curY += lineH;
  }

  ctx.restore();
}

function drawEndingAtmosphere(
  ctx: CanvasRenderingContext2D,
  mode: EpilogueBeat['fxMode'],
  t: number,
  slow: boolean
) {
  const time = slow ? 1.5 : t;
  ctx.save();
  if (mode === 'dawn' || mode === 'retreat') {
    for (let i = 0; i < 18; i++) {
      const p = (time * 0.14 + i * 0.08) % 1;
      const x = ((i * 67 + Math.sin(time * 0.8 + i) * 28) % (CANVAS_W - 60)) + 30;
      const y = CANVAS_H - p * (CANVAS_H - 40);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(226, 86, 60, 0.42)' : 'rgba(252, 232, 186, 0.48)';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'rain') {
    ctx.strokeStyle = 'rgba(216, 224, 226, 0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 34; i++) {
      const rx = ((i * 39 + time * 140) % (CANVAS_W + 120)) - 60;
      const ry = ((i * 57 + time * 520) % (CANVAS_H + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 12, ry + 32);
      ctx.stroke();
    }
  } else if (mode === 'embers' || mode === 'trap') {
    for (let i = 0; i < 24; i++) {
      const p = (time * 0.24 + i * 0.07) % 1;
      const x = ((i * 53 + Math.sin(time * 1.4 + i) * 34) % (CANVAS_W - 40)) + 20;
      const y = CANVAS_H - p * CANVAS_H;
      const a = Math.sin(p * Math.PI) * 0.78;
      ctx.fillStyle = i % 2 === 0 ? `rgba(244, 96, 62, ${a.toFixed(2)})` : `rgba(214, 42, 30, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'spectral') {
    for (let i = 0; i < 5; i++) {
      const mx = ((time * 24 + i * 220) % (CANVAS_W + 240)) - 120;
      const my = 390 + Math.sin(time + i) * 28;
      drawInkWashBlot(ctx, mx, my, 175, 58, 0.24, '142, 206, 194');
    }
  } else {
    // collapse: pale rising cold smoke & subtle tension ink lines
    for (let i = 0; i < 4; i++) {
      const sy = CANVAS_H - ((time * 32 + i * 110) % 440);
      drawInkWashBlot(ctx, 278 + Math.sin(time + i) * 20, sy, 34, 42, 0.16, '218, 224, 226');
    }
    dryBrushLine(ctx, 0, 12, CANVAS_W, 12, 2, 'rgba(182,40,30,0.35)', 0.45);
  }
  ctx.restore();
}

function drawWrappedText(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  let line = '';
  let row = 0;
  for (const ch of text) {
    const test = line + ch;
    if (c.measureText(test).width > maxWidth && line.length > 0) {
      row++;
      if (row >= maxLines) {
        c.fillText(`${line.slice(0, -1)}…`, x, y + (row - 1) * lineHeight);
        return;
      }
      c.fillText(line, x, y + (row - 1) * lineHeight);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) c.fillText(line, x, y + row * lineHeight);
}
