import type { GuestEntranceId } from './comic2d/guestEntrances';

export type HeroEntranceStyle =
  | 'warm_step'
  | 'ajie_flash'
  | 'paper_drift'
  | 'trap_lure'
  | 'bride_veil'
  | 'deity_incense'
  | 'opera_curtain'
  | 'accountant_ink'
  | 'rain_drown'
  | 'mirror_shift'
  | 'thread_puppet'
  | 'ash_embers'
  | 'courier_rain'
  | 'rules_trick';

export function resolveHeroEntranceStyle(id: GuestEntranceId | null): HeroEntranceStyle {
  if (!id) return 'warm_step';
  switch (id) {
    case 'chen_auntie':
    case 'day_villager':
    case 'merchant_woman':
    case 'doctor_lin':
    case 'elder_scholar':
    case 'boatman_day':
    case 'wu_day':
      return 'warm_step';
    case 'ajie_day':
    case 'ajie_night':
      return 'ajie_flash';
    case 'paper_boy':
    case 'lantern_child':
    case 'quiet_borrower':
      return 'paper_drift';
    case 'night_auntie':
    case 'watched_door':
      return 'trap_lure';
    case 'paper_bride':
      return 'bride_veil';
    case 'temple_deity':
      return 'deity_incense';
    case 'opera_ghost':
      return 'opera_curtain';
    case 'old_accountant':
    case 'final_audit':
      return 'accountant_ink';
    case 'umbrella':
    case 'ferry_ghost':
    case 'drowned_student':
      return 'rain_drown';
    case 'mirror_guest':
    case 'masked_wu':
    case 'wu_night':
      return 'mirror_shift';
    case 'tailor_ghost':
    case 'puppet_twins':
      return 'thread_puppet';
    case 'ash_collector':
    case 'crimson_senior':
      return 'ash_embers';
    case 'midnight_courier':
      return 'courier_rain';
    case 'zodiac_goat':
    case 'zuowang_jester':
    case 'smiling_surgeon':
      return 'rules_trick';
  }
}

