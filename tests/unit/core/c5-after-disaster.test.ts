// SPDX-License-Identifier: GPL-3.0-or-later
//
// After a great flood: whatever the river took, a person who still has people in the town must have
// a move that works. Homes can be laid again, hands can be freed for the builders, and the town
// grows again. A state from which nothing more can be done would be a fault of the rules.
import { describe, expect, test } from 'vitest';
import { CONTENT } from '../../../src/content';
import {
  applyCommand,
  type Command,
  checkPlacement,
  type GameState,
  LABOUR_CATEGORIES,
  newGame,
  type SimContext,
  stepDay,
} from '../../../src/core';
import { removeBuilding } from '../../../src/core/construction';

interface Town {
  s: GameState;
  ctx: SimContext;
}

/** A dry day in the growing season, well after one flood and long before the next. */
const DRY_DAY = 150;

/** The development mission on a dry day, with food for a year and reeds for a dozen huts. */
function town(people = 60): Town {
  const mission = CONTENT.missions.find((m) => m.id === 'dev');
  if (!mission) throw new Error('no development mission');
  const larger = { ...mission, start: { ...mission.start, people, startDay: DRY_DAY } };
  const { state, ctx } = newGame({ ...CONTENT, missions: [larger] }, 'dev', 'standard');
  Object.assign(state.stock, { grain: 600, fish: 60, reeds: 60 });
  return { s: state, ctx };
}

function order(t: Town, cmd: Command): void {
  expect(applyCommand(t.s, t.ctx, cmd)).toMatchObject({ ok: true });
}

function days(t: Town, n: number): void {
  for (let k = 0; k < n; k++) stepDay(t.s, t.ctx);
}

const homes = (t: Town) => t.s.buildings.filter((b) => b.type === 'house');
const standing = (t: Town): number => homes(t).filter((b) => b.built >= 1).length;

/**
 * What a flood over the bank does to homes: those beyond the first `left` are gone, their people
 * outside. Returns where they stood.
 */
function takeHomes(t: Town, left: number): { x: number; y: number }[] {
  const gone = homes(t).slice(left);
  for (const b of gone) removeBuilding(t.s, t.ctx, b);
  return gone.map(({ x, y }) => ({ x, y }));
}

/** Lays out up to `n` huts on the first ground beside the town centre that takes them. */
function layHuts(t: Town, n: number): number {
  const centre = t.s.buildings.find((b) => b.type === 'townCentre');
  if (!centre) return 0;
  let laid = 0;
  for (let r = 3; r < 14 && laid < n; r++) {
    for (let y = centre.y - r; y <= centre.y + r && laid < n; y++) {
      for (let x = centre.x - 4; x <= centre.x + 4 && laid < n; x++) {
        if (!checkPlacement(t.s, t.ctx, 'house', x, y).ok) continue;
        if (applyCommand(t.s, t.ctx, { t: 'place', b: 'house', x, y }).ok) laid += 1;
      }
    }
  }
  return laid;
}

describe('after a great flood', () => {
  test('people whose every home is gone can build new ones: nobody else is left to do it', () => {
    const t = town();
    days(t, 2);
    const before = t.s.people;
    const places = takeHomes(t, 0);
    expect(t.s.people).toBe(0);
    expect(t.s.homeless).toBe(before);
    for (const { x, y } of places) order(t, { t: 'place', b: 'house', x, y });
    days(t, 20);
    // Before they were counted as hands, nobody built, and the whole town left on the thirtieth day.
    expect(standing(t)).toBe(places.length);
    expect(t.s.homeless).toBe(0);
    expect(t.s.people).toBeGreaterThanOrEqual(before);
    expect(t.s.outcome).toBe('playing');
  });

  test('those without a roof lend a hand while they wait, and no more once they have gone', () => {
    const t = town();
    days(t, 2);
    const hands = t.s.labour.workers;
    takeHomes(t, 2);
    days(t, 1);
    expect(t.s.labour.workers).toBe(hands);
    days(t, 40);
    expect(t.s.homeless).toBe(0);
    expect(t.s.labour.workers).toBeLessThan(hands);
  });

  /** Two homes left in a town whose workplaces ask for far more hands than there are. */
  function ruined(): { t: Town; idle: number[] } {
    const t = town();
    // The flood took the homes some time ago: whoever had no roof has gone.
    takeHomes(t, 2);
    t.s.homeless = 0;
    const granary = CONTENT.buildings.granary;
    const idle: number[] = [];
    for (let y = 2; y < t.s.map.h - 4 && idle.length < 12; y++) {
      for (let x = 2; x < t.s.map.w - 4 && idle.length < 12; x++) {
        if (!checkPlacement(t.s, t.ctx, 'granary', x, y).ok) continue;
        applyCommand(t.s, t.ctx, { t: 'place', b: 'granary', x, y });
        const b = t.s.buildings[t.s.buildings.length - 1];
        Object.assign(b, { built: 1, paid: true });
        idle.push(b.id);
        x += granary.w;
      }
    }
    expect(idle.length).toBe(12);
    days(t, 1);
    expect(t.s.labour.workers).toBeLessThanOrEqual(5);
    expect(layHuts(t, 1)).toBe(1);
    return { t, idle };
  }

  test('with every hand tied to a workplace, the new home is not built', () => {
    const { t } = ruined();
    days(t, 60);
    expect(standing(t)).toBe(2);
  });

  test('putting building first in the order of work frees the hands', () => {
    const { t } = ruined();
    order(t, { t: 'priority', order: ['building', ...LABOUR_CATEGORIES.filter((c) => c !== 'building')] });
    days(t, 15);
    expect(standing(t)).toBe(3);
  });

  test('so does closing workplaces, and so does pulling them down', () => {
    const closed = ruined();
    for (const id of closed.idle) order(closed.t, { t: 'pause', id, paused: true });
    days(closed.t, 15);
    expect(standing(closed.t)).toBe(3);
    const pulled = ruined();
    for (const id of pulled.idle) order(pulled.t, { t: 'demolish', id });
    days(pulled.t, 15);
    expect(standing(pulled.t)).toBe(3);
  });
});
