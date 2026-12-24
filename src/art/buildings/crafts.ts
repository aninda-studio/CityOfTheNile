// SPDX-License-Identifier: GPL-3.0-or-later
//
// The workshops: potter, weaver, papyrus maker, coppersmith and goldsmith. Each shows its trade in the
// yard, as the tomb painters did, so that no two can be mistaken for each other.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import {
  awning,
  basket,
  brickStack,
  drum,
  fire,
  heap,
  jar,
  mirrored,
  plot,
  pool,
  seated,
  sheaf,
  smoke,
} from './parts';

/** Clay before firing: Nile mud is dark until the kiln reddens it. */
const RAW_CLAY = PAL.siltDry;

/** An updraught kiln: a tapering brick stack with the fire below and the pots stacked in the top. */
function kiln(p: Pen, x: number, base: number, lit: boolean): void {
  const foot = 0.34;
  const neck = 0.25;
  const h = 0.66;
  p.blob(x + 0.16, base + 0.02, 0.4, 0.12, PAL.shade);
  p.poly([x - foot, base, x - neck, base - h, x + neck, base - h, x + foot, base], PAL.mudbrickLight);
  p.flatPoly(
    [x + neck * 0.3, base - h, x + neck, base - h, x + foot, base, x + foot * 0.45, base],
    PAL.mudbrick,
  );
  p.path([x + neck, base - h, x + foot, base, x - foot, base]);
  p.courses(x - neck, base - h + 0.1, neck * 2, h - 0.14, 3);
  p.oval(x, base - h, neck, 0.085, lit ? PAL.redDeep : PAL.black);
  p.crown(x, base, 0.1, 0.22, 0.12, PAL.black);
  if (!lit) return;
  p.blob(x, base - h, neck * 0.55, 0.04, PAL.yellow);
  fire(p, x, base, 0.12);
  smoke(p, x + 0.03, base - h - 0.1, 0.15);
}

/** Potter: a workshop, the kiln, the wheel, and pots set out in rows, dark while drying and red when fired. */
function potter(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(mx(0.14, 0.9), 0.3, 0.9, 0.56, 0.42, 'mud');
  p.door(mx(0.5, 0.2), 0.86, 0.2, 0.3, s.active);
  p.slit(mx(0.26, 0.07), 0.56);
  kiln(p, mx(1.5), 1.1, s.active);
  // pots drying on a board, then the fired ware
  p.rect(mx(0.18, 0.92), 1.4, 0.92, 0.05, PAL.wood);
  for (let i = 0; i < 5; i++) jar(p, mx(0.3 + i * 0.17), 1.42, 0.24, RAW_CLAY);
  for (let i = 0; i < 4; i++) jar(p, mx(0.24 + i * 0.2), 1.84, 0.27, MAT.terracotta, i === 3);
  // the wheel, with a pot on it
  const wx = mx(1.34);
  p.oval(wx, 1.72, 0.13, 0.05, PAL.wood);
  jar(p, wx, 1.7, 0.17, RAW_CLAY);
  heap(p, mx(1.76), 1.86, 0.34, 0.11, RAW_CLAY);
  if (s.active) seated(p, mx(1.58), 1.8, 0.25, s.variant + 31, flip ? 1 : -1);
}

/** A length of new linen hanging from the line, its blue border at the hem. */
function linenStrip(p: Pen, x: number, y: number, len: number): void {
  p.rect(x, y, 0.15, len, PAL.linen);
  if (p.t >= 14) p.flat(x, y + len - 0.09, 0.15, 0.045, PAL.blue);
  p.frame(x, y, 0.15, len);
}

