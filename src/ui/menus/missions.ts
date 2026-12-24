// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the menus need to know about missions, read from the content as data: which are the
// campaign's and which is the valley for free building, what opens a locked one, what a difficulty
// changes, and how a mission's goals read before it has begun. A mission added to the content
// appears on every screen without a change here.
import type { Progress, SaveInfo } from '../../app/contract';
import { missionOpen } from '../../app/progress';
import type { Content, Difficulty, GoalView, MissionDef } from '../../core';
import { DIFF_INDEX, dateView, goalViews, K, newGame } from '../../core';
import { hasText, t } from './text';

export const DIFFICULTIES: readonly Difficulty[] = ['gentle', 'standard', 'hard'];

/** The text root of the valley for free building. A mission with this root is not part of the campaign. */
const FREE_TEXT = 'mission.free';

const inOrder = (content: Content): MissionDef[] => [...content.missions].sort((a, b) => a.order - b.order);

export function isFree(mission: MissionDef): boolean {
  return mission.text === FREE_TEXT;
}

/** The campaign's missions in order. */
export function campaign(content: Content): MissionDef[] {
  return inOrder(content).filter((m) => !isFree(m));
}

/** The valley for free building, or null if the content has none. */
export function freeMission(content: Content): MissionDef | null {
  return content.missions.find(isFree) ?? null;
}

export function missionOf(content: Content, id: string | undefined): MissionDef | null {
  return content.missions.find((m) => m.id === id) ?? null;
}

/** The campaign mission that follows this one, or null after the last. */
export function nextMission(content: Content, id: string): MissionDef | null {
  const list = campaign(content);
  const at = list.findIndex((m) => m.id === id);
  return at >= 0 ? (list[at + 1] ?? null) : null;
}

/**
 * Whether a mission may be played and, if not, the mission that must be won first. Free building is
 * always open; for the campaign the app's own rule decides (`missionOpen`).
 */
export function lockOf(
  content: Content,
  progress: Progress,
  mission: MissionDef,
): { open: boolean; after: MissionDef | null } {
  if (isFree(mission) || missionOpen(content, progress, mission.id)) return { open: true, after: null };
  const list = inOrder(content);
  return { open: false, after: list[list.indexOf(mission) - 1] ?? null };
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
