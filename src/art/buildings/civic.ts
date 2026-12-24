// SPDX-License-Identifier: GPL-3.0-or-later
//
// The places where the settlement is run: the headman's house at its centre, the scribes' office, the
// school, the local court, the physician, the guard post and the expedition office. Each is told
// by one thing no other building has: the tall mast, the scroll jars, the rows of pupils, the elders'
// bench, the herb beds, the tower and shield, the laden donkey.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import {
  awning,
  basket,
  column,
  donkey,
  drum,
  flag,
  jar,
  jarRow,
  mirrored,
  person,
  plot,
  seated,
  tree,
} from './parts';

/** A jar with papyrus rolls standing in it: the sign of a place where records are kept. */
function scrollJar(p: Pen, x: number, base: number, s: number): void {
  // three rolls fanning out of the jar's mouth
  for (const lean of [-0.42, 0.42, 0]) {
    p.turned(x, base - s * 0.8, lean, () => p.rect(x - 0.03, base - s * 1.56, 0.06, s * 0.8, PAL.white));
  }
  jar(p, x, base, s);
}

/** A flat-topped wooden chest. */
function chest(p: Pen, x: number, y: number, w: number): void {
  p.block(x, y, w, 0.14, 0.13, PAL.wood, PAL.woodDark, false, false);
}

/**
 * A columned porch before a wall whose foot is at `wallBase`: the wall in the porch's shade with its
 * door, the floor, the roof slab with a painted band along its front, and the columns.
 */
function portico(
  p: Pen,
  x: number,
  wallBase: number,
  w: number,
  depth: number,
  h: number,
  columns: number,
  band: string,
  cap: string,
  doorX: number,
  open: boolean,
): void {
  const front = wallBase + depth;
  p.flat(x, front - h, w, h - depth, PAL.plasterShade);
  p.door(doorX, wallBase, 0.22, h - depth, open, PAL.red);
  p.rect(x, wallBase, w, depth, PAL.plaster, PAL.inkSoft);
  p.rect(x - 0.03, wallBase - h, w + 0.06, depth, PAL.white);
  p.flat(x - 0.03, front - h - 0.06, w + 0.06, 0.06, band);
  p.frame(x - 0.03, wallBase - h, w + 0.06, depth);
  for (let i = 0; i < columns; i++) {
    column(p, x + 0.07 + ((w - 0.14) * i) / (columns - 1), front, h, 0.04, PAL.plaster, cap);
  }
}

/** Town centre: the headman's niched house and store behind a white wall, the tall mast, a shade tree in the court. */
function townCentre(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  plot(p, 3, 3);
  p.walls(0.08, 0.36, 2.84, 0.08, 0.22, 'white', false);
  p.block(0.08, 0.36, 0.08, 2.44, 0.22, PAL.white, PAL.plaster, false);
  p.block(2.84, 0.36, 0.08, 2.44, 0.22, PAL.white, PAL.plaster, false);
  // the store beside the house, in plain brick
  const ax = mx(2.14, 0.6);
  p.walls(ax, 0.86, 0.6, 0.62, 0.4, 'mud');
  p.door(mx(2.2, 0.2), 1.48, 0.2, 0.28, s.active);
  // the house: a high hall on the roof, and a front of niches as on the palaces of the first kings
  const hx = mx(0.26, 1.78);
  p.walls(hx, 0.66, 1.78, 0.96, 0.66, 'white');
  p.walls(hx + 0.42, 0.08, 0.94, 0.5, 0.36, 'white');
  p.slit(hx + 0.6, 0.3, 0.08, 0.1);
  p.slit(hx + 1.1, 0.3, 0.08, 0.1);
  p.niches(hx + 0.06, 1.04, 0.66, 0.58, 3, PAL.plasterShade);
  p.niches(hx + 1.06, 1.04, 0.66, 0.58, 3, PAL.plasterShade);
  p.flat(hx, 1.02, 1.78, 0.05, PAL.red);
  p.frame(hx, 0.96, 1.78, 0.66);
  p.door(hx + 0.77, 1.62, 0.24, 0.42, s.active, PAL.red);
  // the mast, stepped in a brick socket, with the settlement's long pennant
  const fx = mx(2.58);
  p.rect(fx - 0.08, 1.76, 0.16, 0.09, PAL.mudbrickDark);
  flag(p, fx, 1.82, 2.32, PAL.red, flip ? 0.44 : 0.36);
  // the court: the tree, the headman's mat in its shade, and what the fields have sent in
  const tx = mx(0.56);
  tree(p, tx, 2.46, 0.33);
  p.rect(mx(0.86, 0.5), 2.2, 0.5, 0.2, PAL.thatch, PAL.thatchDark);
  jarRow(p, mx(1.72, 0.62), 2.12, 3, 0.26);
  basket(p, mx(2.14), 2.42, 0.25, PAL.grainRipe);
  basket(p, mx(1.84), 2.44, 0.22, PAL.leaf);
  if (s.active) {
    seated(p, mx(1.04), 2.36, 0.28, s.variant + 60, flip ? -1 : 1);
    person(p, mx(1.5), 2.44, 0.36, s.variant + 61, flip ? 1 : -1);
  }
  p.walls(0.08, 2.72, 1.08, 0.08, 0.22, 'white', false);
  p.walls(1.84, 2.72, 1.08, 0.08, 0.22, 'white', false);
  for (const gx of [1.14, 1.76]) p.block(gx, 2.7, 0.1, 0.1, 0.36, PAL.red, PAL.white, false);
}

