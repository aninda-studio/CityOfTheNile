// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which missions a player is shown: the campaign, the valleys for free building and the hidden ones.
// The tests make their own sample content, so that they hold whatever the shipped content has.
import { describe, expect, it } from 'vitest';
import {
  campaign,
  FREE_CHOICE_NAME,
  freeChoice,
  freeValleys,
  isFreeValley,
  isHidden,
  nextMission,
  readFreeChoice,
  rememberFreeChoice,
} from '../../../src/app/missions';
import { missionOpen, opensAfter, type Win } from '../../../src/app/progress';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import type { Content, MissionDef } from '../../../src/core';

/** A sample mission: shown unless it says otherwise. */
function mission(id: string, order: number, over: Partial<MissionDef> = {}): MissionDef {
  return { ...DEV_MISSION, hidden: false, id, order, text: `mission.${id}`, ...over };
}

function contentOf(...missions: MissionDef[]): Content {
  return { ...CONTENT, missions };
}

const HIDDEN = mission('dev', 99, { hidden: true });
const HIDDEN_FREE = mission('free-test', 50, { hidden: true });
const M1 = mission('m1', 1);
const M2 = mission('m2', 2);
const M3 = mission('m3', 3);
const SMALL = mission('free-small', 20);
const MEDIUM = mission('free-medium', 21);
const LARGE = mission('free-large', 22);

const ids = (list: readonly MissionDef[]): string[] => list.map((m) => m.id);

describe('the three kinds of mission', () => {
  it('tells a hidden mission, a free valley and a campaign mission apart', () => {
    expect(isHidden(HIDDEN)).toBe(true);
    expect(isHidden(M1)).toBe(false);
    expect(isFreeValley(SMALL)).toBe(true);
    expect(isFreeValley(M1)).toBe(false);
    // A hidden mission is never a free valley, whatever it is called.
    expect(isFreeValley(HIDDEN_FREE)).toBe(false);
  });

  it('lists the campaign in order, without hidden missions and free valleys', () => {
    const content = contentOf(LARGE, M3, HIDDEN, M1, SMALL, HIDDEN_FREE, M2, MEDIUM);
    expect(ids(campaign(content))).toEqual(['m1', 'm2', 'm3']);
    expect(ids(freeValleys(content))).toEqual(['free-small', 'free-medium', 'free-large']);
  });

  it('has no free building when the content has no valley for it', () => {
    const content = contentOf(HIDDEN, M1, M2, HIDDEN_FREE);
    expect(freeValleys(content)).toEqual([]);
    expect(freeChoice(content, null)).toBeNull();
    expect(freeChoice(content, { missionId: 'dev', difficulty: 'hard' })).toBeNull();
  });

  it('marks the development mission of the shipped content as hidden', () => {
    const dev = CONTENT.missions.find((m) => m.id === 'dev');
    expect(dev && isHidden(dev)).toBe(true);
    expect(ids(campaign(CONTENT))).not.toContain('dev');
    expect(ids(freeValleys(CONTENT))).not.toContain('dev');
  });
});

describe('the next mission', () => {
  const content = contentOf(HIDDEN, M2, SMALL, M1, M3);

  it('follows the campaign and skips everything else', () => {
    expect(nextMission(content, 'm1')?.id).toBe('m2');
    expect(nextMission(content, 'm2')?.id).toBe('m3');
    expect(nextMission(content, 'm3')).toBeNull();
  });

  it('is nothing after a free valley, a hidden mission or an unknown one', () => {
    expect(nextMission(content, 'free-small')).toBeNull();
    expect(nextMission(content, 'dev')).toBeNull();
    expect(nextMission(content, 'nowhere')).toBeNull();
  });
});

describe('the choice free building opens with', () => {
  const one = contentOf(HIDDEN, M1, MEDIUM);
  const three = contentOf(HIDDEN, LARGE, M1, SMALL, MEDIUM, HIDDEN_FREE);

  it('is the only valley when there is one', () => {
    expect(freeChoice(one, null)).toEqual({ missionId: 'free-medium', difficulty: 'standard' });
  });

  it('is the first valley in order when nothing was chosen before', () => {
    expect(freeChoice(three, null)).toEqual({ missionId: 'free-small', difficulty: 'standard' });
    expect(freeChoice(three, 'nonsense')).toEqual({ missionId: 'free-small', difficulty: 'standard' });
  });

  it('is what was chosen last time', () => {
    expect(freeChoice(three, { missionId: 'free-large', difficulty: 'hard' })).toEqual({
      missionId: 'free-large',
      difficulty: 'hard',
    });
  });

  it('never is a hidden mission, a campaign mission or one that has gone', () => {
    for (const missionId of ['free-test', 'dev', 'm1', 'free-huge']) {
      expect(freeChoice(three, { missionId, difficulty: 'gentle' })).toEqual({
        missionId: 'free-small',
        difficulty: 'gentle',
      });
    }
  });

  it('falls back to the standard difficulty when the kept one makes no sense', () => {
    expect(freeChoice(three, { missionId: 'free-medium', difficulty: 'brutal' })).toEqual({
      missionId: 'free-medium',
      difficulty: 'standard',
    });
  });

  it('is kept on the device between sittings', () => {
    const store = createMemoryStore();
    rememberFreeChoice(createStorage(store), { missionId: 'free-large', difficulty: 'gentle' });
    const later = createStorage(store);
    expect(later.readJson(FREE_CHOICE_NAME)).toEqual({ missionId: 'free-large', difficulty: 'gentle' });
    expect(readFreeChoice(later, three)).toEqual({ missionId: 'free-large', difficulty: 'gentle' });
    // The same device with other content: the kept valley is gone, the difficulty stays.
    expect(readFreeChoice(later, one)).toEqual({ missionId: 'free-medium', difficulty: 'gentle' });
  });

  it('is simply forgotten on a device that keeps nothing', () => {
    const storage = createStorage(null);
    rememberFreeChoice(storage, { missionId: 'free-large', difficulty: 'hard' });
    expect(readFreeChoice(storage, three)).toEqual({ missionId: 'free-small', difficulty: 'standard' });
  });
});

describe('which missions are open', () => {
  const content = contentOf(HIDDEN, SMALL, M3, M1, M2, HIDDEN_FREE);
  const win: Win = { difficulty: 'gentle', mastery: [], years: 1 };

  it('counts only the campaign: a hidden mission never takes one of the open places', () => {
    // If the hidden mission counted, m2 would be third in order and locked.
    const early = contentOf(mission('dev', 0, { hidden: true }), M1, M2, M3);
    expect(['m1', 'm2', 'm3'].map((id) => missionOpen(early, { won: {} }, id))).toEqual([true, true, false]);
  });

  it('opens a later mission when the campaign mission before it is won', () => {
    expect(missionOpen(content, { won: {} }, 'm3')).toBe(false);
    expect(missionOpen(content, { won: { m1: win } }, 'm3')).toBe(false);
    expect(missionOpen(content, { won: { m2: win } }, 'm3')).toBe(true);
    expect(opensAfter(content, 'm3')?.id).toBe('m2');
    expect(opensAfter(content, 'm1')).toBeNull();
  });

  it('keeps free building open and a hidden mission closed, whatever has been won', () => {
    expect(missionOpen(content, { won: {} }, 'free-small')).toBe(true);
    expect(missionOpen(content, { won: { m1: win, m2: win, m3: win } }, 'dev')).toBe(false);
    expect(missionOpen(content, { won: {} }, 'free-test')).toBe(false);
    expect(opensAfter(content, 'dev')).toBeNull();
  });
});
