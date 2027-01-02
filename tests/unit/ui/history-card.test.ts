// SPDX-License-Identifier: GPL-3.0-or-later
//
// What a mission's history card says beside the texts themselves: a heading over every note, and at the end each
// work once, first the mission's own, then those of the notes it shows. The card is also read in the briefing,
// before the mission is on screen, so nothing here depends on `readAs`.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { NOTE_WORKS } from '../../../src/content/note-works';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { noteHeading, worksOf } from '../../../src/ui/menus/HistoryCard';

const SHOWN = CONTENT.missions.filter((mission) => !mission.hidden);
const missionOf = (id: string) => {
  const mission = SHOWN.find((m) => m.id === id);
  if (!mission) throw new Error(`No mission ${id}`);
  return mission;
};

describe('the history card: the works at its end', () => {
  const listed = new Set(SOURCES.flatMap((group) => group.works));

  it.each(SHOWN)("$id: the mission's own first, then those of its notes, each once", (mission) => {
    const works = worksOf(mission, mission.historyCards);
    const own = MISSION_SOURCES[mission.id];
    expect(works.slice(0, own.length)).toEqual([...own]);
    expect(new Set(works).size).toBe(works.length);
    for (const work of works) expect(listed.has(work), work).toBe(true);
    for (const key of mission.historyCards) {
      expect(NOTE_WORKS[key]?.length, key).toBeGreaterThan(0);
      for (const work of NOTE_WORKS[key]) expect(works, key).toContain(work);
    }
  });

  it('names no work of a note that the card does not show', () => {
    const mission = missionOf('m2');
    expect(worksOf(mission, [])).toEqual([...MISSION_SOURCES.m2]);
    expect(worksOf(mission, ['b.market.h']).length).toBeGreaterThan(MISSION_SOURCES.m2.length);
  });
});

describe('the history card: the heading over a note', () => {
  it.each(SHOWN)('$id: every note has one, and it begins with a capital letter', (mission) => {
    for (const key of mission.historyCards) expect(noteHeading(key), key).toMatch(/^\p{Lu}/u);
  });

  it('is the name of the thing, the one the mission gives it if it has one', () => {
    expect(noteHeading('b.market.h')).toBe(TEXT_EN['b.market']);
    // Goods are named in small letters, for the middle of a sentence.
    expect(TEXT_EN['good.granite']).toBe('granite');
    expect(noteHeading('good.granite.h')).toBe('Granite');
    expect(noteHeading('mission.m1.as.b.granary.h')).toBe('Store pit');
    expect(noteHeading('mission.m8.as.b.greatTemple.h')).toBe('Temple of Amun');
    // Mission 2 has a note of its own on the bakery, but no name of its own for it.
    expect(noteHeading('mission.m2.as.b.bakery.h')).toBe(TEXT_EN['b.bakery']);
    expect(noteHeading('mission.m2.as.disc.pottersWheel.h')).toBe('The turning stand');
    expect(noteHeading('mission.m2.as.b.nothing.h')).toBeNull();
  });
});
