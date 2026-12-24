// SPDX-License-Identifier: GPL-3.0-or-later
//
// Properties of play: whatever commands arrive, in whatever order, the game stays whole. Random
// players hammer the development mission with placements, paint, demolitions and every other
// command; after every day no stock is negative or not a number, nobody is counted below nought,
// every map array is in range and the day step has not thrown.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { BUILD_ORDER } from '../../../src/content/buildings';
import { DISCOVERY_ORDER } from '../../../src/content/discoveries';
import { applyCommand, checkCommand } from '../../../src/core/commands';
import { MAP_ARRAYS } from '../../../src/core/map';
import { deserialize, serialize } from '../../../src/core/save';
import {
  buildingView,
  buildOptions,
  hudView,
  labourView,
  paintOptions,
  stockView,
  tileView,
} from '../../../src/core/selectors';
import { type Game, newGame, stepDay } from '../../../src/core/sim';
import { makeContext } from '../../../src/core/state';
import {
  type Command,
  type Difficulty,
  type GameState,
  GOOD_IDS,
  LABOUR_CATEGORIES,
  type LabourCategory,
  type PaintTool,
} from '../../../src/core/types';

// ---------------------------------------------------------------- random players

const TOOLS: PaintTool[] = ['road', 'grain', 'flax', 'dike', 'canal', 'erase'];

/** A command described by small numbers, turned into a real command once the game is known. */
interface Move {
  kind: number;
  a: number;
  b: number;
  c: number;
  d: number;
}

const move = fc.record({
  kind: fc.integer({ min: 0, max: 15 }),
  a: fc.integer({ min: 0, max: 9999 }),
  b: fc.integer({ min: 0, max: 9999 }),
  c: fc.integer({ min: 0, max: 9999 }),
  d: fc.integer({ min: 0, max: 9999 }),
});

/** A spot on the map: most often within a few tiles of the town centre, where things can be built. */
function spotFor(s: GameState, m: Move): { x: number; y: number } {
  const centre = s.buildings[0];
  if (m.d % 4 === 0 || !centre) return { x: (m.a % (s.map.w + 4)) - 2, y: (m.b % (s.map.h + 4)) - 2 };
  return { x: centre.x - 12 + (m.a % 26), y: centre.y - 12 + (m.b % 26) };
}

/** A strip of tiles for a paint command, running east or south from a spot. */
function stripFor(s: GameState, m: Move): number[] {
  const { x, y } = spotFor(s, m);
  const tiles: number[] = [];
  for (let k = 0; k < 1 + (m.c % 9); k++)
    tiles.push(m.d % 2 === 0 ? y * s.map.w + x + k : (y + k) * s.map.w + x);
  return tiles;
}

function orderFor(m: Move): LabourCategory[] {
  const order = [...LABOUR_CATEGORIES];
  // A few swaps chosen by the numbers: any order of the five can come up.
  for (let k = 0; k < 4; k++) {
    const i = (m.a >> k) % 5;
    const j = (m.b >> k) % 5;
    [order[i], order[j]] = [order[j], order[i]];
  }
  return m.c % 11 === 0 ? order.slice(1) : order;
}

function commandFor(s: GameState, m: Move): Command {
  const anyId = 1 + (m.a % (s.nextId + 1));
  switch (m.kind) {
    case 0:
    case 1:
    case 2:
    case 3:
    case 4: {
      // Homes come up most often, as they do in play.
      const type = m.kind < 2 ? 'house' : BUILD_ORDER[m.c % BUILD_ORDER.length];
      return { t: 'place', b: type, ...spotFor(s, m) };
    }
    case 5:
    case 6:
    case 7:
      return { t: 'paint', tool: TOOLS[m.c % TOOLS.length], tiles: stripFor(s, m) };
    case 8:
      return { t: 'demolish', id: anyId };
    case 9:
      return { t: 'pause', id: anyId, paused: m.b % 2 === 0 };
    case 10:
      return { t: 'priority', order: orderFor(m) };
    case 11:
      return { t: 'callUp', mode: (['never', 'akhet', 'always'] as const)[m.a % 3] };
    case 12:
      return { t: 'research', d: DISCOVERY_ORDER[m.a % DISCOVERY_ORDER.length] };
    case 13: {
      const mode = (['import', 'export', 'none'] as const)[m.b % 3];
      return {
        t: 'order',
        partner: m.a % 2 ? 'abu' : 'delta',
        good: GOOD_IDS[m.c % GOOD_IDS.length],
        mode,
        amount: m.d % 200,
      };
    }
    case 14:
      return m.a % 2
        ? { t: 'festival' }
        : { t: 'expedition', dest: ['sinai', 'nubia', 'byblos', 'punt'][m.b % 4] };
    default:
      return m.a % 3 === 0
        ? { t: 'tutorialNext' }
        : m.a % 3 === 1
          ? { t: 'card', uid: m.b % 5, option: m.c % 3 }
          : { t: 'request', id: 'none' };
  }
}

