// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { dayOfYear, yearOf } from '../../../src/core/calendar';
import { K, QC } from '../../../src/core/constants';
import {
  fieldCounts,
  fieldDemand,
  isSowable,
  NEW_HARVEST_DAY,
  SOW_LAST_DAY,
  sowingFrom,
  updateFarming,
  yieldIfSown,
} from '../../../src/core/farming';
import { productivity } from '../../../src/core/maat';
import { MAP_ARRAYS } from '../../../src/core/map';
import { ensureCache, reachFactor, reachOfTile } from '../../../src/core/pathing';
import { plotsOf } from '../../../src/core/plots';
import { Crop, CropStage, type MapState } from '../../../src/core/types';
import {
  addBuilding,
  addHome,
  flatMap,
  floodDay,
  type Land,
  land,
  riverPlain,
  scriptedFlood,
  setFields,
  setGround,
  startFlood,
  touch,
  townDay,
} from './helpers';

const { Empty, Sown, Growing, Ripe, Stubble } = CropStage;
const ROW = 6;
const FIRST = 4;
/** A day early in Peret, when sowing is under way, and one in Shemu, when it is over. */
const PERET = 130;
const SHEMU = 250;

const at = (map: MapState, x: number, y: number): number => y * map.w + x;
/** The n-th field tile of the farm below. */
const field = (l: Land, n = 0): number => at(l.s.map, FIRST + n, ROW);

/**
 * A farm, early in Peret unless told otherwise: soil well above any flood, a granary with room, and a
 * row of grain fields beside it, wet through as if the flood had just left them.
 */
function farm(tiles = 12, day = PERET, w = 60): Land {
  const l = land(flatMap(w, 12, 30));
  addBuilding(l, 'granary', 0, 0);
  setFields(l.s.map, FIRST, ROW, FIRST + tiles - 1, ROW);
  l.s.map.wet.fill(100);
  l.s.capacity = { food: 2000, goods: 2000, bulk: 2000 };
  l.s.day = day;
  ensureCache(l.s, l.ctx);
  return l;
}

/** The field tiles in the order in which they are worked: plot after plot. */
function inTurn(l: Land): number[] {
  return [...plotsOf(l.s.map, l.s.missionId).order].filter((tile) => l.s.map.crop[tile] !== Crop.None);
}

/** One day of field work with this many farm hands. */
function farmDay(l: Land, hands: number): void {
  l.s.day += 1;
  l.s.labour.farmHands = hands;
  updateFarming(l.s, l.ctx);
}

function farmDays(l: Land, days: number, hands: number): void {
  for (let k = 0; k < days; k++) farmDay(l, hands);
}

/** Puts a standing crop on a field tile by hand. */
function setCrop(l: Land, tile: number, stage: number, age: number, tenths = 42): void {
  l.s.map.cropStage[tile] = stage;
  l.s.map.cropAge[tile] = age;
  l.s.map.cropYield[tile] = tenths;
}

function countStage(l: Land, stage: number): number {
  let n = 0;
  for (let i = 0; i < l.s.map.crop.length; i++)
    if (l.s.map.crop[i] !== Crop.None && l.s.map.cropStage[i] === stage) n++;
  return n;
}

