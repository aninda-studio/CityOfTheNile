// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where goods are kept, exchanged and moved: storehouse, market, dock and ferry.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import type { ArtGroup, Pen } from './kit';
import {
  awning,
  barge,
  basket,
  donkey,
  jar,
  jarRow,
  logPile,
  mirrored,
  pack,
  person,
  plot,
  rowBoat,
  stone,
} from './parts';

const VAULTS = 4;
const VAULT_W = 0.67;
/** Height of the magazine walls to the spring of the vault, and of the vault's crown. */
const SPRING = 0.42;
const CROWN = 0.68;

/** One magazine: a long brick barrel vault seen from above, with its rounded end wall and door to the south. */
function magazine(p: Pen, xc: number, north: number, south: number, open: boolean): void {
  const half = VAULT_W / 2;
  const eave = south - SPRING;
  p.crown(xc, eave, half, eave - (north - CROWN), eave - (north - SPRING), PAL.mudbrickLight);
  // the side turned from the light
  p.flat(
    xc + half * 0.42,
    north - SPRING + 0.04,
    half * 0.58 - 0.02,
    eave - north + SPRING - 0.04,
    PAL.mudbrick,
  );
  p.courses(xc - half, north - SPRING, VAULT_W, eave - north + SPRING, 5);
  p.crown(xc, south, half, CROWN, SPRING, PAL.mudbrick);
  p.door(xc - 0.09, south, 0.18, 0.3, open);
}

/** Storehouse: a row of vaulted brick magazines, with goods and heavy materials in the yard before them. */
function storehouse(p: Pen, s: BuildingSprite): void {
  plot(p, 3, 3);
  const x0 = (3 - VAULTS * VAULT_W) / 2;
  const north = 0.58;
  const south = 1.9;
  p.walls(x0, north, VAULTS * VAULT_W, south - north, SPRING, 'mud');
  for (let i = 0; i < VAULTS; i++) {
    magazine(p, x0 + VAULT_W * (i + 0.5), north, south, s.active && (i + s.variant) % 2 === 0);
  }
  // the yard: jars, bales, timber and a block of stone
  jarRow(p, 0.3, 2.44, 4, 0.27);
  pack(p, 1.36, 2.4, 0.3);
  pack(p, 1.64, 2.42, 0.3);
  pack(p, 1.5, 2.26, 0.28);
  logPile(p, 0.34, 2.86, 2, 0.08);
  stone(p, 2.36, 2.3, 0.4, 0.24, 0.22);
  basket(p, 2.1, 2.44, 0.22, PAL.grainRipe);
  if (s.active) {
    person(p, 1.14, 2.84, 0.34, s.variant + 41);
    donkey(p, 2.1, 2.88, 0.62, -1);
  }
}

type Cloth = readonly [fill: string, stripe?: string];
const CLOTHS: readonly Cloth[] = [[PAL.linen, PAL.blue], [PAL.linen, PAL.red], [PAL.thatch]];

/** Market: striped awnings over stalls of baskets and jars, and mats of produce on the ground. */
function market(p: Pen, s: BuildingSprite): void {
  const cloth = (i: number): Cloth => CLOTHS[(i + s.variant) % CLOTHS.length] ?? [PAL.linen];
  plot(p, 2, 2);
  awning(p, 0.12, 0.36, 0.84, 0.42, 0.34, ...cloth(0));
  basket(p, 0.34, 0.82, 0.25, PAL.leaf);
  basket(p, 0.66, 0.82, 0.25, PAL.grainRipe);
  awning(p, 1.06, 0.44, 0.82, 0.42, 0.34, ...cloth(1));
  jarRow(p, 1.24, 0.9, 3, 0.24);
  awning(p, 0.5, 1.14, 1.04, 0.44, 0.36, ...cloth(2));
  basket(p, 0.72, 1.62, 0.25, PAL.red);
  jar(p, 1.02, 1.62, 0.3, undefined, true);
  jar(p, 1.2, 1.62, 0.3, undefined, true);
  basket(p, 1.38, 1.62, 0.23, PAL.shallows);
  // loaves on a mat
  p.rect(0.12, 1.72, 0.34, 0.2, PAL.thatch, PAL.thatchDark);
  for (const [x, y] of [
    [0.21, 1.79],
    [0.36, 1.79],
    [0.28, 1.87],
  ] as const) {
    p.oval(x, y, 0.06, 0.035, PAL.grainRipe, PAL.grainRipeDark);
  }
  if (s.active) {
    person(p, 0.3, 1.5, 0.34, s.variant + 42);
    person(p, 1.74, 1.9, 0.34, s.variant + 43, -1);
  }
}

