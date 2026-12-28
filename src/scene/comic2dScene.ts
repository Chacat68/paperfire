import { CHARACTER_PROFILES, getCharacterForDayOrder, getCharacterForNightOrder } from '../data/characters';
import { NIGHT_ORDERS, getNightOrderById, getScheduledNightOrder } from '../data/night';
import { ORDER_BY_ID } from '../data/orders';
import { buildPeepholeObservation, computeSystemLevel, getWeatherEffect, isNightPhase } from '../engine';
import { getPortraitForCharacter } from '../data/portraits';
import { GAMEPLAY_UNLOCK_DAYS } from '../data/systemShop';
import type {
  ActionOption,
  DialogueMood,
  GameState,
  GuestVariant,
  StageDialogueView,
  StreetShopId,
  StreetSpotKey,
  SystemLevelId
} from '../data/types';
import { createEerieEventController, type EerieEventKind } from './comic2d/eerieEvents';
import { drawGlowSprite } from './comic2d/glowSprites';
import {
  computeGuestEntrancePose,
  getGuestEntranceDuration,
  resolveGuestEntranceId,
  type GuestEntranceId
} from './comic2d/guestEntrances';
import {
  drawHeroEntranceCanvasFx,
  getHeroEntranceFxDuration,
  resolveHeroEntranceStyle,
  type HeroEntranceStyle
} from './heroEntranceFx';
import {
  actionIdToShopFx,
  backdropToScreen,
  createShopInteractController,
  hotspotKeyToProp,
  type ShopActionFxKind,
  type ShopPropId,
  type ShopPropSfxKind
} from './shopInteractFx';
import { createWeatherStreetController } from './weatherStreetFx';
import { t } from '../i18n';
import { createComicPatterns, makeSeededRand } from './comic2d/textures';

export function getShopSceneSrc(level: SystemLevelId, period: 'day' | 'night'): string {
  const clamped = Math.max(1, Math.min(12, Math.floor(level)));
  if (clamped <= 1) {
    return `./scenes/shop-${period}.avif`;
  }
  const pad = String(clamped).padStart(2, '0');
  return `./scenes/shop-lv${pad}-${period}.avif`;
}

export interface ShopSceneController {
  sync(state: GameState, moves: ActionOption[], dialogue?: StageDialogueView): void;
  highlight(actionId: string, active: boolean): void;
  triggerInspectFx(kind: 'red_thread' | 'bronze_mirror', isTrap: boolean): void;
  triggerShopActionFx(kind: ShopActionFxKind): void;
  triggerScreenShake(intensity: 'light' | 'heavy'): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

const STAGE_W = 1600;
const STAGE_H = 900;

type CameraPreset =
  | 'day_wide'
  | 'street_front'
  | 'street_back'
  | 'craft_closeup'
  | 'night_board'
  | 'site_wu'
  | 'site_third_lamp'
  | 'site_door'
  | 'site_ledger';

interface CameraView {
  cx: number;
  cy: number;
  zoom: number;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraView> = {
  day_wide: { cx: 800, cy: 410, zoom: 1.0 },
  street_front: { cx: 800, cy: 410, zoom: 1.0 },
  street_back: { cx: 1960, cy: 410, zoom: 1.0 },
  craft_closeup: { cx: 745, cy: 455, zoom: 1.13 },
  night_board: { cx: 810, cy: 405, zoom: 1.02 },
  site_wu: { cx: 745, cy: 406, zoom: 1.04 },
  site_third_lamp: { cx: 882, cy: 398, zoom: 1.04 },
  site_door: { cx: 990, cy: 400, zoom: 1.08 },
  site_ledger: { cx: 740, cy: 438, zoom: 1.1 }
};

type ParallaxPlane = 'back' | 'mid' | 'front';

interface Hotspot2D {
  key: string;
  mode: 'shop' | 'street';
  streetSpot?: StreetSpotKey;
  plane: ParallaxPlane;
  // Stage coordinates (anchor for marker + hit ellipse)
  x: number;
  y: number;
  rx: number;
  ry: number;
  markerY?: number;
  choices: Array<[string, string]>;
  action?: string;
  marker: HTMLButtonElement;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  ox: number;
  oy: number;
}

function createDustMotes(): DustMote[] {
  const rand = makeSeededRand(9187);
  return Array.from({ length: 42 }, () => ({
    x: 120 + rand() * 1360,
    y: 120 + rand() * 520,
    r: 1.2 + rand() * 2.1,
    speed: 6 + rand() * 12,
    phase: rand() * Math.PI * 2,
    ox: 0,
    oy: 0
  }));
}

export function createComic2DScene(
  host: HTMLElement,
  scenePanel: HTMLElement,
  markerLayer: HTMLElement,
  onEerieEvent?: (kind: EerieEventKind) => void,
  onOpenStreet?: () => void,
  onShopPropSfx?: (kind: ShopPropSfxKind) => void,
  onOpenStreetShop?: (shopId: StreetShopId) => void,
  onTalkTick?: (eerie: boolean) => void,
  onShopPropTriggered?: (propId: ShopPropId, clickCount: number, night: boolean) => void
): ShopSceneController | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  host.replaceChildren(canvas);
  host.hidden = false;
  markerLayer.hidden = false;
  scenePanel.dataset.renderer = 'comic2d';

  const patterns = createComicPatterns(ctx);
  const paperPattern = ctx.createPattern(patterns.paperTile, 'repeat');
  const dustMotes = createDustMotes();
  const eerieCtrl = createEerieEventController(onEerieEvent);
  const shopFx = createShopInteractController();
  const weatherStreetFx = createWeatherStreetController();

  const rawTargets: Array<Omit<Hotspot2D, 'marker'>> = [
    {
      key: 'lamp',
      mode: 'shop',
      plane: 'front',
      x: 1365,
      y: 590,
      rx: 68,
      ry: 78,
      markerY: 512,
      choices: [
        ['use-strip', '纸带封平安烛'],
        ['guard', '请阿杰守平安烛'],
        ['peak-trim-lamps', '挑亮平安烛火'],
        ['calm-flame', '定住平安烛火'],
        ['d9-oil-tweezer', '净油备纸镊'],
        ['skill-ward-flame', '借平安烛定神']
      ]
    },
    {
      key: 'doll',
      mode: 'shop',
      plane: 'mid',
      x: 245,
      y: 448,
      rx: 82,
      ry: 128,
      markerY: 368,
      choices: [
        ['seat', '正统安座'],
        ['improvise', '临时安座']
      ]
    },
    {
      key: 'paper',
      mode: 'shop',
      plane: 'front',
      x: 1358,
      y: 382,
      rx: 92,
      ry: 68,
      markerY: 320,
      choices: [
        ['place-horse', '摆正纸马'],
        ['peak-veil-ward', '挂红帐隔目'],
        ['vir-refuse-pill', '拒吞白药'],
        ['vir-cut-echo', '换朱砂提线'],
        ['vir-paper-boat', '改扎乌篷船'],
        ['d7-cover-mirror', '宣纸覆铜镜'],
        ['d8-hide-scissors', '收铁剪入屉'],
        ['d11-pad-paper', '净纸垫陶钵'],
        ['rite-orthodox', '正统仪轨'],
        ['use-ward-doll', '护身替纸人'],
        ['use-talisman', '安神纸符'],
        ['use-paper', '取净纸'],
        ['incense', '点定神香'],
        ['prepare_strip', '裁窄纸带'],
        ['craft_talisman', '折安神符']
      ]
    },
    {
      key: 'door',
      mode: 'shop',
      plane: 'back',
      x: 800,
      y: 430,
      rx: 155,
      ry: 210,
      markerY: 500,
      choices: [
        ['ward-door', '贴镇门纸'],
        ['escort', '送伞出门'],
        ['seal', '封门落闩'],
        ['open_street', '推门外出街巷']
      ]
    },
    {
      key: 'phone',
      mode: 'shop',
      plane: 'front',
      x: 694,
      y: 556,
      rx: 42,
      ry: 32,
      choices: [['quiet-phone', '收起手机']]
    },
    {
      key: 'plaque',
      mode: 'shop',
      plane: 'front',
      x: 796,
      y: 552,
      rx: 46,
      ry: 42,
      choices: [
        ['deliver', '交付交差'],
        ['identify', '指认纸牌']
      ]
    },
    {
      key: 'book',
      mode: 'shop',
      plane: 'front',
      x: 518,
      y: 558,
      rx: 82,
      ry: 44,
      choices: [
        ['audit-ledger', '摊账对簿'],
        ['peak-avert-chair', '掩目不数人'],
        ['vir-five-star', '勾五星好评'],
        ['vir-rule-bet', '拆穿谎牌'],
        ['vir-counter-bluff', '反将一军'],
        ['vir-listen-elegy', '静听终曲'],
        ['d12-mute-knot', '扣指守默'],
        ['d14-verify-tally', '核清旧竹筹'],
        ['go', '赴约']
      ]
    },
    // ===== 前街 · 骑楼市集建筑热点（签牌精准锚定于各铺子门口，点击推门与老板交谈）=====
    {
      key: 'street_grocery',
      mode: 'street',
      streetSpot: 'grocery',
      plane: 'mid',
      x: 260,
      y: 590,
      rx: 168,
      ry: 165,
      markerY: 622,
      choices: [['open_street_shop:grocery', '镇集杂货铺 · 周掌柜']]
    },
    {
      key: 'street_clinic',
      mode: 'street',
      streetSpot: 'clinic',
      plane: 'mid',
      x: 562,
      y: 590,
      rx: 174,
      ry: 165,
      markerY: 622,
      choices: [['open_street_shop:clinic', '林氏诊所 · 林医生']]
    },
    {
      key: 'street_tailor',
      mode: 'street',
      streetSpot: 'tailor',
      plane: 'mid',
      x: 1000,
      y: 590,
      rx: 174,
      ry: 165,
      markerY: 622,
      choices: [['open_street_shop:tailor', '柳记裁缝铺 · 柳裁缝']]
    },
    {
      key: 'street_nav_back',
      mode: 'street',
      plane: 'mid',
      x: 1313,
      y: 560,
      rx: 92,
      ry: 155,
      markerY: 590,
      choices: [['street_go_back', '往深街旧坊 ›']]
    },
    {
      key: 'street_incense',
      mode: 'street',
      plane: 'mid',
      x: 1533,
      y: 590,
      rx: 88,
      ry: 145,
      markerY: 622,
      choices: [['open_street_shop:incense', '对门香火店 · 王老三']]
    },
    // ===== 深街 · 民俗旧坊建筑热点（签牌精准锚定于各铺子门口，cx=1960）=====
    {
      key: 'street_nav_front',
      mode: 'street',
      plane: 'mid',
      x: 1227,
      y: 550,
      rx: 88,
      ry: 155,
      markerY: 580,
      choices: [['street_go_front', '‹ 折返前街']]
    },
    {
      key: 'street_teahouse',
      mode: 'street',
      streetSpot: 'teahouse',
      plane: 'mid',
      x: 1544,
      y: 590,
      rx: 170,
      ry: 165,
      markerY: 622,
      choices: [['open_street_shop:teahouse', '德昌茶楼 · 老板娘']]
    },
    {
      key: 'street_bookstore',
      mode: 'street',
      streetSpot: 'bookstore',
      plane: 'mid',
      x: 1883,
      y: 590,
      rx: 164,
      ry: 165,
      markerY: 622,
      choices: [['open_street_shop:bookstore', '墨香书肆 · 老学究']]
    },
    {
      key: 'street_shrine',
      mode: 'street',
      streetSpot: 'shrine',
      plane: 'mid',
      x: 2221,
      y: 560,
      rx: 168,
      ry: 165,
      markerY: 585,
      choices: [['open_street_shop:shrine', '城隍香火堂 · 上香']]
    },
    {
      key: 'street_alley',
      mode: 'street',
      streetSpot: 'alley',
      plane: 'mid',
      x: 2511,
      y: 575,
      rx: 130,
      ry: 160,
      markerY: 605,
      choices: [['open_street_shop:alley', '老槐巷口 · 阿杰']]
    }
  ];

