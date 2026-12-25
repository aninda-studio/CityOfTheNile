// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { updateEvents } from '../../../src/core/events';
import { fieldHandsAsked, servingOrder, updateLabour, workersToday } from '../../../src/core/labour';
import { type Building, Crop, Feature, type LabourCategory, Terrain } from '../../../src/core/types';
import { addBuilding, addHome, flatMap, type Land, land, landMission } from './helpers';

const PERET = 130;
const AKHET = 10;

/** Dry sand, well above any flood, with one home holding twice as many people as workers wanted. */
function townWith(workers: number, day = PERET): Land {
  const l = land(flatMap(40, 24, 30, Terrain.Sand));
  l.s.day = day;
  // Stores with room: a workplace with nowhere to put its work is sent no hands.
  l.s.capacity = { food: 4000, goods: 4000, bulk: 4000 };
  addHome(l, 0, 0, workers * 2);
  return l;
}

/** A finished workplace that has not been given anybody yet. */
function workplace(l: Land, type: Building['type'], x: number, y: number, over: Partial<Building> = {}) {
  return addBuilding(l, type, x, y, { staff: 0, active: false, ...over });
}

function setPriority(l: Land, ...order: LabourCategory[]): void {
  order.forEach((c, i) => {
    l.s.labour.priority[c] = i + 1;
  });
}

/** Marks damp grain fields on a row of tiles, ready to be sown in Peret. */
function dampFields(l: Land, tiles: number, y = 20): void {
  for (let x = 0; x < tiles; x++) {
    const i = y * l.s.map.w + x;
    l.s.map.terrain[i] = Terrain.Soil;
    l.s.map.crop[i] = Crop.Grain;
    l.s.map.wet[i] = 100;
  }
}

describe('labour: the pool of workers', () => {
  it('is half the people of the town, rounded down', () => {
    const l = land(flatMap(20, 12, 30, Terrain.Sand));
    addHome(l, 0, 0, 7);
    addHome(l, 4, 0, 4);
    expect(workersToday(l.s)).toBe(5);
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.workers).toBe(5);
    expect(l.s.labour.free).toBe(5);
  });

  it('counts the people who have lost their home and wait for another', () => {
    const l = land(flatMap(20, 12, 30, Terrain.Sand));
    addHome(l, 0, 0, 7);
    l.s.homeless = 4;
    expect(workersToday(l.s)).toBe(5);
  });

  it('leaves out the workers away on an expedition', () => {
    const l = townWith(20);
    l.s.trade.expeditions.push({ dest: 'sinai', daysLeft: 50, workers: 8, outcome: 1 });
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.workers).toBe(12);
  });

  it('never goes below nought', () => {
    const l = townWith(3);
    l.s.trade.expeditions.push({ dest: 'sinai', daysLeft: 50, workers: 30, outcome: 1 });
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.workers).toBe(0);
  });
});

