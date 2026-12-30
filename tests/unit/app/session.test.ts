// SPDX-License-Identifier: GPL-3.0-or-later
//
// The session with a made-up clock and a store in memory: no browser is needed.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Session, type Settings } from '../../../src/app/contract';
import { createNative, type NativeHost } from '../../../src/app/native';
import { createProgress } from '../../../src/app/progress';
import {
  createSession,
  DAY_MS,
  fastForward,
  lastProblem,
  loadFromFile,
  MAX_DAYS_PER_ADVANCE,
  NOTIFY_MS,
  saveInBackground,
  saveToFile,
} from '../../../src/app/session';
import { createMemoryStore, createStorage, type KeyValue } from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import type { Content, Fx, GameState, MissionDef } from '../../../src/core';
import {
  checkPlacement,
  FOOD_IDS,
  LABOUR_CATEGORIES,
  newGame,
  seasonOf,
  serialize,
  stepDay,
} from '../../../src/core';
import { lifeOf, wholeMap } from '../life/towns';

const NOW = 1_800_000_000_000;

function contentWith(mission: Partial<MissionDef>): Content {
  return { ...CONTENT, missions: [{ ...DEV_MISSION, ...mission }] };
}

function setUp(content: Content = CONTENT, store: KeyValue | null = createMemoryStore()) {
  const storage = createStorage(store);
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const progress = createProgress(storage);
  const session = createSession(content, {
    storage,
    settings: { get: () => settings },
    progress,
    now: () => NOW,
  });
  return { session, storage, settings, progress };
}

function started(content: Content = CONTENT) {
  const all = setUp(content);
  all.session.start('dev', 'standard');
  return { ...all, s: all.session.state() as GameState };
}

/** A spot near the town centre where a home may stand. */
function homeSpot(session: Session): { x: number; y: number } {
  const s = session.state();
  const ctx = session.ctx();
  if (!s || !ctx) throw new Error('no game');
  const centre = s.buildings[0];
  for (let r = 1; r < 20; r++)
    for (let y = centre.y - r; y <= centre.y + r; y++)
      for (let x = centre.x - r; x <= centre.x + r; x++)
        if (checkPlacement(s, ctx, 'house', x, y).ok) return { x, y };
  throw new Error('no room for a home');
}

describe('starting and leaving', () => {
  it('has no game on the menus and refuses everything politely', () => {
    const { session } = setUp();
    expect(session.state()).toBeNull();
    expect(session.ctx()).toBeNull();
    expect(session.speed()).toBe(0);
    expect(session.command({ t: 'festival' })).toEqual({ ok: false, why: 'unknown' });
    expect(session.check({ t: 'festival' }).ok).toBe(false);
    expect(session.save('slot1')).toBe(false);
    expect(session.undo()).toBe(false);
    session.setSpeed(3);
    session.advance(5000);
    expect(session.speed()).toBe(0);
    expect(fastForward(session, 5)).toBe(0);
  });

  it('starts a mission at normal speed with nothing left over from before play', () => {
    const { session, s } = started();
    expect(s.missionId).toBe('dev');
    expect(s.fx).toHaveLength(0);
    expect(session.speed()).toBe(1);
    expect(session.dayFraction()).toBe(0);
    expect(session.ctx()?.mission.id).toBe('dev');
  });

  it('passes on the sentence of a mission that cannot be started and keeps the menus', () => {
    const { session } = setUp();
    expect(() => session.start('nowhere', 'standard')).toThrow(/nowhere/);
    expect(session.state()).toBeNull();
  });

  it('saves to the automatic slot on leaving and ends play', () => {
    const { session, storage } = started();
    fastForward(session, 3);
    const day = session.state()?.day;
    session.leave();
    expect(session.state()).toBeNull();
    expect(session.speed()).toBe(0);
    expect(storage.info('auto')?.day).toBe(day);
    expect(storage.info('auto')?.savedAt).toBe(NOW);
  });
});