  function perform(action?: string) {
    if (!action) return;
    const fxKind = actionIdToShopFx(action);
    if (fxKind && gameState) {
      shopFx.triggerActionFx(fxKind, width, height, isNightPhase(gameState.phase));
    }
    if (action === 'open_street') {
      onOpenStreet?.();
      return;
    }
    if (action.startsWith('open_street_shop:')) {
      const shopId = action.slice('open_street_shop:'.length) as StreetShopId;
      weatherStreetFx.triggerStreetEnterFx(shopId);
      onOpenStreetShop?.(shopId);
      return;
    }
    const button = document.querySelector<HTMLButtonElement>(`#actions button[data-action="${action}"]`);
    if (button && !button.disabled) button.click();
  }

  let hoveredCanvasKey: string | null = null;

  function actionToStreetSpot(action?: string): StreetSpotKey | null {
    if (!action) return null;
    if (action === 'enter_shop_grocery' || action === 'supply_small' || action === 'supply_large') return 'grocery';
    if (action === 'enter_shop_clinic' || action === 'supply_lin_clean') return 'clinic';
    if (action === 'enter_shop_tailor' || action === 'inquire_liu' || action === 'prepare_strip' || action === 'craft_talisman') return 'tailor';
    if (action === 'enter_shop_teahouse' || action === 'explore_teahouse') return 'teahouse';
    if (action === 'enter_shop_bookstore' || action === 'explore_bookstore') return 'bookstore';
    if (action === 'enter_shop_shrine' || action === 'explore_shrine') return 'shrine';
    if (action === 'enter_shop_alley' || action === 'calm_rumor' || action === 'explore_alley') return 'alley';
    return null;
  }

  function actionToStreetShopId(action?: string): StreetShopId | null {
    if (!action) return null;
    if (action.startsWith('open_street_shop:')) return action.slice('open_street_shop:'.length) as StreetShopId;
    if (action.startsWith('enter_shop_')) return action.slice('enter_shop_'.length) as StreetShopId;
    if (action === 'supply_small' || action === 'supply_large') return 'grocery';
    if (action === 'supply_lin_clean') return 'clinic';
    if (action === 'inquire_liu' || action === 'prepare_strip' || action === 'craft_talisman') return 'tailor';
    if (action === 'incense_dirty_supply' || action === 'incense_shift_heat') return 'incense';
    if (action === 'explore_teahouse') return 'teahouse';
    if (action === 'explore_bookstore') return 'bookstore';
    if (action === 'explore_shrine') return 'shrine';
    if (action === 'calm_rumor' || action === 'explore_alley') return 'alley';
    return null;
  }

const RESIDENT_CHAR_IDS = new Set(['liu_tailor', 'helper_xiaoshuan', 'paper_boy']);

  function actionToShopProp(action?: string): ShopPropId | null {
    if (!action) return null;
    if (action === 'craft_talisman') return 'paper_horse';
    if (action.startsWith('craft_') || action === 'deliver' || action === 'identify' || action === 'audit-ledger') {
      return 'counter_wood';
    }
    if (
      action === 'night' ||
      action === 'open_street' ||
      action === 'ward-door' ||
      action === 'seal' ||
      action === 'escort' ||
      action === 'settle_plan_rest'
    ) {
      return 'doorway';
    }
    if (action === 'incense' || action === 'use-talisman' || action === 'settle_clean_shop') return 'incense_burner';
    if (
      action === 'use-strip' ||
      action === 'guard' ||
      action === 'peak-trim-lamps' ||
      action === 'calm-flame' ||
      action === 'skill-ward-flame' ||
      action === 'settle_hire_helper' ||
      action === 'settle_calm_helper'
    ) {
      return 'candle_lamp';
    }
    if (action === 'settle_wash_handle' || action === 'settle_use_card_chen') return 'lintel_bells';
    if (action === 'seat' || action === 'improvise' || action === 'use-ward-doll') return 'paper_doll';
    if (
      action === 'place-horse' ||
      action === 'use-paper' ||
      action === 'prepare_strip' ||
      action === 'craft_talisman' ||
      action === 'settle_tidy_free'
    ) {
      return 'paper_horse';
    }
    return null;
  }

  const targets: Hotspot2D[] = [];
  function findActiveTargetForProp(propId: ShopPropId): Hotspot2D | null {
    for (const t of targets) {
      if (t.mode === 'shop' && t.action && hotspotKeyToProp(t.key) === propId) {
        return t;
      }
    }
    return null;
  }

  function linkAction(action: string | undefined, isOn: boolean) {
    if (!action) return;
    const spot = actionToStreetSpot(action);
    const streetShopId = actionToStreetShopId(action);
    document
      .querySelectorAll(`#actions button[data-action="${action}"]`)
      .forEach((btn) => btn.classList.toggle('linked', isOn));
    let matchedProp: ShopPropId | null = null;
    for (const t of targets) {
      const matched = t.action === action || Boolean(spot && t.streetSpot === spot && t.action);
      if (matched) {
        t.marker.classList.toggle('linked', isOn);
        if (t.mode === 'shop') {
          matchedProp = hotspotKeyToProp(t.key);
        }
      }
    }
    if (isOn) {
      shopFx.setLinkedProp(matchedProp ?? actionToShopProp(action));
      weatherStreetFx.setHoveredStreetShop(streetShopId);
    } else {
      shopFx.setLinkedProp(null);
      weatherStreetFx.setHoveredStreetShop(null);
    }
  }

  markerLayer.replaceChildren();
  for (const raw of rawTargets) {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'hotspot';
    marker.hidden = true;
    const target: Hotspot2D = { ...raw, marker };
    marker.addEventListener('click', () => {
      hidePropHoverBadge();
      perform(target.action);
    });
    marker.addEventListener('pointerenter', () => {
      hidePropHoverBadge();
      linkAction(target.action, true);
    });
    marker.addEventListener('pointerleave', () => linkAction(target.action, false));
    marker.addEventListener('focus', () => {
      hidePropHoverBadge();
      linkAction(target.action, true);
    });
    marker.addEventListener('blur', () => linkAction(target.action, false));
    markerLayer.append(marker);
    targets.push(target);
  }

  // 店铺实景物件交互浮签（悬停微标 + 点击轻语）
  const propHoverBadgeEl = document.createElement('div');
  propHoverBadgeEl.className = 'shop-prop-hint';
  propHoverBadgeEl.hidden = true;
  propHoverBadgeEl.setAttribute('aria-hidden', 'true');

  const propWhisperEl = document.createElement('aside');
  propWhisperEl.className = 'shop-prop-whisper';
  propWhisperEl.hidden = true;
  propWhisperEl.setAttribute('role', 'status');
  propWhisperEl.setAttribute('aria-live', 'polite');

  markerLayer.append(propHoverBadgeEl, propWhisperEl);
  let propWhisperTimer = 0;
  let lastHoverBadgeKey = '';

  function hidePropHoverBadge() {
    if (!propHoverBadgeEl.hidden) {
      propHoverBadgeEl.hidden = true;
      lastHoverBadgeKey = '';
    }
  }

  function showPropHoverBadge(label: string, sx: number, sy: number) {
    const padX = 76;
    const topSafe = layoutCache.topSafeHotspot + 6;
    const botSafe = Math.max(topSafe + 32, layoutCache.deckTop - 32);
    const px = Math.round(Math.max(padX, Math.min(width - padX, sx)));
    const py = Math.round(Math.max(topSafe, Math.min(botSafe, sy)));
    const key = `${label}|${px}|${py}`;
    if (key === lastHoverBadgeKey && !propHoverBadgeEl.hidden) return;
    lastHoverBadgeKey = key;
    if (propHoverBadgeEl.textContent !== label) propHoverBadgeEl.textContent = label;
    propHoverBadgeEl.style.left = `${px}px`;
    propHoverBadgeEl.style.top = `${py}px`;
    propHoverBadgeEl.hidden = false;
  }

  function showPropWhisper(title: string, whisper: string, eerie: boolean, sx: number, sy: number) {
    window.clearTimeout(propWhisperTimer);
    const padX = 148;
    const topSafe = layoutCache.topSafeHotspot + 24;
    const botSafe = Math.max(topSafe + 60, layoutCache.deckTop - 52);
    const px = Math.round(Math.max(padX, Math.min(width - padX, sx)));
    const py = Math.round(Math.max(topSafe, Math.min(botSafe, sy)));
    propWhisperEl.classList.toggle('eerie', eerie);
    propWhisperEl.innerHTML = `<span class="spw-head"><i class="spw-dot" aria-hidden="true"></i><strong>${title}</strong></span><p class="spw-text"></p>`;
    const textEl = propWhisperEl.querySelector<HTMLElement>('.spw-text');
    if (textEl) textEl.textContent = whisper;
    propWhisperEl.style.left = `${px}px`;
    propWhisperEl.style.top = `${py}px`;
    propWhisperEl.hidden = false;
    propWhisperEl.classList.remove('pop');
    void propWhisperEl.offsetWidth;
    propWhisperEl.classList.add('pop');
    propWhisperTimer = window.setTimeout(() => {
      propWhisperEl.hidden = true;
    }, 2800);
  }

  let gameState: GameState | null = null;
  let cachedWeather = getWeatherEffect(1);
  let overlayDirty = true;
  let pendingTypewriter: { line: string; eerie: boolean } | null = null;
  let currentDialogue: StageDialogueView | undefined;
  let lastBubbleSignature = '';
  let lastBubblePosKey = '';
  let width = 0;
  let height = 0;
  let dpr = 1;
  let narrow = false;
  let lastTime = 0;
  let active = true;
  let pausedByModal = false;
  let frame = 0;
  let currentPreset: CameraPreset = 'day_wide';

