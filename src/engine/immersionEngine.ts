import { getNightOrderById, getScheduledNightOrder } from '../data/night';
import type { GameState } from '../data/types';
import { hasSkill } from './state';
import { localizeAqiPersonality } from '../i18n/data';
import { computeRecognitionState, computeSystemLevel } from './systemEngine';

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
function withAqiOverlay(view: AqiPersonalityView): AqiPersonalityView {
  const ov = localizeAqiPersonality(view.stage);
  if (!ov) return view;
  return {
    ...view,
    label: ov.label,
    mascotWhisper: ov.mascotWhisper,
    panelBroadcast: ov.panelBroadcast
  };
}

export function resolveAqiPersonality(state: GameState): AqiPersonalityView {
  const diaryCount = (state.diaryPageIds ?? []).length;
  const recog = computeRecognitionState(state);
  const lv = computeSystemLevel(state);

  if (diaryCount >= 5) {
    return withAqiOverlay({
      stage: 5,
      label: '契灵摊牌 · 终局对峙',
      mascotWhisper: '「……好吧。满阶终审钟响，看看是百年死契硬，还是你攒下那点人心硬。」',
      panelBroadcast: '叮——五页绝笔已尽数启封。契约不可私毁，契火满阶终审之夜，本灵将在竹凳前候着新掌柜。',
      eerieEyes: true
    });
  }

  if (diaryCount >= 3 || recog.pct >= 75) {
    return withAqiOverlay({
      stage: 4,
      label: '冷酷守契 · 占有欲暴露',
      mascotWhisper: `「承认度 ${recog.pct}% 啦。我拿现世记忆把你糊得这么像活人，你还真想走出永安镇？」`,
      panelBroadcast: `叮——【系统承认度 ${recog.pct}%】。别再白费力气攒街坊人情了，十五夜一到，柜角老竹凳本就该归你。`,
      eerieEyes: true
    });
  }

  if (diaryCount >= 1) {
    return withAqiOverlay({
      stage: 3,
      label: '警觉试探 · 暗抑真相',
      mascotWhisper: '「掌柜，柜角那尊旧纸人早就烂透了……别再翻它留下的脏纸片了好不好？」',
      panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」。检测到宿主私查前任废纸，翻久了灯会暗的哦，不如专心赚功德换粮。`,
      eerieEyes: true
    });
  }

  if (state.day >= 4) {
    return withAqiOverlay({
      stage: 2,
      label: '微妙黏腻 · 孤立诱导',
      mascotWhisper: '「外头那些活人嘴最碎了，还是守在双红灯里跟阿契算账最安稳呀。」',
      panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」运转良好。现存 ${state.pts} 功德，凡人信不过，只有契约不会负你。`,
      eerieEyes: false
    });
  }

  return withAqiOverlay({
    stage: 1,
    label: '殷勤向导 · 初阶绑定',
    mascotWhisper: `「掌柜早呀～现有 ${state.pts} 功德，快攒功德换口粮，阿契会一直陪着你哒！(S)」`,
    panelBroadcast: `叮——Lv.${lv.level}「${lv.title}」在线为您值守。赚取功德兑换口粮与法器，阿契会帮您稳稳撑过十五夜～`,
    eerieEyes: false
  });
}

export interface PeepholeObservation {
  knockKind: 'steady' | 'trap' | 'peak' | 'ambiguous';
  knockLabel: string;
  clues: string[];
}

const NEUTRAL_KNOCK_LABELS = [
  '门环轻叩三下 · 停在红灯晕边',
  '檐外寒雾深重 · 叩门声忽远忽近',
  '门外身影微停 · 似在隔门打量灯火',
  '木门传来低沉叩响 · 寒气顺门缝微渗'
] as const;

const NEUTRAL_SHADOW_CLUES = [
  '门缝微影：青雾压低门槛，灯影之外只见模糊轮廓。',
  '门缝微影：来客立于红灯晕缘，衣角沾着老街夜露。',
  '门缝微影：檐下月光被雾色遮散，难以分辨来者面目。',
  '门缝微影：双红灯微颤半寸，门槛外只闻极轻的衣袂声。'
] as const;

function hashString(input: string): number {
  let h = 17;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) % 997;
  }
  return h;
}

