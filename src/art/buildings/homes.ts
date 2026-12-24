// SPDX-License-Identifier: GPL-3.0-or-later
//
// The five ranks of home, each on a plot of 2 by 2 tiles: reed hut, mud-brick house, town house,
// courtyard house and estate. A rank must be told from the others by its outline alone, and `variant`
// moves doors, awnings and yard things about so that a street does not look stamped.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { ArtGroup, Pen } from './kit';
import { awning, basket, column, fire, jar, jarRow, palm, plot, pool, smoke, tree } from './parts';

type Draw = (p: Pen, s: BuildingSprite) => void;

/** Rank 1: an oval hut of reeds daubed with mud, with a rolled mat for a door. */
function hut(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const hx = flip ? 1.14 : 0.86;
  const base = 1.42;
  p.blob(1, 1.12, 0.93, 0.8, PAL.road);
  p.blob(hx + 0.2, base + 0.02, 0.62, 0.15, PAL.shade);
  p.crown(hx, base, 0.6, 1.08, 0.2, PAL.thatch);
  if (p.fine) {
    for (const k of [-0.42, -0.22, 0.22, 0.42]) {
      const rise = 0.2 + 0.74 * Math.sqrt(1 - (k / 0.6) ** 2);
      p.line(hx + k, base - 0.12, hx + k * 0.82, base - rise, PAL.thatchDark);
    }
  }
  p.rect(hx - 0.6, base - 0.12, 1.2, 0.12, PAL.mudbrick);
  // The doorway: open with the mat rolled up above it, or the mat let down.
  p.rect(hx - 0.13, base - 0.46, 0.26, 0.46, s.active ? PAL.black : PAL.reed);
  p.rect(hx - 0.16, base - 0.54, 0.32, 0.08, PAL.reed);
  if (!s.active && p.fine) {
    p.line(hx - 0.13, base - 0.3, hx + 0.13, base - 0.3, PAL.thatchDark);
    p.line(hx - 0.13, base - 0.15, hx + 0.13, base - 0.15, PAL.thatchDark);
  }
  const side = flip ? 0.34 : 1.66;
  const kind = s.variant % 3;
  if (kind === 0) {
    jar(p, side, 1.5, 0.2);
    jar(p, side + (flip ? 0.12 : -0.12), 1.62, 0.16);
  } else if (kind === 1) {
    // a frame for drying fish
    p.line(side - 0.14, 1.6, side - 0.14, 1.28, PAL.woodDark, 1.3);
    p.line(side + 0.14, 1.6, side + 0.14, 1.28, PAL.woodDark, 1.3);
    p.line(side - 0.18, 1.3, side + 0.18, 1.3, PAL.woodDark, 1.3);
    for (const k of [-0.08, 0, 0.08]) p.flat(side + k - 0.015, 1.32, 0.035, 0.1, PAL.shallows);
  } else {
    basket(p, side, 1.6, 0.2, PAL.grainRipe);
  }
  // the cooking fire in front of the door
  const fx = flip ? 0.62 : 1.38;
  p.blob(fx, 1.76, 0.1, 0.05, PAL.inkSoft);
  if (s.active) {
    fire(p, fx, 1.76, 0.09);
    smoke(p, fx + 0.02, 1.6, 0.1);
  }
}

/** Rank 2: a small flat-roofed house of mud brick with a reed awning on the roof. */
function mudHouse(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  plot(p, 2, 2);
  p.walls(0.2, 0.45, 1.5, 0.9, 0.5, 'mud');
  awning(p, flip ? 0.3 : 0.98, 0.1, 0.62, 0.46, 0.2);
  jar(p, flip ? 1.42 : 0.5, 0.72, 0.17);
  if (s.variant % 3 === 2) p.rect(flip ? 1.1 : 0.72, 0.3, 0.3, 0.2, PAL.linen, PAL.inkSoft);
  p.door(flip ? 1.2 : 0.42, 1.35, 0.2, 0.34, s.active);
  p.slit(flip ? 0.5 : 1.32, 1.0);
  p.slit(flip ? 0.82 : 1.0, 1.0);
  // the yard: water jars by the door, a hearth, sometimes a lean-to for the goat
  if (s.variant % 3 === 1) {
    p.walls(flip ? 0.24 : 1.28, 1.42, 0.44, 0.3, 0.22, 'mud');
  } else {
    jarRow(p, flip ? 0.4 : 1.3, 1.72, 2, 0.2);
  }
  const fx = flip ? 1.5 : 0.5;
  p.blob(fx, 1.74, 0.09, 0.045, PAL.inkSoft);
  if (s.active) {
    fire(p, fx, 1.74, 0.08);
    smoke(p, fx + 0.02, 1.6, 0.1);
  }
}

