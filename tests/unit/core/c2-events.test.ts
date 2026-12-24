// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from 'vitest';
import { tr } from '../../../src/content/text';
import { K } from '../../../src/core/constants';
import {
  answerCard,
  cardOptionPossible,
  checkCard,
  checkRequest,
  checkTutorialNext,
  EVENT_MAAT_DAYS,
  logEvent,
  meetRequest,
  tutorialNext,
  updateEvents,
} from '../../../src/core/events';
import { needsMask } from '../../../src/core/needs';
import { alertLine } from '../../../src/core/selectors';
import type { CardDef, Content, MissionDef, RequestDef, TutorialStepDef } from '../../../src/core/types';
import { add, addHome, fxCount, OUT, resetReach, setReach, type World, world } from './helpers2';

vi.mock('../../../src/core/pathing', async (real) =>
  (await import('./helpers2')).fakePathing(await real<typeof import('../../../src/core/pathing')>()),
);

const YEAR = K.daysPerYear;

/** A settlement in which everything is next door to everything, so that no alert comes from distance. */
function town(over: Partial<MissionDef> = {}, common: Content['cards'] = []): World {
  const w = world(over, 48, common);
  resetReach(0);
  return w;
}

function runTo(w: World, day: number): void {
  while (w.s.day < day) {
    w.s.day += 1;
    updateEvents(w.s, w.ctx);
  }
}

const kinds = (w: World) => w.s.events.alerts.map((a) => a.kind);
const queued = (w: World) => w.s.events.cards.map((c) => c.id);

describe('the log', () => {
  it('keeps the last hundred entries', () => {
    const w = town();
    for (let i = 0; i < 105; i++) {
      w.s.day = i;
      logEvent(w.s, 'log.test', { i });
    }
    expect(w.s.events.log).toHaveLength(100);
    expect(w.s.events.log[0]).toEqual({ day: 5, key: 'log.test', args: { i: 5 } });
    expect(w.s.events.log.at(-1)?.day).toBe(104);
  });
});

describe('requests', () => {
  const residence: RequestDef = {
    id: 'residence',
    day: 10,
    good: 'grain',
    n: 50,
    days: 30,
    reward: { maat: 5, deben: 20, goods: { linen: 3 } },
    penalty: { maat: 8 },
  };

  it('arrive on their day with a date to be met by', () => {
    const w = town({ requests: [residence] });
    runTo(w, 9);
    expect(w.s.events.requests).toEqual([]);
    runTo(w, 10);
    expect(w.s.events.requests).toEqual([
      { id: 'residence', good: 'grain', n: 50, dueDay: 40, state: 'open' },
    ]);
    expect(w.s.events.log.at(-1)).toMatchObject({ key: 'log.request', args: { n: 50, days: 30 } });
    runTo(w, 20);
    expect(w.s.events.requests).toHaveLength(1);
  });

  it('cannot be met without the goods', () => {
    const w = town({ requests: [residence] });
    runTo(w, 10);
    w.s.stock.grain = 49;
    expect(checkRequest(w.s, 'residence')).toEqual({ ok: false, why: 'noGoods' });
    expect(meetRequest(w.s, w.ctx, 'residence').ok).toBe(false);
    expect(w.s.stock.grain).toBe(49);
    expect(w.s.events.requests[0]?.state).toBe('open');
    expect(checkRequest(w.s, 'nobody')).toEqual({ ok: false, why: 'unknown' });
  });

  it('met in time: the goods go and the reward comes', () => {
    const w = town({ requests: [residence] });
    runTo(w, 40); // the last day allowed
    w.s.stock.grain = 60;
    expect(meetRequest(w.s, w.ctx, 'residence')).toEqual({ ok: true, why: 'ok' });
    expect(w.s.stock.grain).toBe(10);
    expect(w.s.stock.linen).toBe(3);
    expect(w.s.trade.deben).toBe(20);
    expect(w.s.maat.mods).toEqual([{ amount: 5, days: EVENT_MAAT_DAYS }]);
    expect(w.s.events.requests[0]?.state).toBe('met');
    expect(w.s.events.log.at(-1)?.key).toBe('log.requestMet');
    // Done with: it can be neither met twice nor missed later.
    expect(checkRequest(w.s, 'residence').why).toBe('unknown');
    runTo(w, 60);
    expect(w.s.events.requests[0]?.state).toBe('met');
    expect(w.s.maat.mods).toHaveLength(1);
  });

  it("missed: the penalty lowers ma'at for 120 days", () => {
    const w = town({ requests: [residence] });
    runTo(w, 40);
    expect(w.s.events.requests[0]?.state).toBe('open');
    runTo(w, 41);
    expect(w.s.events.requests[0]?.state).toBe('missed');
    expect(w.s.maat.mods).toEqual([{ amount: -8, days: 120 }]);
    expect(w.s.events.log.at(-1)?.key).toBe('log.requestMissed');
    w.s.stock.grain = 500;
    expect(meetRequest(w.s, w.ctx, 'residence')).toEqual({ ok: false, why: 'unknown' });
    runTo(w, 50);
    expect(w.s.maat.mods).toHaveLength(1);
  });
});

