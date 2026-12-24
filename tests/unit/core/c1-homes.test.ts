// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { NEED_ORDER } from '../../../src/content/houses';
import { K } from '../../../src/core/constants';
import { foodDays } from '../../../src/core/economy';
import {
  declinePatience,
  foodKinds,
  homeCapacity,
  needMet,
  needsMask,
  updateHousing,
} from '../../../src/core/housing';
import { ensureCache } from '../../../src/core/pathing';
import {
  type Building,
  type BuildingId,
  Crop,
  type Difficulty,
  Feature,
  GOOD_IDS,
  LABOUR_CATEGORIES,
  type LabourCategory,
  type NeedId,
  Terrain,
} from '../../../src/core/types';
import {
  addBuilding,
  flatMap,
  type Land,
  land,
  landMission,
  riverPlain,
  setGround,
  startFlood,
  townDay,
} from './helpers';

/** Where each kind of place stands when a test asks for it: all within easy reach of the home at 20, 8. */
const SPOT: Partial<Record<BuildingId, [number, number]>> = {
  well: [19, 8],
  granary: [14, 4],
  market: [24, 8],
  shrine: [24, 12],
  court: [28, 8],
  physician: [28, 12],
  school: [14, 12],
  temple: [32, 2],
};

/** Dry sand with no river: a home has only what a test puts within its reach. */
function village(difficulty: Difficulty = 'standard', maxHouseLevel = 5): Land {
  const base = landMission();
  const mission = landMission({ allowed: { ...base.allowed, maxHouseLevel } });
  const l = land(flatMap(60, 20, 30, Terrain.Sand), mission, 7, difficulty);
  l.s.day = 150;
  l.s.maat.value = 60;
  return l;
}

/** Adds working places of these kinds at their usual spots. */
function serve(l: Land, ...types: BuildingId[]): void {
  for (const type of types) {
    const spot = SPOT[type];
    if (!spot) throw new Error(`no spot for ${type}`);
    addBuilding(l, type, spot[0], spot[1]);
  }
}

/** A finished home at the usual place (or another), with people in it. */
function home(l: Land, people = 4, level = 1, x = 20, y = 8): Building {
  const b = addBuilding(l, 'house', x, y, { level, people });
  l.s.people += people;
  return b;
}

/** One day in the homes, after bringing the reach fields up to date. */
function homeDay(l: Land): void {
  l.s.day += 1;
  ensureCache(l.s, l.ctx);
  updateHousing(l.s, l.ctx);
}

function homeDays(l: Land, days: number): void {
  for (let k = 0; k < days; k++) homeDay(l);
}

/** The needs a home had met on the last day, by name. */
function met(b: Building): NeedId[] {
  return NEED_ORDER.filter((need) => needMet(b, need));
}

const perDay = (people: number) => people * K.foodPerPersonDay;

