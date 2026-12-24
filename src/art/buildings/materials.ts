// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where building materials are won: reeds from the marsh, bricks from river mud, timber and stone.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import {
  awning,
  brickStack,
  bundle,
  drum,
  heap,
  jar,
  logPile,
  mirrored,
  papyrusClump,
  person,
  plot,
  sheaf,
  skiff,
  sledge,
  stone,
} from './parts';

/** Reed cutter: papyrus growing at the edge, sheaves stooked to dry, tied bundles and a laden skiff. */
function reedCutter(p: Pen, s: BuildingSprite): void {
  const mx = mirrored(s.variant % 2 === 1, 2);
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
  if (p.fine) {
    for (const [x, y] of [
      [0.3, 1.22],
      [0.52, 1.3],
      [1.5, 1.2],
    ] as const) {
      p.line(mx(x), y, mx(x + 0.24), y + 0.04, PAL.thatchDark);
    }
  }
  // the skiff, loaded with the day's cut
  p.blob(1.04, 1.8, 0.74, 0.09, PAL.shade);
  skiff(p, 1.0, 1.62, 1.5);
  bundle(p, 0.72, 1.52, 0.56, PAL.papyrus);
  bundle(p, 0.8, 1.43, 0.4, PAL.reed);
  if (s.active) person(p, mx(1.68), 1.4, 0.34, s.variant + 21, s.variant % 2 === 1 ? 1 : -1);
}

/** Brick tops from wet out of the mould to dry enough to stack. */
const DRYING = [PAL.siltDry, PAL.mudbrickDark, PAL.mudbrick, PAL.mudbrickLight] as const;
const BRICK_W = 0.14;
const BRICK_D = 0.1;

/** One brick lying on the drying floor: its top and a sliver of its south side. */
function brick(p: Pen, x: number, y: number, top: string, side: string): void {
  p.flat(x, y + BRICK_D, BRICK_W, 0.035, side);
  p.flat(x, y, BRICK_W, BRICK_D, top);
}

/** Brickyard: the pit where mud is trodden with straw, the mould, and bricks drying in rows. */
function brickyard(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 2);
  // the mud pit, with the straw and water that go into it
  p.blob(0.66, 0.72, 0.56, 0.36, PAL.siltDry);
  p.oval(0.66, 0.73, 0.46, 0.27, PAL.silt);
  p.blob(0.5, 0.7, 0.16, 0.06, PAL.riverLight);
  heap(p, 0.32, 1.34, 0.42, 0.13, PAL.thatch);
  jar(p, 1.02, 1.28, 0.22);
  // the drying floor: wet bricks dark from the mould, paler as they dry in the sun
  p.rect(1.3, 0.2, 1.56, 1.02, PAL.sandLight, PAL.roadEdge);
  for (let col = 0; col < 8; col++) {
    const age = Math.max(0, Math.min(3, Math.floor((col - (s.variant % 3)) / 2) + 1));
    const top = DRYING[age] ?? PAL.mudbrick;
    for (let row = 0; row < 5; row++) {
      brick(p, 1.37 + col * 0.185, 0.27 + row * 0.185, top, age === 0 ? PAL.silt : PAL.mudbrickDark);
    }
  }
  // the mould, and the bricks just struck from it
  p.rect(0.66, 1.46, 0.32, 0.19, PAL.wood, PAL.woodDark);
  p.rect(0.71, 1.5, 0.22, 0.11, PAL.silt, PAL.woodDark);
  p.line(0.98, 1.55, 1.14, 1.55, PAL.woodDark, 1.8);
  for (let i = 0; i < 3; i++) brick(p, 0.66 + i * 0.19, 1.74, PAL.siltDry, PAL.silt);
  // finished bricks stacked for the carriers
  brickStack(p, 1.52, 1.84, 0.66, 0.32);
  brickStack(p, 2.3, 1.84, 0.4, 0.19);
  if (s.active) {
    person(p, 0.66, 0.84, 0.32, s.variant + 22);
    person(p, 1.3, 1.78, 0.34, s.variant + 23, -1);
  }
}

