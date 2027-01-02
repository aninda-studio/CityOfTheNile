// SPDX-License-Identifier: GPL-3.0-or-later
//
// Determinism (technical design 3) and the day step (4): the same seed and the same commands give the
// same game, a new game is laid out the same way every time, and the new year does its work.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { dayOfYear, yearOf } from '../../../src/core/calendar';
import { K } from '../../../src/core/constants';
import { floodReachAt } from '../../../src/core/flood';
import { needMet } from '../../../src/core/housing';
import { serialize } from '../../../src/core/save';
import { type Game, newGame, stepDay } from '../../../src/core/sim';
import { CropStage, Feature, type GameState, Terrain } from '../../../src/core/types';
import { villagePlayer } from './helpers';

/** Plays the scripted village for a number of days and returns the game as saved text. */
function playVillage(days: number, seed?: number): string {
  const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard', seed);
  const play = villagePlayer({ s, ctx });
  for (let day = 0; day < days; day++) {
    play();
    stepDay(s, ctx);
  }
  return serialize(s);
}

function stepUntil(game: Game, test: (s: GameState) => boolean): void {
  do stepDay(game.state, game.ctx);
  while (!test(game.state));
}

describe('the same seed and the same commands', () => {
  it('give the same serialised state after three years', () => {
    const first = playVillage(3 * K.daysPerYear);
    const second = playVillage(3 * K.daysPerYear);
    expect(second).toBe(first);
    // The run was a real game, not an empty valley.
    const s = JSON.parse(first);
    expect(s.people).toBeGreaterThan(40);
    expect(s.buildings.length).toBeGreaterThan(15);
    expect(s.stats.years).toHaveLength(3);
  });

  it('give a different game with a different seed', () => {
    expect(playVillage(40, 7)).not.toBe(playVillage(40, 8));
  });
});

