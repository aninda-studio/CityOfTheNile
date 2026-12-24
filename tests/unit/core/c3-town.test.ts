// SPDX-License-Identifier: GPL-3.0-or-later
//
// Whole games on the plain valley, with every part of the simulation in play at once: a scripted
// player grows a village into a town over twelve years, a careless one loses the village, and the
// same games are played twice, saved and loaded, and timed.
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { tr } from '../../../src/content/text';
import { K, QC } from '../../../src/core/constants';
import { riverDistance } from '../../../src/core/mapgen';
import { rankOf } from '../../../src/core/objectives';
import { deserialize, serialize } from '../../../src/core/save';
import { newGame, stepDay } from '../../../src/core/sim';
import { makeContext } from '../../../src/core/state';
import {
  type BuildingId,
  type Difficulty,
  Feature,
  type GameState,
  type MapState,
  Terrain,
} from '../../../src/core/types';
import { type KeyWatch, keyWatch } from './text-keys';
import {
  brokenInvariant,
  carelessPlayer,
  homesByLevel,
  runTown,
  TOWN_CONTENT,
  type TownRun,
  townPlayer,
  yearTable,
} from './town-player';

const YEARS = 12;
/** A twelve-year game with its player takes some seconds; several are played here. */
const LONG = 240_000;

const watch: KeyWatch = keyWatch();

/** Plays the scripted town, looking at everything on show once a week, and prints its yearly table. */
function playTown(difficulty: Difficulty): TownRun {
  const run = runTown({
    years: YEARS,
    difficulty,
    eachDay: (s, ctx, day) => {
      if (day % 7 === 0) watch.look(s, ctx);
    },
  });
  console.log(`The town at ${difficulty} difficulty\n${yearTable(run.rows)}`);
  return run;
}

const built = (s: GameState, type: BuildingId): number =>
  s.buildings.filter((b) => b.type === type && b.built >= 1).length;

const featureTiles = (s: GameState, feature: number): number =>
  s.map.feature.filter((f) => f === feature).length;

/** A column in the middle of the river in a row. */
function riverColumn(map: MapState, y: number): number {
  const wet: number[] = [];
  for (let x = 0; x < map.w; x++) if (map.terrain[y * map.w + x] === Terrain.Water) wet.push(x);
  return wet[wet.length >> 1] ?? 0;
}

// ---------------------------------------------------------------- the town at standard difficulty