const scenario = fc.record({
  seed: fc.integer({ min: 1, max: 2 ** 31 - 1 }),
  difficulty: fc.constantFrom<Difficulty>('gentle', 'standard', 'hard'),
  /** A settlement that already knows everything and has full stores tries far more of the rules. */
  rich: fc.boolean(),
  /** Each turn: some commands, then some days. */
  turns: fc.array(
    fc.record({ moves: fc.array(move, { maxLength: 6 }), days: fc.integer({ min: 1, max: 30 }) }),
    {
      minLength: 4,
      maxLength: 14,
    },
  ),
});

function start(seed: number, difficulty: Difficulty, rich: boolean): Game {
  const game = newGame(CONTENT, 'dev', difficulty, seed);
  if (rich) {
    const s = game.state;
    s.knowledge.known = [...DISCOVERY_ORDER];
    s.knowledge.points = 500;
    for (const g of GOOD_IDS) s.stock[g] += 150;
  }
  return game;
}

// ---------------------------------------------------------------- what must always hold

function sound(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

/** Every number anywhere in the state is a real number: nothing has turned into NaN or infinity. */
function expectNoBadNumbers(value: unknown, path: string): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${path} is ${value}`);
  } else if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) expectNoBadNumbers(value[i], `${path}[${i}]`);
  } else if (value && typeof value === 'object' && !ArrayBuffer.isView(value)) {
    for (const [k, v] of Object.entries(value)) expectNoBadNumbers(v, `${path}.${k}`);
  }
}

const MAP_LIMITS: Record<(typeof MAP_ARRAYS)[number], number> = {
  terrain: 4,
  elev: 255,
  fert: 100,
  wet: 100,
  water: 1,
  floodDays: 255,
  feature: 6,
  plan: 3,
  planWork: 65535,
  dikeHp: 100,
  crop: 2,
  cropStage: 4,
  cropAge: 255,
  cropYield: 255,
  bld: 65535,
};

function expectMapInRange(s: GameState): void {
  const map = s.map;
  for (const name of MAP_ARRAYS) {
    const limit = MAP_LIMITS[name];
    const values = map[name];
    for (let i = 0; i < values.length; i++)
      if (values[i] > limit) throw new Error(`map.${name}[${i}] = ${values[i]}`);
  }
  const standing = new Map(s.buildings.map((b) => [b.id, b]));
  let footprints = 0;
  for (const b of s.buildings) footprints += b.w * b.h;
  let covered = 0;
  for (let i = 0; i < map.bld.length; i++) {
    if (map.plan[i] === 1) throw new Error(`a road is planned at ${i}`);
    if (map.bld[i] === 0) continue;
    covered += 1;
    const b = standing.get(map.bld[i]);
    const x = i % map.w;
    const y = Math.floor(i / map.w);
    if (!b || x < b.x || x >= b.x + b.w || y < b.y || y >= b.y + b.h)
      throw new Error(`tile ${i} belongs to building ${map.bld[i]}, which does not stand there`);
  }
  // Every building has all of its tiles, and no tile is shared.
  expect(covered).toBe(footprints);
}

function expectWhole(s: GameState): void {
  for (const g of GOOD_IDS) expect(sound(s.stock[g]), `stock of ${g}: ${s.stock[g]}`).toBe(true);
  expect(sound(s.people) && Number.isInteger(s.people), `people: ${s.people}`).toBe(true);
  expect(sound(s.homeless), `homeless: ${s.homeless}`).toBe(true);
  expect(sound(s.arrivals), `arrivals: ${s.arrivals}`).toBe(true);
  expect(sound(s.trade.deben), `deben: ${s.trade.deben}`).toBe(true);
  expect(s.maat.value).toBeGreaterThanOrEqual(0);
  expect(s.maat.value).toBeLessThanOrEqual(100);
  let housed = 0;
  for (const b of s.buildings) {
    expect(sound(b.staff) && sound(b.eff) && sound(b.buf), `building ${b.id} (${b.type})`).toBe(true);
    expect(b.hp > 0 && b.hp <= 100, `condition of ${b.type}: ${b.hp}`).toBe(true);
    expect(b.built >= 0 && b.built <= 1, `progress of ${b.type}: ${b.built}`).toBe(true);
    expect(sound(b.people ?? 0), `people in home ${b.id}: ${b.people}`).toBe(true);
    housed += b.people ?? 0;
  }
  expect(s.people).toBe(housed);
  const given = LABOUR_CATEGORIES.reduce((sum, c) => sum + s.labour.assigned[c], 0);
  expect(given).toBeLessThanOrEqual(s.labour.workers + 1e-6);
  expect(s.fx.length).toBeLessThanOrEqual(64);
  expectNoBadNumbers(s, 'state');
  expectMapInRange(s);
}

/** The views can be read at any moment without throwing or changing the game. */
function readViews(game: Game): void {
  const { state: s, ctx } = game;
  const before = serialize(s);
  hudView(s, ctx);
  buildOptions(s, ctx);
  paintOptions(s, ctx);
  labourView(s, ctx);
  stockView(s, ctx);
  for (const b of s.buildings) buildingView(s, ctx, b.id);
  const centre = s.buildings[0];
  for (let k = -6; k <= 6; k++) tileView(s, ctx, centre.x + k * 3, centre.y + k);
  expect(serialize(s)).toBe(before);
}

// ---------------------------------------------------------------- the properties

describe('random players on the development mission', () => {
  it('never break the game: stocks, people and the map stay whole and the day step never throws', async () => {
    let commands = 0;
    let done = 0;
    await fc.assert(
      fc.property(scenario, ({ seed, difficulty, rich, turns }) => {
        const game = start(seed, difficulty, rich);
        const { state: s, ctx } = game;
        expectWhole(s);
        for (const turn of turns) {
          for (const m of turn.moves) {
            const cmd = commandFor(s, m);
            const expected = checkCommand(s, ctx, cmd);
            const verdict = applyCommand(s, ctx, cmd);
            // The preview and the deed agree.
            expect(verdict, JSON.stringify(cmd)).toEqual(expected);
            commands += 1;
            if (verdict.ok) done += 1;
          }
          expectWhole(s);
          for (let day = 0; day < turn.days; day++) {
            stepDay(s, ctx);
            expectWhole(s);
            s.fx.length = 0;
          }
        }
        readViews(game);
      }),
      { numRuns: 40, seed: 20261224 },
    );
    // The random players did real things, not only knocked at closed doors.
    expect(commands).toBeGreaterThan(400);
    expect(done).toBeGreaterThan(commands / 5);
  });

  it('can be saved and loaded at any moment and play on the same', async () => {
    await fc.assert(
      fc.property(scenario, fc.integer({ min: 1, max: 25 }), ({ seed, difficulty, rich, turns }, more) => {
        const game = start(seed, difficulty, rich);
        const { state: s, ctx } = game;
        for (const turn of turns.slice(0, 6)) {
          for (const m of turn.moves) applyCommand(s, ctx, commandFor(s, m));
          for (let day = 0; day < turn.days; day++) stepDay(s, ctx);
        }
        const text = serialize(s);
        const loaded = deserialize(text, CONTENT);
        expect(serialize(loaded)).toBe(text);
        const loadedCtx = makeContext(CONTENT, loaded);
        for (let day = 0; day < more; day++) {
          stepDay(s, ctx);
          stepDay(loaded, loadedCtx);
        }
        expect(serialize(loaded)).toBe(serialize(s));
      }),
      { numRuns: 15, seed: 4711 },
    );
  });
});
