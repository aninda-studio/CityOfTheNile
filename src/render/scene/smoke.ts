// SPDX-License-Identifier: GPL-3.0-or-later
//
// Smoke over ovens, hearths and kilns: pale wood smoke that rises, spreads, thins and goes with the wind that
// moves everything else, and its faint shadow on the ground. Each plume is a handful of soft puffs whose place follows from the clock
// alone, so that nothing has to be remembered from frame to frame. With reduced motion the clock stands,
// and a still wisp is left.
import type { Texture } from 'pixi.js';
import type { Weather } from '../../life/types';
import type { SmokePoint } from '../pictures';
import { contextOf, makeSurface, releaseSurface } from '../surface';
import { LIFT, SHADOW_RIGHT, SHADOW_UP } from './light';
import type { SpritePool } from './pool';
import { surfaceTexture, type Uploader } from './textures';
import type { Frame } from './town';

/** Milliseconds a puff takes from the fire to nothing. */
const LIFE_MS = 7200;
/** Puffs in one plume, near and from afar. */
const PUFFS = 14;
const PUFFS_FAR = 7;
/** Below this tile size (device pixels) a plume is made of fewer puffs. */
const FAR_PX = 40;
/** Puffs drawn at once at most; plumes beyond that go without. */
const PUFFS_MAX = 480;
/** How dark a puff's shadow is beside the puff itself, how much wider, and at what age it is all there. */
const SHADOW_SHARE = 0.55;
const SHADOW_SPREAD = 1.4;
const SHADOW_WHOLE_AT = 0.3;

/** Where a puff is, in tiles from its fire on the map (`off` with the wind, `up` its height), how wide, and how dense. */
export interface Puff {
  off: number;
  up: number;
  radius: number;
  alpha: number;
}

/** The wind at which smoke leans as it does on an ordinary day. */
const USUAL_WIND = 0.5;

/**
 * A puff at `age` 0 (just risen) to 1 (gone). `size` is how thick the smoke is; `own` sets one puff apart from
 * another; `wind` as in `Weather`: in a calm the smoke stands up, in a fresh wind it lies down and is torn thin.
 */
export function puffAt(out: Puff, age: number, size: number, own: number, wind = USUAL_WIND): Puff {
  const blows = Math.min(2.4, wind / USUAL_WIND);
  // It leaves the fire quickly, slows as it cools, and the wind takes hold of it higher up.
  out.up = (size * 2.3 * (1 - (1 - age) ** 1.7)) / (0.7 + 0.3 * blows);
  out.off = size * blows * (0.1 * age + 1.25 * age * age) + Math.sin(age * 7 + own * 6.3) * 0.06 * age;
  out.radius = size * (0.07 + 0.4 * age ** 0.85) * (0.85 + 0.3 * own);
  const born = Math.min(1, age / 0.05);
  out.alpha = 0.85 * born * (1 - age) ** 1.35;
  return out;
}

/** Side of the picture of one puff, in pixels, and how many different ones there are. */
const PUFF_PX = 64;
const KINDS = 4;
/** Wood smoke in the afternoon sun, which stands to the left and a little below on the screen; and its far side. */
const LIT = '250,247,241';
const DIM = '158,151,148';

/** A small scatter that is the same every time. */
function scatter(n: number): number {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
}

