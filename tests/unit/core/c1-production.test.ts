// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import {
  addStock,
  DATE_GROVE_BEARS,
  madeFoodInStore,
  madeFoodRoom,
  madeFoodTotalRoom,
  monthlyChange,
  storeCapacity,
  storeRoom,
  storeUsed,
  takeStock,
  updateProduction,
} from '../../../src/core/economy';
import { productivity } from '../../../src/core/maat';
import { ensureCache, reachFactor, reachOfBuilding } from '../../../src/core/pathing';
import { type Building, Feature, Terrain } from '../../../src/core/types';
import { addBuilding, addHome, flatMap, type Land, land, setFeature } from './helpers';

const AKHET = 30;
const PERET = 150;
const SHEMU = 270;
const FIVE_DAYS = 362;

/** Dry sand with a storehouse and a granary in one corner, on a day in Peret unless told otherwise. */
function town(day = PERET): Land {
  const l = land(flatMap(80, 14, 30, Terrain.Sand));
  addBuilding(l, 'storehouse', 0, 0); // goods 300, bulk 600
  addBuilding(l, 'granary', 0, 4); // food 900
  l.s.day = day - 1;
  return l;
}

/** One day of stores and production, after bringing the reach fields up to date. */
function produce(l: Land): void {
  l.s.day += 1;
  ensureCache(l.s, l.ctx);
  updateProduction(l.s, l.ctx);
}

/** A workplace right beside the storehouse. */
function beside(l: Land, type: Building['type'], over: Partial<Building> = {}): Building {
  return addBuilding(l, type, 4, 0, over);
}

describe('stores: room', () => {
  it('adds up the room of finished granaries and storehouses by class', () => {
    const l = town();
    addBuilding(l, 'storehouse', 10, 0);
    addBuilding(l, 'granary', 10, 4, { built: 0.9 });
    addBuilding(l, 'townCentre', 20, 0); // food 200, goods 100, bulk 200
    addBuilding(l, 'dock', 30, 0); // bulk 300
    expect(storeCapacity(l.s, l.ctx)).toEqual({ food: 1100, goods: 700, bulk: 1700 });
    produce(l);
    expect(l.s.capacity).toEqual({ food: 1100, goods: 700, bulk: 1700 });
  });

  it('holds a quarter more food once the better granary is known', () => {
    const l = town();
    l.s.knowledge.known.push('granaryDesign');
    expect(storeCapacity(l.s, l.ctx)).toEqual({ food: 1125, goods: 300, bulk: 600 });
  });

  it('adds only what fits and says how much that was', () => {
    const l = town();
    produce(l);
    l.s.stock.reeds = 590;
    expect(storeRoom(l.s, l.ctx, 'bulk')).toBe(10);
    expect(addStock(l.s, l.ctx, 'wood', 25)).toBe(10);
    expect(l.s.stock.wood).toBe(10);
    expect(addStock(l.s, l.ctx, 'wood', 5)).toBe(0);
    expect(addStock(l.s, l.ctx, 'wood', -5)).toBe(0);
    expect(storeUsed(l.s, l.ctx, 'bulk')).toBe(600);
    // Bread and beer are kept in the granaries with the food, and like any made food may fill a quarter.
    expect(addStock(l.s, l.ctx, 'rations', 1000)).toBe(225);
    // Grain takes whatever room is left.
    expect(addStock(l.s, l.ctx, 'grain', 1000)).toBe(675);
    expect(storeRoom(l.s, l.ctx, 'food')).toBe(0);
  });

  it('takes no more than there is', () => {
    const l = town();
    l.s.stock.pottery = 4;
    expect(takeStock(l.s, 'pottery', 3)).toBe(3);
    expect(takeStock(l.s, 'pottery', 3)).toBe(1);
    expect(takeStock(l.s, 'pottery', 3)).toBe(0);
    expect(l.s.stock.pottery).toBe(0);
  });
});

