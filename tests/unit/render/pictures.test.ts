// SPDX-License-Identifier: GPL-3.0-or-later
//
// A mission may draw a building as something else (`MissionDef.drawAs`: the store pit of the first
// villages for the granary). The map keeps finished pictures under a number, and these tests hold
// the numbering to one promise: a stand-in drawing has a number of its own, so its sprite key is
// never the key of the building it stands for, and a picture kept in one mission cannot be shown in
// another.
import { afterEach, describe, expect, it } from 'vitest';
import { drawnAs, otherDrawings, showDrawingsOf } from '../../../src/art';
import { CONTENT } from '../../../src/content';
import type { BuildingId, MissionDef } from '../../../src/core/types';
import { pictureNumber } from '../../../src/render';
import { SPRITE_TYPES_MAX, spriteKey } from '../../../src/render/sprites';

const TYPES = Object.keys(CONTENT.buildings) as BuildingId[];
const typeIndexOf = (type: BuildingId): number => TYPES.indexOf(type);

function missionOf(id: string): MissionDef {
  const mission = CONTENT.missions.find((m) => m.id === id);
  if (!mission) throw new Error(`No mission ${id}`);
  return mission;
}

/** Numbers pictures as one renderer does: one table of stand-ins for as long as it lives. */
function numbering(types = TYPES.length) {
  const standIns = new Map<string, number>();
  let forgotten = 0;
  return {
    standIns,
    forgotten: () => forgotten,
    /** The number of a building's pictures when it is drawn as `name`. */
    of: (name: string, type: BuildingId): number =>
      pictureNumber(name, type, typeIndexOf(type), types, standIns, () => {
        forgotten++;
      }),
    /** The same, asking the art what the mission on screen draws the building as. */
    shown: (type: BuildingId): number =>
      pictureNumber(drawnAs(type), type, typeIndexOf(type), types, standIns, () => {
        forgotten++;
      }),
  };
}

/** The key of a finished, sound, idle building of the first season: only the picture's number varies. */
const keyOf = (picture: number): number => spriteKey(picture, 0, 0, 0, 8, 0, false, 1, 0);

afterEach(() => showDrawingsOf(null));

describe('the number a picture is kept under', () => {
  it('is the type’s own for a building drawn as itself', () => {
    const n = numbering();
    for (const type of TYPES) expect(n.of(type, type), type).toBe(typeIndexOf(type));
    expect(n.standIns.size).toBe(0);
  });

  it('is a number of its own for a stand-in drawing: no building type has it', () => {
    const n = numbering();
    const pit = n.of('storePit', 'granary');
    expect(pit).toBeGreaterThanOrEqual(TYPES.length);
    expect(pit).toBeLessThan(SPRITE_TYPES_MAX);
    for (const type of TYPES) expect(pit, type).not.toBe(typeIndexOf(type));
    expect(keyOf(pit)).not.toBe(keyOf(typeIndexOf('granary')));
  });

  it('stays the same each time it is asked for, and differs from one stand-in to the next', () => {
    const n = numbering();
    const pit = n.of('storePit', 'granary');
    const fishing = n.of('fishingPlace', 'fishery');
    const yard = n.of('meetingGround', 'townCentre');
    expect(new Set([pit, fishing, yard]).size).toBe(3);
    expect(n.of('storePit', 'granary')).toBe(pit);
    expect(n.of('fishingPlace', 'fishery')).toBe(fishing);
    expect(n.of('meetingGround', 'townCentre')).toBe(yard);
    expect(n.forgotten()).toBe(0);
  });

  it('belongs to the drawing, not to the building that shows it', () => {
    // Two buildings drawn with one drawing share its pictures, as two of one type do.
    const n = numbering();
    expect(n.of('storePit', 'storehouse')).toBe(n.of('storePit', 'granary'));
  });

  it('has room for every drawing the art can stand in with, beside every building type', () => {
    expect(TYPES.length + otherDrawings().length).toBeLessThanOrEqual(SPRITE_TYPES_MAX);
    const n = numbering();
    const numbers = otherDrawings().map((name) => n.of(name, 'granary'));
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const number of numbers) expect(number).toBeLessThan(SPRITE_TYPES_MAX);
    expect(n.forgotten()).toBe(0);
  });

  it('forgets every kept picture before it gives a number out twice', () => {
    // A table with room for one stand-in only.
    const n = numbering(SPRITE_TYPES_MAX - 1);
    const first = n.of('storePit', 'granary');
    expect(first).toBe(SPRITE_TYPES_MAX - 1);
    expect(n.forgotten()).toBe(0);
    const second = n.of('fishingPlace', 'fishery');
    // The number is used again, but only after the pictures kept under it were dropped.
    expect(second).toBe(first);
    expect(n.forgotten()).toBe(1);
    expect([...n.standIns.keys()]).toEqual(['fishingPlace']);
  });
});

describe('one mission’s kept pictures in another', () => {
  it('gives mission 1’s stand-ins keys that no later mission asks for', () => {
    const n = numbering();
    const m1 = missionOf('m1');
    showDrawingsOf(m1);
    const early = new Map<BuildingId, number>();
    for (const type of TYPES) early.set(type, keyOf(n.shown(type)));
    const stoodFor = TYPES.filter((type) => drawnAs(type) !== type);
    expect(stoodFor.sort()).toEqual(['fishery', 'granary', 'reedCutter', 'townCentre']);

    for (const mission of CONTENT.missions) {
      if (mission.id === 'm1') continue;
      showDrawingsOf(mission);
      const later = new Set(TYPES.map((type) => keyOf(n.shown(type))));
      for (const type of stoodFor) {
        expect(later.has(early.get(type) ?? -1), `${mission.id}: ${type}`).toBe(false);
      }
    }
  });

  it('shows the building as itself again once the mission is left', () => {
    const n = numbering();
    showDrawingsOf(missionOf('m1'));
    const pit = n.shown('granary');
    const yard = n.shown('townCentre');
    showDrawingsOf(null);
    expect(n.shown('granary')).toBe(typeIndexOf('granary'));
    expect(n.shown('townCentre')).toBe(typeIndexOf('townCentre'));
    // Back in mission 1 the kept pictures are found under the numbers they had.
    showDrawingsOf(missionOf('m1'));
    expect(n.shown('granary')).toBe(pit);
    expect(n.shown('townCentre')).toBe(yard);
  });

  it('keeps every key of a building drawn as itself what it always was', () => {
    const n = numbering();
    const before = TYPES.map((type) => keyOf(n.shown(type)));
    showDrawingsOf(missionOf('m1'));
    for (const type of TYPES) n.shown(type);
    showDrawingsOf(missionOf('m2'));
    expect(TYPES.map((type) => keyOf(n.shown(type)))).toEqual(before);
  });
});