  const deckEl = document.querySelector<HTMLElement>('.control-deck');
  const hudTopEl = document.querySelector<HTMLElement>('.hud-top');
  const encounterBoxEl = document.getElementById('encounter-hud');
  const guestTagEl = document.getElementById('guest-tag') as HTMLElement | null;
  const stageHeroEl = document.getElementById('stage-hero') as HTMLElement | null;
  const stageHeroImgEl = document.getElementById('stage-hero-img') as HTMLImageElement | null;
  const sceneBackdropEl = document.getElementById('scene-backdrop') as HTMLElement | null;
  const sceneBgDayEl = document.getElementById('scene-bg-day') as HTMLImageElement | null;
  const sceneBgNightEl = document.getElementById('scene-bg-night') as HTMLImageElement | null;
  const sceneBgStreetEl = document.getElementById('scene-bg-street') as HTMLImageElement | null;
  const sceneBgStreetBackEl = document.getElementById('scene-bg-street-back') as HTMLImageElement | null;
  const transitionVeilEl = document.getElementById('scene-transition-veil') as HTMLElement | null;
  const transitionSealEl = document.getElementById('stv-seal') as HTMLElement | null;
  const transitionTitleEl = document.getElementById('stv-title') as HTMLElement | null;
  let lastBackdropZone: 'shop_day' | 'shop_night' | 'street_front' | 'street_back' | null = null;
  let lastShopLevel: SystemLevelId | null = null;
  const preloadedShopLevels = new Set<number>([1]);
  let transitionTimer = 0;
  const inspectFxEl = document.getElementById('inspect-fx-overlay') as HTMLElement | null;
  const dialogueDockEl = document.getElementById('dialogue-dock') as HTMLElement | null;
  const bubbleEl = document.getElementById('speech-bubble') as HTMLElement | null;
  const sbSpeakerEl = document.getElementById('sb-speaker') as HTMLElement | null;
  const sbPeepholeEl = document.getElementById('sb-peephole') as HTMLElement | null;
  const sbProgressEl = document.getElementById('sb-progress') as HTMLElement | null;
  const sbCueEl = document.getElementById('sb-cue') as HTMLElement | null;
  const sbLineEl = document.getElementById('sb-line') as HTMLElement | null;
  const sbFootEl = document.getElementById('sb-foot') as HTMLElement | null;
  let sbPlayerLineEl: HTMLElement | null = null;
  if (bubbleEl && sbLineEl) {
    sbPlayerLineEl = document.createElement('p');
    sbPlayerLineEl.className = 'sb-player-line';
    sbPlayerLineEl.hidden = true;
    bubbleEl.insertBefore(sbPlayerLineEl, sbLineEl);
  }
  let hasPeepholeObs = false;
  let lastHeroSrc = '';
  let lastHeroOrderKey = '';
  let heroEntranceStyle: HeroEntranceStyle = 'warm_step';
  let heroEntranceStartedAt = 0;
  let heroEntranceDurSec = 1.35;
  let heroReactTimer = 0;
  let screenShakeTimer = 0;
  let typewriterTimer = 0;
  let typewriterFullRaw = '';
  let typewriterActive = false;
  let inspectFxTimer = 0;

  // 缓存 HUD / 底部操作台 / 气泡与头顶名牌尺寸，避免 60fps 主循环中每帧触发布局重排（Forced Reflow）
  const layoutCache = {
    deckTop: 640,
    topSafeHotspot: 96,
    topSafeBubble: 118,
    bubbleW: 410,
    bubbleH: 176,
    tagW: 210,
    tagH: 52
  };

  function measureLayout() {
    const hostRect = host.getBoundingClientRect();
    if (hostRect.width < 1 || hostRect.height < 1) return;
    layoutCache.deckTop = deckEl ? deckEl.getBoundingClientRect().top - hostRect.top : height - 180;
    layoutCache.topSafeHotspot =
      encounterBoxEl && !encounterBoxEl.hidden
        ? Math.max(96, encounterBoxEl.getBoundingClientRect().bottom - hostRect.top + 18)
        : 92;
    layoutCache.topSafeBubble = hudTopEl
      ? Math.max(106, hudTopEl.getBoundingClientRect().bottom - hostRect.top + 8)
      : 112;
    if (bubbleEl && !bubbleEl.hidden) {
      const bw = bubbleEl.offsetWidth;
      const bh = bubbleEl.offsetHeight;
      if (bw > 0) layoutCache.bubbleW = bw;
      if (bh > 0) layoutCache.bubbleH = bh;
    }
    if (guestTagEl && !guestTagEl.hidden) {
      const tw = guestTagEl.offsetWidth;
      const th = guestTagEl.offsetHeight;
      if (tw > 0) layoutCache.tagW = tw;
      if (th > 0) layoutCache.tagH = th;
    }
  }