describe('the clock', () => {
  it.each([1, 3, 8] as const)('steps %i days in the length of one day at that speed', (speed) => {
    const { session, s } = started();
    session.setSpeed(speed);
    const day0 = s.day;
    // Sixteen frames that together last one day at normal speed.
    for (let i = 0; i < 16; i++) session.advance(DAY_MS / 16);
    expect(s.day - day0).toBe(speed);
  });

  it('counts a day in one go when the frame is exactly a day long', () => {
    const { session, s } = started();
    const day0 = s.day;
    session.advance(DAY_MS);
    expect(s.day).toBe(day0 + 1);
    expect(session.dayFraction()).toBeCloseTo(0);
  });

  it('says how far today has run', () => {
    const { session } = started();
    session.advance(DAY_MS / 4);
    expect(session.dayFraction()).toBeCloseTo(0.25);
    session.advance(DAY_MS / 2);
    expect(session.dayFraction()).toBeCloseTo(0.75);
    session.advance(DAY_MS / 2);
    expect(session.dayFraction()).toBeCloseTo(0.25);
  });

  it('stands still while paused and goes on from where it stopped', () => {
    const { session, s } = started();
    session.advance((DAY_MS * 3) / 4);
    session.setSpeed(0);
    const day0 = s.day;
    for (let i = 0; i < 100; i++) session.advance(100);
    expect(s.day).toBe(day0);
    expect(session.dayFraction()).toBeCloseTo(0.75);
    session.setSpeed(1);
    session.advance(DAY_MS / 4);
    expect(s.day).toBe(day0 + 1);
  });

  it('never pays a slow frame back in more than a few days', () => {
    const { session, s } = started();
    session.setSpeed(8);
    const day0 = s.day;
    session.advance(60_000);
    expect(s.day - day0).toBe(MAX_DAYS_PER_ADVANCE);
    expect(session.dayFraction()).toBeLessThan(1);
    // The debt is forgiven: the next ordinary frame brings no extra day.
    session.advance(16);
    expect(s.day - day0).toBe(MAX_DAYS_PER_ADVANCE);
  });

  it('ignores a frame time that makes no sense', () => {
    const { session, s } = started();
    const day0 = s.day;
    session.advance(Number.NaN);
    session.advance(-5000);
    session.advance(Number.POSITIVE_INFINITY);
    expect(s.day).toBe(day0);
    expect(session.dayFraction()).toBe(0);
  });

  it('grows the change counter with every day and every command', () => {
    const { session } = started();
    const rev0 = session.rev();
    session.advance(DAY_MS);
    expect(session.rev()).toBeGreaterThan(rev0);
    const rev1 = session.rev();
    expect(session.command({ t: 'place', b: 'house', ...homeSpot(session) }).ok).toBe(true);
    expect(session.rev()).toBeGreaterThan(rev1);
  });
});

describe('telling the interface', () => {
  it('calls listeners about five times a second while the clock runs', () => {
    const { session } = started();
    session.setSpeed(8);
    let calls = 0;
    session.subscribe(() => {
      calls += 1;
    });
    // Two seconds of frames at sixty a second: twenty days pass.
    for (let i = 0; i < 120; i++) session.advance(1000 / 60);
    expect(calls).toBeGreaterThanOrEqual(8);
    expect(calls).toBeLessThanOrEqual(2000 / NOTIFY_MS);
  });

  it('calls listeners at once after a command and after a change of speed', () => {
    const { session } = started();
    let calls = 0;
    const stop = session.subscribe(() => {
      calls += 1;
    });
    session.command({ t: 'place', b: 'house', ...homeSpot(session) });
    expect(calls).toBe(1);
    session.setSpeed(3);
    expect(calls).toBe(2);
    session.setSpeed(3);
    expect(calls).toBe(2);
    stop();
    session.setSpeed(1);
    expect(calls).toBe(2);
  });

  it('says nothing when nothing has changed', () => {
    const { session } = started();
    session.setSpeed(0);
    let calls = 0;
    session.subscribe(() => {
      calls += 1;
    });
    for (let i = 0; i < 50; i++) session.advance(100);
    expect(calls).toBe(0);
  });

  it('keeps going when a listener throws', () => {
    const { session, s } = started();
    const faults: unknown[] = [];
    const error = console.error;
    console.error = (fault: unknown) => void faults.push(fault);
    try {
      let reached = 0;
      session.subscribe(() => {
        throw new Error('broken listener');
      });
      session.subscribe(() => {
        reached += 1;
      });
      const day0 = s.day;
      session.advance(DAY_MS);
      expect(s.day).toBe(day0 + 1);
      expect(reached).toBeGreaterThan(0);
      expect(faults).toHaveLength(reached);
    } finally {
      console.error = error;
    }
  });
});

