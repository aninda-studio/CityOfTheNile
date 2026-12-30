// SPDX-License-Identifier: GPL-3.0-or-later
//
// A whole village, played by script on the development mission at standard difficulty: the proof that
// the rules of land, town and play fit together into a game that can be played. With it, the views the
// interface reads from such a village (technical design 5.17) and the English text for all of it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { TEXT as LAND_TEXT } from '../../../src/content/text/core-land.en';
import { TEXT as RULES_TEXT } from '../../../src/content/text/core-rules.en';
import { TEXT as WORLD_TEXT } from '../../../src/content/text/core-world.en';
import {
  applyCommand,
  buildingView,
  buildOptions,
  dayOfYear,
  floodHeights,
  hudView,
  K,
  labourView,
  newGame,
  paintOptions,
  stepDay,
  stockView,
  tileView,
  yearOf,
} from '../../../src/core';
import { storeCapacity } from '../../../src/core/economy';
import { SOW_LAST_DAY } from '../../../src/core/farming';
import { needMet } from '../../../src/core/needs';
import { ensureCache } from '../../../src/core/pathing';
import {
  type AlertKind,
  type BuildCategory,
  type BuildingId,
  Crop,
  CropStage,
  Feature,
  type GameState,
  GOOD_IDS,
  LABOUR_CATEGORIES,
  type NeedId,
  type PlacementCheck,
  Terrain,
  type Why,
} from '../../../src/core/types';
import type { Line } from '../../../src/core/views';
import {
  addBuilding,
  addHome,
  flatMap,
  type Land,
  land,
  scriptedFlood,
  setFeature,
  setGround,
  setRiver,
  startFlood,
  townDay,
  townDays,
  villagePlayer,
} from './helpers';

const YEARS = 5;

/**
 * The English for the land, the town and play: the land engineer's table, and the lines added with
 * the designer's rule changes. The two share no key (the text test checks every table against every other).
 */
const TEXT: Readonly<Record<string, string>> = { ...LAND_TEXT, ...RULES_TEXT };

/** The text keys of everything the building cards, some tile cards, the panels and the log show today. */
function keysShown(s: GameState, ctx: Parameters<typeof hudView>[1]): string[] {
  const lines: (Line | null | undefined)[] = [labourView(s, ctx).note];
  for (const b of s.buildings) {
    const view = buildingView(s, ctx, b.id);
    lines.push(...(view?.lines ?? []), view?.advice);
    lines.push(...(tileView(s, ctx, b.x + b.w + 1, b.y)?.lines ?? []));
    lines.push(...(tileView(s, ctx, b.x - 6, b.y + 3)?.lines ?? []));
  }
  const keys = lines.flatMap((line) => (line ? [line.key] : []));
  for (const alert of hudView(s, ctx).alerts) keys.push(`alert.${alert.kind}`);
  for (const entry of s.events.log) if (!(entry.key in WORLD_TEXT)) keys.push(entry.key);
  return keys;
}

function homesByLevel(s: GameState): number[] {
  const count = [0, 0, 0, 0, 0];
  for (const b of s.buildings) if (b.type === 'house' && b.built >= 1) count[(b.level ?? 1) - 1] += 1;
  return count;
}

describe('a village on the development mission', () => {
  it('grows past 60 people in five years, never starves and reaches mud-brick houses', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const play = villagePlayer({ s, ctx });
    const rows: string[] = ['year  flood  people  food days  homes by rank (1 to 5)'];
    const shown = new Set<string>();
    let hungryDays = 0;
    let leastFoodDays = Number.POSITIVE_INFINITY;
    for (let day = 0; day < YEARS * K.daysPerYear; day++) {
      play();
      stepDay(s, ctx);
      if (s.hunger > 0) hungryDays += 1;
      if (day % 9 === 0) for (const key of keysShown(s, ctx)) shown.add(key);
      const hud = hudView(s, ctx);
      leastFoodDays = Math.min(leastFoodDays, hud.foodDays);
      // One row at the end of each year (the day before the new year), and one for the last day.
      if (dayOfYear(s.day) === K.daysPerYear - 1 || day === YEARS * K.daysPerYear - 1) {
        const cells = [
          yearOf(s.day),
          s.flood.peak.toFixed(1),
          hud.people,
          hud.foodDays,
          homesByLevel(s).join(' '),
        ];
        rows.push(cells.map((c) => String(c).padStart(5)).join('  '));
      }
    }
    console.log(rows.join('\n'));

    expect(s.outcome).not.toBe('lost');
    expect(s.people).toBeGreaterThan(60);
    // Nobody starved: no day without food, in any year, and nobody left for hunger.
    expect(hungryDays).toBe(0);
    expect(s.stats.years.every((y) => y.hungerDays === 0)).toBe(true);
    expect(s.events.log.some((entry) => entry.key === 'log.hungerLeaving')).toBe(false);
    expect(leastFoodDays).toBeGreaterThan(20);
    // Most homes are mud-brick houses (rank 2) or better.
    const homes = homesByLevel(s);
    const better = homes.slice(1).reduce((sum, n) => sum + n, 0);
    expect(better).toBeGreaterThanOrEqual(8);
    expect(better).toBeGreaterThan(homes[0]);
    // The village made what the script set out to make.
    for (const type of ['fishery', 'reedCutter', 'granary', 'potter', 'storehouse'] as const)
      expect(s.buildings.some((b) => b.type === type && b.built >= 1)).toBe(true);
    expect(s.stats.years.every((y) => y.harvest > 100)).toBe(true);
    // Every line the cards and panels showed along the way has its English sentence.
    expect(shown.size).toBeGreaterThan(25);
    for (const key of shown) expect(TEXT[key], key).toBeTypeOf('string');
  });
});

