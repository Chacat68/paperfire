import type { GuestVariant } from './characters';
import {
  CINNABAR,
  CINNABAR_BRIGHT,
  INK,
  drawComicSfx,
  drawInkWashBlot,
  drawRedSeal,
  drawVerticalCalligraphy,
  dryBrushLine,
  inkLine,
  inkPoly,
  inkRect
} from './textures';

/**
 * 全角色独一无二登场演出系统（30 种角色立绘变体 + 3 位特殊节点夜客 = 33 套互不重复的专属入场）
 * 严格遵循《纸火》「黑白水墨 · 民国连环画线描 · 一点朱砂」美学规范。
 */
export type GuestEntranceId =
  | GuestVariant
  | 'watched_door'
  | 'quiet_borrower'
  | 'final_audit';

export interface GuestEntrancePose {
  x: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  tilt: number;
  doorPush: number;
  camGlanceX: number;
  camShakeX: number;
  camShakeY: number;
  ghostOffsetX: number;
  ghostAlpha: number;
}

export interface GuestEntranceFxOpts {
  id: GuestEntranceId;
  x: number;
  targetX: number;
  baseY: number;
  progress: number; // 0..1 during entrance, 1 after settled
  seconds: number;
  layer: 'back' | 'front';
  slow: boolean;
}

const DOOR_X = 1298;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const k = clamp01(t);
  return 1 - (1 - k) ** 3;
}

function easeInOutQuad(t: number): number {
  const k = clamp01(t);
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}

function easeOutBack(t: number): number {
  const k = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
}

/** 根据立绘变体与当前订单键解析出唯一入场剧本 ID */
export function resolveGuestEntranceId(
  variant: GuestVariant | null,
  orderKey: string | null
): GuestEntranceId | null {
  if (!variant) return null;
  if (orderKey === 'n4_watched_door') return 'watched_door';
  if (orderKey === 'n14_quiet_borrower') return 'quiet_borrower';
  if (orderKey === 'n15_final_ledger') return 'final_audit';
  return variant;
}

/** 每位角色定制专属登场节奏时长（秒） */
export function getGuestEntranceDuration(id: GuestEntranceId): number {
  switch (id) {
    // 活人主顾（各有步态节奏）
    case 'chen_auntie':
      return 1.55;
    case 'day_villager':
      return 1.5;
    case 'ajie_day':
      return 1.45;
    case 'wu_day':
      return 1.95;
    case 'elder_scholar':
      return 2.1;
    case 'doctor_lin':
      return 1.6;
    case 'merchant_woman':
      return 1.75;
    case 'boatman_day':
      return 1.7;
    case 'wu_night':
      return 1.45;
    // 夜客与顶格大煞
    case 'paper_boy':
      return 1.7;
    case 'masked_wu':
      return 1.95;
    case 'ajie_night':
      return 1.55;
    case 'night_auntie':
      return 2.05;
    case 'umbrella':
      return 1.9;
    case 'watched_door':
      return 2.1;
    case 'old_accountant':
      return 1.9;
    case 'final_audit':
      return 2.25;
    case 'paper_bride':
      return 2.1;
    case 'mirror_guest':
      return 1.95;
    case 'tailor_ghost':
      return 1.95;
    case 'lantern_child':
      return 2.0;
    case 'temple_deity':
      return 2.2;
    case 'ash_collector':
      return 1.9;
    case 'ferry_ghost':
      return 2.0;
    case 'opera_ghost':
      return 2.15;
    case 'quiet_borrower':
      return 1.85;
    // 异闻奇客
    case 'midnight_courier':
      return 1.65;
    case 'smiling_surgeon':
      return 1.85;
    case 'crimson_senior':
      return 2.05;
    case 'zodiac_goat':
      return 2.05;
    case 'zuowang_jester':
      return 1.85;
    case 'puppet_twins':
      return 2.0;
    case 'drowned_student':
      return 2.0;
  }
}

/** 计算门步入型角色通用基础曲线，再按个人步态微调 */
function makeDoorWalkPose(
  progress: number,
  targetX: number,
  opts: {
    steps: number;
    bobAmp: number;
    tiltAmp: number;
    doorPeak: number;
    glance: number;
    startDelay?: number;
    scaleStart?: number;
    depthStart?: number;
    ease?: (t: number) => number;
    pauseAt?: number;
  }
): GuestEntrancePose {
  const startDelay = opts.startDelay ?? 0.08;
  const rawW = clamp01((progress - startDelay) / (1 - startDelay));
  let walkP = rawW;
  if (opts.pauseAt && rawW > opts.pauseAt && rawW < opts.pauseAt + 0.14) {
    // 停顿打量半拍（如吴支书进门背手巡视、老张头驻杖歇气）
    walkP = opts.pauseAt + (rawW - opts.pauseAt) * 0.25;
  } else if (opts.pauseAt && rawW >= opts.pauseAt + 0.14) {
    const base = opts.pauseAt + 0.14 * 0.25;
    const rem = (rawW - (opts.pauseAt + 0.14)) / (1 - (opts.pauseAt + 0.14));
    walkP = base + rem * (1 - base);
  }
  const eased = (opts.ease ?? easeInOutQuad)(walkP);
  const scaleStart = opts.scaleStart ?? 0.8;
  const depthStart = opts.depthStart ?? -18;
  const strideFade = Math.sin(walkP * Math.PI);
  const s = scaleStart + (1 - scaleStart) * eased;
  return {
    x: DOOR_X + (targetX - DOOR_X) * eased,
    offsetY: depthStart * (1 - eased) - Math.abs(Math.sin(walkP * Math.PI * opts.steps)) * opts.bobAmp * strideFade,
    scaleX: s,
    scaleY: s,
    alpha: clamp01(progress / 0.2),
    tilt: Math.sin(walkP * Math.PI * opts.steps) * opts.tiltAmp * strideFade,
    doorPush: progress < 0.72 ? Math.sin((progress / 0.72) * Math.PI) * opts.doorPeak : 0,
    camGlanceX: progress < 0.88 ? Math.sin((progress / 0.88) * Math.PI) * opts.glance : 0,
    camShakeX: 0,
    camShakeY: 0,
    ghostOffsetX: 0,
    ghostAlpha: 0
  };
}

