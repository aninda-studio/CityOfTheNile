// SPDX-License-Identifier: GPL-3.0-or-later
//
// The two trees of the valley's groves: the date palm, tall and feathered, and the acacia, low and
// flat-topped. Even variants are palms and odd ones acacias; the next bit of the variant picks the
// taller palm or the wider acacia, and a hash of it sets the lean, so that four variants give four
// different trees.
//
// The origin is the top-left corner of the tree's tile; the trunk stands a little south of the tile's
// middle and the crown rises above the tile by at most `treeHeight()` tiles. The crown may spread up to
// 0.3 tile beyond the tile's sides. The renderer casts the shadow.
import { type Ctx2D, vary } from './brush';
import { mix } from './ground-tones';
import { PAL } from './palette';
import { bend, dab, leaf, line, oval, paint, rib, tick } from './people-sketch';

/**
 * One full sway, there and back, in milliseconds. The renderer plays half of it forwards and then
 * backwards, which comes to the same movement.
 */
const SWAY_MS = 1600;
/** The foot of the trunk, in tiles from the tile's top-left corner. */
const FOOT_X = 0.5;
const FOOT_Y = 0.88;
/** Below this tile size ribs, rings and leaf dabs are left out. */
const FINE_TILE = 28;
/** Fronds that face the light, which comes from the upper left. */
const LEAF_LIT = mix(PAL.leaf, PAL.shoot, 0.55);

/** Outline width in tiles: a little lighter than a building's, as the shapes are small. */
function edgeOf(tile: number): number {
  return Math.max(0.7, tile / 30) / tile;
}

// ---------------------------------------------------------------- date palm

/** A frond: its direction in degrees (0 points east, -90 straight up) and its length in tiles. */
type Frond = readonly [angle: number, length: number];

const FRONDS_BEHIND: readonly Frond[] = [
  [-90, 0.4],
  [-128, 0.45],
  [-52, 0.45],
  [-163, 0.46],
  [-17, 0.46],
  [160, 0.36],
  [20, 0.36],
];
const FRONDS_FRONT: readonly Frond[] = [
  [-109, 0.36],
  [-71, 0.36],
  [-146, 0.44],
  [-34, 0.44],
  [-178, 0.42],
  [-2, 0.42],
];

/** Adds one arching frond from the crown's heart at (x, y); `push` moves its tip sideways. */
function frond(x: number, y: number, f: Frond, push: number, colour: string, veined: boolean): void {
  const a = (f[0] * Math.PI) / 180;
  const len = f[1];
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  // A frond rises from the heart, arches over and hangs at its tip; the flatter it lies, the more it hangs.
  const droop = len * (0.2 + 0.36 * Math.abs(ux));
  const tx = x + ux * len + push;
  const ty = y + uy * len + droop;
  const mx = x + ux * len * 0.55 + push * 0.4;
  const my = y + uy * len * 0.55 - len * 0.16;
  const wide = len * 0.27;
  leaf(x, y, mx - uy * wide, my + ux * wide - wide * 0.4, tx, ty, mx + uy * wide, my - ux * wide, colour);
  if (veined) rib(x, y, mx, my - wide * 0.2, tx, ty, 0.012, PAL.leafDark);
}

function palmTrunk(topX: number, topY: number, lean: number, fine: boolean): void {
  const midX = FOOT_X + lean * 0.25;
  const midY = (FOOT_Y + topY) / 2;
  oval(FOOT_X, FOOT_Y - 0.01, 0.075, 0.04, PAL.palmTrunk);
  bend(FOOT_X, FOOT_Y - 0.02, midX, midY, topX, topY, 0.085, PAL.palmTrunk);
  if (!fine) return;
  // The scars of old fronds ring the trunk.
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const u = 1 - t;
    const x = u * u * FOOT_X + 2 * u * t * midX + t * t * topX;
    const y = u * u * FOOT_Y + 2 * u * t * midY + t * t * topY;
    tick(x - 0.032, y + 0.008, x + 0.032, y - 0.008, 0.014, PAL.woodDark);
  }
}

