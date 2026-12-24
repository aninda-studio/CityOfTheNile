// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { tr } from '../../../src/content/text';
import { K } from '../../../src/core/constants';
import { goalFailed, lossReason, prestigeOf, rankOf, updateObjectives } from '../../../src/core/objectives';
import { hudView } from '../../../src/core/selectors';
import { goalViews } from '../../../src/core/selectors2';
import type { GoalDef, GoalState, LossReason, MissionDef } from '../../../src/core/types';
import { add, addHome, fxCount, type World, world } from './helpers2';

const YEAR = K.daysPerYear;

/** A mission whose only goal is the one given. */
function goalWorld(goal: GoalDef, over: Partial<MissionDef> = {}): World {
  return world({ goals: [goal], ...over });
}

function judge(w: World): GoalState {
  updateObjectives(w.s, w.ctx);
  const g = w.s.goals[0];
  if (!g) throw new Error('the mission has no goal');
  return g;
}

describe('standing', () => {
  it('adds the prestige of homes by rank and of finished buildings', () => {
    const w = world();
    addHome(w, 0, 0, 9, 3); // 4
    add(w, 'house', 4, 0, { built: 0.5, level: 5 }); // not finished
    add(w, 'shrine', 8, 0); // 5
    add(w, 'townCentre', 12, 0); // 10
    add(w, 'temple', 16, 0, { built: 0.99 }); // not finished
    add(w, 'mastaba', 24, 0); // 60
    expect(prestigeOf(w.s, w.ctx)).toBe(79);
  });

  it('is a village from sixty people', () => {
    const w = world();
    const home = addHome(w, 0, 0, K.rankPeople[1] - 1);
    expect(rankOf(w.s, w.ctx)).toBe(0);
    home.people = K.rankPeople[1];
    w.s.people = K.rankPeople[1];
    expect(rankOf(w.s, w.ctx)).toBe(1);
  });

  it('needs both the people and the prestige of a town', () => {
    const w = world();
    addHome(w, 0, 0, K.rankPeople[2], 3); // 4
    add(w, 'mastaba', 24, 0); // 60
    for (let i = 0; i < 3; i++) add(w, 'temple', i * 5, 30); // 120
    for (let i = 0; i < 3; i++) add(w, 'shrine', i * 3, 40); // 15
    expect(prestigeOf(w.s, w.ctx)).toBe(K.rankPrestige[2] - 1);
    expect(rankOf(w.s, w.ctx)).toBe(1);
    add(w, 'house', 4, 0); // an empty hut: 1
    expect(prestigeOf(w.s, w.ctx)).toBe(K.rankPrestige[2]);
    expect(rankOf(w.s, w.ctx)).toBe(2);
    w.s.people = K.rankPeople[2] - 1;
    expect(rankOf(w.s, w.ctx)).toBe(1);
  });

  it('rises to city and royal city, held back by whichever threshold is missed', () => {
    const w = world();
    addHome(w, 0, 0, K.rankPeople[4]);
    add(w, 'greatTemple', 12, 0); // 900
    add(w, 'whiteWalls', 24, 0); // 200: 1101 with the home, short of a city's 1200
    expect(rankOf(w.s, w.ctx)).toBe(2);
    add(w, 'obelisks', 36, 0); // 350: 1451
    expect(rankOf(w.s, w.ctx)).toBe(3);
    add(w, 'pyramid', 0, 12); // 1500
    add(w, 'stepPyramid', 12, 12); // 500: 3451
    expect(rankOf(w.s, w.ctx)).toBe(3);
    add(w, 'mastaba', 24, 12); // 60: 3511
    expect(rankOf(w.s, w.ctx)).toBe(4);
    w.s.people = K.rankPeople[4] - 1;
    expect(rankOf(w.s, w.ctx)).toBe(3);
    w.s.people = K.rankPeople[3] - 1;
    expect(rankOf(w.s, w.ctx)).toBe(2);
  });
});