describe('stores: spoilage', () => {
  it('loses each good its own share over thirty days', () => {
    const l = town();
    l.s.stock.fish = 100;
    l.s.stock.grain = 100;
    l.s.stock.pottery = 100;
    produce(l);
    expect(l.s.stock.fish).toBeCloseTo(100 * (1 - 0.03 / 30), 9);
    expect(l.s.stock.grain).toBeCloseTo(100 * (1 - 0.005 / 30), 9);
    expect(l.s.stock.pottery).toBe(100);
    for (let k = 0; k < 29; k++) produce(l);
    expect(l.s.stock.fish).toBeCloseTo(100 * (1 - 0.03 / 30) ** 30, 6);
    expect(l.s.stock.fish).toBeGreaterThan(97);
    expect(l.s.stock.fish).toBeLessThan(97.1);
  });

  it('keeps food twice as long with the better granary, and other goods as before', () => {
    const l = town();
    l.s.knowledge.known.push('granaryDesign');
    l.s.stock.fish = 100;
    produce(l);
    expect(l.s.stock.fish).toBeCloseTo(100 * (1 - 0.015 / 30), 9);
  });

  it('wastes two parts in a hundred a day of what lies beyond the room in the stores', () => {
    const l = town();
    l.s.stock.reeds = 500;
    l.s.stock.mudbrick = 300; // 800 in room for 600
    produce(l);
    expect(storeUsed(l.s, l.ctx, 'bulk')).toBeCloseTo(800 - 0.02 * 200, 9);
    // Each good bears its part of the loss.
    expect(l.s.stock.reeds).toBeCloseTo(500 - 0.02 * 200 * (5 / 8), 9);
    expect(l.s.stock.mudbrick).toBeCloseTo(300 - 0.02 * 200 * (3 / 8), 9);
    for (let k = 0; k < 400; k++) produce(l);
    expect(storeUsed(l.s, l.ctx, 'bulk')).toBeGreaterThan(600);
    expect(storeUsed(l.s, l.ctx, 'bulk')).toBeLessThan(601);
  });

  it('wastes nothing that is within the room', () => {
    const l = town();
    l.s.stock.reeds = 600;
    produce(l);
    expect(l.s.stock.reeds).toBe(600);
  });

  it('keeps a running figure of how each good rose or fell in the last month', () => {
    const l = town();
    produce(l);
    expect(monthlyChange(l.s, 'reeds')).toBe(0);
    for (let k = 0; k < 10; k++) {
      l.s.stock.reeds += 3;
      produce(l);
    }
    expect(monthlyChange(l.s, 'reeds')).toBeGreaterThan(25);
    expect(monthlyChange(l.s, 'reeds')).toBeLessThanOrEqual(30);
    for (let k = 0; k < 300; k++) produce(l);
    expect(Math.abs(monthlyChange(l.s, 'reeds'))).toBeLessThan(0.01);
  });
});

describe('production: the plain rule', () => {
  it('makes a share of a cycle each day at the efficiency of the day', () => {
    const l = town();
    const potter = beside(l, 'potter'); // 2 pottery in 3 days
    produce(l);
    const mood = productivity(l.s);
    expect(l.s.stock.pottery).toBeCloseTo((2 / 3) * mood, 9);
    expect(potter.eff).toBeCloseTo(mood, 9);
    expect(potter.buf).toBe(1);
  });

  it('works in proportion to its staff and its condition', () => {
    const l = town();
    const potter = beside(l, 'potter', { staff: 1.5, hp: 50 });
    produce(l);
    expect(potter.eff).toBeCloseTo(productivity(l.s) / 4, 9);
    expect(l.s.stock.pottery).toBeCloseTo(((2 / 3) * productivity(l.s)) / 4, 9);
  });

  it('follows the mood of the people and the grip of the scribes', () => {
    const l = town();
    const potter = beside(l, 'potter');
    l.s.maat.value = 100;
    l.s.acc.adminLoad = 80;
    l.s.acc.adminCap = 40; // badly over: the full penalty
    produce(l);
    expect(potter.eff).toBeCloseTo(K.productivityMax * (1 - K.adminOverPenalty), 9);
  });

  it('makes nothing while unfinished, switched off or without staff', () => {
    const l = town();
    const site = addBuilding(l, 'potter', 4, 0, { built: 0.8 });
    const off = addBuilding(l, 'potter', 7, 0, { paused: true });
    const empty = addBuilding(l, 'potter', 10, 0, { staff: 0 });
    produce(l);
    expect(l.s.stock.pottery).toBe(0);
    expect([site.eff, off.eff, empty.eff]).toEqual([0, 0, 0]);
    // A place that wanted nothing was not kept short of anything.
    expect(empty.buf).toBe(1);
  });

  it('makes nothing under water unless water does it no harm', () => {
    const l = town(AKHET);
    const garden = addBuilding(l, 'garden', 4, 0);
    const fishery = addBuilding(l, 'fishery', 7, 0);
    for (const b of [garden, fishery]) l.s.map.water[b.y * l.s.map.w + b.x] = 1;
    produce(l);
    expect(garden.eff).toBe(0);
    expect(l.s.stock.vegetables).toBe(0);
    expect(l.s.stock.fish).toBeGreaterThan(0);
  });
});

