import type { GameState } from '../data/types';
import { computeRecognitionState, getSystemProgressUnlocks, isNightPhase, resolveAqiPersonality } from '../engine';
import { t } from '../i18n';
import { getShopPropOverlay } from '../i18n/data';
import type { ShopPropId } from '../scene/shopInteractFx';

export type MascotMood = 'calm' | 'happy' | 'alert' | 'eerie' | 'night';

export interface SystemMascotController {
  sync(state: GameState): void;
  setPaused(paused: boolean): void;
  poke(): void;
  reactToShopProp(propId: ShopPropId, clickCount: number, night: boolean): void;
}

const PROP_BANTER: Record<ShopPropId, { day: string[]; night: string[] }> = {
  lantern_left: {
    day: ['别总晃「纸」灯啦，竹骨晃松了还得我替你糊。', '红灯是门面阳气，轻轻拂灰就好，别当秋千荡。'],
    night: ['夜里再晃红灯，门外那几位可要以为你在招手了……', '灯影乱晃最招影祟，稳着点呀掌柜。']
  },
  lantern_right: {
    day: ['「火」灯里留着镇铺火星，晃太勤可不吉利。', '右灯照账、左灯照人，你倒挺爱逗它们玩。'],
    night: ['再晃灯芯要缩成豆啦，子时断火我可兜不住！', '红灯晃三下，门外雾里好像真退了一步呢。']
  },
  window_left: {
    day: ['老叩窗棂干嘛？外头街坊又没欠咱纸钱。', '步步锦窗纸薄得很，戳破了返潮我可不管修。'],
    night: ['子夜别老往窗缝凑！万一外头正好贴着张脸呢……', '听见窗纸响就收回手，装作没看见最稳妥。']
  },
  window_right: {
    day: ['东窗外头就是骑楼街，想逛直接推正门去嘛。', '敲得咚咚响，把梁上陈灰都震下来了。'],
    night: ['月光那么惨白，别老盯着窗格数影子啦。', '窗外那道瘦影刚走远，咱还是盯紧夜账吧。']
  },
  incense_burner: {
    day: ['香灰拨得挺勤快——有这功夫不如多接两单活人活。', '定神香烟正着呢，说明你今儿阳气还算稳。'],
    night: ['夜里多续两缕香倒是聪明，阴气重了我也发冷。', '炉灰凉得这么快……掌柜，你手心是不是也在冒汗？']
  },
  candle_lamp: {
    day: ['灯油可不便宜呀掌柜，大白天拧这么亮作甚？', '火苗蹿这么高，小心燎着柜角的黄表纸！'],
    night: ['平安烛稳住了！只要这豆火不灭，门外规矩就还在。', '挑亮一点也好，省得柜角阴影越爬越近。']
  },
  paper_horse: {
    day: ['老师傅说过，白纸马未到送行切莫点睛——手别太欠哦。', '这匹纸马扎得真周正，摸两把别把马耳蹭塌了。'],
    night: ['别碰它眼睛！夜里纸马沾了生人指温容易自己认路……', '咦，我怎么觉着它脖子比方才歪了半分？']
  },
  paper_doll: {
    day: ['别老戳龛里那尊旧纸人，它比你来这铺子早得多呢。', '盯着纸偶看久了，它眉眼是不是越来越像活人？'],
    night: ['嘘——夜里别跟纸人打招呼，万一它真答应你呢……', '你再敲它龛边，待会儿我也坐进去陪你守铺咯。']
  },
  lintel_bells: {
    day: ['叮当叮当的，不知道的还以为咱铺子改卖风铃了。', '门楣铜铃震一震，倒真把屋里闷气散掉不少。'],
    night: ['镇魂铃响一声就够压煞啦，连敲三声会把整条街的夜客都引醒的！', '铃声清脆，看来今夜门禁还算牢靠。']
  },
  doorway: {
    day: ['站门口发什么呆？推门出去逛骑楼老街呀。', '门槛磨得锃亮，全是前几任掌柜跨出来的。'],
    night: ['门闩检查一遍就够了，千万别手滑往外拉门！', '听见门外湿漉漉的动静没？老老实实守在柜台后吧。']
  },
  counter_wood: {
    day: ['敲老榆木柜台挺清脆吧？下面压着好几本旧账呢。', '别把柜台敲出印子，活人主顾看着像咱急着催钱。'],
    night: ['半夜叩木案三声……老辈说这是唤柜底旧客的暗号哦。', '闷声回响？别瞎想，老木头受潮罢了……大概吧。']
  }
};

/**
 * 纸火经营系统 · 左下角精绘「阿契」立绘情绪与铺内物件联动吐槽控制器
 */
