// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Progress, type Settings } from '../../../src/app/contract';
import {
  bestWin,
  cleanProgress,
  createProgress,
  missionOpen,
  type Win,
  winOf,
} from '../../../src/app/progress';
import {
  applySettings,
  cleanSettings,
  createSettings,
  LARGE_TEXT_CLASS,
  REDUCED_MOTION_CLASS,
} from '../../../src/app/settings';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import type { Content } from '../../../src/core';
import { newGame } from '../../../src/core';

function fakePage() {
  const classes = new Set<string>();
  return {
    classes,
    classList: {
      toggle: (name: string, on?: boolean) => {
        if (on) classes.add(name);
        else classes.delete(name);
        return on;
      },
    },
  };
}

describe('settings', () => {
  it('start from the defaults on a new device', () => {
    const settings = createSettings(createStorage(createMemoryStore()), () => {});
    expect(settings.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('change, persist and come back after the app is closed', () => {
    const store = createMemoryStore();
    const settings = createSettings(createStorage(store), () => {});
    const next = settings.set({ music: 0.25, largeText: true, autoSlow: false });
    expect(next).toEqual({ ...DEFAULT_SETTINGS, music: 0.25, largeText: true, autoSlow: false });
    expect(settings.get()).toBe(next);
    const reopened = createSettings(createStorage(store), () => {});
    expect(reopened.get()).toEqual(next);
  });

  it('apply themselves at the start and at each change, and tell listeners', () => {
    const applied: Settings[] = [];
    const heard: Settings[] = [];
    const settings = createSettings(createStorage(createMemoryStore()), (s) => applied.push(s));
    expect(applied).toEqual([DEFAULT_SETTINGS]);
    const stop = settings.subscribe((s) => heard.push(s));
    settings.set({ reducedMotion: true });
    expect(applied).toHaveLength(2);
    expect(applied[1].reducedMotion).toBe(true);
    expect(heard).toEqual([applied[1]]);
    stop();
    settings.reset();
    expect(heard).toHaveLength(1);
    expect(settings.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('keep working on a device that keeps nothing', () => {
    const settings = createSettings(createStorage(null), () => {});
    expect(settings.set({ sound: 0 }).sound).toBe(0);
    expect(settings.get().sound).toBe(0);
  });

  it('mend what was kept badly', () => {
    expect(cleanSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(cleanSettings('loud')).toEqual(DEFAULT_SETTINGS);
    expect(cleanSettings({ music: 7, sound: -1, largeText: 'yes', extra: 1 })).toEqual({
      ...DEFAULT_SETTINGS,
      music: 1,
      sound: 0,
    });
    expect(cleanSettings({ music: Number.NaN }).music).toBe(DEFAULT_SETTINGS.music);
    const store = createMemoryStore();
    store.setItem('nile.settings', 'not json');
    expect(createSettings(createStorage(store), () => {}).get()).toEqual(DEFAULT_SETTINGS);
  });

  it('put large text and reduced motion on the page as classes, and the rest through the bridge', () => {
    const page = fakePage();
    const calls: string[] = [];
    const native = {
      setHaptics: (on: boolean) => void calls.push(`haptics ${on}`),
      keepScreenOn: (on: boolean) => void calls.push(`awake ${on}`),
    };
    applySettings(
      { ...DEFAULT_SETTINGS, largeText: true, reducedMotion: true, haptics: false },
      page,
      native,
    );
    expect([...page.classes].sort()).toEqual([LARGE_TEXT_CLASS, REDUCED_MOTION_CLASS].sort());
    expect(calls).toEqual(['haptics false', 'awake true']);
    applySettings({ ...DEFAULT_SETTINGS, keepAwake: false }, page, native);
    expect(page.classes.size).toBe(0);
    expect(calls.slice(2)).toEqual(['haptics true', 'awake false']);
    // With no page and no bridge there is nothing to do, and nothing breaks.
    expect(() => applySettings(DEFAULT_SETTINGS, null, null)).not.toThrow();
  });

  it('apply to nothing, harmlessly, where there is no page', () => {
    const settings = createSettings(createStorage(createMemoryStore()));
    expect(() => settings.set({ largeText: true })).not.toThrow();
  });
});

describe('progress', () => {
  it('starts empty, notes a win and keeps it between sittings', () => {
    const store = createMemoryStore();
    const progress = createProgress(createStorage(store));
    expect(progress.get()).toEqual({ won: {} });
    expect(progress.recordWin('m1', { difficulty: 'standard', mastery: [true, false], years: 6 })).toBe(true);
    const reopened = createProgress(createStorage(store));
    expect(reopened.get()).toEqual({
      won: { m1: { difficulty: 'standard', mastery: [true, false], years: 6 } },
    });
  });

  it('keeps the best result: the harder difficulty, then the fewer years; mastery is never lost', () => {
    const first: Win = { difficulty: 'standard', mastery: [true, false], years: 6 };
    expect(bestWin(undefined, first)).toEqual(first);
    expect(bestWin(first, { difficulty: 'standard', mastery: [false, true], years: 8 })).toEqual({
      difficulty: 'standard',
      mastery: [true, true],
      years: 6,
    });
    expect(bestWin(first, { difficulty: 'standard', mastery: [], years: 4 }).years).toBe(4);
    expect(bestWin(first, { difficulty: 'hard', mastery: [false, false], years: 9 })).toEqual({
      difficulty: 'hard',
      mastery: [true, false],
      years: 9,
    });
    expect(bestWin(first, { difficulty: 'gentle', mastery: [false, true], years: 2 })).toEqual({
      difficulty: 'standard',
      mastery: [true, true],
      years: 6,
    });
  });

  it('says whether anything changed, and tells listeners only then', () => {
    const progress = createProgress(createStorage(createMemoryStore()));
    const heard: Progress[] = [];
    progress.subscribe((p) => heard.push(p));
    const win: Win = { difficulty: 'hard', mastery: [true], years: 3 };
    expect(progress.recordWin('m1', win)).toBe(true);
    expect(progress.recordWin('m1', win)).toBe(false);
    expect(progress.recordWin('m1', { difficulty: 'gentle', mastery: [false], years: 9 })).toBe(false);
    expect(heard).toHaveLength(1);
    progress.reset();
    expect(progress.get()).toEqual({ won: {} });
    expect(heard).toHaveLength(2);
  });

  it('notes a game only once it is won', () => {
    const progress = createProgress(createStorage(createMemoryStore()));
    const { state } = newGame(CONTENT, 'dev', 'gentle');
    expect(winOf(state)).toBeNull();
    expect(progress.recordGame(state)).toBe(false);
    state.outcome = 'lost';
    expect(progress.recordGame(state)).toBe(false);
    state.outcome = 'won';
    state.day = 365 * 2 + 10;
    expect(winOf(state)).toEqual({ difficulty: 'gentle', mastery: [], years: 3 });
    expect(progress.recordGame(state)).toBe(true);
    expect(progress.get().won.dev?.years).toBe(3);
  });

  it('mends what was kept badly', () => {
    expect(cleanProgress(null)).toEqual({ won: {} });
    expect(cleanProgress({ won: 'all of them' })).toEqual({ won: {} });
    expect(
      cleanProgress({
        won: {
          good: { difficulty: 'hard', mastery: [true, 'yes', false], years: 4 },
          noYears: { difficulty: 'hard', mastery: [] },
          oddDifficulty: { difficulty: 'constructor', mastery: [], years: 1 },
          notAnEntry: 12,
        },
      }),
    ).toEqual({ won: { good: { difficulty: 'hard', mastery: [true, false, false], years: 4 } } });
    const store = createMemoryStore();
    store.setItem('nile.progress', '][');
    expect(createProgress(createStorage(store)).get()).toEqual({ won: {} });
  });

  it('opens the first two missions always and each later one when the one before is won', () => {
    const missions = ['a', 'b', 'c', 'd'].map((id, order) => ({
      ...DEV_MISSION,
      hidden: false,
      id,
      order: 4 - order,
    }));
    const content: Content = { ...CONTENT, missions };
    // Order is by the mission's number, not by its place in the list: d, c, b, a.
    const open = (p: Progress) => ['d', 'c', 'b', 'a'].map((id) => missionOpen(content, p, id));
    const win: Win = { difficulty: 'gentle', mastery: [], years: 1 };
    expect(open({ won: {} })).toEqual([true, true, false, false]);
    expect(open({ won: { d: win } })).toEqual([true, true, false, false]);
    expect(open({ won: { c: win } })).toEqual([true, true, true, false]);
    expect(open({ won: { c: win, b: win } })).toEqual([true, true, true, true]);
    expect(missionOpen(content, { won: {} }, 'unknown')).toBe(false);
  });
});