describe('production: what holds it back', () => {
  it('makes only what its inputs allow, and reports how well it was supplied', () => {
    const l = town();
    const weaver = beside(l, 'weaver'); // 3 flax into 2 linen in 4 days
    l.s.stock.flax = 0.3;
    produce(l);
    const wanted = productivity(l.s) / 4;
    expect(l.s.stock.flax).toBeCloseTo(0, 9);
    expect(l.s.stock.linen).toBeCloseTo(0.2, 9);
    expect(weaver.buf).toBeCloseTo(0.1 / wanted, 9);
    produce(l);
    expect(l.s.stock.linen).toBeCloseTo(0.2, 9);
    expect(weaver.buf).toBe(0);
  });

  it('takes its inputs in step with what it makes', () => {
    const l = town();
    beside(l, 'weaver');
    l.s.stock.flax = 30;
    produce(l);
    const cycles = productivity(l.s) / 4;
    expect(l.s.stock.flax).toBeCloseTo(30 - 3 * cycles, 9);
    expect(l.s.stock.linen).toBeCloseTo(2 * cycles, 9);
  });

  it('stops when the stores have no room for what it makes', () => {
    const l = town();
    const potter = beside(l, 'potter');
    l.s.stock.copper = 300; // the storehouse is full of goods
    produce(l);
    expect(l.s.stock.pottery).toBe(0);
    expect(potter.buf).toBe(0);
    expect(potter.eff).toBeGreaterThan(0.9);
    l.s.stock.copper = 299.9;
    produce(l);
    expect(l.s.stock.pottery).toBeCloseTo(0.1, 6);
  });

  it('keeps room for the harvest: no made food may fill more than its share of the food stores', () => {
    const l = town();
    const fishery = beside(l, 'fishery');
    produce(l); // sets the capacity: food 900
    const most = l.s.capacity.food * K.madeFoodShareMax;
    expect(madeFoodRoom(l.s, l.ctx, 'fish')).toBeCloseTo(most - l.s.stock.fish, 9);
    l.s.stock.fish = most - 0.25;
    produce(l);
    // The wharf lands the last quarter of a measure the stores will take, and no more after it.
    expect(l.s.stock.fish).toBeCloseTo(most, 6);
    expect(fishery.active).toBe(true);
    produce(l);
    expect(l.s.stock.fish).toBeLessThanOrEqual(most);
    expect(madeFoodRoom(l.s, l.ctx, 'fish')).toBeCloseTo(most - l.s.stock.fish, 9);
  });

  it('keeps a quarter of the food stores for grain, however many made foods there are', () => {
    // The old trap: four made foods at a quarter each filled the granaries, and the harvest rotted.
    expect(K.madeFoodTotalMax).toBe(0.75);
    const l = town();
    produce(l); // food 900
    const made = ['fish', 'vegetables', 'meat', 'dates', 'rations'] as const;
    for (const food of made) l.s.stock[food] = 165;
    // Each is under its own quarter (225), but together they have more than 675 of the 900 and may have no more.
    expect(madeFoodInStore(l.s, l.ctx)).toBe(825);
    for (const food of made) {
      expect(madeFoodRoom(l.s, l.ctx, food)).toBe(0);
      expect(addStock(l.s, l.ctx, food, 20)).toBe(0);
    }
    l.s.stock.rations = 0;
    l.s.stock.dates = 0;
    l.s.stock.fish = 225;
    l.s.stock.vegetables = 225;
    l.s.stock.meat = 180;
    // Forty-five short of three quarters: that is all a fourth food may add, though its own quarter is empty.
    expect(madeFoodTotalRoom(l.s, l.ctx)).toBe(45);
    expect(madeFoodRoom(l.s, l.ctx, 'dates')).toBe(45);
    expect(madeFoodRoom(l.s, l.ctx, 'fish')).toBe(0);
    expect(addStock(l.s, l.ctx, 'dates', 100)).toBe(45);
    expect(addStock(l.s, l.ctx, 'rations', 100)).toBe(0);
    // The harvest finds its quarter.
    expect(storeRoom(l.s, l.ctx, 'food')).toBe(225);
    expect(addStock(l.s, l.ctx, 'grain', 1000)).toBe(225);
  });

  it('four kinds of made food working all year still leave a quarter of the stores for the harvest', () => {
    const l = town(SHEMU);
    const places = [
      addBuilding(l, 'fishery', 4, 0),
      addBuilding(l, 'fishery', 7, 0),
      addBuilding(l, 'garden', 10, 0),
      addBuilding(l, 'garden', 13, 0),
      addBuilding(l, 'pasture', 16, 0),
      addBuilding(l, 'huntersCamp', 20, 0),
      addBuilding(l, 'bakery', 4, 4),
    ];
    // The bakery is the fourth made food; a storehouse of grain beside the food stores keeps it going.
    l.s.stock.fish = 222;
    l.s.stock.vegetables = 222;
    l.s.stock.meat = 222;
    for (let day = 0; day < 60; day++) {
      l.s.stock.grain = 20;
      produce(l);
      expect(madeFoodInStore(l.s, l.ctx)).toBeLessThanOrEqual(675 + 1e-6);
      expect(storeRoom(l.s, l.ctx, 'food')).toBeGreaterThanOrEqual(225 - 20 - 1e-6);
    }
    expect(places.every((b) => b.eff > 0)).toBe(true);
    // The stores were not simply empty: the made foods stand at their limit.
    expect(madeFoodInStore(l.s, l.ctx)).toBeGreaterThan(600);
    l.s.stock.grain = 0;
    expect(addStock(l.s, l.ctx, 'grain', 1000)).toBeGreaterThanOrEqual(225 - 1e-6);
  });

  it('never holds back grain, nor anything that is not kept in the food stores', () => {
    const l = town();
    produce(l);
    l.s.stock.grain = 590;
    l.s.stock.pottery = 290;
    expect(madeFoodRoom(l.s, l.ctx, 'grain')).toBe(Number.POSITIVE_INFINITY);
    expect(madeFoodRoom(l.s, l.ctx, 'pottery')).toBe(Number.POSITIVE_INFINITY);
    expect(madeFoodRoom(l.s, l.ctx, 'rations')).toBe(l.s.capacity.food * K.madeFoodShareMax);
  });

  it('counts the room its own inputs leave behind', () => {
    const l = town();
    beside(l, 'weaver'); // flax and linen are both goods: a cycle takes 3 out and puts 2 in
    l.s.stock.flax = 30;
    l.s.stock.copper = 270; // goods exactly full
    produce(l);
    expect(l.s.stock.linen).toBeCloseTo((2 * productivity(l.s)) / 4, 9);
  });

  it('works more slowly far from a store', () => {
    const l = town();
    const near = addBuilding(l, 'potter', 4, 0);
    const far = addBuilding(l, 'potter', 70, 0);
    produce(l);
    const factor = reachFactor(reachOfBuilding(l.s, l.ctx, far, 'store'));
    expect(factor).toBe(K.storeFarFactor);
    expect(far.eff).toBeCloseTo(near.eff * K.storeFarFactor, 9);
  });

  it('works at a crawl with no store to be reached at all', () => {
    const l = town();
    const potter = addBuilding(l, 'potter', 70, 0);
    // A river with no crossing cuts the workshop off from the stores.
    for (let y = 0; y < l.s.map.h; y++) {
      l.s.map.terrain[y * l.s.map.w + 40] = Terrain.Water;
      l.s.map.water[y * l.s.map.w + 40] = 1;
    }
    l.s.map.rev += 1;
    produce(l);
    expect(potter.eff).toBeCloseTo(productivity(l.s) * K.storeNone, 9);
  });
});

