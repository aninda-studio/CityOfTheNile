// SPDX-License-Identifier: GPL-3.0-or-later
//
// Great works, the pyramids. The step pyramid rises tier by tier inside its niched enclosure wall; the
// true pyramid rises course by course beside its ramp, is cased in white stone from the top down as
// the ramp is taken away, and is finished with a gilded capstone.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { Pen } from './kit';
import { heap, ladder, person, stakes } from './parts';
import {
  blockPile,
  CASING,
  CORE,
  cast,
  castLeaning,
  coursed,
  GILT,
  gang,
  grown,
  marks,
  paintedBand,
  type Rise,
  ramp,
  rampGang,
  riseOf,
  sledgeTeam,
  solid,
} from './works-kit';

// ---- step pyramid

/** The lowest tier on the ground, and how each tier above is set in, how high it is and how it leans. */
const STEP = { x: 1.3, y: 1.15, w: 5.4, d: 4.75, inset: 0.38, h: 0.5, lean: 0.17, tiers: 6 } as const;
const STEP_FOOT = STEP.y + STEP.d;
/** The enclosure wall: its outer edges, thickness and height. */
const WALL = { x0: 0.2, y0: 0.5, x1: 7.8, y1: 7.8, t: 0.3, h: 0.5 } as const;
/** The ramp against the south face: where its track starts and how wide it is. */
const STEP_RAMP = { x: 4.7, w: 0.6, foot: 6.95 } as const;

/** The share of each tier that is built: the first mastaba, then four steps, then six. */
function tiersBuilt(r: Rise): number[] {
  const built = [grown(r, 2)];
  for (let j = 1; j <= 3; j++) built.push(grown(r, 3, (j - 1) / 3, j / 3));
  for (let j = 4; j <= 5; j++) built.push(grown(r, 4, (j - 4) / 2, (j - 3) / 2));
  return built;
}

/** One tier of the step pyramid, raised to `share` of its height, in rough stone or in its fine casing. */
function tier(p: Pen, j: number, share: number, cased: boolean): void {
  const x = STEP.x + j * STEP.inset;
  const y = STEP.y + j * STEP.inset;
  const w = STEP.w - 2 * j * STEP.inset;
  const d = STEP.d - 2 * j * STEP.inset;
  const h = Math.max(0.05, STEP.h * share);
  const lean = STEP.lean * share;
  // each tier throws its shadow on the step below, which is what makes the steps read as steps
  if (j > 0) cast(p, x, y - j * STEP.h, w, d, (STEP.inset - STEP.lean) * (0.4 + 0.6 * share));
  solid(p, x, y, w, d, h, lean, cased ? CASING : CORE, j * STEP.h);
  if (!cased) coursed(p, x, y, w, d, h, lean, 3, j * STEP.h);
}

/** Screen height of the south edge of the level the builders stand on. */
function stepHead(built: readonly number[]): number {
  let top = 0;
  built.forEach((share, j) => {
    if (share > 0) top = j;
  });
  const z = top * STEP.h + STEP.h * (built[top] ?? 0);
  return STEP_FOOT - top * STEP.inset - z;
}

/** The six tiers as far as they are built, the upper ones cased first. */
function stepTiers(p: Pen, built: readonly number[], casing: number): void {
  if ((built[0] ?? 0) <= 0) return;
  // the shadow of the whole stepped mass, longer as more tiers stand
  const up = built.filter((share) => share > 0).length / STEP.tiers;
  castLeaning(p, STEP.x, STEP.y, STEP.w, STEP.d, STEP.inset * (STEP.tiers - 1) * up, 0.2 + 0.4 * up);
  built.forEach((share, j) => {
    if (share > 0) tier(p, j, share, casing * STEP.tiers >= STEP.tiers - j - 0.001);
  });
}

/** The court as far as it is levelled (from the north), and the burial shaft sunk in its middle. */
function stepCourt(p: Pen, r: Rise): void {
  const level = grown(r, 0);
  if (level > 0) {
    p.rect(
      WALL.x0 + 0.1,
      WALL.y0 + 0.1,
      WALL.x1 - WALL.x0 - 0.2,
      (WALL.y1 - WALL.y0 - 0.2) * level,
      PAL.sandLight,
      PAL.sandDark,
    );
  }
  const sunk = grown(r, 1);
  if (sunk <= 0 || grown(r, 2) > 0) return;
  const side = 0.5 + 0.5 * sunk;
  p.rect(4 - side / 2, 3.5 - side / 2, side, side, PAL.cliff);
  p.rect(4 - side / 2, 3.5 - side / 2, side, 0.1 + 0.22 * sunk, PAL.sandDark);
  ladder(p, 4.2, 3.5 + side / 2 + 0.06, 4.14, 3.5 - side / 4);
}