describe('effects', () => {
  it('hands each effect to the listeners once and then empties the list', () => {
    const { session, s } = started();
    const seen: Fx[] = [];
    session.onFx((fx, state) => {
      expect(state).toBe(s);
      seen.push(fx);
    });
    // The simulation reports through s.fx; a made-up effect stands in for a harvest.
    s.fx.push({ k: 'harvest', tile: 7 });
    session.advance(DAY_MS);
    expect(seen.filter((fx) => fx.k === 'harvest')).toEqual([{ k: 'harvest', tile: 7 }]);
    expect(s.fx).toHaveLength(0);
    const count = seen.length;
    session.setSpeed(0);
    session.advance(DAY_MS);
    expect(seen).toHaveLength(count);
  });

  it('delivers every effect of sixty days exactly once and in order', () => {
    const { session, s } = started();
    const seen: Fx[] = [];
    session.onFx((fx) => seen.push(fx));
    fastForward(session, 60);
    expect(s.fx).toHaveLength(0);
    // The same game stepped by hand says what there was to deliver.
    const twin = newGame(CONTENT, 'dev', 'standard');
    const expected: Fx[] = [];
    twin.state.fx.length = 0;
    for (let day = 0; day < 60; day++) {
      stepDay(twin.state, twin.ctx);
      expected.push(...twin.state.fx.splice(0));
    }
    expect(expected.length).toBeGreaterThan(0);
    expect(seen).toEqual(expected);
  });

  it('copes with a listener that leaves the mission in the middle of a day', () => {
    const { session, s, storage } = started(contentWith({ goals: [{ k: 'population', n: 10 }] }));
    session.setSpeed(8);
    session.onFx((fx) => {
      if (fx.k === 'won') session.leave();
    });
    expect(() => session.advance(60_000)).not.toThrow();
    expect(session.state()).toBeNull();
    expect(session.speed()).toBe(0);
    expect(session.dayFraction()).toBe(0);
    // A finished mission is not kept for "Continue".
    expect(s.outcome).toBe('won');
    expect(storage.info('auto')).toBeNull();
  });

  it('stops delivering to a listener that has left', () => {
    const { session, s } = started();
    let calls = 0;
    const stop = session.onFx(() => {
      calls += 1;
    });
    stop();
    s.fx.push({ k: 'goal' });
    session.advance(DAY_MS);
    expect(calls).toBe(0);
  });
});

describe('saving by itself', () => {
  it('saves to the automatic slot when a new season starts, and not before', () => {
    const { session, storage, s } = started();
    const season = seasonOf(s.day);
    let days = 0;
    while (seasonOf(s.day + 1) === season) {
      fastForward(session, 1);
      days += 1;
    }
    expect(days).toBeGreaterThan(0);
    expect(storage.info('auto')).toBeNull();
    fastForward(session, 1);
    expect(seasonOf(s.day)).not.toBe(season);
    expect(storage.info('auto')?.day).toBe(s.day);
    // And not again the day after.
    fastForward(session, 1);
    expect(storage.info('auto')?.day).toBe(s.day - 1);
  });

  it('saves at the new season when the clock, not a test, steps the days', () => {
    const { session, storage, s } = started();
    session.setSpeed(8);
    const season = seasonOf(s.day);
    for (let i = 0; i < 1000 && seasonOf(s.day) === season; i++) session.advance(100);
    expect(seasonOf(s.day)).not.toBe(season);
    expect(storage.info('auto')?.day).toBe(s.day);
  });

  it('plays on when the device keeps no saves', () => {
    const { session } = setUp(CONTENT, null);
    session.start('dev', 'standard');
    expect(fastForward(session, 40)).toBe(40);
    expect(session.save('slot1')).toBe(false);
    expect(lastProblem(session)?.why).toBe('unavailable');
  });
});