/** A horizontal ground loom: two beams pegged to the earth, the warp between them, the cloth growing from one end. */
function groundLoom(p: Pen, x: number, y: number, w: number, d: number): void {
  p.rect(x, y, w, d, PAL.plasterShade, PAL.inkSoft);
  if (p.fine) {
    const n = Math.max(3, Math.round(d / 0.075));
    for (let i = 1; i < n; i++) p.line(x, y + (d * i) / n, x + w, y + (d * i) / n, PAL.white);
  }
  // the woven cloth, blue at the selvedges
  p.rect(x, y, w * 0.46, d, PAL.white);
  if (p.t >= 14) {
    p.flat(x, y, w * 0.46, 0.04, PAL.blue);
    p.flat(x, y + d - 0.04, w * 0.46, 0.04, PAL.blue);
    p.frame(x, y, w * 0.46, d);
  }
  p.rect(x + w * 0.62, y - 0.04, 0.05, d + 0.08, PAL.woodDark);
  for (const bx of [x - 0.07, x + w]) p.rect(bx, y - 0.07, 0.07, d + 0.14, PAL.wood);
}

/** Weaver: a ground loom in the yard, lengths of blue-bordered linen on the line, flax and folded cloth. */
function weaver(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(mx(0.14, 0.92), 0.28, 0.92, 0.52, 0.42, 'mud');
  p.door(mx(0.5, 0.2), 0.8, 0.2, 0.3, s.active);
  // the drying line
  const lx = mx(1.2, 0.68);
  p.line(lx, 1.04, lx, 0.26, PAL.woodDark, 1.5);
  p.line(lx + 0.68, 1.04, lx + 0.68, 0.26, PAL.woodDark, 1.5);
  p.bend(lx, 0.3, lx + 0.34, 0.36, lx + 0.68, 0.3, PAL.ink);
  linenStrip(p, lx + 0.06, 0.33, 0.48);
  linenStrip(p, lx + 0.27, 0.35, 0.56);
  linenStrip(p, lx + 0.48, 0.33, 0.42);
  groundLoom(p, mx(0.26, 1.1), 1.24, 1.1, 0.42);
  // flax waiting to be spun, and finished cloth folded
  basket(p, mx(1.72), 1.38, 0.22, PAL.thatch);
  for (let i = 0; i < 3; i++) p.rect(mx(1.56, 0.32), 1.8 - i * 0.065, 0.32, 0.065, PAL.linen);
  if (p.t >= 14) p.flat(mx(1.56, 0.32), 1.67, 0.32, 0.03, PAL.blue);
  if (s.active) {
    seated(p, mx(0.5), 1.94, 0.25, s.variant + 32);
    seated(p, mx(1.08), 1.94, 0.25, s.variant + 33, -1);
  }
}

/** A sheet in the making: strips of pith laid side by side, and a second layer laid across them. */
function latticeSheet(p: Pen, x: number, y: number, w: number, d: number): void {
  p.rect(x - 0.05, y - 0.05, w + 0.1, d + 0.1, PAL.limestoneShade, PAL.inkSoft);
  p.rect(x, y, w, d, PAL.sandLight);
  p.flat(x, y, w * 0.58, d, PAL.sand);
  const cols = Math.max(3, Math.round(w / 0.1));
  for (let i = 1; i < cols; i++) p.line(x + (w * i) / cols, y, x + (w * i) / cols, y + d, PAL.thatchDark);
  const rows = Math.max(2, Math.round(d / 0.1));
  for (let i = 1; i < rows; i++)
    p.line(x, y + (d * i) / rows, x + w * 0.58, y + (d * i) / rows, PAL.thatchDark);
  p.frame(x, y, w, d);
}

/** A papyrus roll lying on its side, tied with a red cord. */
function roll(p: Pen, x: number, y: number): void {
  p.rect(x, y, 0.3, 0.085, PAL.sandLight);
  if (p.t >= 14) p.flat(x + 0.13, y, 0.04, 0.085, PAL.red);
}

