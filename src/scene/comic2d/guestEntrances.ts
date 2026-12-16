import type { GuestVariant } from '../../data/types';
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