describe('going to the background', () => {
  it('saves the game in play, and nothing on the menus', () => {
    const { session, storage } = setUp();
    const host: NativeHost = {};
    const native = createNative({ host, style: null, web: {} });
    const stop = saveInBackground(session, native);
    // What Android does when the player presses Home and comes back.
    const awayAndBack = () => {
      host.__nile?.onPause();
      host.__nile?.onResume();
    };

    awayAndBack();
    expect(storage.info('auto')).toBeNull();

    session.start('dev', 'standard');
    fastForward(session, 2);
    awayAndBack();
    expect(storage.info('auto')?.day).toBe(session.state()?.day);

    stop();
    fastForward(session, 2);
    awayAndBack();
    expect(storage.info('auto')?.day).toBe((session.state()?.day ?? 0) - 2);
  });
});

describe('saving and loading', () => {
  it('loads what it saved, at normal speed', () => {
    const { session } = started();
    fastForward(session, 12);
    const text = serialize(session.state() as GameState);
    expect(session.save('slot2')).toBe(true);
    fastForward(session, 30);
    expect(session.load('slot2')).toBe(true);
    expect(serialize(session.state() as GameState)).toBe(text);
    expect(session.speed()).toBe(1);
    expect(lastProblem(session)).toBeNull();
    // The loaded game runs.
    const day = session.state()?.day ?? 0;
    session.advance(DAY_MS);
    expect(session.state()?.day).toBe(day + 1);
  });

  it('refuses an empty slot and says why, keeping the game in play', () => {
    const { session, s } = started();
    expect(session.load('slot3')).toBe(false);
    expect(lastProblem(session)?.why).toBe('empty');
    expect(session.state()).toBe(s);
  });

  it('refuses a damaged save with a sentence for the player', () => {
    const store = createMemoryStore();
    const { session } = setUp(CONTENT, store);
    session.start('dev', 'standard');
    session.save('slot1');
    const record = JSON.parse(store.getItem('nile.save.slot1') as string);
    record.game = record.game.slice(0, 500);
    store.setItem('nile.save.slot1', JSON.stringify(record));
    expect(session.load('slot1')).toBe(false);
    expect(lastProblem(session)?.why).toBe('damaged');
    expect(lastProblem(session)?.message).toMatch(/saved game/);
  });
});