describe('labour: who asks for hands', () => {
  it('counts the jobs of finished, switched-on workplaces by kind of work', () => {
    const l = townWith(40);
    workplace(l, 'fishery', 6, 0); // food, 4
    workplace(l, 'market', 9, 0); // services, 3
    workplace(l, 'potter', 12, 0); // crafts, 3
    workplace(l, 'reedCutter', 15, 0, { paused: true });
    workplace(l, 'garden', 18, 0, { built: 0.5 }); // a site, paid for: one builder
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand).toEqual({ food: 4, services: 3, crafts: 3, building: 1, works: 0 });
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 3, crafts: 3, building: 1, works: 0 });
    expect(l.s.labour.free).toBe(29);
  });

  it('asks nothing for a workplace whose inputs are not in store', () => {
    const l = townWith(40);
    const bakery = workplace(l, 'bakery', 6, 0);
    const weaver = workplace(l, 'weaver', 10, 0);
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.food).toBe(0);
    expect(l.s.labour.demand.crafts).toBe(0);
    expect(bakery.active).toBe(false);
    l.s.stock.grain = 20;
    l.s.stock.flax = 3;
    updateLabour(l.s, l.ctx);
    expect(bakery.staff).toBe(5);
    expect(weaver.staff).toBe(4);
    expect(bakery.active).toBe(true);
  });

  it('asks nothing for a workplace under water, unless water does it no harm', () => {
    const l = townWith(40);
    const garden = workplace(l, 'garden', 6, 0);
    const fishery = workplace(l, 'fishery', 9, 0);
    for (const b of [garden, fishery]) l.s.map.water[b.y * l.s.map.w + b.x] = 1;
    updateLabour(l.s, l.ctx);
    expect(garden.staff).toBe(0);
    expect(garden.active).toBe(false);
    expect(fishery.staff).toBe(4);
    expect(l.s.labour.demand.food).toBe(4);
  });

  it('asks nothing for a workplace when the stores can take none of what it makes', () => {
    const l = townWith(40);
    const fishery = workplace(l, 'fishery', 6, 0);
    const potter = workplace(l, 'potter', 9, 0);
    // The stores hold all the fish they may, and the goods store is full to the roof.
    l.s.stock.fish = l.s.capacity.food * K.madeFoodShareMax;
    l.s.stock.copper = l.s.capacity.goods;
    updateLabour(l.s, l.ctx);
    expect([fishery.staff, potter.staff]).toEqual([0, 0]);
    expect(l.s.labour.demand).toMatchObject({ food: 0, crafts: 0 });
    // The hands they do not need are free for other work.
    expect(l.s.labour.free).toBe(40);
  });

  it('asks for part of a crew when there is room for part of a day of work', () => {
    const l = townWith(40);
    const first = workplace(l, 'fishery', 6, 0);
    const second = workplace(l, 'fishery', 9, 0);
    // Room for what one wharf lands in 1.4 days of Peret (4 fish in 3 days, times 1.1).
    const aDay = (4 / 3) * 1.1;
    l.s.stock.fish = l.s.capacity.food * K.madeFoodShareMax - 1.4 * aDay;
    updateLabour(l.s, l.ctx);
    // The first wharf has its whole crew; the second is sent the two hands that 0.4 of a day needs.
    expect([first.staff, second.staff]).toEqual([4, 2]);
  });

  it('asks nothing for a fourth made food when the made foods together have their three quarters', () => {
    const l = townWith(40);
    const fishery = workplace(l, 'fishery', 6, 0);
    const pasture = workplace(l, 'pasture', 9, 0);
    const bakery = workplace(l, 'bakery', 13, 0);
    l.s.stock.grain = 100;
    // Fish, vegetables and dates hold a quarter each: three quarters in all, and a quarter kept for grain.
    for (const food of ['fish', 'vegetables', 'dates'] as const) {
      l.s.stock[food] = l.s.capacity.food * K.madeFoodShareMax;
    }
    updateLabour(l.s, l.ctx);
    expect([fishery.staff, pasture.staff, bakery.staff]).toEqual([0, 0, 0]);
    expect(l.s.labour.demand.food).toBe(0);
  });

  it('counts the room for made foods down across the workplaces that share it', () => {
    const l = townWith(40);
    const pasture = workplace(l, 'pasture', 6, 0);
    const camp = workplace(l, 'huntersCamp', 10, 0);
    const garden = workplace(l, 'garden', 13, 0, { hp: 100 });
    // Room in all for what the pasture makes in a day (2 meat in 6 days) and a little over.
    const aDay = 2 / 6;
    l.s.stock.fish = l.s.capacity.food * K.madeFoodShareMax;
    l.s.stock.dates = l.s.capacity.food * K.madeFoodShareMax;
    l.s.stock.vegetables = l.s.capacity.food * K.madeFoodShareMax - 1.2 * aDay;
    updateLabour(l.s, l.ctx);
    // The pasture has its whole crew; the hunters, who come next, are sent one hand for the fifth of
    // a day that is left; the garden, last, finds no room at all though its own quarter is not full.
    expect(pasture.staff).toBe(3);
    expect(camp.staff).toBe(1);
    expect(garden.staff).toBe(0);
  });

  it('asks for the fields only what sowing, care and harvest need today', () => {
    const l = townWith(40);
    dampFields(l, 30);
    updateLabour(l.s, l.ctx);
    // 30 tiles to sow at 2 labour-days each, spread over 15 days.
    expect(l.s.labour.demand.food).toBe(4);
    expect(l.s.labour.farmHands).toBe(4);
    l.s.map.cropStage.fill(2, 20 * l.s.map.w, 20 * l.s.map.w + 30); // growing
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.food).toBe(Math.ceil(30 * K.careWork));
    l.s.map.cropStage.fill(3, 20 * l.s.map.w, 20 * l.s.map.w + 30); // ripe
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.food).toBe(8);
  });

  it('asks nothing for fields in Akhet, when there is nothing to do', () => {
    const l = townWith(40, AKHET);
    dampFields(l, 30);
    for (let x = 0; x < 30; x++) l.s.map.water[20 * l.s.map.w + x] = 1;
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.food).toBe(0);
    expect(l.s.labour.farmHands).toBe(0);
  });

  it('needs fewer sowers once oxen draw the plough', () => {
    const l = townWith(40);
    dampFields(l, 30);
    l.s.knowledge.known.push('oxPlough');
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.food).toBe(4); // no herd yet
    workplace(l, 'pasture', 6, 0);
    updateLabour(l.s, l.ctx);
    // 30 * 2 * 0.6 / 15 = 2.4, so three sowers, and three herders.
    expect(l.s.labour.farmHands).toBe(3);
    expect(l.s.labour.demand.food).toBe(6);
  });

  it('asks for builders by the work left on sites, the tiles planned and the buildings damaged', () => {
    const l = townWith(100);
    l.s.stock.mudbrick = 100;
    l.s.stock.wood = 20;
    const granary = workplace(l, 'granary', 6, 0, { built: 0, paid: false }); // 40 labour-days
    const hut = workplace(l, 'house', 10, 0, { built: 0.5, paid: true }); // 2 labour-days left
    const big = workplace(l, 'temple', 14, 0, { built: 0, paid: true }); // 400 labour-days
    workplace(l, 'potter', 20, 0, { hp: 60 });
    for (let x = 0; x < 10; x++) l.s.map.plan[23 * l.s.map.w + x] = Feature.Dike;
    updateLabour(l.s, l.ctx);
    expect(granary.staff).toBe(7);
    expect(hut.staff).toBe(1);
    expect(big.staff).toBe(K.siteCrewMax);
    expect(l.s.labour.demand.building).toBe(7 + 1 + 12 + 2 + 5);
    expect(l.s.labour.buildHands).toBe(27);
    expect(granary.active).toBe(false);
  });

  it('never asks for more than sixty diggers', () => {
    const l = townWith(200);
    l.s.map.plan.fill(Feature.Canal, 0, 400);
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.building).toBe(60);
  });

  it('asks nothing for a site that waits for materials or stands in water', () => {
    const l = townWith(40);
    const unpaid = workplace(l, 'granary', 6, 0, { built: 0, paid: false });
    const wet = workplace(l, 'house', 10, 0, { built: 0, paid: true });
    l.s.map.water[wet.y * l.s.map.w + wet.x] = 1;
    updateLabour(l.s, l.ctx);
    expect(unpaid.staff).toBe(0);
    expect(l.s.labour.demand.building).toBe(0);
  });
});

