// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from 'vitest';
import { K } from '../../../src/core/constants';
import {
  addMaatMod,
  checkFestival,
  festivalCost,
  festivalDaysUntil,
  holdFestival,
  MAAT_PARTS,
  maatParts,
  productivity,
  updateMaat,
} from '../../../src/core/maat';
import { add, addHome, runDays, setReach, type World, world } from './helpers2';

vi.mock('../../../src/core/pathing', async (real) =>
  (await import('./helpers2')).fakePathing(await real<typeof import('../../../src/core/pathing')>()),
);

const parts = (w: World) => maatParts(w.s, w.ctx);

/** A village: two homes of thirty people each, with nothing within reach of either. */
function village(): World {
  const w = world();
  addHome(w, 0, 0, 30);
  addHome(w, 4, 0, 30);
  return w;
}

describe("ma'at: food", () => {
  it('falls hard when the people go hungry', () => {
    const w = world();
    addHome(w, 0, 0, 30);
    w.s.stock.grain = 500;
    w.s.hunger = 2;
    expect(parts(w).food).toBe(-30);
  });

  it('follows the days of food in store', () => {
    const w = world();
    addHome(w, 0, 0, 30); // thirty people eat one unit a day
    const cases: [number, number][] = [
      [120, 12],
      [119, 8],
      [60, 8],
      [59, 2],
      [30, 2],
      [29, -6],
      [10, -6],
      [9, -15],
      [0, -15],
    ];
    for (const [grain, part] of cases) {
      w.s.stock.grain = grain;
      expect(parts(w).food, `${grain} days`).toBe(part);
    }
  });
});

describe("ma'at: homes", () => {
  it('rises with the average rank of the homes', () => {
    const w = world();
    addHome(w, 0, 0, 4, 1);
    addHome(w, 4, 0, 4, 3);
    expect(parts(w).homes).toBeCloseTo(4);
  });

  it('falls with the share of people who have no home', () => {
    const w = world();
    addHome(w, 0, 0, 30);
    w.s.homeless = 10;
    expect(parts(w).homes).toBeCloseTo(-25 * 0.25);
  });

  it('falls with the share of homes in poor condition', () => {
    const w = world();
    addHome(w, 0, 0, 4);
    addHome(w, 4, 0, 4).hp = 59;
    expect(parts(w).homes).toBeCloseTo(-7.5);
    for (const b of w.s.buildings) b.hp = 60;
    expect(parts(w).homes).toBeCloseTo(0);
  });

  it('is nothing with no homes at all, and ignores homes still being built', () => {
    const w = world();
    expect(parts(w).homes).toBe(0);
    add(w, 'house', 0, 0, { built: 0.5, level: 5 });
    expect(parts(w).homes).toBe(0);
  });
});

describe("ma'at: gods", () => {
  it('rises with the share of people who have a shrine within reach', () => {
    const w = world();
    const near = addHome(w, 0, 0, 12);
    addHome(w, 4, 0, 4);
    add(w, 'shrine', 8, 0);
    expect(parts(w).gods).toBe(0);
    setReach(near, 'shrine');
    expect(parts(w).gods).toBeCloseTo(7.5);
  });

  it('rises with how well the temples are staffed and supplied', () => {
    const w = world();
    const temple = add(w, 'temple', 0, 0);
    expect(parts(w).gods).toBeCloseTo(4);
    temple.staff = 4;
    temple.buf = 0.5;
    expect(parts(w).gods).toBeCloseTo(1);
    add(w, 'temple', 10, 0, { staff: 0 });
    expect(parts(w).gods).toBeCloseTo(0.5);
  });

  it('does not count a temple that is switched off against the others', () => {
    // The old trap: a second temple that could not be supplied halved the gods' favour, and closing
    // it did not help, because the average was taken over every finished temple.
    const w = world();
    add(w, 'temple', 0, 0);
    const second = add(w, 'temple', 10, 0, { staff: 0, buf: 0 });
    expect(parts(w).gods).toBeCloseTo(2);
    second.paused = true;
    expect(parts(w).gods).toBeCloseTo(4);
    // A temple still being built was never counted, and is not now.
    add(w, 'temple', 20, 0, { built: 0.5, staff: 0, buf: 0 });
    expect(parts(w).gods).toBeCloseTo(4);
  });

  it('has nothing from the temples when every one of them is switched off', () => {
    const w = world();
    add(w, 'temple', 0, 0, { paused: true });
    add(w, 'temple', 10, 0, { paused: true });
    expect(parts(w).gods).toBe(0);
  });

  it('includes the festival glow', () => {
    const w = world();
    w.s.maat.festival = 6;
    expect(parts(w).gods).toBe(6);
  });

  it('falls in a village that has no shrine, but not in a hamlet', () => {
    const w = village();
    expect(parts(w).gods).toBe(-6);
    add(w, 'shrine', 8, 0, { built: 0.9 });
    expect(parts(w).gods).toBe(-6);
    add(w, 'temple', 12, 0, { staff: 0 }); // a temple serves as a shrine too
    expect(parts(w).gods).toBe(0);

    const hamlet = world();
    addHome(hamlet, 0, 0, 59);
    expect(parts(hamlet).gods).toBe(0);
  });
});

