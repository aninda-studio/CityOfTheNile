// SPDX-License-Identifier: GPL-3.0-or-later
//
// Great works, the temples. The sun temple is an open court on a brick platform, with a squat, broad
// obelisk of masonry on a leaning podium and an altar under the sky before it. The great temple is
// built from the back to the front: sanctuary, hall of columns, court and gateway towers, and last the
// paint and the flag poles.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { Pen } from './kit';
import { brickStack, column, flag, heap, palm, person, scaffold, stakes, stone } from './parts';
import {
  blockPile,
  CASING,
  cast,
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

// ---- sun temple

/** The brick platform the sun temple stands on; everything on it is drawn this much higher. */
const DECK = { x: 0.3, y: 0.9, w: 5.4, d: 6.4, h: 0.18 } as const;
/** The court wall on the platform: outer edges, thickness, height. */
const COURT = { x0: 0.42, y0: 1.02, x1: 5.58, y1: 7.18, t: 0.26, h: 0.55 } as const;
/** The podium of the obelisk and the obelisk itself (ground rectangles, heights and leans). */
const PODIUM = { x: 1.55, y: 1.5, w: 2.9, d: 2.4, h: 1.0, lean: 0.36 } as const;
const SHAFT = { x: 2.4, y: 2.2, w: 1.2, d: 1.0, h: 1.8, lean: 0.18, cap: 0.45 } as const;
/** Where the builders' ramp to the obelisk starts in the court, and its width. */
const SUN_RAMP = { x: 2.72, w: 0.56, foot: 6.2 } as const;

/** The platform, laid in brick from the north; then its paving of white stone. */
function deck(p: Pen, laid: number, paved: number): void {
  if (laid <= 0) return;
  const d = DECK.d * Math.max(0.1, laid);
  p.block(DECK.x, DECK.y, DECK.w, d, DECK.h, PAL.mudbrickLight, PAL.mudbrick);
  if (p.fine && laid < 1)
    p.courses(DECK.x, DECK.y - DECK.h, DECK.w, d, Math.round(d / 0.4), PAL.mudbrickDark);
  if (paved <= 0) return;
  const inner = (COURT.y1 - COURT.y0) * paved;
  p.rect(COURT.x0, COURT.y0 - DECK.h, COURT.x1 - COURT.x0, inner, PAL.plaster, PAL.inkSoft);
}

/** The court wall: the north side first, then (with `front`) the sides and the south side with its gate. */
function courtWall(p: Pen, k: number, front: boolean, active: boolean): void {
  if (k <= 0) return;
  const h = Math.max(0.06, COURT.h * k);
  const w = COURT.x1 - COURT.x0;
  const y0 = COURT.y0 - DECK.h;
  const y1 = COURT.y1 - DECK.h;
  if (!front) {
    p.block(COURT.x0, y0, w, COURT.t, h, PAL.white, PAL.limestone);
    return;
  }
  p.block(COURT.x0, y0, COURT.t, y1 - y0, h, PAL.white, PAL.limestone);
  p.block(COURT.x1 - COURT.t, y0, COURT.t, y1 - y0, h, PAL.white, PAL.limestone);
  p.block(COURT.x0, y1 - COURT.t, w, COURT.t, h, PAL.white, PAL.limestone);
  p.courses(COURT.x0, y1 - h, w, h, 2, PAL.limestoneShade);
  marks(p, COURT.x0, y1 - COURT.t, w, COURT.t, h, true);
  if (k < 1) return;
  // the gatehouse in the middle of the south side, and the way down from the platform
  p.block(2.4, y1 - COURT.t - 0.06, 1.2, COURT.t + 0.12, COURT.h + 0.22, PAL.white, PAL.limestone, false);
  p.flat(2.4, y1 + 0.06 - COURT.h - 0.22, 1.2, 0.06, PAL.limestoneShade);
  p.door(2.8, y1 + 0.06, 0.4, 0.5, active, PAL.limestoneShade);
  p.rect(2.62, DECK.y + DECK.d, 0.76, 0.6, PAL.limestone, PAL.inkSoft);
  if (p.fine)
    for (const dy of [0.2, 0.4] as const) p.line(2.62, 7.3 + dy, 3.38, 7.3 + dy, PAL.limestoneShade);
}

/** The podium with leaning sides, cased in white stone above a foot of red granite. */
function podium(p: Pen, k: number): void {
  if (k <= 0) return;
  const h = Math.max(0.06, PODIUM.h * k);
  const lean = PODIUM.lean * k;
  cast(p, PODIUM.x, PODIUM.y - DECK.h, PODIUM.w, PODIUM.d, 0.1 + 0.12 * k);
  solid(p, PODIUM.x, PODIUM.y, PODIUM.w, PODIUM.d, h, lean, CASING, DECK.h);
  coursed(p, PODIUM.x, PODIUM.y, PODIUM.w, PODIUM.d, h, lean, 5, DECK.h, PAL.limestoneShade);
  const foot = PODIUM.y + PODIUM.d - DECK.h;
  p.rect(PODIUM.x, foot - 0.1, PODIUM.w, 0.1, PAL.granite);
}

/** The obelisk: broad and squat, built of blocks, with a pointed cap that is gilded at the end. */
function sunObelisk(p: Pen, k: number, capped: boolean, gilded: boolean): void {
  if (k <= 0) return;
  const lift = DECK.h + PODIUM.h;
  const h = Math.max(0.08, SHAFT.h * k);
  const lean = SHAFT.lean * k;
  solid(p, SHAFT.x, SHAFT.y, SHAFT.w, SHAFT.d, h, lean, CASING, lift);
  coursed(p, SHAFT.x, SHAFT.y, SHAFT.w, SHAFT.d, h, lean, 7, lift, PAL.limestoneShade);
  if (!capped) return;
  const inset = SHAFT.lean;
  solid(
    p,
    SHAFT.x + inset,
    SHAFT.y + inset,
    SHAFT.w - 2 * inset,
    SHAFT.d - 2 * inset,
    SHAFT.cap,
    SHAFT.w / 2,
    gilded ? GILT : CASING,
    lift + SHAFT.h,
  );
}

/** Screen height of the level the obelisk's builders have reached: on the podium, then on the shaft. */
function sunHead(base: number, shaft: number): number {
  if (shaft <= 0) return PODIUM.y + PODIUM.d - PODIUM.lean * base - PODIUM.h * base - DECK.h;
  return SHAFT.y + SHAFT.d - SHAFT.lean * shaft - SHAFT.h * shaft - PODIUM.h - DECK.h;
}

/** The altar under the open sky, with the round basins in which the offerings were washed. */
function altar(p: Pen, k: number, active: boolean, seed: number): void {
  if (k <= 0.3) return;
  const y = 5.0 - DECK.h;
  p.block(2.5, y, 1.0, 0.7, 0.14, PAL.white, PAL.limestone, true, false);
  p.oval(3.0, y + 0.21, 0.26, 0.17, PAL.plaster, PAL.inkSoft);
  if (k > 0.6) {
    for (let i = 0; i < 4; i++) p.oval(1.02, 4.3 + i * 0.5 - DECK.h, 0.15, 0.1, PAL.white, PAL.inkSoft);
    if (p.t >= 14)
      for (let i = 0; i < 4; i++) p.blob(1.02, 4.3 + i * 0.5 - DECK.h, 0.08, 0.05, PAL.riverLight);
  }
  if (k < 1) return;
  p.oval(2.86, y + 0.16, 0.07, 0.04, PAL.grainRipe, PAL.grainRipeDark);
  p.oval(3.12, y + 0.2, 0.07, 0.04, PAL.red, PAL.redDeep);
  if (!active) return;
  person(p, 2.26, y + 0.62, 0.36, seed, 1);
  person(p, 3.76, y + 0.6, 0.36, seed + 1, -1);
  person(p, 4.7, 6.3 - DECK.h, 0.34, seed + 2, -1);
}

/** The builders' things at the sun temple. */
function sunSite(p: Pen, r: Rise, s: BuildingSprite): void {
  stakes(p, 0.12, 0.72, 5.76, 7.1);
  const laid = grown(r, 0);
  if (laid < 1) {
    brickStack(p, 4.6, 7.86, 0.5, 0.2);
    brickStack(p, 4.0, 7.9, 0.34, 0.12);
    heap(p, 1.0, 7.86, 0.5, 0.12, PAL.siltDry);
    gang(p, 1.6, 1.3 + DECK.d * laid, 3, s.variant + 61);
    return;
  }
  blockPile(p, 0.5, 7.82, 3);
  blockPile(p, 4.5, 7.86, 3);
  if (grown(r, 1) < 1) sledgeTeam(p, 2.0, 7.8, 3, s.variant + 62, 1);
}

/** The ramp to the obelisk while it is building; it is taken away as the altar is set up. */
function sunRamp(p: Pen, r: Rise, seed: number): void {
  const base = grown(r, 2, 0, 0.4);
  if (base <= 0) return;
  const foot = SUN_RAMP.foot - DECK.h;
  const meet = PODIUM.y + PODIUM.d - DECK.h;
  const full = sunHead(base, grown(r, 2, 0.4, 0.92));
  const head = foot + (full - foot) * (1 - grown(r, 3, 0, 0.3));
  ramp(p, SUN_RAMP.x, SUN_RAMP.x, SUN_RAMP.w, foot, meet, head);
  if (grown(r, 3) <= 0) rampGang(p, SUN_RAMP.x, SUN_RAMP.x, SUN_RAMP.w, foot, head, 0.3, 3, seed);
}

/**
 * Sun temple: a brick platform, then the walled court of white stone, then the podium and its broad
 * obelisk, and last the altar before it and the gilding of the obelisk's cap.
 */
export function sunTemple(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const walled = r.done ? 1 : grown(r, 1);
  deck(p, r.done ? 1 : grown(r, 0), walled);
  courtWall(p, walled, false, s.active);
  podium(p, r.done ? 1 : grown(r, 2, 0, 0.4));
  sunObelisk(
    p,
    r.done ? 1 : grown(r, 2, 0.4, 0.92),
    r.done || grown(r, 2, 0.92, 1) > 0,
    r.done || grown(r, 3) > 0.7,
  );
  altar(p, r.done ? 1 : grown(r, 3), s.active, s.variant + 64);
  if (!r.done) sunRamp(p, r, s.variant + 63);
  courtWall(p, walled, true, s.active);
  if (!r.done) sunSite(p, r, s);
}

// ---- great temple

const SANCTUARY = { x: 2.2, y: 0.8, w: 3.6, d: 1.55, h: 1.0 } as const;
const HALL = { x: 1.0, y: 2.35, w: 6.0, d: 2.6, h: 1.55 } as const;
const HALL_FOOT = HALL.y + HALL.d;
/** Thickness of the roof slabs and the beams under them, seen along the roof's south edge. */
const ARCHITRAVE = 0.18;
/** Columns in each row of the hall, and where the rows stand. */
const COLUMNS = 8;
const COLUMN_ROWS = [3.2, 4.05, 4.9] as const;
/** The gateway: two towers with leaning faces and the gate between them. */
const TOWER = { y: 8.1, w: 3.3, d: 0.85, h: 2.4, lean: 0.2 } as const;
const TOWER_X = [0.3, 4.4] as const;
const PYLON_FOOT = TOWER.y + TOWER.d;
/** The four flag poles before the towers. */
const MASTS = [1.1, 2.75, 5.25, 6.9] as const;

/** The plan of the temple laid out in brick footings, from the sanctuary at the back towards the front. */
function footings(p: Pen, laid: number): void {
  const plan = [
    [SANCTUARY.x, SANCTUARY.y, SANCTUARY.w, SANCTUARY.d],
    [HALL.x, HALL.y, HALL.w, HALL.d],
    [0.7, HALL_FOOT, 6.6, TOWER.y - HALL_FOOT],
    [0.3, TOWER.y, 7.4, TOWER.d],
  ] as const;
  plan.forEach(([x, y, w, d], i) => {
    const k = Math.min(1, laid * plan.length - i);
    if (k <= 0) return;
    p.rect(x, y, w, d * k, PAL.mudbrickLight);
    if (p.t >= 12 && d * k > 0.3)
      p.rect(x + 0.14, y + 0.14, w - 0.28, d * k - 0.2, PAL.sandLight, PAL.inkSoft);
  });
}

/** The sanctuary at the back: stone walls that rise and are roofed. */
function sanctuary(p: Pen, k: number): void {
  if (k <= 0) return;
  p.walls(SANCTUARY.x, SANCTUARY.y, SANCTUARY.w, SANCTUARY.d, Math.max(0.08, SANCTUARY.h * k), 'stone');
  if (k < 1 && p.t >= 14) {
    // the shrine of red granite for the god's image, set in place before the roof closes over it
    p.rect(3.7, SANCTUARY.y + 0.5 - SANCTUARY.h * k, 0.6, 0.5, PAL.granite);
  }
}

function columnX(i: number): number {
  return 1.55 + (i * 4.9) / (COLUMNS - 1);
}

/**
 * One row of the hall's columns on the line `base`. Until a column has its full height (`k` below 1)
 * it is a stack of drums without a capital.
 */
function columnRow(p: Pen, base: number, k: number, painted: boolean): void {
  const h = Math.max(0.14, (HALL.h - ARCHITRAVE) * k);
  for (let i = 0; i < COLUMNS; i++) {
    const x = columnX(i);
    if (k >= 1) column(p, x, base, h, 0.11, PAL.limestone, painted ? PAL.green : PAL.limestoneShade);
    else p.rect(x - 0.11, base - h, 0.22, h, PAL.limestone);
  }
}

/**
 * The hall of columns. Its walls and its columns rise together (`stood`); then the roof is laid over
 * them from the back (`roofed`), with a higher roof over the middle aisle; the paint comes last.
 */
function hypostyle(p: Pen, stood: number, roofed: number, painted: boolean): void {
  if (stood <= 0) return;
  const wallH = Math.max(0.08, HALL.h * stood);
  p.rect(HALL.x, HALL.y, HALL.w, HALL.d, PAL.plaster, PAL.inkSoft);
  p.block(HALL.x, HALL.y, 0.24, HALL.d, wallH, PAL.limestone, PAL.limestone);
  p.block(HALL.x + HALL.w - 0.24, HALL.y, 0.24, HALL.d, wallH, PAL.limestone, PAL.limestone);
  const edge = HALL.y + HALL.d * roofed;
  if (roofed > 0) {
    const top = edge - HALL.h;
    p.flat(HALL.x, top, HALL.w, HALL.h, PAL.ink);
    p.rect(HALL.x, top, HALL.w, ARCHITRAVE, PAL.limestone);
    if (painted) {
      p.flat(HALL.x, top + 0.07, HALL.w, 0.04, PAL.red);
      p.flat(HALL.x, top + 0.12, HALL.w, 0.035, PAL.blue);
    }
    p.frame(HALL.x, top, HALL.w, HALL.h);
    p.rect(HALL.x, HALL.y - HALL.h, HALL.w, HALL.d * roofed, PAL.limestone);
    if (p.fine)
      p.courses(HALL.x, HALL.y - HALL.h, HALL.w, HALL.d * roofed, Math.round(roofed * 4), PAL.limestoneShade);
  }
  for (const base of COLUMN_ROWS) if (base > edge) columnRow(p, base, stood, painted);
  if (roofed < 1) return;
  columnRow(p, HALL_FOOT, 1, painted);
  // the higher roof of the middle aisle, with the window slits under it
  p.walls(3.25, HALL.y - HALL.h, 1.5, HALL.d, 0.28, 'stone', false);
  if (p.t >= 14)
    for (const x of [3.42, 3.72, 4.02, 4.32] as const)
      p.flat(x, HALL_FOOT - HALL.h - 0.2, 0.14, 0.13, PAL.ink);
}

/** The open court between hall and gateway: side walls, paving, the altar and those who serve it. */
function templeCourt(p: Pen, k: number, served: boolean, seed: number): void {
  if (k <= 0) return;
  const h = Math.max(0.06, 0.7 * k);
  const d = TOWER.y - HALL_FOOT;
  p.rect(0.9, HALL_FOOT, 6.2, d, PAL.plaster, PAL.inkSoft);
  p.block(0.7, HALL_FOOT, 0.26, d, h, PAL.limestone, PAL.limestone);
  p.block(7.04, HALL_FOOT, 0.26, d, h, PAL.limestone, PAL.limestone);
  if (k < 1) return;
  stone(p, 3.7, HALL_FOOT + 0.42, 0.6, 0.22, 0.16);
  if (!served) return;
  person(p, 2.5, HALL_FOOT + 0.72, 0.36, seed, 1);
  person(p, 2.84, HALL_FOOT + 0.8, 0.36, seed + 1, 1);
  person(p, 5.3, HALL_FOOT + 0.76, 0.36, seed + 2, -1);
}

/** The painted decoration of one tower: a cornice of coloured strokes and two bands below it. */
function towerPaint(p: Pen, x: number, paint: number): void {
  const top = PYLON_FOOT - TOWER.lean - TOWER.h;
  const w = TOWER.w - 2 * TOWER.lean;
  if (paint > 0.15) paintedBand(p, x + TOWER.lean, top + 0.1, w, 0.16);
  if (paint > 0.35 && p.t >= 12) {
    p.flat(x + TOWER.lean - 0.02, top + 0.36, w + 0.04, 0.06, PAL.red);
    p.flat(x + TOWER.lean - 0.03, top + 0.45, w + 0.06, 0.05, PAL.blue);
    p.flat(x + 0.05, PYLON_FOOT - 0.2, TOWER.w - 0.1, 0.06, PAL.yellow);
    p.flat(x + 0.04, PYLON_FOOT - 0.12, TOWER.w - 0.08, 0.05, PAL.blue);
  }
}

/** One tower of the gateway, raised to `k` of its height. */
function tower(p: Pen, x: number, k: number, paint: number): void {
  const h = Math.max(0.08, TOWER.h * k);
  const lean = TOWER.lean * k;
  cast(p, x, TOWER.y, TOWER.w, TOWER.d, 0.1 + 0.14 * k);
  solid(p, x, TOWER.y, TOWER.w, TOWER.d, h, lean, CASING);
  const top = PYLON_FOOT - lean - h;
  if (k < 1) {
    coursed(p, x, TOWER.y, TOWER.w, TOWER.d, h, lean, 8, 0, PAL.limestoneShade);
    return;
  }
  p.flat(x + lean, top, TOWER.w - 2 * lean, 0.07, PAL.limestoneShade);
  p.courses(x + lean, top + 0.6, TOWER.w - 2 * lean, TOWER.h - 0.85, 5, PAL.limestoneShade);
  towerPaint(p, x, paint);
}

/** The gate between the towers; its lintel carries the sun disc with outspread wings once it is painted. */
function gate(p: Pen, k: number, paint: number, open: boolean): void {
  if (k <= 0) return;
  const h = 1.55 * k;
  p.block(3.6, TOWER.y + 0.12, 0.8, TOWER.d - 0.2, Math.max(0.08, h), PAL.limestone, PAL.limestone, false);
  if (k < 1) return;
  const top = PYLON_FOOT - 0.08 - h;
  p.flat(3.6, top, 0.8, 0.07, PAL.limestoneShade);
  p.door(3.76, PYLON_FOOT - 0.08, 0.48, 1.0, open, PAL.limestoneShade);
  if (paint <= 0.8 || p.t < 12) return;
  p.flat(3.68, top + 0.2, 0.64, 0.06, PAL.blue);
  p.blob(4.0, top + 0.23, 0.07, 0.07, PAL.red);
}

/** Screen height of the top of the towers' south face when they stand `k` high. */
function pylonHead(k: number): number {
  return PYLON_FOOT - TOWER.lean * k - TOWER.h * k;
}

/** The builders' things at the great temple. */
function templeSite(p: Pen, r: Rise, s: BuildingSprite): void {
  stakes(p, 0.12, 0.6, 7.76, 9.24);
  if (grown(r, 0) < 1) {
    brickStack(p, 6.3, 9.8, 0.5, 0.2);
    brickStack(p, 5.8, 9.84, 0.34, 0.12);
    heap(p, 1.2, 9.8, 0.5, 0.12, PAL.siltDry);
    gang(p, 2.4, 9.5, 3, s.variant + 71);
    return;
  }
  const towers = grown(r, 3, 0, 0.85);
  if (grown(r, 1) > 0 && grown(r, 1) < 1)
    scaffold(
      p,
      SANCTUARY.x + 0.3,
      SANCTUARY.y + SANCTUARY.d + 0.05,
      SANCTUARY.w - 0.6,
      SANCTUARY.h * grown(r, 1) + 0.1,
    );
  if (towers > 0 && grown(r, 4) < 0.4) {
    // a ramp against each tower, taken down when the painters come
    const head = pylonHead(towers);
    for (const [x, seed] of [
      [1.6, 72],
      [5.7, 76],
    ] as const) {
      ramp(p, x, x, 0.6, 9.92, PYLON_FOOT, head);
      rampGang(p, x, x, 0.6, 9.92, head, 0.3, 3, s.variant + seed);
    }
  }
  if (grown(r, 4) > 0 && grown(r, 4) < 0.8) {
    scaffold(p, 0.5, PYLON_FOOT + 0.04, 2.9, TOWER.h * 0.9);
    scaffold(p, 4.6, PYLON_FOOT + 0.04, 2.9, TOWER.h * 0.9);
  }
  blockPile(p, 0.4, 9.86, 3);
  blockPile(p, 6.7, 9.9, 3);
  if (grown(r, 4) <= 0) sledgeTeam(p, 3.2, 9.8, 3, s.variant + 79, 1);
}

/**
 * Great temple: footings, the sanctuary, the hall of columns, the court and the gateway towers, and
 * at the end the paint, the flag poles and the palms of its approach.
 */
export function greatTemple(p: Pen, s: BuildingSprite): void {
  const r = riseOf(s);
  const paint = r.done ? 1 : grown(r, 4);
  const towers = r.done ? 1 : grown(r, 3, 0, 0.85);
  footings(p, r.done ? 1 : grown(r, 0));
  sanctuary(p, r.done ? 1 : grown(r, 1));
  hypostyle(p, r.done ? 1 : grown(r, 2, 0, 0.5), r.done ? 1 : grown(r, 2, 0.5, 1), paint > 0.55);
  templeCourt(p, r.done ? 1 : grown(r, 3, 0, 0.3), r.done && s.active, s.variant + 80);
  if (towers > 0) {
    gate(p, r.done ? 1 : grown(r, 3, 0.6, 1), paint, s.active);
    for (const x of TOWER_X) tower(p, x, towers, paint);
    marks(p, TOWER_X[0] + TOWER.lean, TOWER.y, TOWER.w - 2 * TOWER.lean, TOWER.d, TOWER.h * towers, true);
  } else {
    // nothing a flood would mark stands in view yet: the hall's own walls are behind its columns
    p.mass = null;
  }
  if (!r.done) templeSite(p, r, s);
  // the flag poles go up one by one, each stepped in a stone socket
  const raised = r.done ? MASTS.length : Math.floor(grown(r, 4, 0.5, 0.95) * MASTS.length);
  MASTS.slice(0, raised).forEach((x, i) => {
    p.rect(x - 0.08, PYLON_FOOT, 0.16, 0.1, PAL.limestoneShade);
    flag(p, x, PYLON_FOOT + 0.08, 3.3, i === 0 || i === 3 ? PAL.red : PAL.blue, 0.42);
    // the gilded tip of the pole
    p.rect(x - 0.035, PYLON_FOOT - 3.3, 0.07, 0.09, PAL.gold);
  });
  if (!r.done) return;
  p.rect(3.5, PYLON_FOOT + 0.1, 1.0, 0.94, PAL.sandLight, PAL.roadEdge);
  palm(p, 0.6, 9.86, 0.7, s.variant + 3);
  palm(p, 7.4, 9.86, 0.7, s.variant + 5);
  if (!s.active) return;
  person(p, 3.8, 9.66, 0.36, s.variant + 83, 1);
  person(p, 5.0, 9.86, 0.36, s.variant + 84, -1);
}

/** Tiles each temple rises above the north edge of its footprint. */
export const TEMPLE_RISE = { sunTemple: 0.85, greatTemple: 0.3 } as const;