describe('slowing down by itself', () => {
  const CARD_DAY = 100;
  const withCard = contentWith({
    cards: [{ id: 'test', day: CARD_DAY, options: [{ key: 'card.test.a' }, { key: 'card.test.b' }] }],
  });

  function runTo(session: Session, day: number): void {
    const s = session.state() as GameState;
    for (let i = 0; i < 10_000 && s.day < day; i++) session.advance(50);
  }

  it('drops to normal speed when a decision card appears, and holds the clock until it is answered', () => {
    const { session, s } = started(withCard);
    session.setSpeed(8);
    let told = 0;
    session.subscribe(() => {
      told += 1;
    });
    runTo(session, CARD_DAY);
    expect(s.events.cards).toHaveLength(1);
    expect(session.speed()).toBe(1);
    expect(told).toBeGreaterThan(0);
    for (let i = 0; i < 100; i++) session.advance(100);
    expect(s.day).toBe(CARD_DAY);
    expect(session.dayFraction()).toBe(0);
    expect(session.command({ t: 'card', uid: s.events.cards[0].uid, option: 0 }).ok).toBe(true);
    session.advance(DAY_MS);
    expect(s.day).toBe(CARD_DAY + 1);
  });

  it('tells the interface of the card at once, not at the next fifth of a second', () => {
    const { session, s } = started(withCard);
    fastForward(session, CARD_DAY - s.day - 1);
    session.advance(DAY_MS - 10);
    let told = 0;
    session.subscribe(() => {
      told += 1;
    });
    session.advance(10);
    expect(s.events.cards).toHaveLength(1);
    expect(told).toBe(1);
  });

  it('keeps its speed when the setting is off', () => {
    const { session, s, settings } = started(withCard);
    settings.autoSlow = false;
    session.setSpeed(8);
    runTo(session, CARD_DAY);
    expect(s.events.cards).toHaveLength(1);
    expect(session.speed()).toBe(8);
  });

  it('drops to normal speed when hunger begins', () => {
    const { session, s } = started();
    session.setSpeed(3);
    for (const good of FOOD_IDS) s.stock[good] = 0;
    for (let i = 0; i < 200 && session.speed() === 3; i++) session.advance(100);
    expect(s.events.alerts.some((a) => a.kind === 'hunger')).toBe(true);
    expect(session.speed()).toBe(1);
    // The alert is still there the next day: that is not news, and the player may speed up again.
    session.setSpeed(3);
    for (let i = 0; i < 16; i++) session.advance(100);
    expect(session.speed()).toBe(3);
  });

  it('leaves normal speed and a pause alone', () => {
    const { session, s } = started();
    for (const good of FOOD_IDS) s.stock[good] = 0;
    fastForward(session, 5);
    expect(s.events.alerts.some((a) => a.kind === 'hunger')).toBe(true);
    expect(session.speed()).toBe(1);
  });
});