describe('labour: sharing by priority', () => {
  /** Food 4, services 3, crafts 3, building 7. */
  function fourKinds(workers: number): Land {
    const l = townWith(workers);
    workplace(l, 'fishery', 6, 0);
    workplace(l, 'market', 9, 0);
    workplace(l, 'potter', 12, 0);
    workplace(l, 'granary', 15, 0, { built: 0, paid: true });
    return l;
  }

  it('gives every kind of work half of what it asks, in rank order, before any gets it all', () => {
    const l = fourKinds(8);
    updateLabour(l.s, l.ctx);
    // Services 1.5, food 2 and building 3.5 have their halves; the last hand goes to the crafts.
    expect(l.s.labour.assigned).toEqual({ food: 2, services: 1.5, crafts: 1, building: 3.5, works: 0 });
    expect(l.s.labour.free).toBe(0);
  });

  it('then fills the kinds of work in rank order until the pool is empty', () => {
    const l = fourKinds(12);
    updateLabour(l.s, l.ctx);
    // The halves take 8.5 hands; the other 3.5 fill the services and the food, first in the order.
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 3, crafts: 1.5, building: 3.5, works: 0 });
    expect(l.s.labour.free).toBe(0);
  });

  it('follows the order the player sets', () => {
    const l = fourKinds(12);
    setPriority(l, 'building', 'crafts', 'food', 'services', 'works');
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.assigned).toEqual({ food: 2, services: 1.5, crafts: 1.5, building: 7, works: 0 });
    expect(l.s.labour.buildHands).toBe(7);
  });

  it('keeps wharves and markets both working when a town has lost half its people', () => {
    const l = townWith(8);
    const wharves = [0, 1].map((i) => workplace(l, 'fishery', 6 + i * 3, 0)); // 8 hands
    const markets = [0, 1].map((i) => workplace(l, 'market', 6 + i * 3, 4)); // 6 hands
    updateLabour(l.s, l.ctx);
    // Services come first by default, yet they do not take the hands that keep the food coming in.
    expect(l.s.labour.assigned).toMatchObject({ services: 4, food: 4 });
    expect(wharves.map((b) => b.active)).toEqual([true, true]);
    // The older market is staffed in full; a market with a third of its staff would serve nobody.
    expect(markets.map((b) => b.staff)).toEqual([3, 1]);
    expect(markets.map((b) => b.active)).toEqual([true, false]);
  });

  it('does not let the excused starve a hamlet: half the food work comes first if it is ranked first', () => {
    const l = townWith(6);
    setPriority(l, 'food', 'services', 'crafts', 'building', 'works');
    const wharves = [0, 1].map((i) => workplace(l, 'fishery', 6 + i * 3, 0)); // 8 hands
    for (const i of [0, 1, 2, 3]) workplace(l, 'physician', 6 + i * 3, 8); // 8 hands, all excused
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.assigned).toMatchObject({ food: 4, services: 2 });
    expect(wharves.map((b) => b.active)).toEqual([true, true]);
  });

  it('gives every asker in a kind of work the same share of what it asked for', () => {
    const l = townWith(5);
    const a = workplace(l, 'fishery', 6, 0); // 4
    const b = workplace(l, 'fishery', 9, 0); // 4
    const c = workplace(l, 'garden', 12, 0); // 2
    updateLabour(l.s, l.ctx);
    expect([a.staff, b.staff, c.staff]).toEqual([2, 2, 1]);
    expect(l.s.labour.assigned.food).toBe(5);
    // Exactly half the jobs filled is enough to keep a place working.
    expect([a.active, b.active, c.active]).toEqual([true, true, true]);
  });

  it('shares between fields and food workplaces in the same way', () => {
    const l = townWith(6);
    dampFields(l, 30); // 4 hands
    const fishery = workplace(l, 'fishery', 6, 0); // 4 hands
    const second = workplace(l, 'fishery', 9, 0); // 4 hands
    updateLabour(l.s, l.ctx);
    // The fields may call on half of the six workers, so 11 hands are asked for and 6 given.
    expect(l.s.labour.demand.food).toBe(11);
    expect(l.s.labour.farmHands).toBeCloseTo((3 * 6) / 11, 9);
    expect(fishery.staff).toBeCloseTo((4 * 6) / 11, 9);
    expect(second.staff).toBeCloseTo((4 * 6) / 11, 9);
  });

  it('never lets the fields call on more than their share of the workers', () => {
    const l = townWith(20);
    dampFields(l, 150); // 20 hands by the rule of the fields
    const market = workplace(l, 'market', 6, 0);
    updateLabour(l.s, l.ctx);
    expect(fieldHandsAsked(l.s, 20)).toBe(20 * K.fieldsShareMax);
    expect(l.s.labour.farmHands).toBe(10);
    // The market keeps its staff through sowing and harvest, so homes can still draw their food.
    expect(market.staff).toBe(3);
    expect(market.active).toBe(true);
  });

  it('marks a workplace with under half its staff as not working', () => {
    const l = townWith(1);
    const fishery = workplace(l, 'fishery', 6, 0);
    updateLabour(l.s, l.ctx);
    expect(fishery.staff).toBe(1);
    expect(fishery.active).toBe(false);
  });

  it('keeps places that need nobody working, but not sites or ruins', () => {
    const l = townWith(0);
    const well = workplace(l, 'well', 6, 0);
    const site = workplace(l, 'well', 8, 0, { built: 0.4 });
    const off = workplace(l, 'well', 10, 0, { paused: true });
    const ruin = workplace(l, 'well', 12, 0, { hp: 0 });
    updateLabour(l.s, l.ctx);
    expect([well.active, site.active, off.active, ruin.active]).toEqual([true, false, false, false]);
  });
});