// ---------------------------------------------------------------- views of a real village

describe('the top strip and the build bar of a new village', () => {
  it('shows the date, the people, the food and the river', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    stepDay(s, ctx);
    const hud = hudView(s, ctx);
    expect(hud.date).toEqual({ day: 96, year: 1, season: 0, month: 3, dayOfMonth: 7, dayOfYear: 96 });
    expect(hud.people).toBe(24);
    // Twenty-four people in five huts of five: one place is free.
    expect(hud.housingRoom).toBe(1);
    expect(hud.workers).toBe(12);
    expect(hud.freeWorkers).toBe(12);
    // 190 units of food feed 24 people for about 237 days.
    expect(hud.foodDays).toBeGreaterThan(225);
    expect(hud.foodDays).toBeLessThan(240);
    expect(hud.foodKinds).toBe(2);
    expect(hud.maat).toBe(Math.round(s.maat.value));
    expect(hud.rank).toBe(0);
    expect(hud.flood.phase).toBe('falling');
    expect(hud.flood.peak).toBe(s.flood.peak);
    expect(hud.flood.daysToFlood).toBe(0);
    expect(hud.flood.hasNilometer).toBe(false);
    expect(hud.storeUse.food).toBeCloseTo(190 / 200, 1);
    expect(hud.goalsTotal).toBe(1);
    expect(hud.goalsDone).toBe(0);
    expect(hud.outcome).toBe('playing');
  });

  it('follows the river through the year', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    s.stock.grain = 2000;
    const seen: Record<string, number> = {};
    for (let day = 0; day < K.daysPerYear; day++) {
      stepDay(s, ctx);
      const flood = hudView(s, ctx).flood;
      const doy = dayOfYear(s.day);
      seen[flood.phase] = (seen[flood.phase] ?? 0) + 1;
      expect(flood.progress).toBeGreaterThanOrEqual(0);
      expect(flood.progress).toBeLessThanOrEqual(1);
      if (flood.phase === 'low') {
        expect(flood.level).toBe(K.lowWater);
        expect(flood.daysToFlood).toBe(
          doy < K.riseStart ? K.riseStart - doy : K.daysPerYear - doy + K.riseStart,
        );
        expect(flood.peak).toBeNull();
      } else expect(flood.daysToFlood).toBe(0);
      if (flood.phase === 'rising') expect(flood.peak).toBeNull();
      if (flood.phase === 'peak') expect(flood.peak).toBe(s.flood.peak);
    }
    expect(seen).toEqual({
      low: K.daysPerYear - (K.fallEnd - K.riseStart),
      rising: K.riseEnd - K.riseStart,
      peak: K.fallStart - K.riseEnd + 1,
      falling: K.fallEnd - K.fallStart - 1,
    });
  });

  it('offers the buildings of the mission in its order, and says why one cannot be built yet', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const options = buildOptions(s, ctx);
    expect(options.map((o) => o.id)).toEqual(ctx.mission.allowed.buildings);
    expect(options.some((o) => o.id === 'townCentre')).toBe(false);
    const by = (id: BuildingId) => options.find((o) => o.id === id);
    expect(by('house')).toEqual({
      id: 'house',
      category: 'housing',
      available: true,
      why: 'ok',
      cost: [{ good: 'reeds', n: 4, have: 60 }],
      jobs: 0,
      buildWork: 4,
    });
    expect(by('nilometer')).toMatchObject({ available: false, why: 'needsDiscovery' });
    expect(by('court')).toMatchObject({ available: false, why: 'needsRank' });
    expect(by('granary')?.cost).toEqual([
      { good: 'mudbrick', n: 30, have: 40 },
      { good: 'wood', n: 4, have: 20 },
    ]);
    const tools = paintOptions(s, ctx);
    expect(tools.map((o) => o.tool)).toEqual(['road', 'grain', 'flax', 'dike', 'canal', 'erase']);
    // Dikes and canals are there from the first day: they need no discovery.
    expect(tools.filter((o) => !o.available)).toEqual([]);
  });

  it('lists a building the mission leaves out as not allowed, after the others', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const allowed = { ...ctx.mission.allowed, buildings: ['house', 'fishery'] as BuildingId[], paint: [] };
    const narrow = { ...ctx, mission: { ...ctx.mission, allowed } };
    const options = buildOptions(s, narrow);
    expect(options.slice(0, 2).map((o) => [o.id, o.available])).toEqual([
      ['house', true],
      ['fishery', true],
    ]);
    expect(options.length).toBe(Object.keys(CONTENT.buildings).length - 1);
    expect(options.slice(2).every((o) => !o.available && o.why === 'notAllowed')).toBe(true);
    expect(paintOptions(s, narrow).every((o) => !o.available && o.why === 'notAllowed')).toBe(true);
  });

  it('shows the stores and who works where', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    for (let day = 0; day < 40; day++) stepDay(s, ctx);
    const stock = stockView(s, ctx);
    expect(stock.rows.map((r) => r.good)).toEqual(GOOD_IDS);
    const grain = stock.rows.find((r) => r.good === 'grain');
    expect(grain).toMatchObject({ n: s.stock.grain, store: 'food' });
    // Twenty-four people eat about 24 units a month between grain and fish, and a little spoils.
    expect(grain?.perMonth).toBeLessThan(-8);
    expect(grain?.perMonth).toBeGreaterThan(-30);
    expect(stock.capacity).toEqual({ food: 200, goods: 100, bulk: 200 });
    expect(stock.used.food).toBeCloseTo(s.stock.grain + s.stock.fish, 6);
    expect(stock.foodDays).toBeCloseTo(hudView(s, ctx).foodDays, -1);

    applyCommand(s, ctx, { t: 'priority', order: ['building', 'food', 'works', 'crafts', 'services'] });
    const labour = labourView(s, ctx);
    expect(labour.rows.map((r) => r.cat)).toEqual(['building', 'food', 'works', 'crafts', 'services']);
    expect(labour.rows.map((r) => r.priority)).toEqual([1, 2, 3, 4, 5]);
    expect(labour.workers).toBe(s.labour.workers);
    expect(labour.callUp).toBe('akhet');
    expect(labour.note.key).toBe('line.labourCalm');
  });
});

