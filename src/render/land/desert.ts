// SPDX-License-Identifier: GPL-3.0-or-later
//
// The desert on both sides of the valley: the ragged line where the fields end and the sand begins, the dry
// valleys that come down through the cliffs and spread their gravel at the edge of the fields, and the cliffs
// in their steps, with broken stone at the foot. The rules know only bands of sand and of rock whose edges run
// nearly straight. All this is drawn into them by chance that falls the same way every time, and it moves no
// edge by as much as a tile, so that what looks like a field can be one.
// (docs/research/visual/land-plants.md: black land, low desert, drifting sand)
import { type MapState, Terrain } from '../../core/types';
import { chance, clamp, noise, spread, step } from './numbers';

/** What the bare rock of a place looks like beside the common tone, and how much sand the west wind brings. */
export interface Region {
  rock: readonly [number, number, number];
  drift: number;
}

const NORTH: Region = { rock: [1.08, 1.055, 0.97], drift: 0.25 };
const THEBES: Region = { rock: [0.86, 0.78, 0.69], drift: 0.25 };
/**
 * By mission. The hills south of Esna are of brown sandstone, the plateau of Saqqara of light yellow limestone with
 * softer beds between, that of Giza grey as cement with a touch of brown, the cliffs of Thebes light brown to reddish
 * brown. Of the hills at Lahun no description was found. From about 2350 BC sand blew in earnest, and at Thebes less.
 */
const REGIONS: Readonly<Record<string, Region>> = {
  m2: { rock: [0.88, 0.76, 0.62], drift: 0.25 },
  m5: { rock: [0.85, 0.89, 0.97], drift: 0.25 },
  m6: { rock: THEBES.rock, drift: 0.8 },
  m7: { rock: NORTH.rock, drift: 0.8 },
  m8: THEBES,
};
export const regionOf = (missionId: string | undefined): Region => REGIONS[missionId ?? ''] ?? NORTH;

/** Tiles of desert in each row, counted from the west and from the east edge of the map, and how many of them are rock. */
interface Side {
  west: boolean;
  desert: Float32Array;
  rock: Float32Array;
}

/** A dry valley: where it reaches the fields, and how far it goes back into the rock. */
interface DryValley {
  side: Side;
  y: number;
  seed: number;
  /** Tiles that it cuts into the rock. */
  into: number;
}

/** Fewer tiles of desert than this have no room for a dry valley. */
const ROOM = 4;
/** Half the width of its bed, in tiles, and by how much the fan at its mouth is wider. */
const BED = 0.72;
const FAN = { wide: 1.9, from: 4.5 };

const isDry = (terrain: number): boolean => terrain === Terrain.Sand || terrain === Terrain.Rock;

/** The counts of one side, evened out over a few rows. */
function sideOf(map: MapState, west: boolean): Side {
  const { w, h, terrain } = map;
  const desert = new Float32Array(h);
  const rock = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    const at = (k: number): number => terrain[y * w + (west ? k : w - 1 - k)] as number;
    let n = 0;
    while (n < w && at(n) === Terrain.Rock) n++;
    rock[y] = n;
    while (n < w && isDry(at(n))) n++;
    desert[y] = n;
  }
  const even = (a: Float32Array): Float32Array =>
    a.map((_, y) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += a[clamp(y + k, 0, h - 1)] as number;
      return sum / 5;
    });
  return { west, desert: even(desert), rock: even(rock) };
}

/** Where the dry valleys of a map come out: one every twenty tiles or thirty, never two opposite each other by rule. */
function valleysOf(map: MapState): DryValley[] {
  const { w, h } = map;
  const all: DryValley[] = [];
  for (const west of [true, false]) {
    const side = sideOf(map, west);
    const own = w * 131 + h * 17 + (west ? 1 : 2);
    let y = 5 + chance(1, own, 61) * 13;
    for (let k = 0; y < h - 4; k++) {
      const row = Math.floor(y);
      const wide = (side.desert[row] as number) - (side.rock[row] as number);
      if (wide >= ROOM && (side.rock[row] as number) >= 1)
        all.push({ side, y, seed: own + k * 7, into: 4 + chance(k, own, 63) * 5 });
      y += 17 + chance(k, own, 62) * 15;
    }
  }
  return all;
}

/** Tiles from a dry bed at which nothing is felt of it any more. */
const REACH = 4;

/**
 * How far inside the bed of a dry valley every sample lies, in tiles: 0 at its edge, less than 0 outside. The bed is
 * laid down as a row of round spots, close together, so that it is round where it ends.
 */