/**
 * 沉浸模块 ③：门缝三感辨伪（防免费明牌剧透）
 * - 未勘验/未扫描/无「听声辨影」前：仅给中性氛围感官细节，不泄露真假！
 * - 动用红线墨斗 / 破旧铜镜 / 破绽扫描 / 听声辨影后：方显露确凿破绽或已核禁忌。
 */
export function buildPeepholeObservation(state: GameState): PeepholeObservation | null {
  if (state.phase !== 'board' || !state.selectedNightOrderId) return null;
  const id = state.selectedNightOrderId;
  const schedOpts = { endless: Boolean(state.endless), isMaxLevel: computeSystemLevel(state).isMax };
  const selected = getNightOrderById(id) ?? getScheduledNightOrder(state.day, state.h, schedOpts);
  const isTrap = Boolean(selected.isTrap);
  const isPeak = Boolean(selected.peak);
  const tonightMain = getScheduledNightOrder(state.day, state.h, schedOpts);
  const isPeakNight = Boolean(tonightMain.peak);

  const scanned = (state.scannedTrapDays ?? []).includes(state.day);
  const informed = state.informedDays.includes(state.day);
  const hasEcho = hasSkill(state, 'sight_echo');
  const inspectedTools = state.inspectedNightOrderIds?.[id] ?? [];
  const inspected = inspectedTools.length > 0;

  if (isTrap) {
    // 唯有经过法器勘验、破绽扫描或听声辨影时，门缝察异才定性为诱杀破绽
    if (inspected || scanned || hasEcho) {
      const clues: string[] = [];
      if (inspectedTools.includes('bronze_mirror') || scanned || hasEcho) {
        clues.push(`破绽：${selected.trapClueHint ?? selected.intelHintVerified}`);
      } else {
        clues.push('红线测邪：朱砂红线寸断，此客绝非守规正客！');
      }
      return {
        knockKind: 'trap',
        knockLabel: '察出伪装破绽 · 切忌跨出门槛',
        clues
      };
    }

    // 未勘验：中性氛围观察（顶格夜同样营造高压雾气，不免费泄底）
    const idx = hashString(`${state.day}_${id}`);
    return {
      knockKind: isPeakNight ? 'peak' : 'ambiguous',
      knockLabel: isPeakNight
        ? '远街煞气翻涌 · 门外人影幢幢'
        : NEUTRAL_KNOCK_LABELS[idx % NEUTRAL_KNOCK_LABELS.length],
      clues: [NEUTRAL_SHADOW_CLUES[(idx + 1) % NEUTRAL_SHADOW_CLUES.length]]
    };
  }

  // 正规诡客 / 异闻奇客：仅在动用法器勘验或八卦破绽扫描后才在门缝直接标定为「已验正册来客」，
  // 单靠白天打听（informed）不免费泄露真假来客身份，避免与诱杀诡出现门缝样式差异。
  if (inspected || scanned) {
    const clues: string[] = [];
    if ((informed || scanned || inspectedTools.includes('bronze_mirror')) && selected.taboo) {
      clues.push(`已核禁忌：${selected.taboo}`);
    } else if (inspectedTools.includes('red_thread')) {
      clues.push('红线测邪：朱砂线紧绷不颤，确在永安正册之中。');
    } else {
      clues.push('门缝微影：来客停在界碑之外，静候铺主应门。');
    }
    return {
      knockKind: isPeak ? 'peak' : 'steady',
      knockLabel: isPeak ? '顶格威压临门 · 双红灯压低半寸' : '已验正册来客 · 停于门槛之外',
      clues
    };
  }

  // 未勘验、未打听：保持与诱杀诡同级别的中性氛围提示，真正靠听三幕台词或用法器分辨
  const idx = hashString(`${state.day}_${id}`);
  return {
    knockKind: isPeak ? 'peak' : 'ambiguous',
    knockLabel: isPeak
      ? '远街煞气翻涌 · 门外人影幢幢'
      : NEUTRAL_KNOCK_LABELS[idx % NEUTRAL_KNOCK_LABELS.length],
    clues: [NEUTRAL_SHADOW_CLUES[idx % NEUTRAL_SHADOW_CLUES.length]]
  };
}