// ---------------------------------------------------------------- building cards, case by case

/** Dry sand with the river along the west edge, a strip of soil beside it, and a town centre. */
function town(): Land {
  const map = flatMap(44, 16, 30, Terrain.Sand);
  setRiver(map, 0, 0, 1, 15);
  setGround(map, 2, 0, 7, 15, 30, Terrain.Soil);
  const l = land(map, scriptedFlood(16, 16));
  addBuilding(l, 'townCentre', 9, 6);
  l.s.capacity = storeCapacity(l.s, l.ctx);
  l.s.labour.free = 20;
  ensureCache(l.s, l.ctx);
  return l;
}

function advice(l: Land, id: number): Line | null | undefined {
  return buildingView(l.s, l.ctx, id)?.advice;
}

describe('a building card', () => {
  it('has no advice for a workplace that lacks nothing', () => {
    const l = town();
    const potter = addBuilding(l, 'potter', 14, 6, { eff: 1 });
    ensureCache(l.s, l.ctx);
    const view = buildingView(l.s, l.ctx, potter.id);
    expect(view).toMatchObject({ id: potter.id, type: 'potter', x: 14, y: 6, w: 2, h: 2, built: 1, jobs: 3 });
    expect(view?.advice).toBeNull();
    expect(view?.lines).toEqual([
      { key: 'line.staff', args: { staff: 3, jobs: 3 } },
      { key: 'line.output', args: { pct: 100 }, tone: 'good' },
    ]);
    expect(view?.production).toEqual({ inputs: [], outputs: [{ good: 'pottery', n: 2 }], perDays: 3 });
    expect(view?.home).toBeNull();
    expect(view?.work).toBeNull();
    expect(view?.canDemolish).toBe(true);
    expect(buildingView(l.s, l.ctx, 999)).toBeNull();
  });

  it('says when a workplace has no workers, is switched off, or stands in the flood', () => {
    const l = town();
    const potter = addBuilding(l, 'potter', 14, 6, { staff: 0 });
    ensureCache(l.s, l.ctx);
    expect(advice(l, potter.id)).toEqual({
      key: 'line.adviceNoWorkers',
      args: { cat: 'labour.crafts' },
      tone: 'warn',
    });
    l.s.maat.strike = 5;
    expect(advice(l, potter.id)?.key).toBe('line.adviceStrike');
    l.s.maat.strike = 0;
    l.s.map.water[6 * l.s.map.w + 14] = 1;
    expect(advice(l, potter.id)?.key).toBe('line.adviceUnderWater');
    potter.paused = true;
    expect(advice(l, potter.id)?.key).toBe('line.advicePaused');
  });

  it('says when a workplace is far from a storehouse, or can reach none', () => {
    const l = town();
    const far = addBuilding(l, 'potter', 40, 6);
    ensureCache(l.s, l.ctx);
    expect(advice(l, far.id)).toEqual({ key: 'line.adviceFarFromStore', tone: 'warn' });
    const alone = land(flatMap(12, 12, 30, Terrain.Sand));
    const potter = addBuilding(alone, 'potter', 4, 4);
    alone.s.capacity.goods = 100;
    ensureCache(alone.s, alone.ctx);
    expect(advice(alone, potter.id)?.key).toBe('line.adviceNoStore');
  });

  it('says when there is no store room for what a workplace makes', () => {
    const l = town();
    const potter = addBuilding(l, 'potter', 14, 6);
    const fishery = addBuilding(l, 'fishery', 2, 2);
    ensureCache(l.s, l.ctx);
    l.s.stock.linen = 100;
    expect(advice(l, potter.id)).toEqual({ key: 'line.adviceNoRoom.goods', tone: 'warn' });
    expect(advice(l, fishery.id)).toBeNull();
    l.s.stock.grain = 200;
    expect(advice(l, fishery.id)?.key).toBe('line.adviceNoRoom.food');
  });

  it('says which input a workshop has run out of', () => {
    const l = town();
    const weaver = addBuilding(l, 'weaver', 14, 6, { staff: 0 });
    ensureCache(l.s, l.ctx);
    expect(advice(l, weaver.id)).toEqual({
      key: 'line.adviceNoInput',
      args: { good: 'good.flax' },
      tone: 'warn',
    });
    l.s.stock.flax = 12;
    weaver.staff = 4;
    expect(advice(l, weaver.id)).toBeNull();
    // A scribes' office uses papyrus and makes nothing: the card says how well it is supplied.
    l.s.knowledge.known.push('recordKeeping');
    const scribes = addBuilding(l, 'scribes', 18, 6, { buf: 0.5 });
    l.s.stock.papyrus = 3;
    expect(buildingView(l.s, l.ctx, scribes.id)?.lines[1]).toEqual({
      key: 'line.supplied',
      args: { pct: 50, good: 'good.papyrus' },
    });
  });

  it('says what a building site is waiting for', () => {
    const l = town();
    expect(applyCommand(l.s, l.ctx, { t: 'place', b: 'potter', x: 14, y: 6 }).ok).toBe(true);
    const site = l.s.buildings[1];
    l.s.stock.mudbrick = 4;
    const view = buildingView(l.s, l.ctx, site.id);
    expect(view?.lines[0]).toEqual({ key: 'line.site', args: { pct: 0 } });
    expect(view?.advice).toEqual({
      key: 'line.adviceMaterials',
      args: { good: 'good.mudbrick', n: 6 },
      tone: 'warn',
    });
    l.s.stock.mudbrick = 10;
    expect(advice(l, site.id)?.key).toBe('line.adviceNoBuilders');
    site.staff = 3;
    expect(advice(l, site.id)).toBeNull();
    expect(buildingView(l.s, l.ctx, site.id)?.lines[1]).toEqual({ key: 'line.siteCrew', args: { n: 3 } });
    l.s.map.water[6 * l.s.map.w + 14] = 1;
    expect(advice(l, site.id)?.key).toBe('line.adviceSiteUnderWater');
    site.paused = true;
    expect(advice(l, site.id)?.key).toBe('line.advicePausedSite');
  });

  it('shows damage, a full store and a market that serves nobody', () => {
    const l = town();
    const granary = addBuilding(l, 'granary', 14, 6, { hp: 40 });
    const market = addBuilding(l, 'market', 20, 6, { staff: 1, active: false });
    l.s.capacity = storeCapacity(l.s, l.ctx);
    l.s.stock.grain = 1089;
    ensureCache(l.s, l.ctx);
    const view = buildingView(l.s, l.ctx, granary.id);
    expect(view?.storage).toEqual({ food: 900 });
    expect(view?.reach.map((r) => r.id)).toEqual(['store', 'granary']);
    expect(view?.lines).toEqual([
      { key: 'line.staff', args: { staff: 2, jobs: 2 } },
      { key: 'line.storeFill.food', args: { pct: 99 }, tone: 'warn' },
      { key: 'line.damaged', args: { pct: 40 }, tone: 'bad' },
    ]);
    expect(view?.advice?.key).toBe('line.adviceRepair');
    const stall = buildingView(l.s, l.ctx, market.id);
    expect(stall?.lines.map((line) => line.key)).toContain('line.notServing');
    expect(stall?.advice?.key).toBe('line.adviceNoWorkers');
  });

  it('never lets the town centre or a finished great work be demolished', () => {
    const l = town();
    // A finished great work has all four of its stages behind it.
    const tomb = addBuilding(l, 'mastaba', 20, 2, { stage: 4, stageWork: 0 });
    expect(buildingView(l.s, l.ctx, l.s.buildings[0].id)?.canDemolish).toBe(false);
    const view = buildingView(l.s, l.ctx, tomb.id);
    expect(view?.canDemolish).toBe(false);
    expect(view?.lines).toEqual([{ key: 'line.workDone', tone: 'good' }]);
    expect(view?.work).toMatchObject({ stage: 3, stages: 4, progress: 1, workers: 0 });
  });

  it('shows the stage of a great work and why its crew is thin', () => {
    const l = town();
    const tomb = addBuilding(l, 'mastaba', 20, 2, { built: 0.1, staff: 0, stage: 1, stageWork: 60 });
    tomb.delivered = { mudbrick: 50 };
    // Day 150 is in Peret: with the call-up kept to the flood season, great works wait for spare hands.
    l.s.day = 150;
    const view = buildingView(l.s, l.ctx, tomb.id);
    expect(view?.work).toEqual({
      stage: 1,
      stages: 4,
      stageKey: 'stage.mastaba.chamber',
      materials: [
        { good: 'mudbrick', have: 50, need: 200 },
        { good: 'wood', have: 0, need: 10 },
      ],
      workDone: 60,
      workNeeded: 600,
      workers: 0,
      maxWorkers: 40,
      progress: 0.1,
    });
    expect(view?.lines[0]).toEqual({
      key: 'line.workStage',
      args: { name: 'stage.mastaba.chamber', n: 2, of: 4 },
    });
    // Nothing it lacks is in store, and the bricks on site are used up: it asks for nobody, and says so.
    expect(view?.advice).toEqual({
      key: 'line.adviceWorkWaits',
      args: { good: 'good.mudbrick' },
      tone: 'warn',
    });
    // With bricks to haul the crew is called again; the card then names what the stores still lack.
    l.s.stock.mudbrick = 100;
    expect(advice(l, tomb.id)).toEqual({
      key: 'line.adviceWorkGood',
      args: { good: 'good.wood' },
      tone: 'warn',
    });
    l.s.stock.wood = 20;
    expect(advice(l, tomb.id)?.key).toBe('line.adviceCallUp');
    l.s.labour.callUp = 'always';
    expect(advice(l, tomb.id)).toEqual({
      key: 'line.adviceNoWorkers',
      args: { cat: 'labour.works' },
      tone: 'warn',
    });
    l.s.events.flags.unpaidDay = l.s.day;
    expect(advice(l, tomb.id)?.key).toBe('line.adviceRations');
    expect(view?.canDemolish).toBe(true);
  });
});