describe('the end of a mission', () => {
  const easy = contentWith({ goals: [{ k: 'population', n: 10 }], mastery: [{ k: 'population', n: 12 }] });
  const hopeless = contentWith({ goals: [{ k: 'population', n: 100_000 }], lastYear: 1 });

  it('stops the clock and notes the win in the progress', () => {
    const { session, s, progress, storage } = started(easy);
    const seen: Fx[] = [];
    session.onFx((fx) => seen.push(fx));
    session.setSpeed(8);
    for (let i = 0; i < 50; i++) session.advance(100);
    expect(s.outcome).toBe('won');
    expect(seen.filter((fx) => fx.k === 'won')).toHaveLength(1);
    expect(session.speed()).toBe(0);
    expect(progress.get().won.dev).toEqual({ difficulty: 'standard', mastery: [true], years: 1 });
    // It is kept on the device, not only in memory.
    expect(createProgress(storage).get().won.dev?.years).toBe(1);
  });

  it('notes a mastery goal reached after the win', () => {
    const content = contentWith({
      goals: [{ k: 'population', n: 10 }],
      mastery: [
        { k: 'population', n: 12 },
        { k: 'surviveYears', n: 1 },
      ],
    });
    const { session, s, progress } = started(content);
    fastForward(session, 1);
    expect(s.outcome).toBe('won');
    expect(progress.get().won.dev?.mastery).toEqual([true, false]);
    fastForward(session, 365);
    expect(s.mastery[1].done).toBe(true);
    expect(progress.get().won.dev).toEqual({ difficulty: 'standard', mastery: [true, true], years: 1 });
  });

  it('lets a won mission be played on', () => {
    const { session, s } = started(easy);
    fastForward(session, 2);
    expect(s.outcome).toBe('won');
    const day = s.day;
    session.setSpeed(1);
    session.advance(DAY_MS);
    expect(s.day).toBe(day + 1);
  });

  it('stops the clock for good when the mission is lost, and notes no win', () => {
    const { session, s, progress } = started(hopeless);
    const seen: Fx[] = [];
    session.onFx((fx) => seen.push(fx));
    const played = fastForward(session, 400);
    expect(s.outcome).toBe('lost');
    expect(played).toBeLessThan(400);
    expect(seen.filter((fx) => fx.k === 'lost')).toHaveLength(1);
    expect(session.speed()).toBe(0);
    expect(progress.get().won).toEqual({});
    const day = s.day;
    session.setSpeed(8);
    expect(session.speed()).toBe(0);
    session.advance(5000);
    expect(s.day).toBe(day);
    expect(fastForward(session, 5)).toBe(0);
  });

  it('does not keep a lost game as the automatic save', () => {
    const { session, s, storage } = started(hopeless);
    fastForward(session, 200);
    // While it is played the game saves itself at each new season.
    expect(storage.info('auto')).not.toBeNull();
    fastForward(session, 400);
    expect(s.outcome).toBe('lost');
    // The mission has ended: there is nothing to continue, at once and after leaving.
    expect(storage.info('auto')).toBeNull();
    expect(session.save('auto')).toBe(false);
    session.leave();
    expect(storage.info('auto')).toBeNull();
  });

  it('does not keep a won game as the automatic save, however long it is played on', () => {
    const { session, s, storage } = started(easy);
    fastForward(session, 2);
    expect(s.outcome).toBe('won');
    expect(storage.info('auto')).toBeNull();
    // A whole year of playing on passes four new seasons and saves at none of them.
    fastForward(session, 365);
    expect(storage.info('auto')).toBeNull();
    session.leave();
    expect(storage.info('auto')).toBeNull();
  });

  it("keeps a finished game in a place of the player's own when asked", () => {
    const { session, storage } = started(easy);
    fastForward(session, 2);
    expect(session.save('slot2')).toBe(true);
    expect(storage.info('slot2')?.missionId).toBe('dev');
  });

  it("leaves another game's automatic save alone when a finished game is left", () => {
    const { session, storage } = started(hopeless);
    fastForward(session, 400);
    session.save('slot1');
    session.leave();
    // A new game is begun and left: the automatic save is now that game's.
    session.start('dev', 'standard');
    fastForward(session, 3);
    session.leave();
    const kept = storage.info('auto')?.day;
    expect(kept).toBeDefined();
    // The lost game is loaded from its place and left again: it must not wipe the other.
    expect(session.load('slot1')).toBe(true);
    session.leave();
    expect(storage.info('auto')?.day).toBe(kept);
  });

  it('clears the automatic save when the game loaded from it ends', () => {
    const first = started(hopeless);
    fastForward(first.session, 200);
    first.session.leave();
    expect(first.storage.info('auto')).not.toBeNull();
    expect(first.session.load('auto')).toBe(true);
    fastForward(first.session, 400);
    expect(first.session.state()?.outcome).toBe('lost');
    expect(first.storage.info('auto')).toBeNull();
  });

  it('opens a finished game paused', () => {
    const { session } = started(hopeless);
    fastForward(session, 400);
    session.save('slot1');
    session.leave();
    expect(session.load('slot1')).toBe(true);
    expect(session.state()?.outcome).toBe('lost');
    expect(session.speed()).toBe(0);
  });
});

