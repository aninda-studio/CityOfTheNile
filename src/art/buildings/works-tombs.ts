// SPDX-License-Identifier: GPL-3.0-or-later
//
// Great works, the tombs: the brick mastaba (a pit, a lined chamber, the bench-shaped mass over it and
// its niched front) and the tomb cut into a cliff (the face dressed, the doorway and chambers cut, the
// lintel painted and the forecourt laid out).
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { Pen } from './kit';
import { basket, brickStack, heap, jar, ladder, person, plot, scaffold, stakes, stela, stone } from './parts';
import {
  BRICK,
  cast,
  coursed,
  gang,
  grown,
  marks,
  paintedBand,
  type Rise,
  riseOf,
  solid,
  span,
} from './works-kit';

// ---- mastaba

/** The mass of the mastaba on the ground, its height and how far its sides lean in. */
const BENCH = { x: 0.4, y: 0.74, w: 3.2, d: 1.5, h: 0.8, lean: 0.14 } as const;
const BENCH_FOOT = BENCH.y + BENCH.d;
/** Recesses across the front: the "palace facade" of the earliest great tombs. */
const NICHES = 9;
/** Where the limestone false door stands in the front, by niche. */
const FALSE_DOOR = 6;

/** The burial pit, dug down from the desert surface and then lined with brick and roofed with logs. */
function burialPit(p: Pen, dug: number, lined: number): void {
  if (dug <= 0) return;
  const w = 0.9 + 0.7 * dug;
  const d = 0.5 + 0.34 * dug;
  const x = 2 - w / 2;
  const y = 1.5 - d / 2;
  p.rect(x, y, w, d, PAL.cliff);
  // the far wall of the pit catches the light; the deeper the pit, the more of it shows
  p.rect(x, y, w, 0.08 + 0.2 * dug, PAL.sandDark);
  if (lined <= 0) return;
  const rim = 0.07;
  p.rect(x, y, w, d, PAL.mudbrick);
  p.rect(x + rim, y + rim, w - 2 * rim, d - 2 * rim, PAL.cliff);
  p.flat(x + rim, y + rim, w - 2 * rim, 0.14, PAL.mudbrickDark);
  // the roof of palm logs, laid from the west
  const logs = Math.round(span(lined, 0.35, 1) * 9);
  for (let i = 0; i < logs; i++) {
    p.rect(x + rim + ((w - 2 * rim) * i) / 9, y + rim * 0.5, (w - 2 * rim) / 9, d - rim, PAL.wood);
  }
}

function nicheSpan(): { x: number; step: number } {
  const x = BENCH.x + BENCH.lean + 0.06;
  return { x, step: (BENCH.w - 2 * BENCH.lean - 0.12) / (NICHES * 2 + 1) };
}

/** The niches of the front, cut from the west as the bricklayers work along it, and the false door. */
function nichedFront(p: Pen, front: number): void {
  const { x, step } = nicheSpan();
  const top = BENCH_FOOT - BENCH.lean - BENCH.h;
  const shown = Math.ceil(NICHES * span(front, 0, 0.6));
  if (p.t >= 12) {
    for (let i = 0; i < shown; i++) {
      p.flat(x + step * (i * 2 + 1), top + 0.13, step, BENCH.h - 0.07, PAL.mudbrickDark);
    }
  }
  if (front > 0.8) {
    // a whitewashed plinth along the foot
    p.rect(BENCH.x + 0.01, BENCH_FOOT - 0.09, BENCH.w - 0.02, 0.09, PAL.plaster);
  }
  if (front <= 0.6) return;
  const fx = x + step * (FALSE_DOOR * 2 + 0.5);
  p.rect(fx, top + 0.2, step * 2, BENCH.h - 0.14, PAL.limestone);
  p.rect(fx, top + 0.2, step * 2, 0.09, PAL.limestoneShade);
  p.flat(fx + step * 0.72, top + 0.36, step * 0.56, BENCH.h - 0.3, PAL.ink);
}

