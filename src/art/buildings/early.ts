// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drawings for the first farming villages, which had no mud brick, no granaries and no boats that we
// know of. A mission of that age shows them in place of a later building's own drawing
// (`MissionDef.drawAs`): the store pit for the granary, the fishing place for the fishing wharf. They
// keep the footprint of the building they stand for (3 by 3 and 2 by 2 tiles), and nothing in them is
// a wall: a building site of either is pegged ground and bundles of reeds, never rising brick.
//
// What they rest on (docs/research/egypt/02, section 3): grain kept in pits lined with basketry on
// higher ground is reported by standard accounts the research could not check; that these villages
// lived mostly on fish is well attested, but no fishing gear is reported, so the racks, nets, traps
// and weir are a reasoned guess from later Egypt.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type BuildingArt, MAT, type Pen } from './kit';
import { basket, mirrored, person } from './parts';

/** The names a mission's `drawAs` may use for these drawings. */
export type EarlyDrawing = 'storePit' | 'fishingPlace';

// ---------------------------------------------------------------- the store pit

/**
 * A low rise of dry, trodden ground: a darker foot and a paler crown, so that it reads as higher than
 * the land about it. Under flood water it is wet mud with a pale line of water round it, as a plot is.
 */
function rise(p: Pen, cx: number, cy: number, rx: number, ry: number): void {
  if (p.flooded) {
    p.oval(cx, cy, rx, ry, MAT.mudWet, PAL.shallows);
    return;
  }
  p.blob(cx + 0.05, cy + 0.07, rx, ry, PAL.shadeLight);
  p.oval(cx, cy, rx, ry, PAL.roadEdge, PAL.rockDark);
  p.blob(cx - 0.03, cy - 0.07, rx * 0.86, ry * 0.82, PAL.road);
  p.blob(cx - 0.12, cy - 0.16, rx * 0.5, ry * 0.42, PAL.sandLight);
}

/** Short strokes round an oval, as the uprights of basketwork show at a rim. */
function weave(p: Pen, cx: number, cy: number, rx: number, ry: number, n: number, len: number): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * (i + 0.5)) / n;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    p.line(x, y - len / 2, x, y + len / 2, PAL.thatchDark);
  }
}

/**
 * A round mat of reeds, bound at the edge, lying flat: the cover of a pit. The stripes are the reeds,
 * and the two stones keep the wind from lifting it.
 */
function mat(p: Pen, cx: number, cy: number, rx: number, ry: number, weighted: boolean): void {
  p.blob(cx + 0.04, cy + 0.05, rx, ry, PAL.shade);
  p.oval(cx, cy, rx, ry, PAL.thatch);
  if (p.t >= 12) {
    for (const k of [-0.5, 0, 0.5]) {
      const half = rx * Math.sqrt(1 - k * k) * 0.94;
      p.line(cx - half, cy + k * ry, cx + half, cy + k * ry, PAL.thatchDark);
    }
  }
  if (p.fine) p.line(cx, cy - ry * 0.94, cx, cy + ry * 0.94, PAL.thatchDark);
  if (!weighted) return;
  p.oval(cx - rx * 0.5, cy + ry * 0.1, rx * 0.16, ry * 0.2, PAL.rockLight);
  p.oval(cx + rx * 0.45, cy - ry * 0.2, rx * 0.14, ry * 0.18, PAL.rock);
}

/**
 * A pit in the ground, lined with basketwork. Shut, only its mat shows. Open, the eye looks in from
 * the south: the woven rim, the lining on the far side in shadow, and the grain it holds.
 */
function pit(p: Pen, cx: number, cy: number, rx: number, ry: number, open: boolean): void {
  if (!open) {
    mat(p, cx, cy, rx * 1.08, ry * 1.08, true);
    return;
  }
  p.oval(cx, cy, rx, ry, PAL.thatch);
  if (p.fine) weave(p, cx, cy, rx * 0.93, ry * 0.9, 18, ry * 0.16);
  p.oval(cx, cy, rx * 0.84, ry * 0.8, PAL.woodDark, PAL.inkSoft);
  // The far side of the lining, which the light from the south still reaches.
  p.blob(cx, cy - ry * 0.3, rx * 0.74, ry * 0.42, PAL.thatchDark);
  if (p.fine) {
    for (let i = -3; i <= 3; i++) {
      const x = cx + (i * rx * 0.74) / 3.6;
      p.line(x, cy - ry * 0.64, x, cy - ry * 0.2, PAL.woodDark);
    }
  }
  // The grain, heaped a little below the rim.
  p.oval(cx, cy + ry * 0.14, rx * 0.74, ry * 0.56, PAL.grainRipe, PAL.grainRipeDark);
  p.blob(cx - rx * 0.16, cy + ry * 0.04, rx * 0.36, ry * 0.2, PAL.gold);
}