/** Papyrus maker: green stalks, a soaking trough, a sheet laid up in a lattice, sheets drying and rolls. */
function papyrusMaker(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  awning(p, mx(0.14, 0.86), 0.36, 0.86, 0.46, 0.34);
  pool(p, mx(0.24, 0.5), 0.62, 0.5, 0.15);
  jar(p, mx(0.88), 0.84, 0.2);
  for (const [dx, h] of [
    [0, 0.64],
    [0.2, 0.72],
    [0.4, 0.6],
  ] as const) {
    sheaf(p, mx(1.3 + dx), 0.94, h, PAL.papyrus);
  }
  latticeSheet(p, mx(0.22, 0.8), 1.16, 0.8, 0.46);
  // finished sheets drying in the sun
  for (let i = 0; i < 3; i++) p.rect(mx(1.2 + i * 0.23, 0.19), 1.1, 0.19, 0.3, PAL.linen, PAL.inkSoft);
  // rolls ready for the scribes
  for (let i = 0; i < 3; i++) roll(p, mx(1.28 + (i % 2) * 0.1, 0.3), 1.8 - i * 0.085);
  roll(p, mx(1.62, 0.3), 1.8);
  if (s.active) seated(p, mx(0.62), 1.96, 0.25, s.variant + 34, flip ? -1 : 1);
}

/** A blowpipe: a long reed with a clay tip, through which the smiths blow the charcoal white-hot. */
function blowpipe(p: Pen, x1: number, y1: number, x2: number, y2: number): void {
  p.line(x1, y1, x2, y2, PAL.ink, 2.4);
  p.line(x1, y1, x2, y2, PAL.thatch, 1);
  p.blob(x2, y2, 0.03, 0.03, MAT.terracottaDark);
}

/** Coppersmith: a charcoal furnace blown through reed pipes, ingots stacked, new blades on a mat. */
function coppersmith(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(mx(0.96, 0.9), 0.28, 0.9, 0.54, 0.42, 'mud');
  p.door(mx(1.3, 0.2), 0.82, 0.2, 0.3, s.active);
  // the furnace and its charcoal
  const fx = mx(0.62);
  const fb = 1.1;
  p.blob(fx + 0.1, fb + 0.04, 0.32, 0.12, PAL.shade);
  drum(p, fx, fb, 0.27, 0.11, 0.22, PAL.black, MAT.terracotta);
  heap(p, mx(1.2), 1.18, 0.32, 0.1, PAL.black);
  if (s.active) {
    p.blob(fx, fb - 0.22, 0.18, 0.065, PAL.red);
    p.blob(fx, fb - 0.22, 0.09, 0.03, PAL.yellow);
    smoke(p, fx + 0.03, fb - 0.42, 0.14);
    seated(p, fx - 0.47, fb + 0.06, 0.27, s.variant + 35, 1);
    seated(p, fx + 0.47, fb + 0.06, 0.27, s.variant + 36, -1);
    blowpipe(p, fx - 0.4, fb - 0.17, fx - 0.12, fb - 0.2);
    blowpipe(p, fx + 0.4, fb - 0.17, fx + 0.12, fb - 0.2);
  } else {
    // the pipes left leaning on the furnace
    blowpipe(p, fx - 0.5, fb + 0.06, fx - 0.14, fb - 0.2);
    blowpipe(p, fx + 0.5, fb + 0.06, fx + 0.14, fb - 0.2);
  }
  // ingots, and blades fresh from the mould laid out on a mat
  brickStack(p, mx(1.3, 0.46), 1.84, 0.46, 0.2, MAT.copper);
  p.rect(mx(1.5, 0.2), 1.42, 0.2, 0.07, MAT.copper);
  p.rect(mx(0.16, 0.8), 1.46, 0.8, 0.38, PAL.linen, PAL.inkSoft);
  // two axe blades and two chisels
  for (let i = 0; i < 2; i++) {
    const x = mx(0.24 + i * 0.24, 0.18);
    p.poly([x + 0.04, 1.52, x + 0.14, 1.52, x + 0.18, 1.78, x, 1.78], MAT.copper);
  }
  for (let i = 0; i < 2; i++) p.rect(mx(0.72 + i * 0.11, 0.055), 1.52, 0.055, 0.26, MAT.copper);
}