/** The bench-shaped mass, raised in brick to the height reached; the top course is still being laid. */
function bench(p: Pen, k: number, front: number): void {
  const h = Math.max(0.07, BENCH.h * k);
  const lean = (BENCH.lean * h) / BENCH.h;
  cast(p, BENCH.x, BENCH.y, BENCH.w, BENCH.d, Math.min(0.22, 0.08 + h * 0.16));
  solid(p, BENCH.x, BENCH.y, BENCH.w, BENCH.d, h, lean, BRICK);
  coursed(p, BENCH.x, BENCH.y, BENCH.w, BENCH.d, h, lean, Math.round(h / 0.12));
  if (k >= 1 && p.t >= 12) {
    // the roof: a low brick kerb round a floor of rubble and sand
    p.rect(
      BENCH.x + lean + 0.09,
      BENCH.y + lean - h + 0.09,
      BENCH.w - 2 * lean - 0.18,
      BENCH.d - 2 * lean - 0.18,
      PAL.mudbrick,
      PAL.inkSoft,
    );
  }
  if (front > 0) nichedFront(p, front);
  marks(p, BENCH.x + lean, BENCH.y, BENCH.w - 2 * lean, BENCH.d, h, false);
}

/** The builders' things on the mastaba's plot, changing with the stage. */
function mastabaSite(p: Pen, r: Rise, s: BuildingSprite): void {
  const dug = grown(r, 0);
  const body = grown(r, 2);
  const front = grown(r, 3);
  stakes(p, 0.12, 0.14, 3.76, 2.74);
  if (body <= 0) {
    // spoil from the pit, and the way down into it
    heap(p, 0.62, 2.0, 0.3 + 0.5 * dug, 0.1 + 0.14 * dug, PAL.sandDark);
    heap(p, 3.3, 1.5, 0.24 + 0.4 * dug, 0.08 + 0.1 * dug, PAL.sandDark);
    if (dug > 0.15) ladder(p, 2.5, 1.95, 2.42, 1.5);
    gang(p, 1.06, 2.32, dug > 0 ? 2 : 0, s.variant + 11);
    if (dug > 0) basket(p, 1.5, 2.3, 0.16, PAL.sandDark);
  } else if (front <= 0) {
    scaffold(p, BENCH.x + 0.5, BENCH_FOOT + 0.04, BENCH.w - 1.0, Math.max(0.2, BENCH.h * body + 0.1));
    gang(p, 0.5, 2.82, 2, s.variant + 13);
  } else {
    // the bricklayers' scaffold stands where the front is still plain
    const { x, step } = nicheSpan();
    const from = x + step * 2 * Math.ceil(NICHES * grown(r, 3, 0, 0.6));
    const to = BENCH.x + BENCH.w - 0.3;
    if (to - from > 0.4) scaffold(p, from, BENCH_FOOT + 0.04, to - from, BENCH.h * 0.9);
    person(p, 0.56, 2.84, 0.32, s.variant + 14, 1);
  }
  if (grown(r, 1) > 0) {
    brickStack(p, 3.1, 2.86, 0.42, 0.2);
    brickStack(p, 2.74, 2.9, 0.26, 0.11);
    heap(p, 2.3, 2.9, 0.34, 0.09, PAL.siltDry);
  }
  if (front > 0) stone(p, 1.5, 2.66, 0.3, 0.14, 0.12);
}

/** Before the false door of the finished tomb: the offering slab with its loaves, and someone bringing more. */
function mastabaServed(p: Pen, s: BuildingSprite): void {
  const { x, step } = nicheSpan();
  const fx = x + step * (FALSE_DOOR * 2 + 0.5);
  stone(p, fx - 0.08, BENCH_FOOT + 0.14, 0.42, 0.16, 0.1);
  p.oval(fx + 0.04, BENCH_FOOT + 0.1, 0.06, 0.035, PAL.grainRipe, PAL.grainRipeDark);
  p.oval(fx + 0.2, BENCH_FOOT + 0.12, 0.06, 0.035, PAL.grainRipe, PAL.grainRipeDark);
  jar(p, fx + 0.56, BENCH_FOOT + 0.36, 0.2);
  stela(p, 0.34, 2.72, 0.26);
  if (!s.active) return;
  person(p, fx - 0.36, BENCH_FOOT + 0.52, 0.34, s.variant + 15, 1);
  basket(p, fx - 0.1, BENCH_FOOT + 0.52, 0.17, PAL.grainRipe);
}

