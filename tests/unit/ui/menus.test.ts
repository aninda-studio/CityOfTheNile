// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the menus read from the missions: the valleys for free building and their names as sizes,
// the title's own valley, and the words of the bottom bar that the guides rely on.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { TEXT_EN, tr } from '../../../src/content/text';
import type { Content, MissionDef } from '../../../src/core';
import { t } from '../../../src/ui/game/text';
import { campaign, freeValleys, isFree, lockOf, sizeLabel, sizeLine } from '../../../src/ui/menus/missions';
import { makeTitleValley } from '../../../src/ui/menus/valley';

const dev = CONTENT.missions.find((m) => m.id === 'dev') as MissionDef;

/** A sample mission: the development mission under another id, shown to players unless said otherwise. */
function sample(id: string, order: number, more: Partial<MissionDef> = {}): MissionDef {
  return { ...dev, id, order, hidden: false, ...more };
}

const withMissions = (missions: MissionDef[]): Content => ({ ...CONTENT, missions });

const nobody = { won: () => null, get: () => ({ wins: {} }) } as never;

describe('the valleys for free building, as the menus see them', () => {
  it('are none when the content has none, and the campaign is what is left', () => {
    const content = withMissions([dev, sample('a', 2), sample('b', 1)]);
    expect(freeValleys(content)).toEqual([]);
    expect(campaign(content).map((m) => m.id)).toEqual(['b', 'a']);
  });

  it('are in their order, without a hidden one, and never part of the campaign', () => {
    const content = withMissions([
      dev,
      sample('free-large', 103),
      sample('a', 1),
      sample('free-small', 101),
      sample('free-secret', 100, { hidden: true }),
      sample('free-medium', 102),
    ]);
    expect(freeValleys(content).map((m) => m.id)).toEqual(['free-small', 'free-medium', 'free-large']);
    expect(campaign(content).map((m) => m.id)).toEqual(['a']);
    expect(isFree(dev)).toBe(false);
  });

  it('are always open, whatever has been won', () => {
    const content = withMissions([
      dev,
      sample('a', 1),
      sample('b', 2),
      sample('c', 3),
      sample('free-one', 101),
    ]);
    const valley = freeValleys(content)[0];
    expect(lockOf(content, nobody, valley)).toEqual({ open: true, after: null });
  });
});

describe('the name of a valley as a size', () => {
  it("is the valley's own word for its size where the content has one", () => {
    // Any key with a text will do as a text root with a `.size` under it.
    const root = Object.keys(TEXT_EN).find((key) => key.endsWith('.size'));
    if (root)
      expect(sizeLabel(sample('free-x', 101, { text: root.slice(0, -'.size'.length) }))).toBe(tr(root));
  });

  it('is otherwise its title', () => {
    const valley = sample('free-unnamed', 101);
    expect(sizeLabel(valley)).toBe(tr(`${dev.text}.title`));
    expect(sizeLine(valley)).toBeNull();
  });

  it('tells three valleys apart that share one text root', () => {
    const three = ['free-small', 'free-medium', 'free-large'].map((id, i) => sample(id, 101 + i));
    expect(new Set(three.map(sizeLabel)).size).toBe(3);
  });
});

describe("the title's valley", () => {
  it('can be made from the content, whatever missions it holds', () => {
    expect(makeTitleValley(CONTENT)).not.toBeNull();
    const game = makeTitleValley(withMissions([]));
    expect(game).not.toBeNull();
    expect(game?.state.people).toBeGreaterThan(0);
  });
});

describe('the guides and the bottom bar', () => {
  /** The words on the bottom bar's buttons, as the play screen writes them. */
  const labels = new Set(
    [
      ...['housing', 'food', 'water', 'materials', 'crafts', 'storage', 'civic', 'religion', 'works'].map(
        (category) => `play.short.${category}`,
      ),
      'play.bar.tools',
      'play.bar.more',
    ].map((key) => t(key)),
  );

  /** A guide sends the player to the bar with "Open Food": the word after "Open" is a button's label. */
  const NAMED = /\bOpen ([A-Z][a-z]+)/g;

  function stepTexts(mission: MissionDef): string[] {
    return (mission.tutorial ?? []).flatMap((step) =>
      [`${step.id}.text`, step.id].filter((key) => tr(key) !== key).map((key) => tr(key)),
    );
  }

  it('every button a guide names is on the bar under that name', () => {
    const strays: string[] = [];
    for (const mission of CONTENT.missions) {
      for (const text of stepTexts(mission)) {
        for (const [, word] of text.matchAll(NAMED)) {
          if (!labels.has(word)) strays.push(`${mission.id}: "Open ${word}"`);
        }
      }
    }
    expect(strays).toEqual([]);
  });

  it('the bar has the eleven labels the guides were written against', () => {
    expect([...labels].sort()).toEqual(
      [
        'Crafts',
        'Food',
        'Gods',
        'Homes',
        'Materials',
        'More',
        'Stores',
        'Tools',
        'Town',
        'Water',
        'Works',
      ].sort(),
    );
  });
});