describe('a town on the plain valley at standard difficulty', () => {
  let run: TownRun;
  /** Every log line of the game: the log itself keeps only the latest. */
  const logKeys = new Set<string>();

  beforeAll(() => {
    run = runTown({
      years: YEARS,
      difficulty: 'standard',
      eachDay: (s, ctx, day) => {
        if (day % 7 === 0) watch.look(s, ctx);
        for (const entry of s.events.log) logKeys.add(entry.key);
      },
    });
    console.log(`The town at standard difficulty\n${yearTable(run.rows)}`);
  }, LONG);

  it('plays twelve years without an error, a number gone wrong or a stock below nothing', () => {
    expect(run.rows.length).toBe(YEARS);
    expect(run.broken).toBe('');
    expect(run.s.outcome).not.toBe('lost');
  });

  it("keeps ma'at between 0 and 100", () => {
    expect(run.maatMin).toBeGreaterThanOrEqual(0);
    expect(run.maatMax).toBeLessThanOrEqual(100);
  });

  it('grows past two hundred people and becomes a town', () => {
    expect(run.s.people).toBeGreaterThan(200);
    expect(rankOf(run.s, run.ctx)).toBeGreaterThanOrEqual(2);
  });

  it('never has a year with more than twenty days of hunger', () => {
    expect(Math.max(...run.rows.map((row) => row.hungerDays))).toBeLessThanOrEqual(20);
    expect(Math.max(...run.s.stats.years.map((year) => year.hungerDays))).toBeLessThanOrEqual(20);
  });

  it('brings homes to the third rank, with pottery, linen, bread and a shrine', () => {
    const homes = homesByLevel(run.s);
    expect(homes[2] + homes[3] + homes[4]).toBeGreaterThanOrEqual(10);
    for (const type of ['potter', 'weaver', 'bakery', 'shrine', 'market', 'well'] as const)
      expect(built(run.s, type), type).toBeGreaterThan(0);
  });

  it('eats three kinds of food and keeps a granary and a storehouse', () => {
    for (const type of ['fishery', 'garden', 'granary', 'storehouse'] as const)
      expect(built(run.s, type), type).toBeGreaterThan(0);
    // Grain came in every year, lean floods included.
    expect(Math.min(...run.rows.map((row) => row.harvest))).toBeGreaterThan(300);
    expect(run.s.stock.fish).toBeGreaterThan(0);
    expect(run.s.stock.vegetables).toBeGreaterThan(0);
  });

  it('stands where the land asks: homes on the bank or by a well, fields in the basin', () => {
    const { s } = run;
    const map = s.map;
    const far = riverDistance(map);
    const centre = s.buildings[0];
    const middle = (b: { x: number; y: number; w: number; h: number }): number =>
      (b.y + (b.h >> 1)) * map.w + b.x + (b.w >> 1);
    const homes = s.buildings.filter((b) => b.type === 'house');
    // The crest of the bank is two tiles wide on this map: a home on it is within two tiles of the river.
    const onBank = homes.filter((b) => far[b.y * map.w + b.x] <= 2 || far[middle(b)] <= 2);
    expect(onBank.length).toBeGreaterThanOrEqual(12);
    // Every home further from the river than a household will walk for water has a well close by.
    const wells = s.buildings.filter((b) => b.type === 'well' && b.built >= 1);
    expect(wells.length).toBeGreaterThan(0);
    const inland = homes.filter((b) => far[middle(b)] > K.waterReach);
    expect(inland.length).toBeGreaterThan(0);
    for (const home of inland) {
      const near = wells.some((w) => Math.abs(w.x - home.x) + Math.abs(w.y - home.y) <= 8);
      expect(near, `home at ${home.x}, ${home.y}`).toBe(true);
    }
    // Every field lies in the basin, below the bank: ground an ordinary flood of 15 cubits covers.
    let fields = 0;
    for (let i = 0; i < map.crop.length; i++) {
      if (map.crop[i] === 0) continue;
      fields += 1;
      expect(map.elev[i]).toBeLessThan(15 * QC);
    }
    expect(fields).toBeGreaterThan(200);
    // Nothing was built across the river, where nobody could go without a ferry.
    const side = Math.sign(centre.x - riverColumn(map, centre.y));
    for (const b of s.buildings) expect(Math.sign(b.x - riverColumn(map, b.y)), b.type).toBe(side);
  });

  it('digs a canal, raises a dike and lays a road', () => {
    expect(run.player.deeds.canalTiles.length).toBeGreaterThan(0);
    // Dug and raised, not only marked out.
    expect(featureTiles(run.s, Feature.Canal)).toBe(run.player.deeds.canalTiles.length);
    expect(featureTiles(run.s, Feature.Dike)).toBe(run.player.deeds.dikeTiles.length);
    expect(featureTiles(run.s, Feature.Dike)).toBeGreaterThan(0);
    expect(run.player.deeds.roadTiles).toBeGreaterThan(0);
  });

  it('builds a school and makes more than two discoveries', () => {
    expect(built(run.s, 'school')).toBe(1);
    expect(run.s.knowledge.known.length).toBeGreaterThanOrEqual(2);
    expect(run.player.deeds.discoveries).toEqual(run.s.knowledge.known);
  });

  it('sells and buys at its dock', () => {
    expect(built(run.s, 'dock')).toBe(1);
    expect(run.s.trade.orders.some((order) => order.mode === 'export')).toBe(true);
    expect(run.s.trade.orders.some((order) => order.mode === 'import')).toBe(true);
    expect(logKeys.has('log.tradeSold')).toBe(true);
    expect(logKeys.has('log.tradeBought')).toBe(true);
  });

  it('holds a festival, answers a card and meets a request', () => {
    expect(run.player.deeds.festivals).toBeGreaterThan(0);
    expect(logKeys.has('log.festival')).toBe(true);
    expect(run.player.deeds.cardsAnswered).toBeGreaterThan(0);
    expect(logKeys.has('log.card')).toBe(true);
    expect(run.player.deeds.requestsMet).toBe(1);
    expect(logKeys.has('log.requestMet')).toBe(true);
    expect(logKeys.has('log.requestMissed')).toBe(false);
  });

  it('builds a mastaba to the end', () => {
    expect(built(run.s, 'mastaba')).toBe(1);
    expect(logKeys.has('log.monument')).toBe(true);
  });

  it('is played without one command the game refuses', () => {
    expect(run.player.deeds.refused).toEqual({});
  });

  it('steps a day in under 4 ms on average', () => {
    const total = run.stepMs.reduce((sum, ms) => sum + ms, 0);
    const average = total / run.stepMs.length;
    const worst = Math.max(...run.stepMs);
    console.log(
      `stepDay over the town run: average ${average.toFixed(3)} ms, worst ${worst.toFixed(1)} ms, ${run.stepMs.length} days`,
    );
    expect(average).toBeLessThan(4);
  });

  it(
    'ends in the very same state when played again',
    () => {
      const again = runTown({ years: YEARS, difficulty: 'standard' });
      expect(serialize(again.s)).toBe(serialize(run.s));
    },
    LONG,
  );
});

