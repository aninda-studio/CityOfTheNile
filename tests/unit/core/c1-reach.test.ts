// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { needMet, updateHousing } from '../../../src/core/housing';
import { generateMap } from '../../../src/core/mapgen';
import {
  ensureCache,
  inReach,
  maxReachRadius,
  reachFactor,
  reachOfBuilding,
  reachOfTile,
  UNREACHED,
} from '../../../src/core/pathing';
import { tileView } from '../../../src/core/selectors';
import {
  type Building,
  Feature,
  type MapState,
  REACH_IDS,
  type ReachId,
  Terrain,
} from '../../../src/core/types';
import {
  addBuilding,
  addHome,
  bestTime,
  coveredLand,
  FULL_VALLEY,
  flatMap,
  floodUntil,
  type Land,
  land,
  riverPlain,
  sandWithRiver,
  scriptedFlood,
  setFeature,
  setGround,
  setRiver,
  startFlood,
  touch,
} from './helpers';

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

/** Dry open sand with no river: nothing but what a test builds. */
function openSand(w = 40, h = 16): Land {
  return land(flatMap(w, h, 30, Terrain.Sand));
}

/** The field value at a tile, after bringing the cache up to date. */
function value(l: Land, x: number, y: number, id: ReachId = 'store'): number {
  ensureCache(l.s, l.ctx);
  return reachOfTile(l.s, l.ctx, at(l.s.map, x, y), id);
}

describe('walking costs', () => {
  it('counts two for each tile of open ground from the door of a store', () => {
    const l = openSand();
    addBuilding(l, 'granary', 5, 5); // covers 5..7 by 5..7
    expect(value(l, 8, 6)).toBe(0);
    expect(value(l, 4, 5)).toBe(0);
    expect(value(l, 6, 4)).toBe(0);
    expect(value(l, 9, 6)).toBe(K.costGround);
    expect(value(l, 20, 6)).toBe(12 * K.costGround);
    // Moves are along rows and columns only, so a corner is two steps from the nearest door tile.
    expect(value(l, 8, 4)).toBe(K.costGround);
    expect(value(l, 9, 3)).toBe(3 * K.costGround);
    // The tiles under the building itself cannot be stood on.
    expect(value(l, 6, 6)).toBe(UNREACHED);
  });

  it('makes a road half as dear as open ground', () => {
    const l = openSand();
    addBuilding(l, 'granary', 5, 5);
    const without = value(l, 30, 6);
    setFeature(l.s.map, 9, 6, 30, 6, Feature.Road);
    const along = value(l, 30, 6);
    expect(without).toBe(22 * K.costGround);
    expect(along).toBe(22 * K.costRoad);
    // A road is worth a detour: two rows up, a tile is reached by road and then across open ground.
    expect(value(l, 30, 4)).toBe(22 * K.costRoad + 2 * K.costGround);
  });

  it('makes marsh dearer than ground and flooded ground dearer still', () => {
    const l = openSand(30, 3);
    const map = l.s.map;
    addBuilding(l, 'granary', 0, 0);
    setGround(map, 5, 0, 6, 2, 30, Terrain.Marsh);
    expect(value(l, 4, 1)).toBe(K.costGround);
    expect(value(l, 5, 1)).toBe(K.costGround + K.costMarsh);
    expect(value(l, 7, 1)).toBe(2 * K.costGround + 2 * K.costMarsh);
    // Water on the ground: three times the cost, for marsh, sand and roads alike.
    setFeature(map, 9, 0, 9, 2, Feature.Road);
    const before = value(l, 12, 1);
    for (const x of [5, 8, 9]) for (let y = 0; y < 3; y++) map.water[at(map, x, y)] = 1;
    map.waterRev += 1;
    const factor = K.costFloodedFactor - 1;
    expect(value(l, 12, 1)).toBe(before + factor * (K.costMarsh + K.costGround + K.costRoad));
  });

  it('treats the top of a sound dike as a dry road, and a breached one as ground', () => {
    const l = openSand(30, 1);
    const map = l.s.map;
    addBuilding(l, 'granary', 0, 0, { w: 1, h: 1 }); // door tile at (1, 0)
    setFeature(map, 2, 0, 11, 0, Feature.Dike);
    expect(value(l, 11, 0)).toBe(10 * K.costRoad);
    // Flood water does not slow people on a dike.
    for (let x = 2; x <= 11; x++) map.water[x] = 1;
    map.waterRev += 1;
    expect(value(l, 11, 0)).toBe(10 * K.costRoad);
    map.water.fill(0);
    map.waterRev += 1;
    map.dikeHp[5] = 0;
    touch(map);
    expect(value(l, 11, 0)).toBe(9 * K.costRoad + K.costGround);
  });
});