  function renderRichBubbleLine(target: HTMLElement, raw: string) {
    target.replaceChildren();
    const parts = raw.split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const em = document.createElement('em');
        em.textContent = part.slice(2, -2);
        target.append(em);
      } else {
        target.append(document.createTextNode(part));
      }
    }
  }

  function stopTypewriter(revealFull = false) {
    window.clearInterval(typewriterTimer);
    typewriterTimer = 0;
    if (revealFull && typewriterActive && sbLineEl) {
      renderRichBubbleLine(sbLineEl, typewriterFullRaw);
    }
    typewriterActive = false;
    sbLineEl?.classList.remove('is-typing');
  }

  function startTypewriterLine(target: HTMLElement, raw: string, eerie = false) {
    stopTypewriter(false);
    typewriterFullRaw = raw;
    if (reducedMotion.matches) {
      renderRichBubbleLine(target, raw);
      return;
    }

    // 预解析富文本片段为逐字单元，确保 **强调重点** 流畅逐字浮现
    const segments: Array<{ text: string; em: boolean }> = [];
    for (const part of raw.split(/(\*\*[^*]+\*\*)/g)) {
      if (!part) continue;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        segments.push({ text: part.slice(2, -2), em: true });
      } else {
        segments.push({ text: part, em: false });
      }
    }
    const totalChars = segments.reduce((sum, s) => sum + Array.from(s.text).length, 0);
    if (totalChars <= 4) {
      renderRichBubbleLine(target, raw);
      return;
    }

    let shown = 0;
    let tickStep = 0;
    typewriterActive = true;
    target.classList.add('is-typing');
    const paint = (limit: number) => {
      target.replaceChildren();
      let rem = limit;
      for (const seg of segments) {
        if (rem <= 0) break;
        const chars = Array.from(seg.text);
        const slice = chars.slice(0, rem).join('');
        rem -= slice.length;
        if (seg.em) {
          const em = document.createElement('em');
          em.textContent = slice;
          target.append(em);
        } else {
          target.append(document.createTextNode(slice));
        }
      }
    };
    paint(2);
    onTalkTick?.(eerie);
    shown = 2;
    typewriterTimer = window.setInterval(() => {
      shown += 2;
      tickStep += 1;
      if (shown >= totalChars) {
        stopTypewriter(true);
      } else {
        paint(shown);
        if (tickStep % 4 === 0) onTalkTick?.(eerie);
      }
    }, 24);
  }

  function triggerHeroReaction(mood: DialogueMood = 'warm') {
    if (!stageHeroEl || stageHeroEl.hidden || reducedMotion.matches) return;
    window.clearTimeout(heroReactTimer);
    stageHeroEl.dataset.react = mood;
    stageHeroEl.classList.remove('reacting');
    void stageHeroEl.offsetWidth;
    stageHeroEl.classList.add('reacting');
    heroReactTimer = window.setTimeout(() => {
      stageHeroEl.classList.remove('reacting');
    }, 560);
    // 人物回应时的细微氛围粒子涟漪
    const nightNow = Boolean(gameState && isNightPhase(gameState.phase));
    shopFx.triggerTapRipple(width * 0.5, height * 0.44, mood === 'eerie' || nightNow);
  }

  const onBubbleClick = () => {
    if (typewriterActive) {
      stopTypewriter(true);
      return;
    }
    if (!currentDialogue || currentDialogue.finished) return;
    const advBtn = document.querySelector<HTMLButtonElement>(
      '#actions button[data-action="advance_dialogue"], #actions button[data-action="advance_night_dialogue"]'
    );
    if (advBtn && !advBtn.disabled) advBtn.click();
  };
  bubbleEl?.addEventListener('click', onBubbleClick);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cam: CameraView = { cx: 800, cy: 410, zoom: 1.0 };
  const pan = { x: 0, y: 0 };
  const panSmooth = { x: 0, y: 0 };
  const cursorNorm = { x: 0, y: 0 };

  let darkness = 0;
  let opening = 1;
  let posture = 0;

  let guestEnterT = 1;
  let guestEnterDuration = 1.65;
  let guestEntranceId: GuestEntranceId | null = null;
  let guestBubbleRevealed = false;
  let lastGuestKey: string | null = null;

  function pickCameraPreset(state: GameState): CameraPreset {
    if (state.phase === 'day') {
      if (state.dayTab === 'street') {
        return state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && state.streetZone === 'back'
          ? 'street_back'
          : 'street_front';
      }
      if (state.dayTab === 'orders' && state.selectedOrderId) return 'craft_closeup';
      return 'day_wide';
    }
    if (state.phase === 'board') {
      if (state.selectedNightOrderId) return 'site_wu';
      return state.day === 3 ? 'site_third_lamp' : 'night_board';
    }
    if (state.phase === 'site') {
      if (state.day === 2) return 'site_wu';
      if (state.day === 3) return 'site_third_lamp';
      if (state.day === 4) return 'site_door';
      return 'site_ledger';
    }
    return state.day === 3 && isNightPhase(state.phase) ? 'site_third_lamp' : 'night_board';
  }

  /** Computes current stage-to-screen transform metrics */
  function getStageTransform() {
    const baseScale = Math.max(width / STAGE_W, height / STAGE_H);
    const narrowComp = narrow ? 0.92 : 1.0;
    const scale = baseScale * cam.zoom * narrowComp;
    // Shift camera slightly upward so the bottom control deck never hides counter props
    const screenFocusY = height * (narrow ? 0.41 : 0.45);
    const screenFocusX = width * 0.5;
    return { scale, screenFocusX, screenFocusY };
  }

  function stageToScreen(sx: number, sy: number, _plane: ParallaxPlane): [number, number] {
    const { scale, screenFocusX, screenFocusY } = getStageTransform();
    // 背景场景底图为静态手绘构图，热点签牌与点击区域必须死死锚定在建筑实景位置，不再随鼠标视差漂移
    const px = sx - cam.cx;
    const py = sy - cam.cy;
    return [screenFocusX + px * scale, screenFocusY + py * scale];
  }

  function hitTestTargetLocal(mx: number, my: number): Hotspot2D | null {
    const { scale } = getStageTransform();

    // Check foreground targets first
    const order: ParallaxPlane[] = ['front', 'mid', 'back'];
    for (const plane of order) {
      for (const target of targets) {
        if (!target.action || target.plane !== plane) continue;
        const [sx, sy] = stageToScreen(target.x, target.y, target.plane);
        const dx = (mx - sx) / (target.rx * scale);
        const dy = (my - sy) / (target.ry * scale);
        if (dx * dx + dy * dy <= 1.05) return target;
      }
    }
    return null;
  }

  function resize() {
    const newW = Math.max(1, host.clientWidth);
    const newH = Math.max(1, host.clientHeight);
    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (newW !== width || newH !== height || nextDpr !== dpr) {
      width = newW;
      height = newH;
      narrow = width < 741;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      overlayDirty = true;
    }
    measureLayout();
    if (gameState) renderFrame(performance.now());
  }

  const onPointerMove = (event: PointerEvent) => {
    if (width < 1 || height < 1) return;
    if (event.pointerType !== 'mouse') return;
    const bounds = host.getBoundingClientRect();
    const mx = event.clientX - bounds.left;
    const my = event.clientY - bounds.top;
    const nx = (mx / width - 0.5) * 2;
    const ny = (my / height - 0.5) * 2;
    cursorNorm.x = Math.max(-1, Math.min(1, nx));
    cursorNorm.y = Math.max(-1, Math.min(1, ny));
    pan.x = 0;
    pan.y = 0;
    const nightNow = Boolean(gameState && isNightPhase(gameState.phase));
    const inStreetNow = Boolean(gameState && !nightNow && gameState.phase === 'day' && gameState.dayTab === 'street');
    let hit = hitTestTargetLocal(mx, my);
    let propHit = !hit && !inStreetNow ? shopFx.hitTestProp(event.clientX, event.clientY, bounds, width, height) : null;
    if (!hit && propHit) {
      const owningTarget = findActiveTargetForProp(propHit.id);
      if (owningTarget) {
        hit = owningTarget;
        propHit = null;
      }
    }

    const nextKey = hit?.key ?? null;
    if (nextKey !== hoveredCanvasKey) {
      if (hoveredCanvasKey) {
        const prev = targets.find((t) => t.key === hoveredCanvasKey);
        linkAction(prev?.action, false);
      }
      hoveredCanvasKey = nextKey;
      if (hit) linkAction(hit.action, true);
    }

    const shopLevelNow = (lastShopLevel ?? 1) as SystemLevelId;
    const hoverInfo = shopFx.updatePointer(mx, my, propHit, width, height, gameState, nightNow, shopLevelNow);

    if (hit) {
      host.style.cursor = 'pointer';
      hidePropHoverBadge();
    } else if (hoverInfo) {
      host.style.cursor = 'pointer';
      const heroBlockingCenter =
        Boolean(stageHeroEl && !stageHeroEl.hidden) &&
        (hoverInfo.propId === 'doorway' || hoverInfo.propId === 'counter_wood');
      if (heroBlockingCenter) {
        hidePropHoverBadge();
      } else {
        showPropHoverBadge(hoverInfo.label, hoverInfo.screenX, hoverInfo.screenY);
      }
    } else {
      host.style.cursor = '';
      hidePropHoverBadge();
    }
  };

  const onPointerLeave = () => {
    pan.x = 0;
    pan.y = 0;
    cursorNorm.x = 0;
    cursorNorm.y = 0;
    shopFx.clearPointer();
    weatherStreetFx.setHoveredStreetShop(null);
    hidePropHoverBadge();
    if (hoveredCanvasKey) {
      const prev = targets.find((t) => t.key === hoveredCanvasKey);
      linkAction(prev?.action, false);
      hoveredCanvasKey = null;
      host.style.cursor = '';
    }
  };

  const onClick = (event: MouseEvent) => {
    const bounds = host.getBoundingClientRect();
    const mx = event.clientX - bounds.left;
    const my = event.clientY - bounds.top;
    const hit = hitTestTargetLocal(mx, my);
    if (hit?.action) {
      hidePropHoverBadge();
      perform(hit.action);
      return;
    }
    if (!gameState) return;
    const nightNow = isNightPhase(gameState.phase);
    const inStreetNow = !nightNow && gameState.phase === 'day' && gameState.dayTab === 'street';

    if (!inStreetNow) {
      const propHit = shopFx.hitTestProp(event.clientX, event.clientY, bounds, width, height);
      if (propHit) {
        const owningTarget = findActiveTargetForProp(propHit.id);
        if (owningTarget?.action) {
          hidePropHoverBadge();
          perform(owningTarget.action);
          return;
        }
      }
      const heroBlockingCenter =
        Boolean(stageHeroEl && !stageHeroEl.hidden) &&
        Boolean(propHit && (propHit.id === 'doorway' || propHit.id === 'counter_wood'));
      if (propHit && !heroBlockingCenter) {
        const shopLevelNow = (lastShopLevel ?? 1) as SystemLevelId;
        const res = shopFx.triggerPropFx(propHit.id, mx, my, width, height, gameState, nightNow, shopLevelNow);
        onShopPropSfx?.(res.sfx);
        onShopPropTriggered?.(res.propId, res.clickCount, nightNow);
        hidePropHoverBadge();
        showPropWhisper(res.title, res.whisper, res.eerie, res.screenX, res.screenY);
        if (reducedMotion.matches) renderFrame(performance.now());
        return;
      }
    }

    // 空处轻点：柔和水墨青雾涟漪与微尘惊起
    if (!reducedMotion.matches) {
      shopFx.triggerTapRipple(mx, my, nightNow);
    }
  };

  host.addEventListener('pointermove', onPointerMove);
  host.addEventListener('pointerleave', onPointerLeave);
  host.addEventListener('click', onClick);

  function updateHotspots() {
    const visible: Array<[number, number]> = [];
    const deckTop = layoutCache.deckTop;
    const topSafe = layoutCache.topSafeHotspot;

    for (const target of targets) {
      if (!target.action) {
        if (!target.marker.hidden) target.marker.hidden = true;
        continue;
      }
      const anchorX = target.x;
      const anchorY = target.markerY !== undefined ? target.markerY : target.y - target.ry * 0.42;
      const [x, rawY] = stageToScreen(anchorX, anchorY, target.plane);
      const y = target.mode === 'street' ? Math.min(rawY, deckTop - 28) : rawY;
      if (x < 0 || x > width || y < topSafe || y > deckTop - 22) {
        if (!target.marker.hidden) target.marker.hidden = true;
        continue;
      }
      const labelLen = (target.marker.textContent ?? '').trim().length;
      const padX = Math.max(66, Math.min(144, labelLen * 8 + 28));
      const px = Math.max(padX, Math.min(width - padX, x));
      let py = y;
      while (visible.some(([lx, ly]) => Math.abs(lx - px) < 112 && Math.abs(ly - py) < 38) && py > topSafe + 38) {
        py -= 40;
      }
      const rx = Math.round(px);
      const ry = Math.round(py);
      const posKey = `${rx},${ry}`;
      if (target.marker.dataset.pos !== posKey) {
        target.marker.dataset.pos = posKey;
        target.marker.style.left = `${rx}px`;
        target.marker.style.top = `${ry}px`;
      }
      if (target.marker.hidden) target.marker.hidden = false;
      visible.push([px, py]);
    }
  }

  function getBackdropElForZone(
    zone: 'shop_day' | 'shop_night' | 'street_front' | 'street_back'
  ): HTMLImageElement | null {
    if (zone === 'shop_day') return sceneBgDayEl;
    if (zone === 'shop_night') return sceneBgNightEl;
    if (zone === 'street_back') return sceneBgStreetBackEl;
    return sceneBgStreetEl;
  }

  function clearLeavingBackdrops() {
    sceneBgDayEl?.classList.remove('leaving');
    sceneBgNightEl?.classList.remove('leaving');
    sceneBgStreetEl?.classList.remove('leaving');
    sceneBgStreetBackEl?.classList.remove('leaving');
    scenePanel.classList.remove('is-door-out-transition');
  }

  function playSceneTransition(
    fromZone: 'shop_day' | 'shop_night' | 'street_front' | 'street_back',
    toZone: 'shop_day' | 'shop_night' | 'street_front' | 'street_back'
  ) {
    let dir: 'slide-left' | 'slide-right' | 'door-out' | 'door-in' | 'dusk' | 'dawn' = 'door-in';
    let seal = t('scene.veil.shopSeal');
    let title = t('scene.veil.shopTitle');
    if (fromZone === 'street_front' && toZone === 'street_back') {
      dir = 'slide-left';
      seal = t('scene.veil.backSeal');
      title = t('scene.veil.backTitle');
    } else if (fromZone === 'street_back' && toZone === 'street_front') {
      dir = 'slide-right';
      seal = t('scene.veil.frontSeal');
      title = t('scene.veil.frontTitle');
    } else if (toZone === 'street_front') {
      dir = 'door-out';
      seal = t('scene.veil.streetSeal');
      title = t('scene.veil.frontTitle');
    } else if (toZone === 'street_back') {
      dir = 'door-out';
      seal = t('scene.veil.backSeal');
      title = t('scene.veil.backTitle');
    } else if (toZone === 'shop_night') {
      dir = 'dusk';
      seal = t('scene.veil.nightSeal');
      title = t('scene.veil.nightTitle');
    } else if (fromZone === 'shop_night' && toZone === 'shop_day') {
      dir = 'dawn';
      seal = t('scene.veil.dawnSeal');
      title = t('scene.veil.dawnTitle');
    } else {
      dir = 'door-in';
      seal = t('scene.veil.shopSeal');
      title = t('scene.veil.shopTitle');
    }

    clearLeavingBackdrops();
    const fromEl = getBackdropElForZone(fromZone);
    if (sceneBackdropEl) {
      sceneBackdropEl.dataset.transition = dir;
    }
    if (dir === 'door-out' && !reducedMotion.matches) {
      fromEl?.classList.add('leaving');
      scenePanel.classList.add('is-door-out-transition');
    }
    if (!transitionVeilEl || reducedMotion.matches) return;
    if (transitionSealEl) transitionSealEl.textContent = seal;
    if (transitionTitleEl) transitionTitleEl.textContent = title;
    window.clearTimeout(transitionTimer);
    transitionVeilEl.dataset.dir = dir;
    transitionVeilEl.classList.remove('playing');
    void transitionVeilEl.offsetWidth;
    transitionVeilEl.classList.add('playing');
    const clearMs = dir === 'door-out' ? 1160 : 900;
    transitionTimer = window.setTimeout(() => {
      transitionVeilEl.classList.remove('playing');
      clearLeavingBackdrops();
    }, clearMs);
  }

  function playShopUpgradeTransition(seal: string, facadeTitle: string) {
    if (!transitionVeilEl || reducedMotion.matches) return;
    clearLeavingBackdrops();
    if (transitionSealEl) transitionSealEl.textContent = seal;
    if (transitionTitleEl) transitionTitleEl.textContent = t('scene.veil.upgradeTitle', { title: facadeTitle });
    window.clearTimeout(transitionTimer);
    transitionVeilEl.dataset.dir = 'dawn';
    transitionVeilEl.classList.remove('playing');
    void transitionVeilEl.offsetWidth;
    transitionVeilEl.classList.add('playing');
    transitionTimer = window.setTimeout(() => {
      transitionVeilEl.classList.remove('playing');
      clearLeavingBackdrops();
    }, 960);
  }

  function preloadShopLevelImages(level: number) {
    if (level < 2 || level > 12 || preloadedShopLevels.has(level)) return;
    preloadedShopLevels.add(level);
    const onErr = () => {
      preloadedShopLevels.delete(level);
    };
    const dayImg = new Image();
    dayImg.onerror = onErr;
    dayImg.src = getShopSceneSrc(level as SystemLevelId, 'day');
    const nightImg = new Image();
    nightImg.onerror = onErr;
    nightImg.src = getShopSceneSrc(level as SystemLevelId, 'night');
  }

  function hydrateDeferredImg(img: HTMLImageElement | null, fallbackSrc?: string) {
    if (!img) return;
    const targetSrc = fallbackSrc ?? img.dataset.src;
    if (targetSrc && img.getAttribute('src') !== targetSrc) {
      img.setAttribute('src', targetSrc);
    }
  }

  function syncBackdropLayer(state: GameState, night: boolean) {
    const sysLv = computeSystemLevel(state);
    const daySrc = getShopSceneSrc(sysLv.level, 'day');
    const nightSrc = getShopSceneSrc(sysLv.level, 'night');
    scenePanel.dataset.shopLevel = String(sysLv.level);
    if (sysLv.nextDef) {
      preloadShopLevelImages(sysLv.nextDef.level);
    }

    const inStreet = !night && state.phase === 'day' && state.dayTab === 'street';
    const inStreetBack =
      inStreet && state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && state.streetZone === 'back';
    const nextZone: 'shop_day' | 'shop_night' | 'street_front' | 'street_back' = inStreetBack
      ? 'street_back'
      : inStreet
        ? 'street_front'
        : night
          ? 'shop_night'
          : 'shop_day';

    // Hydrate only the active (or leaving) backdrop image so off-screen scenes do not block first paint
    if (nextZone === 'shop_day' || lastBackdropZone === 'shop_day') {
      hydrateDeferredImg(sceneBgDayEl, daySrc);
    }
    if (nextZone === 'shop_night' || lastBackdropZone === 'shop_night') {
      hydrateDeferredImg(sceneBgNightEl, nightSrc);
    }
    if (nextZone === 'street_front' || lastBackdropZone === 'street_front') {
      hydrateDeferredImg(sceneBgStreetEl);
    }
    if (nextZone === 'street_back' || lastBackdropZone === 'street_back') {
      hydrateDeferredImg(sceneBgStreetBackEl);
    }

    const zoneChanged = Boolean(lastBackdropZone && lastBackdropZone !== nextZone);
    if (zoneChanged && lastBackdropZone) {
      playSceneTransition(lastBackdropZone, nextZone);
      const nextPreset = pickCameraPreset(state);
      const goal = CAMERA_PRESETS[nextPreset];
      cam.cx = goal.cx;
      cam.cy = goal.cy;
      cam.zoom = goal.zoom;
    } else if (
      lastShopLevel !== null &&
      sysLv.level > lastShopLevel &&
      (nextZone === 'shop_day' || nextZone === 'shop_night')
    ) {
      playShopUpgradeTransition(sysLv.seal, sysLv.facadeTitle);
      shopFx.triggerActionFx('upgrade', width, height, night);
    }
    lastShopLevel = sysLv.level;
    lastBackdropZone = nextZone;

    sceneBgDayEl?.classList.toggle('active', nextZone === 'shop_day');
    sceneBgNightEl?.classList.toggle('active', nextZone === 'shop_night');
    sceneBgStreetEl?.classList.toggle('active', nextZone === 'street_front');
    sceneBgStreetBackEl?.classList.toggle('active', nextZone === 'street_back');
  }

  function syncHeroPortrait(state: GameState, night: boolean): boolean {
    if (!stageHeroEl || !stageHeroImgEl) return false;
    const inStreet = !night && state.phase === 'day' && state.dayTab === 'street';
    const inSettle = state.phase === 'settle';
    const dialogueCharId = inStreet || inSettle ? currentDialogue?.characterId ?? null : null;
    const dialogueFallbackArt =
      dialogueCharId && CHARACTER_PROFILES[dialogueCharId]
        ? (CHARACTER_PROFILES[dialogueCharId].art as GuestVariant)
        : null;
    const guestVariant = inStreet || inSettle ? dialogueFallbackArt : resolveGuestVariant(state, night);
    const guestCharId = inStreet || inSettle ? dialogueCharId : resolveGuestCharacterId(state, night);
    const selectedNight =
      night && state.phase === 'board' && state.selectedNightOrderId
        ? getNightOrderById(state.selectedNightOrderId)
        : undefined;
    const isTrapSelected = Boolean(selectedNight?.isTrap);
    const asset = getPortraitForCharacter(guestCharId, guestVariant, isTrapSelected ? 'trap' : undefined);
    if (!asset) {
      if (!stageHeroEl.hidden) {
        stageHeroEl.hidden = true;
        stageHeroEl.classList.remove('entering', 'reacting');
      }
      scenePanel.classList.remove('has-hero-portrait');
      return false;
    }

    const orderKey = inStreet
      ? `street:${state.activeStreetShop ?? dialogueCharId ?? ''}`
      : inSettle
        ? `settle:${dialogueCharId ?? ''}`
        : resolveGuestKey(state, night) ?? '';
    const entranceId = resolveGuestEntranceId(guestVariant, orderKey || null);
    const nextStyle = inStreet || inSettle ? 'warm_step' : resolveHeroEntranceStyle(entranceId);
    const srcChanged = asset.src !== lastHeroSrc || orderKey !== lastHeroOrderKey;
    if (srcChanged) {
      lastHeroSrc = asset.src;
      lastHeroOrderKey = orderKey;
      stageHeroImgEl.src = asset.src;
    }
    stageHeroImgEl.style.objectPosition = asset.objectPosition ?? '50% 16%';
    stageHeroEl.dataset.aura = asset.aura;
    stageHeroEl.dataset.entrance = nextStyle;
    stageHeroEl.classList.toggle('is-night', night);
    stageHeroEl.classList.toggle('has-dialogue', Boolean(currentDialogue));
    if (stageHeroEl.hidden || srcChanged) {
      heroEntranceStyle = nextStyle;
      heroEntranceDurSec = getHeroEntranceFxDuration(nextStyle);
      heroEntranceStartedAt = performance.now();
      stageHeroEl.hidden = false;
      stageHeroEl.classList.remove('entering');
      void stageHeroEl.offsetWidth;
      stageHeroEl.classList.add('entering');
    }
    scenePanel.classList.add('has-hero-portrait');
    return true;
  }

  function updateSpeechBubble(night: boolean) {
    if (!bubbleEl || !gameState) return;
    const inStreet = !night && gameState.phase === 'day' && gameState.dayTab === 'street';
    const inSettle = gameState.phase === 'settle';
    const guestVariant = resolveGuestVariant(gameState, night);
    if (!currentDialogue || (!inStreet && !inSettle && !guestVariant)) {
      if (dialogueDockEl) dialogueDockEl.hidden = true;
      if (!bubbleEl.hidden) {
        bubbleEl.hidden = true;
        lastBubblePosKey = '';
      }
      if (guestTagEl) guestTagEl.hidden = true;
      if (sbPeepholeEl) sbPeepholeEl.hidden = true;
      return;
    }

    const canShowBubble = inStreet || inSettle || guestEnterT >= 0.35;
    if (!canShowBubble) {
      if (dialogueDockEl) dialogueDockEl.hidden = true;
      if (!bubbleEl.hidden) bubbleEl.hidden = true;
      if (guestTagEl) guestTagEl.hidden = true;
      if (sbPeepholeEl) sbPeepholeEl.hidden = true;
      return;
    }

    if (dialogueDockEl) dialogueDockEl.hidden = false;
    if (guestTagEl) guestTagEl.hidden = true;
    if (sbPeepholeEl) {
      sbPeepholeEl.hidden = !hasPeepholeObs;
    }
    if (bubbleEl.hidden) {
      bubbleEl.hidden = false;
      if (!guestBubbleRevealed) {
        guestBubbleRevealed = true;
        if (pendingTypewriter && sbLineEl) {
          const pending = pendingTypewriter;
          pendingTypewriter = null;
          startTypewriterLine(sbLineEl, pending.line, pending.eerie);
        }
        bubbleEl.classList.remove('pop');
        void bubbleEl.offsetWidth;
        bubbleEl.classList.add('pop');
      }
    }
    // 方案 C 底部居中电影字幕条：由 CSS 精确居中锚定在底部操作台上方，清除旧气泡的动态偏移坐标
    if (lastBubblePosKey !== 'cinema-center') {
      lastBubblePosKey = 'cinema-center';
      bubbleEl.style.left = '';
      bubbleEl.style.top = '';
    }
  }

  function resolveGuestVariant(state: GameState, night: boolean): GuestVariant | null {
    if (!night) {
      if (state.dayTab === 'orders' && state.selectedOrderId) {
        return ORDER_BY_ID[state.selectedOrderId]?.guestArt ?? 'day_villager';
      }
      return null;
    }
    if (state.phase === 'board') {
      if (!state.selectedNightOrderId) return null;
      return getNightOrderById(state.selectedNightOrderId)?.guestArt ?? 'paper_boy';
    }
    if (state.phase === 'settle') return null;
    if (state.day === 4 && state.watchedTonight) return null;
    const order =
      (state.activeNightOrderId && NIGHT_ORDERS[state.activeNightOrderId]) ||
      getScheduledNightOrder(state.day, state.h, {
        endless: Boolean(state.endless),
        isMaxLevel: computeSystemLevel(state).isMax
      });
    return order.guestArt;
  }

  function resolveGuestCharacterId(state: GameState, night: boolean): string | null {
    if (!night) {
      if (state.dayTab === 'orders' && state.selectedOrderId) {
        const order = ORDER_BY_ID[state.selectedOrderId];
        return order ? getCharacterForDayOrder(order).id : null;
      }
      return null;
    }
    if (state.phase === 'board') {
      if (!state.selectedNightOrderId) return null;
      const order = getNightOrderById(state.selectedNightOrderId);
      return order ? getCharacterForNightOrder(order).id : null;
    }
    if (state.phase === 'settle') return null;
    const order =
      (state.activeNightOrderId && NIGHT_ORDERS[state.activeNightOrderId]) ||
      getScheduledNightOrder(state.day, state.h, {
        endless: Boolean(state.endless),
        isMaxLevel: computeSystemLevel(state).isMax
      });
    return order ? getCharacterForNightOrder(order).id : null;
  }

  function resolveGuestKey(state: GameState, night: boolean): string | null {
    if (!night) {
      return state.dayTab === 'orders' ? state.selectedOrderId : null;
    }
    if (state.phase === 'board') {
      return state.selectedNightOrderId;
    }
    return state.activeNightOrderId ?? `night_${state.day}`;
  }

  function drawComicAtmosphereOverlay(
    c: CanvasRenderingContext2D,
    state: GameState,
    night: boolean,
    atSite: boolean,
    seconds: number,
    dt: number,
    slow: boolean
  ) {
    // 1. 电影级浮尘 / 子夜青灰纸烬与极细古朱砂微火（随鼠标游走轻柔散开）
    const wake = shopFx.getPointerWake();
    const wakeSpeed = Math.hypot(wake.vx, wake.vy);
    const dustDamp = Math.exp(-2.4 * dt);
    c.save();
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      const driftY = slow ? 0 : ((seconds * m.speed + m.phase * 40) % 560);
      const y = ((m.y - driftY + 560) % 560) + 60;
      const x = m.x + Math.sin(seconds * 0.65 + m.phase) * 18;
      const baseSx = (x / STAGE_W) * width;
      const baseSy = (y / STAGE_H) * height;
      if (!slow && wake.x > -9000) {
        const dx = baseSx + m.ox - wake.x;
        const dy = baseSy + m.oy - wake.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 1) {
          const push = (1 - dist / 130) * (18 + Math.min(48, wakeSpeed * 1.4)) * dt;
          m.ox += (dx / dist) * push + wake.vx * 0.012;
          m.oy += (dy / dist) * push + wake.vy * 0.012;
        }
        m.ox *= dustDamp;
        m.oy *= dustDamp;
      } else {
        m.ox = 0;
        m.oy = 0;
      }
      const sx = baseSx + m.ox;
      const sy = baseSy + m.oy;
      const twinkle = slow ? 0.65 : 0.45 + 0.55 * Math.sin(seconds * 1.6 + m.phase * 2);
      const isEmber = night && i % 7 === 0;
      if (isEmber) {
        c.fillStyle = `rgba(219, 86, 64, ${(0.28 * twinkle).toFixed(3)})`;
      } else if (night) {
        c.fillStyle = `rgba(154, 198, 200, ${(0.22 * twinkle).toFixed(3)})`;
      } else {
        c.fillStyle = `rgba(232, 206, 168, ${(0.18 * twinkle).toFixed(3)})`;
      }
      c.beginPath();
      c.arc(sx, sy, isEmber ? m.r * 0.9 : m.r * 0.78, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // 2. 极轻电影胶片宣纸颗粒层
    if (paperPattern) {
      c.save();
      c.globalAlpha = 0.28;
      c.fillStyle = paperPattern;
      c.fillRect(0, 0, width, height);
      c.restore();
    }

    // 3. 高阴气 / 高威胁：湿冷青黑墨雾与暗朱砂压迫呼吸晕（彻底去除旧漫画尖锐黑色集中线）
    const highYin = state.h >= 8;
    const highThreat = atSite && state.threat >= 3;
    if (highYin || highThreat) {
      const intensity = highThreat ? 0.44 : Math.min(0.32, (state.h - 7) * 0.055);
      const pulse = slow ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 1.45);

      c.save();
      const rad = c.createRadialGradient(
        width * 0.5,
        height * 0.44,
        Math.min(width, height) * 0.24,
        width * 0.5,
        height * 0.44,
        Math.max(width, height) * 0.7
      );
      rad.addColorStop(0, 'rgba(0,0,0,0)');
      rad.addColorStop(
        0.68,
        highThreat
          ? `rgba(110, 22, 18, ${(intensity * 0.42).toFixed(3)})`
          : `rgba(16, 32, 38, ${(intensity * 0.52).toFixed(3)})`
      );
      rad.addColorStop(
        1,
        highThreat
          ? `rgba(24, 6, 8, ${(intensity + pulse * 0.16).toFixed(3)})`
          : `rgba(5, 10, 14, ${(intensity + 0.18).toFixed(3)})`
      );
      c.fillStyle = rad;
      c.fillRect(0, 0, width, height);

      // 高威胁时底部与四角漫起缓慢流动的暗朱砂薄烟
      if (highThreat) {
        const mistY = height * (0.76 - pulse * 0.03);
        const rim = c.createLinearGradient(0, mistY, 0, height);
        rim.addColorStop(0, 'rgba(156, 31, 24, 0)');
        rim.addColorStop(1, `rgba(138, 24, 20, ${(0.18 + pulse * 0.12).toFixed(3)})`);
        c.fillStyle = rim;
        c.fillRect(0, mistY, width, height - mistY);
      }
      c.restore();
    }
  }

  function renderFrame(time: number) {
    if (!active || !gameState || !ctx || width < 1 || height < 1) return;
    const dt = lastTime > 0 ? Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000)) : 0.016;
    lastTime = time;

    const slow = reducedMotion.matches;
    const phase = gameState.phase;
    const night = isNightPhase(phase);
    const third = night && gameState.day === 3;
    const atSite = phase === 'site';
    const completed = atSite || phase === 'settle';
    const steps = completed ? gameState.steps : [];
    const smooth = slow ? 1 : 1 - Math.exp(-5.8 * dt);
    const seconds = time * 0.001;

    darkness += ((night ? 1 : 0) - darkness) * smooth;
    opening += ((steps.includes('done') && (third || gameState.day === 4) ? 0 : 1) - opening) * smooth;
    posture += ((steps.includes('seated') && completed ? 1 : 0) - posture) * smooth;

    const guestKey = resolveGuestKey(gameState, night);
    const guestVariantNow = resolveGuestVariant(gameState, night);
    const guestTargetX =
      third && phase !== 'board'
        ? steps.includes('lamp')
          ? 1264
          : 1176
        : night && gameState.day === 4 && phase !== 'board'
          ? 1218
          : 652;

    if (guestKey !== lastGuestKey) {
      lastGuestKey = guestKey;
      lastBubblePosKey = '';
      guestEntranceId = resolveGuestEntranceId(guestVariantNow, guestKey);
      if (guestKey && guestEntranceId) {
        if (slow) {
          guestEnterT = 1;
          guestBubbleRevealed = true;
        } else {
          guestEnterDuration = getGuestEntranceDuration(guestEntranceId);
          guestEnterT = 0;
          guestBubbleRevealed = false;
          if (dialogueDockEl) dialogueDockEl.hidden = true;
          if (bubbleEl) bubbleEl.hidden = true;
          if (sbPeepholeEl) sbPeepholeEl.hidden = true;
          if (guestTagEl) guestTagEl.hidden = true;
        }
      } else {
        guestEnterT = 1;
      }
    }

    let doorGlanceX = 0;
    if (guestKey && guestEntranceId && guestEnterT < 1) {
      guestEnterT = Math.min(1, guestEnterT + dt / guestEnterDuration);
      const pose = computeGuestEntrancePose(guestEntranceId, guestEnterT, guestTargetX, seconds, slow);
      doorGlanceX = slow ? 0 : pose.camGlanceX;
    }

    const prevCamCx = cam.cx;
    const prevCamCy = cam.cy;
    const prevCamZoom = cam.zoom;
    const goal = CAMERA_PRESETS[currentPreset];
    cam.cx += (goal.cx + doorGlanceX - cam.cx) * smooth;
    cam.cy += (goal.cy - cam.cy) * smooth;
    cam.zoom += (goal.zoom - cam.zoom) * smooth;
    const camMoved =
      Math.abs(cam.cx - prevCamCx) > 0.08 ||
      Math.abs(cam.cy - prevCamCy) > 0.08 ||
      Math.abs(cam.zoom - prevCamZoom) > 0.0005;

    const targetPanX = slow ? 0 : pan.x;
    const targetPanY = slow ? 0 : pan.y;
    panSmooth.x += (targetPanX - panSmooth.x) * smooth;
    panSmooth.y += (targetPanY - panSmooth.y) * smooth;

    // Reset transform & clear to transparent so painted 16:9 Republican backdrops shine through
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const eerie = eerieCtrl.update(seconds, dt, gameState, night, slow);
    const inStreet = !night && phase === 'day' && gameState.dayTab === 'street';
    const inBackStreet =
      inStreet && gameState.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && gameState.streetZone === 'back';
    const weather = cachedWeather;
    const lightMod = shopFx.update(dt, seconds, width, height, inStreet, night, slow);
    const weatherMod = weatherStreetFx.update(dt, seconds, width, height, inStreet, inBackStreet, weather, slow);

    // Living atmospheric lighting overlay over painted shop (cached glow sprites — zero per-frame gradient fills)
    if (!inStreet) {
      const lanternPulse = slow ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 1.9);
      const threatLevel = atSite ? Math.max(0, gameState.threat) : 0;
      const threatBeat =
        slow || threatLevel < 2
          ? 0
          : Math.pow(0.5 + 0.5 * Math.sin(seconds * (1.8 + threatLevel * 0.55)), 3) *
            Math.min(0.45, threatLevel * 0.095);
      const candleFlicker = slow
        ? 0.5
        : 0.5 + 0.35 * Math.sin(seconds * (5.7 + threatLevel * 1.3)) + 0.15 * Math.sin(seconds * 11.3);
      const draftDim = Math.max(0.22, 1 - eerie.lanternDim * 0.65 - lightMod.chillDim * 0.55 - threatBeat);
      const [baseLx1, baseLy1] = backdropToScreen(0.25, 0.16, width, height);
      const [baseLx2, baseLy2] = backdropToScreen(0.75, 0.16, width, height);
      const lx1 = baseLx1 + lightMod.l1OffsetX + weatherMod.weatherLanternSway;
      const lx2 = baseLx2 + lightMod.l2OffsetX + weatherMod.weatherLanternSway * 0.85;
      const minDim = Math.min(width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const l1Rad = minDim * ((night ? 0.24 : 0.16) + lightMod.l1Boost * 0.16);
      const l1Alpha = Math.min(0.68, ((night ? 0.22 + lanternPulse * 0.08 : 0.12 + lanternPulse * 0.05) + lightMod.l1Boost) * draftDim);
      drawGlowSprite(ctx, 'soft', '224, 68, 48', lx1, baseLy1, l1Rad, l1Rad, l1Alpha);

      const l2Rad = minDim * ((night ? 0.24 : 0.16) + lightMod.l2Boost * 0.16);
      const l2Alpha = Math.min(0.68, ((night ? 0.22 + lanternPulse * 0.08 : 0.12 + lanternPulse * 0.05) + lightMod.l2Boost) * draftDim);
      drawGlowSprite(ctx, 'soft', '224, 68, 48', lx2, baseLy2, l2Rad, l2Rad, l2Alpha);

      // Warm right-side kerosene lamp (day) / peace candle (night) breathing glow
      const [cx, cy] = backdropToScreen(night ? 0.858 : 0.781, night ? 0.775 : 0.752, width, height);
      const candleAlpha = Math.min(
        0.75,
        (0.22 + candleFlicker * 0.09 + lightMod.candleBoost) * Math.max(0.32, 1 - lightMod.chillDim * 0.35 - threatBeat * 0.85)
      );
      const candleRad = minDim * ((night ? 0.22 : 0.18) + lightMod.candleBoost * 0.34);
      drawGlowSprite(ctx, 'soft', '248, 178, 92', cx, cy, candleRad, candleRad, candleAlpha);

      // Persistent kerosene lamp warm ambient spill when lit at night
      if (night && lightMod.nightLampLitAlpha > 0.01) {
        const [kx, ky] = backdropToScreen(0.781, 0.752, width, height);
        const lampAlpha = Math.min(
          0.72,
          (0.28 + candleFlicker * 0.09 + lightMod.candleBoost * 0.85) *
            lightMod.nightLampLitAlpha *
            Math.max(0.38, 1 - lightMod.chillDim * 0.3 - threatBeat * 0.7)
        );
        const lampRad = minDim * (0.24 + lightMod.candleBoost * 0.28);
        drawGlowSprite(ctx, 'soft', '252, 184, 92', kx, ky, lampRad, lampRad, lampAlpha);
      }

      // Subtle warm glow across the shop when lamp/candle was just trimmed
      if (lightMod.roomWarmth > 0.02) {
        const warmRad = Math.max(width, height) * 0.72;
        drawGlowSprite(ctx, 'soft', '244, 174, 88', width * 0.56, height * 0.56, warmRad, warmRad, lightMod.roomWarmth * 0.11);
      }
      ctx.restore();

      // Subtle swirling cold cyan fog along the doorway floor
      const mistShift = slow ? 0 : Math.sin(seconds * 0.55) * 42;
      const fogRad = width * 0.42;
      drawGlowSprite(
        ctx,
        'soft',
        night ? '110, 168, 172' : '138, 186, 188',
        width * 0.5 + mistShift,
        height * 0.72,
        fogRad,
        fogRad,
        night ? 0.16 : 0.1
      );

      // 实时天象实景（门窗斜雨/青雾/煞风/血月/阴阳交昼）
      weatherStreetFx.drawWeatherLayer(ctx, width, height, seconds, false, night, weather, slow);

      eerieCtrl.drawForegroundPhenomena(ctx, eerie, night, width, height);

      // 店铺实景交互光晕、香烟、火烬、纸屑、铜铃波纹与朱砂暗印
      shopFx.draw(ctx, width, height, seconds, false, night, slow);

      // 角色专属民国短剧进场前景粒子与光影层（14 套分角色实景进场特效）
      if (stageHeroEl && !stageHeroEl.hidden && heroEntranceStartedAt > 0) {
        const elapsedSec = (time - heroEntranceStartedAt) * 0.001;
        if (elapsedSec >= 0 && elapsedSec < heroEntranceDurSec) {
          drawHeroEntranceCanvasFx(
            ctx,
            heroEntranceStyle,
            elapsedSec / heroEntranceDurSec,
            width,
            height,
            seconds,
            slow
          );
        }
      }
    } else {
      // Street atmospheric lighting & cold mist drift calibrated to building positions
      const inBack =
        gameState.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && gameState.streetZone === 'back';
      const pulse = slow ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 1.7);
      const drift = slow ? 0 : Math.sin(seconds * 0.45) * 48;
      const minDim = Math.min(width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const lanterns: Array<[number, number, string, number, number]> = inBack
        ? [
            [...backdropToScreen(0.23, 0.56, width, height), '232, 162, 78', 0.14 + pulse * 0.05, 0.16],
            [...backdropToScreen(0.465, 0.65, width, height), '222, 158, 82', 0.11 + pulse * 0.04, 0.13],
            [...backdropToScreen(0.595, 0.47, width, height), '218, 62, 44', 0.16 + pulse * 0.06, 0.14],
            [...backdropToScreen(0.728, 0.47, width, height), '218, 62, 44', 0.16 + pulse * 0.06, 0.14]
          ]
        : [
            [...backdropToScreen(0.178, 0.57, width, height), '232, 162, 78', 0.14 + pulse * 0.05, 0.15],
            [...backdropToScreen(0.435, 0.615, width, height), '142, 206, 204', 0.12 + pulse * 0.04, 0.15],
            [...backdropToScreen(0.672, 0.595, width, height), '236, 156, 72', 0.15 + pulse * 0.06, 0.15],
            [...backdropToScreen(0.955, 0.69, width, height), '210, 92, 54', 0.12 + pulse * 0.05, 0.11]
          ];
      for (const [lx, ly, rgb, alpha, rad] of lanterns) {
        const r = minDim * rad;
        drawGlowSprite(ctx, 'soft', rgb, lx, ly, r, r, alpha);
      }
      ctx.restore();

      const streetFogRad = width * 0.54;
      drawGlowSprite(
        ctx,
        'soft',
        inBack ? '116, 174, 178' : '136, 188, 190',
        width * 0.5 + drift,
        height * 0.72,
        streetFogRad,
        streetFogRad,
        inBack ? 0.16 : 0.13
      );

      // 老街门面迎客光晕、香火青烟、茶楼热气与飘叶
      weatherStreetFx.drawStreetLivingFx(
        ctx,
        width,
        height,
        seconds,
        inBack,
        Boolean(stageHeroEl && !stageHeroEl.hidden),
        slow
      );

      // 老街实时天象（斜雨水花 / 浓雾流带 / 煞风火星 / 血月红晕）
      weatherStreetFx.drawWeatherLayer(ctx, width, height, seconds, true, false, weather, slow);

      // 街巷点击微涟漪层
      shopFx.draw(ctx, width, height, seconds, true, night, slow);
    }

    // Screen Space: Dust motes, subtle Xuan paper grain, creeping Yin ink wash & threat tension
    drawComicAtmosphereOverlay(ctx, gameState, night, atSite, seconds, dt, slow);

    if (overlayDirty || camMoved || guestEnterT < 1 || !guestBubbleRevealed) {
      updateHotspots();
      updateSpeechBubble(night);
      overlayDirty = false;
    }
  }

  function loop(time: number) {
    if (!active || pausedByModal || !gameState) return;
    renderFrame(time);
    frame = requestAnimationFrame(loop);
  }

  function startLoop() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    if (active && gameState && !pausedByModal && !reducedMotion.matches && !document.hidden) {
      frame = requestAnimationFrame(loop);
    }
  }

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const layoutRo = new ResizeObserver(() => {
    measureLayout();
    if (gameState) {
      updateHotspots();
      updateSpeechBubble(isNightPhase(gameState.phase));
    }
  });
  if (deckEl) layoutRo.observe(deckEl);
  if (hudTopEl) layoutRo.observe(hudTopEl);
  if (encounterBoxEl) layoutRo.observe(encounterBoxEl);
  if (bubbleEl) layoutRo.observe(bubbleEl);
  const onVis = () => startLoop();
  const onMotion = () => {
    renderFrame(performance.now());
    startLoop();
  };
  document.addEventListener('visibilitychange', onVis);
  reducedMotion.addEventListener('change', onMotion);

  resize();
  startLoop();

  return {
    highlight(actionId: string, isOn: boolean) {
      linkAction(actionId, isOn);
    },
    triggerInspectFx(kind: 'red_thread' | 'bronze_mirror', isTrap: boolean) {
      if (!inspectFxEl) return;
      window.clearTimeout(inspectFxTimer);
      inspectFxEl.hidden = false;
      inspectFxEl.dataset.kind = kind;
      inspectFxEl.dataset.result = isTrap ? 'trap' : 'real';
      if (kind === 'red_thread') {
        inspectFxEl.innerHTML = isTrap
          ? `<span class="fx-thread-left"></span><span class="fx-thread-right"></span><span class="fx-label danger">${t('scene.inspectThreadBroken')}</span>`
          : `<span class="fx-thread-whole"></span><span class="fx-label safe">${t('scene.inspectThreadWhole')}</span>`;
      } else {
        inspectFxEl.innerHTML = `<span class="fx-mirror-disc"></span><span class="fx-label ${isTrap ? 'danger' : 'safe'}">${t(
          isTrap ? 'scene.inspectMirrorTrap' : 'scene.inspectMirrorReal'
        )}</span>`;
      }
      inspectFxEl.classList.remove('active');
      void inspectFxEl.offsetWidth;
      inspectFxEl.classList.add('active');
      inspectFxTimer = window.setTimeout(() => {
        inspectFxEl.classList.remove('active');
        inspectFxEl.hidden = true;
      }, 2100);
    },
    triggerShopActionFx(kind: ShopActionFxKind) {
      if (!gameState) return;
      shopFx.triggerActionFx(kind, width, height, isNightPhase(gameState.phase));
      if (reducedMotion.matches) renderFrame(performance.now());
    },
    triggerScreenShake(intensity: 'light' | 'heavy') {
      if (reducedMotion.matches) return;
      window.clearTimeout(screenShakeTimer);
      scenePanel.classList.remove('scene-shake-light', 'scene-shake-heavy');
      void scenePanel.offsetWidth;
      const cls = intensity === 'heavy' ? 'scene-shake-heavy' : 'scene-shake-light';
      scenePanel.classList.add(cls);
      screenShakeTimer = window.setTimeout(() => {
        scenePanel.classList.remove('scene-shake-light', 'scene-shake-heavy');
      }, intensity === 'heavy' ? 380 : 240);
    },
    setPaused(paused: boolean) {
      if (pausedByModal === paused) return;
      pausedByModal = paused;
      if (paused) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        startLoop();
      }
    },
    sync(state: GameState, moves: ActionOption[], dialogue?: StageDialogueView) {
      const first = !gameState;
      const wasStreet = Boolean(
        gameState && !isNightPhase(gameState.phase) && gameState.phase === 'day' && gameState.dayTab === 'street'
      );
      gameState = state;
      currentDialogue = dialogue;
      cachedWeather = getWeatherEffect(state.day);
      overlayDirty = true;
      currentPreset = pickCameraPreset(state);
      const nowStreet = !isNightPhase(state.phase) && state.phase === 'day' && state.dayTab === 'street';
      if (first || wasStreet !== nowStreet) {
        const goal = CAMERA_PRESETS[currentPreset];
        cam.cx = goal.cx;
        cam.cy = goal.cy;
        cam.zoom = goal.zoom;
      }
      hoveredCanvasKey = null;
      weatherStreetFx.setHoveredStreetShop(null);
      hidePropHoverBadge();
      if (nowStreet) {
        window.clearTimeout(propWhisperTimer);
        propWhisperEl.hidden = true;
      }
      host.style.cursor = '';

      if (bubbleEl && dialogue) {
        const sig = `${dialogue.speaker}|${dialogue.identity ?? ''}|${dialogue.step}|${dialogue.seq ?? 0}|${dialogue.playerLine ?? ''}|${dialogue.line}`;
        if (sig !== lastBubbleSignature) {
          const wasSameSpeakerOnScreen =
            Boolean(lastBubbleSignature) &&
            Boolean(stageHeroEl && !stageHeroEl.hidden) &&
            lastBubbleSignature.startsWith(`${dialogue.speaker}|`);
          lastBubbleSignature = sig;
          lastBubblePosKey = '';
          const eerie = Boolean(dialogue.eerie);
          const nightNow = isNightPhase(state.phase);
          const inStreetNow = !nightNow && state.phase === 'day' && state.dayTab === 'street';
          const incomingGuestKey = resolveGuestKey(state, nightNow);
          const isNewGuestEntrance =
            !inStreetNow &&
            !reducedMotion.matches &&
            Boolean(incomingGuestKey && incomingGuestKey !== lastGuestKey);

          // 若玩家在人物尚未走完登场动画时就主动翻页，立即让角色站定不卡操作
          if (!inStreetNow && !isNewGuestEntrance && dialogue.step > 1 && guestEnterT < 1) {
            guestEnterT = 1;
            guestBubbleRevealed = true;
          }
          let activeCharId: string | null = dialogue.characterId ?? null;
          if (!activeCharId && nightNow && state.selectedNightOrderId) {
            const activeNight =
              getNightOrderById(state.selectedNightOrderId) ??
              getScheduledNightOrder(state.day, state.h, {
                endless: Boolean(state.endless),
                isMaxLevel: computeSystemLevel(state).isMax
              });
            activeCharId = getCharacterForNightOrder(activeNight).id;
          } else if (!activeCharId && !nightNow && state.phase === 'day' && state.dayTab === 'orders' && state.selectedOrderId) {
            const dayOrder = ORDER_BY_ID[state.selectedOrderId];
            if (dayOrder) activeCharId = getCharacterForDayOrder(dayOrder).id;
          }
          const isFirstAppearance = Boolean(
            !inStreetNow &&
              activeCharId &&
              !RESIDENT_CHAR_IDS.has(activeCharId) &&
              !(state.visitRecords ?? []).some((r) => r.characterId === activeCharId)
          );

          bubbleEl.classList.toggle('eerie', eerie);
          bubbleEl.classList.toggle('can-advance', !dialogue.finished);
          if (sbSpeakerEl) {
            sbSpeakerEl.textContent = dialogue.roleTag
              ? `${dialogue.speaker} · ${dialogue.roleTag}`
              : dialogue.speaker;
            sbSpeakerEl.classList.toggle('veiled', isFirstAppearance);
          }
          if (sbPeepholeEl) {
            const obs = buildPeepholeObservation(state);
            hasPeepholeObs = Boolean(obs);
            if (obs) {
              sbPeepholeEl.hidden = false;
              sbPeepholeEl.dataset.kind = obs.knockKind;
              const itemsHtml = obs.clues
                .map((clue) => {
                  const sepIdx = clue.indexOf('：');
                  if (sepIdx > 0 && sepIdx <= 8) {
                    const label = clue.slice(0, sepIdx);
                    const body = clue.slice(sepIdx + 1);
                    return `<li><b>${label}</b><span>${body}</span></li>`;
                  }
                  return `<li><span>${clue}</span></li>`;
                })
                .join('');
              sbPeepholeEl.innerHTML = `
                <div class="sbp-head">
                  <span class="sbp-tag">${t('scene.peepholeTag')}</span>
                  <i class="sbp-dot" aria-hidden="true"></i>
                </div>
                <p class="sbp-knock">${obs.knockLabel}</p>
                <ul class="sbp-list">${itemsHtml}</ul>
              `;
            } else {
              sbPeepholeEl.hidden = true;
              sbPeepholeEl.innerHTML = '';
            }
          }
          if (guestTagEl) {
            guestTagEl.hidden = true;
          }
          if (sbProgressEl) {
            if (dialogue.total > 1) {
              sbProgressEl.textContent = dialogue.finished
                ? t('dialogue.finishedFmt', { cur: dialogue.total, total: dialogue.total })
                : `${dialogue.step}/${dialogue.total}`;
              sbProgressEl.hidden = false;
            } else {
              sbProgressEl.textContent = '';
              sbProgressEl.hidden = true;
            }
          }
          if (sbCueEl) {
            sbCueEl.textContent = dialogue.cue;
            sbCueEl.hidden = !dialogue.cue;
            sbCueEl.classList.toggle('eerie', eerie);
          }
          if (sbPlayerLineEl) {
            if (dialogue.playerLine) {
              sbPlayerLineEl.hidden = false;
              sbPlayerLineEl.innerHTML = `<span class="sbp-you">${t('dialogue.youTag')}</span><span class="sbp-say"></span>`;
              const sayEl = sbPlayerLineEl.querySelector<HTMLElement>('.sbp-say');
              if (sayEl) sayEl.textContent = `「${dialogue.playerLine}」`;
            } else {
              sbPlayerLineEl.hidden = true;
              sbPlayerLineEl.replaceChildren();
            }
          }
          if (sbFootEl) {
            if (!dialogue.finished && dialogue.total > 1) {
              sbFootEl.textContent = t('dialogue.footPromptCanvas');
              sbFootEl.hidden = false;
            } else {
              sbFootEl.textContent = '';
              sbFootEl.hidden = true;
            }
          }
          if (isNewGuestEntrance && incomingGuestKey) {
            const incomingVariant = resolveGuestVariant(state, nightNow);
            lastGuestKey = incomingGuestKey;
            guestEntranceId = resolveGuestEntranceId(incomingVariant, incomingGuestKey);
            guestEnterDuration = guestEntranceId ? getGuestEntranceDuration(guestEntranceId) : 0.6;
            guestEnterT = 0;
            guestBubbleRevealed = false;
            stopTypewriter(false);
            pendingTypewriter = { line: dialogue.line, eerie };
            if (sbLineEl) sbLineEl.textContent = '';
            if (dialogueDockEl) dialogueDockEl.hidden = true;
            bubbleEl.hidden = true;
            if (sbPeepholeEl) sbPeepholeEl.hidden = true;
            if (guestTagEl) guestTagEl.hidden = true;
          } else {
            pendingTypewriter = null;
            if (sbLineEl) startTypewriterLine(sbLineEl, dialogue.line, eerie);
            if (dialogueDockEl) dialogueDockEl.hidden = false;
            bubbleEl.hidden = false;
            guestBubbleRevealed = true;
            bubbleEl.classList.remove('pop');
            void bubbleEl.offsetWidth;
            bubbleEl.classList.add('pop');
          }
          if (wasSameSpeakerOnScreen) {
            triggerHeroReaction(dialogue.mood ?? (eerie ? 'eerie' : 'warm'));
          }
        }
      } else {
        stopTypewriter(false);
        pendingTypewriter = null;
        lastBubbleSignature = '';
        lastBubblePosKey = '';
        hasPeepholeObs = false;
        if (sbPlayerLineEl) sbPlayerLineEl.hidden = true;
        if (dialogueDockEl) dialogueDockEl.hidden = true;
        if (bubbleEl) bubbleEl.hidden = true;
        if (sbPeepholeEl) sbPeepholeEl.hidden = true;
        if (guestTagEl) guestTagEl.hidden = true;
      }
      syncBackdropLayer(state, isNightPhase(state.phase));
      syncHeroPortrait(state, isNightPhase(state.phase));

      const inStreet = !isNightPhase(state.phase) && state.phase === 'day' && state.dayTab === 'street';
      const inStreetShopBooth = Boolean(inStreet && state.activeStreetShop);
      const clickable = new Map(moves.filter((m) => !m.reason).map((m) => [m.id, m]));
      if (!inStreet && state.phase === 'day' && !state.selectedOrderId) {
        clickable.set('open_street', {
          id: 'open_street',
          title: t('scene.doorwayTitle'),
          detail: '',
          run: () => {}
        });
      }
      if (inStreet && !inStreetShopBooth) {
        const isBack = state.day >= GAMEPLAY_UNLOCK_DAYS.backStreet && state.streetZone === 'back';
        const shopHotspotIds: Array<[string, string]> = isBack
          ? [
              ['open_street_shop:teahouse', t('scene.streetSpot.teahouse')],
              ['open_street_shop:bookstore', t('scene.streetSpot.bookstore')],
              ['open_street_shop:shrine', t('scene.streetSpot.shrine')],
              ['open_street_shop:alley', t('scene.streetSpot.alley')]
            ]
          : [
              ['open_street_shop:grocery', t('scene.streetSpot.grocery')],
              ['open_street_shop:clinic', t('scene.streetSpot.clinic')],
              ['open_street_shop:tailor', t('scene.streetSpot.tailor')],
              ...(state.day >= GAMEPLAY_UNLOCK_DAYS.incenseRival
                ? ([['open_street_shop:incense', t('scene.streetSpot.incense')]] as Array<[string, string]>)
                : [])
            ];
        for (const [id, title] of shopHotspotIds) {
          clickable.set(id, { id, title, detail: '', run: () => {} });
        }
        clickable.set('street_go_back', { id: 'street_go_back', title: t('scene.streetGoBack'), detail: '', run: () => {} });
        clickable.set('street_go_front', { id: 'street_go_front', title: t('scene.streetGoFront'), detail: '', run: () => {} });
      }
      for (const target of targets) {
        const modeMatches = inStreet ? target.mode === 'street' && !inStreetShopBooth : target.mode === 'shop';
        if (!modeMatches) {
          target.action = undefined;
          delete target.marker.dataset.action;
          target.marker.hidden = true;
          target.marker.classList.remove('linked');
          continue;
        }
        const choice = target.choices.find(([id]) => clickable.has(id));
        target.action = choice?.[0];
        target.marker.classList.remove('linked');
        if (choice) {
          const actionId = choice[0];
          target.marker.dataset.action = actionId;
          const localizedLabel =
            actionId === 'open_street'
              ? t('scene.doorwayShort')
              : actionId === 'street_go_back'
                ? t('scene.streetGoBack')
                : actionId === 'street_go_front'
                  ? t('scene.streetGoFront')
                  : actionId.startsWith('open_street_shop:')
                    ? t(`scene.streetSpot.${actionId.slice('open_street_shop:'.length)}` as Parameters<typeof t>[0])
                    : choice[1];
          target.marker.textContent = localizedLabel;
          target.marker.setAttribute('aria-label', clickable.get(actionId)!.title);
        } else {
          delete target.marker.dataset.action;
          target.marker.hidden = true;
        }
      }
      measureLayout();
      if (first) {
        renderFrame(performance.now());
        startLoop();
      } else if (reducedMotion.matches) {
        renderFrame(performance.now());
      } else {
        updateHotspots();
        updateSpeechBubble(isNightPhase(state.phase));
      }
    },
    dispose() {
      active = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      layoutRo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      reducedMotion.removeEventListener('change', onMotion);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      host.removeEventListener('click', onClick);
      bubbleEl?.removeEventListener('click', onBubbleClick);
      if (hoveredCanvasKey) {
        const prev = targets.find((t) => t.key === hoveredCanvasKey);
        linkAction(prev?.action, false);
        hoveredCanvasKey = null;
      }
      if (dialogueDockEl) dialogueDockEl.hidden = true;
      if (bubbleEl) bubbleEl.hidden = true;
      if (sbPeepholeEl) sbPeepholeEl.hidden = true;
      if (guestTagEl) guestTagEl.hidden = true;
      if (stageHeroEl) {
        stageHeroEl.hidden = true;
        stageHeroEl.classList.remove('entering', 'reacting');
      }
      if (transitionVeilEl) transitionVeilEl.classList.remove('playing');
      if (inspectFxEl) {
        inspectFxEl.classList.remove('active');
        inspectFxEl.hidden = true;
      }
      clearLeavingBackdrops();
      scenePanel.classList.remove('has-hero-portrait', 'scene-shake-light', 'scene-shake-heavy', 'is-door-out-transition');
      stopTypewriter(false);
      pendingTypewriter = null;
      window.clearTimeout(heroReactTimer);
      window.clearTimeout(screenShakeTimer);
      window.clearTimeout(propWhisperTimer);
      window.clearTimeout(transitionTimer);
      window.clearTimeout(inspectFxTimer);
      sbPlayerLineEl?.remove();
      host.style.cursor = '';
      canvas.width = 0;
      canvas.height = 0;
      host.replaceChildren();
      markerLayer.replaceChildren();
      delete scenePanel.dataset.renderer;
    }
  };
}
