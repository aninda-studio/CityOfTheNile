// SPDX-License-Identifier: GPL-3.0-or-later
//
// The gods and the dead: the small shrine, the temple and the cemetery. Flag poles with long pennants
// mark a holy place, as they did in Egypt; stone is kept for the temple, whose gateway towers face the
// front, with the open court and the hall of columns seen over them.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import { basket, column, fire, flag, jar, palm, person, plot, smoke, stela, stone } from './parts';

/** Loaves and a joint of meat laid out as an offering, on a surface whose near edge is at `y`. */
function offerings(p: Pen, x: number, y: number, w: number): void {
  p.oval(x + w * 0.24, y - 0.07, 0.065, 0.04, PAL.grainRipe, PAL.grainRipeDark);
  p.oval(x + w * 0.52, y - 0.1, 0.065, 0.04, PAL.grainRipe, PAL.grainRipeDark);
  p.oval(x + w * 0.78, y - 0.07, 0.06, 0.04, PAL.red, PAL.redDeep);
}

/** An incense burner on its stand; it smokes while the place is served. */
function burner(p: Pen, x: number, base: number, lit: boolean): void {
  p.line(x, base, x, base - 0.16, PAL.ink, 2);
  p.poly(
    [x - 0.07, base - 0.24, x + 0.07, base - 0.24, x + 0.035, base - 0.15, x - 0.035, base - 0.15],
    MAT.copper,
  );
  if (!lit) return;
  fire(p, x, base - 0.24, 0.07);
  smoke(p, x + 0.02, base - 0.36, 0.1);
}

/** The painted cornice of a chapel: a white band with upright strokes of colour. */
function cornice(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, PAL.white);
  if (p.t < 14) return;
  const n = Math.max(4, Math.round(w / 0.085));
  const tones = [PAL.blue, PAL.red, PAL.green] as const;
  for (let i = 0; i < n; i++) {
    p.flat(x + (w * (i + 0.3)) / n, y + h * 0.2, (w * 0.4) / n, h * 0.6, tones[i % 3] ?? PAL.blue);
  }
  p.frame(x, y, w, h);
}

const PENNANTS = [PAL.red, PAL.blue, PAL.yellow, PAL.green] as const;

/** Shrine: a small whitewashed chapel on a low platform, two flag poles before its door, an offering table. */
function shrine(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const pennant = PENNANTS[s.variant % PENNANTS.length] ?? PAL.red;
  plot(p, 2, 2);
  p.block(0.3, 0.44, 1.4, 0.94, 0.07, PAL.plaster, PAL.plasterShade, true, false);
  p.batter(0.48, 0.44, 1.04, 0.74, 0.66, 0.06, PAL.white, PAL.plaster);
  if (p.t >= 12) p.rect(0.62, -0.09, 0.76, 0.54, PAL.plaster, PAL.inkSoft);
  cornice(p, 0.5, 0.48, 1.0, 0.09);
  p.door(0.88, 1.18, 0.24, 0.42, s.active, PAL.red);
  for (const x of [0.4, 1.6]) {
    p.rect(x - 0.06, 1.22, 0.12, 0.08, PAL.plasterShade);
    flag(p, x, 1.28, 1.54, pennant, 0.27);
  }
  // before the door: the offering table, a water jar, the burner
  stone(p, 0.82, 1.6, 0.36, 0.16, 0.13);
  offerings(p, 0.82, 1.62, 0.36);
  jar(p, flip ? 1.5 : 0.5, 1.8, 0.22);
  burner(p, flip ? 0.5 : 1.5, 1.8, s.active);
  if (s.active) person(p, flip ? 0.72 : 1.3, 1.92, 0.34, s.variant + 83, flip ? 1 : -1);
}

/** The hall of columns: a stone roof with a raised nave, and the colonnade of its south front. */
function hall(p: Pen): void {
  const x = 0.4;
  const w = 3.2;
  const base = 1.3;
  const h = 0.8;
  p.walls(x, base - 0.88, w, 0.88, h, 'stone');
  p.walls(1.5, -0.3, 1.0, 0.74, 0.16, 'stone', false);
  const top = base - h;
  // the dark of the hall behind its columns, under a painted architrave
  p.flat(x + 0.1, top + 0.16, w - 0.2, h - 0.16, PAL.ink);
  p.flat(x, top + 0.07, w, 0.035, PAL.red);
  p.flat(x, top + 0.115, w, 0.03, PAL.blue);
  p.frame(x, top, w, h);
  const n = 6;
  for (let i = 0; i < n; i++) {
    column(p, x + 0.2 + ((w - 0.4) * i) / (n - 1), base, h - 0.16, 0.075, PAL.limestone, PAL.green);
  }
}

/** Height of the gateway towers: the tallest thing in a town until the great works rise. */
const TOWER_H = 1.25;

/** One tower of the gateway: leaning walls of white stone, a cornice and two painted bands. */
function tower(p: Pen, x: number): void {
  const w = 1.56;
  const lean = 0.14;
  const eave = 3.9 - TOWER_H;
  p.batter(x, 3.3, w, 0.6, TOWER_H, lean, PAL.limestone, PAL.limestone);
  if (p.t >= 12) {
    p.rect(x + lean + 0.08, eave - 0.39, w - 2 * lean - 0.16, 0.3, PAL.limestoneShade, PAL.inkSoft);
  }
  p.flat(x + lean, eave, w - 2 * lean, 0.07, PAL.limestoneShade);
  if (p.t >= 14) {
    p.flat(x + lean + 0.02, eave + 0.11, w - 2 * lean - 0.04, 0.04, PAL.red);
    p.flat(x + lean + 0.02, eave + 0.17, w - 2 * lean - 0.04, 0.035, PAL.blue);
  }
  p.courses(x + lean, eave + 0.26, w - 2 * lean, TOWER_H - 0.26, 5, PAL.limestoneShade);
}

