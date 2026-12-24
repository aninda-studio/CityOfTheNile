// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drawings for the first farming villages, which had no mud brick, no granaries and no boats that we
// know of. A mission of that age shows them in place of a later thing's own drawing
// (`MissionDef.drawAs`): the store pit for the granary, the fishing place for the fishing wharf, the
// meeting ground for the town centre, the reed cutters' bank for the reed cutter (whose own drawing
// has a skiff) and a heap of dried mud for the stack of moulded bricks. The four places keep the
// footprint of the building they stand for, and nothing in them is a wall: a building site of any of
// them is pegged ground and bundles of reeds, never rising brick.
//
// What they rest on (docs/research/egypt/02, section 3): grain kept in pits lined with basketry on
// higher ground is reported by standard accounts the research could not check; that these villages
// lived mostly on fish is well attested, but no fishing gear is reported, so the racks, nets, traps
// and weir are a reasoned guess from later Egypt. Hearths, huts of posts and matting, baskets and
// plain pots are reported; a place where a village met and shared its food is not, and the meeting
// ground is the game's own device, as the town centre is in every mission. Slabs of dried mud are
// known from the sturdier huts of Merimde; nothing shaped in a mould is.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type BuildingArt, MAT, type Pen } from './kit';
import {
  basket,
  bundle,
  fire,
  jar,
  mirrored,
  papyrusClump,
  person,
  plot,
  seated,
  sheaf,
  smoke,
} from './parts';

/** The names a mission's `drawAs` may use for these drawings. */
export type EarlyDrawing = 'storePit' | 'fishingPlace' | 'meetingGround' | 'reedBank';

/** The names a mission's `drawAs` may use for the pictures of goods here. */
export type EarlyGoodDrawing = 'driedMud';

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
  p.faint(0.5, () => p.blob(cx - 0.1, cy - 0.14, rx * 0.56, ry * 0.5, PAL.sandLight));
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
 * A round mat of reeds lying flat, bound at its edge: the cover of a pit. The stripes are the reeds
 * laid side by side. A stone or two on its rim keeps the wind from lifting it; they sit unevenly, so
 * that the mat is not taken for a face or a button.
 */
function mat(p: Pen, cx: number, cy: number, rx: number, ry: number, weighted: boolean): void {
  p.blob(cx + 0.04, cy + 0.05, rx, ry, PAL.shade);
  p.oval(cx, cy, rx, ry, PAL.thatchDark);
  p.blob(cx, cy, rx * 0.88, ry * 0.84, PAL.thatch);
  if (p.t >= 12) {
    for (const k of p.fine ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.4, 0.1, 0.55]) {
      const half = rx * 0.86 * Math.sqrt(1 - k * k);
      p.line(cx - half, cy + k * ry * 0.84, cx + half, cy + k * ry * 0.84, PAL.thatchDark);
    }
  }
  if (!weighted) return;
  p.oval(cx + rx * 0.52, cy + ry * 0.46, rx * 0.2, ry * 0.24, PAL.rockLight);
  if (p.fine) p.oval(cx - rx * 0.66, cy - ry * 0.3, rx * 0.13, ry * 0.17, PAL.rock);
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

/** One split fish hung by the tail: broad enough to keep its pale colour inside its outline. */
function hungFish(p: Pen, x: number, top: number, len: number): void {
  p.oval(x, top + len * 0.55, len * 0.26, len * 0.5, PAL.shallows);
  if (p.t >= 40) p.line(x, top + len * 0.3, x, top + len * 0.8, PAL.riverLight);
}