describe('homes: water and food (rank 1)', () => {
  it('has water with a well within reach, and not without', () => {
    const l = village();
    const b = home(l);
    homeDay(l);
    expect(needMet(b, 'water')).toBe(false);
    serve(l, 'well');
    homeDay(l);
    expect(needMet(b, 'water')).toBe(true);
  });

  it('has water beside the river without any well', () => {
    const l = land(riverPlain(30, 12, 30));
    const near = addBuilding(l, 'house', 4, 4, { level: 1, people: 4 });
    const far = addBuilding(l, 'house', 20, 4, { level: 1, people: 4 });
    homeDay(l);
    expect(needMet(near, 'water')).toBe(true);
    expect(needMet(far, 'water')).toBe(false);
  });

  it('eats grain from a granary within reach', () => {
    const l = village();
    const b = home(l);
    serve(l, 'granary');
    l.s.stock.grain = 10;
    l.s.stock.fish = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    expect(l.s.stock.grain).toBeCloseTo(10 - perDay(4), 9);
    // A granary hands out grain and nothing else.
    expect(l.s.stock.fish).toBe(10);
  });

  it('goes without when the granary holds no grain, whatever else is in store', () => {
    const l = village();
    const b = home(l);
    serve(l, 'granary');
    l.s.stock.fish = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(false);
    expect(l.s.stock.fish).toBe(10);
  });

  it('goes without when neither granary nor market is within reach', () => {
    const l = village();
    const b = home(l);
    addBuilding(l, 'granary', 55, 16);
    addBuilding(l, 'market', 52, 2);
    l.s.stock.grain = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(false);
    expect(l.s.stock.grain).toBe(10);
  });

  it('eats every food through a market, in equal parts', () => {
    const l = village();
    const b = home(l);
    serve(l, 'market');
    l.s.stock.grain = 10;
    l.s.stock.fish = 10;
    l.s.stock.dates = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    for (const food of ['grain', 'fish', 'dates'] as const) {
      expect(l.s.stock[food]).toBeCloseTo(10 - perDay(4) / 3, 9);
    }
    expect(l.s.stock.meat).toBe(0);
  });

  it('makes up from the other foods when one runs out', () => {
    const l = village();
    const b = home(l, 30); // one unit a day
    serve(l, 'market');
    l.s.stock.grain = 10;
    l.s.stock.fish = 0.1;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    expect(l.s.stock.fish).toBe(0);
    expect(l.s.stock.grain).toBeCloseTo(9.1, 9);
  });

  it('has not eaten if the stores could not give it a full day', () => {
    const l = village();
    const first = home(l, 30);
    const second = home(l, 30, 1, 20, 12);
    serve(l, 'granary');
    l.s.stock.grain = 1.5;
    homeDay(l);
    expect(needMet(first, 'food1')).toBe(true);
    expect(needMet(second, 'food1')).toBe(false);
    expect(l.s.stock.grain).toBe(0);
  });

  it('counts an empty home as fed when there is food it could draw', () => {
    const l = village();
    const b = home(l, 0);
    serve(l, 'granary');
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(false);
    l.s.stock.grain = 5;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    expect(l.s.stock.grain).toBe(5);
  });
});

describe('homes: pottery and two kinds of food (rank 2)', () => {
  it('counts the kinds of food held in more than token amounts', () => {
    const l = village();
    home(l, 30); // the token is half a unit and three days' food: 3.5 units
    l.s.stock.grain = 40;
    l.s.stock.fish = 3.5;
    l.s.stock.dates = 3.6;
    l.s.stock.rations = 50; // bread and beer are not a kind of food
    expect(foodKinds(l.s)).toBe(2);
  });

  it('has two kinds of food only through a market', () => {
    const l = village();
    const b = home(l);
    serve(l, 'granary');
    l.s.stock.grain = 40;
    l.s.stock.fish = 40;
    homeDay(l);
    expect(needMet(b, 'food2')).toBe(false);
    serve(l, 'market');
    homeDay(l);
    expect(needMet(b, 'food2')).toBe(true);
    expect(needMet(b, 'food3')).toBe(false);
    l.s.stock.fish = 0.4;
    homeDay(l);
    expect(needMet(b, 'food2')).toBe(false);
  });

  it('has pottery when a market is within reach and pottery is in store', () => {
    const l = village();
    const b = home(l);
    l.s.stock.pottery = 5;
    homeDay(l);
    expect(needMet(b, 'pottery')).toBe(false);
    serve(l, 'market');
    homeDay(l);
    expect(needMet(b, 'pottery')).toBe(true);
    l.s.stock.pottery = 0;
    homeDay(l);
    expect(needMet(b, 'pottery')).toBe(false);
  });

  it('uses pottery only from the rank that needs it', () => {
    const l = village();
    home(l, 4, 1);
    serve(l, 'market');
    l.s.stock.pottery = 5;
    homeDay(l);
    expect(l.s.stock.pottery).toBe(5);
    home(l, 6, 2, 20, 12);
    homeDay(l);
    expect(l.s.stock.pottery).toBeCloseTo(5 - K.potteryPerHomeDay, 9);
  });
});