describe('goals of each kind', () => {
  it('population', () => {
    const w = goalWorld({ k: 'population', n: 50 });
    const home = addHome(w, 0, 0, 25);
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    expect(fxCount(w.s, 'goal')).toBe(0);
    home.people = 50;
    w.s.people = 50;
    expect(judge(w)).toMatchObject({ done: true, progress: 1 });
    expect(fxCount(w.s, 'goal')).toBe(1);
  });

  it('stays reached once reached', () => {
    const w = goalWorld({ k: 'population', n: 50 });
    addHome(w, 0, 0, 50);
    judge(w);
    w.s.people = 10;
    expect(judge(w)).toMatchObject({ done: true, progress: 1 });
    expect(fxCount(w.s, 'goal')).toBe(1);
  });

  it('rank', () => {
    const w = goalWorld({ k: 'rank', n: 1 });
    addHome(w, 0, 0, 30);
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    w.s.people = 60;
    expect(judge(w).done).toBe(true);
  });

  it('rank: progress follows the threshold further off', () => {
    const w = goalWorld({ k: 'rank', n: 2 });
    addHome(w, 0, 0, 200); // people enough, prestige 1 of 200
    add(w, 'mastaba', 12, 0); // 61 of 200
    const g = judge(w);
    expect(g.done).toBe(false);
    expect(g.progress).toBeCloseTo(61 / K.rankPrestige[2]);
  });

  it('stock', () => {
    const w = goalWorld({ k: 'stock', good: 'limestone', n: 80 });
    w.s.stock.limestone = 20;
    expect(judge(w)).toMatchObject({ done: false, progress: 0.25 });
    w.s.stock.limestone = 80;
    expect(judge(w).done).toBe(true);
  });

  it('foodDays is judged on the first day of Akhet only', () => {
    const w = goalWorld({ k: 'foodDays', n: 60 });
    addHome(w, 0, 0, 30); // one unit of food a day
    w.s.stock.grain = 90;
    w.s.day = YEAR - 1;
    expect(judge(w)).toMatchObject({ done: false, progress: 1 });
    w.s.stock.grain = 30;
    w.s.day = YEAR;
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    w.s.stock.grain = 60;
    w.s.day = 2 * YEAR;
    expect(judge(w).done).toBe(true);
  });

  it('surviveYears', () => {
    const w = goalWorld({ k: 'surviveYears', n: 2 });
    addHome(w, 0, 0, 10);
    w.s.day = YEAR;
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    w.s.day = 2 * YEAR - 1;
    expect(judge(w).done).toBe(false);
    w.s.day = 2 * YEAR;
    expect(judge(w).done).toBe(true);
  });

  it('maat needs the days in a row; a day below starts the count again', () => {
    const w = goalWorld({ k: 'maat', n: 60, days: 3 });
    const seen: boolean[] = [];
    for (const value of [60, 75, 59.9, 60, 60, 60]) {
      w.s.maat.value = value;
      seen.push(judge(w).done);
    }
    expect(seen).toEqual([false, false, false, false, false, true]);
  });

  it('maat shows the run of days as progress', () => {
    const w = goalWorld({ k: 'maat', n: 60, days: 4 });
    w.s.maat.value = 70;
    judge(w);
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5, count: 2 });
  });

  it('monument', () => {
    const w = goalWorld({ k: 'monument', b: 'mastaba' });
    expect(judge(w).progress).toBe(0);
    const tomb = add(w, 'mastaba', 0, 0, { built: 0.4 });
    expect(judge(w)).toMatchObject({ done: false, progress: 0.4 });
    tomb.built = 1;
    expect(judge(w).done).toBe(true);
  });

  it('homes of at least a rank', () => {
    const w = goalWorld({ k: 'homes', level: 2, n: 2 });
    addHome(w, 0, 0, 4, 1);
    addHome(w, 4, 0, 6, 2);
    add(w, 'house', 8, 0, { built: 0.5, level: 3 });
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    addHome(w, 12, 0, 9, 3);
    expect(judge(w).done).toBe(true);
  });

  it('fields harvested in a single year', () => {
    const w = goalWorld({ k: 'fields', n: 40 });
    w.s.stats.fieldsHarvestedThisYear = 30;
    expect(judge(w)).toMatchObject({ done: false, progress: 0.75 });
    w.s.stats.fieldsHarvestedThisYear = 40;
    expect(judge(w).done).toBe(true);
  });

  it('have a number of finished buildings', () => {
    const w = goalWorld({ k: 'have', b: 'shrine', n: 2 });
    add(w, 'shrine', 0, 0);
    const second = add(w, 'shrine', 4, 0, { built: 0.7 });
    expect(judge(w)).toMatchObject({ done: false, progress: 0.5 });
    second.built = 1;
    expect(judge(w).done).toBe(true);
  });

  it('deliver: reached when the request is met', () => {
    const w = goalWorld({ k: 'deliver', request: 'residence' });
    expect(judge(w)).toMatchObject({ done: false, progress: 0 });
    w.s.events.requests.push({ id: 'residence', good: 'grain', n: 50, dueDay: 90, state: 'open' });
    expect(judge(w).done).toBe(false);
    w.s.events.requests[0].state = 'met';
    expect(judge(w).done).toBe(true);
  });

  it('deliver: fails for good when the request is missed', () => {
    const w = goalWorld({ k: 'deliver', request: 'residence' });
    w.s.events.requests.push({ id: 'residence', good: 'grain', n: 50, dueDay: 90, state: 'missed' });
    const g = judge(w);
    expect(g.done).toBe(false);
    expect(goalFailed(g)).toBe(true);
  });

  it('discover', () => {
    const w = goalWorld({ k: 'discover', d: 'nilometer' });
    expect(judge(w)).toMatchObject({ done: false, progress: 0 });
    w.s.knowledge.known.push('nilometer');
    expect(judge(w).done).toBe(true);
  });

  it('exports', () => {
    const w = goalWorld({ k: 'exports', n: 400 });
    w.s.trade.exported = 100;
    expect(judge(w)).toMatchObject({ done: false, progress: 0.25 });
    w.s.trade.exported = 400;
    expect(judge(w).done).toBe(true);
  });

  it('noFamine', () => {
    const w = goalWorld({ k: 'noFamine', years: 3 });
    w.s.stats.yearsWithoutFamine = 2;
    expect(judge(w).done).toBe(false);
    expect(judge(w).progress).toBeCloseTo(2 / 3);
    w.s.stats.yearsWithoutFamine = 3;
    expect(judge(w).done).toBe(true);
  });

  it('before: reached on the last day of its year', () => {
    const w = goalWorld({ k: 'before', year: 2, goal: { k: 'population', n: 50 } });
    addHome(w, 0, 0, 50);
    w.s.day = 2 * YEAR - 1;
    const g = judge(w);
    expect(g.done).toBe(true);
    expect(goalFailed(g)).toBe(false);
  });

  it('before: fails for good once its year has passed', () => {
    const w = goalWorld({ k: 'before', year: 2, goal: { k: 'population', n: 50 } });
    addHome(w, 0, 0, 25);
    w.s.day = 2 * YEAR - 1;
    expect(goalFailed(judge(w))).toBe(false);
    w.s.day = 2 * YEAR;
    expect(goalFailed(judge(w))).toBe(true);
    w.s.people = 80; // too late
    const g = judge(w);
    expect(g.done).toBe(false);
    expect(goalFailed(g)).toBe(true);
    expect(g.progress).toBe(0.5);
    // A main goal that can no longer be reached ends the mission (see 'losing').
    expect(w.s.outcome).toBe('lost');
    expect(fxCount(w.s, 'goal')).toBe(0);
  });

  it('before: a run of days inside it is counted as usual', () => {
    const w = goalWorld({ k: 'before', year: 1, goal: { k: 'maat', n: 60, days: 3 } });
    w.s.maat.value = 80;
    judge(w);
    judge(w);
    expect(judge(w).done).toBe(true);
  });

  it('gives a goal its state if a save lacks one', () => {
    const w = goalWorld({ k: 'population', n: 50 });
    w.s.goals = [];
    expect(judge(w)).toEqual({ done: false, progress: 0, count: 0 });
  });
});

