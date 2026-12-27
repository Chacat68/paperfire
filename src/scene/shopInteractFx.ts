import {
  SHOP_PROPS,
  getPropLabel,
  pickPropWhisper,
  propDefById,
  type ShopPropDef,
  type ShopPropId,
  type ShopPropSfxKind
} from '../data/shopProps';
import type { GameState, SystemLevelId } from '../data/types';
import { drawGlowSprite } from './comic2d/glowSprites';

export type { ShopPropId, ShopPropSfxKind };

export type ShopActionFxKind =
  | 'craft'
  | 'candle'
  | 'incense'
  | 'door_ward'
  | 'doll_rite'
  | 'upgrade'
  | 'bell_ring'
  | 'omen_chill'
  | 'door_open';

export interface ShopPropTriggerResult {
  propId: ShopPropId;
  clickCount: number;
  title: string;
  whisper: string;
  eerie: boolean;
  sfx: ShopPropSfxKind;
  screenX: number;
  screenY: number;
}

export interface ShopPropHoverInfo {
  propId: ShopPropId;
  label: string;
  screenX: number;
  screenY: number;
}

export interface ShopLightingMod {
  l1OffsetX: number;
  l2OffsetX: number;
  l1Boost: number;
  l2Boost: number;
  candleBoost: number;
  nightLampLitAlpha: number;
  roomWarmth: number;
  chillDim: number;
}

interface FxParticle {
  kind: 'ember' | 'smoke' | 'paper' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  age: number;
  life: number;
  rot: number;
  vrot: number;
  rgb: string;
  hasHole?: boolean;
}

interface FxRipple {
  x: number;
  y: number;
  r0: number;
  r1: number;
  age: number;
  life: number;
  rgb: string;
  lineWidth: number;
  squashY: number;
  dashed?: boolean;
}

interface FxSealFlash {
  x: number;
  y: number;
  char: string;
  age: number;
  life: number;
  rgb: string;
  size: number;
}

interface FxGlint {
  x: number;
  y: number;
  age: number;
  life: number;
  rgb: string;
  twinOffset: number;
}

interface FxSweep {
  kind: 'upgrade' | 'ward' | 'omen' | 'warmth' | 'window_beam';
  age: number;
  life: number;
  x?: number;
  y?: number;
  dir?: number;
  eerie?: boolean;
}

const BACKDROP_W = 1376;
const BACKDROP_H = 768;

// Exact brass kerosene lamp anchor measured from public/scenes/shop-day.avif & shop-night.avif (1376x768)
const KEROSENE_WICK_BX = 0.7806;
const KEROSENE_WICK_BASE_BY = 0.779;
const KEROSENE_BULB_BY = 0.744;

/** Maps normalized 0..1 coordinates on the shop backdrop (1376x768) to screen pixels (matching object-fit: cover; object-position: 50% 48%) */
export function backdropToScreen(
  bx: number,
  by: number,
  viewW: number,
  viewH: number
): [number, number] {
  const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
  const drawW = BACKDROP_W * scale;
  const drawH = BACKDROP_H * scale;
  const offX = (viewW - drawW) * 0.5;
  const offY = (viewH - drawH) * 0.48;
  return [offX + bx * drawW, offY + by * drawH];
}

export function screenToBackdrop(
  sx: number,
  sy: number,
  viewW: number,
  viewH: number
): [number, number] {
  const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
  const drawW = BACKDROP_W * scale;
  const drawH = BACKDROP_H * scale;
  const offX = (viewW - drawW) * 0.5;
  const offY = (viewH - drawH) * 0.48;
  return [(sx - offX) / drawW, (sy - offY) / drawH];
}

export function hotspotKeyToProp(key: string | null | undefined): ShopPropId | null {
  switch (key) {
    case 'lamp':
      return 'candle_lamp';
    case 'doll':
      return 'paper_doll';
    case 'paper':
      return 'paper_horse';
    case 'door':
      return 'doorway';
    case 'book':
    case 'plaque':
    case 'phone':
      return 'counter_wood';
    default:
      return null;
  }
}

export function actionIdToShopFx(actionId: string): ShopActionFxKind | null {
  if (actionId.startsWith('craft_')) return 'craft';
  if (
    actionId === 'peak-trim-lamps' ||
    actionId === 'calm-flame' ||
    actionId === 'd9-oil-tweezer' ||
    actionId === 'skill-ward-flame' ||
    actionId === 'use-strip' ||
    actionId === 'guard' ||
    actionId === 'settle_hire_helper' ||
    actionId === 'settle_calm_helper'
  ) {
    return 'candle';
  }
  if (actionId === 'incense' || actionId === 'use-talisman' || actionId === 'settle_clean_shop') return 'incense';
  if (actionId === 'ward-door' || actionId === 'seal' || actionId === 'night' || actionId === 'settle_plan_rest') {
    return 'door_ward';
  }
  if (actionId === 'open_street') return 'door_open';
  if (actionId === 'settle_use_card_chen') return 'upgrade';
  if (
    actionId === 'seat' ||
    actionId === 'improvise' ||
    actionId === 'place-horse' ||
    actionId === 'd7-cover-mirror' ||
    actionId === 'd8-hide-scissors' ||
    actionId === 'd11-pad-paper' ||
    actionId === 'use-ward-doll' ||
    actionId === 'rite-orthodox' ||
    actionId === 'peak-veil-ward' ||
    actionId === 'use-paper' ||
    actionId === 'deliver' ||
    actionId === 'identify' ||
    actionId === 'settle_tidy_free'
  ) {
    return 'doll_rite';
  }
  if (
    actionId.startsWith('vir-') ||
    actionId === 'd12-mute-knot' ||
    actionId === 'd14-verify-tally' ||
    actionId === 'burn-five-diaries' ||
    actionId === 'skill-ward-decree' ||
    actionId === 'settle_wash_handle'
  ) {
    return 'bell_ring';
  }
  return null;
}