/**
 * Mastaba: a pit is dug and lined, then the bench-shaped brick mass rises over it; last its front is
 * given the rhythm of niches and a false door of white stone, before which offerings are laid.
 */
export function mastaba(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const body = grown(r, 2);
  plot(p, 4, 3, PAL.sand, PAL.sandDark);
  if (body <= 0) burialPit(p, grown(r, 0), grown(r, 1));
  else bench(p, body, grown(r, 3));
  if (r.done) mastabaServed(p, s);
  else mastabaSite(p, r, s);
}

// ---- rock tomb

/** The dressed panel of the tomb's front in the cliff face, and the foot of the cliff. */
const PANEL = { x: 0.72, y: 0.74, w: 1.56, h: 1.0 } as const;
const CLIFF_FOOT = PANEL.y + PANEL.h;
const DOOR_W = 0.34;
const DOOR_H = 0.56;

/** The outcrop the tomb is cut into: a lit top, a darker face with its beds of rock, scree at the foot. */
function cliff(p: Pen): void {
  p.flatPoly([2.9, 0.5, 3.1, 0.7, 3.1, 1.86, 0.3, 1.86, 0.1, 1.74], PAL.shade);
  p.poly(
    [0.04, 1.74, 0.12, 0.92, 0.3, 0.66, 0.86, 0.6, 1.5, 0.66, 2.2, 0.58, 2.74, 0.66, 2.9, 0.94, 2.97, 1.74],
    PAL.rockDark,
  );
  p.poly(
    [
      0.3, 0.66, 0.16, 0.1, 0.42, -0.5, 0.96, -0.78, 1.46, -0.68, 2.0, -0.82, 2.6, -0.52, 2.86, 0.06, 2.74,
      0.66, 2.2, 0.58, 1.5, 0.66, 0.86, 0.6,
    ],
    PAL.rockLight,
  );
  if (!p.fine) return;
  p.faint(0.5, () => {
    p.path([0.14, 1.0, 0.62, 0.96, 0.72, 1.0], PAL.cliff);
    p.path([2.28, 0.92, 2.6, 0.98, 2.9, 0.94], PAL.cliff);
    p.path([0.1, 1.36, 0.5, 1.32, 0.72, 1.36], PAL.cliff);
    p.path([2.28, 1.32, 2.7, 1.38, 2.94, 1.34], PAL.cliff);
    p.path([0.6, -0.1, 1.2, -0.2, 1.7, -0.08, 2.4, -0.16], PAL.rock);
    p.path([0.5, 0.3, 1.0, 0.22, 1.9, 0.32, 2.6, 0.24], PAL.rock);
  });
}

/** The front as far as it is cut: the dressed panel (from the top down), the doorway, then the paint. */
function tombFront(p: Pen, cut: number, bored: number, paint: number): void {
  if (cut <= 0) {
    // the masons' red guide lines on the untouched rock
    p.frame(PANEL.x, PANEL.y, PANEL.w, PANEL.h, PAL.red);
    return;
  }
  const h = PANEL.h * Math.max(0.12, cut);
  p.rect(PANEL.x, PANEL.y, PANEL.w, h, PAL.rockLight);
  p.flat(PANEL.x, PANEL.y, PANEL.w, Math.min(0.07, h), PAL.cliff);
  p.frame(PANEL.x, PANEL.y, PANEL.w, h);
  if (bored <= 0) return;
  const dw = DOOR_W * (0.5 + 0.5 * bored);
  const dh = DOOR_H * (0.4 + 0.6 * bored);
  const dx = 1.5 - dw / 2;
  if (paint > 0.4) p.rect(dx - 0.07, CLIFF_FOOT - dh - 0.02, dw + 0.14, dh + 0.02, PAL.red);
  p.rect(dx, CLIFF_FOOT - dh, dw, dh, PAL.black);
  if (paint > 0.15) paintedBand(p, PANEL.x + 0.14, CLIFF_FOOT - DOOR_H - 0.2, PANEL.w - 0.28, 0.13);
  if (paint > 0.7 && p.t >= 14) {
    // a painted dado along the foot of the front
    for (const side of [PANEL.x + 0.1, 1.5 + DOOR_W / 2 + 0.14] as const) {
      p.flat(side, CLIFF_FOOT - 0.12, PANEL.w / 2 - DOOR_W / 2 - 0.24, 0.045, PAL.blue);
      p.flat(side, CLIFF_FOOT - 0.07, PANEL.w / 2 - DOOR_W / 2 - 0.24, 0.035, PAL.yellow);
    }
  }
}