/** 计算每一帧角色的精确空间姿态（位移、缩放、翻转、倾斜、重影、推门、镜头微震） */
export function computeGuestEntrancePose(
  id: GuestEntranceId,
  progress: number,
  targetX: number,
  seconds: number,
  slow: boolean
): GuestEntrancePose {
  if (slow || progress >= 1) {
    return {
      x: targetX,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      tilt: 0,
      doorPush: 0,
      camGlanceX: 0,
      camShakeX: 0,
      camShakeY: 0,
      ghostOffsetX: 0,
      ghostAlpha: 0
    };
  }

  const p = clamp01(progress);

  switch (id) {
    // 1. 陈婶：热情爽快推门，拎竹篮轻快碎步一路小颠进来，末段热络微倾身
    case 'chen_auntie': {
      const base = makeDoorWalkPose(p, targetX, {
        steps: 7,
        bobAmp: 10.5,
        tiltAmp: 0.036,
        doorPeak: 1.9,
        glance: 92,
        startDelay: 0.06
      });
      if (p > 0.82) {
        base.tilt -= Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.045;
      }
      return base;
    }

    // 2. 寻常活人街坊/户主：推门稳步赶路，带微微前倾跨槛
    case 'day_villager': {
      const base = makeDoorWalkPose(p, targetX, {
        steps: 6,
        bobAmp: 7.8,
        tiltAmp: 0.022,
        doorPeak: 1.55,
        glance: 84
      });
      base.tilt -= 0.025 * Math.sin(p * Math.PI);
      return base;
    }

    // 3. 阿杰（白天探店博主）：滑步冲进门、半途举手机急停晃镜头拍照、再凑到柜台前
    case 'ajie_day': {
      const dash = easeOutBack(clamp01((p - 0.06) / 0.72));
      const settle = p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1;
      const x = DOOR_X + (targetX - DOOR_X) * Math.min(1.04, dash);
      const hop = -Math.abs(Math.sin(p * Math.PI * 4)) * 13 * settle;
      const scale = 0.78 + 0.22 * easeOutCubic(p);
      return {
        x: p > 0.78 ? targetX + (x - targetX) * settle : x,
        offsetY: -16 * (1 - easeOutCubic(p)) + hop,
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01(p / 0.16),
        tilt: (p < 0.65 ? -0.085 : Math.sin(p * 24) * 0.03) * settle,
        doorPush: p < 0.65 ? Math.sin((p / 0.65) * Math.PI) * 2.1 : 0,
        camGlanceX: p < 0.78 ? Math.sin((p / 0.78) * Math.PI) * 110 : 0,
        camShakeX: p > 0.48 && p < 0.62 ? Math.sin(seconds * 55) * 2.5 : 0,
        camShakeY: 0,
        ghostOffsetX: p < 0.55 ? 28 * (1 - p / 0.55) : 0,
        ghostAlpha: p < 0.55 ? 0.22 * (1 - p / 0.55) : 0
      };
    }

    // 4. 吴支书（白天干部）：推门驻足巡视半拍，背手昂首官步沉稳踱来，几乎不晃
    case 'wu_day': {
      return makeDoorWalkPose(p, targetX, {
        steps: 5,
        bobAmp: 4.2,
        tiltAmp: 0.011,
        doorPeak: 1.5,
        glance: 82,
        startDelay: 0.12,
        pauseAt: 0.2
      });
    }

    // 5. 老张头/老学究/戏班班主：拄拐缓步笃笃踱入，重步慢顿、身微前躬
    case 'elder_scholar': {
      const base = makeDoorWalkPose(p, targetX, {
        steps: 5,
        bobAmp: 6.2,
        tiltAmp: 0.032,
        doorPeak: 1.35,
        glance: 76,
        startDelay: 0.12,
        pauseAt: 0.44
      });
      base.tilt -= 0.03 * Math.sin(p * Math.PI);
      return base;
    }

    // 6. 林医生（西医洁癖大夫）：推门拂袖，身姿笔挺精准匀速大步走来（零左右晃动）
    case 'doctor_lin': {
      const walkP = clamp01((p - 0.1) / 0.86);
      const eased = easeOutCubic(walkP);
      const scale = 0.82 + 0.18 * eased;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased,
        offsetY: -14 * (1 - eased) - Math.abs(Math.sin(walkP * Math.PI * 5)) * 3.2 * Math.sin(walkP * Math.PI),
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01(p / 0.18),
        tilt: 0,
        doorPush: p < 0.62 ? Math.sin((p / 0.62) * Math.PI) * 1.45 : 0,
        camGlanceX: p < 0.82 ? Math.sin((p / 0.82) * Math.PI) * 78 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 7. 柳记学徒/茶馆老板娘：侧身轻推门缝，莲步款款滑行般温婉移来
    case 'merchant_woman': {
      const walkP = clamp01((p - 0.09) / 0.89);
      const eased = easeInOutQuad(walkP);
      const scale = 0.81 + 0.19 * eased;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased,
        offsetY: -16 * (1 - eased) - Math.sin(walkP * Math.PI * 4) * 2.5 * Math.sin(walkP * Math.PI),
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01(p / 0.22),
        tilt: Math.sin(walkP * Math.PI * 2) * 0.018,
        doorPush: p < 0.68 ? Math.sin((p / 0.68) * Math.PI) * 1.25 : 0,
        camGlanceX: p < 0.84 ? Math.sin((p / 0.84) * Math.PI) * 72 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 8. 渡口老船工/香客：阔步迈入，带船夫摇橹般左右轻荡肩摆
    case 'boatman_day': {
      return makeDoorWalkPose(p, targetX, {
        steps: 4,
        bobAmp: 9.5,
        tiltAmp: 0.058,
        doorPeak: 1.85,
        glance: 92,
        startDelay: 0.07
      });
    }

    // 9. 吴支书（夜）：贴门缝急闪潜入，弯腰快步压低身形，木门瞬间合拢
    case 'wu_night': {
      const walkP = clamp01((p - 0.04) / 0.86);
      const eased = easeOutCubic(walkP);
      const scale = 0.83 + 0.17 * eased;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased,
        offsetY: -10 * (1 - eased) + 8 * Math.sin(walkP * Math.PI) - Math.abs(Math.sin(walkP * Math.PI * 7)) * 5,
        scaleX: scale,
        scaleY: scale * (1 - 0.04 * Math.sin(walkP * Math.PI)),
        alpha: clamp01(p / 0.14),
        tilt: -0.065 * Math.sin(walkP * Math.PI),
        doorPush: p < 0.42 ? Math.sin((p / 0.42) * Math.PI) * 1.15 : 0,
        camGlanceX: p < 0.72 ? Math.sin((p / 0.72) * Math.PI) * 85 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 18 * (1 - eased),
        ghostAlpha: 0.28 * (1 - eased)
      };
    }

    // 10. 纸马童：「折纸成身」——黄纸单旋卷成纸片，由窄折纸啪地展开并轻盈蹦落柜台前
    case 'paper_boy': {
      const unfoldP = clamp01((p - 0.22) / 0.62);
      const eased = easeOutBack(unfoldP);
      const hopY = p < 0.85 ? -Math.abs(Math.sin(unfoldP * Math.PI * 2)) * 28 * (1 - unfoldP * 0.65) : 0;
      return {
        x: targetX,
        offsetY: -54 * (1 - easeOutCubic(unfoldP)) + hopY,
        scaleX: Math.max(0.14, 0.16 + 0.84 * easeOutCubic(unfoldP)),
        scaleY: 0.72 + 0.28 * Math.min(1.06, eased),
        alpha: clamp01((p - 0.16) / 0.22),
        tilt: Math.sin(unfoldP * Math.PI * 3) * 0.08 * (1 - unfoldP),
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 11. 借面夜客：「双影叠合 · 纸面贴脸」——浓墨影先顺门缝滑到柜前直立，随后重影剧抖叠成真身
    case 'masked_wu': {
      const slideP = clamp01(p / 0.55);
      const snapP = clamp01((p - 0.5) / 0.45);
      const eased = easeOutCubic(slideP);
      const glitch = p > 0.48 && p < 0.88 ? Math.sin(seconds * 46) * (1 - snapP) : 0;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased,
        offsetY: -12 * (1 - eased),
        scaleX: 0.55 + 0.45 * easeOutCubic(clamp01((p - 0.35) / 0.5)),
        scaleY: 1.08 - 0.08 * easeOutCubic(snapP),
        alpha: clamp01(p / 0.22) * (0.55 + 0.45 * easeOutCubic(snapP)),
        tilt: glitch * 0.04,
        doorPush: p < 0.38 ? Math.sin((p / 0.38) * Math.PI) * 0.85 : 0,
        camGlanceX: p < 0.62 ? Math.sin((p / 0.62) * Math.PI) * 76 : 0,
        camShakeX: glitch * 3.5,
        camShakeY: 0,
        ghostOffsetX: (1 - easeOutCubic(snapP)) * 46 * (glitch >= 0 ? 1 : -1),
        ghostAlpha: (1 - easeOutCubic(snapP)) * 0.52
      };
    }

    // 12. 阿杰夜惊（第三盏灯）：猛撞木门踉跄跌冲进屋、门板剧震、险些扑倒又急刹稳住
    case 'ajie_night': {
      const rushP = clamp01((p - 0.04) / 0.72);
      const eased = easeOutCubic(rushP);
      const stumble = p < 0.82 ? Math.sin(rushP * Math.PI * 5) : 0;
      const slamShake = p < 0.28 ? (1 - p / 0.28) * 7.5 : 0;
      const scale = 0.78 + 0.22 * eased;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased + (p > 0.7 && p < 0.9 ? -18 * Math.sin(((p - 0.7) / 0.2) * Math.PI) : 0),
        offsetY: -14 * (1 - eased) - Math.abs(stumble) * 11 * (1 - rushP * 0.5),
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01(p / 0.1),
        tilt: (-0.11 * (1 - rushP) + stumble * 0.055) * (1 - clamp01((p - 0.78) / 0.22)),
        doorPush: p < 0.52 ? Math.sin((p / 0.52) * Math.PI) * 2.35 : 0,
        camGlanceX: p < 0.76 ? Math.sin((p / 0.76) * Math.PI) * 124 : 0,
        camShakeX: Math.sin(seconds * 68) * slamShake,
        camShakeY: Math.cos(seconds * 54) * slamShake * 0.65,
        ghostOffsetX: rushP < 0.8 ? 34 * (1 - rushP) : 0,
        ghostAlpha: rushP < 0.8 ? 0.3 * (1 - rushP) : 0
      };
    }

    // 13. 夜半假亲戚/画皮伪客（陈婶侄女等）：门开一指，非人僵直顿帧滑步贴近（无自然起伏、偶发抽帧卡顿）
    case 'night_auntie': {
      const raw = clamp01((p - 0.1) / 0.86);
      // 诡异的 9 帧抽帧顿挫感（像旧胶片缺帧的画皮）
      const stepped = Math.floor(raw * 9) / 9 + (raw * 9 - Math.floor(raw * 9)) * 0.35 / 9;
      const eased = easeInOutQuad(clamp01(stepped));
      const scale = 0.82 + 0.18 * eased;
      return {
        x: DOOR_X + (targetX - DOOR_X) * eased,
        offsetY: -14 * (1 - eased),
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01(p / 0.25),
        tilt: (Math.floor(raw * 9) % 2 === 0 ? 1 : -1) * 0.028 * (1 - raw),
        doorPush: p < 0.68 ? Math.sin((p / 0.68) * Math.PI) * 0.92 : 0,
        camGlanceX: p < 0.85 ? Math.sin((p / 0.85) * Math.PI) * 74 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 22 * (1 - raw),
        ghostAlpha: 0.25 * (1 - raw)
      };
    }

    // 14. 雨夜撑伞诡：「晴夜黑雨骤落 · 伞下凝身」——黑雨淋下，身影自上而下沉凝定立
    case 'umbrella': {
      const appear = clamp01((p - 0.22) / 0.64);
      const eased = easeOutCubic(appear);
      return {
        x: targetX,
        offsetY: -18 * (1 - eased),
        scaleX: 0.95 + 0.05 * eased,
        scaleY: 0.96 + 0.04 * eased,
        alpha: eased,
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 15. 门缝索名诡（被盯）：门缝先闪出惨白竖瞳偷窥，随即贴门暗影极速压近
    case 'watched_door': {
      const crawlP = clamp01((p - 0.42) / 0.52);
      const eased = easeOutCubic(crawlP);
      const scale = 0.72 + 0.28 * eased;
      return {
        x: DOOR_X - 24 + (targetX - (DOOR_X - 24)) * eased,
        offsetY: 16 * (1 - eased),
        scaleX: scale,
        scaleY: scale,
        alpha: p < 0.38 ? 0 : clamp01((p - 0.38) / 0.22),
        tilt: -0.09 * (1 - eased),
        doorPush: p < 0.45 ? 0.42 : 0.42 * (1 - crawlP),
        camGlanceX: p < 0.72 ? Math.sin((p / 0.72) * Math.PI) * 118 : 0,
        camShakeX: p > 0.2 && p < 0.5 ? Math.sin(seconds * 42) * 2.2 : 0,
        camShakeY: 0,
        ghostOffsetX: 38 * (1 - eased),
        ghostAlpha: 0.42 * (1 - eased)
      };
    }

    // 16. 旧账阴差：「墨笔落簿 · 算盘珠响现身」——竖排墨幕刷开，阴差一步踏出定神
    case 'old_accountant': {
      const appear = clamp01((p - 0.26) / 0.58);
      const eased = easeOutCubic(appear);
      return {
        x: targetX + 34 * (1 - eased),
        offsetY: -6 * (1 - eased),
        scaleX: 0.94 + 0.06 * eased,
        scaleY: 0.94 + 0.06 * eased,
        alpha: eased,
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 17. 十五日终审 · 大账阴差与纸马童：「朱砂终审敕印镇台」——天降朱砂巨印震幕，庄严显圣
    case 'final_audit': {
      const appear = clamp01((p - 0.3) / 0.56);
      const eased = easeOutCubic(appear);
      const stampShake = p > 0.22 && p < 0.42 ? (1 - (p - 0.22) / 0.2) * 6.5 : 0;
      return {
        x: targetX,
        offsetY: -28 * (1 - eased),
        scaleX: 1.06 - 0.06 * eased,
        scaleY: 1.06 - 0.06 * eased,
        alpha: eased,
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: Math.sin(seconds * 64) * stampShake,
        camShakeY: Math.cos(seconds * 58) * stampShake,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 18. 无轿纸新娘（D6 顶格）：「十里朱砂红烟 · 唢呐喜煞」——红烟翻涌由虚转实、微飘升浮现
    case 'paper_bride': {
      const appear = clamp01((p - 0.2) / 0.66);
      const eased = easeOutCubic(appear);
      return {
        x: targetX,
        offsetY: 24 * (1 - eased) - Math.sin(appear * Math.PI * 2) * 4 * (1 - appear),
        scaleX: 0.91 + 0.09 * eased,
        scaleY: 0.91 + 0.09 * eased,
        alpha: eased,
        tilt: Math.sin(appear * Math.PI) * 0.02,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 19. 铜镜照影诡：「古镜水波裂纹 · 镜中步出」——水平镜像翻转 (-0.85 → +1) 跨出铜镜
    case 'mirror_guest': {
      const stepP = clamp01((p - 0.24) / 0.62);
      const eased = easeInOutQuad(stepP);
      // 从镜像面翻转过来，避免 scaleX === 0 瞬间消失
      const flip = -0.85 + 1.85 * eased;
      const safeScaleX = Math.abs(flip) < 0.08 ? (flip < 0 ? -0.08 : 0.08) : flip;
      return {
        x: targetX,
        offsetY: 10 * (1 - eased),
        scaleX: safeScaleX,
        scaleY: 0.93 + 0.07 * eased,
        alpha: clamp01((p - 0.16) / 0.24),
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: p > 0.52 && p < 0.64 ? Math.sin(seconds * 62) * 2.4 : 0,
        camShakeY: 0,
        ghostOffsetX: (1 - eased) * -28,
        ghostAlpha: (1 - eased) * 0.35
      };
    }

    // 20. 断线裁缝诡：「朱砂经纬红线 · 凭空缝合」——身形被四周红线像织布一样由细拉宽缝合成形
    case 'tailor_ghost': {
      const stitchP = clamp01((p - 0.24) / 0.62);
      const eased = easeOutCubic(stitchP);
      return {
        x: targetX,
        offsetY: 8 * (1 - eased),
        scaleX: 0.32 + 0.68 * eased,
        scaleY: 1.09 - 0.09 * eased,
        alpha: clamp01((p - 0.2) / 0.32),
        tilt: Math.sin(stitchP * Math.PI * 4) * 0.03 * (1 - stitchP),
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 21. 无影提灯童：「青白幽火漂浮 · 贴地滑现」——随青白孤火画正弦弧线从右侧悄无声息飘来
    case 'lantern_child': {
      const floatP = clamp01((p - 0.08) / 0.86);
      const eased = easeOutCubic(floatP);
      return {
        x: targetX + 340 * (1 - eased),
        offsetY: -22 * (1 - eased) + Math.sin(floatP * Math.PI * 3) * 14 * (1 - eased * 0.8),
        scaleX: 0.84 + 0.16 * eased,
        scaleY: 0.84 + 0.16 * eased,
        alpha: clamp01((p - 0.28) / 0.44),
        tilt: -0.05 * (1 - eased),
        doorPush: 0,
        camGlanceX: p < 0.72 ? Math.sin((p / 0.72) * Math.PI) * 52 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 22. 百戏游神（D10 顶格）：「玄金香火神柱 · 靠旗破空降临」——自高空神柱垂降镇压台前 + 沉重震屏
    case 'temple_deity': {
      const dropP = clamp01((p - 0.16) / 0.58);
      const eased = easeOutCubic(dropP);
      const impact = p > 0.66 && p < 0.88 ? (1 - (p - 0.66) / 0.22) * 8.5 : 0;
      const bounce = p > 0.68 && p < 0.88 ? Math.sin(((p - 0.68) / 0.2) * Math.PI) * 0.045 : 0;
      return {
        x: targetX,
        offsetY: -220 * (1 - eased),
        scaleX: 1.08 - 0.08 * eased + bounce,
        scaleY: 1.08 - 0.08 * eased - bounce * 0.8,
        alpha: clamp01((p - 0.12) / 0.26),
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: Math.sin(seconds * 62) * impact * 0.55,
        camShakeY: Math.cos(seconds * 50) * impact,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 23. 收灰炉头诡：「漫天冷白香灰 · 聚灰成形」——沉静从下方灰雾里徐徐浮起
    case 'ash_collector': {
      const riseP = clamp01((p - 0.24) / 0.66);
      const eased = easeOutCubic(riseP);
      return {
        x: targetX,
        offsetY: 42 * (1 - eased),
        scaleX: 0.94 + 0.06 * eased,
        scaleY: 0.9 + 0.1 * eased,
        alpha: eased,
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 24. 渡口湿衣诡：「江涛墨浪漫槛 · 踏水浮出」——从翻滚墨青水浪深处晃荡升浮而出
    case 'ferry_ghost': {
      const riseP = clamp01((p - 0.2) / 0.68);
      const eased = easeOutCubic(riseP);
      return {
        x: targetX + Math.sin(riseP * Math.PI * 2) * 14 * (1 - riseP),
        offsetY: 88 * (1 - eased),
        scaleX: 0.92 + 0.08 * eased,
        scaleY: 0.92 + 0.08 * eased,
        alpha: clamp01((p - 0.16) / 0.36),
        tilt: Math.sin(riseP * Math.PI * 2.5) * 0.055 * (1 - riseP),
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 25. 空椅听戏诡（D13 顶格）：「素白水袖拂屏 · 鼓点惊梦」——双水袖掠屏后优雅旋身收袖定格
    case 'opera_ghost': {
      const spinP = clamp01((p - 0.28) / 0.58);
      const eased = easeOutCubic(spinP);
      // 轻盈京剧旋身效果（scaleX 从窄侧身展开并伴随优雅微倾）
      const turnX = 0.22 + 0.78 * eased;
      return {
        x: targetX + 46 * (1 - eased),
        offsetY: -18 * (1 - eased) - Math.sin(spinP * Math.PI) * 10,
        scaleX: turnX,
        scaleY: 0.95 + 0.05 * eased,
        alpha: clamp01((p - 0.22) / 0.32),
        tilt: (1 - eased) * 0.09,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: -32 * (1 - eased),
        ghostAlpha: 0.36 * (1 - eased)
      };
    }

    // 26. 还物无声诡（D14）：「无声落纸还单」——全无门响与脚步，一张旧单飘落间悄然显影
    case 'quiet_borrower': {
      const appear = clamp01((p - 0.32) / 0.58);
      const eased = easeInOutQuad(appear);
      return {
        x: targetX,
        offsetY: -12 * (1 - eased),
        scaleX: 0.97 + 0.03 * eased,
        scaleY: 0.97 + 0.03 * eased,
        alpha: eased,
        tilt: 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 27. 4:44 诡异外卖员：「惨白车灯扫射 · 急刹滑入」——右侧高速滑冲急刹，车身猛前倾回弹
    case 'midnight_courier': {
      const zoomP = clamp01((p - 0.14) / 0.54);
      const brakeP = clamp01((p - 0.68) / 0.3);
      const eased = easeOutCubic(zoomP);
      const overshoot = p > 0.62 && p < 0.88 ? -26 * Math.sin(((p - 0.62) / 0.26) * Math.PI) : 0;
      const brakeTilt =
        p < 0.66 ? -0.14 * (1 - zoomP * 0.4) : Math.sin(brakeP * Math.PI) * 0.11;
      const shake = p > 0.58 && p < 0.78 ? (1 - (p - 0.58) / 0.2) * 5.2 : 0;
      return {
        x: DOOR_X + 60 + (targetX - (DOOR_X + 60)) * eased + overshoot,
        offsetY: -8 * (1 - eased),
        scaleX: 0.84 + 0.16 * eased,
        scaleY: 0.84 + 0.16 * eased,
        alpha: clamp01((p - 0.1) / 0.16),
        tilt: brakeTilt,
        doorPush: p < 0.56 ? Math.sin((p / 0.56) * Math.PI) * 2.0 : 0,
        camGlanceX: p < 0.65 ? Math.sin((p / 0.65) * Math.PI) * 116 : 0,
        camShakeX: Math.sin(seconds * 72) * shake,
        camShakeY: Math.cos(seconds * 64) * shake * 0.5,
        ghostOffsetX: p < 0.72 ? 64 * (1 - zoomP) : 0,
        ghostAlpha: p < 0.72 ? 0.44 * (1 - zoomP) : 0
      };
    }

    // 28. 笑面诡医 · 三号病房：「手术寒光十字 · 墨滴吊液显形」——刀光斩裂黑暗，歪头冷然浮出
    case 'smiling_surgeon': {
      const appear = clamp01((p - 0.28) / 0.58);
      const eased = easeOutCubic(appear);
      const headCock = Math.sin(appear * Math.PI) * -0.07;
      return {
        x: targetX,
        offsetY: -14 * (1 - eased),
        scaleX: 0.96 + 0.04 * eased,
        scaleY: 0.96 + 0.04 * eased,
        alpha: eased,
        tilt: headCock,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: p > 0.22 && p < 0.34 ? Math.sin(seconds * 75) * 3.8 : 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 29. 四楼琴房 · 血红衣学姐：「血色五线音符 · 断弦飘落」——断弦声起，如羽毛般轻飘落地
    case 'crimson_senior': {
      const floatP = clamp01((p - 0.24) / 0.64);
      const eased = easeOutCubic(floatP);
      return {
        x: targetX + Math.sin(floatP * Math.PI * 1.5) * 16 * (1 - floatP),
        offsetY: -44 * (1 - eased),
        scaleX: 0.93 + 0.07 * eased,
        scaleY: 0.93 + 0.07 * eased,
        alpha: eased,
        tilt: Math.sin(floatP * Math.PI) * -0.035,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: p > 0.38 && p < 0.48 ? Math.sin(seconds * 80) * 3.0 : 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 30. 十二生肖面具官 · 「人羊」：「黄铜钟盘倒转 · 猩红三牌布阵」——时间定格骤现，优雅微鞠躬
    case 'zodiac_goat': {
      const appear = clamp01((p - 0.3) / 0.54);
      const eased = easeOutCubic(appear);
      const bow = p > 0.72 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) * 0.055 : 0;
      return {
        x: targetX,
        offsetY: 12 * (1 - eased),
        scaleX: 0.92 + 0.08 * eased,
        scaleY: 0.92 + 0.08 * eased,
        alpha: eased,
        tilt: bow,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 31. 坐忘红中客 · 骰子戏子：「狂乱骨骰砸落 · 癫狂闪现」——左右跳帧瞬移 + 夸张弹跳歪身蹦出
    case 'zuowang_jester': {
      const popP = clamp01((p - 0.24) / 0.56);
      const bounced = easeOutBack(popP);
      // 前半段疯癫瞬移闪现 3 个位置
      const blinkOffset =
        p < 0.28 ? 0 : p < 0.42 ? -78 : p < 0.54 ? 64 : p < 0.64 ? -28 : 0;
      const shake = p > 0.52 && p < 0.74 ? (1 - (p - 0.52) / 0.22) * 5.0 : 0;
      return {
        x: targetX + blinkOffset,
        offsetY: -Math.abs(Math.sin(popP * Math.PI * 2.5)) * 32 * (1 - popP),
        scaleX: Math.max(0.4, 0.45 + 0.55 * bounced),
        scaleY: Math.max(0.4, 1.35 - 0.35 * bounced),
        alpha: p < 0.24 ? 0 : p < 0.62 ? (Math.floor(p * 30) % 3 === 0 ? 0.55 : 0.95) : 1,
        tilt: p < 0.78 ? (blinkOffset >= 0 ? 0.14 : -0.14) * (1 - popP * 0.6) : 0,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: Math.sin(seconds * 78) * shake,
        camShakeY: Math.cos(seconds * 64) * shake,
        ghostOffsetX: p < 0.74 ? -blinkOffset * 0.65 + 24 : 0,
        ghostAlpha: p < 0.74 ? 0.42 : 0
      };
    }

    // 32. 镜廊双生 · 提线木偶师：「天降朱砂提线 · 傀儡悬吊」——从梁顶沿提线一顿一顿咔哒吊降
    case 'puppet_twins': {
      const raw = clamp01((p - 0.14) / 0.76);
      // 机械关节 5 段咔哒下放
      const notches = 5;
      const seg = Math.floor(raw * notches);
      const frac = raw * notches - seg;
      const jerky = (seg + easeOutCubic(clamp01(frac * 1.4))) / notches;
      const swing = Math.sin(raw * Math.PI * 5) * 0.085 * (1 - raw * 0.75);
      return {
        x: targetX + Math.sin(raw * Math.PI * 5) * 18 * (1 - raw),
        offsetY: -260 * (1 - jerky),
        scaleX: 1,
        scaleY: 1,
        alpha: clamp01((p - 0.08) / 0.2),
        tilt: swing,
        doorPush: 0,
        camGlanceX: 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }

    // 33. 南旧桥 · 溺死女学生：「青萍水涡倒影 · 踏湿足印步来」——门前先现湿脚印，微颤轻步凝身
    case 'drowned_student': {
      const walkP = clamp01((p - 0.24) / 0.68);
      const eased = easeOutCubic(walkP);
      const shiver = p > 0.35 && p < 0.96 ? Math.sin(seconds * 32) * 1.8 * (1 - walkP * 0.4) : 0;
      const scale = 0.86 + 0.14 * eased;
      return {
        x: targetX + 260 * (1 - eased) + shiver,
        offsetY: 10 * (1 - eased) - Math.abs(Math.sin(walkP * Math.PI * 5)) * 4.5 * (1 - walkP),
        scaleX: scale,
        scaleY: scale,
        alpha: clamp01((p - 0.2) / 0.34),
        tilt: -0.03 * (1 - eased),
        doorPush: 0,
        camGlanceX: p < 0.68 ? Math.sin((p / 0.68) * Math.PI) * 56 : 0,
        camShakeX: 0,
        camShakeY: 0,
        ghostOffsetX: 0,
        ghostAlpha: 0
      };
    }
  }
}

/** 绘制斜射阳光/清风线条（白天活人通用精饰） */
function drawDoorSunbeam(
  c: CanvasRenderingContext2D,
  strength: number,
  tint = '246, 232, 198'
) {
  if (strength <= 0.02) return;
  c.save();
  const g = c.createLinearGradient(DOOR_X + 20, 150, DOOR_X - 380, 560);
  g.addColorStop(0, `rgba(${tint}, ${(strength * 0.34).toFixed(3)})`);
  g.addColorStop(0.6, `rgba(${tint}, ${(strength * 0.14).toFixed(3)})`);
  g.addColorStop(1, `rgba(${tint}, 0)`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(DOOR_X - 60, 156);
  c.lineTo(DOOR_X + 86, 156);
  c.lineTo(DOOR_X - 240, 558);
  c.lineTo(DOOR_X - 420, 558);
  c.closePath();
  c.fill();
  c.restore();
}

/** 绘制双层水墨烟柱（供纸新娘等大煞调用） */
function drawCrimsonBrideSmoke(
  c: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  progress: number,
  seconds: number,
  layer: 'back' | 'front',
  slow: boolean
) {
  const burst =
    progress < 1
      ? progress < 0.36
        ? progress / 0.36
        : Math.max(0, 1 - (progress - 0.36) / 0.64)
      : 0;
  const linger = progress >= 1 ? 0.22 : 0;
  const strength = Math.max(burst, linger);
  if (strength <= 0.01) return;

  const spread = progress < 1 ? 0.45 + progress * 0.88 : 1.15;
  const rise = progress < 1 ? progress * 114 : 74;
  const swayBase = slow ? 0 : seconds * 1.45;

  c.save();
  if (layer === 'back') {
    drawInkWashBlot(c, x, baseY - 122 - rise * 0.35, 142 * spread, 178 * spread, strength * 0.58, '186, 30, 22');
    drawInkWashBlot(c, x, baseY - 148 - rise * 0.2, 96 * spread, 132 * spread, strength * 0.44, '226, 60, 44');
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + swayBase * 0.35;
      const px = x + Math.cos(angle) * (42 + i * 11) * spread;
      const py = baseY - 40 - i * 38 - rise * (0.28 + (i % 3) * 0.14);
      drawInkWashBlot(
        c,
        px,
        py,
        (56 + (i % 3) * 20) * spread,
        (42 + ((i + 1) % 3) * 16) * spread,
        strength * 0.46,
        i % 2 === 0 ? '186, 30, 22' : '118, 14, 14'
      );
    }
    if (burst > 0.04) {
      c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const phase = swayBase + i * 1.15;
        const sx = x + side * (16 + i * 14) * spread;
        const topY = baseY - 196 - i * 26 - rise * 0.45;
        c.strokeStyle = `rgba(${i % 2 === 0 ? '210, 42, 32' : '132, 18, 16'}, ${(burst * 0.52).toFixed(2)})`;
        c.lineWidth = 6 + (i % 3) * 4;
        c.beginPath();
        c.moveTo(sx, baseY - 8);
        c.bezierCurveTo(
          sx + side * 46 + Math.sin(phase) * 22,
          baseY - 80,
          sx - side * 34 + Math.cos(phase * 1.2) * 26,
          topY + 68,
          sx + side * (32 + progress * 44),
          topY
        );
        c.stroke();
      }
      // 无声唢呐红字拟声
      if (progress > 0.18 && progress < 0.82) {
        const sfxA = Math.sin(((progress - 0.18) / 0.64) * Math.PI) * 0.84;
        drawComicSfx(c, '呜—嘀嗒', x - 118, baseY - 245, 22, sfxA, 'crimson', -0.12);
      }
    }
  } else {
    const frontAlpha = progress < 1 ? Math.sin(Math.min(1, progress) * Math.PI) * 0.7 : 0.22;
    const partOffset = progress < 1 ? progress * 88 : 54;
    if (frontAlpha > 0.02) {
      for (const side of [-1, 1]) {
        drawInkWashBlot(c, x + side * (24 + partOffset), baseY - 78 - rise * 0.22, 88 * spread, 66 * spread, frontAlpha * 0.66, '204, 38, 28');
        drawInkWashBlot(c, x + side * (14 + partOffset * 0.7), baseY - 165 - rise * 0.35, 72 * spread, 52 * spread, frontAlpha * (progress < 1 ? 0.5 : 0), '148, 22, 18');
      }
      drawInkWashBlot(c, x, baseY - 12, 108, 34, progress < 1 ? frontAlpha * 0.72 : 0.28, '176, 28, 22');
    }
    if (burst > 0.03) {
      for (let i = 0; i < 16; i++) {
        const pp = (progress * 1.35 + i * 0.09) % 1;
        const ang = i * 2.1 + swayBase * 0.8;
        const px = x + Math.sin(ang) * (24 + pp * 98);
        const py = baseY - 16 - pp * 275;
        const a = Math.sin(pp * Math.PI) * burst * 0.92;
        if (a <= 0.02) continue;
        c.save();
        c.globalAlpha = a;
        if (i % 3 === 0) {
          c.translate(px, py);
          c.rotate(ang + pp * 3);
          c.fillStyle = '#e54d38';
          c.fillRect(-3.5, -4.5, 7, 9);
          c.fillStyle = '#140c0b';
          c.fillRect(-1.2, -1.2, 2.4, 2.4);
        } else {
          c.fillStyle = i % 2 === 0 ? '#ff6d4f' : '#d62e22';
          c.beginPath();
          c.arc(px, py, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }
  }
  c.restore();
}

/**
 * 绘制每位角色独一无二的入场视觉特效（分 back 人物后层 与 front 人物前层）
 */
export function drawGuestEntranceFx(c: CanvasRenderingContext2D, opts: GuestEntranceFxOpts) {
  const { id, x, targetX, baseY, progress, seconds, layer, slow } = opts;
  const p = clamp01(progress);
  const active = progress < 1;
  const fadeBell = active ? Math.sin(p * Math.PI) : 0;

  c.save();
  switch (id) {
    // 1. 陈婶：门缝斜阳 + 轻快步尘 + 门口「咯吱」暖色漫画拟声
    case 'chen_auntie': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.95, '248, 224, 178');
        if (p < 0.55) {
          drawComicSfx(c, '咯吱', DOOR_X - 72, baseY - 228, 20, Math.sin((p / 0.55) * Math.PI) * 0.78, 'bone', 0.08);
        }
      } else {
        // 脚下轻快扬起的暖色尘圈
        for (let i = 0; i < 4; i++) {
          const dustX = x + 28 + i * 32;
          const a = fadeBell * (0.34 - i * 0.06);
          if (a > 0.02 && dustX < DOOR_X) {
            drawInkWashBlot(c, dustX, baseY - 4 - i * 4, 22, 9, a, '196, 176, 146');
          }
        }
      }
      break;
    }

    // 2. 寻常活人街坊/户主：半幅晨光 + 门槛青石步印轻烟
    case 'day_villager': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.7, '232, 224, 206');
      } else if (p < 0.85) {
        drawInkWashBlot(c, x + 24, baseY - 2, 34, 10, fadeBell * 0.28, '120, 114, 104');
        if (p < 0.45) {
          drawComicSfx(c, '踏踏', x + 56, baseY - 46, 16, Math.sin((p / 0.45) * Math.PI) * 0.65, 'bone', -0.05);
        }
      }
      break;
    }

    // 3. 阿杰（白天探店博主）：手机取景框四角 + 闪光灯「咔嚓！」星芒 + 疾步速度线
    case 'ajie_day': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.65);
        // 身后动感速度线
        if (p < 0.68) {
          const sa = (1 - p / 0.68) * 0.55;
          for (let i = 0; i < 5; i++) {
            const ly = baseY - 65 - i * 36;
            dryBrushLine(c, x + 48, ly, x + 150 + i * 24, ly, 2.2, '#1c1a18', sa);
          }
        }
      } else {
        // 半途手机拍照闪光灯「咔嚓！」
        const flash1 = p > 0.34 && p < 0.5 ? Math.sin(((p - 0.34) / 0.16) * Math.PI) : 0;
        const flash2 = p > 0.56 && p < 0.72 ? Math.sin(((p - 0.56) / 0.16) * Math.PI) : 0;
        const fl = Math.max(flash1, flash2);
        if (fl > 0.02) {
          const fx = x - 34;
          const fy = baseY - 165;
          drawInkWashBlot(c, fx, fy, 118, 118, fl * 0.72, '255, 250, 232');
          c.strokeStyle = `rgba(255, 250, 232, ${(fl * 0.92).toFixed(2)})`;
          c.lineWidth = 2.6;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const r = i % 2 === 0 ? 58 : 34;
            c.beginPath();
            c.moveTo(fx + Math.cos(a) * 10, fy + Math.sin(a) * 10);
            c.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r);
            c.stroke();
          }
          // 模拟手机取景器红点与四角框
          c.strokeStyle = `rgba(20, 18, 18, ${(fl * 0.72).toFixed(2)})`;
          c.lineWidth = 2;
          c.strokeRect(x - 102, baseY - 260, 204, 180);
          drawComicSfx(c, '咔嚓!', x - 110, baseY - 245, 22, fl * 0.92, 'crimson', -0.14);
        }
      }
      break;
    }

    // 4. 吴支书（白天干部）：沉稳官步皮鞋「笃…笃…」+ 进门顿足肃然折影
    case 'wu_day': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.72, '224, 222, 214');
      } else {
        if (p > 0.22 && p < 0.56) {
          drawComicSfx(c, '笃…', x + 48, baseY - 26, 17, Math.sin(((p - 0.22) / 0.34) * Math.PI) * 0.72, 'bone', 0.04);
        } else if (p > 0.58 && p < 0.88) {
          drawComicSfx(c, '笃', x + 42, baseY - 26, 17, Math.sin(((p - 0.58) / 0.3) * Math.PI) * 0.72, 'bone', -0.04);
        }
      }
      break;
    }

    // 5. 老张头/老学究：拐杖点地清脆涟漪 + 「笃、笃、笃」拟声
    case 'elder_scholar': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.68, '240, 222, 188');
      } else {
        const tapPhase = (p * 5) % 1;
        if (p > 0.14 && p < 0.92) {
          const tapR = 8 + tapPhase * 34;
          const tapA = (1 - tapPhase) * 0.55;
          c.strokeStyle = `rgba(26, 22, 18, ${tapA.toFixed(2)})`;
          c.lineWidth = 1.6;
          c.beginPath();
          c.ellipse(x - 28, baseY + 2, tapR, tapR * 0.32, 0, 0, Math.PI * 2);
          c.stroke();
          drawComicSfx(c, '笃', x - 56, baseY - 38, 17, (1 - tapPhase) * 0.72, 'bone', -0.06);
        }
      }
      break;
    }

    // 6. 林医生（西医洁癖大夫）：冷白洁净风切线 + 酒精薄荷清冽光菱
    case 'doctor_lin': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.75, '220, 236, 234');
      } else {
        c.strokeStyle = `rgba(228, 242, 240, ${(fadeBell * 0.65).toFixed(2)})`;
        c.lineWidth = 1.8;
        for (let i = 0; i < 4; i++) {
          const ly = baseY - 56 - i * 52;
          c.beginPath();
          c.moveTo(x + 28, ly);
          c.lineTo(x + 128 + i * 20, ly - 6);
          c.stroke();
        }
        // 洁净十字星芒
        for (let i = 0; i < 3; i++) {
          const sx = x - 48 + i * 44;
          const sy = baseY - 210 + i * 56;
          const r = 6 + fadeBell * 7;
          c.strokeStyle = `rgba(244, 250, 248, ${(fadeBell * 0.85).toFixed(2)})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(sx - r, sy);
          c.lineTo(sx + r, sy);
          c.moveTo(sx, sy - r);
          c.lineTo(sx, sy + r);
          c.stroke();
        }
      }
      break;
    }

    // 7. 柳记学徒/茶馆老板娘：素绸茶雾流线飘带
    case 'merchant_woman': {
      if (!active) break;
      if (layer === 'back') {
        drawDoorSunbeam(c, fadeBell * 0.72, '244, 232, 206');
      } else {
        c.strokeStyle = `rgba(232, 224, 206, ${(fadeBell * 0.62).toFixed(2)})`;
        c.lineWidth = 2.4;
        for (let i = 0; i < 3; i++) {
          const sy = baseY - 72 - i * 48;
          c.beginPath();
          c.moveTo(x + 18, sy);
          c.bezierCurveTo(x + 86, sy - 22, x + 132, sy + 20, x + 195, sy - 8);
          c.stroke();
        }
      }
      break;
    }

    // 8. 渡口老船工/香客：江风吹入的青灰风带与雾丝
    case 'boatman_day': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, x + 52, baseY - 88, 120, 62, fadeBell * 0.28, '166, 184, 180');
      } else {
        c.strokeStyle = `rgba(196, 212, 208, ${(fadeBell * 0.56).toFixed(2)})`;
        c.lineWidth = 2.2;
        for (let i = 0; i < 4; i++) {
          const sy = baseY - 40 - i * 44;
          c.beginPath();
          c.moveTo(x + 16, sy);
          c.quadraticCurveTo(x + 110, sy - 18, x + 220, sy + 4);
          c.stroke();
        }
      }
      break;
    }

    // 9. 吴支书（夜）：窄门缝斜拉墨影
    case 'wu_night': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, x + 65, baseY - 105, 130, 88, fadeBell * 0.55, '10, 12, 14');
        if (p < 0.45) {
          drawComicSfx(c, '唰…', DOOR_X - 60, baseY - 210, 18, Math.sin((p / 0.45) * Math.PI) * 0.72, 'jade', 0.08);
        }
      }
      break;
    }

    // 10. 纸马童：「纸鹤旋纸阵 · 折纸成身」——三角黄纸符旋卷收拢成童身
    case 'paper_boy': {
      if (!active) break;
      const swirlA = fadeBell;
      const radius = (1 - easeOutCubic(p)) * 165 + 16;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 110, 118, 134, swirlA * 0.42, '232, 216, 178');
      } else {
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + p * 8.5;
          const r = radius * (0.55 + (i % 3) * 0.22);
          const px = targetX + Math.cos(ang) * r;
          const py = baseY - 120 + Math.sin(ang) * r * 0.65 - (1 - p) * 28;
          c.save();
          c.globalAlpha = swirlA * 0.92;
          c.translate(px, py);
          c.rotate(ang + p * 5);
          // 折成三角的黄纸夜单 / 朱砂纸片
          inkPoly(
            c,
            [
              [0, -11],
              [11, 8],
              [-11, 8]
            ],
            i % 4 === 0 ? CINNABAR : '#f2e3bc',
            1.4
          );
          c.restore();
        }
        if (p > 0.14 && p < 0.78) {
          drawComicSfx(c, '沙沙!', targetX - 96, baseY - 215, 22, Math.sin(((p - 0.14) / 0.64) * Math.PI) * 0.88, 'bone', -0.1);
        }
      }
      break;
    }

    // 11. 借面夜客：「双影叠合 · 纸面贴脸」——门缝浓墨拖影 + 半空裂痕白面具啪地拍合
    case 'masked_wu': {
      if (!active) break;
      if (layer === 'back') {
        // 拖在身后的浓墨影子残迹
        drawInkWashBlot(c, x + 70, baseY - 120, 130, 150, fadeBell * 0.66, '8, 9, 10');
        dryBrushLine(c, DOOR_X - 24, baseY - 4, x, baseY - 4, 14, 'rgba(10, 11, 12, 0.72)', fadeBell * 0.7);
      } else if (p > 0.36 && p < 0.86) {
        // 惨白带朱砂裂痕的纸面具从斜上方啪地扣向脸部
        const mp = clamp01((p - 0.36) / 0.36);
        const mx = x + (1 - easeOutCubic(mp)) * 44;
        const my = baseY - 212 - (1 - easeOutCubic(mp)) * 68;
        const ma = Math.sin(((p - 0.36) / 0.5) * Math.PI);
        c.save();
        c.globalAlpha = ma * 0.9;
        c.translate(mx, my);
        inkPoly(
          c,
          [
            [-18, -24],
            [18, -24],
            [22, 6],
            [0, 26],
            [-22, 6]
          ],
          '#f2ecde',
          2.0
        );
        inkLine(c, -6, -18, 8, 12, 2.0, CINNABAR);
        inkLine(c, 8, 12, 14, 2, 1.4, CINNABAR);
        c.restore();
        if (p > 0.56) {
          drawComicSfx(c, '啪!', x - 86, baseY - 248, 24, ma * 0.9, 'crimson', -0.14);
        }
      }
      break;
    }

    // 12. 阿杰夜惊：「踉跄撞门 · 录像噪点失真」——满屏横向胶片噪点撕裂 + 「砰!」撞门字
    case 'ajie_night': {
      if (!active) break;
      if (layer === 'back') {
        if (p < 0.45) {
          drawComicSfx(c, '砰!', DOOR_X - 90, baseY - 245, 28, Math.sin((p / 0.45) * Math.PI) * 0.94, 'crimson', 0.14);
        }
      } else {
        // 黑屏录像扫描噪点条纹（模拟 D3 倒放视频干扰）
        const glitchA = fadeBell * 0.62;
        for (let i = 0; i < 8; i++) {
          const gy = baseY - 260 + ((i * 41 + Math.floor(seconds * 90)) % 270);
          const gw = 70 + (i % 4) * 55;
          const gx = x - gw * 0.5 + Math.sin(seconds * 40 + i) * 38;
          c.fillStyle = i % 3 === 0 ? `rgba(214, 52, 40, ${(glitchA * 0.6).toFixed(2)})` : `rgba(232, 238, 234, ${(glitchA * 0.55).toFixed(2)})`;
          c.fillRect(gx, gy, gw, 2.4 + (i % 2) * 2);
        }
        if (p > 0.35 && p < 0.85) {
          drawComicSfx(c, '滋啦…', x - 108, baseY - 195, 19, Math.sin(((p - 0.35) / 0.5) * Math.PI) * 0.82, 'jade', -0.06);
        }
      }
      break;
    }

    // 13. 夜半假亲戚/画皮伪客：「门外鬼火提灯 · 反向长影僵行」——门缝先探出暗红鬼灯影，拖出诡异长影
    case 'night_auntie': {
      if (!active) break;
      if (layer === 'back') {
        // 反方向拉长的扭曲墨影（比真身高大一截）
        drawInkWashBlot(c, x + 78, baseY - 150, 96, 178, fadeBell * 0.62, '12, 16, 14');
        // 门缝先探出的鬼灯幽光
        const lmpX = p < 0.35 ? DOOR_X - 48 : x - 52;
        const lmpY = baseY - 156 + Math.sin(seconds * 5) * 6;
        drawInkWashBlot(c, lmpX, lmpY, 64, 64, fadeBell * 0.52, '182, 36, 28');
      } else if (p > 0.15 && p < 0.78) {
        drawComicSfx(c, '叩、叩', DOOR_X - 96, baseY - 235, 20, Math.sin(((p - 0.15) / 0.63) * Math.PI) * 0.82, 'bone', 0.08);
      }
      break;
    }

    // 14. 雨夜撑伞诡：「晴夜黑雨骤落 · 伞下凝身」——凭空斜落墨黑冷雨 + 地上黑水涟漪
    case 'umbrella': {
      const rainStr = active ? fadeBell : 0.24;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 150, 145, 185, rainStr * 0.52, '12, 18, 22');
      } else {
        // 细密斜落黑雨丝
        const count = active ? 26 : 6;
        c.strokeStyle = `rgba(18, 24, 28, ${(rainStr * 0.82).toFixed(2)})`;
        c.lineWidth = 1.7;
        for (let i = 0; i < count; i++) {
          const rx = targetX - 135 + ((i * 29) % 270);
          const fall = ((seconds * 2.2 + i * 0.17) % 1);
          const ry = baseY - 330 + fall * 335;
          c.beginPath();
          c.moveTo(rx, ry);
          c.lineTo(rx - 9, ry + 24);
          c.stroke();
        }
        // 地面溅起的黑水涟漪
        for (let i = 0; i < (active ? 5 : 2); i++) {
          const rp = ((seconds * 1.4 + i * 0.22) % 1);
          const rr = 8 + rp * 44;
          c.strokeStyle = `rgba(26, 36, 40, ${((1 - rp) * rainStr * 0.75).toFixed(2)})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.ellipse(targetX - 75 + i * 38, baseY + 2, rr, rr * 0.28, 0, 0, Math.PI * 2);
          c.stroke();
        }
        if (active && p > 0.16 && p < 0.76) {
          drawComicSfx(c, '淅沥…', targetX - 122, baseY - 262, 20, Math.sin(((p - 0.16) / 0.6) * Math.PI) * 0.82, 'jade', -0.08);
        }
      }
      break;
    }

    // 15. 门缝索名诡（被盯）：「门缝惨白竖瞳 · 刮板嘶啦」——门缝先亮起一只惨白竖瞳与五道指甲刮痕
    case 'watched_door': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, x + 48, baseY - 130, 140, 175, fadeBell * 0.72, '8, 10, 12');
      } else {
        if (p < 0.52) {
          const eyeA = Math.sin((p / 0.52) * Math.PI);
          const ex = DOOR_X - 20;
          const ey = baseY - 196;
          drawInkWashBlot(c, ex, ey, 58, 36, eyeA * 0.72, '10, 10, 12');
          // 门缝惨白竖瞳
          c.save();
          c.globalAlpha = eyeA;
          c.fillStyle = '#f2f0e6';
          c.beginPath();
          c.ellipse(ex, ey, 22, 10, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#09090a';
          c.beginPath();
          c.ellipse(ex - 2, ey, 4.2, 9.5, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = CINNABAR_BRIGHT;
          c.beginPath();
          c.arc(ex - 2, ey, 1.8, 0, Math.PI * 2);
          c.fill();
          // 三道血墨指甲刮痕
          for (let i = 0; i < 3; i++) {
            dryBrushLine(c, ex - 22 + i * 11, ey + 34, ex - 30 + i * 11, ey + 86, 2.5, CINNABAR, eyeA * 0.85);
          }
          c.restore();
          drawComicSfx(c, '嘶啦…', DOOR_X - 96, baseY - 235, 22, eyeA * 0.9, 'crimson', 0.1);
        }
      }
      break;
    }

    // 16. 旧账阴差：「墨笔落簿 · 算盘珠响现身」——竖排朱砂账格与飞掠算盘珠虚影
    case 'old_accountant': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 145, 138, 190, fadeBell * 0.56, '18, 20, 22');
        // 竖排朱砂格账页虚影
        c.save();
        c.globalAlpha = fadeBell * 0.62;
        c.strokeStyle = CINNABAR;
        c.lineWidth = 1.4;
        for (let i = -3; i <= 3; i++) {
          const lx = targetX + i * 28;
          c.beginPath();
          c.moveTo(lx, baseY - 295);
          c.lineTo(lx, baseY - 15);
          c.stroke();
        }
        c.strokeRect(targetX - 98, baseY - 295, 196, 280);
        c.restore();
      } else {
        // 横扫而过的黑檀算盘珠虚影
        for (let i = 0; i < 6; i++) {
          const bx = targetX - 96 + ((p * 260 + i * 36) % 192);
          const by = baseY - 220 + (i % 3) * 58;
          c.save();
          c.globalAlpha = fadeBell * 0.82;
          c.fillStyle = i % 2 === 0 ? '#181615' : CINNABAR;
          c.beginPath();
          c.ellipse(bx, by, 10, 6.5, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        if (p > 0.14 && p < 0.76) {
          drawComicSfx(c, '啪哒', targetX - 118, baseY - 256, 22, Math.sin(((p - 0.14) / 0.62) * Math.PI) * 0.88, 'crimson', -0.06);
        }
      }
      break;
    }

    // 17. 十五日终审 · 大账阴差：「朱砂终审敕印镇台」——巨幅朱砂「审」大印轰然盖落 + 双红敕柱
    case 'final_audit': {
      const aura = active ? fadeBell : 0.22;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 158, 178, 220, aura * 0.62, '148, 22, 18');
        if (active) {
          for (const side of [-1, 1]) {
            c.fillStyle = `rgba(182, 40, 30, ${(fadeBell * 0.22).toFixed(2)})`;
            c.fillRect(targetX + side * 124 - 14, baseY - 340, 28, 345);
          }
        }
      } else if (active && p > 0.1 && p < 0.84) {
        const sp = clamp01((p - 0.1) / 0.24);
        const sScale = 2.1 - 1.1 * easeOutCubic(sp);
        const sa = p < 0.6 ? 0.92 : (1 - (p - 0.6) / 0.24) * 0.92;
        c.save();
        c.globalAlpha = sa;
        c.translate(targetX, baseY - 210);
        c.scale(sScale, sScale);
        drawRedSeal(c, 0, 0, 82, '审');
        c.restore();
        drawComicSfx(c, '终审!', targetX - 122, baseY - 270, 26, sa * 0.92, 'crimson', -0.06);
      }
      break;
    }

    // 18. 无轿纸新娘（D6 顶格）：「十里朱砂红烟 · 唢呐喜煞」
    case 'paper_bride': {
      drawCrimsonBrideSmoke(c, targetX, baseY, progress, seconds, layer, slow);
      break;
    }

    // 19. 铜镜照影诡：「古镜水波裂纹 · 镜中步出」——古圆铜镜浮现 + 水银涟漪 + 镜面细裂
    case 'mirror_guest': {
      if (!active && layer === 'front') break;
      const mA = active ? fadeBell : 0.18;
      const cy = baseY - 148;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, cy, 128, 152, mA * 0.45, '172, 188, 184');
        // 硕大古圆铜镜轮框
        c.save();
        c.globalAlpha = mA * 0.88;
        const grad = c.createRadialGradient(targetX, cy, 18, targetX, cy, 118);
        grad.addColorStop(0, 'rgba(232, 240, 236, 0.56)');
        grad.addColorStop(0.78, 'rgba(138, 152, 148, 0.34)');
        grad.addColorStop(1, 'rgba(24, 30, 32, 0.05)');
        c.fillStyle = grad;
        c.beginPath();
        c.ellipse(targetX, cy, 108, 134, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#9b8656';
        c.lineWidth = 5;
        c.stroke();
        c.strokeStyle = INK;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(targetX, cy, 102, 128, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      } else if (active) {
        // 水银波纹 + 咔嚓镜裂纹
        const ripR = 24 + p * 98;
        c.strokeStyle = `rgba(228, 238, 234, ${(fadeBell * 0.78).toFixed(2)})`;
        c.lineWidth = 1.8;
        c.beginPath();
        c.ellipse(targetX, cy, ripR, ripR * 1.18, 0, 0, Math.PI * 2);
        c.stroke();
        if (p > 0.44) {
          const ca = Math.sin(((p - 0.44) / 0.56) * Math.PI);
          inkLine(c, targetX - 10, cy - 22, targetX + 76, cy - 72, 1.8, `rgba(244,248,246,${ca.toFixed(2)})`);
          inkLine(c, targetX - 10, cy - 22, targetX - 68, cy + 54, 1.8, `rgba(244,248,246,${ca.toFixed(2)})`);
          inkLine(c, targetX - 10, cy - 22, targetX + 52, cy + 84, 1.5, `rgba(244,248,246,${ca.toFixed(2)})`);
          drawComicSfx(c, '咔嚓', targetX - 116, baseY - 262, 21, ca * 0.88, 'jade', -0.09);
        }
      }
      break;
    }

    // 20. 断线裁缝诡：「朱砂经纬红线 · 凭空缝合」——十余根朱砂红线四面交织急绷收拢
    case 'tailor_ghost': {
      if (!active) break;
      const pull = easeOutCubic(p);
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 140, 118, 152, fadeBell * 0.42, '20, 22, 24');
      } else {
        c.save();
        c.globalAlpha = fadeBell * 0.92;
        for (let i = 0; i < 12; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const sy = baseY - 260 + i * 22;
          const anchorX = targetX + side * (280 - pull * 190);
          const stitchX = targetX + side * (8 + (i % 3) * 10);
          inkLine(c, anchorX, sy + side * 26, stitchX, sy, i % 3 === 0 ? 2.2 : 1.5, i % 4 === 0 ? INK : CINNABAR_BRIGHT);
        }
        // 缝合中心穿梭的银针反光
        const needleY = baseY - 250 + ((p * 2.2) % 1) * 210;
        const needleX = targetX + Math.sin(p * Math.PI * 10) * 34;
        inkLine(c, needleX - 16, needleY - 6, needleX + 16, needleY + 6, 2.4, '#f4f0e4');
        c.restore();
        if (p > 0.22 && p < 0.78) {
          drawComicSfx(c, '嗤—!', targetX - 108, baseY - 238, 22, Math.sin(((p - 0.22) / 0.56) * Math.PI) * 0.86, 'crimson', -0.1);
        }
      }
      break;
    }

    // 21. 无影提灯童：「青白幽火漂浮 · 贴地滑现」——幽青鬼火孤灯沿弧线飘至柜台前，照亮四周
    case 'lantern_child': {
      const fx = active ? x - 34 : targetX - 34;
      const fy = baseY - 148 + (active ? Math.sin(p * Math.PI * 3) * 14 : Math.sin(seconds * 2.2) * 3);
      const glow = active ? 0.85 : 0.28;
      if (layer === 'back') {
        drawInkWashBlot(c, fx, fy, 118, 118, glow * 0.44, '168, 214, 202');
      } else {
        drawInkWashBlot(c, fx, fy, active ? 52 : 28, active ? 52 : 28, glow * 0.72, '214, 244, 236');
        if (active) {
          // 孤火拖尾萤点
          for (let i = 1; i <= 6; i++) {
            const tx = fx + i * 28;
            const ty = fy + Math.sin(p * 10 - i * 0.8) * 12;
            c.fillStyle = `rgba(202, 238, 228, ${((1 - i / 7) * fadeBell * 0.78).toFixed(2)})`;
            c.beginPath();
            c.arc(tx, ty, 4.5 - i * 0.5, 0, Math.PI * 2);
            c.fill();
          }
          if (p > 0.18 && p < 0.76) {
            drawComicSfx(c, '幽…', fx - 54, fy - 76, 19, Math.sin(((p - 0.18) / 0.58) * Math.PI) * 0.78, 'jade', -0.06);
          }
        }
      }
      break;
    }

    // 22. 百戏游神（D10 顶格）：「玄金香火神柱 · 靠旗破空降临」——玄黑香火光柱轰落 + 双朱砂符旗
    case 'temple_deity': {
      const aura = active ? fadeBell : 0.22;
      if (layer === 'back') {
        // 冲天玄黑与朱砂神柱
        const colW = active ? 136 + (1 - p) * 90 : 112;
        const g = c.createLinearGradient(targetX - colW, baseY - 340, targetX + colW, baseY - 340);
        g.addColorStop(0, 'rgba(18, 12, 12, 0)');
        g.addColorStop(0.28, `rgba(176, 36, 26, ${(aura * 0.38).toFixed(2)})`);
        g.addColorStop(0.5, `rgba(244, 212, 146, ${(aura * 0.42).toFixed(2)})`);
        g.addColorStop(0.72, `rgba(176, 36, 26, ${(aura * 0.38).toFixed(2)})`);
        g.addColorStop(1, 'rgba(18, 12, 12, 0)');
        c.fillStyle = g;
        c.fillRect(targetX - colW, baseY - 380, colW * 2, 392);
      } else if (active) {
        // 落地冲击尘浪环 + 双侧朱砂竖敕令
        if (p > 0.52) {
          const imp = clamp01((p - 0.52) / 0.42);
          const rx = 46 + imp * 180;
          c.strokeStyle = `rgba(218, 56, 42, ${((1 - imp) * 0.88).toFixed(2)})`;
          c.lineWidth = 4 - imp * 2.5;
          c.beginPath();
          c.ellipse(targetX, baseY + 4, rx, rx * 0.22, 0, 0, Math.PI * 2);
          c.stroke();
        }
        drawVerticalCalligraphy(
          c,
          '阴市借道',
          targetX - 132,
          baseY - 266,
          28,
          22,
          `rgba(218, 56, 42, ${(fadeBell * 0.85).toFixed(2)})`,
          '#111010'
        );
        drawComicSfx(c, '咚—!', targetX + 116, baseY - 272, 28, fadeBell * 0.92, 'crimson', 0.1);
      }
      break;
    }

    // 23. 收灰炉头诡：「漫天冷白香灰 · 聚灰成形」——飘雪般冷白香灰旋聚沉降
    case 'ash_collector': {
      const ashA = active ? fadeBell : 0.2;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 96, 134, 148, ashA * 0.48, '182, 186, 182');
      } else {
        const count = active ? 28 : 7;
        for (let i = 0; i < count; i++) {
          const fp = (p * 1.2 + i * 0.08 + seconds * 0.18) % 1;
          const spread = active ? (1 - p * 0.65) * 165 + 24 : 90;
          const ax = targetX + Math.sin(i * 1.9 + seconds * 1.1) * spread;
          const ay = baseY - 310 + fp * 315;
          c.save();
          c.globalAlpha = Math.sin(fp * Math.PI) * ashA * 0.86;
          c.translate(ax, ay);
          c.rotate(fp * 4 + i);
          c.fillStyle = i % 3 === 0 ? '#e6e4dc' : '#a8aba6';
          c.fillRect(-3.2, -1.6, 6.4, 3.2);
          c.restore();
        }
        if (active && p > 0.18 && p < 0.78) {
          drawComicSfx(c, '簌簌…', targetX - 114, baseY - 240, 19, Math.sin(((p - 0.18) / 0.6) * Math.PI) * 0.78, 'bone', -0.05);
        }
      }
      break;
    }

    // 24. 渡口湿衣诡：「江涛墨浪漫槛 · 踏水浮出」——墨青江浪拍打 + 水草剪影
    case 'ferry_ghost': {
      const waveA = active ? fadeBell : 0.24;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 62, 168, 92, waveA * 0.62, '24, 46, 48');
      } else {
        // 层叠翻涌的水墨江浪曲线
        for (let row = 0; row < (active ? 3 : 1); row++) {
          const wy = baseY + 6 - row * 24 - (active ? Math.sin(p * Math.PI) * 38 : 0);
          c.save();
          c.globalAlpha = waveA * (0.86 - row * 0.18);
          c.strokeStyle = row === 0 ? '#c8ded8' : '#1b2c2e';
          c.lineWidth = row === 0 ? 3.2 : 4.5;
          c.beginPath();
          for (let dx = -150; dx <= 150; dx += 18) {
            const yy = wy + Math.sin(dx * 0.055 + seconds * 4 + row * 1.4) * (active ? 11 : 4);
            if (dx === -150) c.moveTo(targetX + dx, yy);
            else c.lineTo(targetX + dx, yy);
          }
          c.stroke();
          c.restore();
        }
        if (active && p > 0.16 && p < 0.76) {
          drawComicSfx(c, '哗啦…', targetX - 122, baseY - 196, 21, Math.sin(((p - 0.16) / 0.6) * Math.PI) * 0.84, 'jade', -0.08);
        }
      }
      break;
    }

    // 25. 空椅听戏诡（D13 顶格）：「素白水袖拂屏 · 鼓点惊梦」——双道长水袖掠屏 + 朱砂梅瓣 + 「锵! 仓!」
    case 'opera_ghost': {
      if (!active && layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 150, 122, 150, 0.2, '178, 36, 30');
        break;
      }
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 156, 152, 190, fadeBell * 0.52, '182, 34, 28');
      } else {
        // 两条翻飞掠过半屏的素白绸水袖
        const sweep = easeInOutQuad(p);
        for (const side of [-1, 1]) {
          const sx = targetX + side * (220 - sweep * 185);
          const sy = baseY - 165 + side * 24;
          c.save();
          c.globalAlpha = fadeBell * 0.88;
          c.strokeStyle = '#f3eee0';
          c.lineWidth = 22 * fadeBell + 4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(sx, sy);
          c.bezierCurveTo(
            targetX + side * 110,
            sy - 84 * Math.sin(p * Math.PI),
            targetX - side * 70,
            sy + 68 * Math.cos(p * Math.PI),
            targetX - side * (160 * (1 - sweep)),
            sy - 18
          );
          c.stroke();
          c.strokeStyle = INK;
          c.lineWidth = 1.6;
          c.stroke();
          c.restore();
        }
        // 飘落的朱砂点梅瓣
        for (let i = 0; i < 8; i++) {
          const px = targetX - 110 + ((i * 37 + p * 120) % 220);
          const py = baseY - 280 + ((p * 240 + i * 35) % 260);
          c.fillStyle = `rgba(208, 42, 32, ${(fadeBell * 0.88).toFixed(2)})`;
          c.beginPath();
          c.ellipse(px, py, 5, 3, p * 4 + i, 0, Math.PI * 2);
          c.fill();
        }
        if (p > 0.16 && p < 0.8) {
          drawComicSfx(c, '锵!仓!', targetX - 126, baseY - 268, 24, Math.sin(((p - 0.16) / 0.64) * Math.PI) * 0.9, 'crimson', -0.1);
        }
      }
      break;
    }

    // 26. 还物无声诡（D14）：「无声落纸还单」——全无拟声词，唯有一张折好的还物旧纸单飘然落台
    case 'quiet_borrower': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 120, 108, 132, fadeBell * 0.34, '218, 214, 202');
      } else {
        const slipP = clamp01(p / 0.72);
        const sx = targetX + Math.sin(slipP * Math.PI * 3) * 42;
        const sy = baseY - 310 + slipP * 290;
        c.save();
        c.globalAlpha = fadeBell * 0.92;
        c.translate(sx, sy);
        c.rotate(Math.sin(slipP * Math.PI * 4) * 0.45);
        inkRect(c, -18, -12, 36, 24, '#f3ebd8', 1.8);
        inkLine(c, -10, -4, 10, -4, 1.2, CINNABAR);
        inkLine(c, -10, 4, 6, 4, 1.2, INK);
        c.restore();
      }
      break;
    }

    // 27. 4:44 诡异外卖员：「惨白车灯扫射 · 急刹滑入」——电动车远光灯锥 + 闪烁红灯 + 「吱—!」
    case 'midnight_courier': {
      if (!active) break;
      if (layer === 'back') {
        // 右侧刺入的惨白电动车远光灯锥
        const beamA = p < 0.74 ? Math.sin((p / 0.74) * Math.PI) * 0.56 : 0;
        if (beamA > 0.02) {
          const g = c.createLinearGradient(x - 20, baseY - 140, x - 440, baseY - 80);
          g.addColorStop(0, `rgba(238, 248, 244, ${beamA.toFixed(2)})`);
          g.addColorStop(1, 'rgba(238, 248, 244, 0)');
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(x - 10, baseY - 165);
          c.lineTo(x - 440, baseY - 260);
          c.lineTo(x - 440, baseY + 12);
          c.lineTo(x - 10, baseY - 115);
          c.closePath();
          c.fill();
        }
      } else {
        // 闪烁的 #444 暗红尾灯警报 + 轮胎急刹烟痕
        const blink = Math.floor(seconds * 14) % 2 === 0 ? 0.75 : 0.18;
        drawInkWashBlot(c, x + 44, baseY - 126, 42, 42, fadeBell * blink, '226, 42, 30');
        dryBrushLine(c, x + 20, baseY + 2, Math.min(DOOR_X, x + 230), baseY + 2, 5, '#121212', fadeBell * 0.75);
        if (p > 0.45 && p < 0.92) {
          drawComicSfx(c, '吱—!', x - 112, baseY - 220, 26, Math.sin(((p - 0.45) / 0.47) * Math.PI) * 0.94, 'crimson', -0.18);
        }
      }
      break;
    }

    // 28. 笑面诡医 · 三号病房：「手术寒光十字 · 墨滴吊液显形」——双道惨白手术刀十字斜斩 + 墨血吊滴
    case 'smiling_surgeon': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 150, 148, 178, fadeBell * 0.44, '196, 214, 210');
      } else {
        // 凌厉十字手术寒光
        if (p < 0.62) {
          const sp = clamp01(p / 0.34);
          const sa = Math.sin((p / 0.62) * Math.PI);
          c.save();
          c.strokeStyle = `rgba(246, 250, 248, ${(sa * 0.94).toFixed(2)})`;
          c.lineWidth = 4.2;
          c.beginPath();
          c.moveTo(targetX - 130, baseY - 270);
          c.lineTo(targetX - 130 + 260 * sp, baseY - 270 + 220 * sp);
          c.moveTo(targetX + 130, baseY - 270);
          c.lineTo(targetX + 130 - 260 * sp, baseY - 270 + 220 * sp);
          c.stroke();
          c.restore();
          drawComicSfx(c, '唰!', targetX - 116, baseY - 252, 24, sa * 0.9, 'jade', -0.14);
        }
        // 顶部滴落的墨黑/朱砂输液滴
        for (let i = 0; i < 4; i++) {
          const dp = (p * 1.5 + i * 0.22) % 1;
          const dx = targetX - 64 + i * 44;
          const dy = baseY - 310 + dp * 295;
          c.fillStyle = i % 2 === 0 ? `rgba(18, 16, 16, ${(fadeBell * 0.85).toFixed(2)})` : `rgba(196, 36, 28, ${(fadeBell * 0.85).toFixed(2)})`;
          c.beginPath();
          c.ellipse(dx, dy, 3.2, 7.2, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
      break;
    }

    // 29. 四楼琴房 · 血红衣学姐：「血色五线音符 · 断弦飘落」——朱砂五线谱飘荡 + 红弦骤崩「崩—!」
    case 'crimson_senior': {
      const aura = active ? fadeBell : 0.2;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, baseY - 146, 146, 178, aura * 0.48, '178, 30, 24');
        // 缠绕背部的蜿蜒五线谱
        c.save();
        c.globalAlpha = aura * 0.72;
        c.strokeStyle = '#1b1414';
        c.lineWidth = 1.2;
        for (let l = 0; l < 5; l++) {
          c.beginPath();
          for (let dx = -175; dx <= 175; dx += 18) {
            const yy = baseY - 196 + l * 8 + Math.sin(dx * 0.025 + seconds * 2.2) * 14;
            if (dx === -175) c.moveTo(targetX + dx, yy);
            else c.lineTo(targetX + dx, yy);
          }
          c.stroke();
        }
        c.restore();
      } else {
        // 崩断的朱砂琴弦（0.38 瞬间从中弹断）
        if (active) {
          const snapped = p >= 0.38;
          c.save();
          c.globalAlpha = fadeBell * 0.94;
          if (!snapped) {
            inkLine(c, targetX - 180, baseY - 154, targetX + 180, baseY - 182, 2.2, CINNABAR_BRIGHT);
          } else {
            const recoil = clamp01((p - 0.38) / 0.45);
            inkLine(c, targetX - 180, baseY - 154, targetX - 24 - recoil * 95, baseY - 166 - recoil * 38, 2.2, CINNABAR_BRIGHT, 16);
            inkLine(c, targetX + 180, baseY - 182, targetX + 24 + recoil * 95, baseY - 170 + recoil * 34, 2.2, CINNABAR_BRIGHT, -16);
            drawComicSfx(c, '崩—!', targetX - 118, baseY - 252, 25, (1 - recoil) * 0.94, 'crimson', -0.14);
          }
          c.restore();
        }
        // 漂浮朱砂八分音符
        const noteCount = active ? 7 : 2;
        for (let i = 0; i < noteCount; i++) {
          const nx = targetX - 115 + ((i * 42 + seconds * 18) % 230);
          const ny = baseY - 110 - i * 24 + Math.sin(seconds * 2.4 + i) * 12;
          c.save();
          c.globalAlpha = aura * 0.88;
          c.fillStyle = i % 2 === 0 ? CINNABAR_BRIGHT : INK;
          c.beginPath();
          c.ellipse(nx, ny, 5.2, 3.8, -0.35, 0, Math.PI * 2);
          c.fill();
          inkLine(c, nx + 4, ny, nx + 4, ny - 18, 1.6, i % 2 === 0 ? CINNABAR_BRIGHT : INK);
          inkLine(c, nx + 4, ny - 18, nx + 12, ny - 14, 2.0, i % 2 === 0 ? CINNABAR_BRIGHT : INK);
          c.restore();
        }
      }
      break;
    }

    // 30. 十二生肖面具官 · 「人羊」：「黄铜钟盘倒转 · 猩红三牌布阵」——怀表钟盘倒转 + 「谎/真/命」三牌扇阵
    case 'zodiac_goat': {
      if (!active) break;
      const cy = baseY - 164;
      if (layer === 'back') {
        drawInkWashBlot(c, targetX, cy, 152, 170, fadeBell * 0.54, '22, 18, 16');
        // 硕大黄铜怀表钟盘倒转虚影
        c.save();
        c.globalAlpha = fadeBell * 0.72;
        c.strokeStyle = '#c8a662';
        c.lineWidth = 3.2;
        c.beginPath();
        c.arc(targetX, cy, 122, 0, Math.PI * 2);
        c.stroke();
        c.lineWidth = 1.4;
        for (let h = 0; h < 12; h++) {
          const a = (h / 12) * Math.PI * 2;
          c.beginPath();
          c.moveTo(targetX + Math.cos(a) * 106, cy + Math.sin(a) * 106);
          c.lineTo(targetX + Math.cos(a) * 120, cy + Math.sin(a) * 120);
          c.stroke();
        }
        // 逆时针飞速倒转的指针
        const handA = -p * Math.PI * 4.5 - Math.PI * 0.5;
        inkLine(c, targetX, cy, targetX + Math.cos(handA) * 92, cy + Math.sin(handA) * 92, 3.0, '#e8c982');
        inkLine(c, targetX, cy, targetX + Math.cos(handA * 0.3) * 62, cy + Math.sin(handA * 0.3) * 62, 3.6, CINNABAR_BRIGHT);
        c.restore();
      } else {
        // 三张猩红规则牌「谎」「真」「命」扇形展开后骤散
        const cards = ['谎', '真', '命'];
        const spread = easeOutCubic(p) * 118;
        for (let i = 0; i < 3; i++) {
          const idx = i - 1;
          const cx = targetX + idx * spread;
          const cardY = baseY - 196 + Math.abs(idx) * 18 - (1 - p) * 28;
          c.save();
          c.globalAlpha = fadeBell * 0.94;
          c.translate(cx, cardY);
          c.rotate(idx * 0.24 * p);
          inkRect(c, -22, -32, 44, 64, '#f3ebd8', 2.2);
          c.strokeStyle = CINNABAR;
          c.lineWidth = 1.4;
          c.strokeRect(-18, -28, 36, 56);
          c.fillStyle = CINNABAR;
          c.font = '900 24px "Songti SC","STSong",serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(cards[i], 0, 2);
          c.restore();
        }
        if (p > 0.14 && p < 0.72) {
          drawComicSfx(c, '咔哒', targetX - 134, baseY - 266, 20, Math.sin(((p - 0.14) / 0.58) * Math.PI) * 0.85, 'bone', -0.06);
        }
      }
      break;
    }

    // 31. 坐忘红中客 · 骰子戏子：「狂乱骨骰砸落 · 癫狂闪现」——三颗白骨骰 + 满天「骗」字纸屑 + 「哈哈!」
    case 'zuowang_jester': {
      if (!active) break;
      if (layer === 'back') {
        drawInkWashBlot(c, x, baseY - 148, 152, 168, fadeBell * 0.54, '196, 36, 28');
      } else {
        // 三颗翻滚飞砸的白骨红点骰子
        for (let i = 0; i < 3; i++) {
          const dp = clamp01(p * 1.25 - i * 0.08);
          const dx = targetX + (i - 1) * (150 - dp * 78);
          const dy = baseY - 280 + dp * 255 - Math.abs(Math.sin(dp * Math.PI * 3)) * 56;
          c.save();
          c.globalAlpha = fadeBell * 0.94;
          c.translate(dx, dy);
          c.rotate(dp * 10 + i);
          inkRect(c, -13, -13, 26, 26, '#f4efe0', 2.0);
          c.fillStyle = CINNABAR_BRIGHT;
          c.beginPath();
          c.arc(0, 0, 4.2, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        // 飞扬红纸片
        for (let i = 0; i < 10; i++) {
          const px = targetX + Math.cos(i * 1.7 + p * 6) * (40 + p * 120);
          const py = baseY - 160 + Math.sin(i * 2.3 + p * 5) * (30 + p * 95);
          c.save();
          c.globalAlpha = fadeBell * 0.88;
          c.translate(px, py);
          c.rotate(p * 8 + i);
          c.fillStyle = i % 2 === 0 ? CINNABAR_BRIGHT : '#f3ebd8';
          c.fillRect(-5, -7, 10, 14);
          c.restore();
        }
        drawComicSfx(c, '哈哈!', targetX - 118, baseY - 266, 26, fadeBell * 0.94, 'crimson', -0.18);
      }
      break;
    }

    // 32. 镜廊双生 · 提线木偶师：「天降朱砂提线 · 傀儡悬吊」——梁顶垂落八根绷直朱砂红线与木十字架
    case 'puppet_twins': {
      const strA = active ? 0.92 : 0.26;
      if (layer === 'back') {
        drawInkWashBlot(c, x, baseY - 150, 118, 165, (active ? fadeBell : 0.16) * 0.45, '16, 16, 18');
      } else {
        // 梁顶悬垂的木十字架虚影（登场后缓缓收起，仅留极细余丝）
        const topY = baseY - 390;
        if (active) {
          c.save();
          c.globalAlpha = fadeBell * 0.9;
          inkLine(c, x - 64, topY + 26, x + 64, topY + 26, 5.5, '#3b2d22');
          inkLine(c, x, topY, x, topY + 52, 5.5, '#3b2d22');
          c.restore();
        }
        const offsets = [-52, -34, -14, 14, 34, 52];
        for (let i = 0; i < offsets.length; i++) {
          const ox = offsets[i];
          const endY = baseY - 185 + (i % 3) * 32;
          inkLine(
            c,
            x + ox * 0.95,
            topY + 24,
            x + ox,
            endY,
            active ? 1.5 : 0.9,
            `rgba(208, 42, 32, ${(strA * 0.85).toFixed(2)})`
          );
        }
        if (active && p > 0.16 && p < 0.82) {
          drawComicSfx(c, '咔哒…', x - 110, baseY - 252, 20, Math.sin(((p - 0.16) / 0.66) * Math.PI) * 0.85, 'crimson', 0.08);
        }
      }
      break;
    }

    // 33. 南旧桥 · 溺死女学生：「青萍水涡倒影 · 踏湿足印步来」——连串湿脚印由门边延至柜前 + 青萍水泡
    case 'drowned_student': {
      const wetA = active ? fadeBell : 0.24;
      if (layer === 'back') {
        drawInkWashBlot(c, x, baseY - 40, 128, 62, wetA * 0.48, '42, 86, 78');
      } else {
        // 一连串由右侧延伸过来的冰冷湿脚印水洼
        const prints = 5;
        for (let i = 0; i < prints; i++) {
          const px = targetX + 240 - i * 56;
          if (px >= x - 12) {
            const pa = (active ? fadeBell : 0.22) * (0.35 + (i / prints) * 0.45);
            drawInkWashBlot(c, px, baseY + 3 + (i % 2) * 5, 22, 8, pa, '36, 78, 72');
          }
        }
        // 上浮青绿水泡与青萍细叶
        const bubCount = active ? 10 : 3;
        for (let i = 0; i < bubCount; i++) {
          const bp = (seconds * 0.65 + i * 0.17) % 1;
          const bx = x - 62 + ((i * 29) % 124);
          const by = baseY - bp * 190;
          c.strokeStyle = `rgba(176, 214, 204, ${((1 - bp) * wetA * 0.82).toFixed(2)})`;
          c.lineWidth = 1.4;
          c.beginPath();
          c.arc(bx, by, 2.5 + (i % 3) * 1.4, 0, Math.PI * 2);
          c.stroke();
        }
        if (active && p > 0.2 && p < 0.78) {
          drawComicSfx(c, '滴答…', x - 106, baseY - 224, 19, Math.sin(((p - 0.2) / 0.58) * Math.PI) * 0.8, 'jade', -0.06);
        }
      }
      break;
    }
  }
  c.restore();
}