export function dryBeds(map: MapState, W: number, H: number, s: number): Float32Array {
  const out = new Float32Array(W * H).fill(-REACH);
  const { w, h } = map;
  for (const { side, y, seed, into } of valleysOf(map)) {
    const row = clamp(Math.floor(y), 0, h - 1);
    const all = side.desert[row] as number;
    const sand = all - (side.rock[row] as number);
    // Tiles from the edge of the fields into the desert, and the middle line that swings to and fro.
    for (let u = -1; u < sand + into; u += 0.3) {
      const middle = y + 3.2 * noise(u / 5.5, seed * 0.37, 71, 2) * step(-1, 5, u);
      const fan = u < FAN.from ? FAN.wide * ((FAN.from - u) / (FAN.from + 1)) ** 1.7 : 0;
      const half = (BED + fan) * (1 - 0.75 * step(sand, sand + into, u));
      if (u - half < -1) continue;
      const x = side.west ? all - u : w - all + u;
      const far = half + REACH;
      const [left, right] = [
        Math.max(0, Math.floor((x - far) * s)),
        Math.min(W - 1, Math.ceil((x + far) * s)),
      ];
      const [top, foot] = [
        Math.max(0, Math.floor((middle - far) * s)),
        Math.min(H - 1, Math.ceil((middle + far) * s)),
      ];
      for (let j = top; j <= foot; j++) {
        const dy = (j + 0.5) / s - middle;
        for (let k = left; k <= right; k++) {
          const dx = (k + 0.5) / s - x;
          const open = half - Math.sqrt(dx * dx + dy * dy);
          const i = j * W + k;
          if (open > (out[i] as number)) out[i] = open;
        }
      }
    }
  }
  return out;
}

/** The smaller of two distances, with the corner between them rounded over `wide` tiles. */
export function roundedLeast(a: number, b: number, wide: number): number {
  const t = clamp(0.5 + (0.5 * (b - a)) / wide, 0, 1);
  return b * (1 - t) + a * t - wide * t * (1 - t);
}

/**
 * Distance in tiles from every sample to the border of some kind of tiles, positive inside it. `share` is the
 * smooth share of that kind: close to the border it says itself where the line runs, finer than a tile.
 */
export function borderDistance(
  map: MapState,
  is: (terrain: number) => boolean,
  share: Float32Array,
  s: number,
): Float32Array {
  const { w, h, terrain } = map;
  const [W, H] = [w * s, h * s];
  const far = 1e4;
  const rough = new Float32Array(w * h);
  for (const inside of [true, false]) {
    const d = new Float32Array(w * h);
    for (let i = 0; i < d.length; i++) d[i] = is(terrain[i] as number) === inside ? far : 0;
    for (let i = 0; i < d.length; i++) near(d, i, i % w > 0 ? i - 1 : i, i >= w ? i - w : i);
    for (let i = d.length - 1; i >= 0; i--)
      near(d, i, i % w < w - 1 ? i + 1 : i, i < d.length - w ? i + w : i);
    for (let i = 0; i < d.length; i++)
      if (d[i] !== 0) rough[i] = clamp((d[i] as number) - 0.5, 0, 60) * (inside ? 1 : -1);
  }
  const wide = spread(rough, w, h, s);
  const out = new Float32Array(W * H);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const d = wide[i] as number;
      const t = step(0.5, 1.3, Math.abs(d));
      if (t >= 1) {
        out[i] = d;
        continue;
      }
      const gx = ((share[x < W - 1 ? i + 1 : i] as number) - (share[x > 0 ? i - 1 : i] as number)) / 2;
      const gy = ((share[y < H - 1 ? i + W : i] as number) - (share[y > 0 ? i - W : i] as number)) / 2;
      const steep = Math.hypot(gx, gy) * s;
      const close = steep > 0.15 ? clamp(((share[i] as number) - 0.5) / steep, -1.3, 1.3) : d;
      out[i] = close * (1 - t) + d * t;
    }
  }
  return out;
}

/** The distance over two neighbours, if it is shorter. */
function near(d: Float32Array, i: number, a: number, b: number): void {
  const v = Math.min((d[a] as number) + 1, (d[b] as number) + 1, d[i] as number);
  d[i] = v;
}

/**
 * How high the cliff stands, as a share of all it rises, so many tiles inside its line: a cone of broken stone, a
 * wall, a ledge, a second wall set back, and a last slope up to the flat top.
 */
export function cliffAt(inside: number): number {
  const cone = clamp((inside + 0.35) / 1.2, 0, 1);
  return (
    0.3 * cone * Math.sqrt(cone) +
    0.3 * step(0.8, 1.08, inside) +
    0.06 * step(1.0, 1.9, inside) +
    0.22 * step(1.95, 2.2, inside) +
    0.12 * step(2.2, 3.4, inside)
  );
}