describe('fields: sowing', () => {
  it('sows a damp, bare field and fixes its yield by how wet the soil is', () => {
    const l = farm(1);
    farmDay(l, 10);
    const i = field(l);
    expect(l.s.map.cropStage[i]).toBe(Sown);
    expect(l.s.map.cropAge[i]).toBe(0);
    // 10 * 6 units in soil that is wet through, in tenths of a unit.
    expect(l.s.map.cropYield[i]).toBe(10 * K.grainYield);
    // Sowing takes nothing out of the ground: the moisture is as it was.
    expect(l.s.map.wet[i]).toBe(100);
  });

  it('gives less on ground that is only just damp enough, and never less than half', () => {
    const l = farm(2);
    l.s.map.wet[field(l, 0)] = 64; // 64/80 = 0.8 of the full yield
    l.s.map.wet[field(l, 1)] = 100;
    expect(yieldIfSown(l.s.map, field(l, 0))).toBe(48);
    expect(yieldIfSown(l.s.map, field(l, 1))).toBe(60);
    l.s.map.wet[field(l, 0)] = 80;
    expect(yieldIfSown(l.s.map, field(l, 0))).toBe(60);
    l.s.map.wet[field(l, 0)] = 10;
    expect(yieldIfSown(l.s.map, field(l, 0))).toBe(30);
  });

  it('sows flax with its own yield', () => {
    const l = farm(1);
    l.s.map.crop[field(l)] = Crop.Flax;
    farmDay(l, 10);
    expect(l.s.map.cropYield[field(l)]).toBe(10 * K.flaxYield);
  });

  it('does not sow dry ground, ground under water, or anything after the sowing season', () => {
    const l = farm(4);
    l.s.map.wet[field(l, 0)] = K.sowMoisture - 1;
    l.s.map.water[field(l, 1)] = 1;
    setCrop(l, field(l, 2), Growing, 40);
    farmDay(l, 50);
    expect(l.s.map.cropStage[field(l, 0)]).toBe(Empty);
    expect(l.s.map.cropStage[field(l, 1)]).toBe(Empty);
    expect(l.s.map.cropStage[field(l, 2)]).toBe(Growing);
    expect(l.s.map.cropStage[field(l, 3)]).toBe(Sown);

    const late = farm(3);
    late.s.day = SOW_LAST_DAY;
    expect(isSowable(late.s.map, field(late), SOW_LAST_DAY)).toBe(true);
    expect(isSowable(late.s.map, field(late), SOW_LAST_DAY + 1)).toBe(false);
    farmDay(late, 50); // the day after the last
    expect(countStage(late, Sown)).toBe(0);
  });

  it('sows grain from the fourth month of Akhet and flax from the first of Peret, however damp the ground is before', () => {
    // Ground that is wet through all year, as beside a canal, and hands enough on every day of it.
    const l = farm(2, K.daysPerYear - 1);
    const [flax, grain] = [field(l, 0), field(l, 1)];
    l.s.map.crop[flax] = Crop.Flax;
    const sownOn = new Map<number, number>();
    for (let doy = 0; doy <= SOW_LAST_DAY; doy++) {
      l.s.map.wet.fill(100);
      l.s.day = K.daysPerYear + doy;
      const [mayFlax, mayGrain] = [isSowable(l.s.map, flax, doy), isSowable(l.s.map, grain, doy)];
      expect(fieldCounts(l.s).sowable, `day ${doy}`).toBe(Number(mayFlax) + Number(mayGrain));
      l.s.day -= 1;
      farmDay(l, 20);
      for (const tile of [flax, grain])
        if (l.s.map.cropStage[tile] === Sown && !sownOn.has(tile)) sownOn.set(tile, doy);
    }
    expect(sownOn.get(grain)).toBe(90);
    expect(sownOn.get(flax)).toBe(120);
    expect([sowingFrom(Crop.Grain), sowingFrom(Crop.Flax)]).toEqual([90, 120]);
    // Both are months of the game's own calendar, and the river has begun to fall by then.
    expect([90 / 30, 120 / 30]).toEqual([3, 4]);
    expect(K.grainFrom).toBeGreaterThan(K.fallStart);
  });

  it('counts as ready to be sown what may be sown, on every day of the year and at every dampness', () => {
    // Nobody sows here: five fields of each crop lie bare all year, one of them under water.
    const l = farm(10);
    const { map } = l.s;
    const damp = [K.sowMoisture - 1, K.sowMoisture, 100, 100, 100];
    for (let n = 0; n < 10; n++) {
      map.crop[field(l, n)] = n < 5 ? Crop.Grain : Crop.Flax;
      map.wet[field(l, n)] = damp[n % 5];
      map.water[field(l, n)] = n % 5 === 3 ? 1 : 0;
      if (n % 5 === 4) setCrop(l, field(l, n), Stubble, 0, 0);
    }
    for (let doy = 0; doy < K.daysPerYear; doy++) {
      l.s.day = doy;
      const inSeason = (from: number): number => (doy >= from && doy <= 180 ? 2 : 0);
      expect(fieldCounts(l.s).sowable, `day ${doy}`).toBe(inSeason(90) + inSeason(120));
      const may = [...Array(10).keys()].filter((n) => isSowable(map, field(l, n), doy));
      expect(may.length, `day ${doy}`).toBe(fieldCounts(l.s).sowable);
    }
  });

  it('asks no hands for fields that wait for their season', () => {
    const l = farm(12, 60);
    expect(fieldDemand(l.s)).toBe(0);
    l.s.day = K.grainFrom;
    expect(fieldDemand(l.s)).toBe(Math.ceil((12 * K.sowWork) / 15));
  });

  it('bears one crop a year: stubble is not sown again, however early and damp', () => {
    const l = farm(2, K.grainFrom - 1);
    setCrop(l, field(l, 0), Stubble, 0, 0);
    expect(isSowable(l.s.map, field(l, 0), K.grainFrom)).toBe(false);
    expect(isSowable(l.s.map, field(l, 1), K.grainFrom)).toBe(true);
    farmDay(l, 10);
    expect(l.s.map.cropStage[field(l, 0)]).toBe(Stubble);
    expect(l.s.map.cropStage[field(l, 1)]).toBe(Sown);
  });

  it('bears one crop a year on whatever day it is sown, though the ground stays damp and hands stand ready', () => {
    for (const crop of [Crop.Grain, Crop.Flax]) {
      for (const first of [0, 30, 60, 118, 150, SOW_LAST_DAY - 1]) {
        const l = farm(3, first);
        for (let n = 0; n < 3; n++) l.s.map.crop[field(l, n)] = crop;
        const { stock } = l.s;
        while (dayOfYear(l.s.day) < K.daysPerYear - 1) farmDay(l, 20);
        const each = (crop === Crop.Flax ? K.flaxYield : K.grainYield) * 3;
        const got = crop === Crop.Flax ? stock.flax : stock.grain;
        expect(got, `${crop} sown from day ${first}`).toBeLessThanOrEqual(each);
        expect(got, `${crop} sown from day ${first}`).toBeGreaterThan(each * 0.8);
      }
    }
  });

  it('sows only as many tiles as the hands can manage, and carries the rest of the day over', () => {
    const l = farm(12);
    const perDay = 3 * productivity(l.s);
    for (let day = 1; day <= 6; day++) {
      farmDay(l, 3);
      expect(countStage(l, Sown), `day ${day}`).toBe(Math.floor((day * perDay) / K.sowWork));
    }
    // Plot after plot: those whose turn comes first are sown first.
    const stages = inTurn(l).map((tile) => l.s.map.cropStage[tile]);
    const sown = countStage(l, Sown);
    expect(sown).toBeGreaterThan(0);
    expect(stages.slice(0, sown).every((stage) => stage === Sown)).toBe(true);
    expect(stages.slice(sown).every((stage) => stage === Empty)).toBe(true);
  });

  it('sows nothing without hands', () => {
    const l = farm(6);
    farmDays(l, 10, 0);
    expect(countStage(l, Sown)).toBe(0);
  });

  it('sows faster with the ox plough and a herd', () => {
    const l = farm(12);
    l.s.knowledge.known.push('oxPlough');
    addBuilding(l, 'pasture', 20, 0);
    farmDay(l, 4);
    // 4 hands do about 4 labour-days; a tile takes 1.2 with oxen and 2 without.
    expect(countStage(l, Sown)).toBe(3);
  });
});

