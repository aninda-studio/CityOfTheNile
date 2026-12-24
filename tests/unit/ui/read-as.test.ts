// SPDX-License-Identifier: GPL-3.0-or-later
//
// The interface keeps some words in tables of its own. A mission that shows a thing under another
// name (`readAs`) must be heard there too: the play screen's and the menus' lookups ask the
// mission first, and go back to their usual words when the game is left.
import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { showTextOf, tr } from '../../../src/content/text';
import type { MissionDef } from '../../../src/core';
import { t as playText } from '../../../src/ui/game/text';
import { t as menuText } from '../../../src/ui/menus/text';

function missionOf(id: string): MissionDef {
  const mission = CONTENT.missions.find((m) => m.id === id);
  if (!mission) throw new Error(`no mission ${id}`);
  return mission;
}

afterEach(() => showTextOf(null));

describe("a mission's own names in the interface's tables", () => {
  it('the play screen says "store pit" in mission 1 and "granary" elsewhere', () => {
    const usual = playText('play.reach.granary');
    const hint = playText('play.hint.food1');
    expect(usual.toLowerCase()).toContain('granary');

    showTextOf(missionOf('m1'));
    expect(playText('play.reach.granary')).toBe(tr('mission.m1.as.play.reach.granary'));
    expect(playText('play.reach.granary').toLowerCase()).not.toContain('granary');
    expect(playText('play.hint.food1').toLowerCase()).not.toContain('granary');

    showTextOf(missionOf('m2'));
    expect(playText('play.reach.granary')).toBe(usual);
    expect(playText('play.hint.food1')).toBe(hint);
  });

  it('the menus follow the mission too, and forget it when the game is left', () => {
    const usual = menuText('ui.tip.reserve');
    expect(usual.toLowerCase()).toContain('granary');

    showTextOf(missionOf('m1'));
    expect(menuText('ui.tip.reserve')).toBe(tr('mission.m1.as.ui.tip.reserve'));
    expect(menuText('ui.tip.reserve').toLowerCase()).not.toContain('granary');

    showTextOf(null);
    expect(menuText('ui.tip.reserve')).toBe(usual);
  });

  it('a key the mission does not name keeps the words of the interface', () => {
    expect(playText('play.lens.flood')).toBe('Flood');
    showTextOf(missionOf('m1'));
    expect(playText('play.lens.flood')).toBe('Flood');
  });
});
