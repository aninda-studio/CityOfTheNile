// SPDX-License-Identifier: GPL-3.0-or-later
//
// A goal's sentence: with its running count while the goal is open, without it once it is reached.
import { describe, expect, it } from 'vitest';
import { tr } from '../../../src/content/text';
import type { GoalView } from '../../../src/core';
import { goalSentence } from '../../../src/ui/goals';

function goal(key: string, args: Record<string, string | number> | undefined, done: boolean): GoalView {
  return {
    line: args ? { key, args } : { key },
    done,
    failed: false,
    progress: done ? 1 : 0.2,
    mastery: false,
  };
}

describe('the sentence of a goal', () => {
  const people = { n: 300, have: 24 };

  it('keeps the running count while the goal is open', () => {
    const sentence = goalSentence(goal('goal.population', people, false));
    expect(sentence).toBe(tr('goal.population', people));
    expect(sentence).toContain('24');
  });

  it('leaves the count off once the goal is reached', () => {
    const sentence = goalSentence(goal('goal.population', { n: 300, have: 312 }, true));
    expect(sentence).toContain('300');
    expect(sentence).not.toContain('312');
    expect(sentence).not.toMatch(/[()]/);
    expect(sentence.endsWith(' ')).toBe(false);
  });

  it('cuts nothing from a sentence that carries no count', () => {
    // No `have` among the values: brackets at the end then belong to the sentence itself.
    const key = 'ui.size.title';
    expect(goalSentence(goal(key, undefined, true))).toBe(tr(key));
    expect(goalSentence(goal('a sentence (with a remark)', { n: 1 }, true))).toBe(
      'a sentence (with a remark)',
    );
  });
});