describe('fields: growth', () => {
  it('shows shoots after ten days and ripens after the growing time', () => {
    const l = farm(1);
    farmDay(l, 3); // just enough to sow, with under a day to spare
    const i = field(l);
    farmDays(l, 9, 0);
    expect(l.s.map.cropStage[i]).toBe(Sown);
    farmDay(l, 0);
    expect(l.s.map.cropStage[i]).toBe(Growing);
    expect(l.s.map.cropAge[i]).toBe(10);
    farmDays(l, K.growDays - 11, 0);
    expect(l.s.map.cropStage[i]).toBe(Growing);
    farmDay(l, 0);
    expect(l.s.map.cropStage[i]).toBe(Ripe);
    expect(l.s.map.cropYield[i]).toBe(10 * K.grainYield);
  });

  it('ripens flax a month before the grain beside it, and lets it stand as long before it wastes', () => {
    const l = farm(2);
    const [flax, grain] = [field(l, 0), field(l, 1)];
    l.s.map.crop[flax] = Crop.Flax;
    setCrop(l, flax, Growing, K.flaxDays - 1, 40);
    setCrop(l, grain, Growing, K.flaxDays - 1, 60);
    farmDay(l, 0);
    expect(l.s.map.cropStage[flax]).toBe(Ripe);
    expect(l.s.map.cropStage[grain]).toBe(Growing);
    expect(K.growDays - K.flaxDays).toBe(30);
    farmDays(l, K.ripeGrace, 0);
    expect(l.s.map.cropStage[grain]).toBe(Ripe);
    expect(l.s.map.cropYield[flax]).toBe(40);
    farmDays(l, 3, 0);
    expect(l.s.map.cropYield[flax]).toBeLessThan(40);
    expect(l.s.map.cropYield[grain]).toBe(60);
  });

  it('has the last seed ripe before the next flood is even foretold', () => {
    expect(SOW_LAST_DAY + K.growDays).toBeLessThanOrEqual(K.forecastStartDay);
  });

  it('bumps the crop revision when a stage changes, and only then', () => {
    const l = farm(1);
    setCrop(l, field(l), Sown, 5);
    const before = l.s.map.cropRev;
    farmDay(l, 0);
    expect(l.s.map.cropRev).toBe(before);
    farmDays(l, 4, 0);
    expect(l.s.map.cropRev).toBe(before + 1);
  });

  it('lets a ripe crop stand for a while, then wastes about three parts in a hundred a day', () => {
    const l = farm(1);
    const i = field(l);
    setCrop(l, i, Ripe, K.growDays, 60);
    farmDays(l, K.ripeGrace, 0);
    expect(l.s.map.cropYield[i]).toBe(60);
    farmDays(l, 10, 0);
    const kept = 60 * (1 - K.ripeLoss) ** 10;
    expect(l.s.map.cropYield[i]).toBeGreaterThan(kept - 3);
    expect(l.s.map.cropYield[i]).toBeLessThan(kept + 3);
    expect(l.s.map.cropStage[i]).toBe(Ripe);
  });

  it('lets stubble lie for its days and then go, whatever the calendar says', () => {
    for (const day of [3, 250, K.daysPerYear - 20]) {
      const l = farm(2, day);
      setCrop(l, field(l, 0), Stubble, 0, 0);
      setCrop(l, field(l, 1), Empty, 0, 0);
      l.s.map.wet.fill(0);
      const { cropRev } = l.s.map;
      farmDays(l, K.stubbleDays - 1, 10);
      expect(l.s.map.cropAge[field(l, 0)]).toBe(K.stubbleDays - 1);
      expect(l.s.map.cropStage[field(l, 0)], `cut on day ${day}`).toBe(Stubble);
      expect(l.s.map.cropAge[field(l, 1)]).toBe(0);
      expect(l.s.map.cropRev).toBe(cropRev);
      farmDay(l, 10);
      expect(l.s.map.cropStage[field(l, 0)], `cut on day ${day}`).toBe(Empty);
      expect(l.s.map.cropAge[field(l, 0)]).toBe(0);
      expect(l.s.map.cropRev).toBe(cropRev + 1);
      expect(l.s.stock.grain).toBe(0);
    }
  });

  it('leaves only stubble when a crop has wasted away altogether', () => {
    const l = farm(1);
    const i = field(l);
    setCrop(l, i, Ripe, 200, 2);
    while (l.s.map.cropStage[i] === Ripe && l.s.map.cropAge[i] < 255) farmDay(l, 0);
    expect(l.s.map.cropStage[i]).toBe(Stubble);
    expect(l.s.stock.grain).toBe(0);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(0);
  });
});