/** Ripples on the still water of a basin. */
function ripples(p: Pen, x: number, y: number, w: number, h: number, n: number): void {
  if (!p.fine) return;
  for (let i = 0; i < n; i++) {
    const rx = x + w * (0.1 + ((i * 0.37) % 0.7));
    const ry = y + (h * (i + 0.5)) / n;
    p.line(rx, ry, rx + w * 0.14, ry, PAL.riverLight);
  }
}

/** A mooring post on the quay's edge, with its rope to the boat. */
function mooring(p: Pen, x: number, base: number, toX: number, toY: number): void {
  p.bend(x, base - 0.12, (x + toX) / 2, toY + 0.12, toX, toY, PAL.ink);
  p.rect(x - 0.045, base - 0.2, 0.09, 0.2, PAL.woodDark);
}

/** Dock: a brick quay with a shed and cargo, mooring posts, and a barge lying in the basin. */
function dock(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 3);
  p.rect(0.04, 1.0, 2.92, 0.95, PAL.river);
  ripples(p, 0.1, 1.24, 2.8, 0.66, 4);
  p.rect(0.04, 0.05, 2.92, 0.98, PAL.road, PAL.roadEdge);
  p.rect(0.04, 1.03, 2.92, 0.1, PAL.mudbrickDark);
  p.rect(0.04, 0.93, 2.92, 0.1, PAL.mudbrickLight);
  p.walls(mx(0.16, 0.95), 0.3, 0.95, 0.4, 0.36, 'mud');
  p.door(mx(0.5, 0.2), 0.7, 0.2, 0.27, s.active);
  // cargo landed on the quay
  stone(p, mx(1.3, 0.36), 0.52, 0.36, 0.22, 0.2);
  stone(p, mx(1.72, 0.36), 0.56, 0.36, 0.22, 0.2);
  stone(p, mx(1.5, 0.36), 0.34, 0.36, 0.2, 0.2);
  jarRow(p, mx(2.3, 0.5), 0.84, 3, 0.24);
  logPile(p, mx(2.28, 0.5), 0.5, 2, 0.085);
  barge(p, 1.5, 1.52, 2.0);
  mooring(p, 0.34, 1.02, 0.56, 1.3);
  mooring(p, 2.66, 1.02, 2.44, 1.3);
  if (s.active) {
    person(p, mx(1.3), 0.92, 0.34, s.variant + 44, flip ? -1 : 1);
    person(p, 2.0, 1.44, 0.32, s.variant + 45, -1);
  }
}

/** Ferry: a landing with a shelter for those who wait, a plank jetty and the ferryman's skiff. */
function ferry(p: Pen, s: BuildingSprite): void {
  const flip = s.variant % 2 === 1;
  const mx = mirrored(flip, 1);
  p.rect(0.05, 0.9, 0.9, 1.05, PAL.river);
  ripples(p, 0.1, 1.0, 0.8, 0.9, 4);
  p.rect(0.05, 0.05, 0.9, 0.88, PAL.road, PAL.roadEdge);
  awning(p, mx(0.1, 0.46), 0.32, 0.46, 0.3, 0.26);
  jar(p, mx(0.22), 0.66, 0.18);
  // the jetty, on its posts
  const jx = mx(0.56, 0.26);
  for (const y of [0.98, 1.3]) {
    p.rect(jx - 0.05, y, 0.06, 0.14, PAL.woodDark);
    p.rect(jx + 0.25, y, 0.06, 0.14, PAL.woodDark);
  }
  p.rect(jx, 0.72, 0.26, 0.7, PAL.wood);
  if (p.fine) for (let y = 0.84; y < 1.4; y += 0.12) p.line(jx, y, jx + 0.26, y, PAL.woodDark);
  rowBoat(p, 0.5, 1.6, 0.86);
  p.line(0.3, 1.5, 0.74, 1.66, PAL.woodDark, 1.4);
  if (s.active) {
    person(p, mx(0.36), 0.9, 0.3, s.variant + 46, flip ? -1 : 1);
    pack(p, mx(0.2), 0.92, 0.16);
  }
}

export const STORAGE: ArtGroup = {
  storehouse: { draw: storehouse, rise: 0.2 },
  market: { draw: market, rise: 0.1 },
  dock: { draw: dock, rise: 0.1 },
  ferry: { draw: ferry, rise: 0.1 },
};