/** The woodcutter's axe, left standing in the chopping block. */
function axeInBlock(p: Pen, x: number, base: number): void {
  p.blob(x + 0.08, base + 0.02, 0.18, 0.06, PAL.shade);
  drum(p, x, base, 0.15, 0.065, 0.14, PAL.mudbrickLight, PAL.wood);
  p.line(x + 0.02, base - 0.16, x + 0.25, base - 0.48, PAL.ink, 2.6);
  p.line(x + 0.02, base - 0.16, x + 0.25, base - 0.48, PAL.wood, 1.1);
  p.poly([x - 0.07, base - 0.25, x + 0.07, base - 0.2, x + 0.01, base - 0.1], MAT.copper);
}

/** Woodcutter: a shelter, logs stacked end-on, trunks waiting to be cut up and the axe in its block. */
function woodcutter(p: Pen, s: BuildingSprite): void {
  const mx = mirrored(s.variant % 2 === 1, 2);
  plot(p, 2, 2);
  awning(p, mx(0.14, 0.7), 0.36, 0.7, 0.4, 0.3);
  jar(p, mx(0.36), 0.8, 0.2);
  logPile(p, mx(1.02, 0.8), 1.02, 4, 0.1);
  // felled trunks, their cut ends pale
  for (let i = 0; i < 3; i++) {
    const x = mx(0.14 + i * 0.05, 0.88);
    const y = 1.6 - i * 0.11;
    p.rect(x, y, 0.88, 0.11, i === 1 ? PAL.woodDark : PAL.wood);
    if (p.fine) p.oval(x + (mx(0) === 0 ? 0.86 : 0.02), y + 0.055, 0.03, 0.045, PAL.mudbrickLight);
  }
  axeInBlock(p, mx(1.4), 1.74);
  // split billets
  for (const [x, y] of [
    [1.66, 1.82],
    [1.7, 1.74],
  ] as const) {
    p.rect(mx(x, 0.2), y, 0.2, 0.07, PAL.mudbrickLight, PAL.inkSoft);
  }
  if (s.active) person(p, mx(1.14), 1.92, 0.34, s.variant + 24, mx(0) === 0 ? 1 : -1);
}

/**
 * A face of freshly cut stone: bedding lines where the rock parts, and a row of wedge slots under the
 * edge. It must not look like laid masonry, so there are no staggered joints.
 */
function cutFace(p: Pen, x: number, y: number, w: number, h: number, seed: number): void {
  p.flat(x, y, w, h, PAL.limestoneShade);
  if (p.t >= 14) p.flat(x, y, w, Math.min(0.05, h * 0.22), MAT.stoneDeep);
  if (p.fine) {
    const beds = Math.max(1, Math.round(h / 0.22));
    for (let i = 1; i < beds; i++) p.line(x, y + (h * i) / beds, x + w, y + (h * i) / beds, MAT.stoneDeep);
    const slots = Math.max(1, Math.round(w / 0.24));
    for (let i = 1; i < slots; i++) {
      const sx = x + (w * (i + (vary(seed, i, 71) - 0.5) * 0.4)) / slots;
      p.line(sx, y + 0.05, sx, y + Math.min(h * 0.5, 0.16), MAT.stoneDeep);
    }
  }
  p.frame(x, y, w, h);
}

/** One bench of the cut: a level tread of clean stone and the face below it, `h` high. */
function bench(p: Pen, x: number, y: number, w: number, d: number, h: number, seed: number): void {
  p.shadow(x, y, w, d, h);
  p.rect(x, y - h, w, d, PAL.limestone);
  cutFace(p, x, y + d - h, w, h, seed);
}