describe('fields: harvest', () => {
  it('brings a ripe field into the stores and leaves stubble', () => {
    const l = farm(1, SHEMU);
    setCrop(l, field(l), Ripe, K.growDays);
    farmDay(l, 10);
    expect(l.s.stock.grain).toBeCloseTo(4.2, 6);
    expect(l.s.map.cropStage[field(l)]).toBe(Stubble);
    expect(l.s.stats.harvestThisYear).toBeCloseTo(4.2, 6);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(1);
    expect(l.s.fx).toContainEqual({ k: 'harvest', tile: field(l) });
  });

  it('brings flax in as flax', () => {
    const l = farm(1, SHEMU);
    l.s.map.crop[field(l)] = Crop.Flax;
    setCrop(l, field(l), Ripe, K.flaxDays, 28);
    farmDay(l, 10);
    expect(l.s.stock.flax).toBeCloseTo(2.8, 6);
    expect(l.s.stock.grain).toBe(0);
  });

  it('loses part of the crop on a long carry to the store', () => {
    const l = farm(1, SHEMU);
    const far = at(l.s.map, 55, ROW);
    l.s.map.crop[far] = Crop.Grain;
    l.s.map.crop[field(l)] = Crop.None;
    setCrop(l, far, Ripe, K.growDays);
    const factor = reachFactor(reachOfTile(l.s, l.ctx, far, 'store'));
    expect(factor).toBeLessThan(0.5);
    expect(factor).toBeGreaterThanOrEqual(K.storeFarFactor);
    farmDay(l, 10);
    expect(l.s.stock.grain).toBeCloseTo(4.2 * factor, 6);
  });

  it('cuts only as many tiles as the hands can manage', () => {
    const l = farm(12, SHEMU);
    for (let n = 0; n < 12; n++) setCrop(l, field(l, n), Ripe, K.growDays);
    const perDay = 6 * productivity(l.s);
    for (let day = 1; day <= 5; day++) {
      farmDay(l, 6);
      expect(countStage(l, Stubble), `day ${day}`).toBe(Math.floor((day * perDay) / K.harvestWork));
    }
    // Plot after plot: those whose turn comes first are cut first.
    const stages = inTurn(l).map((tile) => l.s.map.cropStage[tile]);
    const cut = countStage(l, Stubble);
    expect(cut).toBeGreaterThan(0);
    expect(stages.slice(0, cut).every((stage) => stage === Stubble)).toBe(true);
    expect(stages.slice(cut).every((stage) => stage === Ripe)).toBe(true);
  });

  it('harvests before it sows, and keeps a short day for the grain that waits', () => {
    const l = farm(6);
    setCrop(l, field(l, 4), Ripe, K.growDays);
    setCrop(l, field(l, 5), Ripe, K.growDays);
    farmDay(l, 5); // enough for one ripe tile; the rest is under one tile's work
    expect(countStage(l, Stubble)).toBe(1);
    expect(countStage(l, Sown)).toBe(0);
    farmDay(l, 8); // the second ripe tile, then sowing with what is left
    expect(countStage(l, Ripe)).toBe(0);
    expect(countStage(l, Sown)).toBe(2);
    expect(l.s.map.cropStage[field(l, 0)]).toBe(Sown);
  });

  it('loses what the stores have no room for, and says so once', () => {
    const l = farm(3, SHEMU);
    for (let n = 0; n < 3; n++) setCrop(l, field(l, n), Ripe, K.growDays);
    l.s.capacity.food = 5;
    farmDay(l, 20);
    expect(countStage(l, Stubble)).toBe(3);
    expect(l.s.stock.grain).toBeCloseTo(5, 6);
    expect(l.s.stats.harvestThisYear).toBeCloseTo(5, 6);
    const lost = l.s.events.log.filter((e) => e.key === 'log.harvestLost');
    expect(lost).toHaveLength(1);
    expect(lost[0].args).toEqual({ n: 8 });
    setCrop(l, field(l, 0), Ripe, K.growDays);
    farmDay(l, 20);
    expect(l.s.events.log.filter((e) => e.key === 'log.harvestLost')).toHaveLength(1);
  });

  it('sends only a few harvest effects a day', () => {
    const l = farm(10, SHEMU);
    for (let n = 0; n < 10; n++) setCrop(l, field(l, n), Ripe, K.growDays);
    farmDay(l, 100);
    expect(countStage(l, Stubble)).toBe(10);
    expect(l.s.fx.filter((f) => f.k === 'harvest')).toHaveLength(3);
  });
});

