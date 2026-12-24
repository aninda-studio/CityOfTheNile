// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where food is kept, caught, grown and baked.
import { vary } from '../brush';
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import {
  awning,
  basket,
  cow,
  fence,
  fenceSide,
  fire,
  jar,
  ladder,
  palm,
  person,
  plot,
  skiff,
  smoke,
} from './parts';

/** One mud silo: a whitewashed beehive with a filling hole at the top and a hatch at the foot. */
function silo(p: Pen, x: number, base: number, r: number, h: number): void {
  p.blob(x + r * 0.5, base, r * 0.95, r * 0.26, PAL.shade);
  p.crown(x, base, r, h, h * 0.4, PAL.plasterShade);
  p.blob(x - r * 0.32, base - h * 0.5, r * 0.36, h * 0.3, PAL.plaster);
  p.blob(x, base - h * 0.9, r * 0.24, r * 0.09, PAL.ink);
  p.rect(x - r * 0.18, base - r * 0.5, r * 0.36, r * 0.36, PAL.wood);
}

/** Granary: a walled court of domed silos, with the ladder used to fill them from the top. */
function granary(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 3);
  p.walls(0.14, 0.22, 2.72, 0.1, 0.3, 'mud', false);
  p.block(0.14, 0.22, 0.09, 2.52, 0.28, PAL.mudbrickLight, PAL.mudbrick, false);
  p.block(2.77, 0.22, 0.09, 2.52, 0.28, PAL.mudbrickLight, PAL.mudbrick, false);
  for (const x of [0.66, 1.5, 2.34]) silo(p, x, 1.3, 0.38, 1.1);
  for (const x of [1.08, 1.92]) silo(p, x, 2.26, 0.38, 1.1);
  ladder(p, 2.5, 2.3, 2.16, 1.36);
  p.walls(0.14, 2.64, 1.02, 0.1, 0.28, 'mud', false);
  p.walls(1.84, 2.64, 1.02, 0.1, 0.28, 'mud', false);
  if (s.active) {
    basket(p, 1.62, 2.82, 0.2, PAL.grainRipe);
    person(p, 1.38, 2.86, 0.34, s.variant + 1);
  }
}

/** Fishing wharf: fish split and hung to dry, a net on its poles, a skiff drawn up on the bank. */
function fishery(p: Pen, s: BuildingSprite): void {
  plot(p, 2, 2);
  awning(p, 0.14, 0.44, 0.74, 0.42, 0.3);
  basket(p, 0.36, 0.86, 0.2, PAL.shallows);
  jar(p, 0.66, 0.86, 0.19);
  // the drying rack
  const rx = 1.08;
  p.line(rx, 0.96, rx, 0.3, PAL.woodDark, 1.4);
  p.line(rx + 0.7, 0.96, rx + 0.7, 0.3, PAL.woodDark, 1.4);
  for (const [ry, n] of [
    [0.36, 5],
    [0.64, 4],
  ] as const) {
    p.line(rx - 0.05, ry, rx + 0.75, ry, PAL.woodDark, 1.4);
    for (let i = 0; i < n; i++) p.oval(rx + 0.11 + i * (0.5 / (n - 1)), ry + 0.12, 0.045, 0.1, PAL.shallows);
  }
  // the net
  p.line(0.2, 1.42, 0.2, 0.98, PAL.woodDark, 1.4);
  p.line(0.92, 1.42, 0.92, 0.98, PAL.woodDark, 1.4);
  p.faint(0.6, () =>
    p.poly([0.2, 1.02, 0.92, 1.02, 0.88, 1.3, 0.56, 1.38, 0.24, 1.3], PAL.linen, PAL.inkSoft),
  );
  if (p.fine) {
    for (const k of [0.38, 0.56, 0.74]) p.line(k, 1.03, k, 1.33, PAL.inkSoft);
    p.line(0.22, 1.17, 0.9, 1.17, PAL.inkSoft);
  }
  // the skiff and its paddle
  p.blob(1.12, 1.78, 0.74, 0.09, PAL.shade);
  skiff(p, 1.08, 1.62, 1.5);
  p.line(1.36, 1.3, 1.84, 1.52, PAL.woodDark, 1.5);
  if (s.active) person(p, 1.72, 1.46, 0.34, s.variant + 2, -1);
}