/** A drying rack: two posts, two rails, and the catch hung along them. */
function rack(p: Pen, x: number, base: number, w: number, h: number, fish: readonly number[]): void {
  p.blob(x + w * 0.56, base + 0.02, w * 0.56, 0.06, PAL.shade);
  p.line(x, base, x, base - h, PAL.woodDark, 1.5);
  p.line(x + w, base, x + w, base - h, PAL.woodDark, 1.5);
  fish.forEach((n, row) => {
    const ry = base - h + 0.05 + row * h * 0.44;
    p.line(x - 0.05, ry, x + w + 0.05, ry, PAL.woodDark, 1.5);
    for (let i = 0; i < n; i++)
      hungFish(p, x + 0.12 + (i * (w - 0.24)) / Math.max(1, n - 1), ry + 0.01, 0.27);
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
      [
        x,
        top,
        x + w,
        top,
        x + w * 0.9,
        top + sag * 0.7,
        x + w * 0.5,
        top + sag,
        x + w * 0.1,
        top + sag * 0.7,
      ],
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

/**
 * The water's edge: a shallow backwater at the south of the plot, with the wet mud of its bank round
 * it. The drawing cannot know on which side the river lies, so it brings its own water with it.
 */
function backwater(p: Pen, cx: number, cy: number, rx: number, ry: number): void {
  p.blob(cx, cy - 0.03, rx * 1.04, ry * 1.12, PAL.siltDry);
  p.blob(cx, cy, rx, ry, PAL.shallows);
  if (!p.fine) return;
  for (const [k, dy] of [
    [-0.55, 0.45],
    [0.5, 0.5],
    [-0.05, 0.78],
  ] as const) {
    p.line(cx + rx * k, cy + ry * dy, cx + rx * k + 0.15, cy + ry * dy, PAL.foam);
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
  backwater(p, 1, 1.71, 0.9, 0.26);
  rack(p, mx(0.14, 0.9), 0.98, 0.9, 0.74, [4, 4]);
  hungNet(p, mx(1.26, 0.6), 1.12, 0.6, 0.62);
  trap(p, mx(0.28), 1.26, 0.42, to);
  trap(p, mx(0.9), 1.36, 0.34, to);
  weir(p, [mx(0.28), 1.66, mx(1.0), 1.9, mx(1.72), 1.64], 0.17);
  if (s.active) {
    basket(p, mx(1.2), 1.42, 0.2, PAL.shallows);
    // a fisher wading at the point of the weir
    person(p, mx(1.42), 1.8, 0.34, s.variant + 2, flip ? 1 : -1);
    p.flat(mx(1.42) - 0.09, 1.74, 0.18, 0.06, PAL.shallows);
  }
}

// ---------------------------------------------------------------- the meeting ground

/**
 * Earth worn bare by feet: a patch with a soft, uneven edge through the points given (x, y pairs,
 * clockwise). Under flood water it is wet mud with a pale line of water round it, as a plot is.
 */
function worn(p: Pen, pts: readonly number[]): void {
  const { c, t } = p;
  const n = pts.length / 2;
  const at = (i: number): [number, number] => [(pts[(i % n) * 2] ?? 0) * t, (pts[(i % n) * 2 + 1] ?? 0) * t];
  const [x0, y0] = at(n - 1);
  const [x1, y1] = at(0);
  c.beginPath();
  c.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  c.closePath();
  if (p.flooded) p.paint(MAT.mudWet, PAL.shallows);
  else p.paint(PAL.road, PAL.roadEdge);
}

/**
 * A screen of reeds seen from the front: stalks set close together, bound with two cords to posts
 * that stand a little above it.
 */
function screenFront(p: Pen, x: number, base: number, len: number, h: number): void {
  p.rect(x, base - h, len, h, PAL.thatch);
  if (p.fine) {
    const n = Math.round(len / 0.075);
    for (let i = 1; i < n; i++) {
      const sx = x + (len * i) / n;
      p.line(sx, base - h + 0.02, sx, base - 0.01, PAL.thatchDark);
    }
  }
  if (p.t < 12) return;
  for (const k of [0.3, 0.72]) p.line(x, base - h * k, x + len, base - h * k, PAL.woodDark, 1.2);
  const posts = Math.max(2, Math.round(len / 0.55));
  for (let i = 0; i <= posts; i++) {
    const px = x + (len * i) / posts;
    p.line(px, base, px, base - h - 0.06, PAL.woodDark, 1.8);
  }
}

/**
 * The same screen running north to south, seen edge-on: the tops of its stalks in a narrow band, the
 * posts that hold it, and its end at the south, where a little of its height shows.
 */
function screenSide(p: Pen, x: number, y: number, len: number, h: number): void {
  p.blob(x + 0.08, y + len * 0.5, 0.07, len * 0.5, PAL.shadeLight);
  p.rect(x - 0.045, y - h, 0.09, len, PAL.thatch);
  p.rect(x - 0.045, y + len - h, 0.09, h, PAL.thatchDark);
  if (p.fine) {
    const n = Math.round(len / 0.09);
    for (let i = 1; i < n; i++) {
      const sy = y - h + (len * i) / n;
      p.line(x - 0.035, sy, x + 0.035, sy, PAL.thatchDark);
    }
  }
  if (p.t < 12) return;
  for (const k of [0, 0.5, 1]) p.blob(x, y - h + len * k, 0.05, 0.04, PAL.woodDark);
}

/**
 * A shade: mats of reeds tied over poles on four posts, open on every side. It is seen from the south
 * and a little above, so the roof lies up the screen from the ground it covers and what stands under
 * it shows in the open front. `h` is the height of the posts.
 */
function shade(p: Pen, x: number, y: number, w: number, d: number, h: number): void {
  const front = y + d;
  // the ground in its shadow, which falls a little to the east
  p.flat(x + 0.05, front - h, w + 0.06, h + 0.05, PAL.shadeLight);
  // the far posts, seen under the roof, and the near ones
  for (const k of [0.04, 0.5, 0.96]) {
    p.line(x + w * k, front - h * 0.55, x + w * k, front - h, PAL.inkSoft, 1.2);
  }
  for (const k of [0.03, 0.97]) p.line(x + w * k, front + 0.02, x + w * k, front - h, PAL.woodDark, 1.8);
  // the roof: three mats side by side, none of them quite square
  const top = y - h;
  const eave = front - h;
  p.poly([x - 0.07, top + 0.03, x + w + 0.05, top, x + w + 0.08, eave, x - 0.05, eave + 0.03], PAL.thatch);
  if (p.t >= 12) {
    for (const k of [0.34, 0.67]) p.line(x + w * k, top + 0.02, x + w * k + 0.01, eave + 0.01, PAL.inkSoft);
  }
  if (p.fine) {
    const rows = Math.max(2, Math.round(d / 0.14));
    for (let i = 1; i <= rows; i++) {
      const ry = top + ((eave - top) * i) / (rows + 1);
      p.line(x - 0.03, ry + 0.02, x + w + 0.04, ry, PAL.thatchDark);
    }
    // the ends of the reeds hanging over the pole at the eave
    const n = Math.round(w / 0.11);
    for (let i = 1; i < n; i++) {
      const fx = x + (w * i) / n;
      p.line(fx, eave + 0.01, fx, eave + 0.06, PAL.thatchDark);
    }
  }
  // the pole the mats are tied to
  p.line(x - 0.06, eave + 0.03, x + w + 0.08, eave, PAL.woodDark, 1.6);
}

/**
 * A hearth: a ring of stones round a bed of ash on scorched ground. A fire burns in it while the
 * place is in use (`fire` and `smoke` light nothing in an idle place).
 */
function hearth(p: Pen, cx: number, cy: number, r: number): void {
  const ry = r * 0.62;
  if (!p.flooded) p.faint(0.5, () => p.blob(cx, cy, r * 1.5, ry * 1.5, PAL.siltPale));
  p.oval(cx, cy, r, ry, PAL.siltDry, PAL.inkSoft);
  p.blob(cx - r * 0.2, cy + ry * 0.1, r * 0.5, ry * 0.42, MAT.stoneDeep);
  const ring = (from: number, to: number): void => {
    for (let i = from; i < to; i++) {
      const a = (Math.PI * 2 * (i + 0.5)) / 8;
      const big = i % 3 === 0;
      p.oval(
        cx + Math.cos(a) * r,
        cy + Math.sin(a) * ry,
        r * (big ? 0.3 : 0.24),
        r * (big ? 0.22 : 0.18),
        i % 2 === 0 ? PAL.rockLight : PAL.rock,
      );
    }
  };
  // The stones at the back first, then the fire, then those in front of it.
  ring(4, 8);
  if (p.t >= 12) {
    // charred sticks laid across the ash
    p.line(cx - r * 0.5, cy + ry * 0.15, cx + r * 0.42, cy - ry * 0.2, PAL.ink, 1.4);
    p.line(cx - r * 0.3, cy - ry * 0.25, cx + r * 0.5, cy + ry * 0.2, PAL.woodDark, 1.4);
  }
  // A small fire: a great one would be taken for a red pot standing in the ring.
  fire(p, cx - r * 0.18, cy + ry * 0.25, r * 0.62);
  fire(p, cx + r * 0.16, cy + ry * 0.35, r * 0.8);
  ring(0, 4);
  smoke(p, cx + r * 0.2, cy - r * 1.1, r * 0.5);
}

/**
 * Meeting ground: an open yard of trodden earth where the village keeps its small common store and
 * shares out its food. A shade of reed mats on posts, a hearth, a few baskets and jars, and a low
 * screen of reeds against the north wind on two sides. No brick, no plaster, no wall, no mast.
 */
function meetingGround(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  const to: -1 | 1 = flip ? -1 : 1;
  worn(
    p,
    [0.1, 0.24, 1.5, 0.12, 2.86, 0.3, 2.94, 1.5, 2.8, 2.76, 1.6, 2.92, 0.3, 2.8, 0.06, 1.5].map((v, i) =>
      i % 2 === 0 ? mx(v) : v,
    ),
  );
  if (!p.flooded) p.faint(0.6, () => p.blob(mx(1.62), 2.1, 0.95, 0.6, PAL.sandLight));
  // the screen: along the north side and down the side the shade stands on
  screenFront(p, mx(0.3, 2.3), 0.62, 2.3, 0.3);
  screenSide(p, mx(0.26), 0.62, 1.5, 0.3);
  // the shade, and under it the common store: jars and a basket of grain
  const sx = mx(0.52, 1.5);
  shade(p, sx, 1.0, 1.5, 0.72, 0.5);
  jar(p, sx + (flip ? 1.22 : 0.28), 1.7, 0.36);
  jar(p, sx + (flip ? 0.94 : 0.56), 1.72, 0.3, MAT.terracottaDark);
  basket(p, sx + (flip ? 0.34 : 1.16), 1.72, 0.3, PAL.grainRipe);
  if (s.active) seated(p, sx + 0.76, 1.72, 0.28, s.variant + 40, to);
  // the hearth in the open, with the day's food set down beside it
  const hx = mx(2.1);
  hearth(p, hx, 2.3, 0.3);
  basket(p, mx(0.62), 2.42, 0.3, PAL.shallows);
  basket(p, mx(0.98), 2.6, 0.27, PAL.grainRipe);
  basket(p, mx(0.36), 2.62, 0.24);
  jar(p, mx(2.62), 1.62, 0.3);
  if (p.t >= 12) {
    // a log to sit on by the fire
    p.line(hx - to * 0.66, 2.6, hx - to * 0.24, 2.7, PAL.woodDark, 2.2);
    p.line(hx - to * 0.66, 2.6, hx - to * 0.24, 2.7, PAL.wood, 1);
  }
  if (!s.active) return;
  seated(p, hx - to * 0.56, 2.42, 0.28, s.variant + 41, to);
  person(p, mx(1.4), 2.46, 0.36, s.variant + 42, flip ? 1 : -1);
}

// ---------------------------------------------------------------- dried mud

/**
 * One lump of dried mud: an uneven clod, broader than it is high, paler on top where the sun has
 * baked it, and cracked. Its colours are those of the dry silt of the plain, not of brick.
 */
function lump(p: Pen, x: number, y: number, w: number, h: number, turn: number): void {
  const at = (kx: number, ky: number): [number, number] => [x + w * kx, y + h * ky];
  p.turned(x + w / 2, y + h / 2, turn, () => {
    p.poly(
      [
        ...at(0.14, 0.04),
        ...at(0.5, 0),
        ...at(0.86, 0.1),
        ...at(1, 0.5),
        ...at(0.84, 1),
        ...at(0.4, 0.94),
        ...at(0.08, 1),
        ...at(0, 0.44),
      ],
      PAL.siltPale,
    );
    p.flatPoly(
      [...at(0.2, 0.14), ...at(0.5, 0.1), ...at(0.8, 0.2), ...at(0.9, 0.5), ...at(0.1, 0.46)],
      PAL.stubble,
    );
    if (p.t >= 32) {
      p.path([...at(0.44, 0.12), ...at(0.52, 0.32), ...at(0.42, 0.48), ...at(0.5, 0.7)], PAL.siltDry);
      p.path([...at(0.52, 0.32), ...at(0.7, 0.36)], PAL.siltDry);
    }
  });
}

/**
 * Dried mud, the picture of the good: a heap of lumps as they were broken from the bank, none of them
 * square and no two alike. It is drawn in a square of one unit, for the pen of an icon.
 */
function driedMud(p: Pen): void {
  p.blob(0.5, 0.88, 0.46, 0.07, PAL.shadeLight);
  lump(p, 0.27, 0.14, 0.46, 0.3, -0.1);
  lump(p, 0.05, 0.36, 0.44, 0.3, 0.09);
  lump(p, 0.5, 0.36, 0.45, 0.29, -0.05);
  lump(p, 0.02, 0.6, 0.36, 0.28, -0.07);
  lump(p, 0.33, 0.61, 0.36, 0.28, 0.06);
  lump(p, 0.62, 0.6, 0.34, 0.28, 0.12);
}

// ---------------------------------------------------------------- the reed cutters' bank

/**
 * Reed cutters' bank: what the reed cutter of later ages has, without its skiff. Papyrus growing at
 * the edge, sheaves stooked to dry, tied bundles, and in place of the laden boat the day's cut laid
 * out on the ground, carried up from the marsh on the cutters' backs.
 */
function reedBank(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  papyrusClump(p, mx(0.36), 1.02, 0.74, 5, s.variant);
  for (const [dx, base, h, fill] of [
    [-0.19, 0.94, 0.6, PAL.papyrus],
    [0.19, 0.94, 0.62, PAL.reed],
    [0, 1.0, 0.76, PAL.reed],
  ] as const) {
    sheaf(p, mx(1.02) + dx, base, h, fill);
  }
  // tied bundles, stacked three deep
  for (let row = 0; row < 3; row++) {
    const len = 0.58 - row * 0.1;
    bundle(p, mx(1.32 + row * 0.05, len), 0.86 - row * 0.09, len, row === 1 ? PAL.papyrus : PAL.reed);
  }
  // the day's cut laid out to dry, the newest still green
  p.blob(1.0, 1.78, 0.8, 0.07, PAL.shadeLight);
  bundle(p, mx(0.22, 0.86), 1.3, 0.86, PAL.papyrus);
  bundle(p, mx(0.3, 0.9), 1.44, 0.9, PAL.reed);
  bundle(p, mx(0.2, 0.8), 1.58, 0.8, PAL.reed);
  bundle(p, mx(0.34, 0.84), 1.72, 0.84, PAL.thatch);
  if (p.fine) {
    // loose stalks dropped on the way up from the water
    for (const [x, y] of [
      [1.3, 1.34],
      [1.42, 1.62],
      [1.24, 1.84],
    ] as const) {
      p.line(mx(x), y, mx(x + 0.26), y + 0.04, PAL.thatchDark);
    }
  }
  if (!s.active) return;
  // a cutter coming up with a sheaf
  sheaf(p, mx(1.62), 1.52, 0.4, PAL.papyrus);
  person(p, mx(1.72), 1.68, 0.34, s.variant + 21, flip ? 1 : -1);
}

/** The drawings by the names a mission's `drawAs` uses. */
export const EARLY: Readonly<Record<EarlyDrawing, BuildingArt>> = {
  storePit: { draw: storePit, rise: 0.1 },
  fishingPlace: { draw: fishingPlace, rise: 0.1 },
  meetingGround: { draw: meetingGround, rise: 0.1 },
  reedBank: { draw: reedBank, rise: 0.1 },
};

/** The pictures of goods by the names a mission's `drawAs` uses, each drawn in a square of one unit. */
export const EARLY_GOODS: Readonly<Record<EarlyGoodDrawing, (p: Pen) => void>> = {
  driedMud,
};