/** The court between gateway and hall: paving, the altar with its offerings, and the priests. */
function templeCourt(p: Pen, s: BuildingSprite): void {
  stone(p, 1.7, 1.64, 0.6, 0.26, 0.18);
  offerings(p, 1.7, 1.7, 0.6);
  burner(p, 1.4, 2.0, s.active);
  burner(p, 2.6, 2.0, s.active);
  if (!s.active) return;
  person(p, 0.94, 2.06, 0.36, s.variant + 84, 1);
  person(p, 3.06, 2.04, 0.36, s.variant + 85, -1);
}

/**
 * Temple: from the front, the approach between palms, the gateway of two leaning towers with four flag
 * poles, the open court with its altar, and at the back the hall of columns.
 */
function temple(p: Pen, s: BuildingSprite): void {
  plot(p, 4, 5);
  p.rect(0.4, 1.25, 3.2, 2.1, PAL.sandLight, PAL.roadEdge);
  p.block(0.28, 1.3, 0.12, 2.05, 0.26, PAL.limestone, PAL.limestoneShade);
  p.block(3.6, 1.3, 0.12, 2.05, 0.26, PAL.limestone, PAL.limestoneShade);
  hall(p);
  templeCourt(p, s);
  // the gate between the towers, then the towers over its sides
  p.block(1.6, 3.36, 0.8, 0.5, 0.82, PAL.limestone, PAL.limestone);
  p.flat(1.6, 3.04, 0.8, 0.06, PAL.limestoneShade);
  p.door(1.82, 3.86, 0.36, 0.56, s.active, PAL.limestoneShade);
  const first = p.masses.length;
  tower(p, 0.12);
  tower(p, 2.32);
  ([0.48, 1.3, 2.7, 3.52] as const).forEach((x, i) => {
    p.rect(x - 0.06, 3.9, 0.12, 0.08, PAL.limestoneShade);
    flag(p, x, 3.96, 2.06, i === 0 || i === 3 ? PAL.red : PAL.blue, 0.3);
  });
  // the approach
  p.rect(1.7, 3.98, 0.6, 0.94, PAL.sandLight, PAL.roadEdge);
  palm(p, 0.6, 4.8, 0.6, s.variant + 3);
  palm(p, 3.4, 4.8, 0.6, s.variant + 5);
  if (s.active) {
    person(p, 1.9, 4.6, 0.36, s.variant + 86, 1);
    basket(p, 2.16, 4.62, 0.2, PAL.grainRipe);
    person(p, 2.9, 4.84, 0.35, s.variant + 87, -1);
  }
  // the towers are what a flood would mark; the hall's own wall is hidden by its columns
  p.mass = p.masses[first] ?? p.mass;
}

/** A small brick tomb with leaning sides and an offering niche in its front. */
function tomb(p: Pen, x: number, base: number, white: boolean): void {
  if (white) p.batter(x, base - 0.3, 0.5, 0.3, 0.22, 0.04, PAL.white, PAL.plaster);
  else p.batter(x, base - 0.3, 0.5, 0.3, 0.2, 0.04, PAL.mudbrickLight, PAL.mudbrick);
  if (p.t >= 14) p.flat(x + 0.33, base - 0.13, 0.05, 0.13, PAL.ink);
}

/** A poor grave: a low oval mound of sand ringed with stones, a stela at its head. */
function grave(p: Pen, x: number, base: number): void {
  stela(p, x + 0.08, base - 0.14, 0.24);
  p.oval(x + 0.26, base - 0.09, 0.2, 0.085, PAL.sand, PAL.rockDark);
  if (!p.fine) return;
  for (const [dx, dy] of [
    [0.1, -0.03],
    [0.26, 0.0],
    [0.42, -0.04],
  ] as const) {
    p.blob(x + dx, base + dy, 0.025, 0.018, PAL.rockDark);
  }
}

const GRAVE_ROWS = [0.82, 1.7, 2.58] as const;

/** Cemetery: rows of small brick tombs, grave mounds and stelae on the desert's edge. */
function cemetery(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 3, PAL.sand, PAL.sandDark);
  GRAVE_ROWS.forEach((base, row) => {
    const x0 = 0.18 + (row % 2) * 0.1;
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * 0.67;
      const kind = Math.floor(vary(s.variant, row, i + 90) * 5);
      if (kind <= 1) tomb(p, x, base, false);
      else if (kind === 2) tomb(p, x, base, true);
      else grave(p, x, base);
      if (kind === 2) stela(p, x + 0.12, base + 0.04, 0.2);
      if (kind === 0 && p.fine) jar(p, x + 0.14, base + 0.08, 0.13);
    }
  });
  if (!s.active) return;
  // someone has come with an offering
  person(p, 2.74, 2.92, 0.34, s.variant + 88, -1);
  basket(p, 2.5, 2.92, 0.18, PAL.grainRipe);
}

export const RELIGION: ArtGroup = {
  shrine: { draw: shrine, rise: 0.4 },
  temple: { draw: temple, rise: 0.5, icon: { x: 0, y: 1.8, w: 4, h: 2.3 } },
  cemetery: { draw: cemetery, rise: 0.1 },
};