describe('production: tools', () => {
  /** A woodcutter beside the storehouse with a full grove at hand. */
  function woodcutter(l: Land): Building {
    setFeature(l.s.map, 4, 3, 7, 4, Feature.Trees); // eight trees
    return beside(l, 'woodcutter');
  }

  it('speeds a workplace that uses tools while tools are in store, and wears them', () => {
    const l = town();
    const cutter = woodcutter(l);
    produce(l);
    const plain = cutter.eff;
    expect(plain).toBeCloseTo(productivity(l.s), 9);
    l.s.stock.tools = 10;
    produce(l);
    expect(cutter.eff).toBeCloseTo(plain * (1 + K.toolsBonus), 9);
    expect(l.s.stock.tools).toBeCloseTo(10 - K.toolWear * 3, 9);
  });

  it('gains more from bronze', () => {
    const l = town();
    woodcutter(l);
    l.s.stock.tools = 10;
    l.s.knowledge.known.push('bronze');
    produce(l);
    // Two logs in three days, at the plain rate.
    const plain = (2 / 3) * productivity(l.s);
    expect(l.s.stock.wood).toBeCloseTo(plain * (1 + K.toolsBonus + K.bronzeBonus), 9);
  });

  it('leaves the tools alone where they are of no use', () => {
    const l = town();
    const potter = beside(l, 'potter');
    const idle = addBuilding(l, 'woodcutter', 20, 0, { staff: 0 });
    l.s.stock.tools = 10;
    produce(l);
    expect(potter.eff).toBeCloseTo(productivity(l.s), 9);
    expect(idle.eff).toBe(0);
    expect(l.s.stock.tools).toBe(10);
  });
});