/** One of the small white chapels that line the court. */
function chapel(p: Pen, x: number, y: number): void {
  p.block(x, y, 0.5, 0.5, 0.3, PAL.white, PAL.limestone);
  if (p.t >= 14) p.flat(x + 0.2, y + 0.3, 0.1, 0.2, PAL.ink);
}

/** The enclosure wall of white stone with its niched front and the one true gate, raised to `k`. */
function precinct(p: Pen, k: number, front: boolean): void {
  if (k <= 0) return;
  const h = Math.max(0.06, WALL.h * k);
  const w = WALL.x1 - WALL.x0;
  if (!front) {
    p.block(WALL.x0, WALL.y0, w, WALL.t, h, PAL.white, PAL.limestone);
    p.niches(WALL.x0, WALL.y0 + WALL.t - h, w, h, 20, PAL.limestoneShade);
    return;
  }
  const depth = WALL.y1 - WALL.y0;
  p.block(WALL.x0, WALL.y0, WALL.t, depth, h, PAL.white, PAL.limestone);
  p.block(WALL.x1 - WALL.t, WALL.y0, WALL.t, depth, h, PAL.white, PAL.limestone);
  p.block(WALL.x0, WALL.y1 - WALL.t, w, WALL.t, h, PAL.white, PAL.limestone);
  p.niches(WALL.x0, WALL.y1 - h, w, h, 20, PAL.limestoneShade);
  // the gate, near the south-east corner
  if (k >= 1) {
    p.rect(6.0, WALL.y1 - h - 0.08, 0.7, h + 0.08, PAL.limestone);
    p.rect(6.22, WALL.y1 - h * 0.8, 0.26, h * 0.8, PAL.black);
  }
  marks(p, WALL.x0, WALL.y1 - WALL.t, w, WALL.t, h, true);
}

/** The builders' things in the court of the step pyramid. */
function stepSite(p: Pen, r: Rise, s: BuildingSprite, built: readonly number[]): void {
  const casing = grown(r, 5, 0, 0.7);
  stakes(p, 0.1, 0.42, 7.8, 7.44);
  if (grown(r, 0) < 1) {
    heap(p, 1.2, 7.3, 0.7, 0.16, PAL.sandDark);
    heap(p, 6.6, 7.2, 0.5, 0.12, PAL.sandDark);
    gang(p, 2.6, 0.8 + 6.2 * grown(r, 0), 3, s.variant + 31);
    return;
  }
  if (grown(r, 1) > 0 && grown(r, 2) <= 0) blockPile(p, 4.9, 3.9, 2, true);
  // the ramp reaches the level being built and comes down again as the casing is finished
  const head = stepHead(built);
  const foot = STEP_RAMP.foot;
  const top = foot + (head - foot) * (1 - casing);
  if ((built[0] ?? 0) > 0 && casing < 1) {
    ramp(p, STEP_RAMP.x, STEP_RAMP.x, STEP_RAMP.w, foot, STEP_FOOT, top);
    rampGang(p, STEP_RAMP.x, STEP_RAMP.x, STEP_RAMP.w, foot, top, 0.35, 3, s.variant + 32);
  }
  blockPile(p, 1.0, 6.9, 4);
  blockPile(p, 2.2, 7.25, 3);
  sledgeTeam(p, 3.0, 6.7, 3, s.variant + 33, 1);
  if (grown(r, 5) > 0) {
    blockPile(p, 6.1, 6.5, 3);
    gang(p, 6.2, 7.1, 2, s.variant + 35, -1);
  }
}

/** Step pyramid: the court is levelled and the shaft sunk; one, four and six tiers rise; then the casing and the wall. */
export function stepPyramid(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const built = tiersBuilt(r);
  const walled = grown(r, 5, 0.25, 1);
  if (r.done || grown(r, 0) >= 1) {
    p.rect(
      WALL.x0 + 0.1,
      WALL.y0 + 0.1,
      WALL.x1 - WALL.x0 - 0.2,
      WALL.y1 - WALL.y0 - 0.2,
      PAL.sandLight,
      PAL.sandDark,
    );
  }
  precinct(p, walled, false);
  if (!r.done) stepCourt(p, r);
  stepTiers(p, built, grown(r, 5, 0, 0.7));
  if (grown(r, 5, 0.8, 1) > 0) for (const y of [1.6, 2.8, 4.0] as const) chapel(p, 6.85, y);
  if (!r.done) stepSite(p, r, s, built);
  precinct(p, walled, true);
  if (r.done && s.active) {
    person(p, 2.4, 6.7, 0.34, s.variant + 36, 1);
    person(p, 2.75, 6.78, 0.34, s.variant + 37, 1);
    person(p, 5.4, 6.86, 0.34, s.variant + 38, -1);
  }
}

