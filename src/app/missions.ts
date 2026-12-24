// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which missions a player is shown, read from the content as data. Three kinds are told apart:
// a hidden mission (a fixture for tests, never shown), a valley for free building (any mission that
// is not hidden and whose id begins with "free") and the campaign (everything else, in `order`).
// The menus, the lock rule and "next mission" all ask here, so that none of them can count a
// mission the others leave out. The last choice made for free building is kept here too.
import type { Content, Difficulty, MissionDef } from '../core';
import { DIFF_INDEX } from '../core';
import type { GameStorage } from './storage';

/** A mission whose id begins with this is a valley for free building (`free-small`, `free-large`). */
export const FREE_PREFIX = 'free';

/** The name the last free-building choice is kept under (see `GameStorage.readJson`). */
export const FREE_CHOICE_NAME = 'freeChoice';

const inOrder = (missions: readonly MissionDef[]): MissionDef[] =>
  [...missions].sort((a, b) => a.order - b.order);

/** True for a mission that no player is ever shown. */
export function isHidden(mission: MissionDef): boolean {
  return mission.hidden === true;
}

/** True for a valley for free building. A hidden mission is never one, whatever its id. */
export function isFreeValley(mission: MissionDef): boolean {
  return !isHidden(mission) && mission.id.startsWith(FREE_PREFIX);
}

/** The campaign: every mission that is neither hidden nor a valley for free building, in order. */
export function campaign(content: Content): MissionDef[] {
  return inOrder(content.missions).filter((m) => !isHidden(m) && !isFreeValley(m));
}

/** The valleys for free building, in order; none if the content has none. */
export function freeValleys(content: Content): MissionDef[] {
  return inOrder(content.missions).filter(isFreeValley);
}

/** The campaign mission that follows this one, or null after the last and for any other mission. */
export function nextMission(content: Content, id: string): MissionDef | null {
  const list = campaign(content);
  const at = list.findIndex((m) => m.id === id);
  return at >= 0 ? (list[at + 1] ?? null) : null;
}

/** What free building starts: a valley and a difficulty. */
export interface FreeChoice {
  missionId: string;
  difficulty: Difficulty;
}

function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && Object.keys(DIFF_INDEX).includes(value);
}

/**
 * The choice free building opens with: the valley and difficulty chosen last time where they still
 * make sense, otherwise the first valley and the standard difficulty. Null if the content has no
 * valley for free building. `remembered` is whatever was kept, in any state.
 */
export function freeChoice(content: Content, remembered: unknown): FreeChoice | null {
  const valleys = freeValleys(content);
  if (valleys.length === 0) return null;
  const kept = typeof remembered === 'object' && remembered !== null ? remembered : {};
  const { missionId, difficulty } = kept as Record<string, unknown>;
  const valley = valleys.find((m) => m.id === missionId) ?? valleys[0];
  return { missionId: valley.id, difficulty: isDifficulty(difficulty) ? difficulty : 'standard' };
}

type Kept = Pick<GameStorage, 'readJson' | 'writeJson'>;

/** The free-building choice as it was last made on this device (see `freeChoice`). */
export function readFreeChoice(storage: Pick<Kept, 'readJson'>, content: Content): FreeChoice | null {
  return freeChoice(content, storage.readJson(FREE_CHOICE_NAME));
}

/** Keeps the choice for the next time. A device that keeps nothing simply forgets it. */
export function rememberFreeChoice(storage: Pick<Kept, 'writeJson'>, choice: FreeChoice): void {
  storage.writeJson(FREE_CHOICE_NAME, { missionId: choice.missionId, difficulty: choice.difficulty });
}