describe('homes: linen, bread and beer, a shrine (rank 3)', () => {
  it('has linen and rations through a market, and uses them', () => {
    const l = village();
    const b = home(l, 9, 3);
    serve(l, 'market');
    homeDay(l);
    expect(needMet(b, 'linen')).toBe(false);
    expect(needMet(b, 'rations')).toBe(false);
    l.s.stock.linen = 5;
    l.s.stock.rations = 5;
    l.s.stock.pottery = 5;
    homeDay(l);
    expect(needMet(b, 'linen')).toBe(true);
    expect(needMet(b, 'rations')).toBe(true);
    expect(l.s.stock.linen).toBeCloseTo(5 - K.linenPerHomeDay, 9);
    expect(l.s.stock.rations).toBeCloseTo(5 - 9 * K.rationsPerPersonDay, 9);
    expect(l.s.stock.pottery).toBeCloseTo(5 - K.potteryPerHomeDay, 9);
  });

  it('has a shrine with a shrine or a temple within reach', () => {
    const l = village();
    const b = home(l);
    homeDay(l);
    expect(needMet(b, 'shrine')).toBe(false);
    serve(l, 'shrine');
    homeDay(l);
    expect(needMet(b, 'shrine')).toBe(true);
    expect(needMet(b, 'temple')).toBe(false);

    const t = village();
    const c = home(t);
    serve(t, 'temple');
    homeDay(t);
    expect(needMet(c, 'shrine')).toBe(true);
    expect(needMet(c, 'temple')).toBe(true);
  });

  it('does not count a place that is not working', () => {
    const l = village();
    const b = home(l);
    addBuilding(l, 'shrine', 24, 12, { active: false });
    homeDay(l);
    expect(needMet(b, 'shrine')).toBe(false);
  });
});

describe('homes: the higher ranks', () => {
  it('meets every need there is when everything is at hand', () => {
    const l = village();
    const b = home(l, 15, 5);
    serve(l, 'well', 'market', 'shrine', 'court', 'physician', 'school', 'temple');
    for (const g of ['grain', 'fish', 'dates', 'pottery', 'linen', 'rations'] as const) l.s.stock[g] = 50;
    homeDay(l);
    expect(met(b)).toEqual(NEED_ORDER.filter((need) => need !== 'fine'));
    l.s.stock.incense = 1;
    homeDay(l);
    expect(met(b)).toEqual([...NEED_ORDER]);
    expect(b.needsMet).toBe(needsMask(NEED_ORDER));
    // Fine goods are used a little at a time; jewellery first where there is any.
    expect(l.s.stock.incense).toBeCloseTo(1 - K.finePerHomeDay, 9);
    l.s.stock.jewellery = 1;
    homeDay(l);
    expect(l.s.stock.jewellery).toBeCloseTo(1 - K.finePerHomeDay, 9);
  });

  it('knows each place by its own reach', () => {
    for (const [type, need] of [
      ['court', 'court'],
      ['physician', 'physician'],
      ['school', 'school'],
    ] as const) {
      const l = village();
      const b = home(l);
      serve(l, type);
      homeDay(l);
      expect(met(b), type).toEqual([need]);
    }
  });
});

describe('homes: improving', () => {
  /** A hut with everything a mud-brick house needs. */
  function readyHut(l: Land): Building {
    const b = home(l);
    serve(l, 'well', 'market');
    l.s.stock.grain = 100;
    l.s.stock.fish = 100;
    l.s.stock.pottery = 20;
    return b;
  }

  it('improves after the wait, taking the materials from the stores', () => {
    const l = village();
    const b = readyHut(l);
    l.s.stock.mudbrick = 25;
    homeDays(l, K.upgradeDays - 1);
    expect(b.level).toBe(1);
    expect(b.needDays).toBe(K.upgradeDays - 1);
    homeDay(l);
    expect(b.level).toBe(2);
    expect(b.needDays).toBe(0);
    expect(l.s.stock.mudbrick).toBe(15);
    expect(l.s.fx).toContainEqual({ k: 'upgraded', id: b.id });
    expect(homeCapacity(l.ctx, b)).toBe(6);
  });

  it('waits for the materials, then improves at once', () => {
    const l = village();
    const b = readyHut(l);
    homeDays(l, K.upgradeDays + 15);
    expect(b.level).toBe(1);
    expect(b.needDays).toBe(K.upgradeDays);
    l.s.stock.mudbrick = 10;
    homeDay(l);
    expect(b.level).toBe(2);
  });

  it('does not improve while a need of the next rank is unmet', () => {
    const l = village();
    const b = readyHut(l);
    l.s.stock.mudbrick = 25;
    l.s.stock.pottery = 0;
    homeDays(l, K.upgradeDays + 5);
    expect(b.level).toBe(1);
    expect(b.needDays).toBe(0);
  });

  it("loses a day of its wait for each day the next rank's needs lapse", () => {
    const l = village();
    const b = readyHut(l);
    homeDays(l, 10);
    expect(b.needDays).toBe(10);
    l.s.stock.pottery = 0;
    homeDays(l, 3);
    expect(b.needDays).toBe(7);
    l.s.stock.pottery = 20;
    homeDay(l);
    expect(b.needDays).toBe(8);
  });

  it('never improves beyond what the mission allows', () => {
    const l = village('standard', 1);
    const b = readyHut(l);
    l.s.stock.mudbrick = 25;
    homeDays(l, K.upgradeDays + 5);
    expect(b.level).toBe(1);
    expect(l.s.stock.mudbrick).toBe(25);
  });

  it('goes on to the next rank in its turn', () => {
    const l = village();
    const b = readyHut(l);
    serve(l, 'shrine');
    l.s.stock.linen = 20;
    l.s.stock.rations = 20;
    l.s.stock.mudbrick = 24;
    l.s.stock.wood = 2;
    homeDays(l, K.upgradeDays * 2);
    expect(b.level).toBe(3);
    expect(l.s.stock.mudbrick).toBe(0);
    expect(l.s.stock.wood).toBe(0);
    homeDays(l, K.upgradeDays * 2);
    expect(b.level).toBe(3); // no physician, no court
  });
});

