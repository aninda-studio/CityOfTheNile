// SPDX-License-Identifier: GPL-3.0-or-later
//
// The plants of the swamps. Papyrus and reeds stand in closed beds some tiles long, a wall of stems with a dark foot;
// between the beds lie lanes of open water with lilies, or low sedge for a stretch. Reeds stand along the edges and in
// the arms of the river that fall dry in winter, papyrus and lilies only where the water stays all year. In winter the
// reeds are half straw, and where the water has gone they are yellow until the next flood. Lilies flower from the middle
// of August until the autumn ends; for the rest of the year there are only their leaves.
//
// Where reed cutters work, the beds round their place are cut down: all of it close by, then bite after bite.
//
// From docs/research/visual/land-plants.md (papyrus, reed, lotus) and 4.4 of docs/research/life/nature-in-numbers.md.
// How long the beds are, how thickly they stand, when exactly the reeds turn and how far one cuts is a guess.
import { K } from '../core/constants';
import { type Building, type MapState, Terrain } from '../core/types';
import { scatter } from '../life/scatter';
import { BIG, cloudAt, type Reading } from './land/cloud';
import { WaterEdge } from './land/edge';
import { step } from './land/numbers';
import { bedAt, laneAt, staysWet, waterLeft } from './land/swamp';

export const PAPYRUS = 'plant-papyrus';
export const REED = 'plant-reed';
export const LOTUS = 'plant-lotus';
/** The same patches of lilies without their flowers. */
export const LOTUS_LEAVES = 'plant-lotusLeaves';

/** A clump of papyrus or reeds, or a patch of lilies. */
export interface Reed {
  name: typeof PAPYRUS | typeof REED | typeof LOTUS;
  /** The middle of the ground it grows on, in tiles. */
  x: number;
  y: number;
  /** Its size beside the photograph's. */
  size: number;
  /** Two numbers from 0 to 1 that set it apart from its like: for its look, and for its step in the wind and its time to turn. */
  look: number;
  own: number;
  /** How long its water stays, as `staysWet` has it. */
  stays: number;
}

/** Tiles from one clump to the next, to the east and to the south, and how much of that they stray. */
const EAST = 0.62;
const SOUTH = 0.42;
const LOOSE = 0.62;
/** So far inside the line round a swamp the first of them stand, and the first papyrus and lilies. */
const EDGE = 0.2;
const DEEPER = 0.32;
/** Where an arm meets the river, its mouth is open: nothing stands nearer to the river than this. And none on the sand. */
const MOUTH = 1;
const SANDY = 0.3;
/** Reeds are 2.4 to 3.7 metres tall and papyrus 3 to 4.8: sizes beside the photographs. */
const SIZES = { [REED]: [0.78, 1.04], [PAPYRUS]: [0.76, 1.02], [LOTUS]: [0.8, 1] } as const;
/** The end of the dry season: a swamp that has water then has it all year. */
const DRIEST = 345;
/** Of the places for lilies so many are taken. */
const LILIES = 0.22;

/** Numbers that keep one throw apart from another at the same place. */
const Throw = { x: 61, y: 62, size: 63, look: 64, own: 65, stands: 66 } as const;

/** So far from the plot of the reed cutters, in tiles, everything has been cut, and so far off nothing. */
const CUT = { bare: 0.8, whole: 4.4 } as const;
/** Wider than the patches of the land, so that clumps which stand side by side are mostly cut together. */
const BITES: Reading = { often: 0.044, shift: 0.31 };

/** Whether a swamp has water at the driest time of the year. */
export const isLasting = (stays: number): boolean => waterLeft(stays, DRIEST) > 0.3;

const known = new WeakMap<object, readonly Reed[]>();

/** All that grows in the swamps of a map, as if nobody had ever built there. Read only. */
export function reedbedsOf(map: MapState): readonly Reed[] {
  const kept = known.get(map.terrain);
  if (kept) return kept;
  const all = map.terrain.includes(Terrain.Marsh) ? growBeds(map) : [];
  known.set(map.terrain, all);
  return all;
}

function growBeds(map: MapState): Reed[] {
  const { w, h, terrain } = map;
  const edge = new WaterEdge(map);
  const stays = staysWet(map);
  const [columns, rows] = [Math.ceil(w / EAST), Math.ceil(h / SOUTH)];
  const places: (Reed | undefined)[] = new Array(columns * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = (i + 0.5 + (scatter(i, j, Throw.x) - 0.5) * LOOSE) * EAST;
      const y = (j + 0.5 + (scatter(i, j, Throw.y) - 0.5) * LOOSE) * SOUTH;
      if (x >= w || y >= h) continue;
      const tile = Math.floor(y) * w + Math.floor(x);
      const keeps = stays[tile] as number;
      if (keeps === 0 || terrain[tile] === Terrain.Water) continue;
      const inside = edge.inside(x, y);
      if (inside < EDGE || edge.out(x, y) > -MOUTH || edge.desert(x, y) > SANDY) continue;
      const name = plantAt(x, y, inside, isLasting(keeps), scatter(i, j, Throw.stands));
      if (!name) continue;
      const [least, most] = SIZES[name];
      const size = least + (most - least) * scatter(i, j, Throw.size);
      const [look, own] = [scatter(i, j, Throw.look), scatter(i, j, Throw.own)];
      places[j * columns + i] = { name, x, y, size, look, own, stays: keeps };
    }
  }
  const isTall = (i: number, j: number): boolean => {
    const there = i >= 0 && i < columns ? places[j * columns + i] : undefined;
    return there !== undefined && there.name !== LOTUS;
  };
  /** One clump all by itself is no bed. */
  const hasCompany = (i: number, j: number): boolean => {
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) if ((di !== 0 || dj !== 0) && isTall(i + di, j + dj)) return true;
    return false;
  };
  const all: Reed[] = [];
  places.forEach((r, k) => {
    const i = k % columns;
    if (r && (r.name === LOTUS || hasCompany(i, (k - i) / columns))) all.push(r);
  });
  return all;
}