describe('a dock ordered just before the flood', () => {
  it('is built while the river stands over its bank, where an ordinary site is lost', () => {
    // A low bank of black land (11 cubits) between the river and the dry sand where the village stands.
    const map = flatMap(44, 16, 30, Terrain.Sand);
    setRiver(map, 0, 0, 1, 15);
    setGround(map, 2, 0, 7, 15, 11, Terrain.Soil);
    const l = land(map, scriptedFlood(16, 16));
    addBuilding(l, 'townCentre', 9, 6);
    addBuilding(l, 'well', 14, 4);
    for (let k = 0; k < 8; k++) addHome(l, 13 + 3 * (k % 4), k < 4 ? 6 : 9);
    Object.assign(l.s.stock, { grain: 200, wood: 30, mudbrick: 60 });
    startFlood(l, 16, 3); // two days before the river begins to rise
    expect(applyCommand(l.s, l.ctx, { t: 'place', b: 'dock', x: 2, y: 2 }).ok).toBe(true);
    expect(applyCommand(l.s, l.ctx, { t: 'place', b: 'granary', x: 3, y: 10 }).ok).toBe(true);
    const dock = l.s.buildings.find((b) => b.type === 'dock');
    const granary = l.s.buildings.find((b) => b.type === 'granary');
    if (!dock || !granary) throw new Error('the sites were not placed');
    // Keep both from being finished at low water, so that the flood finds them as sites.
    dock.paused = true;
    granary.paused = true;
    townDays(l, 60);
    expect(dayOfYear(l.s.day)).toBe(63);
    expect(l.s.map.water[3 * l.s.map.w + 3]).toBe(1);
    expect(l.s.map.water[11 * l.s.map.w + 4]).toBe(1);
    dock.paused = false;
    granary.paused = false;
    // The river holds its peak until day 72 and is still far above the bank twenty days on.
    townDays(l, 20);
    expect(l.s.map.water[3 * l.s.map.w + 3]).toBe(1);
    expect(dock.built).toBe(1);
    expect(dock.hp).toBe(100);
    // The granary site was never begun, and the water that the dock is made for has swept it away.
    expect(granary.built).toBe(0);
    expect(granary.paid).toBe(false);
    expect(l.s.buildings.includes(granary)).toBe(false);
    expect(l.s.stock.mudbrick).toBe(50);
  });
});