describe('winning', () => {
  const two: GoalDef[] = [
    { k: 'population', n: 50 },
    { k: 'stock', good: 'grain', n: 100 },
  ];

  it('needs every goal, tells it once, and lets play go on', () => {
    const w = world({ goals: two, mastery: [{ k: 'stock', good: 'gold', n: 5 }] });
    addHome(w, 0, 0, 50);
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    expect(fxCount(w.s, 'goal')).toBe(1);
    w.s.stock.grain = 100;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('won');
    expect(fxCount(w.s, 'won')).toBe(1);
    expect(fxCount(w.s, 'goal')).toBe(2);
    expect(w.s.events.log.some((e) => e.key === 'log.won')).toBe(true);

    // Afterwards: no second fanfare, mastery goals still count, and nothing can lose the mission.
    w.s.stock.gold = 5;
    w.s.people = 0;
    w.s.maat.value = 0;
    w.s.day = 50 * YEAR;
    for (let i = 0; i < 100; i++) updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('won');
    expect(fxCount(w.s, 'won')).toBe(1);
    expect(w.s.mastery[0]).toMatchObject({ done: true });
    expect(fxCount(w.s, 'goal')).toBe(3);
    expect(fxCount(w.s, 'lost')).toBe(0);
  });

  it('does not need the mastery goals', () => {
    const w = world({ goals: [{ k: 'population', n: 50 }], mastery: [{ k: 'stock', good: 'gold', n: 5 }] });
    addHome(w, 0, 0, 50);
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('won');
    expect(w.s.mastery[0]).toMatchObject({ done: false });
  });

  it('never comes in a mission without goals', () => {
    const w = world();
    addHome(w, 0, 0, 50);
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
  });
});