describe('a flood channel between a home and its physician', () => {
  // The cause of the weeks each year in which homes lost a physician or a court (balance notes,
  // finding 8), found by play and pinned here: the old channels fill before anything else, and a
  // flooded reed bed costs twelve steps a tile where a flooded road costs three.
  function acrossTheChannel(): { l: Land; home: Building; near: () => boolean; cost: () => number } {
    const l = openSand(24, 14);
    addBuilding(l, 'physician', 10, 0);
    // The channel: two rows of reeds from one side of the map to the other.
    setGround(l.s.map, 0, 5, 23, 6, 30, Terrain.Marsh);
    const home = addHome(l, 10, 10);
    const cost = (): number => {
      ensureCache(l.s, l.ctx);
      return reachOfBuilding(l.s, l.ctx, home, 'physician');
    };
    return { l, home, near: () => inReach(l.ctx, 'physician', cost()), cost };
  }

  function fillChannel(l: Land): void {
    for (let x = 0; x < l.s.map.w; x++) for (const y of [5, 6]) l.s.map.water[at(l.s.map, x, y)] = 1;
    l.s.map.waterRev += 1;
  }

  it('is crossed on foot while it is dry, and cuts the home off while it carries water', () => {
    const { l, near, cost } = acrossTheChannel();
    const dry = cost();
    expect(near()).toBe(true);
    fillChannel(l);
    // Two tiles of flooded reeds put the walk beyond what anybody goes for a physician.
    const flooded = dry + 2 * K.costMarsh * (K.costFloodedFactor - 1);
    expect(flooded).toBeGreaterThan(maxReachRadius(l.ctx.content, 'physician') * 2);
    expect(cost()).toBe(UNREACHED);
    expect(near()).toBe(false);
    // The water goes, and the physician is in reach again: nothing was wrong with the physician.
    l.s.map.water.fill(0);
    l.s.map.waterRev += 1;
    expect(near()).toBe(true);
  });

  it('is no bar where a road has been laid across it', () => {
    const { l, near, cost } = acrossTheChannel();
    const dry = cost();
    setFeature(l.s.map, 10, 5, 10, 6, Feature.Road);
    // Dry, the road saves three steps a tile of reeds; flooded, it costs three a tile, not twelve.
    expect(cost()).toBe(dry - 2 * (K.costMarsh - K.costRoad));
    fillChannel(l);
    expect(cost()).toBe(dry - 2 * K.costMarsh + 2 * K.costRoad * K.costFloodedFactor);
    expect(near()).toBe(true);
  });
});

describe('what stands in the way', () => {
  it('sends people round buildings', () => {
    const l = openSand(30, 9);
    addBuilding(l, 'granary', 2, 3); // door tile on the east side at (5, 4)
    const open = value(l, 12, 4);
    expect(open).toBe(7 * K.costGround);
    // A wall of homes across the way, with a gap at the north end only.
    for (let y = 1; y < 9; y += 2) addHome(l, 8, y);
    // Three steps north to the gap, seven east along the top row and past the wall, four back south.
    expect(value(l, 12, 4)).toBe(14 * K.costGround);
    expect(value(l, 8, 4)).toBe(UNREACHED);
  });

  it('cuts off what is walled in completely', () => {
    const l = openSand(30, 8);
    addBuilding(l, 'granary', 2, 3);
    for (let y = 0; y < 8; y += 2) addHome(l, 8, y);
    const far = addHome(l, 14, 3);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, far, 'store')).toBe(UNREACHED);
    expect(reachFactor(reachOfBuilding(l.s, l.ctx, far, 'store'))).toBe(K.storeNone);
    expect(inReach(l.ctx, 'store', UNREACHED)).toBe(false);
  });

  it('does not let people walk on the river', () => {
    const l = land(sandWithRiver(30, 8, 14, 15));
    addBuilding(l, 'granary', 8, 3);
    expect(value(l, 13, 4)).toBe(2 * K.costGround);
    expect(value(l, 14, 4)).toBe(UNREACHED);
    expect(value(l, 16, 4)).toBe(UNREACHED);
  });

  it('gives a building the least value among the tiles round it', () => {
    const l = openSand();
    addBuilding(l, 'granary', 5, 5);
    const home = addHome(l, 12, 5); // nearest door tile is (11, 5) or (11, 6)
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(3 * K.costGround);
    // The store's own distance to a store is nothing.
    expect(reachOfBuilding(l.s, l.ctx, l.s.buildings[0], 'store')).toBe(0);
    // A building in the corner of the map has fewer tiles round it, and still works.
    const corner = addHome(l, 0, 0);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, corner, 'store')).toBe(value(l, 2, 1));
  });
});

