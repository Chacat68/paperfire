export type GlowSpriteKind = 'smoke' | 'ember' | 'soft';

const SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

function getOrCreateSprite(kind: GlowSpriteKind, rgb: string): HTMLCanvasElement {
  const key = `${kind}:${rgb}`;
  const cached = SPRITE_CACHE.get(key);
  if (cached) return cached;

  const size = kind === 'soft' ? 96 : 64;
  const half = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const sctx = canvas.getContext('2d');
  if (sctx) {
    const g = sctx.createRadialGradient(half, half, 0.5, half, half, half);
    if (kind === 'smoke') {
      g.addColorStop(0, `rgba(${rgb}, 0.72)`);
      g.addColorStop(0.6, `rgba(${rgb}, 0.25)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
    } else if (kind === 'ember') {
      g.addColorStop(0, 'rgba(255, 246, 224, 1)');
      g.addColorStop(0.42, `rgba(${rgb}, 0.78)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
    } else {
      g.addColorStop(0, `rgba(${rgb}, 1)`);
      g.addColorStop(0.52, `rgba(${rgb}, 0.42)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
    }
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, size, size);
  }
  SPRITE_CACHE.set(key, canvas);
  return canvas;
}

/** Draws a cached radial glow/smoke/ember sprite with zero per-frame gradient allocations. */
export function drawGlowSprite(
  ctx: CanvasRenderingContext2D,
  kind: GlowSpriteKind,
  rgb: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number
): void {
  if (alpha <= 0.004 || rx <= 0.5 || ry <= 0.5) return;
  const sprite = getOrCreateSprite(kind, rgb);
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * Math.min(1, Math.max(0, alpha));
  ctx.drawImage(sprite, cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.globalAlpha = prevAlpha;
}