describe('homes: declining', () => {
  /** A full mud-brick house with all it needs except pottery. */
  function houseWithoutPots(l: Land): Building {
    const b = home(l, 6, 2);
    serve(l, 'well', 'market');
    l.s.stock.grain = 200;
    l.s.stock.fish = 200;
    return b;
  }

  it("declines after the people's patience runs out, and puts out those it cannot hold", () => {
    const l = village();
    const b = houseWithoutPots(l);
    homeDays(l, K.declineDays - 1);
    expect(b.level).toBe(2);
    expect(b.needDays).toBe(-(K.declineDays - 1));
    homeDay(l);
    expect(b.level).toBe(1);
    expect(b.people).toBe(4);
    expect(l.s.homeless).toBe(2);
    expect(l.s.people).toBe(4);
    expect(l.s.fx).toContainEqual({ k: 'declined', id: b.id });
    expect(b.needDays).toBe(0);
  });

  it('is more patient on a gentle game and less on a hard one', () => {
    expect(declinePatience(village('gentle').s)).toBe(45);
    expect(declinePatience(village('hard').s)).toBe(22.5);
    const l = village('hard');
    const b = houseWithoutPots(l);
    homeDays(l, 22);
    expect(b.level).toBe(2);
    homeDay(l);
    expect(b.level).toBe(1);
  });

  it('recovers a day of patience for each good day', () => {
    const l = village();
    const b = houseWithoutPots(l);
    homeDays(l, 20);
    expect(b.needDays).toBe(-20);
    l.s.stock.pottery = 0.05; // a few days' worth
    homeDays(l, 4);
    expect(b.needDays).toBe(-16);
    expect(b.level).toBe(2);
  });

  it('loses one person every three days from a hut without water or food', () => {
    const l = village();
    const dry = home(l, 4);
    serve(l, 'granary');
    l.s.stock.grain = 100;
    homeDays(l, 2);
    expect(dry.people).toBe(4);
    homeDay(l);
    expect(dry.people).toBe(3);
    expect(l.s.homeless).toBe(1);
    homeDays(l, 3);
    expect(dry.people).toBe(2);
    expect(dry.level).toBe(1);
  });
});