describe('ferries and docks', () => {
  /** A river through columns 14 and 15, a granary on the west bank and a home on the east. */
  function twoBanks(): { l: Land; home: Building } {
    const l = land(sandWithRiver(30, 12, 14, 15));
    addBuilding(l, 'granary', 8, 4); // door tile on the east side at (11, 5)
    const home = addHome(l, 20, 5); // door tile on the west side at (19, 5)
    return { l, home };
  }

  it('link the two banks for a fixed cost', () => {
    const { l, home } = twoBanks();
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(UNREACHED);
    addBuilding(l, 'ferry', 13, 4); // 1 by 2: landing at (12, 5)
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(UNREACHED);
    addBuilding(l, 'ferry', 16, 4); // landing at (17, 5)
    ensureCache(l.s, l.ctx);
    // One step to the west landing, the crossing, two steps from the east landing to the door.
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(K.costGround + K.ferryCost + 2 * K.costGround);
    expect(value(l, 17, 5)).toBe(K.costGround + K.ferryCost);
  });

  it('need not be staffed, but must be finished', () => {
    const { l, home } = twoBanks();
    addBuilding(l, 'ferry', 13, 4, { active: false, staff: 0 });
    const far = addBuilding(l, 'ferry', 16, 4, { built: 0.5, active: false });
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(UNREACHED);
    // Finishing a building bumps the map revision, as the construction step does.
    far.built = 1;
    touch(l.s.map);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(3 * K.costGround + K.ferryCost);
  });

  it('link a dock with a ferry, and every landing with every other', () => {
    const { l, home } = twoBanks();
    addBuilding(l, 'dock', 11, 8, { active: false }); // 3 by 2 on the west bank, not a working store
    addBuilding(l, 'ferry', 16, 4);
    const north = addHome(l, 20, 0);
    addBuilding(l, 'ferry', 16, 0);
    ensureCache(l.s, l.ctx);
    const viaDock = reachOfBuilding(l.s, l.ctx, home, 'store');
    expect(viaDock).toBeLessThan(UNREACHED);
    // The dock's nearest landing is (11, 7), two steps south of the granary's door tile (11, 6).
    expect(viaDock).toBe(K.costGround + K.ferryCost + 2 * K.costGround);
    expect(reachOfBuilding(l.s, l.ctx, north, 'store')).toBeLessThan(UNREACHED);
    // A crossing is never free: a home on the store's own bank is not brought nearer by it.
    const same = addHome(l, 2, 5);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, same, 'store')).toBe(3 * K.costGround);
  });
});