describe('the card of a home', () => {
  /** A hut by the town centre with a well beside it, after a day in which its needs were worked out. */
  function hutByTheCentre(stock: Partial<GameState['stock']>): { l: Land; id: number } {
    const l = town();
    addBuilding(l, 'well', 17, 6);
    const home = addHome(l, 14, 6);
    Object.assign(l.s.stock, stock);
    startFlood(l, 16, 150);
    townDays(l, 2);
    return { l, id: home.id };
  }

  it('lists the needs of its rank and of the next, and what the next rank costs', () => {
    const { l, id } = hutByTheCentre({ grain: 50, mudbrick: 4 });
    const view = buildingView(l.s, l.ctx, id);
    expect(view?.home).toEqual({
      level: 1,
      maxLevel: 5,
      people: 4,
      capacity: 5,
      needs: [
        { id: 'water', met: true, next: false },
        { id: 'food1', met: true, next: false },
        { id: 'food2', met: false, next: true },
        { id: 'pottery', met: false, next: true },
      ],
      upgradeCost: [{ good: 'mudbrick', n: 10, have: 4 }],
    });
    expect(view?.lines[0]).toEqual({ key: 'line.homePeople', args: { people: 4, capacity: 5 } });
    // A market is within reach (the town centre), so what is missing is a second kind of food.
    expect(view?.advice).toEqual({ key: 'line.adviceFoodKinds', args: { n: 2 }, tone: 'plain' });
  });

  it('asks for pottery, then counts the days, then waits for mud bricks', () => {
    const { l, id } = hutByTheCentre({ grain: 50, fish: 50 });
    expect(advice(l, id)).toEqual({ key: 'line.adviceGood.pottery', tone: 'plain' });
    l.s.stock.pottery = 5;
    townDays(l, 3);
    const view = buildingView(l.s, l.ctx, id);
    expect(view?.lines[1]).toEqual({
      key: 'line.homeImproving',
      args: { days: K.upgradeDays - 3 },
      tone: 'good',
    });
    expect(view?.advice).toBeNull();
    townDays(l, K.upgradeDays);
    const ready = buildingView(l.s, l.ctx, id);
    expect(ready?.lines[1]).toEqual({ key: 'line.homeReady', tone: 'good' });
    expect(ready?.advice).toEqual({
      key: 'line.adviceMaterials',
      args: { good: 'good.mudbrick', n: 10 },
      tone: 'warn',
    });
    l.s.stock.mudbrick = 10;
    townDay(l);
    expect(buildingView(l.s, l.ctx, id)?.home).toMatchObject({ level: 2, capacity: 7 });
  });

  it('says when water or food does not reach it', () => {
    const l = town();
    const thirsty = addHome(l, 14, 6);
    l.s.stock.grain = 50;
    startFlood(l, 16, 150);
    townDays(l, 2);
    const view = buildingView(l.s, l.ctx, thirsty.id);
    expect(view?.advice).toEqual({ key: 'line.adviceWater', tone: 'bad' });
    expect(view?.lines[1]).toEqual({ key: 'line.homeLosing', tone: 'bad' });

    // A home with a well but far from any granary or market.
    addBuilding(l, 'well', 38, 6);
    const hungry = addHome(l, 36, 9);
    townDays(l, 2);
    expect(advice(l, hungry.id)).toEqual({ key: 'line.adviceFoodReach', tone: 'bad' });
  });

  it('feeds a home on fish from a granary, and says that better homes need a market within reach', () => {
    const l = town();
    addBuilding(l, 'well', 38, 6);
    addBuilding(l, 'granary', 38, 10);
    const home = addHome(l, 35, 6);
    l.s.capacity = storeCapacity(l.s, l.ctx);
    l.s.stock.fish = 80;
    startFlood(l, 16, 150);
    townDays(l, 2);
    // A granary hands out whatever food is in store: the home eats, and nothing is wrong with it.
    expect(needMet(home, 'food1')).toBe(true);
    expect(advice(l, home.id)).toEqual({ key: 'line.adviceMarket', tone: 'plain' });
    l.s.stock.grain = 80;
    l.s.stock.pottery = 5;
    townDays(l, 2);
    // Two kinds of food and pottery are in store, but only a market makes them count for a better home.
    expect(advice(l, home.id)).toEqual({ key: 'line.adviceMarket', tone: 'plain' });
    l.s.stock.grain = 0;
    l.s.stock.fish = 0;
    townDays(l, 2);
    expect(advice(l, home.id)?.key).toBe('line.adviceNoFood');
  });

  it('warns that a house whose needs fail will decline, and asks for a shrine when one is the next need', () => {
    const { l, id } = hutByTheCentre({
      grain: 80,
      fish: 80,
      pottery: 5,
      linen: 5,
      rations: 20,
      mudbrick: 10,
    });
    townDays(l, K.upgradeDays + 1);
    expect(buildingView(l.s, l.ctx, id)?.home?.level).toBe(2);
    expect(advice(l, id)).toEqual({ key: 'line.advicePlace', args: { name: 'b.shrine' }, tone: 'plain' });
    l.s.stock.pottery = 0;
    townDays(l, 4);
    const view = buildingView(l.s, l.ctx, id);
    expect(view?.lines[1]).toEqual({
      key: 'line.homeDeclining',
      args: { days: K.declineDays - 4 },
      tone: 'bad',
    });
    expect(view?.advice).toEqual({ key: 'line.adviceGood.pottery', tone: 'bad' });
  });
});