describe('decision cards', () => {
  const dispute: CardDef = {
    id: 'dispute',
    day: 5,
    options: [{ key: 'card.dispute.a', cost: { grain: 10 }, maat: 3 }, { key: 'card.dispute.b' }],
  };
  const trader: CardDef = {
    id: 'trader',
    day: 5,
    options: [
      { key: 'card.trader.a', deben: -50, goods: { copper: 4 } },
      { key: 'card.trader.b', people: 5, knowledge: 4, goods: { pottery: 2 }, flag: 'kind' },
    ],
  };

  it('appear on their day and wait one at a time, in order', () => {
    const w = town({ cards: [dispute, trader] });
    runTo(w, 4);
    expect(queued(w)).toEqual([]);
    runTo(w, 5);
    expect(queued(w)).toEqual(['dispute', 'trader']);
    expect(fxCount(w.s, 'card')).toBe(1);
    const [first, second] = w.s.events.cards;
    // Only the card at the head of the queue can be answered.
    expect(checkCard(w.s, w.ctx, second?.uid ?? 0, 1)).toEqual({ ok: false, why: 'unknown' });
    expect(answerCard(w.s, w.ctx, first?.uid ?? 0, 1).ok).toBe(true);
    expect(queued(w)).toEqual(['trader']);
    expect(fxCount(w.s, 'card')).toBe(2);
    expect(w.s.events.log.at(-1)).toMatchObject({ key: 'log.card', args: { choice: 'card.dispute.b' } });
    expect(answerCard(w.s, w.ctx, second?.uid ?? 0, 1).ok).toBe(true);
    expect(queued(w)).toEqual([]);
    expect(fxCount(w.s, 'card')).toBe(2);
    // A fixed-day card comes once only.
    runTo(w, 30);
    expect(queued(w)).toEqual([]);
  });

  it('refuse an option whose cost cannot be paid, and an option that does not exist', () => {
    const w = town({ cards: [dispute, trader] });
    runTo(w, 5);
    const uid = w.s.events.cards[0]?.uid ?? 0;
    w.s.stock.grain = 9;
    expect(checkCard(w.s, w.ctx, uid, 0)).toEqual({ ok: false, why: 'noGoods' });
    expect(answerCard(w.s, w.ctx, uid, 0).ok).toBe(false);
    expect(w.s.stock.grain).toBe(9);
    expect(queued(w)).toEqual(['dispute', 'trader']);
    expect(checkCard(w.s, w.ctx, uid, 2)).toEqual({ ok: false, why: 'unknown' });
    expect(checkCard(w.s, w.ctx, uid, 1).ok).toBe(true);
  });

  it('take the cost and apply the effects of the option chosen', () => {
    const w = town({ cards: [dispute, trader] });
    addHome(w, 0, 0, 3); // a hut with room for two more
    runTo(w, 5);
    w.s.stock.grain = 25;
    expect(answerCard(w.s, w.ctx, w.s.events.cards[0]?.uid ?? 0, 0).ok).toBe(true);
    expect(w.s.stock.grain).toBe(15);
    expect(w.s.maat.mods).toEqual([{ amount: 3, days: EVENT_MAAT_DAYS }]);

    const uid = w.s.events.cards[0]?.uid ?? 0;
    expect(checkCard(w.s, w.ctx, uid, 0).why).toBe('noGoods'); // no deben in the treasury
    expect(answerCard(w.s, w.ctx, uid, 1).ok).toBe(true);
    expect(w.s.people).toBe(5);
    expect(w.s.homeless).toBe(3);
    expect(w.s.knowledge.points).toBe(4);
    expect(w.s.stock.pottery).toBe(2);
    expect(w.s.events.flags.kind).toBe(1);
  });

  it('pay in deben when the treasury can', () => {
    const w = town({ cards: [trader] });
    runTo(w, 5);
    w.s.trade.deben = 70;
    expect(answerCard(w.s, w.ctx, w.s.events.cards[0]?.uid ?? 0, 0).ok).toBe(true);
    expect(w.s.trade.deben).toBe(20);
    expect(w.s.stock.copper).toBe(4);
  });

  it('take people away, the homeless first', () => {
    const exodus: CardDef = { id: 'exodus', day: 1, options: [{ key: 'card.exodus.a', people: -5 }] };
    const w = town({ cards: [exodus] });
    const home = addHome(w, 0, 0, 4);
    w.s.homeless = 3;
    runTo(w, 1);
    answerCard(w.s, w.ctx, w.s.events.cards[0]?.uid ?? 0, 0);
    expect(w.s.homeless).toBe(0);
    expect(home.people).toBe(2);
    expect(w.s.people).toBe(2);
  });

  it('leave the last option open when nobody could pay for any', () => {
    const toll: CardDef = {
      id: 'toll',
      day: 1,
      options: [
        { key: 'card.toll.a', cost: { gold: 5 } },
        { key: 'card.toll.b', cost: { grain: 20 } },
      ],
    };
    const w = town({ cards: [toll] });
    runTo(w, 1);
    w.s.stock.grain = 8;
    expect(cardOptionPossible(w.s, toll, 0)).toBe(false);
    expect(cardOptionPossible(w.s, toll, 1)).toBe(true);
    expect(answerCard(w.s, w.ctx, w.s.events.cards[0]?.uid ?? 0, 1).ok).toBe(true);
    expect(w.s.stock.grain).toBe(0); // it takes what there is
    w.s.stock.grain = 20;
    expect(cardOptionPossible(w.s, toll, 0)).toBe(false);
  });

  it('wait for the building they need', () => {
    const priest: CardDef = {
      id: 'priest',
      day: 3,
      needsBuilding: 'shrine',
      options: [{ key: 'card.priest.a' }],
    };
    const w = town({ cards: [priest] });
    runTo(w, 10);
    expect(queued(w)).toEqual([]);
    add(w, 'shrine', 0, 0);
    runTo(w, 11);
    expect(queued(w)).toEqual(['priest']);
  });

  it('chance cards are tested once a year, from the mission and from the common set', () => {
    const sure: CardDef = { id: 'sure', chance: 1, options: [{ key: 'card.sure.a' }] };
    const never: CardDef = { id: 'never', chance: 0, options: [{ key: 'card.never.a' }] };
    const later: CardDef = { id: 'later', chance: 1, minYear: 3, options: [{ key: 'card.later.a' }] };
    const w = town({ cards: [never, later] }, [sure]);
    w.s.day = YEAR - 1;
    runTo(w, 2 * YEAR - 1); // the whole of year 2
    expect(queued(w)).toEqual(['sure']);
    answerCard(w.s, w.ctx, w.s.events.cards[0]?.uid ?? 0, 0);
    runTo(w, 3 * YEAR - 1); // the whole of year 3
    expect(queued(w).sort()).toEqual(['later', 'sure']);
    // Still unanswered a year on, a card is not dealt a second time.
    runTo(w, 4 * YEAR - 1);
    expect(queued(w).sort()).toEqual(['later', 'sure']);
  });

  it('are dealt the same way from the same seed', () => {
    const maybe: CardDef = { id: 'maybe', chance: 0.5, options: [{ key: 'card.maybe.a' }] };
    const days = [0, 1].map(() => {
      const w = town({ cards: [maybe] });
      const seen: number[] = [];
      for (let i = 0; i < 20 * YEAR; i++) {
        runTo(w, w.s.day + 1);
        const head = w.s.events.cards[0];
        if (!head) continue;
        seen.push(head.day);
        answerCard(w.s, w.ctx, head.uid, 0);
      }
      return seen;
    });
    expect(days[0]).toEqual(days[1]);
    expect(days[0]?.length).toBeGreaterThan(3);
    expect(days[0]?.length).toBeLessThan(18);
  });
});