/** Garden: square beds between low mud ridges, green in rows, fed by a channel. */
function garden(p: Pen, s: BuildingSprite): void {
  plot(p, 2, 2, PAL.siltDry, PAL.silt);
  p.rect(0.1, 0.1, 1.8, 0.11, PAL.riverLight);
  p.rect(0.94, 0.1, 0.12, 1.8, PAL.riverLight);
  p.flat(0.95, 0.12, 0.1, 0.1, PAL.riverLight);
  const greens = [PAL.shoot, PAL.leaf, PAL.leafDark];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const bx = col ? 1.13 : 0.12;
      const by = 0.29 + row * 0.55;
      p.rect(bx, by, 0.75, 0.47, PAL.silt, PAL.siltPale);
      const green = greens[(row + col + s.variant) % 3] ?? PAL.leaf;
      for (let k = 0; k < 3; k++) {
        p.flat(bx + 0.08, by + 0.07 + k * 0.13, 0.6, 0.07, green);
        if (p.fine)
          for (let j = 0; j < 4; j++)
            p.flat(bx + 0.19 + j * 0.13, by + 0.07 + k * 0.13, 0.03, 0.07, PAL.silt);
      }
    }
  }
  if (s.active) person(p, 1.0, 1.9, 0.3, s.variant + 3);
}

/** Cattle pasture: a reed fence, a trough, long-horned cattle in three hides. */
function pasture(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 3, PAL.stubble, PAL.thatchDark);
  for (const [gx, gy] of [
    [0.7, 0.9],
    [2.2, 1.7],
    [1.0, 2.4],
  ] as const) {
    p.blob(gx, gy, 0.3, 0.12, PAL.shoot);
  }
  fence(p, 0.12, 0.3, 2.76);
  fenceSide(p, 0.12, 0.3, 2.52);
  fenceSide(p, 2.88, 0.3, 2.52);
  // the herdsman's shelter and the water trough
  awning(p, 0.24, 0.62, 0.6, 0.34, 0.26);
  p.rect(1.9, 0.5, 0.7, 0.16, PAL.wood);
  p.flat(1.94, 0.53, 0.62, 0.08, PAL.riverLight);
  const flip = s.variant % 2 === 1;
  cow(p, 1.35, 1.2, 0.66, s.variant, flip ? -1 : 1);
  cow(p, 2.25, 1.62, 0.62, s.variant + 1, -1);
  cow(p, 0.78, 1.95, 0.64, s.variant + 2, 1);
  cow(p, 1.92, 2.5, 0.6, s.variant, flip ? 1 : -1);
  cow(p, 1.25, 2.56, 0.4, s.variant + 1, 1);
  if (s.active) person(p, 0.5, 1.05, 0.34, s.variant + 4);
  fence(p, 0.12, 2.86, 1.05);
  fence(p, 1.75, 2.86, 1.13);
}

/** Date grove: palms in watered basins. `progress` is its maturity: saplings first, fruit at the end. */
function dateGrove(p: Pen, s: BuildingSprite): void {
  const grown = Math.min(1, Math.max(0, s.progress));
  p.rect(0.12, 2.78, 2.76, 0.09, PAL.riverLight, PAL.inkSoft);
  const spots: readonly (readonly [number, number])[] = [
    [0.55, 0.92],
    [1.5, 0.84],
    [2.45, 0.95],
    [1.02, 1.72],
    [1.98, 1.66],
    [0.52, 2.52],
    [1.5, 2.58],
    [2.48, 2.5],
  ];
  for (const [x, y] of spots) p.oval(x, y, 0.24, 0.11, PAL.siltDry, PAL.silt);
  spots.forEach(([x, y], i) => {
    const h = 0.26 + grown * (0.92 + vary(i, s.variant, 3) * 0.24);
    palm(p, x, y, h, i + s.variant * 8, grown >= 0.95);
  });
}