// ---- pyramid

/** The pyramid's base on the ground and its height (the slope of the Great Pyramid, about 52 degrees). */
const PYR = { x: 1.5, y: 0.75, side: 9, h: 5.72 } as const;
const PYR_FOOT = PYR.y + PYR.side;
/** The levelled square the pyramid stands on. */
const SQUARE = { x: 0.4, y: 0.35, w: 11.2, h: 10.75 } as const;
/** The ramp: where its track starts, beside the causeway, and how wide it is. */
const PYR_RAMP = { x: 3.3, w: 0.8, foot: 11.0 } as const;
/** Share of the height the gilded capstone takes. */
const CAPSTONE = 0.075;

/** The pyramid from the ground up to `to` of its height, as one leaning solid. */
function courses(p: Pen, from: number, to: number, cased: boolean): void {
  if (to <= from) return;
  const half = PYR.side / 2;
  const x = PYR.x + half * from;
  const y = PYR.y + half * from;
  const side = PYR.side * (1 - from);
  const h = PYR.h * (to - from);
  const lean = half * (to - from);
  const tones = cased ? (from >= 1 - CAPSTONE - 0.001 ? GILT : CASING) : CORE;
  solid(p, x, y, side, side, h, lean, tones, PYR.h * from);
  if (!cased) coursed(p, x, y, side, side, h, lean, Math.round(26 * (to - from)), PYR.h * from);
  else if (tones === CASING) {
    // the joints of the casing, barely seen: they tell the three faces apart and give the scale
    coursed(p, x, y, side, side, h, lean, Math.round(11 * (to - from)), PYR.h * from, PAL.limestoneShade);
  }
}

/** Screen height of the south edge of the pyramid at `k` of its height, and the west end of that edge. */
function levelAt(k: number): { y: number; x: number; side: number } {
  const half = PYR.side / 2;
  return { y: PYR_FOOT - half * k - PYR.h * k, x: PYR.x + half * k, side: PYR.side * (1 - k) };
}

/** How high the core stands: lower courses, the courses round the chamber, the upper courses. */
function coreHeight(r: Rise): number {
  return 0.3 * grown(r, 2) + 0.16 * grown(r, 3) + 0.54 * grown(r, 4);
}

/** The top the builders stand on: blocks waiting, the gang, and the granite roof of the chamber. */
function workingTop(p: Pen, r: Rise, k: number, seed: number): void {
  const top = levelAt(k);
  if (top.side < 1.3 || p.t < 12) return;
  const mid = top.y - top.side / 2;
  // the next course, laid from the north side: its edge shows that the top is a floor, not a hollow
  const m = Math.min(0.5, top.side * 0.12);
  solid(p, top.x + m, top.y - top.side + m, top.side - 2 * m, (top.side - 2 * m) * 0.45, 0.13, 0, CORE);
  const chamber = grown(r, 3);
  if (chamber > 0 && chamber < 1) {
    // the chamber, open to the sky until its granite beams are laid across
    p.rect(5.5, mid + 0.1, 1.0, 0.7, PAL.cliff);
    const beams = Math.round(chamber * 5);
    for (let i = 0; i < beams; i++) p.rect(5.5 + i * 0.2, mid + 0.1, 0.2, 0.7, PAL.granite);
    blockPile(p, 6.9, mid + 0.7, 2, true);
  }
  blockPile(p, top.x + 0.5, top.y - 0.3, Math.min(3, Math.floor(top.side / 1.2)));
  gang(p, top.x + top.side - 0.9, top.y - 0.25, Math.min(3, Math.floor(top.side)), seed, -1);
}

/** The ramp up the south face to level `k`, with a gang on it. */
function pyramidRamp(p: Pen, k: number, seed: number): void {
  if (k <= 0.02) return;
  const top = levelAt(k);
  const w = Math.min(PYR_RAMP.w, Math.max(0.3, top.side * 0.6));
  const headX = Math.max(PYR_RAMP.x, top.x + Math.min(0.2, top.side * 0.2));
  ramp(p, PYR_RAMP.x, headX, w, PYR_RAMP.foot, PYR_FOOT, top.y);
  rampGang(p, PYR_RAMP.x, headX, w, PYR_RAMP.foot, top.y, 0.3, 4, seed);
  rampGang(p, PYR_RAMP.x, headX, w, PYR_RAMP.foot, top.y, 0.72, 3, seed + 5);
}

