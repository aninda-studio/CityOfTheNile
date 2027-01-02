// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways down to the river. For most of the year its bank stands some metres high, and whoever wants water, a boat or
// the other side has trodden a way down it: broad and straight at a landing, else narrow and slantwise along the bank,
// because nobody carries a full jar straight up it (docs/research/life/engineering.md, 5.3). The painter wears them into
// the bank (lines.ts), and the people go down by them for water (src/life/places.ts). Where homes and roads have theirs
// is a guess: no such path has been dug up.
import { type Building, type BuildingId, Feature, type MapState, Terrain } from '../../core/types';
import { WaterEdge } from './edge';

/** A point of a way down, in tiles, and half of the breadth of the way there. */
export interface WayPoint {
  readonly x: number;
  readonly y: number;
  readonly wide: number;
}

export interface Landing {
  /** Whose it is: the number of a building, or 0 for the end of a road. */
  readonly of: number;
  /** Whoever wants water goes down there. The others begin in somebody's yard. */
  readonly common: boolean;
  /** A flight of steps between two walls, and no trodden earth: the gauge of the river. */
  readonly stair: boolean;
  /** On the other side of the river: there the boat of that ferry lands. */
  readonly over: boolean;
  /** From the top of the bank down to the lowest water. */
  readonly way: readonly WayPoint[];
}

/** Half of the breadth of a trodden way, in tiles: room for a man with a jar and one who comes towards him. */
export const LANE = 0.18;

interface Shape {
  /** Half of its breadth at the top, as a share of half the side that looks at the river, and at the foot, in tiles. */
  readonly top: number;
  readonly foot: number;
  /** Tiles along the bank for each tile down it. */
  readonly slant: number;
  /** Tiles from the river's side of the footprint at which it begins. */
  readonly from: number;
}

/** At these places boats lie on the bank, or somebody has to do with the water all day. */
const PLACES: Partial<Record<BuildingId, Shape>> = {
  dock: { top: 0.8, foot: 0.6, slant: 0, from: 0.5 },
  ferry: { top: 0.55, foot: 0.4, slant: 0.4, from: 0.3 },
  fishery: { top: 0.34, foot: 0.26, slant: 0.8, from: 0.2 },
  nilometer: { top: 0.4, foot: 0.2, slant: 0, from: 0.75 },
};

/** Tiles from the river within which a home sends down for water. */
const HOMES = 9;
/** Tiles between one common way down and the next, and between it and that of a landing or a fishery. */
const APART = 6;
const BESIDE = 3;
const ROADS_APART = 4;
const SLANT = 3;
/** Rows up and down the river from a ferry in which its boat may find a landing on the other bank. */
const OPPOSITE = 9;

/** Tiles from the line of the bank at which the way begins to go down, and at which it lies under the lowest water. */
const LIP = -0.12;
const FOOT = 0.36;
/** Tiles between two points of a way, and how many it has at most. */
const STRIDE = 0.15;
const MOST = 30;
/** The bank is looked at so far round a point to tell which way is down: farther than its scallops are deep. */
const ROUND = 0.32;