describe('sources and their reach', () => {
  it('counts only working buildings as sources', () => {
    const l = openSand();
    const granary = addBuilding(l, 'granary', 5, 5);
    const home = addHome(l, 12, 5);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'granary')).toBeLessThan(UNREACHED);
    granary.active = false;
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'granary')).toBe(UNREACHED);
    expect(reachOfBuilding(l.s, l.ctx, home, 'store')).toBe(UNREACHED);
  });

  it('feeds each kind of reach from the buildings that list it', () => {
    const l = openSand();
    addBuilding(l, 'townCentre', 5, 5);
    addBuilding(l, 'shrine', 20, 5);
    const home = addHome(l, 10, 5);
    ensureCache(l.s, l.ctx);
    const reached = REACH_IDS.filter((id) => inReach(l.ctx, id, reachOfBuilding(l.s, l.ctx, home, id)));
    expect(reached).toEqual(['store', 'granary', 'market', 'shrine']);
  });

  it('knows the widest radius of each kind', () => {
    const l = openSand();
    const defs = l.ctx.content.buildings;
    for (const id of REACH_IDS) {
      let widest = id === 'water' ? K.waterReach : 0;
      for (const def of Object.values(defs)) {
        for (const r of def.reach ?? []) if (r.id === id) widest = Math.max(widest, r.radius);
      }
      expect(maxReachRadius(l.ctx.content, id)).toBe(widest);
      expect(inReach(l.ctx, id, widest * 2)).toBe(true);
      expect(inReach(l.ctx, id, widest * 2 + 1)).toBe(false);
    }
  });

  it('reaches as far as the radius of the source, whatever the widest radius of its kind', () => {
    const l = openSand(80, 3);
    const radiusOf = (type: 'shrine' | 'temple'): number =>
      l.ctx.content.buildings[type].reach?.find((r) => r.id === 'shrine')?.radius ?? 0;
    const small = radiusOf('shrine');
    const wide = radiusOf('temple');
    expect(wide).toBeGreaterThan(small);
    const shrine = addBuilding(l, 'shrine', 0, 0, { w: 1, h: 1 }); // door tile at (1, 0)
    // The door tile of the source counts as distance 0, so `radius` steps on from it are within reach.
    expect(inReach(l.ctx, 'shrine', value(l, 1 + small, 0, 'shrine'))).toBe(true);
    expect(inReach(l.ctx, 'shrine', value(l, 2 + small, 0, 'shrine'))).toBe(false);
    // A road doubles the number of tiles covered.
    setFeature(l.s.map, 2, 0, 79, 0, Feature.Road);
    expect(inReach(l.ctx, 'shrine', value(l, 1 + small * 2, 0, 'shrine'))).toBe(true);
    expect(inReach(l.ctx, 'shrine', value(l, 2 + small * 2, 0, 'shrine'))).toBe(false);
    // A temple serves as a shrine over its own, wider radius.
    setFeature(l.s.map, 2, 0, 79, 0, Feature.None);
    shrine.active = false;
    addBuilding(l, 'temple', 0, 1, { w: 1, h: 1 });
    expect(inReach(l.ctx, 'shrine', value(l, 1 + wide, 1, 'shrine'))).toBe(true);
    expect(inReach(l.ctx, 'shrine', value(l, 2 + wide, 1, 'shrine'))).toBe(false);
  });

  it('measures the plain distance to a store, however far', () => {
    const l = openSand(80, 3);
    addBuilding(l, 'granary', 0, 0);
    expect(value(l, 70, 1)).toBe(67 * K.costGround);
    expect(inReach(l.ctx, 'store', value(l, 3 + maxReachRadius(l.ctx.content, 'store'), 1))).toBe(true);
    expect(inReach(l.ctx, 'store', value(l, 4 + maxReachRadius(l.ctx.content, 'store'), 1))).toBe(false);
  });
});