/** The causeway from the south and the temple at the pyramid's foot, as far as each is built. */
function approach(p: Pen, road: number, temple: number, active: boolean): void {
  if (road <= 0) return;
  const len = (12 - PYR_FOOT - 0.75) * road;
  p.rect(5.62, 12 - len, 0.76, len, PAL.limestone, PAL.inkSoft);
  if (p.fine) {
    p.line(5.72, 12 - len, 5.72, 12, PAL.limestoneShade);
    p.line(6.28, 12 - len, 6.28, 12, PAL.limestoneShade);
  }
  if (road < 1) return;
  if (temple <= 0) {
    p.rect(4.9, PYR_FOOT + 0.04, 2.2, 0.7, PAL.limestoneShade, PAL.inkSoft);
    return;
  }
  const h = Math.max(0.08, 0.55 * temple);
  p.walls(4.9, PYR_FOOT + 0.02, 2.2, 0.72, h, 'stone');
  if (temple < 1) return;
  paintedBand(p, 4.96, PYR_FOOT + 0.74 - h + 0.05, 2.08, 0.1);
  p.door(5.84, PYR_FOOT + 0.74, 0.32, 0.36, active, PAL.limestoneShade);
  marks(p, 4.9, PYR_FOOT + 0.02, 2.2, 0.72, h, true);
}

/** The small pyramid beside the great one, as queens had. */
function lesserPyramid(p: Pen, k: number, cased: boolean): void {
  if (k <= 0) return;
  const side = 1.16;
  const x = 10.62;
  const y = 9.9;
  castLeaning(p, x, y, side, side, (side / 2) * k, 0.12);
  solid(p, x, y, side, side, 0.74 * k, (side / 2) * k, cased ? CASING : CORE);
}

/** The builders' things on the levelled square. */
function pyramidSite(p: Pen, r: Rise, s: BuildingSprite): void {
  const level = grown(r, 0);
  stakes(p, 0.14, 0.2, 11.72, 11.6);
  if (level < 1) {
    heap(p, 1.4, 11.6, 0.9, 0.18, PAL.sandDark);
    heap(p, 10.4, 11.5, 0.7, 0.14, PAL.sandDark);
    gang(p, 3.2, 0.9 + 9.6 * level, 4, s.variant + 41);
    gang(p, 7.4, 0.7 + 9.6 * level, 3, s.variant + 45, -1);
    return;
  }
  if (grown(r, 1) > 0) {
    blockPile(p, 0.7, 11.2, 4);
    blockPile(p, 1.0, 11.62, 3);
    blockPile(p, 8.0, 11.5, 4);
    sledgeTeam(p, 8.4, 11.05, 3, s.variant + 46, -1);
    sledgeTeam(p, 2.3, 10.7, 3, s.variant + 49, 1);
  }
  if (grown(r, 3) > 0 && grown(r, 3) < 1) blockPile(p, 9.2, 11.1, 2, true);
}

/**
 * Pyramid: a square is levelled and a causeway laid; the core rises in courses beside its ramp, with
 * the chamber roofed in granite on the way; the white casing comes down from the top as the ramp is
 * taken away; a gilded capstone ends the work.
 */
export function pyramid(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const level = r.done ? 1 : grown(r, 0);
  const core = r.done ? 1 : coreHeight(r);
  // the casing is laid from the top down: `bare` is the share of the height still showing rough stone
  const bare = r.done ? 0 : 1 - grown(r, 5, 0, 0.85);
  const capped = r.done || grown(r, 5, 0.92, 1) > 0;
  if (level > 0) p.rect(SQUARE.x, SQUARE.y, SQUARE.w, SQUARE.h * level, PAL.sandLight, PAL.sandDark);
  if (!r.done) pyramidSite(p, r, s);
  if (core > 0) {
    castLeaning(p, PYR.x, PYR.y, PYR.side, PYR.side, (PYR.side / 2) * core, 0.2 + 0.7 * core);
    courses(p, 0, Math.min(core, bare), false);
    if (core >= 1 && bare < 1) {
      const cap = 1 - CAPSTONE;
      courses(p, bare, capped ? cap : 1, true);
      if (capped) courses(p, cap, 1, true);
    }
  }
  approach(p, r.done ? 1 : grown(r, 1), r.done ? 1 : grown(r, 5, 0.5, 0.9), s.active);
  lesserPyramid(p, r.done ? 1 : grown(r, 4, 0.5, 1), r.done || grown(r, 5) > 0.6);
  if (!r.done && core > 0) {
    if (core < 1) workingTop(p, r, core, s.variant + 51);
    pyramidRamp(p, Math.min(core, bare), s.variant + 55);
  }
  if (r.done && s.active) {
    person(p, 5.2, 11.6, 0.34, s.variant + 57, 1);
    person(p, 6.9, 11.5, 0.34, s.variant + 58, -1);
  }
}

/** Tiles each pyramid rises above the north edge of its footprint. */
export const PYRAMID_RISE = { stepPyramid: 0.1, pyramid: 0.6 } as const;