describe('labour: call-up for great works', () => {
  /** A mastaba under way (40 hands), a fishery (4) and a market (3), with great works ranked first. */
  function withWorks(workers: number, day: number): { l: Land; tomb: Building } {
    const l = townWith(workers, day);
    workplace(l, 'fishery', 6, 0);
    workplace(l, 'market', 9, 0);
    const tomb = workplace(l, 'mastaba', 12, 0, { built: 0 });
    setPriority(l, 'works', 'food', 'services', 'crafts', 'building');
    return { l, tomb };
  }

  it('serves great works at their rank during Akhet by default', () => {
    const { l, tomb } = withWorks(30, AKHET);
    updateLabour(l.s, l.ctx);
    expect(servingOrder(l.s)[0]).toBe('works');
    // Half crews first (20, 2 and 1.5), then the great work, first in the order, takes the rest.
    expect(l.s.labour.assigned).toEqual({ food: 2, services: 1.5, crafts: 0, building: 0, works: 26.5 });
    expect(l.s.labour.worksHands).toBe(26.5);
    expect(tomb.staff).toBe(26.5);
  });

  it('gives great works only what is left outside Akhet', () => {
    const { l } = withWorks(30, PERET);
    updateLabour(l.s, l.ctx);
    expect(servingOrder(l.s)).toEqual(['food', 'services', 'crafts', 'building', 'works']);
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 3, crafts: 0, building: 0, works: 23 });
    expect(l.s.labour.worksHands).toBe(23);
  });

  it('serves great works at their rank all year when the call-up is for all year', () => {
    const { l } = withWorks(30, PERET);
    l.s.labour.callUp = 'always';
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.assigned.works).toBe(26.5);
    expect(l.s.labour.assigned.food).toBe(2);
  });

  it('never calls anyone up when the call-up is switched off, even in Akhet', () => {
    const { l } = withWorks(30, AKHET);
    l.s.labour.callUp = 'never';
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 3, crafts: 0, building: 0, works: 23 });
  });

  it('never takes the people who are excused: physicians, judges, priests, guards, teachers, scribes', () => {
    // Called up and ranked first of all, the tomb asks for more hands than the town has.
    const { l } = withWorks(24, AKHET);
    const excused = (['physician', 'court', 'shrine', 'guardPost'] as const).map((type, i) =>
      workplace(l, type, 6 + i * 3, 6),
    ); // 2, 2, 1 and 2 hands
    updateLabour(l.s, l.ctx);
    expect(excused.map((b) => b.staff)).toEqual([2, 2, 1, 2]);
    expect(excused.every((b) => b.active)).toBe(true);
    // Then half crews for the wharf (2) and the market (1.5); the tomb has all the rest.
    expect(l.s.labour.assigned).toMatchObject({ services: 8.5, food: 2, works: 13.5 });
  });

  it('leaves the excused their places in a town whose services ask for more than half its hands', () => {
    const { l } = withWorks(30, AKHET);
    setPriority(l, 'services', 'food', 'crafts', 'building', 'works');
    const markets = [0, 1, 2, 3].map((i) => workplace(l, 'market', 6 + i * 3, 6)); // 12 hands
    const physicians = [0, 1, 2].map((i) => workplace(l, 'physician', 6 + i * 3, 9)); // 6 hands
    updateLabour(l.s, l.ctx);
    // The newest places of all, yet the first to be staffed; the older markets keep half of theirs.
    expect(physicians.map((b) => b.staff)).toEqual([2, 2, 2]);
    expect(l.s.labour.assigned.services).toBe(6 + 7.5);
    expect(markets.filter((b) => b.active).length).toBeGreaterThan(0);
  });

  it('gives a great work no more than its largest crew, and a finished or halted one nobody', () => {
    const { l, tomb } = withWorks(100, AKHET);
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.works).toBe(40);
    expect(tomb.staff).toBe(40);
    expect(tomb.active).toBe(false);
    tomb.paused = true;
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.works).toBe(0);
    tomb.paused = false;
    tomb.built = 1;
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.works).toBe(0);
    // A finished great work has no jobs, so it counts as working without anyone.
    expect(tomb.active).toBe(true);
  });

  it('calls nobody to a great work that waits for materials, and leaves those hands to other work', () => {
    const { l, tomb } = withWorks(30, AKHET);
    const potter = workplace(l, 'potter', 20, 0);
    // The chamber needs mud bricks and wood, and the stores hold neither.
    tomb.stage = 1;
    tomb.stageWork = 0;
    tomb.delivered = {};
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.works).toBe(0);
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 3, crafts: 3, building: 0, works: 0 });
    expect(tomb.staff).toBe(0);
    expect(potter.staff).toBe(3);
    expect(l.s.labour.free).toBe(20);
    // With bricks in store there is hauling to do, and the great work is first in the order again.
    l.s.stock.mudbrick = 50;
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.demand.works).toBe(40);
    expect(l.s.labour.assigned.works).toBeGreaterThan(20);
    expect(tomb.staff).toBe(l.s.labour.assigned.works);
  });
});