describe('fields: the flood', () => {
  it('loses a ripe field that the river covers', () => {
    const l = land(riverPlain(12, 6, 12), scriptedFlood(16));
    l.s.capacity.food = 500;
    const i = at(l.s.map, 5, 3);
    l.s.map.crop[i] = Crop.Grain;
    l.s.map.cropStage[i] = Ripe;
    l.s.map.cropAge[i] = 120;
    l.s.map.cropYield[i] = 42;
    startFlood(l, 16, 60);
    expect(l.s.map.water[i]).toBe(1);
    l.s.labour.farmHands = 20;
    updateFarming(l.s, l.ctx);
    expect(l.s.map.cropStage[i]).toBe(Empty);
    expect(l.s.stock.grain).toBe(0);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(0);
  });

  it('clears a standing crop on a tile that is under water, however the water came', () => {
    const l = farm(2);
    setCrop(l, field(l, 0), Ripe, K.growDays);
    setCrop(l, field(l, 1), Growing, 30);
    l.s.map.water[field(l, 0)] = 1;
    l.s.map.water[field(l, 1)] = 1;
    farmDay(l, 20);
    expect(l.s.map.cropStage[field(l, 0)]).toBe(Empty);
    expect(l.s.map.cropStage[field(l, 1)]).toBe(Empty);
    expect(l.s.map.cropYield[field(l, 0)]).toBe(0);
    expect(l.s.stock.grain).toBe(0);
  });
});