/** Rank 3: a whitewashed town house of two storeys with a roof terrace. */
function townHouse(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  plot(p, 2, 2);
  p.walls(0.2, 0.55, 1.6, 0.85, 0.55, 'white');
  // the upper room stands on the back of the roof; the rest is the terrace
  const ux = flip ? 0.84 : 0.2;
  p.walls(ux, 0, 0.96, 0.5, 0.45, 'white');
  p.slit(ux + 0.2, 0.2, 0.08, 0.11);
  p.slit(ux + 0.66, 0.2, 0.08, 0.11);
  const tx = flip ? 0.3 : 1.24;
  awning(p, tx, 0.2, 0.46, 0.36, 0.17, PAL.linen, s.variant % 3 === 0 ? PAL.blue : PAL.red);
  jar(p, tx + (flip ? 0.36 : 0.1), 0.78, 0.15);
  p.door(flip ? 1.25 : 0.46, 1.4, 0.2, 0.36, s.active, PAL.red);
  for (const k of [0.3, 0.62]) p.slit((flip ? 0.25 : 0.95) + k, 1.03, 0.08, 0.1);
  if (s.variant % 3 === 2) {
    jarRow(p, flip ? 0.4 : 1.2, 1.76, 3, 0.18);
  } else {
    basket(p, flip ? 0.5 : 1.5, 1.76, 0.2, PAL.grainRipe);
    jar(p, flip ? 0.78 : 1.22, 1.76, 0.2);
  }
}

/** Rank 4: a courtyard house behind its own wall, with a columned porch and a garden tree. */
function courtyardHouse(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  plot(p, 2, 2);
  p.block(0.07, 0.35, 0.08, 1.52, 0.2, PAL.white, PAL.plaster, false);
  p.block(1.85, 0.35, 0.08, 1.52, 0.2, PAL.white, PAL.plaster, false);
  p.walls(0.15, 0.3, 1.7, 0.72, 0.6, 'white');
  awning(p, flip ? 0.3 : 1.12, -0.06, 0.58, 0.3, 0.16);
  p.slit(0.28, 0.6, 0.08, 0.1);
  p.slit(1.64, 0.6, 0.08, 0.1);
  // the porch: its floor, the wall in its shade, its roof and three painted columns
  const px = 0.5;
  const pw = 1;
  p.flat(px, 0.82, pw, 0.2, PAL.plasterShade);
  p.door(0.9, 1.02, 0.2, 0.2, s.active, PAL.red);
  p.rect(px, 1.02, pw, 0.26, PAL.plaster, PAL.inkSoft);
  p.rect(px - 0.03, 0.54, pw + 0.06, 0.28, PAL.white);
  p.flat(px - 0.03, 0.77, pw + 0.06, 0.05, s.variant % 3 === 0 ? PAL.blue : PAL.red);
  p.frame(px - 0.03, 0.54, pw + 0.06, 0.28);
  for (const cx of [px + 0.06, px + pw / 2, px + pw - 0.06])
    column(p, cx, 1.28, 0.46, 0.04, PAL.plaster, PAL.green);
  // the court: a shade tree on one side, the household's jars on the other
  tree(p, flip ? 1.58 : 0.42, 1.66, 0.2);
  jarRow(p, flip ? 0.3 : 1.42, 1.62, 2, 0.19);
  p.walls(0.07, 1.8, 0.68, 0.08, 0.2, 'white', false);
  p.walls(1.25, 1.8, 0.68, 0.08, 0.2, 'white', false);
}

