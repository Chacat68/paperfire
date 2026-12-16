import type { StreetShopId } from '../data/types';
import type { WeatherCategory, WeatherEffect } from '../engine/weather';
import { backdropToScreen } from './shopInteractFx';

export interface StreetStorefrontAnchor {
  shopId: StreetShopId;
  zone: 'front' | 'back';
  bx: number;
  by: number;
  wFrac: number;
  hFrac: number;
  glowRgb: string;
  lanterns: Array<[number, number]>;
}

export const STREET_STOREFRONTS: Record<StreetShopId, StreetStorefrontAnchor> = {
  grocery: {
    shopId: 'grocery',
    zone: 'front',
    bx: 0.145,
    by: 0.64,
    wFrac: 0.21,
    hFrac: 0.34,
    glowRgb: '246, 178, 88',
    lanterns: [[0.178, 0.568]]
  },
  clinic: {
    shopId: 'clinic',
    zone: 'front',
    bx: 0.398,
    by: 0.635,
    wFrac: 0.21,
    hFrac: 0.34,
    glowRgb: '148, 214, 212',
    lanterns: [[0.435, 0.61]]
  },
  tailor: {
    shopId: 'tailor',
    zone: 'front',
    bx: 0.635,
    by: 0.635,
    wFrac: 0.21,
    hFrac: 0.34,
    glowRgb: '244, 168, 86',
    lanterns: [[0.672, 0.595]]
  },
  incense: {
    shopId: 'incense',
    zone: 'front',
    bx: 0.955,
    by: 0.67,
    wFrac: 0.12,
    hFrac: 0.32,
    glowRgb: '226, 86, 56',
    lanterns: [[0.955, 0.69]]
  },
  teahouse: {
    shopId: 'teahouse',
    zone: 'back',
    bx: 0.232,
    by: 0.60,
    wFrac: 0.22,
    hFrac: 0.36,
    glowRgb: '246, 182, 92',
    lanterns: [
      [0.16, 0.55],
      [0.305, 0.55]
    ]
  },
  bookstore: {
    shopId: 'bookstore',
    zone: 'back',
    bx: 0.452,
    by: 0.61,
    wFrac: 0.18,
    hFrac: 0.32,
    glowRgb: '238, 174, 96',
    lanterns: [[0.465, 0.65]]
  },
  shrine: {
    shopId: 'shrine',
    zone: 'back',
    bx: 0.662,
    by: 0.58,
    wFrac: 0.21,
    hFrac: 0.38,
    glowRgb: '228, 76, 52',
    lanterns: [
      [0.595, 0.47],
      [0.728, 0.47]
    ]
  },
  alley: {
    shopId: 'alley',
    zone: 'back',
    bx: 0.865,
    by: 0.59,
    wFrac: 0.18,
    hFrac: 0.38,
    glowRgb: '146, 206, 208',
    lanterns: [[0.955, 0.72]]
  }
};

export interface WeatherVisualSpec {
  category: WeatherCategory;
  rainy: boolean;
  foggy: boolean;
  windy: boolean;
  bloodMoon: boolean;
  finale: boolean;
}

export function resolveWeatherVisualSpec(weather: WeatherEffect): WeatherVisualSpec {
  const label = weather.label;
  const rainy = weather.category === 'damp' || label.includes('雨') || label.includes('潮');
  const foggy = weather.category === 'fog' || label.includes('雾');
  const bloodMoon = label.includes('血月') || label.includes('阴市');
  const windy = weather.category === 'omen' && !bloodMoon;
  const finale = weather.category === 'finale';
  return {
    category: weather.category,
    rainy,
    foggy,
    windy,
    bloodMoon,
    finale
  };
}

interface StreetWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  age: number;
  life: number;
  rgb: string;
  kind: 'smoke' | 'spark' | 'leaf';
}

interface RainSplash {
  bx: number;
  by: number;
  age: number;
  life: number;
  maxR: number;
}

interface EntryBurst {
  shopId: StreetShopId;
  age: number;
  life: number;
}