/**
 * Store pit: a cluster of basket-lined pits on a low rise that the flood does not reach, each under a
 * mat of reeds, with baskets beside them. At work the great pit stands open, its mat laid aside, and
 * the grain shows.
 */
function storePit(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  rise(p, 1.5, 1.56, 1.4, 1.3);
  // the lesser pits, at the back and to the side, always covered
  pit(p, mx(2.3), 0.82, 0.38, 0.23, false);
  pit(p, mx(0.62), 0.98, 0.3, 0.18, false);
  // the great pit
  const gx = mx(1.34);
  if (s.active) {
    // its mat laid aside on the far rim
    mat(p, gx + (flip ? -0.42 : 0.42), 1.02, 0.56, 0.3, false);
    pit(p, gx, 1.56, 0.7, 0.42, true);
  } else {
    pit(p, gx, 1.56, 0.7, 0.42, false);
  }
  // baskets set down in front
  basket(p, mx(2.34), 2.2, 0.3, s.active ? PAL.grainRipe : undefined);
  basket(p, mx(2.62), 2.42, 0.26);
  basket(p, mx(0.56), 2.32, 0.26, PAL.grainRipe);
  if (p.t >= 12) {
    // a digging stick and a carrying pole lying by
    p.line(mx(0.86), 2.58, mx(1.5), 2.46, PAL.woodDark, 1.3);
  }
  if (s.active) person(p, mx(2.2), 1.92, 0.36, s.variant + 1, flip ? 1 : -1);
}

// ---------------------------------------------------------------- the fishing place

/** One split fish hung by the tail: a pale belly with a darker back, so that it is not taken for a leaf. */
function hungFish(p: Pen, x: number, top: number, len: number): void {
  p.oval(x, top + len * 0.55, len * 0.24, len * 0.5, PAL.shallows);
  if (p.fine) p.line(x, top + len * 0.2, x, top + len * 0.9, PAL.riverDeep);
}

/** A drying rack: two posts, two rails, and the catch hung along them. */
function rack(p: Pen, x: number, base: number, w: number, h: number, fish: readonly number[]): void {
  p.blob(x + w * 0.56, base + 0.02, w * 0.56, 0.06, PAL.shade);
  p.line(x, base, x, base - h, PAL.woodDark, 1.5);
  p.line(x + w, base, x + w, base - h, PAL.woodDark, 1.5);
  fish.forEach((n, row) => {
    const ry = base - h + 0.05 + row * h * 0.44;
    p.line(x - 0.05, ry, x + w + 0.05, ry, PAL.woodDark, 1.5);
    for (let i = 0; i < n; i++) hungFish(p, x + 0.1 + (i * (w - 0.2)) / Math.max(1, n - 1), ry + 0.01, 0.24);
  });
}

/** A net hung to dry between two poles, sagging in the middle, with its floats along the top. */
function hungNet(p: Pen, x: number, base: number, w: number, h: number): void {
  p.line(x, base, x, base - h, PAL.woodDark, 1.5);
  p.line(x + w, base, x + w, base - h, PAL.woodDark, 1.5);
  const top = base - h + 0.05;
  const sag = h * 0.62;
  p.faint(0.75, () =>
    p.poly(
      [x, top, x + w, top, x + w * 0.9, top + sag * 0.7, x + w * 0.5, top + sag, x + w * 0.1, top + sag * 0.7],
      PAL.linen,
      PAL.inkSoft,
    ),
  );
  if (p.fine) {
    for (const k of [0.25, 0.5, 0.75]) p.line(x + w * k, top, x + w * k, top + sag * 0.82, PAL.inkSoft);
    p.line(x + w * 0.06, top + sag * 0.36, x + w * 0.94, top + sag * 0.36, PAL.inkSoft);
  }
  if (p.t >= 12) for (const k of [0.2, 0.5, 0.8]) p.blob(x + w * k, top, 0.03, 0.03, PAL.wood);
}