/** The lower half of a disc, for collars and balance pans. */
function halfDisc(p: Pen, cx: number, cy: number, r: number, fill: string, ink: string = PAL.ink): void {
  const { c, t } = p;
  c.beginPath();
  c.arc(cx * t, cy * t, Math.max(0.5, r * t), 0, Math.PI);
  c.closePath();
  p.paint(fill, ink);
}

/** A broad collar on its display board: rows of gold, blue frit and turquoise beads. */
function collarOnShow(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, PAL.woodDark);
  const cx = x + w / 2;
  const cy = y + h * 0.16;
  const r = Math.min(w * 0.44, h * 0.74);
  const rows = [PAL.gold, PAL.blue, PAL.turquoise, PAL.gold] as const;
  rows.forEach((fill, i) => {
    halfDisc(p, cx, cy, r * (1 - i * 0.2), fill, i === 0 ? PAL.ink : fill);
  });
  halfDisc(p, cx, cy, r * 0.24, PAL.woodDark, PAL.woodDark);
}

/** A beam balance on its stand: the goldsmith's metal is weighed out and weighed back. */
function balance(p: Pen, x: number, base: number, h: number, arm: number): void {
  const top = base - h;
  p.line(x, base, x, top, PAL.ink, 2.2);
  p.rect(x - 0.07, base - 0.04, 0.14, 0.04, PAL.woodDark);
  p.line(x - arm, top + 0.03, x + arm, top + 0.03, PAL.ink, 1.8);
  for (const side of [-1, 1]) {
    const px = x + side * arm;
    const py = top + h * 0.52;
    p.line(px, top + 0.03, px - 0.07, py, PAL.ink);
    p.line(px, top + 0.03, px + 0.07, py, PAL.ink);
    halfDisc(p, px, py, 0.085, PAL.gold);
  }
}

/** Goldsmith: a whitewashed workshop with a broad collar on show, and the bench with its balance. */
function goldsmith(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 2);
  plot(p, 2, 2);
  p.walls(0.16, 0.28, 1.68, 0.56, 0.46, 'white');
  if (p.t >= 14) p.flat(0.16, 0.44, 1.68, 0.045, PAL.yellow);
  p.frame(0.16, 0.38, 1.68, 0.46);
  p.door(mx(0.3, 0.2), 0.84, 0.2, 0.3, s.active, PAL.red);
  collarOnShow(p, mx(1.18, 0.56), 0.5, 0.56, 0.31);
  // the bench, with the balance, rings of gold and a casket
  const bx = mx(0.46, 0.92);
  p.block(bx, 1.3, 0.92, 0.26, 0.17, PAL.wood, PAL.woodDark, true, false);
  balance(p, bx + (flip ? 0.6 : 0.32), 1.3, 0.56, 0.24);
  for (const dx of [0.68, 0.8]) p.oval(bx + (flip ? 0.92 - dx : dx), 1.26, 0.045, 0.03, PAL.gold);
  p.rect(mx(1.5, 0.34), 1.62, 0.34, 0.2, PAL.woodDark);
  p.flat(mx(1.5, 0.34), 1.68, 0.34, 0.04, PAL.gold);
  jar(p, mx(0.24), 1.84, 0.2);
  if (s.active) seated(p, mx(1.3), 1.94, 0.25, s.variant + 37, flip ? 1 : -1);
}

export const CRAFTS: ArtGroup = {
  potter: { draw: potter, rise: 0.2 },
  weaver: { draw: weaver, rise: 0.2 },
  papyrusMaker: { draw: papyrusMaker, rise: 0.1 },
  coppersmith: { draw: coppersmith, rise: 0.2 },
  goldsmith: { draw: goldsmith, rise: 0.25 },
};