describe('water', () => {
  it('is within reach of the river bank up to the walking distance for water', () => {
    const l = land(sandWithRiver(40, 6, 0, 1));
    expect(value(l, 2, 3, 'water')).toBe(0);
    expect(value(l, 2 + K.waterReach, 3, 'water')).toBe(K.waterReach * K.costGround);
    const near = addHome(l, 3 + K.waterReach, 2); // its west door tiles are 10 steps from the bank
    const far = addHome(l, 5 + K.waterReach, 4);
    ensureCache(l.s, l.ctx);
    expect(inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, near, 'water'))).toBe(true);
    expect(inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, far, 'water'))).toBe(false);
  });

  it('comes from a well where the river is too far', () => {
    const l = land(sandWithRiver(40, 6, 0, 1));
    const home = addHome(l, 30, 2);
    ensureCache(l.s, l.ctx);
    expect(inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, home, 'water'))).toBe(false);
    const well = addBuilding(l, 'well', 26, 2);
    ensureCache(l.s, l.ctx);
    expect(reachOfBuilding(l.s, l.ctx, home, 'water')).toBe(2 * K.costGround);
    expect(inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, home, 'water'))).toBe(true);
    // An unfinished well gives nothing.
    well.active = false;
    well.built = 0.5;
    ensureCache(l.s, l.ctx);
    expect(inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, home, 'water'))).toBe(false);
  });

  /**
   * High dry ground (19 cubits) beside the river, with a home 24 tiles inland: too far to walk to the
   * bank for water. A canal, finished or not, runs from the river to within a step of its door.
   */
  function homeByCanal(finished: boolean): { l: Land; home: Building; canalEnd: number } {
    const map = riverPlain(40, 7, 19);
    if (finished) setFeature(map, 1, 3, 22, 3, Feature.Canal);
    else for (let x = 1; x <= 22; x++) map.plan[at(map, x, 3)] = Feature.Canal;
    const l = land(map, scriptedFlood(16, 16));
    const home = addHome(l, 24, 3);
    return { l, home, canalEnd: at(map, 22, 3) };
  }
  const hasWater = (l: Land, home: Building): boolean => {
    ensureCache(l.s, l.ctx);
    return inReach(l.ctx, 'water', reachOfBuilding(l.s, l.ctx, home, 'water'));
  };

  it('comes from a canal only while the canal carries water', () => {
    const { l, home, canalEnd } = homeByCanal(true);
    const map = l.s.map;
    // Low river: the canal's bed (13 cubits) is dry, and so is the home.
    startFlood(l, 16);
    expect(map.water[canalEnd]).toBe(0);
    expect(hasWater(l, home)).toBe(false);
    expect(tileView(l.s, l.ctx, 23, 3)?.waterInReach).toBe(false);
    // The flood fills the canal though the ground beside it stays dry: now there is water at the door.
    floodUntil(l, K.riseEnd);
    expect(map.water[canalEnd]).toBe(1);
    expect(map.water[at(map, 23, 3)]).toBe(0);
    expect(hasWater(l, home)).toBe(true);
    expect(reachOfBuilding(l.s, l.ctx, home, 'water')).toBe(0);
    expect(tileView(l.s, l.ctx, 23, 3)?.waterInReach).toBe(true);
    // The household's own count agrees: the need is met in the flood and not after it.
    updateHousing(l.s, l.ctx);
    expect(needMet(home, 'water')).toBe(true);
    // The river falls, the canal runs dry, and the home is without water until the next flood.
    floodUntil(l, K.fallEnd + 1);
    expect(map.water[canalEnd]).toBe(0);
    expect(hasWater(l, home)).toBe(false);
    updateHousing(l.s, l.ctx);
    expect(needMet(home, 'water')).toBe(false);
    // A well does for the dry months what the canal cannot.
    addBuilding(l, 'well', 27, 3);
    expect(hasWater(l, home)).toBe(true);
  });

  it('does not come from a canal that is still being dug, even in the flood', () => {
    const { l, home, canalEnd } = homeByCanal(false);
    startFlood(l, 16, K.riseEnd);
    expect(l.s.map.water[canalEnd]).toBe(0);
    expect(hasWater(l, home)).toBe(false);
  });

  it('comes from the flood itself while the water stands beside the home', () => {
    // A plain at 12 cubits with a mound of 20, 24 tiles from the river: the home stands on the mound.
    const map = riverPlain(40, 8, 12);
    setGround(map, 23, 2, 27, 6, 20);
    const l = land(map, scriptedFlood(16, 16));
    const home = addHome(l, 24, 3);
    startFlood(l, 16);
    expect(hasWater(l, home)).toBe(false);
    floodUntil(l, K.riseEnd);
    // The home is dry and the water laps at the foot of its mound, two steps from the door.
    expect(map.water[at(map, 24, 3)]).toBe(0);
    expect(map.water[at(map, 22, 3)]).toBe(1);
    expect(hasWater(l, home)).toBe(true);
    updateHousing(l.s, l.ctx);
    expect(needMet(home, 'water')).toBe(true);
    floodUntil(l, K.fallEnd + 1);
    expect(coveredLand(map)).toBe(0);
    expect(hasWater(l, home)).toBe(false);
  });

  it('is not carried across the river by the bank alone', () => {
    // Both banks are sources, so both sides have water; the far desert does not.
    const l = land(sandWithRiver(40, 4, 10, 12));
    expect(value(l, 9, 1, 'water')).toBe(0);
    expect(value(l, 13, 1, 'water')).toBe(0);
    expect(value(l, 13 + K.waterReach + 1, 1, 'water')).toBe(UNREACHED);
  });
});

