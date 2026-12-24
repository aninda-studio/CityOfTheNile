// SPDX-License-Identifier: GPL-3.0-or-later
//
// A goal as a sentence. The game words its goals with the running count in brackets at the end:
// "Reach 300 people (now 24)", "Keep the settlement going for 5 years (3 so far)". Once the goal is
// reached the count has nothing more to say, and on the end screen it reads oddly, so it is left off.
import type { GoalView } from '../core';
import { t } from './game/text';

/** A bracketed remark at the very end of a sentence. */
const TRAILING_BRACKETS = /\s*\([^()]*\)\s*$/;

/**
 * The goal's sentence; without its count once the goal is reached. Only a sentence that carries a
 * count (`have` among its values) is shortened, so brackets that belong to a name are never cut.
 */
export function goalSentence(goal: GoalView): string {
  const text = t(goal.line.key, goal.line.args);
  const counts = goal.line.args !== undefined && 'have' in goal.line.args;
  return goal.done && counts ? text.replace(TRAILING_BRACKETS, '') : text;
}