describe('homes: arrivals', () => {
  /** An empty hut with water and grain to draw on. */
  function emptyHut(l: Land, grain = 50): Building {
    const b = home(l, 0);
    serve(l, 'well', 'granary');
    l.s.stock.grain = grain;
    return b;
  }

  it("brings newcomers at a rate that follows ma'at and the size of the place", () => {
    const l = village();
    const b = emptyHut(l);
    homeDay(l);
    expect(l.s.arrivals).toBeCloseTo(K.arrivalBase, 9);
    expect(b.people).toBe(0);
    homeDay(l);
    expect(b.people).toBe(1);
    expect(l.s.people).toBe(1);
    expect(l.s.fx).toContainEqual({ k: 'arrivals', n: 1 });
    l.s.maat.value = 90;
    const before = l.s.arrivals;
    homeDay(l);
    expect(l.s.arrivals - before).toBeCloseTo(((K.arrivalBase + K.arrivalPerHead) * 90) / 60, 9);
  });

  it('fills the free places and no more', () => {
    const l = village();
    const b = emptyHut(l, 500);
    l.s.arrivals = 9.5;
    homeDay(l);
    expect(b.people).toBe(4);
    // Those who found no place went on down the river.
    expect(l.s.arrivals).toBeLessThan(1);
    homeDays(l, 20);
    expect(b.people).toBe(4);
    expect(l.s.people).toBe(4);
  });

  it('brings nobody without food in store', () => {
    const l = village();
    const b = emptyHut(l, 0);
    homeDays(l, 10);
    expect(b.people).toBe(0);
    expect(l.s.arrivals).toBe(0);
  });

  it('brings nobody while the food in store would last under thirty days', () => {
    const l = village();
    const b = emptyHut(l);
    b.people = 2;
    l.s.people = 2;
    l.s.stock.grain = 1.5; // about twenty days for two
    homeDays(l, 6);
    expect(foodDays(l.s)).toBeLessThan(K.arrivalMinFoodDays);
    expect(b.people).toBe(2);
    l.s.stock.grain = 50;
    homeDays(l, 6);
    expect(b.people).toBeGreaterThan(2);
  });

  it("brings nobody while ma'at is low", () => {
    const l = village();
    const b = emptyHut(l);
    l.s.maat.value = K.arrivalMinMaat - 1;
    homeDays(l, 10);
    expect(b.people).toBe(0);
    l.s.maat.value = K.arrivalMinMaat;
    homeDays(l, 10);
    expect(b.people).toBeGreaterThan(0);
  });

  it('brings nobody to homes without water', () => {
    const l = village();
    const b = home(l, 0);
    serve(l, 'granary');
    l.s.stock.grain = 50;
    homeDays(l, 10);
    expect(b.people).toBe(0);
  });

  it('brings nobody to a home still being built', () => {
    const l = village();
    emptyHut(l).built = 0.5;
    homeDays(l, 10);
    expect(l.s.people).toBe(0);
  });

  it('gives the free places to the homeless first', () => {
    const l = village();
    const b = emptyHut(l, 500);
    l.s.homeless = 3;
    l.s.arrivals = 5.2;
    homeDay(l);
    expect(b.people).toBe(4);
    expect(l.s.homeless).toBe(0);
    expect(l.s.fx).toContainEqual({ k: 'arrivals', n: 1 });
  });

  it('houses the homeless even when no newcomer would come', () => {
    const l = village();
    const b = emptyHut(l, 0.3);
    l.s.maat.value = 5;
    l.s.homeless = 2;
    homeDay(l);
    expect(b.people).toBe(2);
    expect(l.s.homeless).toBe(0);
  });
});

describe('homes: hunger and leaving', () => {
  it('counts the days with no food at all, and forgets them when food comes', () => {
    const l = village();
    home(l, 30);
    serve(l, 'well', 'granary');
    homeDays(l, 3);
    expect(l.s.hunger).toBe(3);
    expect(l.s.stats.hungerDaysThisYear).toBe(3);
    l.s.stock.fish = 2; // food in store, though this home cannot draw it
    homeDay(l);
    expect(l.s.hunger).toBe(0);
    expect(l.s.stats.hungerDaysThisYear).toBe(3);
  });

  it('does not call an empty place hungry', () => {
    const l = village();
    home(l, 0);
    homeDays(l, 3);
    expect(l.s.hunger).toBe(0);
  });

  it('makes people leave once hunger has lasted too long', () => {
    const l = village();
    const b = home(l, 100, 5);
    serve(l, 'well', 'market', 'shrine', 'court', 'physician', 'school', 'temple');
    homeDays(l, K.leaveHungerDays);
    expect(b.people).toBe(100);
    homeDay(l);
    expect(b.people).toBe(97);
    expect(l.s.people).toBe(97);
    homeDay(l);
    expect(b.people).toBe(94); // three in a hundred of 97, rounded up
    expect(l.s.homeless).toBe(0);
    expect(l.s.events.log.filter((e) => e.key === 'log.hungerLeaving')).toHaveLength(1);
  });

  it('sends the homeless away after ten days without a place', () => {
    const l = village();
    const b = home(l, 4);
    serve(l, 'well', 'granary');
    l.s.stock.grain = 100;
    l.s.homeless = 5;
    homeDays(l, K.homelessLeaveDays - 1);
    expect(l.s.homeless).toBe(5);
    homeDay(l);
    expect(l.s.homeless).toBe(0);
    expect(b.people).toBe(4);
    expect(l.s.events.log.some((e) => e.key === 'log.homelessLeft' && e.args?.n === 5)).toBe(true);
  });

  it('starts the count again when everyone has found a place', () => {
    const l = village();
    home(l, 4);
    serve(l, 'well', 'granary');
    l.s.stock.grain = 100;
    l.s.homeless = 2;
    homeDays(l, 6);
    const hut = home(l, 0, 1, 20, 12);
    homeDay(l);
    expect(hut.people).toBe(2);
    hut.people = 4;
    l.s.homeless = 3;
    homeDays(l, K.homelessLeaveDays - 1);
    expect(l.s.homeless).toBe(3);
  });

  it('feeds the homeless from the stores while they wait', () => {
    const l = village();
    l.s.homeless = 30;
    l.s.stock.fish = 10;
    homeDay(l);
    expect(l.s.stock.fish).toBeCloseTo(9, 9);
    expect(l.s.hunger).toBe(0);
  });

  it('keeps the count of people equal to those living in homes', () => {
    const l = village();
    home(l, 4);
    home(l, 3, 1, 20, 12);
    l.s.people = 99;
    homeDay(l);
    expect(l.s.people).toBe(7);
  });
});