describe('labour: a stoppage', () => {
  it('serves nothing but food', () => {
    const l = townWith(30, AKHET);
    const fishery = workplace(l, 'fishery', 6, 0);
    const market = workplace(l, 'market', 9, 0);
    const potter = workplace(l, 'potter', 12, 0);
    workplace(l, 'granary', 15, 0, { built: 0, paid: true });
    workplace(l, 'mastaba', 20, 0, { built: 0 });
    l.s.maat.strike = 5;
    updateLabour(l.s, l.ctx);
    expect(l.s.labour.assigned).toEqual({ food: 4, services: 0, crafts: 0, building: 0, works: 0 });
    expect(l.s.labour.demand.services).toBe(3);
    expect(l.s.labour.free).toBe(26);
    expect(l.s.labour.buildHands).toBe(0);
    expect(l.s.labour.worksHands).toBe(0);
    expect(fishery.active).toBe(true);
    expect([market.active, potter.active]).toEqual([false, false]);
  });

  it('ends with the stoppage', () => {
    const l = townWith(30);
    const market = workplace(l, 'market', 9, 0);
    l.s.maat.strike = 1;
    updateLabour(l.s, l.ctx);
    expect(market.staff).toBe(0);
    l.s.maat.strike = 0;
    updateLabour(l.s, l.ctx);
    expect(market.staff).toBe(3);
  });
});