export function createWeatherStreetController() {
  let seed = 48271;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Pre-seeded deterministic rain drops & gale ash motes
  const rainSeeds = Array.from({ length: 48 }, () => ({
    x: rand(),
    y: rand(),
    speed: 0.75 + rand() * 0.55,
    len: 22 + rand() * 24,
    alpha: 0.16 + rand() * 0.2
  }));

  const windSeeds = Array.from({ length: 24 }, () => ({
    x: rand(),
    y: 0.12 + rand() * 0.76,
    speed: 0.24 + rand() * 0.28,
    phase: rand() * Math.PI * 2,
    size: 1.4 + rand() * 2.1,
    isEmber: rand() < 0.35
  }));

  const wisps: StreetWisp[] = [];
  const splashes: RainSplash[] = [];
  const bursts: EntryBurst[] = [];

  let hoveredShop: StreetShopId | null = null;
  let lastHoveredShop: StreetShopId | null = null;
  let hoverFade = 0;
  let nextAmbientWispAt = 0;
  let nextHoverSparkAt = 0;
  let nextSplashAt = 0;

  function setHoveredStreetShop(shopId: StreetShopId | null) {
    hoveredShop = shopId;
  }

  function triggerStreetEnterFx(shopId: StreetShopId) {
    bursts.push({ shopId, age: 0, life: 0.78 });
    while (bursts.length > 4) bursts.shift();
  }

  function update(
    dt: number,
    seconds: number,
    viewW: number,
    viewH: number,
    inStreet: boolean,
    inBackStreet: boolean,
    weather: WeatherEffect,
    slow: boolean
  ): { weatherLanternSway: number } {
    const spec = resolveWeatherVisualSpec(weather);

    // Smooth hover fade for storefront glow
    if (inStreet && hoveredShop) {
      lastHoveredShop = hoveredShop;
      hoverFade = Math.min(1, hoverFade + dt * 5.6);
      if (!slow && seconds >= nextHoverSparkAt) {
        const anchor = STREET_STOREFRONTS[hoveredShop];
        if (anchor && (anchor.zone === 'back') === inBackStreet) {
          const [sx, sy] = backdropToScreen(anchor.bx, anchor.by + 0.04, viewW, viewH);
          wisps.push({
            x: sx + (rand() - 0.5) * viewW * 0.09,
            y: sy + (rand() - 0.5) * 28,
            vx: (rand() - 0.5) * 14,
            vy: -(18 + rand() * 24),
            size: 1.8 + rand() * 1.8,
            alpha: 0.55,
            age: 0,
            life: 0.85 + rand() * 0.5,
            rgb: anchor.glowRgb,
            kind: 'spark'
          });
        }
        nextHoverSparkAt = seconds + 0.16;
      }
    } else {
      hoverFade = Math.max(0, hoverFade - dt * 4.5);
      if (hoverFade <= 0.01) lastHoveredShop = null;
    }

    // Living ambient street wisps (incense smoke at incense shop / shrine, tea steam at teahouse, leaves at alley)
    if (inStreet && !slow && seconds >= nextAmbientWispAt) {
      if (!inBackStreet) {
        // 对门香火店青烟
        const [ix, iy] = backdropToScreen(0.955, 0.645, viewW, viewH);
        wisps.push({
          x: ix + (rand() - 0.5) * 10,
          y: iy,
          vx: (rand() - 0.5) * 8,
          vy: -(22 + rand() * 18),
          size: 10 + rand() * 10,
          alpha: 0.24,
          age: 0,
          life: 1.8 + rand() * 0.9,
          rgb: '176, 206, 204',
          kind: 'smoke'
        });
      } else {
        // 城隍香火堂大铁炉青烟
        const [sx, sy] = backdropToScreen(0.662, 0.635, viewW, viewH);
        wisps.push({
          x: sx + (rand() - 0.5) * 14,
          y: sy,
          vx: (rand() - 0.5) * 9,
          vy: -(26 + rand() * 20),
          size: 12 + rand() * 12,
          alpha: 0.28,
          age: 0,
          life: 2.0 + rand() * 0.9,
          rgb: '164, 210, 210',
          kind: 'smoke'
        });
        // 德昌茶楼暖白茶气
        if (rand() < 0.72) {
          const [tx, ty] = backdropToScreen(0.235, 0.645, viewW, viewH);
          wisps.push({
            x: tx + (rand() - 0.5) * 26,
            y: ty,
            vx: (rand() - 0.5) * 10,
            vy: -(16 + rand() * 14),
            size: 10 + rand() * 10,
            alpha: 0.18,
            age: 0,
            life: 1.7 + rand() * 0.8,
            rgb: '234, 216, 186',
            kind: 'smoke'
          });
        }
        // 老槐巷飘落枯叶 / 红绸细屑
        if (rand() < 0.45) {
          const [ax, ay] = backdropToScreen(0.84 + rand() * 0.14, 0.24 + rand() * 0.18, viewW, viewH);
          wisps.push({
            x: ax,
            y: ay,
            vx: -(12 + rand() * 18),
            vy: 18 + rand() * 18,
            size: 3.4 + rand() * 2.2,
            alpha: 0.55,
            age: 0,
            life: 2.4 + rand() * 1.1,
            rgb: rand() < 0.35 ? '194, 58, 46' : '156, 148, 122',
            kind: 'leaf'
          });
        }
      }
      nextAmbientWispAt = seconds + 0.34;
    }

    // Rain splash ripples on wet stones during damp/rain weather
    if (spec.rainy && !slow && seconds >= nextSplashAt) {
      if (inStreet) {
        splashes.push({
          bx: 0.08 + rand() * 0.84,
          by: 0.73 + rand() * 0.14,
          age: 0,
          life: 0.55 + rand() * 0.35,
          maxR: 12 + rand() * 14
        });
      } else {
        // Inside shop: raindrops splash right outside the open doorway threshold!
        splashes.push({
          bx: 0.41 + rand() * 0.18,
          by: 0.63 + rand() * 0.11,
          age: 0,
          life: 0.5 + rand() * 0.3,
          maxR: 9 + rand() * 10
        });
      }
      nextSplashAt = seconds + (inStreet ? 0.11 : 0.22);
      while (splashes.length > 18) splashes.shift();
    }

    // Advance wisps
    for (let i = wisps.length - 1; i >= 0; i--) {
      const w = wisps[i];
      w.age += dt;
      if (w.age >= w.life) {
        wisps.splice(i, 1);
        continue;
      }
      if (w.kind === 'smoke') {
        w.x += (w.vx + Math.sin(seconds * 1.6 + i) * 10) * dt;
        w.y += w.vy * dt;
        w.size += dt * 13;
      } else if (w.kind === 'leaf') {
        w.x += (w.vx + Math.sin(seconds * 2.6 + i * 1.7) * 18) * dt;
        w.y += w.vy * dt;
      } else {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
      }
    }
    while (wisps.length > 72) wisps.shift();

    for (let i = splashes.length - 1; i >= 0; i--) {
      splashes[i].age += dt;
      if (splashes[i].age >= splashes[i].life) splashes.splice(i, 1);
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      bursts[i].age += dt;
      if (bursts[i].age >= bursts[i].life) bursts.splice(i, 1);
    }

    const weatherLanternSway =
      slow || !spec.windy
        ? 0
        : Math.sin(seconds * 2.9) * 8 + Math.sin(seconds * 5.1) * 3.5;

    return { weatherLanternSway };
  }

  /** Draws storefront hover glows, ambient street smoke/tea/leaves & doorway entry bursts */
  function drawStreetLivingFx(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    seconds: number,
    inBackStreet: boolean,
    hasHeroPortrait: boolean,
    slow: boolean
  ) {
    ctx.save();

    // 1. Storefront hover highlight aura + welcoming doorway lantern boost (hidden when hero portrait is active)
    if (!hasHeroPortrait && lastHoveredShop && hoverFade > 0.01) {
      const anchor = STREET_STOREFRONTS[lastHoveredShop];
      if (anchor && (anchor.zone === 'back') === inBackStreet) {
        const [cx, cy] = backdropToScreen(anchor.bx, anchor.by, viewW, viewH);
        const pulse = slow ? 0.85 : 0.82 + 0.18 * Math.sin(seconds * 3.6);
        const rx = viewW * anchor.wFrac * 0.56;
        const ry = viewH * anchor.hFrac * 0.58;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        // Warm doorway flood
        const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(rx, ry) * 1.25);
        g.addColorStop(0, `rgba(${anchor.glowRgb}, ${(0.28 * hoverFade * pulse).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${anchor.glowRgb}, ${(0.1 * hoverFade * pulse).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);

        // Extra lantern flare right on that shop's painted lanterns
        for (const [lbx, lby] of anchor.lanterns) {
          const [lx, ly] = backdropToScreen(lbx, lby, viewW, viewH);
          const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, Math.min(viewW, viewH) * 0.14);
          lg.addColorStop(0, `rgba(255, 232, 182, ${(0.36 * hoverFade * pulse).toFixed(3)})`);
          lg.addColorStop(0.45, `rgba(${anchor.glowRgb}, ${(0.2 * hoverFade * pulse).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx, ly, Math.min(viewW, viewH) * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 2. Storefront entry burst ripple when stepping into a shop
    for (const b of bursts) {
      const anchor = STREET_STOREFRONTS[b.shopId];
      if (!anchor || (anchor.zone === 'back') !== inBackStreet) continue;
      const [cx, cy] = backdropToScreen(anchor.bx, anchor.by, viewW, viewH);
      const p = b.age / b.life;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const r = 18 + ease * 140;
      ctx.save();
      ctx.strokeStyle = `rgba(${anchor.glowRgb}, ${((1 - p) * 0.65).toFixed(3)})`;
      ctx.lineWidth = 2.0 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Ambient smoke, tea steam, hover sparks & drifting locust leaves
    for (const w of wisps) {
      const p = w.age / w.life;
      const env = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
      const a = Math.max(0, w.alpha * env);
      if (a <= 0.008) continue;

      if (w.kind === 'smoke') {
        const g = ctx.createRadialGradient(w.x, w.y, 1, w.x, w.y, w.size);
        g.addColorStop(0, `rgba(${w.rgb}, ${(a * 0.72).toFixed(3)})`);
        g.addColorStop(0.6, `rgba(${w.rgb}, ${(a * 0.24).toFixed(3)})`);
        g.addColorStop(1, `rgba(${w.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (w.kind === 'leaf') {
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(seconds * 1.8 + w.age * 2.4);
        ctx.fillStyle = `rgba(${w.rgb}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, w.size * 1.4, w.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(w.x, w.y, 0.5, w.x, w.y, w.size * 2.8);
        g.addColorStop(0, `rgba(255, 248, 228, ${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(${w.rgb}, ${(a * 0.75).toFixed(3)})`);
        g.addColorStop(1, `rgba(${w.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.size * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /** Draws live weather layer matched to getWeatherEffect(state.day) inside shop & on street */
  function drawWeatherLayer(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    seconds: number,
    inStreet: boolean,
    night: boolean,
    weather: WeatherEffect,
    slow: boolean
  ) {
    const spec = resolveWeatherVisualSpec(weather);
    ctx.save();

    // 1. 返潮/细雨：斜织冷雨丝（铺内自动裁剪到门框与左右格窗，街巷全天飘雨）+ 石板水花涟漪
    if (spec.rainy) {
      ctx.save();
      if (!inStreet) {
        // Clip rain strictly to the exterior doorway + left/right lattice window openings!
        ctx.beginPath();
        const [d1x, d1y] = backdropToScreen(0.39, 0.24, viewW, viewH);
        const [d2x, d2y] = backdropToScreen(0.61, 0.79, viewW, viewH);
        ctx.rect(d1x, d1y, d2x - d1x, d2y - d1y);
        const [wl1x, wl1y] = backdropToScreen(0.22, 0.27, viewW, viewH);
        const [wl2x, wl2y] = backdropToScreen(0.355, 0.59, viewW, viewH);
        ctx.rect(wl1x, wl1y, wl2x - wl1x, wl2y - wl1y);
        const [wr1x, wr1y] = backdropToScreen(0.645, 0.27, viewW, viewH);
        const [wr2x, wr2y] = backdropToScreen(0.78, 0.59, viewW, viewH);
        ctx.rect(wr1x, wr1y, wr2x - wr1x, wr2y - wr1y);
        ctx.clip();
      }

      ctx.lineWidth = inStreet ? 1.15 : 1.0;
      const rainRgb = night ? '152, 206, 214' : '178, 216, 220';
      const rainCount = inStreet ? rainSeeds.length : 30;
      for (let i = 0; i < rainCount; i++) {
        const drop = rainSeeds[i];
        const t = slow ? drop.y : (drop.y + seconds * drop.speed) % 1;
        const xFrac = slow ? drop.x : (drop.x - seconds * drop.speed * 0.18 + 10) % 1;
        const rx = xFrac * viewW;
        const ry = t * viewH;
        const a = drop.alpha * (inStreet ? 1.05 : 0.82);
        ctx.strokeStyle = `rgba(${rainRgb}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - drop.len * 0.24, ry + drop.len);
        ctx.stroke();
      }
      ctx.restore();

      // Ground raindrop splash ripples
      for (const sp of splashes) {
        const p = sp.age / sp.life;
        const [sx, sy] = backdropToScreen(sp.bx, sp.by, viewW, viewH);
        const r = 2 + p * sp.maxR;
        const a = (1 - p) * (inStreet ? 0.36 : 0.26);
        ctx.strokeStyle = `rgba(176, 220, 224, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. 浓雾封街 / 初雾：多层缓慢流动的青白雾带
    if (spec.foggy) {
      const fogBands = inStreet ? 4 : 3;
      for (let i = 0; i < fogBands; i++) {
        const drift = slow ? 0 : Math.sin(seconds * (0.28 + i * 0.08) + i * 2.1) * viewW * 0.14;
        const fx = viewW * (0.22 + i * 0.22) + drift;
        const fy = viewH * (inStreet ? 0.66 + (i % 2) * 0.09 : 0.56 + (i % 2) * 0.12);
        const rad = viewW * (inStreet ? 0.32 : 0.25);
        const a = (night ? 0.14 : 0.12) * (inStreet ? 1.15 : 0.9);
        const g = ctx.createRadialGradient(fx, fy, 18, fx, fy, rad);
        g.addColorStop(0, `rgba(148, 198, 200, ${a.toFixed(3)})`);
        g.addColorStop(0.58, `rgba(104, 158, 164, ${(a * 0.42).toFixed(3)})`);
        g.addColorStop(1, 'rgba(104, 158, 164, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(fx, fy, rad, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. 煞风 / 阴风 / 戏风：斜向疾掠冷风细线与纸灰/火星
    if (spec.windy) {
      for (const w of windSeeds) {
        const t = slow ? w.x : (w.x + seconds * w.speed) % 1;
        const wx = t * viewW;
        const wy = w.y * viewH + Math.sin(seconds * 2.4 + w.phase) * 18;
        const env = Math.sin(t * Math.PI);
        if (w.isEmber && night) {
          ctx.fillStyle = `rgba(226, 86, 62, ${(0.42 * env).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(wx, wy, w.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(164, 210, 212, ${(0.18 * env).toFixed(3)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - 34, wy + 7);
          ctx.stroke();
        }
      }
    }

    // 4. 血月 / 十里阴市：天际与门外暗朱砂月晕 + 缓慢飘落纸灰
    if (spec.bloodMoon) {
      const pulse = slow ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 1.1);
      const [mx, my] = backdropToScreen(0.5, 0.28, viewW, viewH);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const bg = ctx.createRadialGradient(mx, my, 16, mx, my, Math.min(viewW, viewH) * 0.48);
      bg.addColorStop(0, `rgba(212, 46, 38, ${(0.22 + pulse * 0.08).toFixed(3)})`);
      bg.addColorStop(0.55, `rgba(148, 26, 22, ${(0.09 + pulse * 0.04).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 5. 阴阳交昼（终审大日）：左阳暖金尘 × 右阴青雾微光
    if (spec.finale) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const pulse = slow ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * 1.4);
      const leftG = ctx.createRadialGradient(viewW * 0.18, viewH * 0.36, 12, viewW * 0.18, viewH * 0.36, viewW * 0.34);
      leftG.addColorStop(0, `rgba(244, 184, 94, ${(0.16 + pulse * 0.05).toFixed(3)})`);
      leftG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = leftG;
      ctx.fillRect(0, 0, viewW, viewH);

      const rightG = ctx.createRadialGradient(viewW * 0.82, viewH * 0.36, 12, viewW * 0.82, viewH * 0.36, viewW * 0.34);
      rightG.addColorStop(0, `rgba(128, 198, 206, ${(0.16 + (1 - pulse) * 0.05).toFixed(3)})`);
      rightG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rightG;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    setHoveredStreetShop,
    triggerStreetEnterFx,
    update,
    drawStreetLivingFx,
    drawWeatherLayer
  };
}
