// SPDX-License-Identifier: GPL-3.0-or-later
//
// Great works that stand in or beside the town: the White Walls, a niched brick enclosure that is laid
// out, raised section by section, given its gate and at last whitewashed; and the pair of obelisks,
// whose granite shafts are hauled in on sledges, raised on their pedestals and tipped with gold.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { Pen } from './kit';
import { brickStack, flag, heap, jar, palm, person, plot, scaffold, stakes } from './parts';
import {
  BRICK,
  blockPile,
  GILT,
  GRANITE,
  gang,
  grown,
  marks,
  type Rise,
  riseOf,
  solid,
  span,
  type Tones,
  WASHED,
  within,
} from './works-kit';

// ---- White Walls

/** The enclosure: outer edges of the wall, its thickness and its height. */
const RING = { x0: 0.2, y0: 0.8, x1: 5.8, y1: 5.74, t: 0.4, h: 1.0 } as const;
const RING_W = RING.x1 - RING.x0;
/** The square towers at the corners: how far they stand out, their side and their height. */
const CORNER = { out: 0.08, side: 0.74, h: 1.24 } as const;
/** The gate in the south wall: the passage and the two leaning towers that flank it. */
const GATE = { x: 2.56, w: 0.88, towerW: 0.84, towerD: 0.62, towerH: 1.52, lean: 0.09 } as const;
/** Height of the first courses, laid all round before any wall rises. */
const FOOTING = 0.06;
/**
 * The order in which the wall is built, as shares of the whole run: the north side from the west, the
 * two flanks from the north, then the south side from its corners towards the gate.
 */
const RUN = { north: [0, 0.28], flanks: [0.28, 0.64], south: [0.64, 1] } as const;

/** Height of the wall at the point `u` of its run (0 to 1): footings first, then stepped sections. */
function wallHeight(r: Rise, u: number): number {
  const laid = grown(r, 0);
  const footing = laid >= 1 || u < laid ? FOOTING : 0;
  const raised = span(grown(r, 1) * 1.26 - u, 0, 0.26);
  return Math.max(footing, (RING.h * Math.ceil(raised * 4)) / 4);
}

/** A stretch of wall of one height: where it starts along its run, how long it is, how high. */
interface Stretch {
  from: number;
  len: number;
  h: number;
}

/** Cuts a wall of length `len` into stretches of equal height; `u0` to `u1` is its place in the run. */
function stretches(r: Rise, len: number, u0: number, u1: number): Stretch[] {
  const n = Math.max(1, Math.round(len / 0.46));
  const out: Stretch[] = [];
  for (let i = 0; i < n; i++) {
    const h = wallHeight(r, u0 + ((u1 - u0) * (i + 0.5)) / n);
    const last = out[out.length - 1];
    if (last && last.h === h) last.len += len / n;
    else out.push({ from: (len * i) / n, len: len / n, h });
  }
  return out.filter((stretch) => stretch.h > 0);
}

/** A wall running west to east with the rhythm of niches on its south face. */
function nichedWall(p: Pen, x: number, y: number, w: number, h: number, tones: Tones): void {
  p.block(x, y, w, RING.t, h, tones.top, tones.south);
  if (h >= 0.5) p.niches(x, y + RING.t - h, w, h, Math.max(1, Math.round(w / 0.44)), tones.east);
}

function cornerTower(p: Pen, west: boolean, north: boolean, k: number, tones: Tones): void {
  if (k <= 0) return;
  const x = west ? RING.x0 - CORNER.out : RING.x1 + CORNER.out - CORNER.side;
  const y = north ? RING.y0 - CORNER.out : RING.y1 + CORNER.out - CORNER.side;
  const h = Math.max(FOOTING, CORNER.h * k);
  p.block(x, y, CORNER.side, CORNER.side, h, tones.top, tones.south);
  if (h >= 0.5) p.niches(x, y + CORNER.side - h, CORNER.side, h, 2, tones.east);
}

/** The north side of the enclosure and its two corner towers: what stands behind the court. */
function ringBack(p: Pen, r: Rise, tones: Tones): void {
  const [u0, u1] = RUN.north;
  for (const s of stretches(r, RING_W, u0, u1)) nichedWall(p, RING.x0 + s.from, RING.y0, s.len, s.h, tones);
  cornerTower(p, true, true, wallHeight(r, u0) / RING.h, tones);
  cornerTower(p, false, true, wallHeight(r, u1) / RING.h, tones);
}