// ---------------------------------------------------------------- a random town

const WORKPLACES: readonly BuildingId[] = [
  'house',
  'house',
  'house',
  'granary',
  'storehouse',
  'market',
  'fishery',
  'garden',
  'pasture',
  'dateGrove',
  'huntersCamp',
  'bakery',
  'well',
  'reedCutter',
  'brickyard',
  'woodcutter',
  'quarry',
  'potter',
  'weaver',
  'papyrusMaker',
  'coppersmith',
  'goldsmith',
  'scribes',
  'school',
  'shrine',
  'shaduf',
  'mastaba',
];

const townPlan = fc.record({
  /** One entry for each slot of a six by four grid of plots: a building kind or none, and how far built. */
  plots: fc.array(
    fc.record({
      type: fc.option(fc.constantFrom(...WORKPLACES), { nil: undefined }),
      built: fc.constantFrom(0, 0.5, 1, 1, 1),
      people: fc.integer({ min: 0, max: 12 }),
      hp: fc.constantFrom(100, 100, 60, 5),
      paused: fc.boolean(),
    }),
    { minLength: 24, maxLength: 24 },
  ),
  stock: fc.array(fc.constantFrom(0, 0, 0.01, 3, 40, 900), { minLength: 21, maxLength: 21 }),
  order: fc.shuffledSubarray([...LABOUR_CATEGORIES], { minLength: 5 }),
  callUp: fc.constantFrom('never', 'akhet', 'always'),
  peak: fc.constantFrom(11, 14, 16, 19),
  startDay: fc.integer({ min: 0, max: 364 }),
  maat: fc.integer({ min: 0, max: 100 }),
  strikeOn: fc.integer({ min: 0, max: 400 }),
  homeless: fc.integer({ min: 0, max: 9 }),
  known: fc.subarray(['oxPlough', 'granaryDesign', 'pottersWheel', 'brickMoulds', 'bronze'] as const),
  difficulty: fc.constantFrom('gentle', 'standard', 'hard'),
});

/**
 * A strip of valley 44 tiles wide: river, low black land with fields and planned earthworks, then a
 * rise of sand with the plots. The western plots stand low enough for a high flood to reach.
 */