// ---------------------------------------------------------------- tile cards and the labour note

describe('a tile card', () => {
  it('tells the ground, the flood height that reaches it and whether water is in reach', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const map = s.map;
    const heights = floodHeights(map);
    let checked = 0;
    for (let i = 0; i < map.terrain.length; i += 37) {
      const view = tileView(s, ctx, i % map.w, Math.floor(i / map.w));
      expect(view).toMatchObject({
        x: i % map.w,
        y: Math.floor(i / map.w),
        terrain: map.terrain[i],
        feature: map.feature[i],
        height: map.elev[i] / 4,
        moisture: map.wet[i],
        underWater: map.water[i] === 1,
        floodsAt: heights[i] === 255 ? null : heights[i],
        buildingId: map.bld[i],
      });
      expect(view?.lines.length).toBeGreaterThan(0);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(100);
    const centre = s.buildings[0];
    expect(tileView(s, ctx, centre.x - 1, centre.y)?.waterInReach).toBe(true);
    expect(tileView(s, ctx, centre.x, centre.y)?.buildingId).toBe(centre.id);
    expect(tileView(s, ctx, -1, 0)).toBeNull();
    expect(tileView(s, ctx, 0, map.h)).toBeNull();
    expect(tileView(s, ctx, 1.5, 2)).toBeNull();
  });

  it('describes fields, earthworks and safe ground in words', () => {
    const l = town();
    const map = l.s.map;
    const keys = (x: number, y: number) => tileView(l.s, l.ctx, x, y)?.lines.map((line) => line.key);
    const at = (x: number, y: number) => y * map.w + x;
    expect(keys(0, 3)).toEqual(['line.tileRiver']);
    expect(keys(20, 3)).toEqual(['line.tileNeverFloods', 'line.tileNoWater']);
    expect(tileView(l.s, l.ctx, 3, 3)?.lines).toEqual([
      { key: 'line.tileNeverFloods', tone: 'good' },
      { key: 'line.tileSoil', args: { wet: 0, need: K.sowMoisture } },
      { key: 'line.tileWater' },
    ]);
    // A field: too dry, then damp, then sown, then cut, then too late in the year.
    map.crop[at(3, 3)] = Crop.Grain;
    l.s.day = 130;
    expect(keys(3, 3)?.[1]).toBe('line.fieldTooDry');
    map.wet[at(3, 3)] = 90;
    expect(tileView(l.s, l.ctx, 3, 3)?.lines[1]).toEqual({
      key: 'line.fieldSowable',
      args: { crop: 'crop.1', n: K.grainYield },
      tone: 'good',
    });
    map.cropStage[at(3, 3)] = CropStage.Growing;
    map.cropYield[at(3, 3)] = 45;
    expect(tileView(l.s, l.ctx, 3, 3)?.lines[1]).toEqual({
      key: 'line.fieldCrop',
      args: { crop: 'crop.1', stage: 'stage.crop.2', n: 4.5 },
      tone: 'plain',
    });
    // Stubble has borne its crop, on whatever day one asks: before the new year, after it, and when others are sown.
    map.cropStage[at(3, 3)] = CropStage.Stubble;
    for (const day of [250, 370, 370 + 130]) {
      l.s.day = day;
      expect(keys(3, 3)?.[1]).toBe('line.fieldStubble');
    }
    // Bare and damp: seed goes in up to the last day of the sowing, and from the next one on it is too late.
    map.cropStage[at(3, 3)] = CropStage.Empty;
    for (const [day, says] of [
      [SOW_LAST_DAY, 'line.fieldSowable'],
      [SOW_LAST_DAY + 1, 'line.fieldTooLate'],
      [250, 'line.fieldTooLate'],
      [K.daysPerYear - 1, 'line.fieldTooLate'],
    ] as const) {
      l.s.day = day;
      expect(keys(3, 3)?.[1], `day ${day}`).toBe(says);
    }
    // Damp, but its season has not come: each crop says when it does. Dry ground wants water first.
    for (const [crop, day] of [
      [Crop.Grain, 60],
      [Crop.Grain, K.grainFrom - 1],
      [Crop.Flax, K.grainFrom],
      [Crop.Flax, K.flaxFrom - 1],
    ] as const) {
      map.crop[at(3, 3)] = crop;
      l.s.day = K.daysPerYear + day;
      map.wet[at(3, 3)] = 90;
      expect(keys(3, 3)?.[1], `day ${day}`).toBe(`line.fieldTooEarly.${crop}`);
      l.s.day += 1;
      const last = day + 1 === (crop === Crop.Flax ? K.flaxFrom : K.grainFrom);
      expect(keys(3, 3)?.[1] === 'line.fieldSowable', `day ${day + 1}`).toBe(last);
      map.wet[at(3, 3)] = 10;
      expect(keys(3, 3)?.[1]).toBe('line.fieldTooDry');
    }
    map.crop[at(3, 3)] = Crop.Grain;
    l.s.day = 250;
    map.water[at(3, 3)] = 1;
    expect(keys(3, 3)).toEqual(['line.tileUnderWater', 'line.fieldUnderWater', 'line.tileWater']);
    // Earthworks and other features.
    setFeature(map, 4, 8, 4, 8, Feature.Dike);
    setFeature(map, 5, 8, 5, 8, Feature.Canal);
    setFeature(map, 6, 8, 6, 8, Feature.Trees);
    map.plan[at(7, 8)] = Feature.Canal;
    map.planWork[at(7, 8)] = 25;
    expect(keys(4, 8)).toContain('line.dikeSound');
    map.dikeHp[at(4, 8)] = 0;
    expect(keys(4, 8)).toContain('line.dikeBreached');
    expect(keys(5, 8)).toContain('line.canalDry');
    expect(tileView(l.s, l.ctx, 6, 8)?.lines).toContainEqual({
      key: 'line.tileFeature',
      args: { name: 'feature.4' },
    });
    expect(tileView(l.s, l.ctx, 7, 8)?.lines).toContainEqual({
      key: 'line.tilePlan',
      args: { name: 'feature.2', days: 3 },
    });
  });

  it('warns of ground that an ordinary flood reaches', () => {
    const l = land(flatMap(12, 6, 13), scriptedFlood(16, 16));
    setRiver(l.s.map, 0, 0, 0, 5);
    setGround(l.s.map, 8, 0, 11, 5, 19);
    ensureCache(l.s, l.ctx);
    expect(tileView(l.s, l.ctx, 3, 3)).toMatchObject({ floodsAt: 14, height: 13 });
    expect(tileView(l.s, l.ctx, 3, 3)?.lines[0]).toEqual({
      key: 'line.tileFloodsAt',
      args: { cubits: 14 },
      tone: 'warn',
    });
    expect(tileView(l.s, l.ctx, 9, 3)?.lines[0]).toEqual({
      key: 'line.tileFloodsAt',
      args: { cubits: 20 },
      tone: 'plain',
    });
  });
});