/** Scribes' office: a whitewashed office behind a full-width portico, with jars of rolls before it. */
function scribes(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(0.2, 0.3, 1.6, 0.64, 0.58, 'white');
  p.slit(0.42, 0.52, 0.08, 0.08);
  p.slit(1.5, 0.52, 0.08, 0.08);
  portico(p, 0.2, 0.94, 1.6, 0.32, 0.5, 5, PAL.blue, PAL.blue, 0.89, s.active);
  // the yard: rolls kept in jars, a chest of more, and a sheet pegged out to dry
  for (const [x, base] of [
    [0.3, 1.66],
    [0.54, 1.74],
    [0.8, 1.66],
  ] as const) {
    scrollJar(p, mx(x), base, 0.28);
  }
  const cx = mx(1.24, 0.4);
  chest(p, cx, 1.56, 0.4);
  for (const k of [0.06, 0.2]) p.rect(cx + k, 1.44, 0.16, 0.055, PAL.white);
  if (!s.active) return;
  // a scribe at work, cross-legged with the sheet on his knees, and one bringing the day's tally
  const f = flip ? -1 : 1;
  seated(p, mx(1.12), 1.9, 0.28, s.variant + 62, f);
  p.rect(mx(1.12) + f * 0.1 - 0.07, 1.74, 0.14, 0.045, PAL.white);
  person(p, mx(1.78), 1.88, 0.34, s.variant + 63, flip ? 1 : -1);
}

/** A pupil sitting on the ground with a whitened writing board held out before him. */
function pupil(p: Pen, x: number, base: number, seed: number, facing: -1 | 1): void {
  seated(p, x, base, 0.25, seed, facing);
  p.rect(x + facing * 0.11 - 0.04, base - 0.17, 0.08, 0.1, PAL.white);
}

/** School: the master's house, and a wide reed shade under which the pupils sit in rows with their boards. */
function school(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  const face = flip ? 1 : -1;
  plot(p, 3, 2);
  const hx = mx(2.06, 0.8);
  p.walls(hx, 0.36, 0.8, 0.66, 0.5, 'white');
  p.door(hx + 0.3, 1.02, 0.2, 0.32, s.active, PAL.blue);
  p.slit(hx + 0.12, 0.7, 0.08, 0.08);
  // the shade over the court; the master stands at its end, the first row sits under it
  const ax = mx(0.16, 1.78);
  awning(p, ax, 0.44, 1.78, 0.92, 0.42);
  scrollJar(p, mx(0.34), 1.32, 0.22);
  const rows = [
    [1.33, [0.86, 1.18, 1.5, 1.8]],
    [1.74, [0.72, 1.04, 1.36, 1.68]],
  ] as const;
  if (s.active) {
    person(p, mx(0.56), 1.36, 0.37, s.variant + 64, flip ? -1 : 1);
    for (const [r, [base, xs]] of rows.entries()) {
      for (const [i, x] of xs.entries()) pupil(p, mx(x), base, s.variant + 65 + r * 4 + i, face);
    }
  } else {
    // the mats the pupils sit on, left out
    for (const [base, xs] of rows) p.rect(mx(xs[0] - 0.14, 1.24), base - 0.06, 1.24, 0.08, PAL.thatch);
  }
  tree(p, mx(2.56), 1.84, 0.23);
  jar(p, mx(2.16), 1.82, 0.22);
}