/** Rank 5: a walled estate: a villa with a raised hall, its own granary, a pool and a palm. */
function estate(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = (x: number, w = 0): number => (flip ? 2 - x - w : x);
  plot(p, 2, 2, PAL.sandLight);
  p.block(0.06, 0.2, 0.08, 1.7, 0.24, PAL.white, PAL.plaster, false);
  p.block(1.86, 0.2, 0.08, 1.7, 0.24, PAL.white, PAL.plaster, false);
  p.walls(0.06, 0.2, 1.88, 0.08, 0.24, 'white', false);
  // the villa, with the high central hall that lights the rooms round it
  const vx = mx(0.16, 1.08);
  p.walls(vx, 0.28, 1.08, 0.64, 0.58, 'white');
  p.walls(vx + 0.22, -0.24, 0.64, 0.4, 0.2, 'white');
  p.slit(vx + 0.34, -0.01, 0.07, 0.07);
  p.slit(vx + 0.67, -0.01, 0.07, 0.07);
  p.slit(vx + 0.07, 0.52, 0.07, 0.1);
  p.slit(vx + 0.94, 0.52, 0.07, 0.1);
  const px = vx + 0.2;
  p.flat(px, 0.7, 0.68, 0.22, PAL.plasterShade);
  p.door(px + 0.25, 0.92, 0.18, 0.22, s.active, PAL.red);
  p.rect(px, 0.92, 0.68, 0.18, PAL.plaster, PAL.inkSoft);
  p.rect(px - 0.03, 0.48, 0.74, 0.22, PAL.white);
  p.flat(px - 0.03, 0.65, 0.74, 0.05, PAL.blue);
  p.frame(px - 0.03, 0.48, 0.74, 0.22);
  column(p, px + 0.06, 1.1, 0.4, 0.04, PAL.plaster, PAL.red);
  column(p, px + 0.62, 1.1, 0.4, 0.04, PAL.plaster, PAL.red);
  // the estate's own grain bins, clear of the house
  for (const [x, by] of [
    [1.45, 0.72],
    [1.68, 0.9],
  ] as const) {
    const gx = mx(x);
    p.blob(gx + 0.07, by, 0.12, 0.04, PAL.shade);
    p.crown(gx, by, 0.11, 0.4, 0.2, PAL.plaster);
    p.flat(gx - 0.025, by - 0.1, 0.05, 0.07, PAL.ink);
  }
  // the garden: a pool edged with green, and a palm
  const wx = mx(1.02, 0.68);
  p.rect(wx - 0.05, 1.27, 0.78, 0.4, PAL.leaf);
  pool(p, wx, 1.32, 0.68, 0.3);
  palm(p, mx(0.44), 1.75, 0.5 + vary(s.variant, 5) * 0.06, s.variant);
  p.walls(0.06, 1.82, 0.72, 0.08, 0.24, 'white', false);
  p.walls(1.22, 1.82, 0.72, 0.08, 0.24, 'white', false);
  for (const gxp of [0.76, 1.16]) p.block(gxp, 1.8, 0.08, 0.1, 0.34, PAL.red, PAL.white, false);
}

const RANKS: readonly Draw[] = [hut, mudHouse, townHouse, courtyardHouse, estate];

/** Rise of each rank above the plot's north edge, in tiles. */
const HOUSE_RISE: readonly number[] = [0.05, 0.15, 0.5, 0.35, 0.5];

/** A level outside 1 to 5 (0 on a ghost, say) is drawn as the nearest rank. */
function rankOf(level: number): number {
  return Math.min(5, Math.max(1, Math.round(level) || 1));
}

function house(p: Pen, s: BuildingSprite): void {
  (RANKS[rankOf(s.level) - 1] ?? hut)(p, s);
}

export const HOMES: ArtGroup = {
  house: { draw: house, rise: (level) => HOUSE_RISE[rankOf(level) - 1] ?? 0.5 },
};