/** One gate tower, leaning inwards as it rises. */
function gateTower(p: Pen, x: number, k: number, tones: Tones): void {
  const h = Math.max(FOOTING, GATE.towerH * k);
  const y = RING.y1 + 0.1 - GATE.towerD;
  solid(p, x, y, GATE.towerW, GATE.towerD, h, GATE.lean * k, tones);
  if (k < 1 || p.t < 12) return;
  const top = y + GATE.towerD - GATE.lean - h;
  p.flat(x + GATE.lean, top, GATE.towerW - 2 * GATE.lean, 0.07, tones.east);
  p.niches(x + GATE.lean, top + 0.2, GATE.towerW - 2 * GATE.lean, h - 0.2, 2, tones.east);
}

/** The flanks, the south side with its corner towers, and the gate as far as it is built. */
function ringFront(p: Pen, r: Rise, tones: Tones, open: boolean): void {
  const depth = RING.y1 - RING.y0;
  for (const s of stretches(r, depth, RUN.flanks[0], RUN.flanks[1])) {
    p.block(RING.x0, RING.y0 + s.from, RING.t, s.len, s.h, tones.top, tones.south);
    p.block(RING.x1 - RING.t, RING.y0 + s.from, RING.t, s.len, s.h, tones.top, tones.south);
  }
  const [u0, u1] = RUN.south;
  const half = GATE.x - RING.x0;
  const y = RING.y1 - RING.t;
  for (const s of stretches(r, half, u0, u1)) {
    nichedWall(p, RING.x0 + s.from, y, s.len, s.h, tones);
    nichedWall(p, RING.x1 - s.from - s.len, y, s.len, s.h, tones);
  }
  cornerTower(p, true, false, wallHeight(r, u0) / RING.h, tones);
  cornerTower(p, false, false, wallHeight(r, u0) / RING.h, tones);
  const towers = grown(r, 2, 0, 0.7);
  if (towers <= 0) return;
  const passage = grown(r, 2, 0.5, 0.85);
  if (passage > 0) {
    const h = Math.max(FOOTING, 1.12 * passage);
    p.block(GATE.x, y + 0.04, GATE.w, RING.t, h, tones.top, tones.south, false);
    if (passage >= 1) p.door(GATE.x + 0.2, RING.y1 + 0.04, GATE.w - 0.4, 0.74, open, tones.east);
  }
  gateTower(p, GATE.x - GATE.towerW + 0.06, towers, tones);
  gateTower(p, GATE.x + GATE.w - 0.06, towers, tones);
}

/** The residence inside the walls: a hall with a niched front, store rooms, palms and the tall mast. */
function residence(p: Pen, r: Rise, s: BuildingSprite): void {
  const k = grown(r, 2, 0.15, 0.9);
  if (k <= 0) return;
  const white = grown(r, 3) > 0.5;
  const h = Math.max(0.08, 0.62 * k);
  p.walls(1.9, 1.9, 2.2, 1.2, h, white ? 'white' : 'mud');
  p.walls(0.84, 2.3, 0.8, 1.5, Math.max(0.06, 0.36 * k), 'mud');
  if (k < 1) return;
  p.niches(1.9, 3.1 - h, 2.2, h, 5, white ? PAL.plasterShade : PAL.mudbrickDark);
  p.door(2.86, 3.1, 0.28, 0.42, s.active, white ? PAL.red : undefined);
  if (!r.done) return;
  palm(p, 4.76, 3.3, 0.8, s.variant + 3);
  palm(p, 4.4, 4.1, 0.66, s.variant + 5);
  jar(p, 1.2, 4.1, 0.2);
  jar(p, 1.42, 4.16, 0.2);
  flag(p, 1.72, 3.2, 1.7, PAL.red, 0.4);
  if (!s.active) return;
  person(p, 2.5, 3.7, 0.34, s.variant + 91, 1);
  person(p, 3.6, 4.0, 0.34, s.variant + 92, -1);
}

/** The builders' things at the White Walls. */
function wallsSite(p: Pen, r: Rise, s: BuildingSprite): void {
  stakes(p, 0.1, 0.66, 5.8, 5.22);
  const wash = grown(r, 3);
  if (wash > 0) {
    // the whitewashers work along the front from the west
    const x = Math.min(4.6, RING.x0 + RING_W * wash + 0.05);
    scaffold(p, x, RING.y1 + 0.05, 0.9, RING.h * 0.95);
    jar(p, x + 0.3, RING.y1 + 0.2, 0.2, PAL.plaster);
    gang(p, 1.4, 4.2, 2, s.variant + 93);
    return;
  }
  brickStack(p, 2.0, 4.3, 0.5, 0.22);
  brickStack(p, 2.6, 4.34, 0.4, 0.14);
  brickStack(p, 3.7, 3.9, 0.44, 0.2);
  heap(p, 4.6, 4.2, 0.5, 0.12, PAL.siltDry);
  gang(p, 2.9, 4.0, 3, s.variant + 94);
  if (grown(r, 2) > 0 && grown(r, 2, 0, 0.7) < 1) {
    scaffold(
      p,
      GATE.x - GATE.towerW,
      RING.y1 + 0.12,
      GATE.towerW * 2 + GATE.w,
      GATE.towerH * grown(r, 2, 0, 0.7) + 0.1,
    );
  }
}