/** A basket trap lying on its side: a wide mouth narrowing to a tied point, hooped with reed. */
function trap(p: Pen, x: number, y: number, len: number, facing: -1 | 1): void {
  const tip = x + facing * len;
  p.blob(x + facing * len * 0.5, y + len * 0.2, len * 0.5, len * 0.08, PAL.shade);
  p.poly([x, y - len * 0.26, tip, y - len * 0.02, tip, y + len * 0.04, x, y + len * 0.22], PAL.thatch);
  p.oval(x, y - len * 0.02, len * 0.1, len * 0.24, PAL.woodDark);
  if (!p.fine) return;
  for (const k of [0.35, 0.65]) {
    const half = len * 0.24 * (1 - k * 0.86);
    p.line(x + facing * len * k, y - half, x + facing * len * k, y + half * 0.9, PAL.thatchDark);
  }
}

/**
 * A fish weir: a fence of stakes and wattle set in the shallows in a wide V, which leads fish on
 * falling water to the gap at its point. `pts` are the foot of the fence, west to east.
 */
function weir(p: Pen, pts: readonly number[], h: number): void {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = pts.slice(i, i + 4);
    p.line(x1, y1 - h * 0.5, x2, y2 - h * 0.5, PAL.thatchDark, 1.6);
    const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 0.13));
    for (let k = 0; k <= n; k++) {
      const x = x1 + ((x2 - x1) * k) / n;
      const y = y1 + ((y2 - y1) * k) / n;
      p.line(x, y, x, y - h, PAL.woodDark, 1.4);
    }
  }
}

/** The water's edge inside the plot: a shallow inlet along its south side, with the bank's wet lip. */
function inlet(p: Pen, w: number, top: number, bottom: number): void {
  const edge = [0.1, top + 0.08, w * 0.3, top - 0.02, w * 0.62, top + 0.05, w - 0.1, top - 0.04];
  p.flatPoly([...edge, w - 0.06, bottom - 0.1, w - 0.16, bottom, 0.16, bottom, 0.06, bottom - 0.1], PAL.shallows);
  p.path(edge, PAL.siltDry, 1.6);
  if (!p.fine) return;
  for (let i = 0; i < 3; i++) {
    const x = w * (0.16 + i * 0.3) + vary(i, 5, 23) * 0.1;
    p.line(x, bottom - 0.09, x + 0.16, bottom - 0.09, PAL.foam);
  }
}

/**
 * Fishing place: the catch split and hung on a rack, a net drying on its poles, basket traps on the
 * bank and a weir of stakes in the shallows. No boat and no jetty: the fishers wade.
 */
function fishingPlace(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  const to: -1 | 1 = flip ? -1 : 1;
  if (p.flooded) p.oval(1, 1, 0.96, 0.94, MAT.mudWet, PAL.shallows);
  else p.blob(1, 0.98, 0.97, 0.92, PAL.road);
  inlet(p, 2, 1.46, 1.96);
  rack(p, mx(0.14, 0.9), 0.98, 0.9, 0.74, [5, 5]);
  hungNet(p, mx(1.26, 0.6), 1.12, 0.6, 0.62);
  trap(p, mx(0.28), 1.26, 0.42, to);
  trap(p, mx(0.9), 1.36, 0.34, to);
  weir(p, [mx(0.2), 1.62, mx(1.0), 1.9, mx(1.8), 1.6], 0.17);
  if (s.active) {
    basket(p, mx(1.2), 1.42, 0.2, PAL.shallows);
    // a fisher wading at the point of the weir
    person(p, mx(1.42), 1.8, 0.34, s.variant + 2, flip ? 1 : -1);
    p.flat(mx(1.42) - 0.09, 1.74, 0.18, 0.06, PAL.shallows);
  }
}

/** The drawings by the names a mission's `drawAs` uses. */
export const EARLY: Readonly<Record<EarlyDrawing, BuildingArt>> = {
  storePit: { draw: storePit, rise: 0.1 },
  fishingPlace: { draw: fishingPlace, rise: 0.1 },
};