describe('the note of the labour panel', () => {
  it('follows the farming year, a shortage of hands and a stoppage', () => {
    const l = town();
    const map = l.s.map;
    addHome(l, 14, 6, 4);
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) map.crop[y * map.w + x] = Crop.Grain;
    l.s.day = 30;
    expect(labourView(l.s, l.ctx).note).toEqual({ key: 'line.labourAkhet' });
    // The first seed comes up while the flood season is not over yet: then the fields neither rest nor lie under water.
    l.s.day = 115;
    map.cropStage[3 * map.w + 3] = CropStage.Growing;
    expect(labourView(l.s, l.ctx).note.key).toBe('line.labourCalm');
    map.cropStage[3 * map.w + 3] = CropStage.Empty;
    l.s.day = 130;
    map.wet.fill(90);
    const sowing = labourView(l.s, l.ctx);
    expect(sowing.note).toEqual({ key: 'line.labourSowing', args: { n: 16 } });
    expect(sowing.farmDemand).toBe(Math.ceil((16 * K.sowWork) / 15));
    map.cropStage[2 * map.w + 2] = CropStage.Ripe;
    expect(labourView(l.s, l.ctx).note).toEqual({ key: 'line.labourHarvest', args: { n: 1 } });
    l.s.labour.demand.crafts = 9;
    l.s.labour.workers = 2;
    expect(labourView(l.s, l.ctx).note).toEqual({ key: 'line.labourShort', args: { n: 7 }, tone: 'warn' });
    l.s.maat.strike = 6;
    expect(labourView(l.s, l.ctx).note).toEqual({ key: 'line.labourStrike', args: { days: 6 }, tone: 'bad' });
  });
});