/** The forecourt: a levelled floor between two low walls of rough stone, with the way up from the south. */
function forecourt(p: Pen, laid: number): void {
  if (laid <= 0) return;
  const depth = 0.96 * laid;
  p.rect(PANEL.x - 0.1, CLIFF_FOOT, PANEL.w + 0.2, depth, PAL.sandLight, PAL.roadEdge);
  for (const x of [PANEL.x - 0.24, PANEL.x + PANEL.w + 0.1] as const) {
    p.block(x, CLIFF_FOOT, 0.14, depth, 0.16, PAL.rockLight, PAL.rock, true, false);
  }
  if (laid < 1) return;
  p.rect(1.26, CLIFF_FOOT + depth, 0.48, 0.2, PAL.sandLight, PAL.roadEdge);
  if (p.fine) p.line(1.26, CLIFF_FOOT + depth + 0.1, 1.74, CLIFF_FOOT + depth + 0.1, PAL.roadEdge);
}

/** The cutters' things: pole scaffolding on the face, the growing tip of chippings, the basket carriers. */
function rockTombSite(p: Pen, r: Rise, s: BuildingSprite): void {
  const cut = grown(r, 0);
  const bored = grown(r, 1);
  const paint = grown(r, 2);
  const spoil = (0.25 + 0.75 * Math.min(1, cut + bored)) * (1 - paint * 0.8);
  if (paint <= 0) stakes(p, PANEL.x - 0.2, CLIFF_FOOT + 0.06, PANEL.w + 0.4, 0.9);
  if (cut > 0 && bored <= 0) scaffold(p, PANEL.x + 0.1, CLIFF_FOOT + 0.03, PANEL.w - 0.2, PANEL.h * 0.92);
  if (paint > 0 && paint < 0.7) scaffold(p, PANEL.x + 0.14, CLIFF_FOOT + 0.03, 0.44, DOOR_H + 0.3);
  if (cut > 0) {
    heap(p, 2.56, 2.72, 0.3 + 0.5 * spoil, 0.08 + 0.2 * spoil, PAL.rock);
    heap(p, 2.2, 2.86, 0.2 + 0.36 * spoil, 0.05 + 0.12 * spoil, PAL.rockLight);
  }
  if (bored > 0 && paint <= 0) {
    person(p, 1.86, 2.3, 0.32, s.variant + 21, 1);
    basket(p, 2.06, 2.26, 0.16, PAL.rock);
  }
  gang(p, 0.34, 2.8, cut > 0 ? 2 : 1, s.variant + 22);
  if (paint > 0) jar(p, 0.9, 2.86, 0.18);
}

/** What stands in the forecourt of the finished tomb: two stelae, an offering slab, a visitor. */
function rockTombServed(p: Pen, s: BuildingSprite): void {
  stela(p, PANEL.x + 0.14, CLIFF_FOOT + 0.3, 0.26);
  stela(p, PANEL.x + PANEL.w - 0.14, CLIFF_FOOT + 0.3, 0.26);
  stone(p, 1.34, CLIFF_FOOT + 0.52, 0.32, 0.14, 0.09);
  p.oval(1.5, CLIFF_FOOT + 0.5, 0.07, 0.035, PAL.grainRipe, PAL.grainRipeDark);
  if (!s.active) return;
  person(p, 1.06, CLIFF_FOOT + 0.9, 0.34, s.variant + 23, 1);
}

/**
 * Rock tomb: a smooth front is dressed in the face of a cliff, a doorway and chambers are cut behind
 * it, and at the end the lintel and jambs are painted and a walled forecourt laid out before it.
 */
export function rockTomb(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  cliff(p);
  forecourt(p, grown(r, 2, 0.3, 1));
  tombFront(p, grown(r, 0), grown(r, 1), grown(r, 2));
  if (r.done) rockTombServed(p, s);
  else rockTombSite(p, r, s);
}

/** Tiles each tomb rises above the north edge of its footprint. */
export const TOMB_RISE = { mastaba: 0.15, rockTomb: 0.95 } as const;