describe('the store distance factor', () => {
  it('is full near a store, falls in a straight line, then stays low', () => {
    expect(reachFactor(0)).toBe(1);
    expect(reachFactor(K.storeNear * 2)).toBe(1);
    expect(reachFactor(K.storeFar * 2)).toBeCloseTo(K.storeFarFactor, 12);
    expect(reachFactor(K.storeFar * 2 + 50)).toBe(K.storeFarFactor);
    expect(reachFactor(UNREACHED - 1)).toBe(K.storeFarFactor);
    expect(reachFactor(UNREACHED)).toBe(K.storeNone);
    const middle = K.storeNear + K.storeFar;
    expect(reachFactor(middle)).toBeCloseTo((1 + K.storeFarFactor) / 2, 12);
    let last = 1;
    for (let dist = 0; dist <= K.storeFar * 2 + 10; dist++) {
      const f = reachFactor(dist);
      expect(f).toBeLessThanOrEqual(last);
      expect(f).toBeGreaterThanOrEqual(K.storeFarFactor);
      last = f;
    }
    // No store at all is worse than a store far away.
    expect(K.storeNone).toBeLessThan(K.storeFarFactor);
  });

  it('rewards a road to the store', () => {
    const l = openSand(60, 3);
    addBuilding(l, 'granary', 0, 0);
    const before = reachFactor(value(l, 40, 1));
    setFeature(l.s.map, 3, 1, 40, 1, Feature.Road);
    const after = reachFactor(value(l, 40, 1));
    expect(before).toBeLessThan(0.5);
    expect(after).toBeGreaterThan(0.8);
  });
});

describe('when the fields are rebuilt', () => {
  it('rebuilds only when the ground, the water or the working sources change', () => {
    const l = openSand();
    const granary = addBuilding(l, 'granary', 5, 5);
    const store = l.ctx.cache.reach.store;
    const probe = at(l.s.map, 20, 6);
    /** True if the next call to ensureCache works the fields out again. */
    const rebuilds = (): boolean => {
      store[probe] = 7777;
      ensureCache(l.s, l.ctx);
      return store[probe] !== 7777;
    };
    expect(rebuilds()).toBe(true);
    expect(rebuilds()).toBe(false);
    l.s.day += 5;
    expect(rebuilds()).toBe(false);
    expect(l.ctx.cache.day).toBe(0);

    touch(l.s.map);
    expect(rebuilds()).toBe(true);
    expect(l.ctx.cache.rev).toBe(l.s.map.rev);
    expect(l.ctx.cache.day).toBe(5);
    expect(rebuilds()).toBe(false);

    l.s.map.waterRev += 1;
    expect(rebuilds()).toBe(true);
    expect(l.ctx.cache.waterRev).toBe(l.s.map.waterRev);
    expect(rebuilds()).toBe(false);

    granary.active = false;
    expect(rebuilds()).toBe(true);
    expect(rebuilds()).toBe(false);
    granary.active = true;
    expect(rebuilds()).toBe(true);
    expect(store[probe]).toBe(12 * K.costGround);

    // Changes that cannot move a field leave it alone: a home is no source, and crops are no obstacle.
    const home = addHome(l, 30, 2);
    expect(rebuilds()).toBe(true);
    home.active = false;
    home.staff = 0;
    l.s.map.cropRev += 1;
    expect(rebuilds()).toBe(false);
  });

  it('gives every field the size of the map and leaves fields without sources empty', () => {
    const l = openSand(20, 10);
    addBuilding(l, 'granary', 5, 5);
    ensureCache(l.s, l.ctx);
    for (const id of REACH_IDS) expect(l.ctx.cache.reach[id]).toHaveLength(200);
    expect(l.ctx.cache.reach.temple.every((v) => v === UNREACHED)).toBe(true);
    expect(l.ctx.cache.reach.water.every((v) => v === UNREACHED)).toBe(true);
    expect(reachOfTile(l.s, l.ctx, -1, 'store')).toBe(UNREACHED);
    expect(reachOfTile(l.s, l.ctx, 200, 'store')).toBe(UNREACHED);
  });
});

// ---------------------------------------------------------------- against a slow and obvious reckoning

/** The cost of stepping onto each tile, as the design words it (0 = cannot be entered). */
function stepCosts(map: MapState): number[] {
  const costs: number[] = [];
  for (let i = 0; i < map.w * map.h; i++) {
    if (map.terrain[i] === Terrain.Water || map.bld[i] !== 0) {
      costs.push(0);
      continue;
    }
    const dike = map.feature[i] === Feature.Dike;
    let cost: number = map.terrain[i] === Terrain.Marsh ? K.costMarsh : K.costGround;
    if (map.feature[i] === Feature.Road || (dike && map.dikeHp[i] > 0)) cost = K.costRoad;
    if (map.water[i] === 1 && !dike) cost *= K.costFloodedFactor;
    costs.push(cost);
  }
  return costs;
}