/** One soft, uneven puff, lighter towards the sun. */
function puffTexture(chip: Uploader, kind: number): Texture {
  const surface = makeSurface(PUFF_PX, PUFF_PX);
  const c = contextOf(surface);
  const mid = PUFF_PX / 2;
  const blob = (x: number, y: number, r: number, tone: string, strength: number): void => {
    const glow = c.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(${tone},${strength})`);
    glow.addColorStop(0.5, `rgba(${tone},${strength * 0.45})`);
    glow.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = glow;
    c.fillRect(0, 0, PUFF_PX, PUFF_PX);
  };
  for (let k = 0; k < 7; k++) {
    const own = kind * 31 + k;
    const turn = k * 2.4 + kind;
    const off = mid * (0.12 + 0.34 * scatter(own));
    const r = mid * (0.34 + 0.24 * scatter(own + 50));
    const x = mid + Math.cos(turn) * off;
    const y = mid + Math.sin(turn) * off;
    blob(x + r * 0.22, y - r * 0.2, r, DIM, 0.34);
    blob(x - r * 0.16, y + r * 0.12, r * 0.9, LIT, 0.42);
  }
  const texture = surfaceTexture(surface, true);
  chip.upload(texture.source);
  releaseSurface(surface);
  return texture;
}

/** A fire in view: its place on the screen in device pixels, how high above the ground, its size, its own number. */
interface Fire {
  x: number;
  y: number;
  z: number;
  size: number;
  own: number;
  strength: number;
}

export class Smoke {
  private readonly fires: Fire[] = [];
  private count = 0;
  private wind = USUAL_WIND;
  /** Where the wind blows to: east and south. */
  private readonly towards = { x: 0, y: 1 };
  private readonly puff: Puff = { off: 0, up: 0, radius: 0, alpha: 0 };
  private readonly textures: Texture[] = [];

  constructor(
    private readonly pool: SpritePool,
    private readonly shadows: SpritePool,
    chip: Uploader,
  ) {
    for (let kind = 0; kind < KINDS; kind++) this.textures.push(puffTexture(chip, kind));
  }

  /** Plumes in this frame. */
  get plumes(): number {
    return this.count;
  }

  begin(): void {
    this.count = 0;
  }

  /**
   * Notes a fire. `x`, `y` is its building's corner on the screen; `own` tells one fire's smoke from
   * another's; `strength` below 1 thins the smoke of a fire that is going out.
   */
  add(x: number, y: number, tilePx: number, at: SmokePoint, own: number, strength = 1): void {
    if (strength <= 0) return;
    let fire = this.fires[this.count];
    if (!fire) {
      fire = { x: 0, y: 0, z: 0, size: 0, own: 0, strength: 1 };
      this.fires.push(fire);
    }
    const [px, py, pz, size] = at;
    fire.x = x + px * tilePx;
    fire.y = y + py * tilePx;
    fire.z = pz;
    fire.size = size;
    fire.own = scatter(own);
    fire.strength = strength;
    this.count++;
  }

  /** Puts down every puff of this frame, and its shadow. */
  fill(f: Frame, weather: Weather): void {
    this.wind = weather.wind;
    this.towards.x = Math.cos(weather.heading);
    this.towards.y = Math.sin(weather.heading);
    const each = f.view.tilePx < FAR_PX ? PUFFS_FAR : PUFFS;
    const clock = f.o.reducedMotion ? 0 : f.o.timeMs / LIFE_MS;
    const plumes = Math.min(this.count, Math.floor(PUFFS_MAX / each));
    this.pool.begin();
    for (let i = 0; i < plumes; i++) {
      const fire = this.fires[i] as Fire;
      for (let k = 0; k < each; k++) {
        const turn = clock + fire.own + k / each;
        this.put(f.view.tilePx, fire, turn, k, each);
      }
    }
    this.pool.end();
  }

  destroy(): void {
    for (const texture of this.textures) texture.destroy(true);
  }

  private put(tilePx: number, fire: Fire, turn: number, k: number, each: number): void {
    const own = scatter(k + fire.own * 97);
    const age = turn - Math.floor(turn);
    const p = puffAt(this.puff, age, fire.size, own, this.wind);
    const texture = this.textures[Math.floor(own * KINDS)] as Texture;
    const scale = (p.radius * 2 * tilePx) / PUFF_PX;
    const height = fire.z + p.up;
    const x = fire.x + p.off * this.towards.x * tilePx;
    const y = fire.y + p.off * this.towards.y * tilePx;
    // Fewer puffs have to be denser to make the same smoke.
    const alpha = p.alpha * fire.strength * (each === PUFFS ? 1 : 1.3);
    const puff = this.pool.put(texture, x, y - height * LIFT * tilePx, scale);
    puff.pivot.set(PUFF_PX / 2, PUFF_PX / 2);
    puff.alpha = Math.min(1, alpha);
    const shadow = this.shadows.put(
      texture,
      x + height * SHADOW_RIGHT * tilePx,
      y - height * SHADOW_UP * tilePx,
      scale * SHADOW_SPREAD,
    );
    shadow.pivot.set(PUFF_PX / 2, PUFF_PX / 2);
    // The young puffs are small and far apart: their shadows would be a row of dots.
    shadow.alpha = alpha * SHADOW_SHARE * Math.min(1, age / SHADOW_WHOLE_AT);
  }
}

/** For the tests: the number of puffs a plume has near and from afar, and of all together. */
export const PLUME = { near: PUFFS, far: PUFFS_FAR, most: PUFFS_MAX } as const;
