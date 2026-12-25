// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HOUSE_LEVELS, NEED_ORDER } from '../../../src/content/houses';
import { K } from '../../../src/core/constants';
import { updateConstruction } from '../../../src/core/construction';
import { foodDays } from '../../../src/core/economy';
import { updateEvents } from '../../../src/core/events';
import {
  declinePatience,
  foodKinds,
  goodsSitesWaitFor,
  homeCapacity,
  needMet,
  needsMask,
  updateHousing,
} from '../../../src/core/housing';
import { ensureCache } from '../../../src/core/pathing';
import { buildingView } from '../../../src/core/selectors';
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

describe('homes: how many people each rank holds', () => {
  it('holds 5, 7, 9, 12 and 16 people at the five ranks', () => {
    expect(HOUSE_LEVELS.map((level) => level.capacity)).toEqual([5, 7, 9, 12, 16]);
    const l = village();
    const b = home(l, 0);
    [5, 7, 9, 12, 16].forEach((capacity, k) => {
      b.level = k + 1;
      expect(homeCapacity(l.ctx, b)).toBe(capacity);
    });
  });

  it('fills an empty home of each rank to its number and no further', () => {
    for (const [level, capacity] of [
      [1, 5],
      [2, 7],
      [3, 9],
    ] as const) {
      const l = village('standard', level);
      const b = home(l, 0, level);
      serve(l, 'well', 'market', 'shrine');
      Object.assign(l.s.stock, { grain: 400, fish: 400, pottery: 80, linen: 80, rations: 80 });
      l.s.arrivals = 40;
      homeDays(l, 3);
      expect(b.level, `rank ${level}`).toBe(level);
      expect(b.people, `rank ${level}`).toBe(capacity);
    }
  });
});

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

  it('eats what the stores hold from a granary within reach, fish as well as grain', () => {
    const l = village();
    const b = home(l);
    serve(l, 'granary');
    l.s.stock.grain = 10;
    l.s.stock.fish = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    expect(l.s.stock.grain).toBeCloseTo(10 - perDay(4) / 2, 9);
    expect(l.s.stock.fish).toBeCloseTo(10 - perDay(4) / 2, 9);
  });

  it('eats when the stores hold only fish, with a granary and no market', () => {
    // The first farming villages lived mainly on fish: stores full of fish must not leave them hungry.
    const l = village();
    const b = home(l, 5);
    serve(l, 'well', 'granary');
    l.s.stock.fish = 10;
    homeDays(l, 30);
    expect(needMet(b, 'food1')).toBe(true);
    expect(b.people).toBe(5);
    expect(b.needDays).toBeGreaterThanOrEqual(0);
    expect(l.s.stock.fish).toBeCloseTo(10 - 30 * perDay(5), 9);
    expect(l.s.hunger).toBe(0);
  });

  it('eats fish by the town centre alone, which serves as a granary', () => {
    const l = village();
    const b = home(l);
    addBuilding(l, 'townCentre', 14, 4);
    l.s.stock.fish = 10;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    expect(l.s.stock.fish).toBeCloseTo(10 - perDay(4), 9);
  });

  it('goes without by a granary that is not working, whatever is in store', () => {
    const l = village();
    const b = home(l);
    addBuilding(l, 'granary', 14, 4, { active: false, staff: 0 });
    l.s.stock.grain = 10;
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

  it('eats every food in proportion to what is in store', () => {
    const l = village();
    const b = home(l);
    serve(l, 'market');
    l.s.stock.grain = 30;
    l.s.stock.fish = 10;
    l.s.stock.dates = 20;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    const kept = 1 - perDay(4) / 60;
    expect(l.s.stock.grain).toBeCloseTo(30 * kept, 9);
    expect(l.s.stock.fish).toBeCloseTo(10 * kept, 9);
    expect(l.s.stock.dates).toBeCloseTo(20 * kept, 9);
    expect(l.s.stock.meat).toBe(0);
  });

  it('takes little of a scarce food, so that it lasts as long as the plentiful one', () => {
    const l = village();
    const b = home(l, 30); // one unit a day
    serve(l, 'market');
    l.s.stock.grain = 10;
    l.s.stock.fish = 0.1;
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    // With equal parts the fish was gone on the first day. Now a hundredth of the meal is fish.
    expect(l.s.stock.fish).toBeCloseTo(0.1 * (1 - 1 / 10.1), 9);
    expect(l.s.stock.grain).toBeCloseTo(10 * (1 - 1 / 10.1), 9);
    homeDays(l, 8);
    expect(l.s.stock.fish).toBeGreaterThan(0);
    expect(l.s.stock.fish / l.s.stock.grain).toBeCloseTo(0.01, 9);
    // The tenth day's meal is the last full one, and it empties both foods together.
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(true);
    homeDay(l);
    expect(needMet(b, 'food1')).toBe(false);
    expect(l.s.stock.fish).toBeCloseTo(0, 9);
    expect(l.s.stock.grain).toBeCloseTo(0, 9);
  });

  it('eats the same amount in all, however the foods are divided', () => {
    const l = village();
    home(l, 30);
    serve(l, 'market');
    l.s.stock.grain = 7;
    l.s.stock.fish = 2;
    l.s.stock.meat = 0.5;
    l.s.stock.dates = 0.25;
    homeDay(l);
    const left = l.s.stock.grain + l.s.stock.fish + l.s.stock.meat + l.s.stock.dates;
    expect(left).toBeCloseTo(9.75 - 1, 9);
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

  it('keeps its second food for as long as the first, with grain plentiful and fish scarce', () => {
    // The old trap: equal parts ate up the scarce food first, and the home fell back a rank for want
    // of a second kind of food while the granaries were full, turning a third of its people out.
    const l = village();
    const b = home(l, 7, 2);
    serve(l, 'well', 'market');
    l.s.stock.grain = 300;
    l.s.stock.fish = 20;
    l.s.stock.pottery = 50;
    const share = l.s.stock.fish / l.s.stock.grain;
    // With equal parts 20 fish fed seven people for 171 days at half their food each: gone long before
    // the grain. Play on until a third of all the food is left.
    const days = Math.floor((320 * 2) / 3 / perDay(7));
    for (let day = 0; day < days; day++) {
      homeDay(l);
      expect(needMet(b, 'food2')).toBe(true);
      expect(b.needDays).toBeGreaterThanOrEqual(0);
    }
    expect(b.level).toBe(2);
    expect(b.people).toBe(7);
    expect(l.s.homeless).toBe(0);
    expect(l.s.stock.fish / l.s.stock.grain).toBeCloseTo(share, 9);
    expect(l.s.stock.grain).toBeCloseTo(100, 0);
    expect(l.s.fx.some((f) => f.k === 'declined')).toBe(false);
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
    expect(homeCapacity(l.ctx, b)).toBe(7);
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

describe('homes: the king’s journeys', () => {
  /** A home of the second rank with all that the third asks for, and its bricks; it wants 2 wood. */
  function readyHome(l: Land): Building {
    const b = home(l, 4, 2);
    serve(l, 'well', 'market', 'shrine');
    Object.assign(l.s.stock, { grain: 100, fish: 100, pottery: 20, linen: 20, rations: 20, mudbrick: 14 });
    homeDays(l, K.upgradeDays - 1);
    expect(b.level).toBe(2);
    return b;
  }

  /** A village whose mission sends boats to Abu for 20 wood. */
  function withJourney(): Land {
    const l = village();
    const abu = { id: 'abu', days: 210, workers: 50, rations: 200, cost: { wood: 20 }, returns: {}, risk: 0 };
    return { ...l, ctx: { ...l.ctx, mission: { ...l.ctx.mission, expeditions: [abu] } } };
  }

  it('leaves the wood for a journey in the stores while the office stands, and says so', () => {
    const l = withJourney();
    addBuilding(l, 'expeditionOffice', 40, 4);
    const b = readyHome(l);
    l.s.stock.wood = 21;
    homeDays(l, 5);
    expect(b.level).toBe(2);
    expect(l.s.stock.wood).toBe(21);
    // The card asks for what is truly wanting: one more, beside the twenty for the boats.
    expect(buildingView(l.s, l.ctx, b.id)?.advice).toMatchObject({
      key: 'line.adviceMaterials',
      args: { good: 'good.wood', n: 1 },
    });
    l.s.stock.wood = 22;
    homeDay(l);
    expect(b.level).toBe(3);
    expect(l.s.stock.wood).toBe(20);
  });

  it('takes the wood once the boats are away, or where no office stands', () => {
    const away = withJourney();
    addBuilding(away, 'expeditionOffice', 40, 4);
    away.s.trade.expeditions.push({ dest: 'abu', daysLeft: 100, workers: 50, outcome: 1 });
    for (const l of [away, withJourney()]) {
      const b = readyHome(l);
      l.s.stock.wood = 2;
      homeDays(l, 5);
      expect(b.level).toBe(3);
      expect(l.s.stock.wood).toBe(0);
    }
  });
});

describe('homes: building sites come before improvements', () => {
  /** A hut that has waited its twenty days and needs only its ten mud bricks. */
  function waitingHut(l: Land): Building {
    const b = home(l);
    serve(l, 'well', 'market');
    l.s.stock.grain = 100;
    l.s.stock.fish = 100;
    l.s.stock.pottery = 20;
    homeDays(l, K.upgradeDays);
    expect(b.needDays).toBe(K.upgradeDays);
    return b;
  }

  /** A site placed and not yet paid for. */
  function site(l: Land, type: BuildingId, over: Partial<Building> = {}): Building {
    return addBuilding(l, type, 40, 4, { built: 0, paid: false, staff: 0, active: false, ...over });
  }

  it('leaves the mud bricks alone while a site is waiting for mud bricks', () => {
    const l = village();
    const b = waitingHut(l);
    const granary = site(l, 'granary'); // 30 mud bricks and 4 wood
    l.s.stock.mudbrick = 25;
    expect([...goodsSitesWaitFor(l.s, l.ctx)].sort()).toEqual(['mudbrick', 'wood']);
    homeDays(l, 10);
    expect(b.level).toBe(1);
    expect(b.needDays).toBe(K.upgradeDays);
    expect(l.s.stock.mudbrick).toBe(25);
    // Once the site has its materials the home is free to take what is left.
    granary.paid = true;
    homeDay(l);
    expect(b.level).toBe(2);
    expect(l.s.stock.mudbrick).toBe(15);
  });

  it('pays for the granary site before any home improves, as the bricks come in', () => {
    // The old trap: with five bricks made a day, the homes took every ten as they came and the
    // granary site never saw its thirty.
    const l = village();
    const huts = [waitingHut(l), home(l, 4, 1, 20, 12), home(l, 4, 1, 26, 12)];
    homeDays(l, K.upgradeDays);
    const granary = site(l, 'granary');
    l.s.stock.wood = 4;
    let paidOn = 0;
    let improvedOn = 0;
    for (let day = 1; day <= 12; day++) {
      l.s.stock.mudbrick += 5;
      updateConstruction(l.s, l.ctx);
      homeDay(l);
      if (paidOn === 0 && granary.paid) paidOn = day;
      if (improvedOn === 0 && huts.some((b) => b.level === 2)) improvedOn = day;
    }
    expect(paidOn).toBe(6); // thirty bricks at five a day
    expect(improvedOn).toBe(8); // the next ten after that
    expect(huts.filter((b) => b.level === 2)).toHaveLength(3);
  });

  it('is not held back by a site that costs other materials', () => {
    const l = village();
    const b = waitingHut(l);
    site(l, 'market'); // reeds and wood
    l.s.stock.mudbrick = 10;
    homeDay(l);
    expect(b.level).toBe(2);
  });

  it('is held back from the next rank by a site that waits for wood', () => {
    const l = village();
    const b = waitingHut(l);
    serve(l, 'shrine');
    l.s.stock.mudbrick = 10;
    l.s.stock.linen = 20;
    l.s.stock.rations = 20;
    homeDay(l);
    expect(b.level).toBe(2);
    const market = site(l, 'market');
    l.s.stock.mudbrick = 14;
    l.s.stock.wood = 2; // enough for the home, and wanted by the market site with its reeds
    homeDays(l, K.upgradeDays + 5);
    expect(b.level).toBe(2);
    expect(l.s.stock.wood).toBe(2);
    market.paused = true;
    homeDay(l);
    expect(b.level).toBe(3);
  });

  it('is not held back by a site that is switched off, paid for, or a great work', () => {
    for (const over of [{ paused: true }, { paid: true }] as const) {
      const l = village();
      const b = waitingHut(l);
      site(l, 'granary', over);
      l.s.stock.mudbrick = 10;
      homeDay(l);
      expect(b.level, JSON.stringify(over)).toBe(2);
    }
    const l = village();
    const b = waitingHut(l);
    site(l, 'mastaba'); // great works haul their own materials and reserve nothing
    l.s.stock.mudbrick = 10;
    homeDay(l);
    expect(b.level).toBe(2);
  });

  it('says on the card of the home that sites are served first', () => {
    const l = village();
    const b = waitingHut(l);
    site(l, 'granary');
    l.s.stock.mudbrick = 25;
    homeDay(l);
    expect(buildingView(l.s, l.ctx, b.id)?.advice).toEqual({ key: 'line.adviceSitesFirst', tone: 'warn' });
  });
});

describe('homes: declining', () => {
  /** A full mud-brick house with all it needs except pottery. */
  function houseWithoutPots(l: Land): Building {
    const b = home(l, 7, 2);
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
    expect(b.people).toBe(5);
    expect(l.s.homeless).toBe(2);
    expect(l.s.people).toBe(5);
    expect(l.s.fx).toContainEqual({ k: 'declined', id: b.id });
    expect(b.needDays).toBe(0);
  });

  it('warns from the eleventh day, falls back on the thirtieth, and those turned out wait thirty more', () => {
    const l = village();
    const b = houseWithoutPots(l);
    const day = (): void => {
      homeDay(l);
      updateEvents(l.s, l.ctx);
    };
    const decline = () => l.s.events.alerts.find((a) => a.kind === 'decline');
    for (let k = 0; k < 10; k++) day();
    expect(decline()).toBeUndefined();
    // More than a third of the thirty days gone: the alert names what the home lacks, with time to act.
    day();
    expect(decline()).toEqual({ kind: 'decline', n: 1, need: 'pottery', tile: 9 * 60 + 21 });
    for (let k = 0; k < 18; k++) day();
    expect(b.level).toBe(2);
    expect(decline()?.need).toBe('pottery');
    day();
    expect(b.level).toBe(1);
    expect(l.s.homeless).toBe(2);
    // A hut asks for no pottery: nothing is lacking now, and the warning goes.
    expect(decline()).toBeUndefined();
    // The two turned out wait thirty days for a place, not ten, before they go down the river. The
    // day they were turned out was the first; a hut finished on the thirtieth still takes them in.
    for (let k = 0; k < K.homelessLeaveDays - 2; k++) day();
    expect(l.s.homeless).toBe(2);
    const hut = home(l, 0, 1, 20, 12);
    day();
    expect(l.s.homeless).toBe(0);
    expect(hut.people).toBe(2);
    expect(l.s.events.log.some((e) => e.key === 'log.homelessLeft')).toBe(false);
  });

  it('gives no warning when pottery comes back in time', () => {
    const l = village();
    const b = houseWithoutPots(l);
    homeDays(l, 15);
    updateEvents(l.s, l.ctx);
    expect(l.s.events.alerts.map((a) => a.kind)).toContain('decline');
    l.s.stock.pottery = 10;
    homeDay(l);
    updateEvents(l.s, l.ctx);
    expect(l.s.events.alerts.map((a) => a.kind)).not.toContain('decline');
    expect(b.level).toBe(2);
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
    expect(b.people).toBe(5);
    // Those who found no place went on down the river.
    expect(l.s.arrivals).toBeLessThan(1);
    homeDays(l, 20);
    expect(b.people).toBe(5);
    expect(l.s.people).toBe(5);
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
    expect(b.people).toBe(5);
    expect(l.s.homeless).toBe(0);
    expect(l.s.fx).toContainEqual({ k: 'arrivals', n: 2 });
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

  it('sends the homeless away after thirty days without a place', () => {
    expect(K.homelessLeaveDays).toBe(30);
    const l = village();
    const b = home(l, 5);
    serve(l, 'well', 'granary');
    l.s.stock.grain = 100;
    l.s.homeless = 5;
    homeDays(l, K.homelessLeaveDays - 1);
    expect(l.s.homeless).toBe(5);
    homeDay(l);
    expect(l.s.homeless).toBe(0);
    expect(b.people).toBe(5);
    expect(l.s.events.log.some((e) => e.key === 'log.homelessLeft' && e.args?.n === 5)).toBe(true);
  });

  it('starts the count again when everyone has found a place', () => {
    const l = village();
    home(l, 5);
    serve(l, 'well', 'granary');
    l.s.stock.grain = 100;
    l.s.homeless = 2;
    homeDays(l, 6);
    const hut = home(l, 0, 1, 20, 12);
    homeDay(l);
    expect(hut.people).toBe(2);
    hut.people = 5;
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