/** The uncut hill the quarry eats into: weathered rock with a broken edge, wrapping the back and the west. */
function massif(p: Pen): void {
  p.poly(
    [
      0.1, -0.38, 0.46, -0.5, 1.1, -0.43, 1.72, -0.5, 2.5, -0.44, 2.9, -0.36, 2.9, 0.1, 0.78, 0.1, 0.78, 1.3,
      0.1, 1.3,
    ],
    PAL.rock,
  );
  p.flatPoly(
    [0.1, -0.38, 0.46, -0.5, 1.1, -0.43, 1.72, -0.5, 2.5, -0.44, 2.9, -0.36, 2.9, -0.26, 0.1, -0.24],
    PAL.rockLight,
  );
  p.path([0.1, -0.38, 0.46, -0.5, 1.1, -0.43, 1.72, -0.5, 2.5, -0.44, 2.9, -0.36]);
  if (!p.fine) return;
  for (const [x, y, len] of [
    [0.3, -0.1, 0.3],
    [1.3, -0.2, 0.4],
    [2.2, -0.08, 0.34],
    [0.24, 0.6, 0.3],
    [0.4, 1.0, 0.2],
  ] as const) {
    p.line(x, y, x + len, y + 0.05, PAL.rockDark);
  }
}

/** Quarry: benches cut down into a rock hill, squared blocks, chips, and a sledge loaded for the haul. */
function quarry(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 3, PAL.rockLight, PAL.rockDark);
  massif(p);
  cutFace(p, 0.78, 0.1, 2.12, 0.6, 0);
  // The cut steps down to the south and to the east.
  bench(p, 0.78, 0.7, 1.5, 0.46, 0.38, 1);
  bench(p, 2.28, 0.7, 0.36, 0.3, 0.19, 0);
  bench(p, 0.78, 1.16, 0.92, 0.4, 0.19, 0);
  cutFace(p, 0.1, 1.3, 0.68, 0.6, 1);
  if (p.fine) {
    // channels scored round the next blocks to come out
    for (const x of [1.16, 1.54, 1.92]) p.line(x, 0.34, x, 0.76, MAT.stoneDeep);
    p.line(1.24, 0.98, 1.24, 1.34, MAT.stoneDeep);
  }
  // blocks squared and waiting on the quarry floor
  stone(p, 2.3, 1.32, 0.42, 0.26, 0.22);
  stone(p, 1.86, 1.6, 0.38, 0.24, 0.2);
  heap(p, 0.46, 2.26, 0.56, 0.13, PAL.limestoneShade);
  heap(p, 2.6, 2.14, 0.4, 0.1, PAL.limestoneShade);
  if (p.fine) {
    for (const [x, y] of [
      [0.9, 2.2],
      [1.2, 1.9],
      [2.2, 2.2],
      [0.3, 2.84],
    ] as const) {
      p.flat(x, y, 0.06, 0.04, PAL.limestone);
    }
  }
  jar(p, 2.76, 2.84, 0.22);
  // the sledge on its track of wetted mud, ropes laid out for the haulers
  p.faint(0.45, () => p.flat(0.9, 2.52, 2.0, 0.12, PAL.rockDark));
  sledge(p, 0.96, 2.62, 0.84);
  p.bend(1.84, 2.56, 2.1, 2.7, 2.5, 2.52, PAL.ink);
  p.bend(1.84, 2.58, 2.2, 2.78, 2.56, 2.68, PAL.ink);
  if (s.active) {
    person(p, 1.4, 0.76, 0.32, s.variant + 25);
    person(p, 1.06, 1.36, 0.32, s.variant + 26, -1);
    person(p, 2.44, 2.78, 0.34, s.variant + 27);
    person(p, 1.5, 2.06, 0.34, s.variant + 28, -1);
  }
}

export const MATERIALS: ArtGroup = {
  reedCutter: { draw: reedCutter, rise: 0.1 },
  brickyard: { draw: brickyard, rise: 0.1 },
  woodcutter: { draw: woodcutter, rise: 0.1 },
  quarry: { draw: quarry, rise: 0.55 },
};