/** What the reed cutters of a town have cut: round their plots, and farther off by bites as wide as a man's morning. */
export function cutOf(map: MapState, buildings: readonly Building[]): ReadonlySet<Reed> {
  const cut = new Set<Reed>();
  const plots = buildings.filter((b) => b.type === 'reedCutter' && b.built >= 1);
  if (plots.length === 0) return cut;
  for (const r of reedbedsOf(map)) {
    if (r.name === LOTUS) continue;
    let far: number = CUT.whole;
    for (const b of plots) {
      const [dx, dy] = [Math.max(b.x - r.x, r.x - b.x - b.w, 0), Math.max(b.y - r.y, r.y - b.y - b.h, 0)];
      far = Math.min(far, Math.sqrt(dx * dx + dy * dy));
    }
    const bites = 0.5 + (cloudAt(r.x, r.y, BITES, 0) - 0.5) * 1.8 + (r.own - 0.5) * 0.25;
    if (far < CUT.whole && step(CUT.bare, CUT.whole, far) <= Math.max(0, bites)) cut.add(r);
  }
  return cut;
}

interface Kept {
  rev: number;
  buildings: readonly Building[];
  cut: ReadonlySet<Reed>;
}

const keptCuts = new WeakMap<object, Kept>();

/** The same, worked out once for every state of the map. */
export function theCut(map: MapState, buildings: readonly Building[]): ReadonlySet<Reed> {
  const kept = keptCuts.get(map.terrain);
  if (kept && kept.rev === map.rev && kept.buildings === buildings) return kept.cut;
  const cut = cutOf(map, buildings);
  keptCuts.set(map.terrain, { rev: map.rev, buildings, cut });
  return cut;
}

const byTile = new WeakMap<object, ReadonlyMap<number, readonly Reed[]>>();
const NONE: readonly Reed[] = [];

/** The clumps of papyrus and reeds that stand on a tile. */
export function clumpsOn(map: MapState, tile: number): readonly Reed[] {
  let all = byTile.get(map.terrain);
  if (!all) {
    const lists = new Map<number, Reed[]>();
    for (const r of reedbedsOf(map)) {
      if (r.name === LOTUS) continue;
      const i = Math.floor(r.y) * map.w + Math.floor(r.x);
      const list = lists.get(i);
      if (list) list.push(r);
      else lists.set(i, [r]);
    }
    all = lists;
    byTile.set(map.terrain, all);
  }
  return all.get(tile) ?? NONE;
}

/** How high a small bird sits in a clump, beside a photograph of size 1: below the plumes of the reeds, or on a papyrus head. */
const SEAT = { [REED]: 0.72, [PAPYRUS]: 0.88, [LOTUS]: 0 } as const;
/** It sits on this side of the clump, so far from its middle, in tiles. */
const IN_FRONT = 0.12;

/** Where a small bird sits on a stem of a clump, by a throw from 0 to 1. */
export const seatOn = (r: Reed, roll: number): { x: number; y: number; z: number } => ({
  x: r.x + (roll - 0.5) * 0.5 * r.size,
  y: r.y + IN_FRONT * r.size,
  z: SEAT[r.name] * r.size,
});

/** What grows at a point `inside` a swamp whose water stays all year or not; null where it is open water, or only sedge. */
function plantAt(x: number, y: number, inside: number, lasting: boolean, roll: number): Reed['name'] | null {
  const lane = laneAt(x, y, inside);
  if (lane > 0.75) return lasting && inside > DEEPER && roll < LILIES ? LOTUS : null;
  if (lane > 0.3 || bedAt(x, y, inside) < 0.5) return null;
  return lasting && inside > DEEPER && cloudAt(x, y, BIG, 3) > 0.46 ? PAPYRUS : REED;
}

// ---------------------------------------------------------------- through the year

/** Days in which the reeds fade in winter, and green again in spring; half of what one sees is straw then. */
const FADES = [165, 195] as const;
const GREENS = [245, 285] as const;
const WINTER = 0.5;
/** Days in which new shoots stand up between the dead stems, after the flood has come. */
const SHOOTS = [40, 85] as const;

/** Days on which the first and the last of the lilies open their flowers, and on which they are over: August to November. */
const OPENS = [44, 64] as const;
const SHUTS = [112, 140] as const;

/** Whether a patch of lilies has flowers on a day of the year. */
export const blooms = (doy: number, own: number): boolean =>
  doy >= OPENS[0] + own * (OPENS[1] - OPENS[0]) && doy < SHUTS[0] + own * (SHUTS[1] - SHUTS[0]);

/** How much of the reeds is straw on a day of the year, 0 to 1. */
export function strawAt(stays: number, doy: number): number {
  const dry = (day: number): number => 1 - step(0.1, 0.6, waterLeft(stays, day));
  // What the summer has parched stays yellow until the flood has brought up new shoots.
  if (doy < SHOOTS[1]) return dry(K.daysPerYear) * (1 - step(SHOOTS[0], SHOOTS[1], doy));
  const winter = WINTER * step(FADES[0], FADES[1], doy) * (1 - step(GREENS[0], GREENS[1], doy));
  return Math.max(dry(doy), winter);
}

/** The same in the steps for which there are pictures: 0 green, 1 half, 2 all straw. One clump turns some days before another. */
export function strawSteps(stays: number, doy: number, own: number): number {
  return Math.min(2, Math.max(0, Math.round((strawAt(stays, doy) + (own - 0.5) * 0.4) * 2)));
}