function doorTiles(map: MapState, b: Building, costs: number[]): number[] {
  const tiles: number[] = [];
  for (let y = b.y - 1; y <= b.y + b.h; y++) {
    for (let x = b.x - 1; x <= b.x + b.w; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const besideX = (x === b.x - 1 || x === b.x + b.w) && y >= b.y && y < b.y + b.h;
      const besideY = (y === b.y - 1 || y === b.y + b.h) && x >= b.x && x < b.x + b.w;
      if ((besideX || besideY) && costs[y * map.w + x] > 0) tiles.push(y * map.w + x);
    }
  }
  return tiles;
}

/** Distances by relaxing every tile over and over until nothing changes. */
function slowField(l: Land, id: ReachId): number[] {
  const map = l.s.map;
  const costs = stepCosts(map);
  const widest = maxReachRadius(l.ctx.content, id);
  const dist = new Array<number>(map.w * map.h).fill(Number.POSITIVE_INFINITY);
  const landings: number[] = [];
  for (const b of l.s.buildings) {
    if ((b.type === 'dock' || b.type === 'ferry') && b.built >= 1) landings.push(...doorTiles(map, b, costs));
    const r = b.active ? l.ctx.content.buildings[b.type].reach?.find((x) => x.id === id) : undefined;
    if (!r) continue;
    const start = id === 'store' ? 0 : (widest - r.radius) * 2;
    for (const i of doorTiles(map, b, costs)) dist[i] = Math.min(dist[i], start);
  }
  if (id === 'water') {
    for (let i = 0; i < dist.length; i++) {
      if (costs[i] === 0) continue;
      const x = i % map.w;
      const around = [x > 0 ? i - 1 : -1, x < map.w - 1 ? i + 1 : -1, i - map.w, i + map.w];
      const wet = around.some(
        (j) => j >= 0 && j < dist.length && (map.terrain[j] === Terrain.Water || map.water[j] === 1),
      );
      if (wet) dist[i] = Math.min(dist[i], (widest - K.waterReach) * 2);
    }
  }
  for (let changed = true; changed; ) {
    changed = false;
    const offer = (j: number, d: number): void => {
      if (d < dist[j]) {
        dist[j] = d;
        changed = true;
      }
    };
    const nearestLanding = Math.min(Number.POSITIVE_INFINITY, ...landings.map((i) => dist[i]));
    for (const i of landings) offer(i, nearestLanding + K.ferryCost);
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] === Number.POSITIVE_INFINITY) continue;
      const x = i % map.w;
      if (x > 0 && costs[i - 1] > 0) offer(i - 1, dist[i] + costs[i - 1]);
      if (x < map.w - 1 && costs[i + 1] > 0) offer(i + 1, dist[i] + costs[i + 1]);
      if (i >= map.w && costs[i - map.w] > 0) offer(i - map.w, dist[i] + costs[i - map.w]);
      if (i < dist.length - map.w && costs[i + map.w] > 0) offer(i + map.w, dist[i] + costs[i + map.w]);
    }
  }
  const limit = id === 'store' ? UNREACHED - 1 : widest * 2;
  return dist.map((d) => (d <= limit ? d : UNREACHED));
}