describe('production: the seasons', () => {
  it('follows the multipliers of Akhet, Peret and Shemu', () => {
    const catches: number[] = [];
    for (const day of [AKHET, PERET, SHEMU, FIVE_DAYS]) {
      const l = town(day);
      beside(l, 'fishery'); // 4 fish in 3 days; 1.4, 1.1 and 0.7 by season
      produce(l);
      catches.push(l.s.stock.fish / ((4 / 3) * productivity(l.s)));
    }
    expect(catches[0]).toBeCloseTo(1.4, 9);
    expect(catches[1]).toBeCloseTo(1.1, 9);
    expect(catches[2]).toBeCloseTo(0.7, 9);
    // The five extra days go with Shemu.
    expect(catches[3]).toBeCloseTo(0.7, 9);
  });

  it('shows efficiency on a scale that ends at one and a half', () => {
    const l = town(SHEMU);
    const grove = beside(l, 'dateGrove', { timer: DATE_GROVE_BEARS });
    produce(l);
    expect(grove.eff).toBe(1.5);
    // The harvest itself is not cut short: 12 dates in 30 days, 2.8 times over in Shemu.
    expect(l.s.stock.dates).toBeCloseTo((12 / 30) * 2.8 * productivity(l.s), 9);
  });
});

describe('production: special workplaces', () => {
  it('quarries limestone, or one block of granite a day where it stands on granite', () => {
    const l = town();
    const lime = addBuilding(l, 'quarry', 4, 0);
    produce(l);
    expect(l.s.stock.limestone).toBeCloseTo(4 * lime.eff, 9);
    expect(l.s.stock.granite).toBe(0);

    const g = town();
    const hard = addBuilding(g, 'quarry', 4, 0);
    setFeature(g.s.map, 5, 1, 5, 1, Feature.Granite);
    produce(g);
    expect(g.s.stock.granite).toBeCloseTo(hard.eff, 9);
    expect(g.s.stock.limestone).toBe(0);
  });

  it('cuts wood by the trees within five tiles, eight for full speed', () => {
    const l = town();
    const cutter = beside(l, 'woodcutter'); // covers 4..5 by 0..1
    setFeature(l.s.map, 10, 0, 10, 3, Feature.Trees); // four trees, five tiles off
    setFeature(l.s.map, 11, 0, 11, 9, Feature.Trees); // too far to count
    produce(l);
    expect(cutter.eff).toBeCloseTo(productivity(l.s) / 2, 9);
    expect(l.s.stock.wood).toBeCloseTo(((2 / 3) * productivity(l.s)) / 2, 9);
    setFeature(l.s.map, 4, 3, 9, 6, Feature.Trees);
    produce(l);
    expect(cutter.eff).toBeCloseTo(productivity(l.s), 9);
  });

  it('finds no wood where no trees stand', () => {
    const l = town();
    const cutter = beside(l, 'woodcutter');
    produce(l);
    expect(cutter.eff).toBe(0);
    expect(l.s.stock.wood).toBe(0);
  });

  it('hunts well for a hamlet and poorly for a town', () => {
    const cases: [number, number][] = [
      [20, 1],
      [30, 1],
      [90, 0.6],
      [150, 0.2],
      [600, 0.2],
    ];
    for (const [people, factor] of cases) {
      const l = town();
      addHome(l, 40, 8, people);
      const camp = beside(l, 'huntersCamp');
      produce(l);
      expect(camp.eff, `${people} people`).toBeCloseTo(productivity(l.s) * factor, 9);
    }
  });

  it('gets no dates from a grove until it is two years old', () => {
    const l = town(SHEMU);
    const grove = beside(l, 'dateGrove');
    produce(l);
    expect(grove.timer).toBe(1);
    expect(grove.eff).toBe(0);
    grove.timer = DATE_GROVE_BEARS - 2;
    produce(l);
    expect(l.s.stock.dates).toBe(0);
    produce(l);
    expect(grove.timer).toBe(DATE_GROVE_BEARS);
    expect(l.s.stock.dates).toBeGreaterThan(1);
  });

  it('lets the palms grow while nobody tends them, but not before they are planted', () => {
    const l = town();
    const grove = beside(l, 'dateGrove', { paused: true });
    const site = addBuilding(l, 'dateGrove', 10, 0, { built: 0.5 });
    produce(l);
    expect(grove.timer).toBe(1);
    expect(site.timer).toBeUndefined();
  });
});