// ---------------------------------------------------------------- the English table

describe('the English text for the land, the town and play', () => {
  const has = (key: string) => expect(TEXT[key], key).toBeTypeOf('string');

  it('names every good, building, need, kind of work and category', () => {
    for (const good of GOOD_IDS) has(`good.${good}`);
    for (const id of Object.keys(CONTENT.buildings)) {
      has(`b.${id}`);
      has(`b.${id}.d`);
    }
    const needs = new Set<NeedId>(CONTENT.houseLevels.flatMap((level) => level.needs));
    expect(needs.size).toBe(13);
    for (const need of needs) has(`need.${need}`);
    for (const cat of LABOUR_CATEGORIES) has(`labour.${cat}`);
    const categories = new Set<BuildCategory>(Object.values(CONTENT.buildings).map((def) => def.category));
    expect(categories.size).toBe(9);
    for (const cat of categories) has(`cat.${cat}`);
  });

  it('has a sentence for every refusal, warning and alert', () => {
    // Listed as records so that a new reason, warning or alert kind fails to compile until it has its text.
    const whys: Record<Why, true> = {
      ok: true,
      offMap: true,
      occupied: true,
      terrain: true,
      needsWater: true,
      needsBank: true,
      needsMarsh: true,
      needsDeposit: true,
      needsTrees: true,
      tooFarFromWater: true,
      needsLastingWater: true,
      notAllowed: true,
      needsDiscovery: true,
      needsRank: true,
      needsStage: true,
      unique: true,
      underWater: true,
      noPoints: true,
      alreadyKnown: true,
      noDock: true,
      noOffice: true,
      noGoods: true,
      busy: true,
      noShrine: true,
      tooSoon: true,
      unknown: true,
    };
    const warnings: Record<PlacementCheck['warnings'][number], true> = {
      floodRisk: true,
      farFromStore: true,
      noWorkers: true,
      noMaterials: true,
    };
    const alerts: Record<AlertKind, true> = {
      hunger: true,
      lowFood: true,
      noWater: true,
      noStoreRoom: true,
      floodDamage: true,
      noWorkers: true,
      noMaterials: true,
      farFromStore: true,
      strike: true,
      request: true,
      unpaidRations: true,
      homeless: true,
      decline: true,
    };
    for (const why of Object.keys(whys)) has(`why.${why}`);
    for (const warning of Object.keys(warnings)) has(`warn.${warning}`);
    for (const alert of Object.keys(alerts)) has(`alert.${alert}`);
  });

  it('names the seasons, the months in the Egyptian way, the ranks and the land', () => {
    for (let k = 0; k <= 3; k++) has(`season.${k}`);
    for (let k = 0; k <= 12; k++) has(`month.${k}`);
    expect(TEXT['month.0']).toBe('First month of Akhet');
    expect(TEXT['month.5']).toBe('Second month of Peret');
    expect(TEXT['month.11']).toBe('Fourth month of Shemu');
    for (let k = 0; k <= 4; k++) has(`rank.${k}`);
    for (const k of Object.values(Terrain)) has(`terrain.${k}`);
    for (const k of Object.values(Feature)) has(`feature.${k}`);
    for (const k of [Crop.Grain, Crop.Flax]) has(`crop.${k}`);
    for (const k of Object.values(CropStage)) has(`stage.crop.${k}`);
  });

  it('has every line and log key that the land, the town and play can emit', () => {
    const files = [
      'flood',
      'farming',
      'economy',
      'construction',
      'housing',
      'labour',
      'commands',
      'selectors',
    ];
    const keys = new Set<string>();
    for (const file of files) {
      const source = readFileSync(`src/core/${file}.ts`, 'utf8');
      for (const [, key] of source.matchAll(/['`]((?:log|line)\.[\w.]+)/g)) keys.add(key ?? '');
    }
    expect(keys.size).toBeGreaterThan(70);
    // Keys that end in a full stop are completed in the code: by a store class or by a need.
    const completed: Record<string, string[]> = {
      'line.storeFill.': ['food', 'goods', 'bulk'],
      'line.adviceNoRoom.': ['food', 'goods', 'bulk'],
      'line.adviceGood.': ['pottery', 'linen', 'rations', 'fine'],
      'line.fieldTooEarly.': ['1', '2'],
    };
    for (const key of keys) {
      if (!key.endsWith('.')) has(key);
      else {
        expect(completed[key], key).toBeDefined();
        for (const end of completed[key] ?? []) has(key + end);
      }
    }
  });

  it('keeps to the agreed families of keys, repeats none of the other table and fits a phone', () => {
    const families =
      /^(good|b|need|why|warn|alert|cat|labour|season|month|rank|terrain|feature|crop|stage\.crop|line|log)\./;
    for (const [key, text] of Object.entries(TEXT)) {
      expect(key).toMatch(families);
      expect(WORLD_TEXT[key], `${key} is in both tables`).toBeUndefined();
      expect(text.length, key).toBeGreaterThan(0);
      expect(text.length, key).toBeLessThanOrEqual(120);
      // Every value put into a sentence is one the code supplies under a simple name.
      for (const [, name] of text.matchAll(/\{(\w*)\}/g)) expect(name, key).toMatch(/^[a-z]+$/);
    }
  });
});
