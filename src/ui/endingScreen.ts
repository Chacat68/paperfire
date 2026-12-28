import type { ActionOption, GameState, StageView } from '../data/types';
import { DIARY_PAGES } from '../data/systemShop';
import { getEndlessRankTitle, getEndlessWave } from '../engine/endless';
import {
  ENDING_LABELS,
  evaluateEnding,
  loadMetaArchive,
  type EndingId
} from '../engine/meta';
import { computeRecognitionState } from '../engine/systemEngine';
import { t } from '../i18n';
import { localizeEndingPresentation } from '../i18n/data';
import { ENDING_ART_SRC, resolveEpilogueKind, type EpilogueKind } from './endingMeta';

export interface EndingScreenController {
  sync(
    state: GameState,
    screen: StageView,
    onRunMove: (move: ActionOption) => void
  ): void;
  setFxPaused(paused: boolean): void;
  isActive(): boolean;
}

interface EndingPresentationMeta {
  seal: string;
  badge: string;
  title: string;
  subtitle: string;
  story: string;
  theme: 'dawn' | 'rain' | 'embers' | 'spectral' | 'retreat' | 'trap' | 'collapse';
}

const MAIN_ENDINGS: Array<{ id: EndingId; seal: string; name: string }> = [
  { id: 'true_ending', seal: '真', name: '阴阳两安' },
  { id: 'street_patron', seal: '烟', name: '老街灯火' },
  { id: 'folklore_warden', seal: '诡', name: '百诡共契' },
  { id: 'steady_foot', seal: '镇', name: '永安镇魂' },
  { id: 'barely_open', seal: '破', name: '焚铺游方' },
  { id: 'debt_left', seal: '冥', name: '冥墟易主' }
];

