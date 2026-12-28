// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where wild things find what they need: ground of a sort, or the open ground round a sort of building. And
// how much of it there is, for a flock wants a piece of the valley to itself.
import type { Building, BuildingId, MapState } from '../../core/types';
import type { Being } from '../being';
import { G } from '../land';
import type { Spot, What, Wish } from '../places';
import { type Dice, scatter } from '../scatter';
import type { Town } from '../town';
import type { WayOf } from '../ways';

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
  const { reach, roam = 0.4, least = 0, room, by, afoot = false } = wish;
  let best: Spot | null = null;
  let lowest = Number.POSITIVE_INFINITY;
  for (const b of town.buildings(ground.slice(1) as BuildingId)) {
    if (b.built < 1) continue;
    const mx = b.x + b.w / 2;
    const my = b.y + b.h / 2;
    const straight = Math.hypot(mx - x, my - y);
    if (straight > reach || straight < least) continue;
    const luck = roam * reach * dice.roll();
    if (straight * (1 - roam) + luck >= lowest) continue;
    const spot = town.places.near('open', mx, my, dice, {
      reach: Math.max(b.w, b.h) / 2 + BESIDE,
      roam: 0.6,
      room,
      by,
    });
    if (!spot) continue;
    let far = straight;
    if (afoot && by) {
      town.ways.around(by, x, y, reach);
      far = town.ways.afoot(town.land.tile(spot.x, spot.y));
    }
    const value = far * (1 - roam) + luck;
    if (far > reach || value >= lowest) continue;
    lowest = value;
    best = spot;
  }
  return best;
}

/** A place at the foot of a wall. */
export interface WallSpot extends Spot {
  /** The exact direction of the wall there, for whoever runs along it. */
  readonly along: number;
  /** Where the open ground lies for somebody who looks along the wall: 1 to its right, -1 to its left. */
  readonly open: number;
}

/**
 * Dry, open places at the foot of the wall to both sides of a door, the best one first and back to the wall:
 * there lie the dog and the cat of the house. They look along the wall, but not as if set out with a ruler.
 */
export function atTheWall(town: Town, b: Building, by: WayOf): WallSpot[] {
  const door = town.places.door(b);
  const [ox, oy] = [Math.cos(door.face), Math.sin(door.face)];
  const first = scatter(b.id, 52, town.seed) < 0.5 ? 1 : -1;
  const out: WallSpot[] = [];
  for (const far of [0.5, 0.8, 1.1]) {
    for (const side of [first, -first]) {
      const x = door.outX - oy * side * far;
      const y = door.outY + ox * side * far;
      if (!town.ways.open(by, x, y) || !town.dry(x, y)) continue;
      // As far back as there is ground.
      let back = 0;
      while (back < 0.6 && town.land.groundAt(x + ox * (back + 0.12), y + oy * (back + 0.12)) !== G.Closed)
        back += 0.04;
      if (back >= 0.6) back = 0;
      const along = door.face + (Math.PI / 2) * side;
      const askew = (scatter(b.id, 53 + out.length, town.seed) - 0.5) * 0.7;
      out.push({ x: x + ox * back, y: y + oy * back, face: along + askew, along, open: side });
    }
  }
  return out;
}

/** Such a place for somebody who sleeps flat on its side: turned so that its back is at the wall and its legs have room. */
export function backToTheWall(me: Being, { x, y, face, open }: WallSpot): Spot {
  const legs = me.mirrored ? 1 : -1;
  return { x, y, face: legs === open ? face : face + Math.PI };
}

interface Counted {
  rev: number;
  /** When it was counted, by the town's own time. */
  at: number;
  tiles: number;
}

/** Seconds for which a count stands although the days change the land: no flock comes or goes for a few tiles. */
const STANDS = 8;

/** Counts the ground of a town, each sort only when somebody asks, and again after some time if the land has changed. */
class Census {
  private readonly known = new Map<string, Counted>();
  private map: MapState | null = null;

  constructor(private readonly town: Town) {}

  tiles(ground: Ground, quiet: number, close: number): number {
    const { town } = this;
    if (ground.startsWith('@')) {
      let n = 0;
      for (const b of town.buildings(ground.slice(1) as BuildingId)) if (b.built >= 1) n++;
      return n * ROUND_A_BUILDING;
    }
    // The same town may have been opened anew, on other land.
    if (this.map !== town.land.map) this.known.clear();
    this.map = town.land.map;
    const key = `${ground}/${quiet}/${close}`;
    const known = this.known.get(key);
    if (known && (known.rev === town.land.rev || town.seconds < known.at + STANDS)) return known.tiles;
    const { land, places } = town;
    let tiles = 0;
    for (let i = 0; i < land.quiet.length; i += SAMPLE) {
      const q = land.quiet[i];
      if (q >= quiet && q <= close && places.fits(ground as What, i)) tiles += SAMPLE;
    }
    this.known.set(key, { rev: town.land.rev, at: town.seconds, tiles });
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