// ---------------------------------------------------------------- the other difficulties

describe('the same town at the other difficulties', () => {
  it.each(['gentle', 'hard'] as const)(
    'plays twelve years at %s difficulty without breaking',
    (difficulty) => {
      const run = playTown(difficulty);
      expect(run.rows.length).toBe(YEARS);
      expect(run.broken).toBe('');
      expect(run.maatMin).toBeGreaterThanOrEqual(0);
      expect(run.maatMax).toBeLessThanOrEqual(100);
    },
    LONG,
  );
});

// ---------------------------------------------------------------- saving and loading

describe('a town saved and loaded in the middle of the game', () => {
  it(
    'goes on exactly as the game it was saved from',
    () => {
      const first = runTown({ years: 4, difficulty: 'standard' });
      const text = serialize(first.s);
      const loaded = deserialize(text, TOWN_CONTENT);
      const loadedCtx = makeContext(TOWN_CONTENT, loaded);
      expect(serialize(loaded)).toBe(text);
      // Both games get a new player, as when somebody sits down to a saved game: what the player
      // of the first four years kept in mind is in no save file.
      const games = [
        { s: first.s, ctx: first.ctx, player: townPlayer({ s: first.s, ctx: first.ctx }) },
        { s: loaded, ctx: loadedCtx, player: townPlayer({ s: loaded, ctx: loadedCtx }) },
      ];
      const [kept, back] = games.map((from) => runTown({ years: 6, difficulty: 'standard', from }));
      expect(kept.rows.length).toBe(2);
      expect(back.broken).toBe('');
      expect(serialize(back.s)).toBe(serialize(kept.s));
      expect(back.rows).toEqual(kept.rows);
    },
    LONG,
  );
});

// ---------------------------------------------------------------- a careless player

describe('a player who builds homes and nothing else', () => {
  /** Plays five years and reports the most people the village had and whether anything broke. */
  function neglect(greatWork: boolean) {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const began = s.day;
    const play = carelessPlayer({ s, ctx }, greatWork);
    const seen = { most: 0, broken: '', strikeDays: 0, idleInStrike: true, log: new Set<string>() };
    for (let day = 0; day < 5 * K.daysPerYear; day++) {
      play();
      // Hands are shared out before ma'at is reckoned, so a stoppage shows in the work of the day after.
      const stopped = s.maat.strike > 0;
      stepDay(s, ctx);
      s.fx.length = 0;
      if (day % 7 === 0) watch.look(s, ctx);
      seen.most = Math.max(seen.most, s.people);
      seen.broken ||= brokenInvariant(s);
      for (const entry of s.events.log) seen.log.add(entry.key);
      if (!stopped) continue;
      seen.strikeDays += 1;
      const given = s.labour.assigned;
      if (given.services + given.crafts + given.building + given.works > 0) seen.idleInStrike = false;
    }
    return { s, days: s.day - began, ...seen };
  }

  it('loses its people to hunger, and nothing breaks', () => {
    const village = neglect(false);
    expect(village.most).toBeGreaterThan(30);
    expect(village.s.people).toBeLessThan(village.most);
    expect(village.log.has('log.hungerLeaving')).toBe(true);
    expect(village.broken).toBe('');
    expect(village.s.maat.value).toBeGreaterThanOrEqual(0);
    // An empty village is a lost game, and the days still pass without an error.
    expect(village.s.outcome).toBe('lost');
    expect(village.days).toBe(5 * K.daysPerYear);
  });

  it('sees the workers stop work when a tomb is ordered as well, and take it up again', () => {
    const village = neglect(true);
    expect(village.broken).toBe('');
    expect(village.log.has('log.strike')).toBe(true);
    expect(village.log.has('log.strikeOver')).toBe(true);
    expect(village.strikeDays).toBeGreaterThanOrEqual(K.strikeDays);
    // In a stoppage only food is brought in.
    expect(village.idleInStrike).toBe(true);
    expect(village.s.maat.strike).toBe(0);
  });
});

// ---------------------------------------------------------------- the words for all of it

describe('everything the whole games put on the screen', () => {
  it('has its English sentence', () => {
    // The games above have been played by now: files run their tests in the order written.
    expect(watch.seen.size).toBeGreaterThan(250);
    const missing = [...watch.seen].filter((key) => tr(key) === key);
    expect(missing).toEqual([]);
  });
});