/** The local court: a linen canopy on a brick dais before a white wall, and under it the bench of those who judge. */
function court(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(0.16, 0.3, 1.68, 0.1, 0.5, 'white');
  p.block(0.16, 0.4, 1.68, 0.98, 0.1, PAL.plaster, PAL.plasterShade);
  p.block(0.74, 1.38, 0.52, 0.1, 0.05, PAL.plaster, PAL.plasterShade, false);
  // the canopy stands on the dais
  awning(p, 0.3, 0.36, 1.4, 0.74, 0.5, PAL.linen);
  // plain white linen with a red border, unlike the striped cloths of the market
  p.rect(0.3, -0.14, 1.4, 0.74, PAL.red);
  p.rect(0.38, -0.07, 1.24, 0.6, PAL.linen, PAL.inkSoft);
  p.block(0.46, 0.94, 1.08, 0.1, 0.1, PAL.wood, PAL.woodDark, false, false);
  if (s.active) {
    for (const [i, x] of [0.64, 1.0, 1.36].entries()) seated(p, x, 0.93, 0.29, s.variant + 73 + i, 1);
  }
  // before the dais: the staff of office in its stand, a scribe to write the judgement, those who plead
  const sx = mx(1.72);
  p.line(sx, 1.82, sx, 1.24, PAL.woodDark, 1.5);
  p.rect(sx - 0.06, 1.78, 0.12, 0.07, PAL.mudbrickDark);
  jar(p, mx(0.24), 1.86, 0.2);
  if (s.active) {
    seated(p, mx(0.5), 1.84, 0.25, s.variant + 76, flip ? -1 : 1);
    person(p, mx(1.1), 1.9, 0.35, s.variant + 77, flip ? 1 : -1);
    person(p, mx(1.38), 1.84, 0.35, s.variant + 78, flip ? 1 : -1);
  }
}

const HERBS = [PAL.leaf, PAL.shoot, PAL.papyrus] as const;
const BLOOMS = [PAL.flaxFlower, PAL.yellow, PAL.white] as const;

/** A bed of one healing plant: dark watered soil, tufts in rows, a few in flower. */
function herbBed(p: Pen, x: number, y: number, w: number, d: number, kind: number): void {
  p.rect(x, y, w, d, PAL.silt);
  const leaf = HERBS[kind % HERBS.length] ?? PAL.leaf;
  const cols = Math.max(2, Math.round(w / 0.13));
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      const cx = x + (w * (i + 0.5)) / cols;
      const cy = y + d * (0.3 + row * 0.42);
      p.blob(cx, cy, 0.05, 0.045, leaf);
      if (p.fine && (i + row + kind) % 3 === 0) {
        p.blob(cx, cy - 0.02, 0.022, 0.022, BLOOMS[kind % BLOOMS.length] ?? PAL.white);
      }
    }
  }
}

/** Bunches of cut herbs hung head down from a pole to dry. */
function dryingPole(p: Pen, x: number, base: number, w: number): void {
  const top = base - 0.36;
  p.line(x, base, x, top, PAL.woodDark, 1.3);
  p.line(x + w, base, x + w, top, PAL.woodDark, 1.3);
  p.line(x - 0.03, top + 0.02, x + w + 0.03, top + 0.02, PAL.woodDark, 1.3);
  const n = Math.max(2, Math.round(w / 0.12));
  for (let i = 0; i < n; i++) {
    const hx = x + (w * (i + 0.5)) / n;
    p.poly(
      [hx - 0.015, top + 0.03, hx + 0.015, top + 0.03, hx + 0.05, top + 0.2, hx - 0.05, top + 0.2],
      [PAL.leaf, PAL.reed, PAL.leafDark][i % 3] ?? PAL.leaf,
    );
  }
}

const REMEDIES = [MAT.terracotta, PAL.limestone, PAL.turquoise, MAT.terracotta, PAL.limestone] as const;

/** Physician: a small white house, beds of healing plants, herbs hung to dry and a bench of remedy jars. */
function physician(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  const hx = mx(0.18, 1.02);
  p.walls(hx, 0.38, 1.02, 0.6, 0.48, 'white');
  p.door(hx + 0.4, 0.98, 0.2, 0.32, s.active, PAL.green);
  p.slit(hx + 0.14, 0.66, 0.08, 0.08);
  p.slit(hx + 0.8, 0.66, 0.08, 0.08);
  dryingPole(p, mx(1.34, 0.46), 0.98, 0.46);
  // the remedies: small jars of clay, stone and blue glaze on a bench by the door
  const bx = mx(1.3, 0.56);
  p.block(bx, 1.3, 0.56, 0.1, 0.1, PAL.wood, PAL.woodDark, false, false);
  for (const [i, fill] of REMEDIES.entries()) jar(p, bx + 0.07 + i * 0.105, 1.3, 0.15, fill);
  drum(p, mx(1.2), 1.24, 0.06, 0.03, 0.07, PAL.limestone, PAL.limestoneShade);
  herbBed(p, mx(0.14, 0.5), 1.2, 0.5, 0.3, s.variant);
  herbBed(p, mx(0.7, 0.4), 1.2, 0.4, 0.3, s.variant + 1);
  herbBed(p, mx(0.14, 0.96), 1.58, 0.96, 0.3, s.variant + 2);
  jar(p, mx(1.36), 1.84, 0.24);
  basket(p, mx(1.68), 1.84, 0.24, PAL.leaf);
  if (s.active) person(p, mx(1.56), 1.66, 0.34, s.variant + 79, flip ? 1 : -1);
}