describe("ma'at: justice", () => {
  it('rises with the share of people near a court, from a village up', () => {
    const w = village();
    const [first, second] = w.s.buildings;
    expect(parts(w).justice).toBe(0);
    if (first) setReach(first, 'court');
    expect(parts(w).justice).toBeCloseTo(3);
    if (second) setReach(second, 'court');
    expect(parts(w).justice).toBeCloseTo(6);
  });

  it('gives a hamlet nothing for a court', () => {
    const w = world();
    setReach(addHome(w, 0, 0, 20), 'court');
    expect(parts(w).justice).toBe(0);
  });

  it('falls when labour is called up all year', () => {
    const w = world();
    w.s.labour.callUp = 'always';
    expect(parts(w).justice).toBe(K.callUpAlwaysMaat);
    w.s.labour.callUp = 'akhet';
    expect(parts(w).justice).toBe(0);
  });

  it('falls for ten days after rations went unpaid', () => {
    const w = world();
    w.s.day = 200;
    w.s.events.flags.unpaidDay = 200;
    expect(parts(w).justice).toBe(-12);
    w.s.day = 209;
    expect(parts(w).justice).toBe(-12);
    w.s.day = 210;
    expect(parts(w).justice).toBe(0);
  });
});

describe("ma'at: burial", () => {
  it('rises when at least half the people have a cemetery within reach, and falls otherwise', () => {
    const w = village();
    expect(parts(w).burial).toBe(-5);
    const first = w.s.buildings[0];
    if (first) setReach(first, 'burial');
    expect(parts(w).burial).toBe(4);
  });

  it('does not concern a hamlet', () => {
    const w = world();
    addHome(w, 0, 0, 20);
    expect(parts(w).burial).toBe(0);
  });
});

describe("ma'at: order", () => {
  it('falls with the share of buildings damaged', () => {
    const w = world();
    add(w, 'storehouse', 0, 0);
    add(w, 'storehouse', 4, 0);
    add(w, 'granary', 8, 0);
    expect(parts(w).order).toBeCloseTo(0);
    add(w, 'market', 12, 0, { hp: 70 });
    expect(parts(w).order).toBeCloseTo(-5);
  });

  it('falls when the administration is over capacity', () => {
    const w = world();
    w.s.acc.adminLoad = 50;
    w.s.acc.adminCap = 40;
    expect(parts(w).order).toBe(-4);
    w.s.acc.adminCap = 50;
    expect(parts(w).order).toBeCloseTo(0);
  });
});

describe("ma'at: great works and events", () => {
  it('counts the lasting gain of finished monuments', () => {
    const w = world();
    expect(parts(w).works).toBe(0);
    w.s.maat.lasting = 7;
    expect(parts(w).works).toBe(7);
  });

  it('sums the temporary modifiers, up and down', () => {
    const w = world();
    addMaatMod(w.s, 5, 10);
    expect(parts(w).events).toBe(5);
    addMaatMod(w.s, -8, 3);
    expect(parts(w).events).toBe(-3);
  });

  it('ignores a modifier of nothing or of no days', () => {
    const w = world();
    addMaatMod(w.s, 0, 10);
    addMaatMod(w.s, 4, 0);
    expect(w.s.maat.mods).toEqual([]);
  });
});