describe('alerts', () => {
  it('are none when all is well', () => {
    const w = town();
    addHome(w, 0, 0, 4);
    w.s.stock.grain = 100;
    w.s.capacity.food = 600;
    runTo(w, 1);
    expect(w.s.events.alerts).toEqual([]);
  });

  it('list the most serious first and never more than six, afresh every day', () => {
    const w = town();
    const home = addHome(w, 0, 0, 30);
    w.s.day = 100;
    w.s.hunger = 3;
    w.s.maat.strike = 5;
    w.s.events.flags.unpaidDay = 101;
    setReach(home, 'water', OUT);
    w.s.homeless = 2;
    const granary = add(w, 'granary', 4, 0, { hp: 50 });
    w.s.events.requests.push({ id: 'residence', good: 'limestone', n: 50, dueDay: 106, state: 'open' });
    w.s.capacity.food = 100;
    w.s.stock.grain = 99;
    add(w, 'storehouse', 8, 0, { built: 0, paid: false });
    setReach(add(w, 'potter', 12, 0), 'store', OUT);

    runTo(w, 101);
    expect(kinds(w)).toEqual(['hunger', 'strike', 'unpaidRations', 'noWater', 'homeless', 'floodDamage']);
    expect(w.s.events.alerts[0]).toEqual({ kind: 'hunger', tile: -1, n: 3 });
    expect(w.s.events.alerts[3]).toMatchObject({ kind: 'noWater', n: 1, tile: 1 * 48 + 1 });
    expect(w.s.events.alerts[5]).toMatchObject({ kind: 'floodDamage', n: 1, tile: 1 * 48 + 5 });

    w.s.hunger = 0;
    w.s.maat.strike = 0;
    runTo(w, 102);
    expect(kinds(w)).toEqual([
      'unpaidRations',
      'noWater',
      'homeless',
      'floodDamage',
      'request',
      'noStoreRoom',
    ]);

    setReach(home, 'water', 0);
    w.s.homeless = 0;
    granary.hp = 100;
    runTo(w, 103); // the rations were last short two days ago
    expect(kinds(w)).toEqual(['request', 'noStoreRoom', 'noMaterials', 'farFromStore']);
    expect(w.s.events.alerts[0]).toEqual({ kind: 'request', tile: -1, n: 3 });
  });

  it('rank food that is nearly gone above homelessness, and food that is merely low below it', () => {
    const w = town();
    addHome(w, 0, 0, 29);
    w.s.homeless = 1; // thirty mouths: one unit of food a day
    w.s.stock.grain = 20;
    runTo(w, 1);
    expect(w.s.events.alerts).toEqual([
      { kind: 'homeless', tile: -1, n: 1 },
      { kind: 'lowFood', tile: -1, n: 20 },
    ]);
    w.s.stock.grain = 5;
    runTo(w, 2);
    expect(kinds(w)).toEqual(['lowFood', 'homeless']);
    w.s.stock.grain = 30;
    runTo(w, 3);
    expect(kinds(w)).toEqual(['homeless']);
  });

  it('mention an open request only as its day draws near', () => {
    const w = town();
    w.s.events.requests.push({ id: 'residence', good: 'grain', n: 50, dueDay: 60, state: 'open' });
    runTo(w, 29);
    expect(kinds(w)).toEqual([]);
    runTo(w, 30);
    expect(w.s.events.alerts).toEqual([{ kind: 'request', tile: -1, n: 30 }]);
  });

  it('warn that homes will fall back once a third of their patience is gone, naming the need most lack', () => {
    const w = town();
    const first = addHome(w, 0, 0, 6, 2);
    const second = addHome(w, 4, 0, 6, 2);
    const third = addHome(w, 8, 0, 9, 3);
    w.s.stock.grain = 100;
    first.needsMet = needsMask(['water', 'food1', 'food2']); // no pottery
    second.needsMet = needsMask(['water', 'food1', 'pottery']); // no second food
    third.needsMet = needsMask(['water', 'food1', 'food2', 'linen', 'rations', 'shrine']); // no pottery
    // Patience is thirty days at standard: ten days of going without are not yet more than a third.
    first.needDays = -10;
    second.needDays = -10;
    third.needDays = -10;
    runTo(w, 1);
    expect(kinds(w)).toEqual([]);
    second.needDays = -11;
    runTo(w, 2);
    expect(w.s.events.alerts).toEqual([{ kind: 'decline', tile: 1 * 48 + 5, n: 1, need: 'food2' }]);
    first.needDays = -11;
    third.needDays = -29;
    runTo(w, 3);
    // Two of the three lack pottery: that is the need named, and the first such home the place shown.
    expect(w.s.events.alerts).toEqual([{ kind: 'decline', tile: 1 * 48 + 1, n: 3, need: 'pottery' }]);
    // A home whose needs are met again is out of danger at once, whatever its count still says.
    first.needsMet = needsMask(['water', 'food1', 'food2', 'pottery']);
    third.needsMet = needsMask(['water', 'food1', 'food2', 'pottery', 'linen', 'rations', 'shrine']);
    runTo(w, 4);
    expect(w.s.events.alerts).toEqual([{ kind: 'decline', tile: 1 * 48 + 5, n: 1, need: 'food2' }]);
  });

  it('warn of a hut that goes without, and name the more basic need when two are lacked alike', () => {
    const w = town();
    const hut = addHome(w, 0, 0, 4);
    w.s.stock.grain = 100;
    hut.needsMet = 0; // neither water nor food reaches it
    hut.needDays = -11;
    runTo(w, 1);
    expect(w.s.events.alerts).toContainEqual({ kind: 'decline', tile: 1 * 48 + 1, n: 1, need: 'water' });
    hut.needsMet = needsMask(['water']);
    runTo(w, 2);
    expect(w.s.events.alerts).toEqual([{ kind: 'decline', tile: 1 * 48 + 1, n: 1, need: 'food1' }]);
  });

  it('warn sooner on a hard game, where patience is shorter, and later on a gentle one', () => {
    for (const [difficulty, days] of [
      ['hard', 8],
      ['standard', 11],
      ['gentle', 16],
    ] as const) {
      const w = town();
      w.s.difficulty = difficulty;
      const home = addHome(w, 0, 0, 6, 2);
      w.s.stock.grain = 100;
      home.needsMet = needsMask(['water', 'food1', 'food2']);
      home.needDays = -(days - 1);
      runTo(w, 1);
      expect(kinds(w), difficulty).toEqual([]);
      home.needDays = -days;
      runTo(w, 2);
      expect(kinds(w), difficulty).toEqual(['decline']);
    }
  });

  it('give every alert as a line of text, the need by its name', () => {
    expect(alertLine({ kind: 'lowFood', tile: -1, n: 12 })).toEqual({
      key: 'alert.lowFood',
      args: { n: 12 },
    });
    const line = alertLine({ kind: 'decline', tile: 49, n: 3, need: 'pottery' });
    expect(line).toEqual({ key: 'alert.decline', args: { n: 3, need: 'need.pottery' } });
    expect(tr(line.key, line.args)).toBe(
      'Homes going without something they need: 3. They will soon fall back or lose people. Most lack: Pottery.',
    );
  });

  it('tell of hands that are missing, but not during a stoppage', () => {
    const w = town();
    w.s.labour.demand.food = 10;
    w.s.labour.assigned.food = 5;
    // Hands are short, but no workplace has stood idle for it long enough: nothing is said.
    const market = add(w, 'market', 20, 20, { idleDays: K.shortOfHandsDays - 1 });
    runTo(w, 1);
    expect(w.s.events.alerts).toEqual([]);
    market.idleDays = K.shortOfHandsDays;
    runTo(w, 2);
    expect(w.s.events.alerts).toEqual([{ kind: 'noWorkers', tile: -1, n: 5 }]);
    w.s.maat.strike = 4;
    runTo(w, 3);
    expect(w.s.events.alerts).toEqual([{ kind: 'strike', tile: -1, n: 4 }]);
  });
});