describe('a new game', () => {
  it('is the same every time, and takes the seed of the mission unless given one', () => {
    const a = newGame(CONTENT, 'dev', 'standard');
    const b = newGame(CONTENT, 'dev', 'standard');
    expect(serialize(a.state)).toBe(serialize(b.state));
    const mission = CONTENT.missions.find((m) => m.id === 'dev');
    expect(a.state.seed).toBe(mission?.seed);
    expect(newGame(CONTENT, 'dev', 'standard', 99).state.seed).toBe(99);
    expect(() => newGame(CONTENT, 'nowhere', 'standard')).toThrow(/Unknown mission/);
  });

  it('begins on day 95 with the first flood ebbing and the basin wet, the bank dry', () => {
    const { state: s } = newGame(CONTENT, 'dev', 'standard');
    expect(s.day).toBe(95);
    expect(s.flood.peak).toBeGreaterThanOrEqual(K.floodMin);
    expect(s.flood.level).toBeGreaterThan(K.lowWater);
    expect(s.flood.level).toBeLessThan(s.flood.peak);
    let soaked = 0;
    let dry = 0;
    for (let i = 0; i < s.map.terrain.length; i++) {
      if (s.map.terrain[i] !== Terrain.Soil) continue;
      if (s.map.wet[i] >= K.sowMoisture) soaked += 1;
      else if (s.map.wet[i] === 0) dry += 1;
      // The moisture came from the water and from nowhere else.
      expect(s.map.wet[i] > 0).toBe(s.map.floodDays[i] > 0);
    }
    expect(soaked).toBeGreaterThan(200);
    expect(dry).toBeGreaterThan(200);
    expect(s.fx).toEqual([]);
    expect(s.maat.value).toBe(K.maatStart);
    expect(s.outcome).toBe('playing');
  });

  it('has a finished town centre and finished huts for the first people, five to a hut, joined by road', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const mission = ctx.mission;
    const centre = s.buildings[0];
    expect(centre).toMatchObject({ type: 'townCentre', built: 1, hp: 100 });
    const homes = s.buildings.slice(1);
    expect(homes).toHaveLength(Math.ceil(mission.start.people / 5));
    let housed = 0;
    for (const home of homes) {
      expect(home).toMatchObject({ type: 'house', built: 1, level: 1, hp: 100 });
      // Every hut is full but the last, which takes whoever is left.
      expect(home.people).toBe(home === homes[homes.length - 1] ? mission.start.people - housed : 5);
      housed += home.people ?? 0;
      // Close by, on ground the flood is not standing on, with a road at the door.
      expect(Math.abs(home.x - centre.x)).toBeLessThanOrEqual(12);
      expect(Math.abs(home.y - centre.y)).toBeLessThanOrEqual(12);
      let road = false;
      for (let y = home.y - 1; y <= home.y + 2; y++) {
        for (let x = home.x - 1; x <= home.x + 2; x++) {
          const i = y * s.map.w + x;
          const inside = x >= home.x && x < home.x + 2 && y >= home.y && y < home.y + 2;
          if (inside) expect([s.map.bld[i], s.map.water[i]]).toEqual([home.id, 0]);
          else if (s.map.feature[i] === Feature.Road) road = true;
        }
      }
      expect(road).toBe(true);
    }
    expect(housed).toBe(mission.start.people);
    expect(s.people).toBe(mission.start.people);
    expect(s.homeless).toBe(0);
    expect(s.nextId).toBe(s.buildings.length + 1);
    expect(ctx.cache.byId.size).toBe(s.buildings.length);
    expect(s.capacity.food).toBe(200);
    expect(s.labour.workers).toBe(Math.floor(mission.start.people * K.workerShare));
  });

  it('gives every first home water and food from the first day', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    stepDay(s, ctx);
    for (const home of s.buildings.slice(1)) {
      expect(needMet(home, 'water')).toBe(true);
      expect(needMet(home, 'food1')).toBe(true);
    }
    expect(s.people).toBe(ctx.mission.start.people);
  });

  it('scales the starting stores with the difficulty', () => {
    const gentle = newGame(CONTENT, 'dev', 'gentle').state;
    const standard = newGame(CONTENT, 'dev', 'standard').state;
    const hard = newGame(CONTENT, 'dev', 'hard').state;
    expect(standard.stock.grain).toBe(160);
    expect(gentle.stock.grain).toBe(160 * K.diffStartStock[0]);
    expect(hard.stock.grain).toBe(160 * K.diffStartStock[2]);
    expect(hard.stock.gold).toBe(0);
  });

  it('puts the first homes on the mound and the bank, dry, on twenty valleys and with more people', () => {
    for (const people of [24, 40, 60]) {
      const dev = CONTENT.missions.find((m) => m.id === 'dev');
      if (!dev) throw new Error('the development mission is missing');
      const content = { ...CONTENT, missions: [{ ...dev, start: { ...dev.start, people } }] };
      for (let seed = 1; seed <= 20; seed++) {
        const { state: s, ctx } = newGame(content, 'dev', 'standard', seed);
        const label = `${people} people, seed ${seed}`;
        expect(s.homeless, label).toBe(0);
        expect(s.people, label).toBe(people);
        // Dry in a flood a spread above the usual one: none of the first homes is in the basin.
        const usual = floodReachAt(s.map, ctx.mission.flood.mean + ctx.mission.flood.spread);
        const centre = s.buildings[0];
        for (const home of s.buildings.slice(1)) {
          for (const d of [0, 1, s.map.w, s.map.w + 1])
            expect(usual[home.y * s.map.w + home.x + d], label).toBe(0);
        }
        // The town centre is not walled in between its homes and the river: from its yard one can
        // walk, round buildings and without wading, to ground well away from it.
        const seen = new Set<number>([(centre.y - 1) * s.map.w + centre.x]);
        const queue = [...seen];
        let farthest = 0;
        for (let k = 0; k < queue.length; k++) {
          const i = queue[k];
          const x = i % s.map.w;
          const y = (i - x) / s.map.w;
          farthest = Math.max(farthest, Math.abs(x - centre.x) + Math.abs(y - centre.y));
          for (const j of [i - 1, i + 1, i - s.map.w, i + s.map.w]) {
            const open = s.map.terrain[j] !== Terrain.Water && s.map.bld[j] === 0;
            if (j >= 0 && j < s.map.terrain.length && open && !seen.has(j)) {
              seen.add(j);
              queue.push(j);
            }
          }
        }
        expect(farthest, `${label}: a way out of the yard`).toBeGreaterThan(30);
      }
    }
  });

  it('keeps the first homes a tile back from the river wherever a flood could reach them', () => {
    // A home that touches the water cannot be ringed by a dike. The mound stands above every flood
    // and needs none; on the crest of the bank the homes leave the river side free.
    const touchesRiver = (s: GameState, home: { x: number; y: number; w: number; h: number }): boolean => {
      for (let y = home.y - 1; y <= home.y + home.h; y++) {
        for (let x = home.x - 1; x <= home.x + home.w; x++) {
          const onMap = x >= 0 && y >= 0 && x < s.map.w && y < s.map.h;
          if (onMap && s.map.terrain[y * s.map.w + x] === Terrain.Water) return true;
        }
      }
      return false;
    };
    const atTheEdge = (id: string, seed?: number): number => {
      const { state: s } = newGame(CONTENT, id, 'standard', seed);
      const highest = floodReachAt(s.map, K.floodMax);
      const floods = (home: { x: number; y: number }): boolean =>
        [0, 1, s.map.w, s.map.w + 1].some((d) => highest[home.y * s.map.w + home.x + d] === 1);
      return s.buildings.filter((b) => b.type === 'house' && floods(b) && touchesRiver(s, b)).length;
    };
    // The crest of the development valley and of the lake country's river bank is two tiles wide or
    // less: a home there has no drier place to step back to, and stays where it is. In the lean
    // years fourteen homes fill a crest of two or three tiles between the mound and a flood channel,
    // and the last of them takes the one dry plot that is left, at the water.
    const narrowBank = ['dev', 'm6', 'm7'];
    for (const mission of CONTENT.missions) {
      if (!narrowBank.includes(mission.id)) expect(atTheEdge(mission.id), mission.id).toBe(0);
    }
    // Other valleys with the plain of the White Walls: before, one to three homes of eight stood at
    // the water's edge on ten of twelve.
    for (let seed = 1; seed <= 10; seed++) expect(atTheEdge('m3', seed), `m3, seed ${seed}`).toBe(0);
  });

  it('joins every first home to the town centre by road, across a flood channel where one lies between', () => {
    // In flood a channel is twelve steps a tile for people on foot and three on a road: a home left
    // beyond one without a road would lose the centre's food for weeks of every year.
    let crossings = 0;
    for (const mission of CONTENT.missions) {
      const { state: s } = newGame(CONTENT, mission.id, 'standard');
      const { w, terrain, feature } = s.map;
      const centre = s.buildings[0];
      const seen = new Set<number>([(centre.y - 1) * w + centre.x]);
      const queue = [...seen];
      for (let k = 0; k < queue.length; k++) {
        for (const j of [queue[k] - 1, queue[k] + 1, queue[k] - w, queue[k] + w]) {
          if (j < 0 || j >= terrain.length || seen.has(j) || feature[j] !== Feature.Road) continue;
          seen.add(j);
          queue.push(j);
          if (terrain[j] === Terrain.Marsh) crossings += 1;
        }
      }
      for (const home of s.buildings.filter((b) => b.type === 'house')) {
        const doors = [
          (home.y - 1) * w + home.x,
          (home.y - 1) * w + home.x + 1,
          (home.y + 2) * w + home.x,
          (home.y + 2) * w + home.x + 1,
          home.y * w + home.x - 1,
          (home.y + 1) * w + home.x - 1,
          home.y * w + home.x + 2,
          (home.y + 1) * w + home.x + 2,
        ];
        expect(
          doors.some((i) => seen.has(i)),
          `${mission.id}: home at ${home.x}, ${home.y}`,
        ).toBe(true);
      }
    }
    // The missions that begin with many people do have homes beyond a channel (the lean years, the
    // lake country and Waset): the test would be idle if none had.
    expect(crossings).toBeGreaterThanOrEqual(3);
  });

  it('lays a street from the town centre away from the river', () => {
    const { state: s } = newGame(CONTENT, 'dev', 'standard');
    const centre = s.buildings[0];
    const row = (centre.y + 1) * s.map.w;
    const riverEast = Array.from(s.map.terrain.subarray(row + centre.x, row + s.map.w)).includes(
      Terrain.Water,
    );
    const riverWest = Array.from(s.map.terrain.subarray(row, row + centre.x)).includes(Terrain.Water);
    // The river is on one side only in this row; the street runs the other way.
    expect(riverEast).not.toBe(riverWest);
    const step = riverWest ? 1 : -1;
    const from = riverWest ? centre.x + centre.w : centre.x - 1;
    let paved = 0;
    while (s.map.feature[row + from + paved * step] === Feature.Road) paved++;
    // The yard's tile and six of street.
    expect(paved).toBe(7);
  });

  it('settles on other valleys too', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { state: s, ctx } = newGame(CONTENT, 'dev', 'hard', seed);
      expect(s.people, `seed ${seed}`).toBe(ctx.mission.start.people);
      stepDay(s, ctx);
      const dry = s.buildings.filter((b) => b.type === 'house' && !needMet(b, 'water'));
      expect(dry, `seed ${seed}`).toEqual([]);
    }
  });
});