describe("ma'at: target and drift", () => {
  it('sets the target to fifty plus the parts and records the parts', () => {
    const w = village();
    w.s.stock.grain = 70; // 35 days of food: +2
    w.s.maat.lasting = 5;
    addMaatMod(w.s, 3, 50);
    updateMaat(w.s, w.ctx);
    const p = w.s.maat.parts;
    expect(p).toMatchObject({ food: 2, homes: 0, gods: -6, justice: 0, burial: -5, works: 5, events: 3 });
    let sum = 0;
    for (const id of MAAT_PARTS) sum += p[id];
    expect(w.s.maat.target).toBeCloseTo(50 + sum);
    expect(w.s.maat.target).toBeCloseTo(49);
  });

  it('keeps the target between 0 and 100', () => {
    const w = world();
    w.s.maat.lasting = 300;
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.target).toBe(100);
    w.s.maat.lasting = -300;
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.target).toBe(0);
  });

  it('moves the value towards the target by the daily drift and stops on it', () => {
    const w = world(); // an empty settlement: food +12, so the target is 62
    w.s.maat.value = 55;
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.target).toBe(62);
    expect(w.s.maat.value).toBe(55 + K.maatDrift);
    w.s.maat.value = 80;
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.value).toBe(80 - K.maatDrift);
    w.s.maat.value = 61.6;
    runDays(w, 3, updateMaat);
    expect(w.s.maat.value).toBe(62);
  });
});

describe("ma'at: modifiers expire", () => {
  it('counts a modifier for the days it was given and then drops it', () => {
    const w = world();
    addMaatMod(w.s, 5, 2);
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.parts.events).toBe(5);
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.parts.events).toBe(5);
    expect(w.s.maat.mods).toEqual([]);
    updateMaat(w.s, w.ctx);
    expect(w.s.maat.parts.events).toBe(0);
  });
});

describe("ma'at: festival", () => {
  function shrineTown(people: number): World {
    const w = world();
    addHome(w, 0, 0, people);
    add(w, 'shrine', 4, 0);
    w.s.day = 150;
    return w;
  }

  it('needs a shrine or a temple', () => {
    const w = world();
    addHome(w, 0, 0, 40);
    w.s.stock.rations = 100;
    expect(checkFestival(w.s, w.ctx)).toEqual({ ok: false, why: 'noShrine' });
    add(w, 'temple', 4, 0);
    expect(checkFestival(w.s, w.ctx).ok).toBe(true);
  });

  it('costs rations by the head and sets the glow', () => {
    const w = shrineTown(40);
    w.s.stock.rations = 12;
    w.s.stock.grain = 100;
    expect(festivalCost(w.s)).toEqual({ good: 'rations', n: 40 * K.festivalCostRations, rations: 10 });
    expect(holdFestival(w.s, w.ctx)).toEqual({ ok: true, why: 'ok' });
    expect(w.s.stock.rations).toBeCloseTo(2);
    expect(w.s.stock.grain).toBe(100);
    expect(w.s.maat.festival).toBe(K.festivalMaat);
    expect(w.s.acc.festivalDay).toBe(150);
    expect(w.s.events.log.at(-1)?.key).toBe('log.festival');
  });

  it('takes one and a half times as much grain when rations are short', () => {
    const w = shrineTown(40);
    w.s.stock.rations = 9;
    w.s.stock.grain = 15;
    expect(festivalCost(w.s)).toMatchObject({ good: 'grain', n: 15 });
    expect(holdFestival(w.s, w.ctx).ok).toBe(true);
    expect(w.s.stock.rations).toBe(9);
    expect(w.s.stock.grain).toBeCloseTo(0);
  });

  it('cannot be held when neither rations nor grain cover it', () => {
    const w = shrineTown(40);
    w.s.stock.rations = 9;
    w.s.stock.grain = 14;
    expect(holdFestival(w.s, w.ctx)).toEqual({ ok: false, why: 'noGoods' });
    expect(w.s.maat.festival).toBe(0);
    expect(w.s.stock.grain).toBe(14);
  });

  it('costs half during the five days at the end of the year', () => {
    const w = shrineTown(40);
    w.s.day = 359;
    expect(festivalCost(w.s).rations).toBeCloseTo(10);
    w.s.day = 360;
    expect(festivalCost(w.s).rations).toBeCloseTo(5);
    w.s.day = 364;
    expect(festivalCost(w.s).rations).toBeCloseTo(5);
  });

  it('must wait the gap since the last festival', () => {
    const w = shrineTown(40);
    w.s.stock.rations = 100;
    expect(festivalDaysUntil(w.s)).toBe(0);
    holdFestival(w.s, w.ctx);
    expect(festivalDaysUntil(w.s)).toBe(K.festivalGap);
    w.s.day += K.festivalGap - 1;
    expect(holdFestival(w.s, w.ctx)).toEqual({ ok: false, why: 'tooSoon' });
    expect(w.s.stock.rations).toBeCloseTo(90);
    w.s.day += 1;
    expect(holdFestival(w.s, w.ctx).ok).toBe(true);
    expect(w.s.stock.rations).toBeCloseTo(80);
  });

  it('fades in a straight line to nothing', () => {
    const w = shrineTown(40);
    w.s.stock.rations = 100;
    holdFestival(w.s, w.ctx);
    runDays(w, 1, updateMaat);
    expect(w.s.maat.parts.gods).toBe(K.festivalMaat); // the first day has the whole glow
    expect(w.s.maat.festival).toBeCloseTo(K.festivalMaat * (1 - 1 / K.festivalFade));
    runDays(w, K.festivalFade / 2 - 1, updateMaat);
    expect(w.s.maat.festival).toBeCloseTo(K.festivalMaat / 2);
    runDays(w, K.festivalFade / 2, updateMaat);
    expect(w.s.maat.festival).toBe(0);
    runDays(w, 5, updateMaat);
    expect(w.s.maat.festival).toBe(0);
  });
});

