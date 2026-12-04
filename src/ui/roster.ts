import { CHARACTER_LIST, CHARACTER_PROFILES } from '../data/characters';
import type { CharacterCamp, CharacterProfile, GameState } from '../data/types';
import { loadMetaArchive, type MetaArchive } from '../engine';
import { drawComicGuest, type GuestVariant } from '../scene/comic2d/characters';
import {
  INK,
  createComicPatterns,
  drawInkWashBlot,
  drawRedSeal,
  drawRepublicanFrameCorners,
  type ComicPatterns
} from '../scene/comic2d/textures';

type RosterFilter = 'all' | 'living' | 'eerie' | 'trap';

const CAMP_LABELS: Record<CharacterCamp, string> = {
  resident: '镇上常驻',
  living: '白天活人',
  eerie: '夜里正规诡客',
  trap: '门外诱杀伪装'
};

export interface RosterController {
  open(state: GameState, initialCharId?: string): void;
  close(): void;
  isOpen(): boolean;
}

export function createRosterController(onFlipSound?: () => void): RosterController {
  const dialog = document.getElementById('roster-dialog') as HTMLDialogElement;
  const tabsEl = document.getElementById('roster-tabs') as HTMLElement;
  const listEl = document.getElementById('roster-list') as HTMLElement;
  const countEl = document.getElementById('roster-count') as HTMLElement;
  const canvas = document.getElementById('roster-portrait') as HTMLCanvasElement;
  const sealEl = document.getElementById('roster-seal') as HTMLElement;
  const nameEl = document.getElementById('roster-name') as HTMLElement;
  const campEl = document.getElementById('roster-camp') as HTMLElement;
  const titleEl = document.getElementById('roster-subtitle') as HTMLElement;
  const traitsEl = document.getElementById('roster-traits') as HTMLElement;
  const quoteEl = document.getElementById('roster-quote') as HTMLElement;
  const appearanceEl = document.getElementById('roster-appearance') as HTMLElement;
  const bioEl = document.getElementById('roster-bio') as HTMLElement;
  const backgroundWrapEl = document.getElementById('roster-background-wrap') as HTMLElement;
  const backgroundEl = document.getElementById('roster-background') as HTMLElement;
  const rumorWrapEl = document.getElementById('roster-rumor-wrap') as HTMLElement;
  const rumorLabelEl = document.getElementById('roster-rumor-label') as HTMLElement;
  const rumorEl = document.getElementById('roster-rumor') as HTMLElement;
  const ruleLabelEl = document.getElementById('roster-rule-label') as HTMLElement;
  const ruleEl = document.getElementById('roster-rule') as HTMLElement;
  const metBadgeEl = document.getElementById('roster-met-badge') as HTMLElement;

  const ctx = canvas.getContext('2d');
  const patterns: ComicPatterns | null = ctx ? createComicPatterns(ctx) : null;
  const paperPattern = ctx && patterns ? ctx.createPattern(patterns.paperTile, 'repeat') : null;

  let currentFilter: RosterFilter = 'all';
  let selectedId = 'liu_tailor';
  let latestState: GameState | null = null;
  let latestMeta: MetaArchive = loadMetaArchive();
  const detailEl = dialog.querySelector<HTMLElement>('.roster-detail');

  function metStatus(profile: CharacterProfile): 'current' | 'archive' | 'none' {
    if (profile.camp === 'resident') return 'current';
    if (latestState?.metCharacterIds?.includes(profile.id)) return 'current';
    if (latestMeta.metCharacterIds.includes(profile.id)) return 'archive';
    return 'none';
  }

  function isMet(profile: CharacterProfile): boolean {
    return metStatus(profile) !== 'none';
  }

  function filteredList(): CharacterProfile[] {
    if (currentFilter === 'all') return CHARACTER_LIST;
    if (currentFilter === 'living') {
      return CHARACTER_LIST.filter((c) => c.camp === 'resident' || c.camp === 'living');
    }
    return CHARACTER_LIST.filter((c) => c.camp === currentFilter);
  }

  function drawPortrait(profile: CharacterProfile, met: boolean) {
    if (!ctx || !patterns) return;
    const W = 280;
    const H = 320;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const eerieBg = profile.camp === 'eerie' || profile.camp === 'trap';
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (!met) {
      bg.addColorStop(0, '#111112');
      bg.addColorStop(0.55, '#1d1c1b');
      bg.addColorStop(1, '#0b0a0a');
    } else if (eerieBg) {
      bg.addColorStop(0, '#131619');
      bg.addColorStop(0.55, '#1f2529');
      bg.addColorStop(1, '#0d1012');
    } else {
      bg.addColorStop(0, '#cfc5b0');
      bg.addColorStop(0.58, '#e6dec9');
      bg.addColorStop(1, '#b8ae99');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (patterns.woodcutH) {
      ctx.save();
      ctx.globalAlpha = !met ? 0.22 : eerieBg ? 0.24 : 0.2;
      ctx.fillStyle = patterns.woodcutH;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Subtle moon / ink halo behind portrait
    if (!met) {
      drawInkWashBlot(ctx, W * 0.5, H * 0.44, 120, 120, 0.42, '20, 18, 16');
      ctx.fillStyle = 'rgba(218, 206, 184, 0.08)';
      ctx.beginPath();
      ctx.arc(W * 0.5, 102, 54, 0, Math.PI * 2);
      ctx.fill();
    } else if (eerieBg) {
      drawInkWashBlot(ctx, W * 0.5, H * 0.42, 110, 110, 0.32, profile.camp === 'trap' ? '176, 36, 28' : '215, 224, 218');
      ctx.fillStyle = 'rgba(236, 232, 218, 0.14)';
      ctx.beginPath();
      ctx.arc(W * 0.5, 96, 52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 250, 238, 0.52)';
      ctx.beginPath();
      ctx.arc(W * 0.5, 102, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw full detailed ink-wash character (heavily blurred & darkened silhouette when unmet)
    const tallVariant =
      profile.art === 'temple_deity' || profile.art === 'opera_ghost' || profile.art === 'paper_bride';
    ctx.save();
    if (!met) {
      ctx.filter = 'blur(13px) brightness(0.14) contrast(1.4)';
    }
    drawComicGuest(ctx, {
      variant: profile.art as GuestVariant,
      x: W * 0.5,
      y: tallVariant ? H - 16 : H - 22,
      scale: tallVariant ? 0.84 : 0.96,
      alpha: met ? 1 : 0.78,
      talking: false,
      armRaised: false,
      seconds: 0.6,
      slow: true,
      darkness: !met ? 1 : eerieBg ? 0.92 : 0.08,
      threat: profile.camp === 'trap' ? 3 : 2,
      patterns
    });
    ctx.restore();

    if (!met) {
      // Swirling sumi-ink fog veil over the blurred silhouette
      drawInkWashBlot(ctx, W * 0.36, H * 0.52, 125, 90, 0.62, '14, 13, 12');
      drawInkWashBlot(ctx, W * 0.68, H * 0.66, 130, 95, 0.68, '10, 10, 11');
      drawInkWashBlot(ctx, W * 0.5, H * 0.34, 115, 76, 0.54, '16, 15, 14');

      // Crisp mystery emblem stamp in center
      ctx.save();
      ctx.fillStyle = 'rgba(16, 12, 11, 0.84)';
      ctx.strokeStyle = 'rgba(218, 176, 125, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.fillRect(W * 0.5 - 64, H * 0.5 - 26, 128, 52);
      ctx.strokeRect(W * 0.5 - 64, H * 0.5 - 26, 128, 52);
      ctx.fillStyle = '#e8d8be';
      ctx.font = '700 18px "Songti SC","STSong","Noto Serif CJK SC",serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('未 照 面', W * 0.5, H * 0.5 - 6);
      ctx.fillStyle = 'rgba(214, 186, 148, 0.75)';
      ctx.font = '500 11px "Songti SC","STSong","Noto Serif CJK SC",serif';
      ctx.fillText('浓雾遮面 · 遇后显形', W * 0.5, H * 0.5 + 14);
      ctx.restore();
    }

    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Frame + corner cinnabar seal
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.strokeStyle = !met || eerieBg ? 'rgba(232, 224, 206, 0.24)' : 'rgba(22, 18, 16, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(9, 9, W - 18, H - 18);
    drawRepublicanFrameCorners(
      ctx,
      W,
      H,
      !met ? 'rgba(218, 176, 125, 0.35)' : eerieBg ? 'rgba(220, 62, 48, 0.55)' : 'rgba(176, 38, 28, 0.45)'
    );
    drawRedSeal(ctx, W - 30, 30, 26, met ? profile.sealChar : '？');
  }

  function renderDetail(profile: CharacterProfile) {
    const status = metStatus(profile);
    const met = status !== 'none';
    if (detailEl) detailEl.scrollTop = 0;
    detailEl?.classList.toggle('is-unmet', !met);
    drawPortrait(profile, met);

    if (!met) {
      sealEl.textContent = '？';
      nameEl.textContent = '？？？';
      campEl.textContent = CAMP_LABELS[profile.camp];
      campEl.dataset.camp = profile.camp;
      titleEl.textContent = '尚未照面 · 档案尚隐于老镇浓雾之中';
      metBadgeEl.textContent = '未照面 · 已封存';
      metBadgeEl.classList.remove('met');

      traitsEl.replaceChildren(
        ...['？？？', '？？？', '？？？'].map((t) => {
          const span = document.createElement('span');
          span.className = 'rd-trait masked';
          span.textContent = t;
          return span;
        })
      );
      quoteEl.hidden = true;
      quoteEl.textContent = '';
      appearanceEl.textContent = '浓雾遮目，未曾亲眼照面前无法辨清衣着与随身特征。';
      bioEl.textContent = '此人尚未登门或偶遇。继续经营铺面、巡游街巷或迎客入夜，照面后即可解封其完整人物小传。';
      backgroundWrapEl.hidden = false;
      backgroundEl.textContent = '前尘瓜葛隐于老镇旧账之中，照面后方可翻阅详情。';
      rumorWrapEl.hidden = true;
      rumorEl.textContent = '';
      ruleLabelEl.textContent =
        profile.camp === 'trap'
          ? '破绽与识破要点'
          : profile.camp === 'eerie'
            ? '夜客规矩与履约要点'
            : '街坊习性与营业贴士';
      ruleEl.textContent = '尚未照面，习性与忌讳暂不可查。';
      return;
    }

    sealEl.textContent = profile.sealChar;
    nameEl.textContent = profile.name;
    campEl.textContent = CAMP_LABELS[profile.camp];
    campEl.dataset.camp = profile.camp;
    titleEl.textContent = profile.title;
    metBadgeEl.textContent = status === 'archive' ? '往期卷宗已录' : '已照面';
    metBadgeEl.classList.add('met');

    traitsEl.replaceChildren(
      ...profile.traits.map((t) => {
        const span = document.createElement('span');
        span.className = 'rd-trait';
        span.textContent = t;
        return span;
      })
    );
    if (profile.quote) {
      quoteEl.hidden = false;
      quoteEl.textContent = profile.quote;
    } else {
      quoteEl.hidden = true;
      quoteEl.textContent = '';
    }
    appearanceEl.textContent = profile.appearance;
    bioEl.textContent = profile.bio;
    if (profile.background) {
      backgroundWrapEl.hidden = false;
      backgroundEl.textContent = profile.background;
    } else {
      backgroundWrapEl.hidden = true;
      backgroundEl.textContent = '';
    }
    if (profile.rumor) {
      rumorWrapEl.hidden = false;
      rumorLabelEl.textContent =
        profile.camp === 'trap'
          ? '前任旧账警示'
          : profile.camp === 'eerie'
            ? '夜账暗评 · 旧掌柜眉批'
            : '巷间耳语 · 街坊暗评';
      rumorEl.textContent = profile.rumor;
    } else {
      rumorWrapEl.hidden = true;
      rumorEl.textContent = '';
    }
    ruleLabelEl.textContent =
      profile.camp === 'trap'
        ? '破绽与识破要点'
        : profile.camp === 'eerie'
          ? '夜客规矩与履约要点'
          : '街坊习性与营业贴士';
    ruleEl.textContent = profile.ruleOrHabit;
  }

  function renderAll() {
    const items = filteredList();
    if (!items.some((c) => c.id === selectedId) && items.length > 0) {
      selectedId = (items.find((c) => isMet(c)) ?? items[0]).id;
    }

    const metCurrentCount = CHARACTER_LIST.filter((c) => metStatus(c) === 'current').length;
    const metTotalCount = CHARACTER_LIST.filter((c) => isMet(c)).length;
    countEl.textContent =
      metTotalCount > metCurrentCount
        ? `共收录 ${CHARACTER_LIST.length} 位 · 本周目 ${metCurrentCount} 位 · 跨周目总录 ${metTotalCount} 位`
        : `已收录 ${CHARACTER_LIST.length} 位人物 · 已照面 ${metCurrentCount} 位`;

    tabsEl.querySelectorAll<HTMLButtonElement>('button[data-filter]').forEach((btn) => {
      const active = btn.dataset.filter === currentFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    listEl.replaceChildren(
      ...items.map((c) => {
        const status = metStatus(c);
        const met = status !== 'none';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `roster-item camp-${c.camp}${c.id === selectedId ? ' active' : ''}${met ? ' met' : ' unmet'}`;
        btn.dataset.charId = c.id;
        const tagText = status === 'current' ? '已遇' : status === 'archive' ? '旧录' : '未遇';
        btn.innerHTML = `<span class="ri-seal">${met ? c.sealChar : '？'}</span>
          <span class="ri-body">
            <strong>${met ? c.name : '？？？'}</strong>
            <small>${met ? c.bubbleIdentity : '尚未照面 · 雾中剪影'}</small>
          </span>
          <span class="ri-tag">${tagText}</span>`;
        return btn;
      })
    );

    const selected = CHARACTER_PROFILES[selectedId] ?? items[0];
    if (selected) renderDetail(selected);
  }

  tabsEl.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-filter]');
    if (!btn) return;
    const next = btn.dataset.filter as RosterFilter;
    if (next && next !== currentFilter) {
      currentFilter = next;
      onFlipSound?.();
      renderAll();
    }
  });

  listEl.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-char-id]');
    if (!btn) return;
    const id = btn.dataset.charId;
    if (id && id !== selectedId) {
      selectedId = id;
      onFlipSound?.();
      renderAll();
    }
  });

  return {
    open(state: GameState, initialCharId?: string) {
      latestState = state;
      latestMeta = loadMetaArchive();
      if (initialCharId && CHARACTER_PROFILES[initialCharId]) {
        selectedId = initialCharId;
        currentFilter = 'all';
      } else {
        const cur = CHARACTER_PROFILES[selectedId];
        if (!cur || !isMet(cur)) {
          selectedId = (CHARACTER_LIST.find((c) => isMet(c)) ?? CHARACTER_LIST[0]).id;
        }
      }
      renderAll();
      dialog.showModal();
    },
    close() {
      if (dialog.open) dialog.close();
    },
    isOpen() {
      return dialog.open;
    }
  };
}
