// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where wild things find what they need: ground of a sort, or the open ground round a sort of building. And
// how much of it there is, for a flock wants a piece of the valley to itself.
import type { BuildingId } from '../../core/types';
import type { Spot, What, Wish } from '../places';
import type { Dice } from '../scatter';
import type { Town } from '../town';

/** Ground of a sort, or `@granary`: the open ground round such a building. */
export type Ground = What | `@${BuildingId}`;

/** Tiles that the surroundings of one building count for. */
const ROUND_A_BUILDING = 24;
/** Tiles round a footprint in which one is still "at" the building. */
const BESIDE = 2;
/** Every so-manieth tile is looked at: enough to say how much there is. */
const SAMPLE = 3;

/** A place on ground of a sort near a point, or null. For a building any of the sort will do, those near by first. */
export function groundNear(
  town: Town,
  ground: Ground,
  x: number,
  y: number,
  dice: Dice,
  wish: Wish,
): Spot | null {
  if (!ground.startsWith('@')) return town.places.near(ground as What, x, y, dice, wish);
  const { reach, roam = 0.4, least = 0, room, by } = wish;
  let best: Spot | null = null;
  let lowest = Number.POSITIVE_INFINITY;
  for (const b of town.buildings(ground.slice(1) as BuildingId)) {
    if (b.built < 1) continue;
    const mx = b.x + b.w / 2;
    const my = b.y + b.h / 2;
    const far = Math.hypot(mx - x, my - y);
    if (far > reach || far < least) continue;
    const value = far * (1 - roam) + roam * reach * dice.roll();
    if (value >= lowest) continue;
    const spot = town.places.near('open', mx, my, dice, {
      reach: Math.max(b.w, b.h) / 2 + BESIDE,
      roam: 0.6,
      room,
      by,
    });
    if (!spot) continue;
    lowest = value;
    best = spot;
  }
  return best;
}

interface Counted {
  rev: number;
  tiles: number;
}

/** Counts the ground of a town, each sort only when somebody asks and the land has changed. */
class Census {
  private readonly known = new Map<string, Counted>();

  constructor(private readonly town: Town) {}

  tiles(ground: Ground, quiet: number, close: number): number {
    const { town } = this;
    if (ground.startsWith('@')) {
      let n = 0;
      for (const b of town.buildings(ground.slice(1) as BuildingId)) if (b.built >= 1) n++;
      return n * ROUND_A_BUILDING;
    }
    const key = `${ground}/${quiet}/${close}`;
    const known = this.known.get(key);
    if (known?.rev === town.land.rev) return known.tiles;
    const { land, places } = town;
    let tiles = 0;
    for (let i = 0; i < land.quiet.length; i += SAMPLE) {
      const q = land.quiet[i];
      if (q >= quiet && q <= close && places.fits(ground as What, i)) tiles += SAMPLE;
    }
    this.known.set(key, { rev: town.land.rev, tiles });
    return tiles;
  }
}

const COUNTED = new WeakMap<Town, Census>();

/** Tiles of a sort of ground that are at least `quiet` and at most `close` tiles from buildings. */
export function tilesOf(town: Town, ground: Ground, quiet = 0, close = 99): number {
  let census = COUNTED.get(town);
  if (!census) {
    census = new Census(town);
    COUNTED.set(town, census);
  }
  return census.tiles(ground, quiet, close);
}
