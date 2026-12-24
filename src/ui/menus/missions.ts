// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the menus need to know about missions, read from the content as data: which are the
// campaign's and which are the valleys for free building (decided in src/app/missions.ts, which
// also leaves out a hidden mission), what opens a locked one, what a difficulty changes, and how a
// mission's goals read before it has begun. A mission added to the content appears on every screen
// without a change here.
import type { Progress, SaveInfo } from '../../app/contract';
import { campaign, freeValleys, isFreeValley, nextMission } from '../../app/missions';
import { missionOpen, opensAfter } from '../../app/progress';
import type { Content, Difficulty, GoalView, MissionDef } from '../../core';
import { DIFF_INDEX, dateView, goalViews, K, newGame } from '../../core';
import { hasText, t } from './text';

export { campaign, freeValleys, nextMission };

export const DIFFICULTIES: readonly Difficulty[] = ['gentle', 'standard', 'hard'];

/** True for a valley for free building (see src/app/missions.ts). */
export const isFree = isFreeValley;

export function missionOf(content: Content, id: string | undefined): MissionDef | null {
  return content.missions.find((m) => m.id === id) ?? null;
}

/**
 * Whether a mission may be played and, if not, the mission that must be won first. The app's own
 * rule decides (`missionOpen`): free building is always open, a hidden mission never.
 */
export function lockOf(
  content: Content,
  progress: Progress,
  mission: MissionDef,
): { open: boolean; after: MissionDef | null } {
  if (missionOpen(content, progress, mission.id)) return { open: true, after: null };
  return { open: false, after: opensAfter(content, mission.id) };
}

/**
 * What a valley for free building is called where the valleys are offered as a choice of size: its
 * own short word (`<text root>.size`: "Small") if the content has one, otherwise its title. Valleys
 * that share one text root would all read alike that way, so a word kept under the valley's own id
 * (`mission.<id>.size`, or the interface's `ui.size.<id>`) comes before the shared title.
 */
export function sizeLabel(mission: MissionDef): string {
  const own = [`${mission.text}.size`, `mission.${mission.id}.size`, `ui.size.${mission.id}`].find(hasText);
  return t(own ?? `${mission.text}.title`);
}

/** One line on what a valley of this size is like, if the content has one under the valley's own id. */
export function sizeLine(mission: MissionDef): string | null {
  const key = `mission.${mission.id}.line`;
  return hasText(key) ? t(key) : null;
}

/** "Buto, c. 4000 BC": where and when a mission is set. */
export function placeAndDate(mission: MissionDef): string {
  return t('ui.placeDate', { place: t(`${mission.text}.place`), date: t(`${mission.text}.date`) });
}

/**
 * One line on a mission for its card: its own (`<root>.line`) if the content has one, otherwise the
 * first sentence of its briefing.
 */
export function oneLine(mission: MissionDef): string {
  if (hasText(`${mission.text}.line`)) return t(`${mission.text}.line`);
  return firstSentence(t(`${mission.text}.brief`));
}

/** The first sentence of a text, for a place that has room for one line. */
export function firstSentence(text: string): string {
  const end = text.search(/[.!?](\s|$)/);
  return end >= 0 ? text.slice(0, end + 1) : text;
}

/** One sentence on a figure that a difficulty changes, or null if it leaves the figure alone. */
function changeLine(root: string, factor: number): string | null {
  const percent = Math.round(Math.abs(factor - 1) * 100);
  if (percent === 0) return null;
  return t(`${root}.${factor > 1 ? 'more' : 'less'}`, { n: percent });
}

/**
 * What a difficulty changes, worked out from the game's own figures so that the words stay true if
 * the figures are tuned: how far floods stray, the starting stores and how patient households are.
 */
export function difficultyLine(difficulty: Difficulty): string {
  const at = DIFF_INDEX[difficulty];
  const lines = [
    changeLine('ui.diff.flood', K.diffFloodSpread[at]),
    changeLine('ui.diff.stock', K.diffStartStock[at]),
    changeLine('ui.diff.patience', K.diffPatience[at]),
  ].filter((line): line is string => line !== null);
  return lines.length > 0 ? lines.join(' ') : t('ui.diff.same');
}

/** A mission's goals as they stand on its first day, kept so that a valley is made once only. */
const GOALS = new Map<string, GoalView[]>();

/**
 * The goals and mastery goals of a mission as sentences, before it has begun. The sentences come
 * from the game itself, so a first day of the mission is made for them; if that fails there are none
 * to show, and the mission's own start will say why.
 */
export function goalsBefore(content: Content, mission: MissionDef, difficulty: Difficulty): GoalView[] {
  const key = `${mission.id}:${difficulty}`;
  const known = GOALS.get(key);
  if (known) return known;
  let goals: GoalView[] = [];
  try {
    const game = newGame(content, mission.id, difficulty);
    goals = goalViews(game.state, game.ctx);
  } catch (error) {
    console.warn(error);
  }
  GOALS.set(key, goals);
  return goals;
}

/** "Year 3, Second month of Peret": a day of a game in words. */
export function gameDate(day: number): string {
  const date = dateView(day);
  return t('ui.gameDate', { year: date.year, month: `month.${date.month}` });
}

export function peopleLine(people: number): string {
  return people === 1 ? t('ui.people.one') : t('ui.people', { n: people });
}

const WHEN = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "24 December 2026 at 14:05": the moment a game was saved, by the device's clock. */
export function savedWhen(info: SaveInfo): string {
  return t('ui.save.when', { when: WHEN.format(new Date(info.savedAt)) });
}

/** The title of the mission a save belongs to, or nothing if this version of the game does not know it. */
export function savedMission(content: Content, info: SaveInfo): string {
  const mission = missionOf(content, info.missionId);
  return mission ? t(`${mission.text}.title`) : '';
}