describe('saving to a file and loading from one', () => {
  /** A session whose storage writes files into `files` and reads the one in `pick`. */
  function withFiles() {
    const files: { name: string; text: string }[] = [];
    const box: { pick: string | null } = { pick: null };
    const native = createNative({
      host: {},
      style: null,
      web: {
        download: (name, text) => {
          files.push({ name, text });
          return true;
        },
        pickFile: () => Promise.resolve(box.pick),
      },
    });
    const storage = createStorage(createMemoryStore(), native);
    const session = createSession(CONTENT, {
      storage,
      settings: { get: () => DEFAULT_SETTINGS },
      progress: null,
      now: () => NOW,
    });
    return { session, storage, files, box };
  }

  it('writes the game in play to a file without touching any place', async () => {
    const { session, storage, files } = withFiles();
    session.start('dev', 'standard');
    fastForward(session, 5);
    expect(await saveToFile(session)).toBe(true);
    expect(files).toHaveLength(1);
    expect(files[0].name).toMatch(/^nile-dev-day\d+\.json$/);
    expect(storage.list()).toEqual([]);
    expect(lastProblem(session)).toBeNull();
  });

  it('plays the game from a file, on the day it was written', async () => {
    const { session, files, box } = withFiles();
    session.start('dev', 'standard');
    fastForward(session, 5);
    const day = session.state()?.day;
    await saveToFile(session);
    fastForward(session, 30);
    box.pick = files[0].text;
    expect(await loadFromFile(session)).toBe(true);
    expect(session.state()?.day).toBe(day);
    expect(session.speed()).toBe(1);
  });

  it('says so when no file was chosen, and plays on', async () => {
    const { session } = withFiles();
    session.start('dev', 'standard');
    const s = session.state();
    expect(await loadFromFile(session)).toBe(false);
    expect(lastProblem(session)?.why).toBe('cancelled');
    expect(session.state()).toBe(s);
  });

  it('refuses a file that is not a game with a reason, and plays on', async () => {
    const { session, box } = withFiles();
    session.start('dev', 'standard');
    const s = session.state();
    box.pick = 'Dear diary';
    expect(await loadFromFile(session)).toBe(false);
    expect(lastProblem(session)?.why).toBe('damaged');
    expect(session.state()).toBe(s);
  });

  it('does nothing on the menus, or where the storage has no files', async () => {
    const { session } = withFiles();
    expect(await saveToFile(session)).toBe(false);
    const plain = setUp().session;
    plain.start('dev', 'standard');
    // This storage was made without the bridge, so it has no way to a file.
    expect(await saveToFile(plain)).toBe(false);
    expect(lastProblem(plain)?.why).toBe('unavailable');
  });
});