describe("ma'at: stoppage", () => {
  /** Holds the target at `target` in an otherwise empty settlement (whose food part is +12). */
  function heldAt(target: number): World {
    const w = world();
    addMaatMod(w.s, target - 62, 100000);
    w.s.maat.value = target;
    return w;
  }

  it('never starts while the value is at or above the threshold, and draws no random numbers', () => {
    const w = heldAt(K.strikeBelow);
    const rng = w.s.rng;
    runDays(w, 400, updateMaat);
    expect(w.s.maat.value).toBe(K.strikeBelow);
    expect(w.s.maat.strike).toBe(0);
    expect(w.s.rng).toBe(rng);
  });

  it('starts sooner or later below the threshold, runs its days and ends', () => {
    const w = heldAt(K.strikeBelow - 1);
    let waited = 0;
    while (w.s.maat.strike === 0 && waited < 1000) {
      runDays(w, 1, updateMaat);
      waited += 1;
    }
    expect(w.s.maat.strike).toBe(K.strikeDays);
    expect(waited).toBeGreaterThan(0);
    expect(w.s.events.log.at(-1)?.key).toBe('log.strike');
    for (let left = K.strikeDays - 1; left >= 0; left--) {
      runDays(w, 1, updateMaat);
      expect(w.s.maat.strike).toBe(left);
    }
    expect(w.s.events.log.at(-1)?.key).toBe('log.strikeOver');
  });

  it('starts on about one day in twenty', () => {
    const w = heldAt(0);
    let started = 0;
    for (let i = 0; i < 4000; i++) {
      runDays(w, 1, updateMaat);
      if (w.s.maat.strike > 0) {
        started += 1;
        w.s.maat.strike = 0; // look at the next day afresh
      }
    }
    expect(started).toBeGreaterThan(4000 * 0.03);
    expect(started).toBeLessThan(4000 * 0.07);
  });
});

describe("ma'at: productivity", () => {
  it('runs from the least at 0 to the most at 100', () => {
    const w = world();
    w.s.maat.value = 0;
    expect(productivity(w.s)).toBeCloseTo(K.productivityMin);
    w.s.maat.value = 100;
    expect(productivity(w.s)).toBeCloseTo(K.productivityMax);
    w.s.maat.value = 50;
    expect(productivity(w.s)).toBeCloseTo((K.productivityMin + K.productivityMax) / 2);
  });
});