/**
 * White Walls: the footings are laid all round; the wall rises in stepped sections, north side first;
 * the gate towers and the residence go up; and the whitewash is brought along the walls from the west.
 */
export function whiteWalls(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const wash = grown(r, 3);
  const edge = RING_W * wash + 0.2;
  const coat = (draw: (tones: Tones) => void): void => {
    if (wash >= 1) draw(WASHED);
    else draw(BRICK);
    if (wash > 0 && wash < 1) within(p, -0.2, -1, edge + 0.2, 7.2, () => draw(WASHED));
  };
  plot(p, 6, 6);
  coat((tones) => ringBack(p, r, tones));
  residence(p, r, s);
  if (!r.done && wash <= 0) wallsSite(p, r, s);
  coat((tones) => ringFront(p, r, tones, s.active));
  if (!r.done && wash > 0) wallsSite(p, r, s);
  const front = wallHeight(r, 0.8);
  if (front >= 0.5) marks(p, RING.x0, RING.y1 - RING.t, GATE.x - RING.x0, RING.t, front, false);
  else p.mass = null;
  if (!r.done) return;
  for (const x of [GATE.x - GATE.towerW - 0.14, GATE.x + GATE.w + GATE.towerW + 0.14] as const) {
    flag(p, x, RING.y1 + 0.12, 2.1, PAL.red, 0.36);
  }
  if (!s.active) return;
  person(p, 2.3, 5.96, 0.34, s.variant + 95, 1);
  person(p, 3.7, 5.96, 0.34, s.variant + 96, -1);
}

// ---- obelisks

/** A shaft: its width at the foot, its height, how much each side leans in, and the height of its point. */
const NEEDLE = { w: 0.34, h: 2.6, lean: 0.05, cap: 0.34 } as const;
/** The pedestals on the ground, and the screen height of their upper south edge, where a shaft stands. */
const PEDESTAL = { w: 0.74, y: 0.86, d: 0.48, h: 0.3 } as const;
const STAND_Y = PEDESTAL.y + PEDESTAL.d / 2 + NEEDLE.w / 2 - PEDESTAL.h;
/** Where each shaft stands, where it lies when it has been hauled in, and which way its point lies. */
const PAIR = [
  { x: 1.0, lieX: 0.84, lieY: 0.66, dir: 1 },
  { x: 3.0, lieX: 3.16, lieY: 1.8, dir: -1 },
] as const;
type Needle = (typeof PAIR)[number];

/** A granite shaft standing with the middle of its south foot at x, `foot`. */
function needle(p: Pen, x: number, foot: number, gilded: boolean, lit: 1 | -1): void {
  // a shaft lying with its point to the west shows its other side to the light
  const tones: Tones = lit > 0 ? GRANITE : { ...GRANITE, west: GRANITE.east, east: GRANITE.west };
  const left = x - NEEDLE.w / 2;
  solid(p, left, foot - NEEDLE.w, NEEDLE.w, NEEDLE.w, NEEDLE.h, NEEDLE.lean, tones);
  const side = NEEDLE.w - 2 * NEEDLE.lean;
  const cap = gilded ? GILT : tones;
  solid(
    p,
    left + NEEDLE.lean,
    foot - NEEDLE.w + NEEDLE.lean,
    side,
    side,
    NEEDLE.cap,
    side / 2,
    cap,
    NEEDLE.h,
  );
  if (!p.fine) return;
  // the sunk panel that runs down the face
  p.faint(0.5, () => p.line(x, foot - 0.14, x, foot - NEEDLE.h + 0.1, PAL.graniteDark));
}

