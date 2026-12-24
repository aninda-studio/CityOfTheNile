// SPDX-License-Identifier: GPL-3.0-or-later
//
// Campaign progress: which missions have been won, at what difficulty, with which mastery goals and
// in how many years. Kept on the device between games.
import type { Content, Difficulty, GameState, MissionDef } from '../core';
import { DIFF_INDEX, yearOf } from '../core';
import type { Progress } from './contract';
import { campaign, freeValleys } from './missions';
import type { GameStorage } from './storage';

/** The name the progress is kept under (see `GameStorage.readJson`). */
export const PROGRESS_NAME = 'progress';

/** How many missions at the head of the campaign are open from the start. */
const OPEN_FROM_START = 2;

/** One mission's best result, as the progress keeps it. */
export type Win = Progress['won'][string];

export interface ProgressStore {
  get(): Progress;
  /** Notes a won mission; the best result is kept. Returns true if the progress changed. */
  recordWin(missionId: string, win: Win): boolean;
  /** Notes the game in play if it is won; does nothing otherwise. */
  recordGame(s: GameState): boolean;
  /** Forgets everything. */
  reset(): void;
  subscribe(listener: (progress: Progress) => void): () => void;
}

function cleanWin(raw: unknown): Win | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { difficulty, mastery, years } = raw as Record<string, unknown>;
  if (typeof difficulty !== 'string' || !Object.keys(DIFF_INDEX).includes(difficulty)) return null;
  if (typeof years !== 'number' || !Number.isFinite(years) || years < 0) return null;
  const marks = Array.isArray(mastery) ? mastery.map((m) => m === true) : [];
  return { difficulty: difficulty as Difficulty, mastery: marks, years };
}

/** Progress from whatever was kept: entries that make no sense are dropped. */
export function cleanProgress(raw: unknown): Progress {
  const won: Progress['won'] = {};
  const kept = typeof raw === 'object' && raw !== null ? (raw as { won?: unknown }).won : null;
  if (typeof kept !== 'object' || kept === null) return { won };
  for (const [missionId, entry] of Object.entries(kept)) {
    const win = cleanWin(entry);
    if (win) won[missionId] = win;
  }
  return { won };
}

/** The result of a won game, or null while it is still being played or was lost. */
export function winOf(s: GameState): Win | null {
  if (s.outcome !== 'won') return null;
  return { difficulty: s.difficulty, mastery: s.mastery.map((g) => g.done), years: yearOf(s.day) };
}

/**
 * The better of two results for the same mission. A harder difficulty beats an easier one whatever
 * the years; at the same difficulty the fewer years are kept. A mastery goal once reached stays
 * reached.
 */
export function bestWin(old: Win | undefined, fresh: Win): Win {
  if (!old) return { ...fresh, mastery: [...fresh.mastery] };
  const size = Math.max(old.mastery.length, fresh.mastery.length);
  const mastery = Array.from(
    { length: size },
    (_, i) => old.mastery[i] === true || fresh.mastery[i] === true,
  );
  const harder = DIFF_INDEX[fresh.difficulty] - DIFF_INDEX[old.difficulty];
  if (harder > 0) return { difficulty: fresh.difficulty, mastery, years: fresh.years };
  if (harder < 0) return { difficulty: old.difficulty, mastery, years: old.years };
  return { difficulty: old.difficulty, mastery, years: Math.min(old.years, fresh.years) };
}

function sameWin(a: Win | undefined, b: Win): boolean {
  return (
    a !== undefined &&
    a.difficulty === b.difficulty &&
    a.years === b.years &&
    a.mastery.length === b.mastery.length &&
    a.mastery.every((m, i) => m === b.mastery[i])
  );
}

/**
 * May this mission be played? A valley for free building always. Of the campaign the first two are
 * always open, and each later one opens when the mission before it has been won. A hidden mission is
 * not part of the campaign and is never open to a player.
 */
export function missionOpen(content: Content, progress: Progress, missionId: string): boolean {
  if (freeValleys(content).some((m) => m.id === missionId)) return true;
  const list = campaign(content);
  const at = list.findIndex((m) => m.id === missionId);
  if (at < 0) return false;
  return at < OPEN_FROM_START || list[at - 1].id in progress.won;
}

/** The campaign mission that must be won to open this one, or null if nothing would open it. */
export function opensAfter(content: Content, missionId: string): MissionDef | null {
  const list = campaign(content);
  const at = list.findIndex((m) => m.id === missionId);
  return at >= OPEN_FROM_START ? list[at - 1] : null;
}

export function createProgress(storage: Pick<GameStorage, 'readJson' | 'writeJson'>): ProgressStore {
  let current = cleanProgress(storage.readJson(PROGRESS_NAME));
  const listeners = new Set<(progress: Progress) => void>();

  function change(next: Progress): void {
    current = next;
    storage.writeJson(PROGRESS_NAME, current);
    for (const listener of [...listeners]) listener(current);
  }

  function recordWin(missionId: string, win: Win): boolean {
    const best = bestWin(current.won[missionId], win);
    if (sameWin(current.won[missionId], best)) return false;
    change({ won: { ...current.won, [missionId]: best } });
    return true;
  }

  return {
    get: () => current,
    recordWin,
    recordGame: (s) => {
      const win = winOf(s);
      return win ? recordWin(s.missionId, win) : false;
    },
    reset: () => change({ won: {} }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