function buildPresentationMeta(kind: EpilogueKind, state: GameState): EndingPresentationMeta {
  const diaryCount = state.diaryPageIds?.length ?? 0;
  const wave = state.endlessWave ?? getEndlessWave(state.day);
  const score = state.endlessScore ?? 0;
  const rank = getEndlessRankTitle(state.day, score);
  const echoCount = state.triggeredEchoIds?.length ?? 0;
  const trapsCount = (state.visitRecords ?? []).filter((r) => r.result === 'trap_exposed').length;
  const tokenCount = state.tokens.length;
  const params = {
    day: state.day,
    wave,
    score,
    rank,
    echoCount,
    tokenCount,
    trapsCount,
    diaryCount,
    diaryTotal: DIARY_PAGES.length
  };
  let meta: EndingPresentationMeta;
  if (kind === 'endless_retired') {
    meta = {
      seal: '长',
      badge: `无尽守铺 · 第 ${wave} 旬挂印结业`,
      title: `长夜永安 · ${rank}`,
      subtitle: '十里冥雾退潮，永安双灯百年常明',
      story: `你在重重冥墟律令与大煞潮汐中安稳守铺至第 ${state.day} 日（闯过 ${wave} 旬），累计无尽功绩 ${score} 分。今朝朱砂落印、功成身退，全镇阴阳两界皆铭记永安纸扎铺掌柜之名。`,
      theme: 'retreat'
    };
  } else if (kind === 'true_ending') {
    meta = {
      seal: '真',
      badge: '真结局 · 01 / 06',
      title: '阴阳两安 · 纸火长明',
      subtitle: '五页焚断百年契，血肉活人掌双灯',
      story:
        '纸火契灵满阶之刻，你摊开前任老板留下的五篇日记残页，以活人街坊的真心信赖与满街亡魂的善缘香火冲破了「镇魂契约残灵」的死局。柜角红袍纸人微笑躬身、化作一缕青烟散入晨风，脑海中的系统承认度轰然归零——从此你不再是替身纸偶，而是真正以活人之身立于阴阳缝口的永安掌柜。',
      theme: 'dawn'
    };
  } else if (kind === 'street_patron') {
    meta = {
      seal: '烟',
      badge: '烟火结局 · 02 / 06',
      title: '老街灯火 · 众望成锚',
      subtitle: '满街情义胜符敕，红灯不灭护烟火',
      story: `历时 ${state.day} 日晋至系统满阶，你与老街街坊结下的 ${echoCount} 段温热回响凝作不灭阳火。陈婶、林医生、柳裁缝、老船工与小栓守在双红灯外替你挡回冷雾——人间情义成了最牢不可破的锚点，永安纸扎铺从此长驻烟火人间。`,
      theme: 'dawn'
    };
  } else if (kind === 'folklore_warden') {
    meta = {
      seal: '诡',
      badge: '异闻结局 · 03 / 06',
      title: '百诡共契 · 掌灯执规',
      subtitle: '奇客信物齐鸣夜，十里阴市共尊灯',
      story: `你收存了 ${tokenCount} 件异闻与两界信物、识破 ${trapsCount} 次门外诱杀，从午夜四点四十四分骑手到十二生肖「人羊」皆服你立下的规矩。纸火满阶落印之时，十里阴市共推你为阴阳掌灯执契人，百诡过街皆须先礼后行。`,
      theme: 'retreat'
    };
  } else if (kind === 'steady_foot') {
    meta = {
      seal: '镇',
      badge: '宿命结局 · 04 / 06',
      title: '永安镇魂 · 百年轮回',
      subtitle: '系统承认度 100%，静候下一个雨夜推门人',
      story: `纸火系统满阶顺遂合账，但你仅解开 ${diaryCount}/${DIARY_PAGES.length} 篇前任日记残页，未能看破镇魂契约的真正代价。系统承认度悄然跃至 100%——你亲手替老镇封固了百年阵眼，自身魂影却坐进了柜角竹凳。许多年后的冷雨子夜，木门再启，你轻轻推去了一支沾满朱砂的毛笔……`,
      theme: 'rain'
    };
  } else if (kind === 'barely_open') {
    meta = {
      seal: '破',
      badge: '破局结局 · 05 / 06',
      title: '焚铺游方 · 柳火断契',
      subtitle: '不作笼中替身偶，孤灯夜雾自成规',
      story:
        '纸火满阶之时，你不愿被困死在永安阵眼与冰冷规矩里，点起柳木真火一把烧断了旧账死契。朱砂烈焰映亮满屋纸马，你拎起半捆净纸与一盏不灭红灯踏入茫茫夜雾——从此诡异长街上多了一位来去无踪的游方纸扎匠。',
      theme: 'embers'
    };
  } else if (kind === 'debt_left') {
    meta = {
      seal: '冥',
      badge: '沉沦结局 · 06 / 06',
      title: '冥墟易主 · 鬼市据铺',
      subtitle: '五更未至双灯转青，纸马自列迎百鬼',
      story:
        '满阶清算失衡，铺内阴气彻底压过阳火。门楣「纸」「火」双红灯齐齐褪赤转作幽森青白，架上素白纸马自行踏地出列，浓雾中无面长衫群影鱼贯入铺——永安纸扎铺失去活人锚定，暂别尘世烟火，沦为冥墟鬼市新据点。',
      theme: 'spectral'
    };
  } else if (kind === 'bad_end_trap') {
    meta = {
      seal: '凶',
      badge: '凶兆 · 诱杀身殒',
      title: '错跨门槛 · 红灯坠碎',
      subtitle: '夜里切忌信熟人托词，双红灯外无生路',
      story:
        state.badEndReason ||
        '你轻信了门外伪客的托词，一步跨出了双红灯庇护的门槛。老木门在身后轰然合拢，红灯笼摔碎在湿冷青石巷口，浓雾里无数惨白纸手合围而来。',
      theme: 'trap'
    };
  } else {
    meta = {
      seal: '灭',
      badge: state.endless && state.difficulty === 'strict' ? '加严无尽 · 铁人封卷' : '终焉 · 规则清算',
      title: state.endless && state.difficulty === 'strict' ? '长夜止步 · 铁人封卷' : '平安烛灭 · 灯火俱熄',
      subtitle: '阳火耗尽残烟袅袅，红袍纸人悄然起身',
      story:
        state.badEndReason ||
        '生存口粮断供或铺面阳火耗尽，永安纸扎铺没能撑过这一晚。冷月穿过窗棂斜照空荡柜台，残烛飘起最后一缕惨白细烟。',
      theme: 'collapse'
    };
  }
  return localizeEndingPresentation(kind, meta, params);
}