/** The four sides of a tile: west, east, north, south. */
const SIDES = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export function landingsOf(map: MapState, buildings: readonly Building[]): readonly Landing[] {
  const edge = new WaterEdge(map);
  const { w, h, terrain, feature, crop, bld } = map;
  const list: Landing[] = [];
  const inMap = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h;
  const isRiver = (x: number, y: number): boolean => inMap(x, y) && terrain[y * w + x] === Terrain.Water;
  const isRoad = (x: number, y: number): boolean => inMap(x, y) && feature[y * w + x] === Feature.Road;
  /** The side of a tile on which the river lies, as an index into SIDES; -1 where there is none. */
  const riverBeside = (x: number, y: number): number =>
    SIDES.findIndex(([dx, dy]) => isRiver(x + dx, y + dy));
  /** Whether a common way down begins within so many tiles of a point, or another right beside it. */
  const hasOne = (x: number, y: number, within: number): boolean =>
    list.some(({ common, way: [top] }) => Math.hypot(top.x - x, top.y - y) < (common ? within : BESIDE));
  /** Along which side of the bank there is more room: 1 to the right of whoever looks at the river, -1 to the left. */
  const freer = (x: number, y: number, side: number): number => {
    const [dx, dy] = SIDES[side];
    let right = 0;
    for (let k = 1; k <= 3; k++) {
      for (const turn of [-1, 1]) {
        const [px, py] = [Math.floor(x - dy * k * turn), Math.floor(y + dx * k * turn)];
        const i = py * w + px;
        const taken =
          !inMap(px, py) ||
          bld[i] !== 0 ||
          feature[i] === Feature.Canal ||
          feature[i] === Feature.Dike ||
          terrain[i] === Terrain.Marsh;
        if (taken) right -= turn * (4 - k);
      }
    }
    // Where it is all the same, not all of them the same way.
    return right !== 0 ? Math.sign(right) : (Math.floor(x) + Math.floor(y) * 3) % 2 === 0 ? 1 : -1;
  };

  /** Follows the bank down from a point, `slant` tiles along it for each tile down where it is steep. */
  const down = (
    of: number,
    common: boolean,
    start: readonly WayPoint[],
    side: number,
    foot: number,
    slant: number,
    over = false,
  ): void => {
    const way = [...start];
    const from = way[way.length - 1] as WayPoint;
    const turn = slant > 0 ? freer(from.x, from.y, side) : 0;
    let { x, y } = from;
    let [dx, dy]: readonly [number, number] = SIDES[side];
    for (let k = 0; k < MOST; k++) {
      const out = edge.out(x, y);
      if (out > FOOT) break;
      const gx = (edge.out(x + ROUND, y) - edge.out(x - ROUND, y)) / (2 * ROUND);
      const gy = (edge.out(x, y + ROUND) - edge.out(x, y - ROUND)) / (2 * ROUND);
      const steep = Math.hypot(gx, gy);
      if (steep > 0.05 && out > LIP - 0.3) {
        // On a flat shelf of sand they go straight to the water, for there is nothing to climb.
        const along = out > LIP ? turn * slant * Math.min(1, steep) : 0;
        const nx = (gx - gy * along) / steep;
        const ny = (gy + gx * along) / steep;
        const long = Math.hypot(nx, ny);
        dx = dx * 0.5 + (nx / long) * 0.5;
        dy = dy * 0.5 + (ny / long) * 0.5;
      }
      const long = Math.hypot(dx, dy) || 1;
      x += (dx / long) * STRIDE;
      y += (dy / long) * STRIDE;
      if (!inMap(Math.floor(x), Math.floor(y))) break;
      const t = Math.max(0, Math.min(1, (out - LIP) / (FOOT - LIP)));
      way.push({ x, y, wide: from.wide + (foot - from.wide) * t });
    }
    list.push({ of, common, stair: false, over, way });
  };

  /** The way up the other bank for those whom a ferry brings over: right opposite, or as near to that as there is room. */
  const across = (b: Building, { x: fx, y: fy }: WayPoint): void => {
    const { slant, foot } = PLACES.ferry as Shape;
    // The middle of the river in the row looked at last, down the river and up it.
    const middles = [Math.floor(fx), Math.floor(fx)];
    for (let k = 0; k <= OPPOSITE * 2; k++) {
      const y = Math.floor(fy) + (k % 2 === 0 ? -k / 2 : (k + 1) / 2);
      const from = [0, 1, -1, 2, -2, 3, -3].map((d) => middles[k % 2] + d).find((x) => isRiver(x, y));
      if (from === undefined) continue;
      let [west, east] = [from, from];
      while (isRiver(west, y)) west--;
      while (isRiver(east, y)) east++;
      const middle = Math.floor((west + east) / 2);
      if (k === 0) middles.fill(middle);
      else middles[k % 2] = middle;
      const away = b.x + b.w / 2 < (west + east + 1) / 2 ? 1 : -1;
      const x = away > 0 ? east : west;
      const i = y * w + x;
      if (!inMap(x, y) || bld[i] !== 0 || crop[i] !== 0) continue;
      if (terrain[i] !== Terrain.Soil && terrain[i] !== Terrain.Sand) continue;
      if (feature[i] !== Feature.None && !isRoad(x, y)) continue;
      if (list.some(({ way: [top] }) => Math.hypot(top.x - x - 0.5, top.y - y - 0.5) < BESIDE)) continue;
      const start = [
        { x: x + 0.5 + away * 0.45, y: y + 0.5, wide: LANE - 0.34 },
        { x: x + 0.5, y: y + 0.5, wide: LANE },
      ];
      // At the end of a road people come for water as well, and draw it beside the boat.
      down(b.id, isRoad(x, y), start, away > 0 ? 0 : 1, foot, slant, true);
      return;
    }
  };

  for (const b of buildings) {
    const shape = PLACES[b.type];
    if (!shape || b.built < 1) continue;
    // The side with most of the river against it.
    let [side, most] = [-1, 0];
    SIDES.forEach(([dx, dy], k) => {
      let wet = 0;
      for (let j = 0; j < (dx === 0 ? b.w : b.h); j++) {
        const x = dx === 0 ? b.x + j : dx < 0 ? b.x - 1 : b.x + b.w;
        const y = dy === 0 ? b.y + j : dy < 0 ? b.y - 1 : b.y + b.h;
        if (isRiver(x, y)) wet++;
      }
      if (wet > most) [side, most] = [k, wet];
    });
    if (side < 0) continue;
    const [dx, dy] = SIDES[side];
    const wide = shape.top * (dx === 0 ? b.w : b.h) * 0.5;
    const x = b.x + b.w / 2 + dx * (b.w / 2 - shape.from);
    const y = b.y + b.h / 2 + dy * (b.h / 2 - shape.from);
    if (b.type === 'nilometer')
      list.push({ of: b.id, common: false, stair: true, over: false, way: flight(edge, x, y, dx, dy) });
    else down(b.id, false, [{ x, y, wide }], side, Math.min(wide, shape.foot), shape.slant);
    if (b.type === 'ferry') across(b, list[list.length - 1].way.slice(-1)[0]);
  }

  // A road that ends at the river leads somebody down to it.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isRoad(x, y)) continue;
      const side = riverBeside(x, y);
      if (side < 0) continue;
      const [dx, dy] = SIDES[side];
      const others = SIDES.filter(([ex, ey]) => isRoad(x + ex, y + ey)).length;
      if (!isRoad(x - dx, y - dy) && others > 1) continue;
      if (hasOne(x + 0.5, y + 0.5, ROADS_APART)) continue;
      down(0, true, [{ x: x + 0.5, y: y + 0.5, wide: LANE }], side, LANE, SLANT);
    }
  }

  // The oldest homes have trodden the first ways, and those who came later use them.
  for (const b of buildings) {
    if (b.type !== 'house' || b.built < 1) continue;
    const [mx, my] = [b.x + b.w / 2, b.y + b.h / 2];
    let [bx, by, near] = [-1, -1, HOMES];
    for (let y = Math.floor(my - HOMES); y <= my + HOMES; y++) {
      for (let x = Math.floor(mx - HOMES); x <= mx + HOMES; x++) {
        const far = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
        if (far >= near || !inMap(x, y)) continue;
        const side = SIDES[riverBeside(x, y)];
        // Not on the other bank: there the river lies between the home and the place.
        if (!side || (x + 0.5 - mx) * side[0] + (y + 0.5 - my) * side[1] < 0) continue;
        const i = y * w + x;
        const free = bld[i] === 0 && crop[i] === 0 && (feature[i] === Feature.None || isRoad(x, y));
        if (!free || (terrain[i] !== Terrain.Soil && terrain[i] !== Terrain.Sand)) continue;
        [bx, by, near] = [x, y, far];
      }
    }
    if (bx < 0 || hasOne(bx + 0.5, by + 0.5, APART)) continue;
    const side = riverBeside(bx, by);
    const [dx, dy] = SIDES[side];
    // On the open ground above nothing is seen of it yet: there everybody comes from another side.
    const behind = bld[(by - dy) * w + bx - dx] === 0 ? 0.8 : 0.45;
    const start = [
      { x: bx + 0.5 - dx * behind, y: by + 0.5 - dy * behind, wide: LANE - 0.34 },
      { x: bx + 0.5, y: by + 0.5, wide: LANE },
    ];
    down(b.id, true, start, side, LANE, SLANT);
  }
  return list;
}

/** Half of the breadth of the flight of steps between its walls: one goes up or down at a time. */
export const STAIR = 0.12;
/** So many flights of steps can be painted on one map; more gauges than this nobody has built yet. */
export const STAIRS = 4;

/** Steps are built: they run straight, at a right angle to the building, until they lie under the lowest water. */
function flight(edge: WaterEdge, x: number, y: number, dx: number, dy: number): WayPoint[] {
  let long = 0;
  while (long < MOST * STRIDE && edge.out(x + dx * long, y + dy * long) <= FOOT) long += STRIDE;
  return [
    { x, y, wide: STAIR },
    { x: x + dx * long, y: y + dy * long, wide: STAIR },
  ];
}

interface Kept {
  rev: number;
  buildings: readonly Building[];
  list: readonly Landing[];
}

const kept = new WeakMap<Uint8Array, Kept>();

/** The same, worked out once for every state of the map. */
export function theLandings(map: MapState, buildings: readonly Building[]): readonly Landing[] {
  const known = kept.get(map.terrain);
  if (known && known.rev === map.rev && known.buildings === buildings) return known.list;
  const list = landingsOf(map, buildings);
  kept.set(map.terrain, { rev: map.rev, buildings, list });
  return list;
}