export function getHeroEntranceFxDuration(style: HeroEntranceStyle): number {
  switch (style) {
    case 'bride_veil':
    case 'deity_incense':
    case 'opera_curtain':
    case 'accountant_ink':
      return 1.85;
    case 'trap_lure':
    case 'rain_drown':
    case 'thread_puppet':
      return 1.65;
    default:
      return 1.35;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * 民国阴冷民俗短剧风 · 全角色专属进场实景前景光影与粒子层
 * 零漫画描边、零浮空文字，全部采用柔焦光晕、雾绸、冷雨、红丝、余烬、镜光与朱砂暗印。
 */
export function drawHeroEntranceCanvasFx(
  ctx: CanvasRenderingContext2D,
  style: HeroEntranceStyle,
  rawProgress: number,
  width: number,
  height: number,
  seconds: number,
  slow: boolean
) {
  if (slow || rawProgress >= 1 || rawProgress <= 0) return;
  const p = clamp01(rawProgress);
  const env = Math.sin(p * Math.PI);
  const fadeOut = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.15);
  const cx = width * 0.5;
  const cy = height * 0.44;

  ctx.save();

  switch (style) {
    case 'warm_step': {
      // 昼日推门斜落一束暖琥珀丁达尔光柱 + 轻扬微尘
      ctx.globalCompositeOperation = 'screen';
      const beamX = cx + (1 - p) * width * 0.14;
      const g = ctx.createLinearGradient(beamX - 180, 0, beamX + 200, height * 0.78);
      g.addColorStop(0, `rgba(232, 178, 108, ${(0.22 * env).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(182, 198, 186, ${(0.1 * env).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(beamX - 130, 0);
      ctx.lineTo(beamX + 150, 0);
      ctx.lineTo(beamX + 280, height * 0.82);
      ctx.lineTo(beamX - 240, height * 0.82);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'ajie_flash': {
      // 旧式相机快门一闪冷白闪光 + 极细竖向胶片残光
      if (p < 0.35) {
        const flash = Math.pow(1 - p / 0.35, 2) * 0.42;
        ctx.fillStyle = `rgba(222, 236, 238, ${flash.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      const lineX = cx + (p - 0.5) * width * 0.36;
      ctx.strokeStyle = `rgba(176, 214, 216, ${(0.24 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lineX, 0);
      ctx.lineTo(lineX, height);
      ctx.stroke();
      break;
    }

    case 'paper_drift': {
      // 纸马童 / 提灯童：柔焦旧黄方孔冥纸轻飘落 + 脚下青雾轻涌
      for (let i = 0; i < 8; i++) {
        const seed = i * 1.37;
        const px = cx + Math.sin(seed * 3.1 + p * 2.2) * Math.min(width * 0.28, 300);
        const py = height * (0.1 + ((p * 0.62 + i * 0.11) % 0.68));
        const rot = seed + p * 3.2;
        const tilt = 0.35 + 0.65 * Math.abs(Math.cos(rot * 1.4));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(1, tilt);
        ctx.globalAlpha = fadeOut * 0.56;
        ctx.fillStyle = 'rgba(222, 210, 174, 0.72)';
        ctx.fillRect(-8, -11, 16, 22);
        ctx.fillStyle = 'rgba(8, 14, 18, 0.78)';
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      }
      const fog = ctx.createRadialGradient(cx, height * 0.68, 20, cx, height * 0.68, width * 0.32);
      fog.addColorStop(0, `rgba(110, 168, 172, ${(0.24 * env).toFixed(3)})`);
      fog.addColorStop(1, 'rgba(110, 168, 172, 0)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'trap_lure': {
      // 门外诱杀诡：四周死黑冷青暗影骤拢 + 中央一团诡异孤立暖灯晕（只照脸不照脚）
      const darkRad = ctx.createRadialGradient(cx, cy - 28, Math.min(width, height) * 0.14, cx, cy, width * 0.58);
      darkRad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      darkRad.addColorStop(0.6, `rgba(6, 12, 16, ${(0.45 * env).toFixed(3)})`);
      darkRad.addColorStop(1, `rgba(4, 6, 9, ${(0.76 * env).toFixed(3)})`);
      ctx.fillStyle = darkRad;
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = 'screen';
      const faceGlow = ctx.createRadialGradient(cx, cy - 36, 10, cx, cy - 36, 170);
      faceGlow.addColorStop(0, `rgba(219, 82, 52, ${(0.22 * env).toFixed(3)})`);
      faceGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = faceGlow;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'bride_veil': {
      // 无轿纸新娘：一缕半透明古朱砂红纱自顶缓缓垂拂而过 + 飘落冥纸
      const veilY = -height * 0.15 + p * height * 0.72;
      const veilGrad = ctx.createLinearGradient(0, veilY - 140, 0, veilY + 110);
      veilGrad.addColorStop(0, 'rgba(148, 24, 20, 0)');
      veilGrad.addColorStop(0.45, `rgba(168, 28, 24, ${(0.34 * fadeOut).toFixed(3)})`);
      veilGrad.addColorStop(0.75, `rgba(206, 52, 40, ${(0.22 * fadeOut).toFixed(3)})`);
      veilGrad.addColorStop(1, 'rgba(148, 24, 20, 0)');
      ctx.fillStyle = veilGrad;
      ctx.beginPath();
      ctx.moveTo(0, veilY - 140);
      ctx.lineTo(width, veilY - 140);
      ctx.lineTo(width, veilY + 80 + Math.sin(p * Math.PI * 2) * 24);
      ctx.quadraticCurveTo(cx, veilY + 130, 0, veilY + 70);
      ctx.closePath();
      ctx.fill();

      // 细碎暗红金纸灰
      for (let i = 0; i < 12; i++) {
        const px = cx + Math.sin(i * 2.1 + p * 2.4) * Math.min(width * 0.34, 380);
        const py = height * (0.08 + ((p * 0.7 + i * 0.085) % 0.72));
        ctx.fillStyle = i % 3 === 0 ? `rgba(226, 86, 68, ${(0.55 * fadeOut).toFixed(3)})` : `rgba(228, 214, 176, ${(0.45 * fadeOut).toFixed(3)})`;
        ctx.fillRect(px, py, 6, 8);
      }
      break;
    }

    case 'deity_incense': {
      // 百戏游神：正神古铜金朱砂双光环缓扩 + 两侧厚重檀香青烟升腾
      const r1 = 60 + p * Math.min(width, height) * 0.38;
      const r2 = 30 + p * Math.min(width, height) * 0.28;
      ctx.strokeStyle = `rgba(209, 152, 74, ${(0.46 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - 18, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(219, 60, 48, ${(0.38 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy - 18, r2, 0, Math.PI * 2);
      ctx.stroke();

      for (const side of [-1, 1]) {
        const sx = cx + side * Math.min(width * 0.22, 240);
        const sy = height * (0.74 - p * 0.36);
        const sg = ctx.createRadialGradient(sx, sy, 12, sx, sy, 160);
        sg.addColorStop(0, `rgba(116, 174, 176, ${(0.24 * env).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(116, 174, 176, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 180, sy - 180, 360, 360);
      }
      break;
    }

    case 'opera_curtain': {
      // 空椅听戏诡：古戏台冷青顶光束 + 两侧淡青水袖薄雾帷幕缓缓拉开
      const openOffset = p * width * 0.42;
      for (const side of [-1, 1]) {
        const xEdge = cx + side * openOffset;
        const g = ctx.createLinearGradient(xEdge, 0, xEdge + side * 220, 0);
        g.addColorStop(0, `rgba(186, 214, 216, ${(0.24 * fadeOut).toFixed(3)})`);
        g.addColorStop(1, 'rgba(10, 16, 20, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(side < 0 ? xEdge - 220 : xEdge, 0, 220, height * 0.85);
      }
      ctx.globalCompositeOperation = 'screen';
      const spot = ctx.createRadialGradient(cx, 0, 20, cx, height * 0.36, height * 0.58);
      spot.addColorStop(0, `rgba(128, 186, 190, ${(0.28 * env).toFixed(3)})`);
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'accountant_ink': {
      // 旧账阴差 / 终审大账：四周暗墨洇染 + 中心极克制的古朱砂暗印虚影
      const inkRad = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.16, cx, cy, width * 0.62);
      inkRad.addColorStop(0, 'rgba(0,0,0,0)');
      inkRad.addColorStop(1, `rgba(4, 7, 10, ${(0.72 * env).toFixed(3)})`);
      ctx.fillStyle = inkRad;
      ctx.fillRect(0, 0, width, height);

      const sealScale = 1.35 - p * 0.35;
      ctx.save();
      ctx.translate(cx, cy - 20);
      ctx.scale(sealScale, sealScale);
      ctx.globalAlpha = fadeOut * 0.36;
      ctx.strokeStyle = '#c8342a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-42, -42, 84, 84);
      ctx.strokeRect(-36, -36, 72, 72);
      ctx.fillStyle = '#d94538';
      ctx.font = '700 44px "Songti SC","STSong","Noto Serif CJK SC",serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('账', 0, 2);
      ctx.restore();
      break;
    }

    case 'rain_drown': {
      // 雨夜撑伞 / 渡口湿衣 / 南旧桥女学生：斜织冷青细雨丝 + 下缘江水涟漪
      ctx.strokeStyle = `rgba(154, 206, 210, ${(0.34 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 28; i++) {
        const rx = ((i * 97 + seconds * 120) % (width + 160)) - 80;
        const ry = ((i * 73 + p * height * 1.45) % (height * 0.82));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 42);
        ctx.stroke();
      }
      // 江水冷雾涟漪
      const ripR = 40 + p * 220;
      ctx.strokeStyle = `rgba(116, 178, 184, ${(0.36 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, height * 0.66, ripR, ripR * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'mirror_shift': {
      // 铜镜照影 / 借面夜客：古铜镜面斜向反光扫过镜头 + 镜霜青光圈
      const sweepX = width * (-0.15 + p * 1.3);
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createLinearGradient(sweepX - 90, 0, sweepX + 90, height * 0.8);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, `rgba(196, 224, 218, ${(0.28 * env).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const mr = 85 + p * 140;
      ctx.strokeStyle = `rgba(201, 146, 78, ${(0.36 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 16, mr, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'thread_puppet': {
      // 断线裁缝 / 双生提线木偶：5 根紧绷微颤古朱砂细红丝自顶垂落
      const dropLen = height * (0.28 + Math.min(1, p * 1.6) * 0.42);
      for (let i = -2; i <= 2; i++) {
        const tx = cx + i * 64;
        const vib = Math.sin(seconds * 26 + i * 1.7) * (1 - p) * 3.5;
        ctx.strokeStyle = `rgba(214, 52, 42, ${(0.58 * fadeOut).toFixed(3)})`;
        ctx.lineWidth = i === 0 ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.moveTo(tx, 0);
        ctx.quadraticCurveTo(tx + vib, dropLen * 0.5, tx, dropLen);
        ctx.stroke();
      }
      break;
    }

    case 'ash_embers': {
      // 收灰炉头 / 血红衣学姐：暗朱砂余烬火星与灰白纸灰自下缓慢上浮
      for (let i = 0; i < 18; i++) {
        const px = cx + Math.sin(i * 1.9 + p * 2.5) * Math.min(width * 0.3, 320);
        const py = height * (0.78 - ((p * 0.72 + i * 0.06) % 0.72));
        const isRed = i % 2 === 0;
        ctx.fillStyle = isRed
          ? `rgba(226, 68, 48, ${(0.7 * fadeOut).toFixed(3)})`
          : `rgba(186, 198, 198, ${(0.45 * fadeOut).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, isRed ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'courier_rain': {
      // 4:44 诡异外卖员：惨白车灯横扫画面 + 几道急落冷雨
      ctx.globalCompositeOperation = 'screen';
      const beamX = width * (-0.2 + p * 1.35);
      const beam = ctx.createRadialGradient(beamX, cy, 10, beamX, cy, width * 0.34);
      beam.addColorStop(0, `rgba(220, 240, 242, ${(0.34 * env).toFixed(3)})`);
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(168, 210, 214, ${(0.32 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 16; i++) {
        const rx = ((i * 113 + p * 220) % width);
        const ry = ((i * 61 + p * height * 1.6) % (height * 0.8));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 22, ry + 36);
        ctx.stroke();
      }
      break;
    }

    case 'rules_trick': {
      // 生肖人羊 / 坐忘红中 / 笑面诡医：极细黄铜怀表刻度暗环缓缓旋转定格
      ctx.save();
      ctx.translate(cx, cy - 16);
      ctx.rotate(p * 0.45);
      const r = 104 + p * 68;
      ctx.strokeStyle = `rgba(204, 146, 72, ${(0.42 * fadeOut).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (r - 7), Math.sin(ang) * (r - 7));
        ctx.lineTo(Math.cos(ang) * (r + 3), Math.sin(ang) * (r + 3));
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