function randomTown(plan: typeof townPlan extends fc.Arbitrary<infer T> ? T : never): Land {
  const map = riverPlain(44, 26, 12);
  setGround(map, 14, 0, 19, 25, 17, Terrain.Sand);
  setGround(map, 20, 0, 43, 25, 24, Terrain.Sand);
  for (let y = 2; y < 24; y++) {
    for (let x = 2; x < 12; x++) {
      const i = y * map.w + x;
      map.fert[i] = 70;
      if ((x + y) % 3 !== 0) map.crop[i] = x % 4 === 0 ? Crop.Flax : Crop.Grain;
    }
  }
  for (let y = 0; y < 26; y++) {
    map.plan[y * map.w + 13] = Feature.Dike;
    map.planWork[y * map.w + 13] = K.dikeWork * 10;
    map.feature[y * map.w + 43] = Feature.Trees;
  }
  map.feature[2 * map.w + 12] = Feature.Dike; // a breached dike, waiting to be rebuilt
  const l = land(
    map,
    landMission({ flood: { mean: 16, spread: 1.6, script: [plan.peak] } }),
    11,
    plan.difficulty,
  );
  plan.plots.forEach((plot, k) => {
    if (!plot.type) return;
    const x = 14 + (k % 6) * 5;
    const y = 1 + Math.floor(k / 6) * 6;
    const lived = plot.type === 'house' && plot.built >= 1 ? plot.people : 0;
    const over: Partial<Building> = {
      built: plot.built,
      paid: plot.built > 0,
      hp: plot.hp,
      paused: plot.paused,
    };
    if (plot.type === 'house') Object.assign(over, { level: 1 + (k % 3), people: lived });
    addBuilding(l, plot.type, x, y, { ...over, staff: 0, active: false });
    l.s.people += lived;
  });
  GOOD_IDS.forEach((g, k) => {
    l.s.stock[g] = plan.stock[k];
  });
  plan.order.forEach((c: LabourCategory, k: number) => {
    l.s.labour.priority[c] = k + 1;
  });
  l.s.labour.callUp = plan.callUp;
  l.s.knowledge.known.push(...plan.known);
  l.s.homeless = plan.homeless;
  l.s.maat.value = plan.maat;
  startFlood(l, plan.peak, plan.startDay);
  return l;
}

/** Everything that must hold on every day, whatever the town. */
function checkTown(l: Land): void {
  const { s } = l;
  const whole = (n: number) => Number.isInteger(n) && n >= 0;
  const sound = (n: number) => Number.isFinite(n) && n >= 0;
  for (const g of GOOD_IDS) expect(sound(s.stock[g]), `stock of ${g}: ${s.stock[g]}`).toBe(true);
  expect(whole(s.people), `people: ${s.people}`).toBe(true);
  expect(whole(s.homeless), `homeless: ${s.homeless}`).toBe(true);
  expect(sound(s.arrivals) && sound(s.hunger)).toBe(true);
  let lodged = 0;
  for (const b of s.buildings) {
    expect(sound(b.staff), `staff of ${b.type}: ${b.staff}`).toBe(true);
    expect(sound(b.eff) && sound(b.buf), `output of ${b.type}`).toBe(true);
    expect(b.built >= 0 && b.built <= 1, `progress of ${b.type}: ${b.built}`).toBe(true);
    expect(b.hp >= 0 && b.hp <= 100, `condition of ${b.type}: ${b.hp}`).toBe(true);
    if (b.type !== 'house') continue;
    expect(whole(b.people ?? 0), `people in a home: ${b.people}`).toBe(true);
    lodged += b.people ?? 0;
  }
  expect(s.people).toBe(lodged);
  const lab = s.labour;
  let given = 0;
  for (const c of LABOUR_CATEGORIES) {
    expect(sound(lab.demand[c]) && sound(lab.assigned[c]), `hands for ${c}`).toBe(true);
    expect(lab.assigned[c]).toBeLessThanOrEqual(lab.demand[c] + 1e-9);
    given += lab.assigned[c];
  }
  expect(sound(lab.workers) && sound(lab.free) && sound(lab.farmHands)).toBe(true);
  expect(sound(lab.buildHands) && sound(lab.worksHands)).toBe(true);
  expect(given).toBeLessThanOrEqual(lab.workers + 1e-9);
  for (const cls of ['food', 'goods', 'bulk'] as const) expect(sound(s.capacity[cls])).toBe(true);
}

describe('a random town', () => {
  it('never shows a negative or broken stock, head count or staff in 200 days', async () => {
    await fc.assert(
      fc.property(townPlan, (plan) => {
        const l = randomTown(plan);
        for (let day = 0; day < 200; day++) {
          // Ma'at stands still in this test, so the stoppage is set by hand.
          l.s.maat.strike = day >= plan.strikeOn && day < plan.strikeOn + K.strikeDays ? 1 : 0;
          townDay(l);
          checkTown(l);
        }
      }),
      { numRuns: 30 },
    );
  }, 60000);

  it('gives the same town from the same plan', async () => {
    const plan = (await fc.sample(townPlan, { seed: 42, numRuns: 1 }))[0];
    const run = () => {
      const l = randomTown(plan);
      for (let day = 0; day < 120; day++) townDay(l);
      return JSON.stringify([
        l.s.stock,
        l.s.people,
        l.s.homeless,
        l.s.buildings.map((b) => [b.staff, b.built]),
      ]);
    };
    expect(run()).toBe(run());
  });
});