export function createSystemMascotController(onOpenSystem: () => void): SystemMascotController {
  const btn = document.getElementById('sys-mascot') as HTMLButtonElement | null;
  const bubbleEl = document.getElementById('sys-mascot-bubble') as HTMLElement | null;
  const badgeEl = document.getElementById('sys-mascot-badge') as HTMLElement | null;

  let lastPts = -1;
  let defaultWhisper = t('hud.mascotDefault');
  let chatterTimer = 0;
  let pokeTimer = 0;

  function triggerChatter(text: string, durationMs = 3200) {
    if (!btn || !bubbleEl) return;
    window.clearTimeout(chatterTimer);
    bubbleEl.textContent = text;
    btn.classList.add('is-chatter');
    chatterTimer = window.setTimeout(() => {
      btn.classList.remove('is-chatter');
      if (bubbleEl) bubbleEl.textContent = defaultWhisper;
    }, durationMs);
  }

  function triggerPoke() {
    if (!btn) return;
    window.clearTimeout(pokeTimer);
    btn.classList.remove('is-poked');
    void btn.offsetWidth;
    btn.classList.add('is-poked');
    pokeTimer = window.setTimeout(() => {
      btn.classList.remove('is-poked');
    }, 460);
  }

  btn?.addEventListener('click', () => {
    triggerPoke();
    btn.classList.remove('is-chatter');
    window.clearTimeout(chatterTimer);
    onOpenSystem();
  });

  return {
    sync(state: GameState) {
      if (!btn) return;
      const unlocks = getSystemProgressUnlocks(state);
      const recog = computeRecognitionState(state);
      const nighttime = isNightPhase(state.phase);
      const aqi = resolveAqiPersonality(state);

      const gainedPts = lastPts >= 0 && state.pts > lastPts;
      lastPts = state.pts;

      let mood: MascotMood = 'calm';
      if (state.ration === 0 || state.h >= 12) {
        mood = 'alert';
      } else if (aqi.eerieEyes || (unlocks.recognitionRevealed && recog.pct >= 75)) {
        mood = 'eerie';
      } else if (gainedPts) {
        mood = 'happy';
        triggerPoke();
      } else if (nighttime) {
        mood = 'night';
      }

      btn.dataset.mood = mood;
      btn.dataset.aqiStage = String(aqi.stage);

      let whisper = aqi.mascotWhisper;
      let badgeText = '';
      let badgeTone: 'danger' | 'gold' | '' = '';

      if (state.ration === 0) {
        whisper = t('hud.mascotUrgentRation');
        badgeText = t('hud.mascotBadge.urgent');
        badgeTone = 'danger';
      } else if (state.h >= 12) {
        whisper = t('hud.mascotUrgentYin', { h: state.h });
        badgeText = t('hud.mascotBadge.warn');
        badgeTone = 'danger';
      } else if (aqi.stage >= 4) {
        badgeText = aqi.stage === 5 ? t('hud.mascotBadge.pact') : t('hud.mascotBadge.eerie');
        badgeTone = 'danger';
      } else if (state.pts >= 28) {
        badgeText = t('hud.mascotBadge.redeem');
        badgeTone = 'gold';
      }

      defaultWhisper = whisper;
      if (bubbleEl && !btn.classList.contains('is-chatter')) {
        bubbleEl.textContent = whisper;
      }
      if (badgeEl) {
        badgeEl.textContent = badgeText;
        badgeEl.dataset.tone = badgeTone;
        badgeEl.hidden = !badgeText;
      }
      btn.removeAttribute('title');
      btn.setAttribute('aria-label', t('hud.mascotAria', { whisper }));
    },
    setPaused(_paused: boolean) {
      // 精绘立绘由纯 CSS 轻量动画驱动，无需 JS rAF 循环
    },
    poke() {
      triggerPoke();
    },
    reactToShopProp(propId: ShopPropId, clickCount: number, night: boolean) {
      // 同一物件连点第 2 次起（以及后续每 2 次）阿契顺口吐一句槽，避免首次点击与物件轻语抢注意力
      if (clickCount < 2 || clickCount % 2 !== 0) return;
      const ov = getShopPropOverlay(propId);
      const ovList = ov ? (night ? ov.banterNight : ov.banterDay) : undefined;
      const bank = PROP_BANTER[propId];
      const list = ovList && ovList.length > 0 ? ovList : bank ? (night ? bank.night : bank.day) : null;
      if (!list || list.length === 0) return;
      const line = list[Math.floor(clickCount / 2 - 1) % list.length];
      triggerPoke();
      triggerChatter(t('hud.mascotChatter', { line }), 3400);
    }
  };
}
