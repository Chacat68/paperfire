import { CHARACTER_LIST, CHARACTER_PROFILES } from '../data/characters';
import { getPortraitForCharacter } from '../data/portraits';
import {
  ROSTER_UNLOCK_LEVELS,
  getCharacterUnlockLevel,
  isCharacterLevelUnlocked
} from '../data/systemShop';
import type { CharacterCamp, CharacterProfile, GameState, SystemLevelId } from '../data/types';
import { computeSystemLevel, loadMetaArchive, type MetaArchive } from '../engine';
import { drawComicGuest, type GuestVariant } from '../scene/comic2d/characters';
import {
  createComicPatterns,
  drawInkWashBlot,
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

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export interface RosterController {
  sync(state: GameState, initialCharId?: string): void;
  selectCharacter(state: GameState, charId: string): void;
  closeDrawer(): void;
}

export function createRosterController(onFlipSound?: () => void): RosterController {
  const tabsEl = document.getElementById('roster-tabs') as HTMLElement | null;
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
  const prevBtn = document.getElementById('roster-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('roster-next') as HTMLButtonElement | null;
  const drawerEl = document.getElementById('roster-side-drawer') as HTMLElement | null;
  const drawerCloseBtn = document.getElementById('roster-drawer-close') as HTMLButtonElement | null;
  const systemDialog = document.getElementById('system-shop') as HTMLDialogElement | null;
  const viewTabsEl = document.getElementById('roster-view-tabs') as HTMLElement | null;
  const filterGroupEl = document.getElementById('roster-filter-group') as HTMLElement | null;
  const galleryPaneEl = document.getElementById('roster-gallery-pane') as HTMLElement | null;
  const visitsPaneEl = document.getElementById('roster-visits-pane') as HTMLElement | null;

  const ctx = canvas.getContext('2d');
  const patterns: ComicPatterns | null = ctx ? createComicPatterns(ctx) : null;
  const paperPattern = ctx && patterns ? ctx.createPattern(patterns.paperTile, 'repeat') : null;

  let currentFilter: RosterFilter = 'all';
  let currentView: 'archive' | 'visits' = 'archive';
  let selectedId = 'liu_tailor';
  let drawerOpen = false;
  let latestState: GameState | null = null;
  let latestMeta: MetaArchive = loadMetaArchive();
  const portraitCache = new Map<string, HTMLImageElement>();
  const detailEl = document.getElementById('roster-detail') as HTMLElement | null;
  const dossierNotesEl = drawerEl?.querySelector<HTMLElement>('.rd-scroll-notes') ?? null;

  function setDrawerOpen(open: boolean) {
    drawerOpen = open;
    if (drawerEl) drawerEl.hidden = !open;
    systemDialog?.classList.toggle('has-roster-drawer', open);
    listEl.querySelectorAll<HTMLButtonElement>('button.roster-card').forEach((card) => {
      card.classList.toggle('active', open && card.dataset.charId === selectedId);
    });
  }

  function setView(view: 'archive' | 'visits') {
    currentView = view;
    viewTabsEl?.querySelectorAll<HTMLButtonElement>('button[data-rview]').forEach((btn) => {
      const on = btn.dataset.rview === view;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (galleryPaneEl) galleryPaneEl.hidden = view !== 'archive';
    if (filterGroupEl) filterGroupEl.hidden = view !== 'archive';
    if (visitsPaneEl) visitsPaneEl.hidden = view !== 'visits';
    if (view !== 'archive') {
      setDrawerOpen(false);
    }
  }

  drawerCloseBtn?.addEventListener('click', () => {
    setDrawerOpen(false);
    onFlipSound?.();
  });

  systemDialog?.addEventListener('close', () => {
    setDrawerOpen(false);
  });

  viewTabsEl?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-rview]');
    const next = btn?.dataset.rview as 'archive' | 'visits' | undefined;
    if (next && next !== currentView) {
      setView(next);
      onFlipSound?.();
    }
  });

  function metStatus(profile: CharacterProfile): 'current' | 'archive' | 'none' {
    if (profile.camp === 'resident') return 'current';
    if (latestState?.metCharacterIds?.includes(profile.id)) return 'current';
    if (latestMeta.metCharacterIds.includes(profile.id)) return 'archive';
    return 'none';
  }

  function isMet(profile: CharacterProfile): boolean {
    return metStatus(profile) !== 'none';
  }

  function currentSysLevel(): SystemLevelId {
    return latestState ? computeSystemLevel(latestState).level : 1;
  }

  function isCharUnlocked(profile: CharacterProfile, lv: SystemLevelId = currentSysLevel()): boolean {
    return isCharacterLevelUnlocked(lv, profile);
  }

  function filteredList(): CharacterProfile[] {
    const lv = currentSysLevel();
    const base =
      currentFilter === 'all'
        ? CHARACTER_LIST
        : currentFilter === 'living'
          ? CHARACTER_LIST.filter((c) => c.camp === 'resident' || c.camp === 'living')
          : CHARACTER_LIST.filter((c) => c.camp === currentFilter);
    const rank = (c: CharacterProfile): number => {
      const unlocked = isCharUnlocked(c, lv);
      const st = metStatus(c);
      if (unlocked && st === 'current') return 0;
      if (unlocked && st === 'archive') return 1;
      if (unlocked) return 2;
      return 10 + getCharacterUnlockLevel(c);
    };
    return [...base].sort((a, b) => {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return a.firstDay - b.firstDay;
    });
  }

  function drawPortrait(
    profile: CharacterProfile,
    revealed: boolean,
    lockLevel?: SystemLevelId
  ) {
    if (!ctx || !patterns) return;
    const W = 330;
    const H = 440;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const eerieBg = profile.camp === 'eerie' || profile.camp === 'trap';
    const isTrap = profile.camp === 'trap';
    const portraitAsset = getPortraitForCharacter(profile.id, profile.art as GuestVariant, profile.camp);
    let loadedImg: HTMLImageElement | null = null;
    if (portraitAsset) {
      let cached = portraitCache.get(portraitAsset.src);
      if (!cached) {
        cached = new Image();
        cached.decoding = 'async';
        cached.onload = () => {
          if (selectedId === profile.id) {
            const unlockedNow = isCharUnlocked(profile);
            drawPortrait(
              profile,
              unlockedNow && isMet(profile),
              unlockedNow ? undefined : getCharacterUnlockLevel(profile)
            );
          }
        };
        cached.src = portraitAsset.src;
        portraitCache.set(portraitAsset.src, cached);
      }
      if (cached.complete && cached.naturalWidth > 0) {
        loadedImg = cached;
      }
    }

    // 统一冷墨青雾底色
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1014');
    bg.addColorStop(0.55, eerieBg ? '#131c21' : '#111b20');
    bg.addColorStop(1, '#06090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (loadedImg) {
      const iw = loadedImg.naturalWidth;
      const ih = loadedImg.naturalHeight;
      const scale = Math.max(W / iw, H / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (W - dw) * 0.5;
      const dy = Math.min(0, (H - dh) * 0.25);

      ctx.save();
      if (!revealed) {
        ctx.filter = lockLevel
          ? 'blur(15px) brightness(0.18) contrast(1.2) saturate(0.32)'
          : 'blur(13px) brightness(0.24) contrast(1.22) saturate(0.42)';
      }
      ctx.drawImage(loadedImg, dx, dy, dw, dh);
      ctx.restore();

      // 电影冷暗青雾暗角，确保左侧竖排题款清晰可读
      const vignette = ctx.createLinearGradient(0, 0, W, 0);
      vignette.addColorStop(0, 'rgba(6, 10, 13, 0.72)');
      vignette.addColorStop(0.28, 'rgba(6, 10, 13, 0.16)');
      vignette.addColorStop(1, 'rgba(6, 10, 13, 0.22)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);

      const bottomFade = ctx.createLinearGradient(0, H * 0.65, 0, H);
      bottomFade.addColorStop(0, 'rgba(6, 10, 13, 0)');
      bottomFade.addColorStop(1, 'rgba(6, 10, 13, 0.86)');
      ctx.fillStyle = bottomFade;
      ctx.fillRect(0, H * 0.65, W, H * 0.35);
    } else {
      // 图片尚未加载完成时兜底绘制原连环画剪影
      const tallVariant =
        profile.art === 'temple_deity' || profile.art === 'opera_ghost' || profile.art === 'paper_bride';
      ctx.save();
      if (!revealed) {
        ctx.filter = 'blur(14px) brightness(0.14) contrast(1.4)';
      }
      drawComicGuest(ctx, {
        variant: profile.art as GuestVariant,
        x: W * 0.54,
        y: tallVariant ? H - 16 : H - 22,
        scale: tallVariant ? 1.06 : 1.24,
        alpha: revealed ? 1 : 0.78,
        talking: false,
        armRaised: false,
        seconds: 0.6,
        slow: true,
        darkness: !revealed ? 1 : eerieBg ? 0.92 : 0.18,
        threat: isTrap ? 3 : 2,
        patterns
      });
      ctx.restore();
    }

    if (!revealed) {
      drawInkWashBlot(ctx, W * 0.36, H * 0.52, 148, 108, 0.58, '9, 15, 19');
      drawInkWashBlot(ctx, W * 0.68, H * 0.66, 152, 112, 0.64, '7, 11, 14');
    }

    if (paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(110, 162, 163, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    drawRepublicanFrameCorners(
      ctx,
      W,
      H,
      !revealed ? 'rgba(110, 162, 163, 0.44)' : eerieBg ? 'rgba(219, 60, 48, 0.68)' : 'rgba(201, 134, 58, 0.62)'
    );
  }

  function renderDetail(profile: CharacterProfile) {
    const sysLv = currentSysLevel();
    const unlockLv = getCharacterUnlockLevel(profile);
    const levelUnlocked = sysLv >= unlockLv;
    const status = metStatus(profile);
    const met = status !== 'none';
    const revealed = levelUnlocked && met;
    if (dossierNotesEl) dossierNotesEl.scrollTop = 0;
    detailEl?.classList.toggle('is-unmet', !revealed);
    detailEl?.setAttribute('data-camp', revealed ? profile.camp : 'sealed');
    drawPortrait(profile, revealed, levelUnlocked ? undefined : unlockLv);

    const ruleWrapEl = ruleEl.closest<HTMLElement>('.rd-section');

    if (!levelUnlocked) {
      sealEl.textContent = '封';
      nameEl.textContent = '？？？';
      campEl.textContent = '';
      titleEl.textContent = `需阿契升至 Lv.${unlockLv} 启封`;
      metBadgeEl.textContent = `Lv.${unlockLv} 启封`;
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
      appearanceEl.textContent = `此卷人物尚未启封，阿契升至 Lv.${unlockLv} 后方可显形。`;
      bioEl.textContent = `随阿契等阶提升逐步解封，当前尚隐于老镇浓雾之中。`;
      backgroundWrapEl.hidden = false;
      backgroundWrapEl.classList.add('rd-sealed');
      backgroundEl.textContent = `需阿契升至 Lv.${Math.max(unlockLv, ROSTER_UNLOCK_LEVELS.background)} 启封`;
      rumorWrapEl.hidden = true;
      rumorWrapEl.classList.remove('rd-sealed');
      rumorEl.textContent = '';
      ruleLabelEl.textContent = '行规要点';
      ruleWrapEl?.classList.add('rd-sealed');
      ruleEl.textContent = `需阿契升至 Lv.${Math.max(unlockLv, ROSTER_UNLOCK_LEVELS.rule)} 启封`;
      return;
    }

    if (!met) {
      sealEl.textContent = '？';
      nameEl.textContent = '？？？';
      campEl.textContent = '';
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
      backgroundWrapEl.classList.add('rd-sealed');
      backgroundEl.textContent = '前尘瓜葛隐于老镇旧账之中，照面后方可翻阅详情。';
      rumorWrapEl.hidden = true;
      rumorWrapEl.classList.remove('rd-sealed');
      rumorEl.textContent = '';
      ruleLabelEl.textContent = '行规要点';
      ruleWrapEl?.classList.add('rd-sealed');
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
      const unlockedBg = sysLv >= ROSTER_UNLOCK_LEVELS.background;
      backgroundWrapEl.classList.toggle('rd-sealed', !unlockedBg);
      backgroundEl.textContent = unlockedBg
        ? profile.background
        : `需阿契升至 Lv.${ROSTER_UNLOCK_LEVELS.background} 启封`;
    } else {
      backgroundWrapEl.hidden = true;
      backgroundWrapEl.classList.remove('rd-sealed');
      backgroundEl.textContent = '';
    }
    if (profile.rumor) {
      rumorWrapEl.hidden = false;
      rumorLabelEl.textContent = '暗评耳语';
      const unlockedRumor = sysLv >= ROSTER_UNLOCK_LEVELS.rumor;
      rumorWrapEl.classList.toggle('rd-sealed', !unlockedRumor);
      rumorEl.textContent = unlockedRumor
        ? profile.rumor
        : `需阿契升至 Lv.${ROSTER_UNLOCK_LEVELS.rumor} 启封`;
    } else {
      rumorWrapEl.hidden = true;
      rumorWrapEl.classList.remove('rd-sealed');
      rumorEl.textContent = '';
    }
    ruleLabelEl.textContent = '行规要点';
    const unlockedRule = sysLv >= ROSTER_UNLOCK_LEVELS.rule;
    ruleWrapEl?.classList.toggle('rd-sealed', !unlockedRule);
    ruleEl.textContent = unlockedRule
      ? profile.ruleOrHabit
      : `需阿契升至 Lv.${ROSTER_UNLOCK_LEVELS.rule} 启封`;
  }

  function renderAll() {
    const sysLv = latestState ? computeSystemLevel(latestState).level : 1;
    const visitsBtn = viewTabsEl?.querySelector<HTMLButtonElement>('button[data-rview="visits"]');
    const visitsUnlocked = sysLv >= ROSTER_UNLOCK_LEVELS.visits;
    if (visitsBtn) {
      visitsBtn.hidden = !visitsUnlocked;
    }
    if (!visitsUnlocked && currentView === 'visits') {
      setView('archive');
    }

    const items = filteredList();
    if (!items.some((c) => c.id === selectedId)) {
      if (items.length > 0) {
        selectedId = items[0].id;
      } else if (drawerOpen) {
        setDrawerOpen(false);
      }
    }

    const unlockedCount = CHARACTER_LIST.filter((c) => isCharUnlocked(c, sysLv)).length;
    const revealedCount = CHARACTER_LIST.filter((c) => isCharUnlocked(c, sysLv) && isMet(c)).length;
    countEl.textContent = `已开放 ${unlockedCount} / ${CHARACTER_LIST.length} · 已照面 ${revealedCount}`;

    tabsEl?.querySelectorAll<HTMLButtonElement>('button[data-filter]').forEach((btn) => {
      const active = btn.dataset.filter === currentFilter;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (items.length === 0) {
      listEl.innerHTML = `<div class="roster-empty-cards">
        <span class="rec-seal">雾</span>
        <strong>尚无人物卷宗</strong>
      </div>`;
    } else {
      listEl.replaceChildren(
        ...items.map((c) => {
          const unlockLv = getCharacterUnlockLevel(c);
          const levelUnlocked = sysLv >= unlockLv;
          const status = metStatus(c);
          const met = status !== 'none';
          const revealed = levelUnlocked && met;
          const portrait = getPortraitForCharacter(c.id, c.art as GuestVariant, c.camp);
          const btn = document.createElement('button');
          btn.type = 'button';
          const campClass = revealed ? `camp-${c.camp}` : 'camp-sealed';
          const lockClass = !levelUnlocked ? ' is-locked' : !met ? ' is-unmet' : '';
          btn.className = `roster-card ${campClass}${lockClass}${drawerOpen && c.id === selectedId ? ' active' : ''}${revealed && status === 'archive' ? ' from-archive' : ''}`;
          btn.dataset.charId = c.id;
          const imgHtml = portrait
            ? `<img class="rc-img" src="${escapeHtml(portrait.src)}" alt="" style="object-position:${portrait.objectPosition ?? '50% 16%'}" loading="lazy" decoding="async">`
            : `<div class="rc-img rc-img-fallback"></div>`;
          const sealText = revealed ? c.sealChar : !levelUnlocked ? '封' : '？';
          const nameText = revealed ? c.name : '？？？';
          const badgeHtml = !levelUnlocked
            ? `<span class="rc-lock-tag">Lv.${unlockLv}</span>`
            : !met
              ? `<span class="rc-lock-tag rc-unmet-tag">未照面</span>`
              : '';
          btn.innerHTML = `
            <div class="rc-media">
              ${imgHtml}
              <div class="rc-scrim" aria-hidden="true"></div>
              <span class="rc-seal" aria-hidden="true">${escapeHtml(sealText)}</span>
              ${badgeHtml}
              <div class="rc-caption">
                <strong class="rc-name">${escapeHtml(nameText)}</strong>
              </div>
            </div>
          `;
          return btn;
        })
      );
    }

    if (prevBtn) prevBtn.disabled = items.length <= 1;
    if (nextBtn) nextBtn.disabled = items.length <= 1;

    const selected = items.find((c) => c.id === selectedId) ?? items[0];
    if (selected && drawerOpen) {
      renderDetail(selected);
    }
  }

  function stepSelection(delta: number) {
    const items = filteredList();
    if (items.length <= 1) return;
    const idx = Math.max(0, items.findIndex((c) => c.id === selectedId));
    const nextIdx = (idx + delta + items.length) % items.length;
    selectedId = items[nextIdx].id;
    onFlipSound?.();
    renderAll();
    if (detailEl) {
      detailEl.classList.remove('roster-flash');
      void detailEl.offsetWidth;
      detailEl.classList.add('roster-flash');
    }
  }

  prevBtn?.addEventListener('click', () => stepSelection(-1));
  nextBtn?.addEventListener('click', () => stepSelection(1));

  tabsEl?.addEventListener('click', (event) => {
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
    if (!id) return;
    if (drawerOpen && id === selectedId) {
      setDrawerOpen(false);
      onFlipSound?.();
      return;
    }
    selectedId = id;
    setDrawerOpen(true);
    const profile = CHARACTER_PROFILES[id];
    if (profile) renderDetail(profile);
    onFlipSound?.();
    if (detailEl) {
      detailEl.classList.remove('roster-flash');
      void detailEl.offsetWidth;
      detailEl.classList.add('roster-flash');
    }
  });

  return {
    sync(state: GameState, initialCharId?: string) {
      latestState = state;
      latestMeta = loadMetaArchive();
      if (initialCharId && CHARACTER_PROFILES[initialCharId]) {
        selectedId = initialCharId;
        currentFilter = 'all';
        setDrawerOpen(true);
      } else {
        const cur = CHARACTER_PROFILES[selectedId];
        if (!cur || !isCharUnlocked(cur) || !isMet(cur)) {
          selectedId = (
            CHARACTER_LIST.find((c) => isCharUnlocked(c) && isMet(c)) ??
            CHARACTER_LIST.find((c) => isCharUnlocked(c)) ??
            CHARACTER_LIST[0]
          ).id;
        }
      }
      renderAll();
    },
    selectCharacter(state: GameState, charId: string) {
      latestState = state;
      latestMeta = loadMetaArchive();
      setView('archive');
      if (CHARACTER_PROFILES[charId]) {
        selectedId = charId;
        if (!filteredList().some((c) => c.id === charId)) {
          currentFilter = 'all';
        }
      }
      setDrawerOpen(true);
      renderAll();
      const activeBtn = listEl.querySelector<HTMLElement>('button.roster-card.active');
      activeBtn?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
      if (detailEl) {
        detailEl.classList.remove('roster-flash');
        void detailEl.offsetWidth;
        detailEl.classList.add('roster-flash');
      }
    },
    closeDrawer() {
      setDrawerOpen(false);
    }
  };
}