/** The tall hide shield of the period: round-topped, pied black on white. */
function shield(p: Pen, x: number, base: number, s: number): void {
  p.crown(x, base, s * 0.36, s, s * 0.55, PAL.plaster);
  p.blob(x - s * 0.1, base - s * 0.62, s * 0.14, s * 0.13, PAL.black);
  p.blob(x + s * 0.12, base - s * 0.28, s * 0.12, s * 0.14, PAL.black);
}

/** Guard post: a small brick watch-tower with a look-out and his spear on top and a shield on its face. */
function guardPost(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 1);
  plot(p, 1, 1);
  const x = 0.22;
  const w = 0.56;
  const base = 0.8;
  const h = 0.92;
  p.batter(x, 0.48, w, 0.32, h, 0.06, PAL.mudbrickLight, PAL.mudbrick);
  const top = base - h;
  p.courses(x + 0.05, top + 0.1, w - 0.1, h - 0.1, 6);
  // the parapet stands out a little beyond the tower's head
  p.rect(x + 0.02, top - 0.04, w - 0.04, 0.1, PAL.mudbrickLight);
  p.flat(x + 0.02, top + 0.02, w - 0.04, 0.04, PAL.mudbrickDark);
  p.frame(x + 0.02, top - 0.04, w - 0.04, 0.1);
  p.door(mx(0.3, 0.16), base, 0.16, 0.24, s.active);
  p.slit(mx(0.6, 0.06), top + 0.3, 0.06, 0.09);
  shield(p, mx(0.6), base - 0.02, 0.3);
  if (s.active) {
    const gx = mx(0.44);
    const feet = top - 0.12;
    const sx = gx + (flip ? -0.11 : 0.11);
    p.line(sx, feet, sx, feet - 0.42, PAL.woodDark, 1.2);
    p.poly([sx - 0.025, feet - 0.4, sx + 0.025, feet - 0.4, sx, feet - 0.5], MAT.copper);
    person(p, gx, feet, 0.3, s.variant + 80, flip ? -1 : 1);
  }
}

const BALES = [PAL.linen, PAL.thatch, PAL.mudbrickLight] as const;

/** Corded bales for the road, stacked three, two and one: linen, matting and hide. */
function baleStack(p: Pen, x: number, base: number, w: number, h: number): void {
  p.blob(x + w * 1.7, base, w * 1.6, 0.04, PAL.shade);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const bx = x + (i + row * 0.5) * w;
      const top = base - (row + 1) * h;
      p.rect(bx, top, w, h, BALES[(i + row * 2) % BALES.length] ?? PAL.linen);
      if (p.t >= 14) p.line(bx + w / 2, top, bx + w / 2, top + h, PAL.inkSoft);
    }
  }
}

/** Expedition office: the office and its mast, a shelter of stores, and packs, water jars and a laden donkey ready to leave. */
function expeditionOffice(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  plot(p, 3, 2);
  const ox = mx(0.16, 1.06);
  p.walls(ox, 0.4, 1.06, 0.62, 0.48, 'mud');
  p.door(ox + 0.42, 1.02, 0.22, 0.32, s.active, PAL.plaster);
  p.slit(ox + 0.14, 0.7);
  p.slit(ox + 0.84, 0.7);
  // stores for the road, under a shelter
  const ax = mx(1.74, 1.08);
  awning(p, ax, 0.46, 1.08, 0.42, 0.32);
  jarRow(p, ax + 0.14, 0.86, 4, 0.24, undefined, true);
  basket(p, ax + 0.86, 0.86, 0.24, PAL.grainRipe);
  const fx = mx(1.46);
  p.rect(fx - 0.07, 1.06, 0.14, 0.08, PAL.mudbrickDark);
  flag(p, fx, 1.12, 1.6, PAL.blue, 0.38);
  // the caravan making ready
  baleStack(p, mx(0.18, 0.84), 1.84, 0.28, 0.17);
  jarRow(p, mx(1.22, 0.46), 1.84, 3, 0.3, undefined, true);
  donkey(p, mx(2.3), 1.8, 0.7, flip ? 1 : -1);
  if (s.active) {
    person(p, mx(2.76), 1.84, 0.35, s.variant + 81, flip ? 1 : -1);
    person(p, mx(1.14), 1.4, 0.34, s.variant + 82, flip ? -1 : 1);
  }
}

export const CIVIC: ArtGroup = {
  townCentre: { draw: townCentre, rise: 0.6 },
  scribes: { draw: scribes, rise: 0.35 },
  school: { draw: school, rise: 0.2 },
  court: { draw: court, rise: 0.3 },
  physician: { draw: physician, rise: 0.15 },
  guardPost: { draw: guardPost, rise: 0.8 },
  expeditionOffice: { draw: expeditionOffice, rise: 0.6 },
};