describe('production: discoveries', () => {
  it("turns half as many pots again on the potter's wheel", () => {
    const l = town();
    beside(l, 'potter');
    l.s.knowledge.known.push('pottersWheel');
    produce(l);
    expect(l.s.stock.pottery).toBeCloseTo((2 / 3) * 1.5 * productivity(l.s), 9);
  });

  it('makes half as many bricks again in moulds', () => {
    const l = town();
    const yard = beside(l, 'brickyard'); // 10 bricks in 2 days, at the Peret rate of 1
    produce(l);
    const plain = l.s.stock.mudbrick;
    expect(plain).toBeCloseTo(5 * productivity(l.s), 9);
    l.s.knowledge.known.push('brickMoulds');
    produce(l);
    expect(l.s.stock.mudbrick - plain).toBeCloseTo(plain * 1.5, 9);
    // The yard works no harder; each day's work yields more.
    expect(yard.eff).toBeCloseTo(productivity(l.s), 9);
  });
});

describe('production: places that use goods and make none', () => {
  it('supplies the scribes with papyrus and tells how well', () => {
    const l = town();
    const scribes = beside(l, 'scribes'); // 1 papyrus in 10 days
    l.s.stock.papyrus = 5;
    produce(l);
    expect(l.s.stock.papyrus).toBeCloseTo(5 - productivity(l.s) / 10, 9);
    expect(scribes.buf).toBe(1);
    l.s.stock.papyrus = 0;
    produce(l);
    expect(scribes.buf).toBe(0);
  });

  it('supplies a temple with offerings of bread and beer', () => {
    const l = town();
    const temple = addBuilding(l, 'temple', 4, 0);
    l.s.stock.rations = 10;
    produce(l);
    // Two rations in ten days; the rations themselves spoil a little in store.
    expect(l.s.stock.rations).toBeCloseTo(10 * (1 - 0.02 / 30) - (2 * productivity(l.s)) / 10, 9);
    expect(temple.buf).toBe(1);
  });
});
