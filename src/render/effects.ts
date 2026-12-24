// SPDX-License-Identifier: GPL-3.0-or-later
//
// Short-lived marks over the map: a sparkle where something was finished, a puff of dust where
// something was knocked down or dug, a small sign rising where something was gathered in. They are
// feedback for an action, so under reduced motion they are still shown, as a still mark that fades.
//
// Effects live for about a second and run on the wall clock, not the game's, so that one set off while
// the game is paused still plays and ends.
import type { Ctx2D } from '../art';
import type { TileRect, ViewTransform } from './camera';

export type EffectKind = 'sparkle' | 'dust' | 'rise';

/** How long each kind lasts, in milliseconds. */
const LIFE: Record<EffectKind, number> = { sparkle: 900, dust: 750, rise: 1100 };

/** Effects alive at once; when all are in use the oldest gives way. */
export const EFFECT_CAP = 48;

interface Effect {
  kind: EffectKind;
  /** Tile the effect is centred on. */
  x: number;
  y: number;
  /** Wall-clock time it began, or -1 until the first frame that shows it. */
  born: number;
  live: boolean;
}

const SPARK = '#fff3b0';
const SPARK_RIM = 'rgba(110,70,10,0.85)';
const DUST = 'rgba(214,190,150,0.8)';
const DUST_RIM = 'rgba(90,70,50,0.55)';
const RISE = '#ffffff';
const RISE_RIM = 'rgba(20,14,10,0.85)';

/** A four-pointed star centred on (x, y). */
function star(c: Ctx2D, x: number, y: number, r: number): void {
  const waist = r * 0.28;
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + waist, y - waist);
  c.lineTo(x + r, y);
  c.lineTo(x + waist, y + waist);
  c.lineTo(x, y + r);
  c.lineTo(x - waist, y + waist);
  c.lineTo(x - r, y);
  c.lineTo(x - waist, y - waist);
  c.closePath();
  c.fillStyle = SPARK;
  c.fill();
  c.strokeStyle = SPARK_RIM;
  c.stroke();
}

/** Five stars flying out from the centre and twinkling away. */
function drawSparkle(c: Ctx2D, cx: number, cy: number, px: number, t: number, still: boolean): void {
  const spread = still ? 0.6 : t;
  c.lineWidth = Math.max(1, px / 32);
  for (let k = 0; k < 5; k++) {
    const angle = k * 1.257 + 0.4;
    const reach = px * (0.2 + 0.55 * spread);
    const size = px * 0.17 * (still ? 1 : 0.6 + 0.4 * Math.sin(t * 9 + k * 2));
    star(c, cx + Math.cos(angle) * reach, cy - px * 0.3 * spread + Math.sin(angle) * reach * 0.7, size);
  }
}

/** Three puffs rolling outwards along the ground and thinning. */
function drawDust(c: Ctx2D, cx: number, cy: number, px: number, t: number, still: boolean): void {
  const spread = still ? 0.5 : t;
  c.lineWidth = Math.max(1, px / 32);
  c.fillStyle = DUST;
  c.strokeStyle = DUST_RIM;
  for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.arc(
      cx + k * px * (0.18 + 0.4 * spread),
      cy + px * 0.25 - px * 0.2 * spread * (k === 0 ? 1.4 : 1),
      px * (0.14 + 0.2 * spread),
      0,
      Math.PI * 2,
    );
    c.fill();
    c.stroke();
  }
}

/** A plus sign climbing from the tile: something was added to the stores. */
function drawRise(c: Ctx2D, cx: number, cy: number, px: number, t: number, still: boolean): void {
  const y = cy - px * (still ? 0.5 : 0.2 + 0.9 * t);
  const arm = px * 0.2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(cx - arm, y);
  c.lineTo(cx + arm, y);
  c.moveTo(cx, y - arm);
  c.lineTo(cx, y + arm);
  c.lineWidth = Math.max(4, px / 7);
  c.strokeStyle = RISE_RIM;
  c.stroke();
  c.lineWidth = Math.max(2, px / 14);
  c.strokeStyle = RISE;
  c.stroke();
}

export class Effects {
  private readonly pool: Effect[] = [];
  private next = 0;
  private alive = 0;

  constructor() {
    for (let i = 0; i < EFFECT_CAP; i++)
      this.pool.push({ kind: 'sparkle', x: 0, y: 0, born: -1, live: false });
  }

  get count(): number {
    return this.alive;
  }

  add(kind: EffectKind, tileX: number, tileY: number): void {
    const e = this.pool[this.next] as Effect;
    this.next = (this.next + 1) % EFFECT_CAP;
    if (!e.live) this.alive++;
    e.kind = kind;
    e.x = tileX;
    e.y = tileY;
    e.born = -1;
    e.live = true;
  }

  clear(): void {
    for (const e of this.pool) e.live = false;
    this.alive = 0;
  }

  /** Draws the effects in view at wall-clock time `now` and retires those that have run their course. */
  draw(c: Ctx2D, view: ViewTransform, tiles: TileRect, now: number, reducedMotion: boolean): void {
    if (this.alive === 0) return;
    const px = view.tilePx;
    for (let i = 0; i < EFFECT_CAP; i++) {
      const e = this.pool[i] as Effect;
      if (!e.live) continue;
      if (e.born < 0) e.born = now;
      const t = (now - e.born) / LIFE[e.kind];
      if (t >= 1) {
        e.live = false;
        this.alive--;
        continue;
      }
      if (e.x < tiles.x0 - 1 || e.x > tiles.x1 || e.y < tiles.y0 - 1 || e.y > tiles.y1 + 1) continue;
      const cx = (e.x + 0.5) * px - view.left;
      const cy = (e.y + 0.5) * px - view.top;
      // Full strength for the first half, then fading out.
      c.globalAlpha = t < 0.5 ? 1 : 2 - 2 * t;
      if (e.kind === 'sparkle') drawSparkle(c, cx, cy, px, t, reducedMotion);
      else if (e.kind === 'dust') drawDust(c, cx, cy, px, t, reducedMotion);
      else drawRise(c, cx, cy, px, t, reducedMotion);
    }
    c.globalAlpha = 1;
  }
}