describe('labour: a shaduf', () => {
  /** Soil with a strip of river on the west and a shaduf that asks for its one hand. */
  function shadufAt(x: number): { l: Land; shaduf: Building } {
    const map = flatMap(30, 12, 30, Terrain.Soil);
    for (let y = 0; y < map.h; y++) {
      map.terrain[y * map.w] = Terrain.Water;
      map.water[y * map.w] = 1;
    }
    const l = land(map);
    l.s.day = PERET;
    l.s.capacity = { food: 4000, goods: 4000, bulk: 4000 };
    addHome(l, 20, 8, 10);
    return { l, shaduf: workplace(l, 'shaduf', x, 4) };
  }

  it('beside the river lifts all year', () => {
    const { l, shaduf } = shadufAt(1);
    updateLabour(l.s, l.ctx);
    expect([shaduf.staff, shaduf.active]).toEqual([1, true]);
  });

  it('beside a canal lifts only while the canal carries water', () => {
    const { l, shaduf } = shadufAt(10);
    const canal = 4 * l.s.map.w + 11;
    l.s.map.feature[canal] = Feature.Canal;
    updateLabour(l.s, l.ctx);
    // A dry canal: nothing to lift, the hand is free for other work, and nobody is said to be short.
    expect([shaduf.staff, shaduf.active, shaduf.idleDays]).toEqual([0, false, undefined]);
    expect(l.s.labour.free).toBe(5);
    l.s.map.water[canal] = 1;
    updateLabour(l.s, l.ctx);
    expect([shaduf.staff, shaduf.active]).toEqual([1, true]);
    l.s.map.water[canal] = 0;
    updateLabour(l.s, l.ctx);
    expect(shaduf.active).toBe(false);
  });

  it('beside a finished well lifts all year', () => {
    const { l, shaduf } = shadufAt(10);
    const well = addBuilding(l, 'well', 11, 4, { built: 0.5 });
    updateLabour(l.s, l.ctx);
    expect(shaduf.active).toBe(false);
    well.built = 1;
    updateLabour(l.s, l.ctx);
    expect(shaduf.active).toBe(true);
  });
});