export function createShopInteractController() {
  const particles: FxParticle[] = [];
  const ripples: FxRipple[] = [];
  const seals: FxSealFlash[] = [];
  const glints: FxGlint[] = [];
  const sweeps: FxSweep[] = [];

  const clickCounters = new Map<ShopPropId, number>();

  // Pendulum & lighting energies
  let leftLanternAmp = 0;
  let leftLanternPhase = 0;
  let rightLanternAmp = 0;
  let rightLanternPhase = 0;
  let candleEnergy = 0;
  let nightLampLit = false;
  let nightLampLitAlpha = 0;
  let roomWarmth = 0;
  let chillDim = 0;
  let incenseBoost = 0;
  let nextAmbientSmokeAt = 0;

  // Hover state
  let hoveredProp: ShopPropId | null = null;
  let linkedProp: ShopPropId | null = null;
  let hoverFade = 0;
  let lastFocusedProp: ShopPropId | null = null;
  let nextHoverSparkAt = 0;

  // Pointer wake for subtle dust disturbance
  let pointerX = -9999;
  let pointerY = -9999;
  let pointerVx = 0;
  let pointerVy = 0;

  function clampParticles() {
    while (particles.length > 140) particles.shift();
    while (ripples.length > 26) ripples.shift();
    while (seals.length > 6) seals.shift();
    while (glints.length > 6) glints.shift();
    while (sweeps.length > 4) sweeps.shift();
  }

  function spawnEmbers(x: number, y: number, count: number, rgb: string, spread = 42, riseSpeed = 52) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
      const spd = 16 + Math.random() * riseSpeed;
      particles.push({
        kind: 'ember',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * (spread * 0.5),
        vx: Math.cos(ang) * spd * 0.85,
        vy: -Math.abs(Math.sin(ang) * spd) - 12,
        size: 1.8 + Math.random() * 2.8,
        alpha: 0.72 + Math.random() * 0.28,
        age: 0,
        life: 0.75 + Math.random() * 0.95,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        rgb
      });
    }
    clampParticles();
  }

  function spawnSmoke(x: number, y: number, count: number, rgb: string, spread = 20, scale = 1) {
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 18,
        vy: -(24 + Math.random() * 26) * scale,
        size: (12 + Math.random() * 14) * scale,
        alpha: 0.22 + Math.random() * 0.16,
        age: 0,
        life: 1.4 + Math.random() * 1.1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.8,
        rgb
      });
    }
    clampParticles();
  }

  function spawnPaperScraps(x: number, y: number, count: number, night: boolean, withHole = false) {
    for (let i = 0; i < count; i++) {
      const isRed = Math.random() < 0.24;
      particles.push({
        kind: 'paper',
        x: x + (Math.random() - 0.5) * 58,
        y: y + (Math.random() - 0.5) * 44,
        vx: (Math.random() - 0.5) * 56,
        vy: -(24 + Math.random() * 48),
        size: 6.5 + Math.random() * 5.5,
        alpha: 0.72 + Math.random() * 0.22,
        age: 0,
        life: 1.25 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.2,
        rgb: isRed ? '208, 62, 48' : night ? '214, 212, 186' : '236, 224, 196',
        hasHole: withHole && !isRed
      });
    }
    clampParticles();
  }

  function spawnRipple(
    x: number,
    y: number,
    r0: number,
    r1: number,
    rgb: string,
    life = 0.85,
    lineWidth = 1.6,
    squashY = 1,
    dashed = false
  ) {
    ripples.push({ x, y, r0, r1, age: 0, life, rgb, lineWidth, squashY, dashed });
    clampParticles();
  }

  function triggerPropFx(
    propId: ShopPropId,
    clickX: number,
    clickY: number,
    viewW: number,
    viewH: number,
    state: GameState,
    night: boolean,
    shopLevel: SystemLevelId
  ): ShopPropTriggerResult {
    const def = propDefById(propId);
    const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
    const count = clickCounters.get(propId) ?? 0;
    clickCounters.set(propId, count + 1);
    const wasNightLampLit = nightLampLit;
    const info = pickPropWhisper(propId, state, night, shopLevel, count, wasNightLampLit);

    switch (propId) {
      case 'lantern_left':
        leftLanternAmp = Math.min(1.45, leftLanternAmp + 0.95);
        leftLanternPhase = 0;
        spawnEmbers(px, py + 12, 12, '244, 128, 78', 36, 42);
        spawnRipple(px, py, 14, 118, '228, 86, 58', 0.92, 1.8);
        spawnRipple(px, py, 8, 78, '246, 188, 108', 0.72, 1.2);
        break;

      case 'lantern_right':
        rightLanternAmp = Math.min(1.45, rightLanternAmp + 0.95);
        rightLanternPhase = 0;
        spawnEmbers(px, py + 12, 12, '244, 128, 78', 36, 42);
        spawnRipple(px, py, 14, 118, '228, 86, 58', 0.92, 1.8);
        spawnRipple(px, py, 8, 78, '246, 188, 108', 0.72, 1.2);
        break;

      case 'window_left':
      case 'window_right': {
        const dir = propId === 'window_left' ? 1 : -1;
        const eerieWin = night || state.h >= 8;
        spawnSmoke(px, py + 14, 8, eerieWin ? '106, 174, 186' : '184, 214, 212', 42, 1.05);
        spawnRipple(clickX, clickY, 8, 92, eerieWin ? '132, 198, 208' : '228, 214, 182', 0.85, 1.45);
        sweeps.push({
          kind: 'window_beam',
          age: 0,
          life: 1.15,
          x: px,
          y: py,
          dir,
          eerie: eerieWin
        });
        if (state.h >= 8) {
          glints.push({
            x: px,
            y: py - 12,
            age: 0,
            life: 0.9,
            rgb: '218, 68, 56',
            twinOffset: 16
          });
        }
        break;
      }

      case 'incense_burner':
        incenseBoost = Math.min(1.5, incenseBoost + 1.0);
        spawnSmoke(px, py - 24, 11, state.h >= 8 ? '122, 186, 194' : '188, 214, 212', 26, 1.15);
        spawnEmbers(px, py - 20, 9, '248, 122, 74', 22, 58);
        spawnRipple(px, py - 10, 10, 104, '136, 202, 198', 1.05, 1.4, 0.42);
        spawnRipple(px, py - 26, 6, 68, '232, 184, 118', 0.85, 1.1, 0.36);
        break;

      case 'candle_lamp': {
        const [kx, ky] = backdropToScreen(KEROSENE_WICK_BX, KEROSENE_BULB_BY + 0.012, viewW, viewH);
        const justIgnited = night && !nightLampLit;
        if (night) {
          nightLampLit = true;
        }
        candleEnergy = justIgnited ? 1.5 : Math.min(1.5, candleEnergy + 1.05);
        roomWarmth = justIgnited ? 1.25 : Math.min(1.2, roomWarmth + 0.85);
        spawnEmbers(
          kx,
          ky,
          justIgnited ? 22 : 16,
          state.h >= 10 ? '138, 212, 224' : '255, 206, 114',
          22,
          justIgnited ? 82 : 70
        );
        spawnRipple(kx, ky + 4, 10, justIgnited ? 156 : 134, '248, 184, 92', 0.98, 1.9);
        sweeps.push({ kind: 'warmth', age: 0, life: 1.1 });
        break;
      }

      case 'paper_horse':
        spawnPaperScraps(px, py, 10, night, false);
        spawnRipple(px, py, 12, 92, night ? '156, 208, 208' : '232, 216, 182', 0.82, 1.3);
        if (night || state.h >= 8) {
          glints.push({
            x: px - 22,
            y: py - 28,
            age: 0,
            life: 0.95,
            rgb: state.h >= 8 ? '234, 72, 58' : '176, 224, 224',
            twinOffset: 10
          });
        }
        break;

      case 'paper_doll':
        spawnPaperScraps(px, py, 9, night, true);
        spawnSmoke(px, py + 12, 7, '118, 174, 178', 36, 0.95);
        spawnRipple(px, py, 14, 102, night ? '208, 66, 54' : '212, 188, 154', 0.88, 1.4);
        if (night && shopLevel < 5 && !state.upgrades.includes('tall_cabinet')) {
          glints.push({
            x: px,
            y: py - 34,
            age: 0,
            life: 0.9,
            rgb: '234, 76, 62',
            twinOffset: 9
          });
        }
        break;

      case 'lintel_bells': {
        const hasBell = state.upgrades.includes('copper_bell') || shopLevel >= 6;
        const countWaves = hasBell ? 3 : 2;
        for (let i = 0; i < countWaves; i++) {
          const bxOff = (i - (countWaves - 1) * 0.5) * 0.08;
          const [bx, by] = backdropToScreen(def.bx + bxOff, def.by, viewW, viewH);
          spawnRipple(bx, by, 10, 124 + i * 16, '236, 186, 98', 1.05 + i * 0.14, 1.6);
          spawnEmbers(bx, by + 6, 5, '248, 212, 134', 44, 22);
        }
        leftLanternAmp = Math.min(1.2, leftLanternAmp + 0.35);
        rightLanternAmp = Math.min(1.2, rightLanternAmp + 0.35);
        break;
      }

      case 'doorway':
        spawnSmoke(px, py + 70, 10, '124, 182, 188', 110, 1.15);
        spawnRipple(px, py, 18, 152, night ? '212, 68, 54' : '152, 206, 206', 0.96, 1.5, 1.15);
        if (night && state.upgrades.includes('iron_bolt')) {
          seals.push({ x: px, y: py, char: '镇', age: 0, life: 0.95, rgb: '228, 86, 62', size: 42 });
        }
        break;

      case 'counter_wood':
        spawnRipple(clickX, clickY, 8, 96, '232, 178, 108', 0.8, 1.7, 0.38);
        spawnRipple(clickX, clickY, 16, 138, '198, 72, 56', 0.92, 1.1, 0.35, true);
        spawnEmbers(clickX, clickY - 4, 8, '236, 192, 128', 32, 34);
        if (count % 3 === 1) {
          seals.push({
            x: clickX,
            y: clickY - 12,
            char: night ? '账' : '安',
            age: 0,
            life: 0.95,
            rgb: '214, 64, 52',
            size: 32
          });
        }
        break;
    }

    return {
      propId,
      clickCount: count + 1,
      title: info.title,
      whisper: info.whisper,
      eerie: info.eerie,
      sfx: def.sfx,
      screenX: propId === 'counter_wood' ? clickX : px,
      screenY: propId === 'counter_wood' ? clickY - 22 : py + def.hoverOffsetY * Math.min(viewW, viewH) * 0.45
    };
  }

  function triggerTapRipple(x: number, y: number, night: boolean) {
    spawnRipple(x, y, 6, 56, night ? '138, 194, 198' : '222, 186, 134', 0.65, 1.25);
    spawnEmbers(x, y, 4, night ? '164, 212, 214' : '242, 208, 148', 18, 22);
  }

  function triggerActionFx(kind: ShopActionFxKind, viewW: number, viewH: number, night: boolean) {
    const [cx, cy] = backdropToScreen(0.5, 0.82, viewW, viewH);
    const [dx, dy] = backdropToScreen(0.5, 0.48, viewW, viewH);
    const [lx1, ly1] = backdropToScreen(0.25, 0.16, viewW, viewH);
    const [lx2, ly2] = backdropToScreen(0.75, 0.16, viewW, viewH);
    const [ix, iy] = backdropToScreen(0.14, 0.79, viewW, viewH);
    const [kx, ky] = backdropToScreen(KEROSENE_WICK_BX, KEROSENE_BULB_BY + 0.012, viewW, viewH);

    switch (kind) {
      case 'craft':
        spawnPaperScraps(cx, cy - 24, 18, night, false);
        spawnEmbers(cx, cy - 10, 14, '244, 188, 104', 110, 62);
        spawnRipple(cx, cy, 18, 185, '234, 178, 102', 0.95, 1.8, 0.36);
        seals.push({ x: cx, y: cy - 42, char: '成', age: 0, life: 1.05, rgb: '218, 68, 52', size: 46 });
        roomWarmth = Math.min(1.2, roomWarmth + 0.5);
        break;

      case 'candle':
        if (night) {
          nightLampLit = true;
        }
        candleEnergy = 1.5;
        roomWarmth = 1.25;
        leftLanternAmp = Math.min(1.3, leftLanternAmp + 0.65);
        rightLanternAmp = Math.min(1.3, rightLanternAmp + 0.85);
        spawnEmbers(kx, ky - 16, 24, '255, 206, 114', 44, 96);
        spawnRipple(kx, ky - 12, 16, 190, '252, 186, 88', 1.05, 2.0);
        spawnRipple(lx1, ly1, 12, 120, '238, 92, 62', 0.9, 1.4);
        spawnRipple(lx2, ly2, 12, 120, '238, 92, 62', 0.9, 1.4);
        sweeps.push({ kind: 'warmth', age: 0, life: 1.2 });
        break;

      case 'incense':
        incenseBoost = 1.5;
        spawnSmoke(ix, iy - 14, 16, '156, 212, 210', 36, 1.35);
        spawnEmbers(ix, iy - 16, 14, '248, 134, 82', 32, 74);
        spawnRipple(ix, iy - 10, 14, 168, '142, 208, 204', 1.15, 1.6, 0.42);
        seals.push({ x: ix + 24, y: iy - 68, char: '定', age: 0, life: 1.05, rgb: '148, 208, 206', size: 38 });
        break;

      case 'door_ward':
        spawnRipple(dx, dy, 24, 230, '224, 68, 52', 1.05, 2.2);
        spawnRipple(dx, dy, 12, 165, '246, 194, 112', 0.92, 1.4, 1, true);
        spawnEmbers(dx, dy, 18, '238, 96, 68', 120, 56);
        seals.push({ x: dx, y: dy, char: '封', age: 0, life: 1.1, rgb: '224, 64, 52', size: 54 });
        sweeps.push({ kind: 'ward', age: 0, life: 0.95 });
        break;

      case 'door_open':
        spawnSmoke(dx, dy + 60, 14, '166, 214, 214', 140, 1.2);
        spawnRipple(dx, dy, 20, 220, '182, 224, 224', 0.85, 1.8);
        break;

      case 'doll_rite': {
        const [pdx, pdy] = backdropToScreen(0.155, 0.5, viewW, viewH);
        const [phx, phy] = backdropToScreen(0.92, 0.48, viewW, viewH);
        spawnPaperScraps(pdx, pdy, 12, night, true);
        spawnPaperScraps(phx, phy, 12, night, false);
        spawnRipple(dx, dy, 18, 170, '234, 184, 108', 0.95, 1.5, 1, true);
        break;
      }

      case 'upgrade':
        leftLanternAmp = 1.4;
        rightLanternAmp = 1.4;
        candleEnergy = 1.4;
        roomWarmth = 1.3;
        incenseBoost = 1.2;
        spawnEmbers(lx1, ly1, 14, '252, 204, 114', 44, 54);
        spawnEmbers(lx2, ly2, 14, '252, 204, 114', 44, 54);
        spawnEmbers(cx, cy - 20, 22, '248, 196, 104', 180, 76);
        spawnRipple(dx, dy - 60, 24, 280, '248, 198, 108', 1.2, 2.2);
        spawnRipple(dx, dy - 60, 16, 210, '226, 74, 56', 1.05, 1.5, 1, true);
        sweeps.push({ kind: 'upgrade', age: 0, life: 1.3 });
        break;

      case 'bell_ring': {
        const [bx, by] = backdropToScreen(0.5, 0.14, viewW, viewH);
        spawnRipple(bx, by, 14, 260, '244, 194, 106', 1.15, 2.0);
        spawnRipple(bx, by, 8, 180, '142, 208, 206', 0.95, 1.4);
        spawnEmbers(bx, by + 12, 16, '248, 210, 128', 140, 32);
        leftLanternAmp = Math.min(1.25, leftLanternAmp + 0.55);
        rightLanternAmp = Math.min(1.25, rightLanternAmp + 0.55);
        break;
      }

      case 'omen_chill':
        chillDim = 1.0;
        leftLanternAmp = Math.min(1.3, leftLanternAmp + 0.9);
        rightLanternAmp = Math.min(1.3, rightLanternAmp + 0.9);
        spawnSmoke(dx, dy + 80, 16, '72, 126, 138', 180, 1.3);
        spawnRipple(dx, dy, 26, 250, '196, 46, 40', 1.05, 2.0);
        sweeps.push({ kind: 'omen', age: 0, life: 1.05 });
        break;
    }
  }

  function hitTestProp(
    clientX: number,
    clientY: number,
    hostRect: DOMRect,
    viewW: number,
    viewH: number
  ): ShopPropDef | null {
    const mx = clientX - hostRect.left;
    const my = clientY - hostRect.top;
    const [bx, by] = screenToBackdrop(mx, my, viewW, viewH);
    for (const prop of SHOP_PROPS) {
      const dx = (bx - prop.bx) / prop.rx;
      const dy = (by - prop.by) / prop.ry;
      if (dx * dx + dy * dy <= 1.0) {
        return prop;
      }
    }
    return null;
  }

  function updatePointer(
    mx: number,
    my: number,
    prop: ShopPropDef | null,
    viewW: number,
    viewH: number,
    state: GameState | null,
    night: boolean,
    shopLevel: SystemLevelId
  ): ShopPropHoverInfo | null {
    if (pointerX > -9000) {
      pointerVx = (mx - pointerX) * 0.55 + pointerVx * 0.45;
      pointerVy = (my - pointerY) * 0.55 + pointerVy * 0.45;
    }
    pointerX = mx;
    pointerY = my;
    hoveredProp = prop?.id ?? null;

    if (!prop || !state) return null;
    const [px, py] = backdropToScreen(prop.bx, prop.by, viewW, viewH);
    return {
      propId: prop.id,
      label: getPropLabel(prop.id, state, night, shopLevel, nightLampLit),
      screenX: px,
      screenY: py + prop.hoverOffsetY * Math.min(viewW, viewH) * 0.42
    };
  }

  function clearPointer() {
    pointerX = -9999;
    pointerY = -9999;
    pointerVx = 0;
    pointerVy = 0;
    hoveredProp = null;
  }

  function setLinkedProp(propId: ShopPropId | null) {
    linkedProp = propId;
  }

  function getPointerWake() {
    return { x: pointerX, y: pointerY, vx: pointerVx, vy: pointerVy };
  }

  function update(
    dt: number,
    seconds: number,
    viewW: number,
    viewH: number,
    inStreet: boolean,
    night: boolean,
    slow: boolean
  ): ShopLightingMod {
    // Decay pointer velocity
    pointerVx *= Math.exp(-9 * dt);
    pointerVy *= Math.exp(-9 * dt);

    // Decay dynamic energies
    leftLanternAmp *= Math.exp(-1.55 * dt);
    rightLanternAmp *= Math.exp(-1.55 * dt);
    if (leftLanternAmp > 0.005) leftLanternPhase += dt * 6.4;
    if (rightLanternAmp > 0.005) rightLanternPhase += dt * 6.1;

    candleEnergy = Math.max(0, candleEnergy - dt * 0.72);
    roomWarmth = Math.max(0, roomWarmth - dt * 0.55);
    chillDim = Math.max(0, chillDim - dt * 0.78);
    incenseBoost = Math.max(0, incenseBoost - dt * 0.55);

    if (!night) {
      nightLampLit = false;
      nightLampLitAlpha = 0;
    } else if (nightLampLit) {
      nightLampLitAlpha = Math.min(1, nightLampLitAlpha + dt * 3.8);
    } else {
      nightLampLitAlpha = Math.max(0, nightLampLitAlpha - dt * 4.0);
    }

    const activeFocus = linkedProp ?? hoveredProp;
    if (activeFocus) {
      lastFocusedProp = activeFocus;
      hoverFade = Math.min(1, hoverFade + dt * 5.2);
      if (!inStreet && !slow && seconds >= nextHoverSparkAt) {
        const def = propDefById(activeFocus);
        const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
        const rgb = night ? def.nightAuraRgb : def.auraRgb;
        spawnEmbers(px, py, 1, rgb, 42, 22);
        nextHoverSparkAt = seconds + 0.24;
      }
    } else {
      hoverFade = Math.max(0, hoverFade - dt * 4.2);
      if (hoverFade <= 0.01) lastFocusedProp = null;
    }

    // Gentle living ambient incense wisp rising from the bronze burner
    if (!inStreet && !slow && seconds >= nextAmbientSmokeAt) {
      const [ix, iy] = backdropToScreen(0.14, 0.785, viewW, viewH);
      spawnSmoke(ix, iy, 1, night ? '156, 206, 208' : '198, 214, 210', 12, 0.68 + incenseBoost * 0.35);
      nextAmbientSmokeAt = seconds + (incenseBoost > 0.2 ? 0.16 : 0.58);
    }

    // Update particles (swap-remove avoids O(n) splice shifts)
    const paperDrag = Math.exp(-1.2 * dt);
    const emberDrag = Math.exp(-1.5 * dt);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
        continue;
      }
      if (p.kind === 'smoke') {
        p.x += (p.vx + Math.sin(seconds * 1.8 + p.rot) * 14) * dt;
        p.y += p.vy * dt;
        p.size += dt * 16;
        p.rot += p.vrot * dt;
      } else if (p.kind === 'paper') {
        p.vy += 42 * dt; // soft paper flutter gravity
        p.x += (p.vx + Math.sin(seconds * 3.2 + p.rot) * 24) * dt;
        p.y += p.vy * dt;
        p.vx *= paperDrag;
        p.rot += p.vrot * dt;
      } else {
        p.x += (p.vx + Math.sin(seconds * 4.5 + p.rot) * 10) * dt;
        p.y += p.vy * dt;
        p.vx *= emberDrag;
        p.vy -= 8 * dt;
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }
    for (let i = seals.length - 1; i >= 0; i--) {
      seals[i].age += dt;
      if (seals[i].age >= seals[i].life) seals.splice(i, 1);
    }
    for (let i = glints.length - 1; i >= 0; i--) {
      glints[i].age += dt;
      if (glints[i].age >= glints[i].life) glints.splice(i, 1);
    }
    for (let i = sweeps.length - 1; i >= 0; i--) {
      sweeps[i].age += dt;
      if (sweeps[i].age >= sweeps[i].life) sweeps.splice(i, 1);
    }

    return {
      l1OffsetX: slow ? 0 : Math.sin(leftLanternPhase) * leftLanternAmp * 26,
      l2OffsetX: slow ? 0 : Math.sin(rightLanternPhase) * rightLanternAmp * 26,
      l1Boost: leftLanternAmp * 0.22,
      l2Boost: rightLanternAmp * 0.22,
      candleBoost: candleEnergy * 0.26,
      nightLampLitAlpha,
      roomWarmth,
      chillDim
    };
  }

  function drawKeroseneLampLit(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    seconds: number,
    night: boolean,
    slow: boolean
  ) {
    const litAlpha = night ? nightLampLitAlpha : Math.min(1, candleEnergy * 0.75);
    if (litAlpha <= 0.005) return;

    const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
    const drawW = BACKDROP_W * scale;
    const drawH = BACKDROP_H * scale;
    const [wickX, wickY] = backdropToScreen(KEROSENE_WICK_BX, KEROSENE_WICK_BASE_BY, viewW, viewH);
    const [bulbX, bulbY] = backdropToScreen(KEROSENE_WICK_BX, KEROSENE_BULB_BY, viewW, viewH);

    const sway = slow ? 0 : Math.sin(seconds * 6.2) * 1.15 * scale + Math.sin(seconds * 11.4) * 0.55 * scale;
    const breathe = slow ? 0 : Math.sin(seconds * 4.9) * 0.055 + Math.sin(seconds * 12.7) * 0.03;
    const flicker = slow ? 0.5 : 0.5 + 0.32 * Math.sin(seconds * 7.1) + 0.18 * Math.sin(seconds * 14.3);
    const flare = 1 + candleEnergy * 0.24;

    const flameH = drawH * 0.044 * (1 + breathe) * flare;
    const flameW = drawW * 0.0086 * (1 - breathe * 0.35) * (1 + candleEnergy * 0.14);
    const bulbRx = drawW * 0.0245;
    const bulbRy = drawH * 0.05;

    ctx.save();

    if (night) {
      // 1. Warm outer aura spilling onto the glass chimney, wall & brass base
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const outerRad = bulbRy * (3.7 + candleEnergy * 0.9);
      drawGlowSprite(
        ctx,
        'soft',
        '248, 174, 82',
        bulbX,
        bulbY + bulbRy * 0.14,
        outerRad,
        outerRad * 0.92,
        Math.min(0.68, (0.36 + flicker * 0.09 + candleEnergy * 0.18) * litAlpha)
      );

      // 2. Warm golden glow filling the curved glass bulb interior (matches shop-day.avif glass tint)
      const glassGrad = ctx.createRadialGradient(
        wickX,
        wickY - flameH * 0.42,
        flameW * 0.35,
        bulbX,
        bulbY,
        bulbRy * 1.18
      );
      glassGrad.addColorStop(0, `rgba(255, 236, 174, ${(0.64 * litAlpha).toFixed(3)})`);
      glassGrad.addColorStop(0.45, `rgba(248, 186, 88, ${(0.38 * litAlpha).toFixed(3)})`);
      glassGrad.addColorStop(0.82, `rgba(222, 132, 48, ${(0.14 * litAlpha).toFixed(3)})`);
      glassGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.ellipse(bulbX, bulbY + bulbRy * 0.04, bulbRx * 1.12, bulbRy * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm glow rising into the narrow upper chimney neck
      const neckGrad = ctx.createLinearGradient(bulbX, bulbY - bulbRy * 0.4, bulbX, bulbY - bulbRy * 1.95);
      neckGrad.addColorStop(0, `rgba(252, 206, 118, ${(0.22 * litAlpha).toFixed(3)})`);
      neckGrad.addColorStop(1, 'rgba(252, 188, 92, 0)');
      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.ellipse(bulbX, bulbY - bulbRy * 1.05, bulbRx * 0.56, bulbRy * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm golden highlight on the brass burner crown & oil tank shoulder directly beneath the flame
      drawGlowSprite(
        ctx,
        'soft',
        '252, 194, 102',
        wickX,
        wickY + drawH * 0.016,
        bulbRx * 1.25,
        drawH * 0.032,
        0.34 * litAlpha
      );
      ctx.restore();

      // 3. Hand-painted multi-layer teardrop flame anchored at the brass wick
      const drawTeardrop = (
        baseX: number,
        baseY: number,
        halfW: number,
        height: number,
        tipDx: number
      ) => {
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.bezierCurveTo(
          baseX - halfW * 1.18,
          baseY - height * 0.16,
          baseX - halfW * 0.92 + tipDx * 0.35,
          baseY - height * 0.62,
          baseX + tipDx,
          baseY - height
        );
        ctx.bezierCurveTo(
          baseX + halfW * 0.92 + tipDx * 0.35,
          baseY - height * 0.62,
          baseX + halfW * 1.18,
          baseY - height * 0.16,
          baseX,
          baseY
        );
        ctx.closePath();
      };

      // Outer warm orange-amber halo teardrop
      const outerFlameGrad = ctx.createLinearGradient(wickX, wickY, wickX + sway, wickY - flameH * 1.15);
      outerFlameGrad.addColorStop(0, `rgba(255, 168, 52, ${(0.88 * litAlpha).toFixed(3)})`);
      outerFlameGrad.addColorStop(0.55, `rgba(255, 208, 92, ${(0.68 * litAlpha).toFixed(3)})`);
      outerFlameGrad.addColorStop(1, `rgba(255, 232, 142, ${(0.14 * litAlpha).toFixed(3)})`);
      ctx.fillStyle = outerFlameGrad;
      drawTeardrop(wickX, wickY + scale * 0.8, flameW * 1.32, flameH * 1.14, sway * 1.15);
      ctx.fill();

      // Main bright golden flame body
      const mainFlameGrad = ctx.createLinearGradient(wickX, wickY, wickX + sway, wickY - flameH * 1.04);
      mainFlameGrad.addColorStop(0, `rgba(255, 224, 124, ${(0.98 * litAlpha).toFixed(3)})`);
      mainFlameGrad.addColorStop(0.38, `rgba(255, 248, 198, ${(0.99 * litAlpha).toFixed(3)})`);
      mainFlameGrad.addColorStop(0.78, `rgba(255, 236, 152, ${(0.96 * litAlpha).toFixed(3)})`);
      mainFlameGrad.addColorStop(1, `rgba(255, 196, 84, ${(0.62 * litAlpha).toFixed(3)})`);
      ctx.fillStyle = mainFlameGrad;
      drawTeardrop(wickX, wickY, flameW * 1.02, flameH * 1.04, sway);
      ctx.fill();

      // Luminous cream-white hot core
      const coreGrad = ctx.createLinearGradient(wickX, wickY - flameH * 0.06, wickX + sway * 0.5, wickY - flameH * 0.82);
      coreGrad.addColorStop(0, `rgba(255, 255, 244, ${(1.0 * litAlpha).toFixed(3)})`);
      coreGrad.addColorStop(0.68, `rgba(255, 252, 226, ${(0.98 * litAlpha).toFixed(3)})`);
      coreGrad.addColorStop(1, `rgba(255, 242, 188, ${(0.38 * litAlpha).toFixed(3)})`);
      ctx.fillStyle = coreGrad;
      drawTeardrop(wickX, wickY - flameH * 0.05, flameW * 0.62, flameH * 0.78, sway * 0.55);
      ctx.fill();

      // Additive incandescent bloom over the flame center so it stays vivid even under corner vignette
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawGlowSprite(
        ctx,
        'ember',
        '255, 236, 168',
        wickX + sway * 0.3,
        wickY - flameH * 0.45,
        flameW * 2.8,
        flameH * 1.15,
        0.72 * litAlpha
      );
      ctx.restore();

      // Tiny bright incandescent bead where flame meets the wick tip
      ctx.fillStyle = `rgba(255, 254, 240, ${(0.96 * litAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(wickX, wickY - scale * 1.4, flameW * 0.36, flameW * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Daytime stoke flare on top of shop-day.avif's already-painted lit flame
      ctx.globalCompositeOperation = 'screen';
      const boostRad = bulbRy * (2.6 + candleEnergy * 0.8);
      drawGlowSprite(ctx, 'soft', '255, 210, 118', bulbX, bulbY + bulbRy * 0.1, boostRad, boostRad, 0.34 * litAlpha);
      drawGlowSprite(
        ctx,
        'ember',
        '255, 244, 198',
        wickX + sway * 0.4,
        wickY - flameH * 0.48,
        flameW * 2.1,
        flameH * 0.95,
        0.52 * litAlpha
      );
    }

    ctx.restore();
  }

  function draw(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    seconds: number,
    inStreet: boolean,
    night: boolean,
    slow: boolean
  ) {
    ctx.save();

    // 0. Persistent lit kerosene lamp flame & illuminated glass chimney (night lit state + day stoke flare)
    if (!inStreet) {
      drawKeroseneLampLit(ctx, viewW, viewH, seconds, night, slow);
    }

    // 1. Focused prop hover / linked aura (soft cinematic additive light + delicate rim)
    if (!inStreet && lastFocusedProp && hoverFade > 0.01) {
      const def = propDefById(lastFocusedProp);
      const [px, py] = backdropToScreen(def.bx, def.by, viewW, viewH);
      const scale = Math.max(viewW / BACKDROP_W, viewH / BACKDROP_H);
      const rad = Math.max(def.rx * BACKDROP_W, def.ry * BACKDROP_H) * scale * 0.92;
      const pulse = slow ? 0.85 : 0.8 + 0.2 * Math.sin(seconds * 3.8);
      const rgb = night ? def.nightAuraRgb : def.auraRgb;
      const isLinked = Boolean(linkedProp && linkedProp === lastFocusedProp);
      const strength = (isLinked ? 0.28 : 0.17) * hoverFade * pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      drawGlowSprite(ctx, 'soft', rgb, px, py, rad * 1.18, rad * 1.18, strength);
      ctx.restore();

      // Subtle breathing dashed focus ring for linked gameplay actions
      if (isLinked) {
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb}, ${(0.42 * hoverFade * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.ellipse(
          px,
          py,
          def.rx * BACKDROP_W * scale * 0.72,
          def.ry * BACKDROP_H * scale * 0.72,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Full-room warmth / ward / upgrade / omen sweeps
    for (const sw of sweeps) {
      const p = sw.age / sw.life;
      const env = Math.sin(p * Math.PI);
      ctx.save();
      if (sw.kind === 'warmth') {
        ctx.globalCompositeOperation = 'screen';
        const [kx, ky] = backdropToScreen(KEROSENE_WICK_BX, KEROSENE_BULB_BY + 0.015, viewW, viewH);
        const g = ctx.createRadialGradient(kx, ky, 16, kx, ky, Math.max(viewW, viewH) * 0.85);
        g.addColorStop(0, `rgba(248, 186, 98, ${(0.18 * env).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(218, 128, 56, ${(0.07 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'upgrade') {
        ctx.globalCompositeOperation = 'screen';
        const bandY = viewH * (1.1 - p * 1.35);
        const g = ctx.createLinearGradient(0, bandY - 120, 0, bandY + 120);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(0.5, `rgba(246, 198, 114, ${(0.24 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'ward') {
        ctx.globalCompositeOperation = 'screen';
        const [dx, dy] = backdropToScreen(0.5, 0.5, viewW, viewH);
        const r = 40 + p * Math.min(viewW, viewH) * 0.45;
        const g = ctx.createRadialGradient(dx, dy, r * 0.2, dx, dy, r);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.75, `rgba(224, 72, 54, ${(0.24 * (1 - p)).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'omen') {
        const rad = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.48,
          Math.min(viewW, viewH) * 0.18,
          viewW * 0.5,
          viewH * 0.48,
          Math.max(viewW, viewH) * 0.72
        );
        rad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rad.addColorStop(1, `rgba(12, 26, 34, ${(0.56 * env).toFixed(3)})`);
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (sw.kind === 'window_beam' && sw.x !== undefined && sw.y !== undefined) {
        ctx.globalCompositeOperation = 'screen';
        const dir = sw.dir ?? 1;
        const beamRGB = sw.eerie ? '128, 198, 206' : '236, 218, 178';
        const bx = sw.x;
        const by = sw.y - 90;
        const g = ctx.createLinearGradient(bx, by, bx + dir * 210, by + 290);
        g.addColorStop(0, `rgba(${beamRGB}, ${(0.24 * env).toFixed(3)})`);
        g.addColorStop(0.65, `rgba(${beamRGB}, ${(0.09 * env).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 52, by);
        ctx.lineTo(bx + 52, by);
        ctx.lineTo(bx + dir * 220 + 78, by + 290);
        ctx.lineTo(bx + dir * 130 - 52, by + 290);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Expanding ripples (acoustic bell waves, wood knocks, ward rings, mist taps)
    for (const r of ripples) {
      const p = r.age / r.life;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const radius = r.r0 + (r.r1 - r.r0) * ease;
      const alpha = (1 - p) * 0.62;
      ctx.save();
      ctx.strokeStyle = `rgba(${r.rgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = r.lineWidth * (1 - p * 0.45);
      if (r.dashed) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, radius, radius * r.squashY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Particles: pass A (source-over smoke & paper), pass B (batched screen embers/sparks)
    let hasScreenParticles = false;
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      if (pt.kind !== 'smoke' && pt.kind !== 'paper') {
        hasScreenParticles = true;
        continue;
      }
      const p = pt.age / pt.life;
      const env = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      const a = Math.max(0, pt.alpha * env);
      if (a <= 0.008) continue;

      if (pt.kind === 'smoke') {
        drawGlowSprite(ctx, 'smoke', pt.rgb, pt.x, pt.y, pt.size, pt.size, a);
      } else {
        const tilt = 0.28 + 0.72 * Math.abs(Math.cos(pt.rot * 1.4));
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.scale(1, tilt);
        ctx.fillStyle = `rgba(${pt.rgb}, ${a.toFixed(3)})`;
        ctx.fillRect(-pt.size * 0.55, -pt.size * 0.8, pt.size * 1.1, pt.size * 1.6);
        if (pt.hasHole) {
          ctx.fillStyle = 'rgba(8, 12, 16, 0.65)';
          ctx.fillRect(-pt.size * 0.16, -pt.size * 0.16, pt.size * 0.32, pt.size * 0.32);
        }
        ctx.restore();
      }
    }

    if (hasScreenParticles || glints.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (pt.kind === 'smoke' || pt.kind === 'paper') continue;
        const p = pt.age / pt.life;
        const env = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
        const a = Math.max(0, pt.alpha * env);
        if (a <= 0.008) continue;
        const rad = pt.size * 3.1;
        drawGlowSprite(ctx, 'ember', pt.rgb, pt.x, pt.y, rad, rad, a);
      }

      // 5. Eerie twin-eye glints on paper horse / paper doll
      for (const gl of glints) {
        const p = gl.age / gl.life;
        const env = Math.sin(p * Math.PI);
        for (const ox of [-gl.twinOffset * 0.5, gl.twinOffset * 0.5]) {
          drawGlowSprite(ctx, 'ember', gl.rgb, gl.x + ox, gl.y, 11, 11, 0.92 * env);
        }
      }
      ctx.restore();
    }

    // 6. Subtle cinnabar/jade seal watermarks on counter/door/burner
    for (const sl of seals) {
      const p = sl.age / sl.life;
      const fade = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.3);
      const sc = 1.24 - Math.min(1, p * 2.5) * 0.24;
      const half = sl.size * 0.5;
      ctx.save();
      ctx.translate(sl.x, sl.y - p * 12);
      ctx.scale(sc, sc);
      ctx.globalAlpha = fade * 0.62;
      ctx.strokeStyle = `rgba(${sl.rgb}, 0.92)`;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-half, -half, sl.size, sl.size);
      ctx.strokeRect(-half + 3.5, -half + 3.5, sl.size - 7, sl.size - 7);
      ctx.fillStyle = `rgba(${sl.rgb}, 0.96)`;
      ctx.font = `700 ${Math.round(sl.size * 0.56)}px "Songti SC","STSong","Noto Serif CJK SC",serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sl.char, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    hitTestProp,
    updatePointer,
    clearPointer,
    setLinkedProp,
    getPointerWake,
    isNightLampLit: () => nightLampLit,
    triggerPropFx,
    triggerTapRipple,
    triggerActionFx,
    update,
    draw
  };
}