/**
 * What the ground gives depends on the water the flood left in it and on nothing else (technical design
 * 5.5; the designer's ruling "Fields: no soil fertility"). These three tests are the proof.
 */
describe('fields: the water in the soil is all that counts', () => {
  /** A plain 12 cubits high beside the river, a granary on a high corner, and one field on the plain. */
  function plain(peak: number): { l: Land; tile: number } {
    const map = riverPlain(14, 8, 12);
    setGround(map, 10, 0, 13, 7, 25);
    const l = land(map, scriptedFlood(peak, peak, peak, peak, peak, peak));
    addBuilding(l, 'granary', 11, 1);
    l.s.capacity = { food: 2000, goods: 2000, bulk: 2000 };
    const tile = at(map, 5, 3);
    map.crop[tile] = Crop.Grain;
    return { l, tile };
  }

  /**
   * Runs the flood and the fields to the end of the year. Returns what the field was first sown for,
   * in tenths, and the grain its first harvest brought in.
   */
  function yearOfFarming(l: Land, tile: number): { sownFor: number; harvest: number } {
    const got = { sownFor: 0, harvest: 0 };
    do {
      const grain = l.s.stock.grain;
      floodDay(l);
      ensureCache(l.s, l.ctx);
      l.s.labour.farmHands = 20;
      updateFarming(l.s, l.ctx);
      if (l.s.map.cropStage[tile] === Sown && got.sownFor === 0) got.sownFor = l.s.map.cropYield[tile];
      // A crop may ripen, be cut and the stubble sown again within one day: count the grain, not the stage.
      if (got.harvest === 0) got.harvest = l.s.stock.grain - grain;
    } while (dayOfYear(l.s.day) !== 0);
    return got;
  }

  it('bears the same full crop year after year on land the flood covers', () => {
    const { l, tile } = plain(16);
    startFlood(l, 16);
    const crops: number[] = [];
    const harvests: number[] = [];
    for (let year = 1; year <= 6; year++) {
      const got = yearOfFarming(l, tile);
      crops.push(got.sownFor);
      harvests.push(got.harvest);
    }
    // Six crops off one tile, and the sixth is as good as the first: nothing was used up.
    expect(crops).toEqual([60, 60, 60, 60, 60, 60]);
    for (const got of harvests) expect(got).toBeCloseTo(K.grainYield, 6);
  });

  it('cannot sow land the water did not reach, in any year', () => {
    // The plain lies at 12 cubits and the river peaks at 11.5: the field stays dry.
    const { l, tile } = plain(11.5);
    startFlood(l, 11.5);
    for (let year = 1; year <= 3; year++) {
      const before = l.s.stock.grain;
      let sowable = false;
      do {
        floodDay(l);
        ensureCache(l.s, l.ctx);
        l.s.labour.farmHands = 20;
        updateFarming(l.s, l.ctx);
        sowable ||= isSowable(l.s.map, tile, dayOfYear(l.s.day));
        expect(l.s.map.cropStage[tile]).toBe(Empty);
      } while (dayOfYear(l.s.day) !== 0);
      expect(sowable).toBe(false);
      expect(l.s.map.floodDays[tile]).toBe(0);
      expect(l.s.map.wet[tile]).toBe(0);
      expect(l.s.stock.grain).toBe(before);
    }
  });

  it('bears less on land the water covered only briefly, and nothing where it only passed over', () => {
    // Four fields on one plain. The river peaks at 16 cubits.
    const map = riverPlain(14, 8, 12);
    const l = land(map, scriptedFlood(16));
    const low = at(map, 3, 3); // 12 cubits: under water for most of the flood
    const rim = at(map, 5, 3); // a quarter cubit under the peak: the last ground an ordinary flood covers
    const brief = at(map, 7, 3); // as high, and shut off from the water after fifteen days
    const passed = at(map, 9, 3); // as high, and shut off after four
    for (const i of [rim, brief, passed]) map.elev[i] = 15.75 * QC;
    for (const i of [low, rim, brief, passed]) map.crop[i] = Crop.Grain;
    touch(map);
    startFlood(l, 16);
    /** Raises the tile out of the water, as a dike closed round it would, and lets a day pass. */
    const shutOff = (tile: number, afterDays: number): void => {
      while (map.floodDays[tile] < afterDays) floodDay(l);
      map.elev[tile] = 30 * QC;
      touch(map);
      floodDay(l);
      expect(map.water[tile]).toBe(0);
    };
    const full = 10 * K.grainYield;

    shutOff(passed, 4);
    expect(map.wet[passed]).toBeLessThan(K.sowMoisture);
    expect(isSowable(map, passed, dayOfYear(l.s.day))).toBe(false);

    shutOff(brief, 15);
    const shutOn = dayOfYear(l.s.day);

    // An ordinary flood stands long enough on everything it covers, the rim included.
    while (map.water[rim] === 1) floodDay(l);
    expect(map.floodDays[rim]).toBeGreaterThanOrEqual(80 / K.soakPerDay);
    expect(yieldIfSown(map, rim)).toBe(full);

    // The first day of the sowing: ground that was wet through still is, for all that has dried in the meantime.
    while (dayOfYear(l.s.day) < K.grainFrom) floodDay(l);
    expect(isSowable(map, rim, K.grainFrom)).toBe(true);
    expect(yieldIfSown(map, rim)).toBeGreaterThanOrEqual(full * 0.95);
    expect(isSowable(map, brief, K.grainFrom)).toBe(true);
    expect(yieldIfSown(map, brief)).toBeLessThan(full * 0.9);
    expect(yieldIfSown(map, brief)).toBeGreaterThanOrEqual(full / 2);
    // 15 days at K.soakPerDay, less what has dried since the water was shut off.
    const left = 15 * K.soakPerDay - Math.ceil((K.grainFrom - shutOn + 1) * K.wetDecay);
    expect(yieldIfSown(map, brief)).toBeGreaterThanOrEqual(Math.round((full * left) / 80));
    expect(isSowable(map, passed, K.grainFrom)).toBe(false);

    while (map.water[low] === 1) floodDay(l);
    expect(map.floodDays[low]).toBeGreaterThan(map.floodDays[rim]);
    expect(yieldIfSown(map, low)).toBe(full);
  });

  it('gives the same crop whatever grew there before', () => {
    const l = farm(2);
    // One tile bore a crop last year, and the last of its stubble goes today; its neighbour lay bare.
    setCrop(l, field(l, 0), Stubble, K.stubbleDays - 1, 0);
    expect(yieldIfSown(l.s.map, field(l, 0))).toBe(yieldIfSown(l.s.map, field(l, 1)));
    farmDay(l, 10);
    expect(l.s.map.cropStage[field(l, 0)]).toBe(Sown);
    expect(l.s.map.cropYield[field(l, 0)]).toBe(l.s.map.cropYield[field(l, 1)]);
  });

  it('leaves bare ground exactly as it is, however long it lies', () => {
    const l = farm(1);
    l.s.map.crop[field(l)] = Crop.None;
    l.s.map.wet.fill(0);
    const before = MAP_ARRAYS.map((name) => Array.from(l.s.map[name]));
    farmDays(l, 300, 0);
    expect(MAP_ARRAYS.map((name) => Array.from(l.s.map[name]))).toEqual(before);
  });
});