function palm(c: Ctx2D, tile: number, variant: number, sway: number): void {
  const tall = (variant >> 1) & 1;
  const lean = (vary(variant, 11) - 0.5) * 0.2 + (tall ? 0.05 : -0.05);
  const topX = FOOT_X + lean + sway * 0.012;
  const topY = tall ? -0.44 : -0.26;
  const push = sway * 0.03;
  const fine = tile >= FINE_TILE;
  const edge = edgeOf(tile);
  for (const f of FRONDS_BEHIND) frond(topX, topY, f, push, PAL.leafDark, false);
  paint(c, edge);
  palmTrunk(topX, topY + 0.02, lean, fine);
  // Two clusters of dates hang under the crown.
  oval(topX - 0.085, topY + 0.1, 0.045, 0.07, PAL.yellow);
  oval(topX + 0.08, topY + 0.09, 0.04, 0.065, PAL.red);
  paint(c, edge);
  for (const f of FRONDS_FRONT) frond(topX, topY, f, push, f[0] < -90 ? LEAF_LIT : PAL.leaf, fine);
  oval(topX, topY, 0.05, 0.04, PAL.leaf);
  paint(c, edge);
}

// ---------------------------------------------------------------- acacia

/** Acacia bark: darker than the palm's, but not so dark that it is lost on black land. */
const ACACIA_BARK = mix(PAL.woodDark, PAL.palmTrunk, 0.35);

/** The acacia's flat crown: a dark underside and three pale lobes above it, lit from the upper left. */
function acaciaCrown(x: number, y: number, half: number, flip: number, sway: number, fine: boolean): void {
  oval(x, y + 0.1, half, 0.11, PAL.marshDark);
  oval(x - flip * half * 0.52, y + 0.0 + sway * 0.006, half * 0.52, 0.125, PAL.marsh);
  oval(x + flip * half * 0.5, y + 0.01 - sway * 0.006, half * 0.5, 0.115, PAL.marsh);
  oval(x + flip * half * 0.02, y - 0.04, half * 0.6, 0.125, PAL.marsh);
  if (!fine) return;
  // Thin leaves catch the light in dabs along the top.
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7 - 0.5;
    const lift = 0.05 + 0.05 * Math.cos(t * Math.PI) + (vary(i, 5) - 0.5) * 0.04;
    dab(x + t * half * 1.6 - 0.02, y - lift, 0.05, 0.018, PAL.reed);
  }
}

function acacia(c: Ctx2D, tile: number, variant: number, sway: number): void {
  const wide = (variant >> 1) & 1;
  const flip = vary(variant, 3) < 0.5 ? -1 : 1;
  const half = wide ? 0.66 : 0.54;
  const forkX = FOOT_X + flip * 0.04;
  const forkY = wide ? 0.52 : 0.46;
  const crownX = FOOT_X + flip * 0.03 + sway * 0.014;
  const crownY = wide ? 0.06 : -0.02;
  const edge = edgeOf(tile);
  oval(FOOT_X, FOOT_Y - 0.01, 0.07, 0.035, ACACIA_BARK);
  bend(FOOT_X, FOOT_Y - 0.02, FOOT_X - flip * 0.03, 0.68, forkX, forkY, 0.085, ACACIA_BARK);
  // The trunk forks low and the boughs spread to carry the crown.
  bend(forkX, forkY, forkX - 0.1, forkY - 0.1, crownX - half * 0.6, crownY + 0.12, 0.055, ACACIA_BARK);
  bend(forkX, forkY, forkX + 0.1, forkY - 0.1, crownX + half * 0.62, crownY + 0.12, 0.055, ACACIA_BARK);
  line(forkX, forkY, crownX + flip * 0.05, crownY + 0.1, 0.05, ACACIA_BARK);
  paint(c, edge);
  acaciaCrown(crownX, crownY, half, flip, sway, tile >= FINE_TILE);
  paint(c, edge);
}

// ---------------------------------------------------------------- the contract

/** A grove tile (feature Trees). */
export function drawTree(c: Ctx2D, tile: number, variant: number, timeMs: number): void {
  const kind = Math.abs(Math.trunc(variant));
  const sway = -Math.cos((timeMs / SWAY_MS) * Math.PI * 2);
  c.save();
  c.scale(tile, tile);
  if (kind % 2 === 0) palm(c, tile, kind, sway);
  else acacia(c, tile, kind, sway);
  c.restore();
}

/** Tiles a tree rises above its own tile. */
export function treeHeight(): number {
  return 1;
}