describe('losing', () => {
  const goal: GoalDef = { k: 'population', n: 50 };

  it('when nobody is left after day 60', () => {
    const w = goalWorld(goal);
    w.s.day = 60;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    w.s.day = 61;
    w.s.homeless = 3; // people without a home are still there
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    w.s.homeless = 0;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('empty');
    expect(fxCount(w.s, 'lost')).toBe(1);
    expect(w.s.events.log.at(-1)?.key).toBe('log.lost.empty');
  });

  it('when the last year passes without a win', () => {
    const w = goalWorld(goal, { lastYear: 2 });
    addHome(w, 0, 0, 10);
    w.s.day = 2 * YEAR - 1;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    expect(lossReason(w.s)).toBe(null);
    w.s.day = 2 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('time');
  });

  it('but a goal reached on that very day still wins', () => {
    const w = goalWorld({ k: 'surviveYears', n: 2 }, { lastYear: 2 });
    addHome(w, 0, 0, 10);
    w.s.day = 2 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('won');
  });

  it('has no time limit when the mission sets none', () => {
    const w = goalWorld(goal, { lastYear: 0 });
    addHome(w, 0, 0, 10);
    w.s.day = 500 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
  });

  it("when ma'at stays at 3 or below for 90 days in a row", () => {
    const w = goalWorld(goal);
    addHome(w, 0, 0, 10);
    w.s.maat.value = 3;
    for (let i = 0; i < 50; i++) updateObjectives(w.s, w.ctx);
    w.s.maat.value = 3.5; // one better day starts the count again
    updateObjectives(w.s, w.ctx);
    w.s.maat.value = 3;
    for (let i = 0; i < 89; i++) updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('maat');
    expect(w.s.events.log.at(-1)?.key).toBe('log.lost.maat');
  });

  it("not through ma'at in a mission that says so, though an empty valley is lost there too", () => {
    const w = goalWorld(goal, { maatNeverLoses: true, lastYear: 0 });
    const home = addHome(w, 0, 0, 10);
    w.s.maat.value = 0;
    for (let i = 0; i < 400; i++) updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    expect(lossReason(w.s)).toBe(null);
    // The last people go: that still ends it.
    home.people = 0;
    w.s.people = 0;
    w.s.day = 2 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('empty');
  });

  it('when a main goal can no longer be reached: its year has passed', () => {
    // The old trap: the player could play on for years towards a win that was out of reach.
    const w = goalWorld({ k: 'before', year: 2, goal: { k: 'population', n: 50 } }, { lastYear: 10 });
    addHome(w, 0, 0, 25);
    w.s.day = 2 * YEAR - 1;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    expect(hudView(w.s, w.ctx).lossReason).toBe(null);
    expect(goalViews(w.s, w.ctx)[0]).toMatchObject({ done: false, failed: false });
    w.s.day = 2 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('goal');
    expect(fxCount(w.s, 'lost')).toBe(1);
    expect(w.s.events.log.at(-1)?.key).toBe('log.lost.goal');
    // The end screen has the reason from the heads-up view, and the goals panel marks the goal.
    const hud = hudView(w.s, w.ctx);
    expect(hud.outcome).toBe('lost');
    expect(hud.lossReason).toBe('goal');
    expect(tr(`log.lost.${hud.lossReason}`)).toBe('A goal can no longer be reached. The mission is lost.');
    expect(goalViews(w.s, w.ctx)[0]).toMatchObject({ done: false, failed: true, line: { tone: 'bad' } });
  });

  it('when a main goal can no longer be reached: its request was missed', () => {
    const w = goalWorld({ k: 'deliver', request: 'residence' });
    addHome(w, 0, 0, 25);
    w.s.events.requests.push({ id: 'residence', good: 'grain', n: 50, dueDay: 90, state: 'open' });
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    w.s.events.requests[0].state = 'missed';
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(lossReason(w.s)).toBe('goal');
  });

  it('but not when it is a mastery goal that can no longer be reached', () => {
    const late: GoalDef = { k: 'before', year: 1, goal: { k: 'population', n: 500 } };
    const w = goalWorld(goal, { mastery: [late] });
    addHome(w, 0, 0, 25);
    w.s.day = YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    const views = goalViews(w.s, w.ctx);
    expect(views.map((v) => v.failed)).toEqual([false, true]);
    // The main goal can still be reached, and the mission won.
    addHome(w, 4, 0, 25);
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('won');
    expect(hudView(w.s, w.ctx).lossReason).toBe(null);
  });

  it('not for a goal reached in time, however late the others are', () => {
    const early: GoalDef = { k: 'before', year: 1, goal: { k: 'population', n: 20 } };
    const w = world({ goals: [early, goal] });
    addHome(w, 0, 0, 25);
    w.s.day = YEAR - 1;
    updateObjectives(w.s, w.ctx);
    w.s.day = 3 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('playing');
    expect(goalViews(w.s, w.ctx).map((v) => [v.done, v.failed])).toEqual([
      [true, false],
      [false, false],
    ]);
  });

  it('says that time ran out, not that a goal failed, when both happen on the same day', () => {
    const w = goalWorld({ k: 'before', year: 2, goal: { k: 'population', n: 50 } }, { lastYear: 2 });
    addHome(w, 0, 0, 25);
    w.s.day = 2 * YEAR;
    updateObjectives(w.s, w.ctx);
    expect(lossReason(w.s)).toBe('time');
  });

  it('gives each reason for a loss its own sentence', () => {
    const reasons: Record<LossReason, true> = { empty: true, time: true, maat: true, goal: true };
    const sentences = Object.keys(reasons).map((why) => tr(`log.lost.${why}`));
    expect(new Set(sentences).size).toBe(4);
    for (const sentence of sentences) expect(sentence).toMatch(/^[A-Z].*The mission is lost\.$/);
  });

  it('ends the judging: nothing is reached or told after a loss', () => {
    const w = goalWorld(goal);
    w.s.day = 61;
    updateObjectives(w.s, w.ctx);
    addHome(w, 0, 0, 80);
    for (let i = 0; i < 5; i++) updateObjectives(w.s, w.ctx);
    expect(w.s.outcome).toBe('lost');
    expect(w.s.goals[0]).toMatchObject({ done: false });
    expect(fxCount(w.s, 'lost')).toBe(1);
    expect(fxCount(w.s, 'goal')).toBe(0);
  });
});