describe('the day step', () => {
  it('moves the calendar one day and leaves the effects of the day for the app to clear', () => {
    const game = newGame(CONTENT, 'dev', 'standard');
    game.state.fx.push({ k: 'card' });
    stepDay(game.state, game.ctx);
    expect(game.state.day).toBe(96);
    expect(game.state.fx[0]).toEqual({ k: 'card' });
  });

  it('never lets the list of effects grow beyond 64, keeping the newest', () => {
    const game = newGame(CONTENT, 'dev', 'standard');
    for (let k = 0; k < 200; k++) game.state.fx.push({ k: 'harvest', tile: k });
    stepDay(game.state, game.ctx);
    expect(game.state.fx).toHaveLength(64);
    expect(game.state.fx).toContainEqual({ k: 'harvest', tile: 199 });
    expect(game.state.fx).not.toContainEqual({ k: 'harvest', tile: 0 });
  });

  it('does the work of the new year: the record, the counts, the flood and the trade, but not in the fields', () => {
    const game = newGame(CONTENT, 'dev', 'standard');
    const s = game.state;
    stepUntil(game, (x) => dayOfYear(x.day) === K.daysPerYear - 1);
    const firstPeak = s.flood.peak;
    s.stats.harvestThisYear = 123;
    s.stats.fieldsHarvestedThisYear = 45;
    s.trade.orders.push({ partner: 'abu', good: 'grain', mode: 'import', amount: 50, done: 20 });
    const field = s.map.terrain.indexOf(Terrain.Soil);
    s.map.crop[field] = 1;
    s.map.cropStage[field] = CropStage.Stubble;
    s.map.floodDays[field] = 40;
    const people = s.people;
    const maat = Math.round(s.maat.value);
    expect(s.flood.nextPeak).toBeGreaterThan(0);
    const forecast = s.flood.nextPeak;

    stepDay(s, game.ctx);
    expect(yearOf(s.day)).toBe(2);
    expect(s.stats.years).toEqual([
      { year: 1, people, peak: firstPeak, harvest: 123, maat, hungerDays: s.stats.years[0]?.hungerDays },
    ]);
    expect(s.stats.harvestThisYear).toBe(0);
    expect(s.stats.hungerDaysThisYear).toBeLessThanOrEqual(1);
    expect(s.flood.peak).toBe(forecast);
    expect(s.flood.nextPeak).toBe(0);
    expect(s.flood.history).toEqual([firstPeak]);
    expect(s.flood.tally.year).toBe(2);
    expect(s.map.floodDays[field]).toBe(0);
    expect(s.trade.orders[0]?.done).toBe(0);
    // Stubble lies on, and the harvest is still the one that was begun before the new year.
    expect(s.map.cropStage[field]).toBe(CropStage.Stubble);
    expect(s.stats.fieldsHarvestedThisYear).toBe(45);
    stepUntil(game, (x) => dayOfYear(x.day) === K.fallEnd);
    expect(s.stats.fieldsHarvestedThisYear).toBe(0);
  });

  it('counts the years without famine, and starts again after a hungry one', () => {
    const game = newGame(CONTENT, 'dev', 'standard');
    const s = game.state;
    // Plenty in store: nobody goes hungry in the first year.
    s.stock.grain = 5000;
    s.capacity.food = 6000;
    stepUntil(game, (x) => dayOfYear(x.day) === 0);
    expect(s.stats.yearsWithoutFamine).toBe(1);
    s.stats.hungerDaysThisYear = 3;
    stepUntil(game, (x) => dayOfYear(x.day) === 0);
    expect(s.stats.years[1]?.hungerDays).toBeGreaterThanOrEqual(3);
    expect(s.stats.yearsWithoutFamine).toBe(0);
  });

  it('draws a flood for every year that follows the long record: about 15 cubits, in runs', () => {
    const game = newGame(CONTENT, 'dev', 'standard', 4242);
    const s = game.state;
    // The granary is topped up each year so that the settlement lives on; only the river is watched.
    for (let year = 0; year < 60; year++) {
      s.stock.grain = 5000;
      stepUntil(game, (x) => dayOfYear(x.day) === 0);
    }
    const peaks = [...s.flood.history, s.flood.peak];
    expect(peaks).toHaveLength(61);
    const mean = peaks.reduce((sum, p) => sum + p, 0) / peaks.length;
    expect(Math.abs(mean - game.ctx.mission.flood.mean)).toBeLessThan(1);
    for (const p of peaks) {
      expect(p).toBeGreaterThanOrEqual(K.floodMin);
      expect(p).toBeLessThanOrEqual(K.floodMax);
    }
    // Good and lean years come in runs: a year leans the way the year before it did.
    let together = 0;
    for (let k = 1; k < peaks.length; k++) together += (peaks[k] - mean) * (peaks[k - 1] - mean);
    expect(together).toBeGreaterThan(0);
  });
});