/** A shaft lying on its sledge, `in` of the way onto the plot from the side it is hauled from. */
function lying(p: Pen, n: Needle, arrived: number, seed: number): void {
  const shift = -n.dir * (1 - arrived) * 4;
  const x = n.lieX + shift;
  const len = NEEDLE.h + NEEDLE.cap;
  within(p, 0, -1, 4, 3.2, () => {
    const from = n.dir > 0 ? x - 0.1 : x - len;
    p.rect(from, n.lieY + NEEDLE.w / 2, len + 0.1, 0.05, PAL.woodDark);
    p.turned(x, n.lieY, (n.dir * Math.PI) / 2, () => needle(p, x, n.lieY, false, n.dir));
    if (arrived < 1) {
      const lead = x + n.dir * (len + 0.2);
      p.line(x + n.dir * len * 0.8, n.lieY + NEEDLE.w / 2, lead + n.dir * 0.5, n.lieY + 0.02, PAL.inkSoft);
      gang(p, lead, n.lieY + 0.2, 3, seed, n.dir);
    }
  });
}

/**
 * A shaft on its way up: it swings about its foot from lying to upright (`up` 0 to 1) on a bank of
 * sand, held by ropes from stakes on the far side.
 */
function raising(p: Pen, n: Needle, up: number): void {
  const ease = up * up * (3 - 2 * up);
  const x = n.lieX + (n.x - n.lieX) * ease;
  const y = n.lieY + (STAND_Y - n.lieY) * ease;
  const angle = (n.dir * Math.PI * (1 - ease)) / 2;
  const reach = NEEDLE.h * 0.8;
  const tipX = x + Math.sin(angle) * reach;
  const tipY = y - Math.cos(angle) * reach;
  // the bank under the shaft, highest while the shaft is half-way up
  const bank = Math.sin(Math.PI * ease);
  if (bank > 0.05) {
    const far = x + n.dir * (0.7 + 1.5 * (1 - ease));
    const foot = Math.min(2.04, y + 0.2);
    p.poly([x, foot, far, foot, x + Math.sin(angle) * 1.2, y - Math.cos(angle) * 1.2 + 0.1], PAL.sandDark);
  }
  const peg = Math.min(2.02, y + 0.3);
  p.line(tipX, tipY, x - n.dir * 0.8, peg - 0.08, PAL.inkSoft);
  p.line(tipX, tipY, x - n.dir * 0.5, peg, PAL.inkSoft);
  p.turned(x, y, angle, () => needle(p, x, y, false, n.dir));
}

function pedestal(p: Pen, x: number, k: number): void {
  if (k <= 0) return;
  p.block(
    x - PEDESTAL.w / 2,
    PEDESTAL.y,
    PEDESTAL.w,
    PEDESTAL.d,
    Math.max(0.05, PEDESTAL.h * k),
    PAL.white,
    PAL.limestone,
  );
}

/**
 * Obelisks: two pedestals are set on a paved court; the two shafts are hauled in on sledges, one from
 * each side; each is raised in turn; and at the end their points are gilded.
 */
export function obelisks(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const based = r.done ? 1 : grown(r, 0);
  plot(p, 4, 2);
  if (based > 0) p.rect(0.3, 0.6, 3.4, 1.16, PAL.plaster, PAL.roadEdge);
  const up = PAIR.map((_, i) => (r.done ? 1 : grown(r, 2, i * 0.5, i * 0.5 + 0.5)));
  const here = PAIR.map((_, i) => grown(r, 1, i * 0.5, i * 0.5 + 0.5));
  const gilt = PAIR.map((_, i) => r.done || grown(r, 3) > 0.4 + i * 0.4);
  // the shaft that lies north of the pedestals is behind them
  if ((here[0] ?? 0) > 0 && (up[0] ?? 0) <= 0) lying(p, PAIR[0], here[0] ?? 0, s.variant + 101);
  for (const n of PAIR) pedestal(p, n.x, based);
  PAIR.forEach((n, i) => {
    const k = up[i] ?? 0;
    if (k >= 1) needle(p, n.x, STAND_Y, gilt[i] ?? false, 1);
    else if (k > 0) raising(p, n, k);
  });
  if ((here[1] ?? 0) > 0 && (up[1] ?? 0) <= 0) lying(p, PAIR[1], here[1] ?? 0, s.variant + 105);
  if (r.done) {
    if (s.active) person(p, 2.0, 1.9, 0.34, s.variant + 109, 1);
    return;
  }
  stakes(p, 0.1, 0.5, 3.8, 1.42);
  if (based < 1) blockPile(p, 1.7, 1.86, 3);
  // the gilders' scaffold stands by each point until it is done
  PAIR.forEach((n, i) => {
    if (grown(r, 3) > 0 && !(gilt[i] ?? false)) scaffold(p, n.x + 0.2, STAND_Y + 0.3, 0.3, NEEDLE.h + 0.5);
  });
}

/** Tiles each of these works rises above the north edge of its footprint. */
export const CITY_RISE = { whiteWalls: 0.6, obelisks: 2.25 } as const;