/** Hunters' camp: hide tents, a frame with a skin stretched to dry, bows by the fire. */
function huntersCamp(p: Pen, s: BuildingSprite): void {
  p.blob(1, 1.08, 0.95, 0.85, PAL.road);
  const tent = (x: number, base: number, half: number, h: number, flap: boolean): void => {
    p.blob(x + half * 0.5, base, half * 1.1, 0.07, PAL.shade);
    p.poly([x - half, base, x, base - h, x + half, base], PAL.mudbrickLight);
    p.blob(x - half * 0.4, base - h * 0.25, half * 0.18, h * 0.1, PAL.mudbrickDark);
    p.blob(x + half * 0.45, base - h * 0.18, half * 0.14, h * 0.08, PAL.mudbrickDark);
    if (flap) p.poly([x - half * 0.22, base, x, base - h * 0.55, x + half * 0.22, base], PAL.black);
    p.line(x, base - h, x - 0.05, base - h - 0.08, PAL.woodDark, 1.2);
    p.line(x, base - h, x + 0.05, base - h - 0.08, PAL.woodDark, 1.2);
  };
  tent(1.42, 0.92, 0.36, 0.62, false);
  tent(0.62, 1.16, 0.46, 0.8, true);
  // a skin pegged out on a frame
  p.line(1.2, 1.6, 1.2, 1.06, PAL.woodDark, 1.4);
  p.line(1.84, 1.6, 1.84, 1.06, PAL.woodDark, 1.4);
  p.line(1.15, 1.1, 1.89, 1.1, PAL.woodDark, 1.4);
  p.poly([1.28, 1.14, 1.76, 1.14, 1.7, 1.3, 1.78, 1.48, 1.52, 1.42, 1.26, 1.48, 1.34, 1.3], PAL.red);
  // bows leaning together, and the fire
  p.bend(0.3, 1.86, 0.2, 1.62, 0.4, 1.42, PAL.woodDark, 1.4);
  p.line(0.3, 1.86, 0.4, 1.42, PAL.inkSoft);
  p.bend(0.56, 1.86, 0.7, 1.64, 0.46, 1.42, PAL.woodDark, 1.4);
  p.line(0.56, 1.86, 0.46, 1.42, PAL.inkSoft);
  p.blob(1.02, 1.78, 0.12, 0.06, PAL.inkSoft);
  if (s.active) {
    fire(p, 1.02, 1.78, 0.11);
    smoke(p, 1.04, 1.6, 0.11);
    person(p, 1.5, 1.88, 0.34, s.variant + 5, -1);
  }
}

/** Bakery and brewery: the oven, conical bread moulds heating in a stack, beer jars in a row. */
function bakery(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 2);
  p.walls(0.14, 0.3, 1.36, 0.74, 0.5, 'mud');
  p.door(0.72, 1.04, 0.2, 0.34, s.active);
  p.slit(0.34, 0.72);
  p.slit(1.2, 0.72);
  p.walls(1.5, 0.3, 1.36, 0.08, 0.26, 'mud', false);
  p.block(2.78, 0.3, 0.08, 0.9, 0.26, PAL.mudbrickLight, PAL.mudbrick, false);
  // the oven: a clay drum with a fire mouth
  p.blob(2.38, 1.0, 0.3, 0.08, PAL.shade);
  p.crown(2.22, 1.0, 0.27, 0.56, 0.4, PAL.mudbrickLight);
  p.crown(2.22, 1.0, 0.1, 0.2, 0.12, PAL.black);
  if (s.active) {
    fire(p, 2.22, 1.0, 0.12);
    smoke(p, 2.24, 0.4, 0.15);
  }
  // beer jars with mud stoppers, on their rack
  p.rect(0.2, 1.62, 1.02, 0.06, PAL.wood);
  for (let i = 0; i < 6; i++) {
    jar(p, 0.3 + i * 0.165, 1.64, 0.32, MAT.terracotta, true);
    if (p.fine) p.flat(0.3 + i * 0.165 - 0.035, 1.3, 0.07, 0.035, PAL.plaster);
  }
  // bread moulds: clay cones stacked mouth down round the embers
  const mould = (x: number, base: number): void =>
    p.poly([x - 0.075, base, x, base - 0.17, x + 0.075, base], MAT.terracotta);
  for (const k of [0, 1, 2, 3]) mould(1.52 + k * 0.13, 1.72);
  for (const k of [0, 1, 2]) mould(1.585 + k * 0.13, 1.58);
  // loaves on a mat
  p.rect(2.12, 1.5, 0.66, 0.24, PAL.thatch, PAL.thatchDark);
  for (const [lx, ly] of [
    [2.24, 1.57],
    [2.44, 1.57],
    [2.64, 1.57],
    [2.34, 1.67],
    [2.54, 1.67],
  ] as const) {
    p.oval(lx, ly, 0.07, 0.04, PAL.grainRipe, PAL.grainRipeDark);
  }
  if (s.active) person(p, 1.86, 1.32, 0.34, s.variant + 6);
}

export const FOOD: ArtGroup = {
  granary: { draw: granary, rise: 0.15 },
  fishery: { draw: fishery, rise: 0.1 },
  garden: { draw: garden, rise: 0.1 },
  pasture: { draw: pasture, rise: 0.1 },
  dateGrove: { draw: dateGrove, rise: 1.05 },
  huntersCamp: { draw: huntersCamp, rise: 0.1 },
  bakery: { draw: bakery, rise: 0.25 },
};