describe('the tutorial', () => {
  const steps: TutorialStepDef[] = [
    { id: 'welcome', done: { k: 'tap' } },
    { id: 'homes', done: { k: 'built', b: 'house', n: 2 } },
    { id: 'fields', done: { k: 'painted', tool: 'grain', n: 3 } },
    { id: 'store', done: { k: 'stock', good: 'grain', n: 50 } },
    { id: 'peret', done: { k: 'season', s: 1 } },
    { id: 'wait', done: { k: 'day', n: 5 } },
  ];

  it('takes a site that has been set out for a step that asks for one to be placed', () => {
    const placing: TutorialStepDef[] = [
      { id: 'walls', done: { k: 'placed', b: 'whiteWalls', n: 1 } },
      { id: 'homes', done: { k: 'placed', b: 'house', n: 2 } },
      { id: 'store', done: { k: 'built', b: 'granary', n: 1 } },
    ];
    const w = town({ tutorial: placing });
    for (let i = 0; i < 2; i++) addHome(w, i * 3, 24, 4); // the homes the mission starts with
    w.s.day = 99;
    runTo(w, 100);
    expect(w.s.tutorial).toBe(0);
    // Such a step is not one to read and tap away: the player is to do something.
    expect(checkTutorialNext(w.s, w.ctx).ok).toBe(false);
    // The walls take years to build; the step is done the day their ground is marked out.
    add(w, 'whiteWalls', 20, 20, { built: 0 });
    runTo(w, 101);
    expect(w.s.tutorial).toBe(1);
    // "Place two homes" means two more than there were, finished or not.
    add(w, 'house', 6, 20, { built: 0 });
    runTo(w, 102);
    expect(w.s.tutorial).toBe(1);
    add(w, 'house', 9, 20, { built: 0.3 });
    runTo(w, 103);
    expect(w.s.tutorial).toBe(2);
    // A step that asks for a finished building still waits for the last brick.
    const granary = add(w, 'granary', 12, 20, { built: 0.9 });
    runTo(w, 104);
    expect(w.s.tutorial).toBe(2);
    granary.built = 1;
    runTo(w, 105);
    expect(w.s.tutorial).toBe(-1);
  });

  it('is absent from a mission without steps', () => {
    const w = town();
    expect(w.s.tutorial).toBe(-1);
    runTo(w, 3);
    expect(w.s.tutorial).toBe(-1);
    expect(checkTutorialNext(w.s, w.ctx).ok).toBe(false);
  });

  it('advances step by step as each condition comes to hold', () => {
    const w = town({ tutorial: steps });
    for (let i = 0; i < 3; i++) addHome(w, i * 3, 20, 4); // the homes the mission starts with
    w.s.day = 99;
    expect(w.s.tutorial).toBe(0);

    // A step to read waits for the player's tap.
    runTo(w, 101);
    expect(w.s.tutorial).toBe(0);
    expect(tutorialNext(w.s, w.ctx)).toEqual({ ok: true, why: 'ok' });
    expect(w.s.tutorial).toBe(1);
    expect(tutorialNext(w.s, w.ctx)).toEqual({ ok: false, why: 'unknown' });

    // "Build two homes" means two more than the settlement began with.
    runTo(w, 102);
    expect(w.s.tutorial).toBe(1);
    addHome(w, 9, 20, 0);
    add(w, 'house', 12, 20, { built: 0.5 });
    runTo(w, 103);
    expect(w.s.tutorial).toBe(1);
    addHome(w, 15, 20, 0);
    runTo(w, 104);
    expect(w.s.tutorial).toBe(2);

    w.s.map.crop[0] = 1;
    w.s.map.crop[1] = 1;
    w.s.map.crop[2] = 2; // flax does not count as grain
    runTo(w, 105);
    expect(w.s.tutorial).toBe(2);
    w.s.map.crop[3] = 1;
    runTo(w, 106);
    expect(w.s.tutorial).toBe(3);

    w.s.stock.grain = 50;
    runTo(w, 107);
    expect(w.s.tutorial).toBe(4);

    runTo(w, 119); // the last day of Akhet
    expect(w.s.tutorial).toBe(4);
    runTo(w, 120);
    expect(w.s.tutorial).toBe(5);

    // A day number already past means that many days from when the step began.
    runTo(w, 124);
    expect(w.s.tutorial).toBe(5);
    runTo(w, 125);
    expect(w.s.tutorial).toBe(-1);
    expect(checkTutorialNext(w.s, w.ctx).ok).toBe(false);
  });

  it('takes a building count above what the settlement has as the total wanted', () => {
    const w = town({ tutorial: [{ id: 'homes', done: { k: 'built', b: 'house', n: 4 } }] });
    for (let i = 0; i < 3; i++) addHome(w, i * 3, 20, 4);
    runTo(w, 1);
    expect(w.s.tutorial).toBe(0);
    addHome(w, 9, 20, 0);
    runTo(w, 2);
    expect(w.s.tutorial).toBe(-1);
  });

  it('counts planned dikes and finished roads as painted', () => {
    const w = town({
      tutorial: [
        { id: 'dike', done: { k: 'painted', tool: 'dike', n: 2 } },
        { id: 'road', done: { k: 'painted', tool: 'road', n: 1 } },
      ],
    });
    runTo(w, 1);
    w.s.map.plan[10] = 3;
    w.s.map.feature[11] = 3;
    runTo(w, 2);
    expect(w.s.tutorial).toBe(1);
    w.s.map.feature[12] = 1;
    runTo(w, 3);
    expect(w.s.tutorial).toBe(-1);
  });
});