export function createEndingScreenController(
  onQuickDialog: (kind: 'ledger' | 'system' | 'settings') => void
): EndingScreenController {
  const root = document.getElementById('ending-screen') as HTMLElement | null;
  const bgImg = document.getElementById('ending-bg-img') as HTMLImageElement | null;
  const fxCanvas = document.getElementById('ending-fx-canvas') as HTMLCanvasElement | null;
  const cycleTagEl = document.getElementById('ending-cycle-tag') as HTMLElement | null;
  const sealEl = document.getElementById('ending-seal') as HTMLElement | null;
  const badgeEl = document.getElementById('ending-badge') as HTMLElement | null;
  const titleEl = document.getElementById('ending-title') as HTMLElement | null;
  const subtitleEl = document.getElementById('ending-subtitle') as HTMLElement | null;
  const storyEl = document.getElementById('ending-story') as HTMLElement | null;
  const noticeEl = document.getElementById('ending-notice') as HTMLElement | null;
  const statsEl = document.getElementById('ending-stats') as HTMLElement | null;
  const tokensEl = document.getElementById('ending-tokens') as HTMLElement | null;
  const collectionEl = document.getElementById('ending-collection') as HTMLElement | null;
  const actionsEl = document.getElementById('ending-actions') as HTMLElement | null;

  root?.querySelectorAll<HTMLButtonElement>('[data-ending-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.endingDialog as 'ledger' | 'system' | 'settings' | undefined;
      if (target) onQuickDialog(target);
    });
  });

  const fxCtx = fxCanvas?.getContext('2d') ?? null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;
  let fxPaused = false;
  let currentTheme: EndingPresentationMeta['theme'] = 'dawn';
  let raf = 0;
  let fxLogicalW = window.innerWidth;
  let fxLogicalH = window.innerHeight;

  function syncFxCanvasSize() {
    if (!fxCanvas) return;
    fxLogicalW = fxCanvas.clientWidth || window.innerWidth;
    fxLogicalH = fxCanvas.clientHeight || window.innerHeight;
  }
  if (fxCanvas && typeof ResizeObserver !== 'undefined') {
    const fxRo = new ResizeObserver(syncFxCanvasSize);
    fxRo.observe(fxCanvas);
  }

  function drawAmbientFx(now: number) {
    if (!active || fxPaused || !fxCanvas || !fxCtx) return;
    const w = fxLogicalW;
    const h = fxLogicalH;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (fxCanvas.width !== cw || fxCanvas.height !== ch) {
      fxCanvas.width = cw;
      fxCanvas.height = ch;
    }
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    fxCtx.save();
    if (currentTheme === 'dawn' || currentTheme === 'retreat') {
      for (let i = 0; i < 28; i++) {
        const p = (t * 0.08 + i * 0.055) % 1;
        const x = ((i * 83 + Math.sin(t * 0.6 + i) * 36) % (w + 40)) - 20;
        const y = h - p * (h + 40);
        const a = Math.sin(p * Math.PI) * 0.52;
        fxCtx.fillStyle = i % 3 === 0 ? `rgba(226, 86, 60, ${a.toFixed(2)})` : `rgba(250, 228, 178, ${a.toFixed(2)})`;
        fxCtx.beginPath();
        fxCtx.arc(x, y, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
        fxCtx.fill();
      }
    } else if (currentTheme === 'rain') {
      fxCtx.strokeStyle = 'rgba(210, 222, 226, 0.22)';
      fxCtx.lineWidth = 1.1;
      fxCtx.beginPath();
      for (let i = 0; i < 48; i++) {
        const rx = ((i * 47 + t * 120) % (w + 120)) - 60;
        const ry = ((i * 71 + t * 480) % (h + 80)) - 40;
        fxCtx.moveTo(rx, ry);
        fxCtx.lineTo(rx - 14, ry + 36);
      }
      fxCtx.stroke();
    } else if (currentTheme === 'embers' || currentTheme === 'trap') {
      for (let i = 0; i < 34; i++) {
        const p = (t * 0.14 + i * 0.047) % 1;
        const x = ((i * 67 + Math.sin(t * 1.1 + i) * 44) % (w + 40)) - 20;
        const y = h - p * (h + 40);
        const a = Math.sin(p * Math.PI) * 0.72;
        fxCtx.fillStyle = i % 2 === 0 ? `rgba(244, 92, 58, ${a.toFixed(2)})` : `rgba(212, 42, 30, ${a.toFixed(2)})`;
        fxCtx.beginPath();
        fxCtx.arc(x, y, 1.6 + (i % 3) * 0.9, 0, Math.PI * 2);
        fxCtx.fill();
      }
    } else {
      // spectral / collapse: slow cold pale ash motes
      for (let i = 0; i < 24; i++) {
        const p = (t * 0.07 + i * 0.06) % 1;
        const x = ((i * 79 + Math.cos(t * 0.5 + i) * 32) % (w + 40)) - 20;
        const y = currentTheme === 'spectral' ? h - p * (h + 40) : p * (h + 40) - 20;
        const a = Math.sin(p * Math.PI) * 0.42;
        fxCtx.fillStyle =
          currentTheme === 'spectral'
            ? `rgba(164, 222, 210, ${a.toFixed(2)})`
            : `rgba(220, 224, 228, ${a.toFixed(2)})`;
        fxCtx.beginPath();
        fxCtx.arc(x, y, 1.8 + (i % 3) * 0.8, 0, Math.PI * 2);
        fxCtx.fill();
      }
    }
    fxCtx.restore();
    raf = requestAnimationFrame(drawAmbientFx);
  }

  function startFx() {
    cancelAnimationFrame(raf);
    if (active && !fxPaused && !reducedMotion.matches) {
      raf = requestAnimationFrame(drawAmbientFx);
    }
  }

  return {
    isActive() {
      return active;
    },
    setFxPaused(paused: boolean) {
      if (fxPaused === paused) return;
      fxPaused = paused;
      if (paused) cancelAnimationFrame(raf);
      else startFx();
    },
    sync(state: GameState, screen: StageView, onRunMove: (move: ActionOption) => void) {
      const isOutcome = state.phase === 'end' || state.phase === 'bad_end';
      active = isOutcome;
      document.body.classList.toggle('ending-active', isOutcome);
      if (!root) return;
      if (!isOutcome) {
        if (!root.hidden) root.hidden = true;
        cancelAnimationFrame(raf);
        return;
      }

      const kind = resolveEpilogueKind(state);
      const pres = buildPresentationMeta(kind, state);
      const meta = loadMetaArchive();
      const diaryCount = state.diaryPageIds?.length ?? 0;
      const rec = computeRecognitionState(state);
      const isBad = state.phase === 'bad_end';
      const isEndless = Boolean(state.endless);

      currentTheme = pres.theme;
      root.dataset.theme = pres.theme;
      root.dataset.outcome = isBad ? 'bad' : 'good';
      if (root.hidden) root.hidden = false;

      if (bgImg && bgImg.getAttribute('src') !== ENDING_ART_SRC[kind]) {
        bgImg.src = ENDING_ART_SRC[kind];
      }
      if (cycleTagEl) {
        const diffLabel = state.difficulty === 'strict' ? ' · 加严' : '';
        cycleTagEl.textContent = isEndless
          ? `无尽长夜 · 第 ${state.day} 日 · 第 ${state.endlessWave ?? getEndlessWave(state.day)} 旬${diffLabel}`
          : `历时 ${state.day} 日${isBad ? ' · 凶兆清算' : ' · 阿契满阶落印'}${diffLabel}`;
      }
      if (sealEl) sealEl.textContent = pres.seal;
      if (badgeEl) badgeEl.textContent = pres.badge;
      if (titleEl) titleEl.textContent = pres.title;
      if (subtitleEl) subtitleEl.textContent = pres.subtitle;
      if (storyEl) storyEl.textContent = pres.story;
      if (noticeEl) {
        noticeEl.textContent = screen.notice || '';
        noticeEl.hidden = !screen.notice;
      }

      if (statsEl) {
        const rows: Array<{ label: string; value: string; accent?: boolean }> = isEndless
          ? [
              { label: '无尽守铺', value: `第 ${state.day} 日`, accent: true },
              { label: '闯过潮汐', value: `第 ${state.endlessWave ?? getEndlessWave(state.day)} 旬`, accent: true },
              { label: '无尽功绩', value: `${state.endlessScore ?? 0} 分`, accent: true },
              { label: '功德', value: `${state.pts}` },
              { label: '结余现金', value: `${state.m} 块` },
              { label: '阳信 / 夜誉', value: `${state.ty} / ${state.tn}` },
              { label: '铺面阴气', value: `${state.h}` },
              { label: '账上把柄', value: state.handle > 0 ? `${state.handle} 笔` : '已清零' }
            ]
          : [
              { label: '守铺历时', value: `第 ${state.day} 日`, accent: true },
              { label: '功德', value: `${state.pts}`, accent: true },
              { label: '结余现金', value: `${state.m} 块` },
              { label: '阳间信任', value: `${state.ty}` },
              { label: '夜里口碑', value: `${state.tn}` },
              { label: '前任日记', value: `${diaryCount} / ${DIARY_PAGES.length} 篇`, accent: diaryCount >= DIARY_PAGES.length },
              { label: '阿契承认度', value: `${rec.pct}%` },
              { label: '账上把柄', value: state.handle > 0 ? `${state.handle} 笔` : '全数清零' }
            ];
        statsEl.replaceChildren();
        for (const r of rows) {
          const cell = document.createElement('div');
          cell.className = `es-stat${r.accent ? ' accent' : ''}`;
          const lbl = document.createElement('span');
          lbl.textContent = r.label;
          const val = document.createElement('strong');
          val.textContent = r.value;
          cell.append(lbl, val);
          statsEl.append(cell);
        }
      }

      if (tokensEl) {
        tokensEl.replaceChildren();
        if (state.tokens.length > 0) {
          for (const tok of state.tokens) {
            const chip = document.createElement('span');
            chip.className = 'es-token-chip';
            chip.textContent = tok.name;
            chip.title = tok.desc;
            tokensEl.append(chip);
          }
        } else {
          const empty = document.createElement('span');
          empty.className = 'es-token-empty';
          empty.textContent = '本局尚未收存特殊信物';
          tokensEl.append(empty);
        }
      }

      if (collectionEl) {
        const unlocked = new Set(meta.endingsUnlocked);
        const currentEndingId = !isBad && !isEndless ? evaluateEnding(state) : null;
        if (currentEndingId) {
          unlocked.add(currentEndingId);
        }
        collectionEl.replaceChildren();
        for (const item of MAIN_ENDINGS) {
          const isUnlocked = unlocked.has(item.id);
          const isCurrent = currentEndingId === item.id;
          const slot = document.createElement('div');
          slot.className = `es-col-item${isUnlocked ? ' unlocked' : ''}${isCurrent ? ' current' : ''}`;
          slot.title = ENDING_LABELS[item.id];
          const stamp = document.createElement('i');
          stamp.textContent = isUnlocked ? t(`ending.mainEnding.${item.id}.seal` as Parameters<typeof t>[0]) : '封';
          const name = document.createElement('span');
          name.textContent = isUnlocked ? t(`ending.mainEnding.${item.id}.name` as Parameters<typeof t>[0]) : '—';
          slot.append(stamp, name);
          collectionEl.append(slot);
        }
      }

      if (actionsEl) {
        actionsEl.replaceChildren();
        screen.moves.forEach((move, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `es-action-btn${move.primary ? ' primary' : ''}`;
          btn.dataset.endingAction = move.id;

          const top = document.createElement('div');
          top.className = 'es-act-top';
          const key = document.createElement('kbd');
          key.textContent = String(idx + 1);
          const label = document.createElement('strong');
          label.textContent = move.title;
          top.append(key, label);

          const desc = document.createElement('small');
          desc.textContent = move.detail;

          btn.append(top, desc);
          btn.addEventListener('click', () => onRunMove(move));
          actionsEl.append(btn);
        });
      }

      syncFxCanvasSize();
      startFx();
    }
  };
}