describe('fields: the year', () => {
  it('counts a harvest that runs over the new year as one, and starts again when the flood has gone', () => {
    const l = farm(12, K.daysPerYear - 4);
    l.s.map.wet.fill(0);
    for (let n = 0; n < 12; n++) setCrop(l, field(l, n), Ripe, K.growDays);
    const hands = K.harvestWork / productivity(l.s);
    let reaped = 0;
    while (countStage(l, Ripe) > 0) {
      farmDay(l, hands);
      expect(l.s.stats.fieldsHarvestedThisYear).toBeGreaterThanOrEqual(reaped);
      reaped = l.s.stats.fieldsHarvestedThisYear;
    }
    expect(yearOf(l.s.day)).toBe(2);
    expect(reaped).toBe(12);
    while (dayOfYear(l.s.day) < NEW_HARVEST_DAY - 1) farmDay(l, hands);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(12);
    farmDay(l, hands);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(0);
    // Nothing sown this year can be ripe by then, so the count never loses a field of its own.
    expect(NEW_HARVEST_DAY).toBeLessThan(Math.min(K.growDays, K.flaxDays));
  });

  it('gives a field cut after the new year its next crop, like the one beside it that the river took', () => {
    const map = riverPlain(12, 3, 12);
    const l = land(map, scriptedFlood(16));
    addBuilding(l, 'granary', 0, 0).built = 1;
    l.s.capacity = { food: 2000, goods: 2000, bulk: 2000 };
    setFields(map, 4, 1, 6, 1);
    startFlood(l, 16);
    const tiles = [4, 5, 6].map((x) => at(map, x, 1));
    for (const i of tiles) setCrop(l, i, Ripe, K.growDays, 60);
    const day = (hands: number): void => {
      floodDay(l);
      l.s.labour.farmHands = hands;
      updateFarming(l.s, l.ctx);
    };
    while (countStage(l, Ripe) > 2) day(1);
    const cut = tiles.filter((i) => map.cropStage[i] === Stubble);
    expect(cut).toHaveLength(1);
    expect(dayOfYear(l.s.day)).toBeLessThan(10);
    while (dayOfYear(l.s.day) < SOW_LAST_DAY) day(dayOfYear(l.s.day) > K.riseEnd ? 5 : 0);
    for (const i of tiles) {
      expect([Sown, Growing] as number[]).toContain(map.cropStage[i]);
      expect(map.cropYield[i]).toBe(map.cropYield[tiles[0] as number]);
    }
  });

  it('counts the fields by what they need', () => {
    const l = farm(10);
    setCrop(l, field(l, 0), Sown, 3);
    setCrop(l, field(l, 1), Growing, 30);
    setCrop(l, field(l, 2), Ripe, 110);
    setCrop(l, field(l, 3), Stubble, 0, 0);
    l.s.map.wet[field(l, 4)] = 0;
    // The stubble tile has borne its crop for the year and the dry tile cannot be sown: five are left.
    expect(fieldCounts(l.s)).toEqual({ fields: 10, sowable: 5, growing: 2, ripe: 1 });
    // (5 * 2 + 1 * 4) / 15 + 2 * 0.02, rounded up.
    expect(fieldDemand(l.s)).toBe(1);
  });

  it('sows, grows and harvests a whole crop with the hands of a small village', () => {
    const map = riverPlain(40, 14, 30);
    const l = land(map, scriptedFlood(14));
    addBuilding(l, 'granary', 2, 0);
    addHome(l, 6, 0, 5);
    addHome(l, 9, 0, 5);
    setFields(map, 4, 4, 13, 5); // twenty tiles, all within easy reach of the granary
    l.s.stock.grain = 60;
    startFlood(l, 14, 119);
    // The fields stand high and dry; the village waters them by hand for the purpose of this test.
    for (let day = 120; day < 364; day++) {
      if (day <= SOW_LAST_DAY) map.wet.fill(100);
      townDay(l);
    }
    expect(l.s.people).toBe(10);
    expect(l.s.stats.fieldsHarvestedThisYear).toBe(20);
    expect(l.s.stats.harvestThisYear).toBeCloseTo(20 * K.grainYield, 4);
    expect(countStage(l, Stubble) + countStage(l, Empty)).toBe(20);
    // What the fields gave, less what eight people ate and what spoiled, is in the granary.
    expect(l.s.stock.grain).toBeGreaterThan(60 + 84 - 8 * (245 / 30) - 3);
    // The first stubble is gone by now. The new year finds the rest still lying, and the next sowing finds none.
    townDay(l); // day 364
    townDay(l); // the new year
    expect(countStage(l, Stubble)).toBeGreaterThan(10);
    for (let day = 1; day < K.stubbleDays; day++) townDay(l);
    expect(countStage(l, Stubble)).toBe(0);
  });
});