describe('undo', () => {
  it('takes back a placement made today and gives back what it cost', () => {
    const { session, s } = started();
    const ctx = session.ctx();
    const spot = homeSpot(session);
    const before = { buildings: s.buildings.length, stock: { ...s.stock }, nextId: s.nextId };
    expect(session.canUndo()).toBe(false);
    expect(session.command({ t: 'place', b: 'house', ...spot }).ok).toBe(true);
    expect(s.buildings).toHaveLength(before.buildings + 1);
    expect(session.canUndo()).toBe(true);
    const mapRev = s.map.rev;

    expect(session.undo()).toBe(true);
    // The same objects, so whoever holds them holds the restored game.
    expect(session.state()).toBe(s);
    expect(session.ctx()).toBe(ctx);
    expect(s.buildings).toHaveLength(before.buildings);
    expect(s.stock).toEqual(before.stock);
    expect(s.nextId).toBe(before.nextId);
    expect(s.map.bld[spot.y * s.map.w + spot.x]).toBe(0);
    // The renderer must see that the ground changed again.
    expect(s.map.rev).toBeGreaterThan(mapRev);
    expect(session.canUndo()).toBe(false);
    expect(session.undo()).toBe(false);
    // The spot is free again and the game goes on.
    expect(session.check({ t: 'place', b: 'house', ...spot }).ok).toBe(true);
    expect(fastForward(session, 30)).toBe(30);
  });

  it('leaves everybody who looks at the town the map and the buildings that they hold', () => {
    const { session, s } = started();
    expect(session.command({ t: 'place', b: 'house', ...homeSpot(session) }).ok).toBe(true);
    // A day later the first home may no longer be taken back, only what is done after it.
    fastForward(session, 1);
    const kept = structuredClone({ map: s.map, buildings: s.buildings });
    const { map } = s;
    const { bld, feature, planWork } = map;
    const homes = [...s.buildings];
    expect(session.command({ t: 'place', b: 'house', ...homeSpot(session) }).ok).toBe(true);
    // Whatever happens to a building in the meantime is taken back with the rest.
    Object.assign(homes[0], { hp: 7, idleDays: 3 });
    const revs = [map.rev, map.waterRev, map.cropRev];
    expect(session.undo()).toBe(true);

    expect(s.map).toBe(map);
    for (const list of ['bld', 'feature', 'planWork'] as const)
      expect(s.map[list]).toBe({ bld, feature, planWork }[list]);
    expect(s.buildings).toHaveLength(homes.length);
    s.buildings.forEach((b, k) => {
      expect(b).toBe(homes[k]);
    });
    // And in them stands again what stood there before, to the last tile.
    expect(s.buildings).toEqual(kept.buildings);
    const [rev, waterRev, cropRev] = revs.map((n) => n + 1);
    expect(s.map).toEqual({ ...kept.map, rev, waterRev, cropRev });
  });

  it('lets the people of the town go on with what they were at', () => {
    const { session, s } = started();
    const life = lifeOf(undefined, 9);
    const looks = (n: number): void => {
      const ctx = session.ctx();
      if (!ctx) throw new Error('no game');
      for (; n > 0; n--) life.update(s, ctx, wholeMap(s), 0.1);
    };
    looks(100);
    expect(session.command({ t: 'place', b: 'house', ...homeSpot(session) }).ok).toBe(true);
    looks(1);
    const there = life.town.beings.map((me) => ({ me, x: me.x, y: me.y }));
    expect(there.filter(({ me }) => me.role === 'man' || me.role === 'woman').length).toBeGreaterThan(15);
    expect(session.undo()).toBe(true);
    looks(1);
    for (const { me, x, y } of there) {
      expect(life.town.being(me.who)).toBe(me);
      expect(Math.hypot(me.x - x, me.y - y)).toBeLessThan(0.5);
    }
  });

  it('takes back a painting', () => {
    const { session, s } = started();
    const spot = homeSpot(session);
    const tiles = [spot.y * s.map.w + spot.x, spot.y * s.map.w + spot.x + 1];
    // The spot may lie in a grove on the river bank: what stood there must come back, whatever it was.
    const before = tiles.map((tile) => s.map.feature[tile]);
    expect(session.command({ t: 'paint', tool: 'road', tiles }).ok).toBe(true);
    expect(tiles.map((tile) => s.map.feature[tile])).not.toEqual(before);
    expect(session.undo()).toBe(true);
    expect(tiles.map((tile) => s.map.feature[tile])).toEqual(before);
  });

  it('is refused once a day has passed', () => {
    const { session, s } = started();
    session.command({ t: 'place', b: 'house', ...homeSpot(session) });
    const count = s.buildings.length;
    session.advance(DAY_MS);
    expect(session.canUndo()).toBe(false);
    expect(session.undo()).toBe(false);
    expect(s.buildings).toHaveLength(count);
  });

  it('is refused after another kind of command, which it would otherwise take back too', () => {
    const { session, s } = started();
    session.command({ t: 'place', b: 'house', ...homeSpot(session) });
    const order = [...LABOUR_CATEGORIES].reverse();
    expect(session.command({ t: 'priority', order }).ok).toBe(true);
    expect(session.canUndo()).toBe(false);
    expect(session.undo()).toBe(false);
    expect(s.labour.priority[order[0]]).toBe(1);
  });

  it('is not offered for a command that was refused', () => {
    const { session, s } = started();
    session.command({ t: 'place', b: 'house', ...homeSpot(session) });
    expect(session.command({ t: 'place', b: 'house', x: -5, y: -5 }).ok).toBe(false);
    // The refused command changed nothing, so the placement before it can still be taken back.
    expect(session.canUndo()).toBe(true);
    const count = s.buildings.length;
    expect(session.undo()).toBe(true);
    expect(s.buildings).toHaveLength(count - 1);
  });
});