describe('labour: a workplace that stands idle for want of hands', () => {
  /** One day of the labour step and of the alerts, as the day step runs them. */
  function day(l: Land): void {
    l.s.day += 1;
    updateLabour(l.s, l.ctx);
    updateEvents(l.s, l.ctx);
  }
  const shortAlert = (l: Land) => l.s.events.alerts.find((a) => a.kind === 'noWorkers');

  it('raises the alert only after ten days running, and drops it the day the place is staffed', () => {
    // Three workers: the older market is staffed in full and the newer one gets nobody.
    const l = townWith(3);
    const older = workplace(l, 'market', 9, 0);
    const newer = workplace(l, 'market', 12, 0);
    for (let d = 1; d < K.shortOfHandsDays; d++) {
      day(l);
      expect([older.idleDays, newer.idleDays]).toEqual([undefined, d]);
      expect(shortAlert(l)).toBeUndefined();
    }
    day(l);
    expect(newer.idleDays).toBe(K.shortOfHandsDays);
    expect(shortAlert(l)).toEqual({ kind: 'noWorkers', tile: -1, n: 3 });
    day(l);
    expect(shortAlert(l)).toBeDefined();
    // More people move in: the market is staffed, and the alert goes at once.
    addHome(l, 4, 0, 6);
    day(l);
    expect([newer.staff, newer.active, newer.idleDays]).toEqual([3, true, undefined]);
    expect(shortAlert(l)).toBeUndefined();
  });

  it('starts the count afresh after a single day with hands', () => {
    const l = townWith(3);
    workplace(l, 'market', 9, 0);
    const newer = workplace(l, 'market', 12, 0);
    for (let d = 0; d < K.shortOfHandsDays - 1; d++) day(l);
    const guests = addHome(l, 4, 0, 6);
    day(l);
    expect(newer.idleDays).toBeUndefined();
    guests.people = 0;
    l.s.people -= 6;
    for (let d = 0; d < K.shortOfHandsDays - 1; d++) day(l);
    expect(newer.idleDays).toBe(K.shortOfHandsDays - 1);
    expect(shortAlert(l)).toBeUndefined();
  });

  it('says nothing of thin crews: a town a few hands short is not worth an alert', () => {
    // Six hands for three potters that ask for nine: each works on a thinned crew.
    const l = townWith(6);
    const shops = [
      workplace(l, 'potter', 9, 0),
      workplace(l, 'potter', 12, 0),
      workplace(l, 'potter', 15, 0),
    ];
    for (let d = 0; d < K.shortOfHandsDays * 3; d++) day(l);
    expect(l.s.labour.demand.crafts).toBeGreaterThan(l.s.labour.assigned.crafts);
    expect(shops.map((b) => b.active)).toEqual([true, true, true]);
    expect(shops.map((b) => b.idleDays)).toEqual([undefined, undefined, undefined]);
    expect(shortAlert(l)).toBeUndefined();
  });

  it('does not count a place that asked for nobody', () => {
    const l = townWith(3);
    workplace(l, 'market', 9, 0);
    const off = workplace(l, 'market', 12, 0, { paused: true });
    // A wharf with no room in the stores for its fish sends its crew away of its own accord.
    l.s.capacity = { food: 0, goods: 4000, bulk: 4000 };
    const wharf = workplace(l, 'fishery', 20, 0);
    for (let d = 0; d < K.shortOfHandsDays + 2; d++) day(l);
    expect([off.staff, off.idleDays]).toEqual([0, undefined]);
    expect([wharf.staff, wharf.idleDays]).toEqual([0, undefined]);
    expect(shortAlert(l)).toBeUndefined();
  });

  it('keeps quiet during a stoppage, when the missing hands are the stoppage itself', () => {
    const l = townWith(3);
    workplace(l, 'market', 9, 0);
    workplace(l, 'market', 12, 0);
    for (let d = 0; d < K.shortOfHandsDays; d++) day(l);
    expect(shortAlert(l)).toBeDefined();
    l.s.maat.strike = 4;
    day(l);
    expect(shortAlert(l)).toBeUndefined();
  });
});

describe('labour: a new game', () => {
  it('starts with call-up in Akhet only and great works served last', () => {
    const l = land(flatMap(8, 8, 30, Terrain.Sand), landMission());
    expect(l.s.labour.callUp).toBe('akhet');
    // Builders are served before the crafts, so that a reed cutter and a brickyard cannot stop all building.
    expect(servingOrder(l.s)).toEqual(['services', 'food', 'building', 'crafts', 'works']);
  });
});