describe('the fields against a slow and obvious reckoning', () => {
  const kinds = [
    'sand',
    'sand',
    'sand',
    'road',
    'marsh',
    'wetSand',
    'wetMarsh',
    'river',
    'dike',
    'canal',
  ] as const;
  const spot = fc.record({ x: fc.integer({ min: 0, max: 15 }), y: fc.integer({ min: 0, max: 11 }) });
  const world = fc.record({
    tiles: fc.array(fc.constantFrom(...kinds), { minLength: 16 * 12, maxLength: 16 * 12 }),
    sources: fc.array(fc.tuple(fc.constantFrom('granary', 'market', 'shrine', 'temple', 'well'), spot), {
      minLength: 1,
      maxLength: 5,
    }),
    crossings: fc.array(fc.tuple(fc.constantFrom('ferry', 'dock'), spot), { maxLength: 4 }),
    homes: fc.array(spot, { maxLength: 8 }),
  });

  /** Places a building if its footprint is on the map and free. */
  function tryAdd(l: Land, type: Parameters<typeof addBuilding>[1], x: number, y: number): void {
    const def = l.ctx.content.buildings[type];
    const map = l.s.map;
    if (x + def.w > map.w || y + def.h > map.h) return;
    for (let ty = y; ty < y + def.h; ty++)
      for (let tx = x; tx < x + def.w; tx++) if (map.bld[at(map, tx, ty)] !== 0) return;
    addBuilding(l, type, x, y);
  }

  it('agrees on every tile of every field', async () => {
    await fc.assert(
      fc.property(world, ({ tiles, sources, crossings, homes }) => {
        const map = flatMap(16, 12, 30, Terrain.Sand);
        tiles.forEach((kind, i) => {
          if (kind === 'river') map.terrain[i] = Terrain.Water;
          if (kind === 'marsh' || kind === 'wetMarsh') map.terrain[i] = Terrain.Marsh;
          if (kind === 'wetSand' || kind === 'wetMarsh' || kind === 'river') map.water[i] = 1;
          if (kind === 'road') map.feature[i] = Feature.Road;
          if (kind === 'canal') map.feature[i] = Feature.Canal;
          if (kind === 'dike') {
            map.feature[i] = Feature.Dike;
            map.dikeHp[i] = i % 3 === 0 ? 0 : 100;
            map.water[i] = i % 2;
          }
        });
        const l = land(map);
        for (const [type, at] of sources) tryAdd(l, type, at.x, at.y);
        for (const [type, at] of crossings) tryAdd(l, type, at.x, at.y);
        for (const at of homes) tryAdd(l, 'house', at.x, at.y);
        ensureCache(l.s, l.ctx);
        for (const id of ['store', 'granary', 'market', 'shrine', 'temple', 'water'] as const) {
          expect(Array.from(l.ctx.cache.reach[id])).toEqual(slowField(l, id));
        }
      }),
      { numRuns: 150 },
    );
  });
});

describe('speed', () => {
  it('rebuilds all eleven fields quickly on a full-size map', () => {
    const map = generateMap(FULL_VALLEY, 2026);
    const l = land(map);
    // A town of some two hundred buildings on the east bank's desert, with every kind of source.
    const sourceTypes = [
      'granary',
      'storehouse',
      'market',
      'well',
      'shrine',
      'court',
      'physician',
      'school',
    ] as const;
    let placed = 0;
    for (let y = 8; y < map.h - 8 && placed < 200; y += 4) {
      for (let x = 2; x < map.w - 5 && placed < 200; x += 5) {
        let free = true;
        for (let ty = y; ty < y + 3; ty++) {
          for (let tx = x; tx < x + 3; tx++) {
            const i = at(map, tx, ty);
            if (map.terrain[i] === Terrain.Water || map.terrain[i] === Terrain.Rock) free = false;
          }
        }
        if (!free) continue;
        addBuilding(l, placed % 3 === 0 ? sourceTypes[(placed / 3) % sourceTypes.length] : 'house', x, y);
        placed++;
      }
    }
    addBuilding(l, 'townCentre', 1, 1);
    addBuilding(l, 'temple', 1, 5);
    addBuilding(l, 'cemetery', 6, 1);
    addBuilding(l, 'guardPost', 10, 1);
    for (let x = 0; x < map.w; x++)
      for (let y = 10; y < map.h; y += 12)
        if (map.bld[at(map, x, y)] === 0) map.feature[at(map, x, y)] = Feature.Road;
    setRiver(map, 0, 0, 0, 0);
    expect(placed).toBeGreaterThan(150);
    ensureCache(l.s, l.ctx);
    for (const id of REACH_IDS) expect(l.ctx.cache.reach[id].some((v) => v !== UNREACHED)).toBe(true);
    const ms = bestTime(20, () => {
      touch(map);
      ensureCache(l.s, l.ctx);
    });
    const idle = bestTime(20, () => ensureCache(l.s, l.ctx));
    console.log(
      `reach on ${map.w} by ${map.h} with ${l.s.buildings.length} buildings: full rebuild of ${REACH_IDS.length} fields ` +
        `${ms.toFixed(3)} ms, check with nothing changed ${idle.toFixed(4)} ms`,
    );
    expect(ms).toBeLessThan(10);
  });
});
