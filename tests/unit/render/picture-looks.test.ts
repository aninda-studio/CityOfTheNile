// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which photograph shows a building: the name of its look is put together from its rank, its variant, the
// side the water lies on and its step, exactly as the workshop named the files (see
// docs/design/notes/pictures.md). The rules are tested on a small list made here, and the list that is
// shipped is checked against the rules and against the files in public/art/b/.
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { showDrawingsOf } from '../../../src/art';
import { riseOf } from '../../../src/art/buildings/works-kit';
import { CONTENT } from '../../../src/content';
import { makeBuilding } from '../../../src/core/state';
import {
  type Building,
  type BuildingId,
  Feature,
  type GameState,
  type MapState,
  type MissionDef,
  Terrain,
} from '../../../src/core/types';
import {
  type Drawing,
  filesAll,
  filesNow,
  finishedLooks,
  isBusy,
  type Look,
  lookFiles,
  lookName,
  lookOf,
  lookPartsOf,
  PICTURES,
  type PictureList,
  type PictureState,
  pictureName,
  pictureSet,
  type Side,
  sideOfWater,
  stateOf,
  stepAt,
  stepValue,
} from '../../../src/render/pictures';

afterEach(() => showDrawingsOf(null));

const W = 12;
const H = 10;

/** Dry black land, with whatever a test puts on it. */
function land(): MapState {
  const n = W * H;
  return {
    w: W,
    h: H,
    terrain: new Uint8Array(n).fill(Terrain.Soil),
    feature: new Uint8Array(n),
    water: new Uint8Array(n),
  } as unknown as MapState;
}

function put(map: MapState, what: 'terrain' | 'feature' | 'water', value: number, tiles: [number, number][]) {
  for (const [x, y] of tiles) (map[what] as Uint8Array)[y * W + x] = value;
}

const finished = (type: BuildingId, x = 4, y = 4, more: Partial<Building> = {}): Building => ({
  ...makeBuilding(CONTENT, 1, type, x, y),
  built: 1,
  ...more,
});

const look = (states: PictureState[] = ['idle'], v = 'abcd1234'): Look => ({
  b: Object.fromEntries(states.map((state) => [state, [0, 0, 10, 10]])),
  low: { 'shade-idle': [1, 1, 0, 0, 10, 10] },
  ...(states.some((state) => state !== 'idle' && state !== 'work')
    ? { low2: { 'shade-hurt': [1, 1, 0, 0, 10, 10] } }
    : {}),
  smoke: [],
  v,
});

const drawing = (d: Partial<Drawing>): Drawing => ({
  w: 2,
  h: 2,
  ppt: 128,
  small: 40,
  variants: 1,
  levels: [],
  facings: [],
  steps: [],
  looks: { '': look() },
  ...d,
});

describe('the name of a look', () => {
  const parts = { level: 3, variant: 1, side: 'n' as Side, step: 7 };

  it('is made of the parts the drawing has, in the order of the files', () => {
    expect(lookName(drawing({ levels: [1, 2, 3], variants: 4 }), parts)).toBe('l3v1');
    expect(lookName(drawing({ variants: 4 }), parts)).toBe('v1');
    expect(lookName(drawing({ facings: ['w', 'e', 'n', 's'] }), parts)).toBe('n');
    expect(lookName(drawing({ steps: [0, 1, 2] }), parts)).toBe('s07');
    expect(lookName(drawing({}), parts)).toBe('');
  });
});

describe('the files of a look', () => {
  const list: PictureList = {
    kiln: drawing({ variants: 2, looks: { v0: look(['idle', 'work', 'hurt', 'site0']), v1: look() } }),
    altar: drawing({}),
  };

  it('are named after the drawing and the look, with the mark of their contents', () => {
    const files = lookFiles(list, 'kiln', 'v0');
    expect(files?.body.idle).toBe('kiln-v0.webp?v=abcd1234');
    expect(files?.body.hurt).toBe('kiln-v0-hurt.webp?v=abcd1234');
    expect(files?.low).toBe('kiln-v0-low.webp?v=abcd1234');
    expect(files?.low2).toBe('kiln-v0-low2.webp?v=abcd1234');
    expect(lookFiles(list, 'altar', '')?.body.idle).toBe('altar.webp?v=abcd1234');
    expect(lookFiles(list, 'altar', '')?.low2).toBeNull();
  });

  it('are none for a drawing or a look that has not been photographed', () => {
    expect(lookFiles(list, 'temple', '')).toBeNull();
    expect(lookFiles(list, 'kiln', 'v7')).toBeNull();
  });

  it('are worked out once: the same object each time', () => {
    expect(lookFiles(list, 'kiln', 'v0')).toBe(lookFiles(list, 'kiln', 'v0'));
  });

  it('are fetched only as far as they are needed', () => {
    const files = lookFiles(list, 'kiln', 'v0');
    if (!files) throw new Error('no files');
    expect(filesNow(files, 'idle')).toEqual([files.body.idle, files.body.work, files.low]);
    expect(filesNow(files, 'site0')).toEqual([files.body.site0, files.low2]);
    expect(filesAll(files)).toHaveLength(6);
  });
});

describe('the side the water lies on', () => {
  const all: Side[] = ['w', 'e', 'n', 's'];
  const wharf = { x: 4, y: 4, w: 3, h: 2 };

  it('is the side with the most river or canal against it', () => {
    const map = land();
    put(map, 'terrain', Terrain.Water, [
      [7, 4],
      [7, 5],
    ]);
    expect(sideOfWater(map, wharf, all)).toBe('e');
    put(map, 'feature', Feature.Canal, [
      [4, 3],
      [5, 3],
      [6, 3],
    ]);
    expect(sideOfWater(map, wharf, all)).toBe('n');
  });

  it('is west before east before south before north when they have as much', () => {
    const map = land();
    const ring: [number, number][] = [];
    for (let x = 4; x < 7; x++) ring.push([x, 3], [x, 6]);
    put(map, 'terrain', Terrain.Water, ring);
    expect(sideOfWater(map, wharf, all)).toBe('s');
    put(map, 'terrain', Terrain.Water, [
      [3, 4],
      [3, 5],
      [7, 4],
      [7, 5],
    ]);
    const square = { x: 4, y: 4, w: 2, h: 2 };
    const pond = land();
    put(pond, 'terrain', Terrain.Water, [
      [3, 4],
      [3, 5],
      [6, 4],
      [6, 5],
    ]);
    expect(sideOfWater(pond, square, all)).toBe('w');
    expect(sideOfWater(pond, square, ['e', 's', 'n'])).toBe('e');
  });

  it('is not turned round by flood water, nor by the edge of the map', () => {
    const map = land();
    put(map, 'water', 1, [
      [7, 4],
      [7, 5],
    ]);
    put(map, 'terrain', Terrain.Water, [[3, 4]]);
    expect(sideOfWater(map, wharf, all)).toBe('w');
    expect(sideOfWater(land(), { x: 0, y: 0, w: W, h: H }, all)).toBe('w');
  });
});

describe('the parts of a building’s look', () => {
  const homes = drawing({ levels: [1, 2, 3, 4, 5], variants: 4 });

  it('are its rank and its variant', () => {
    const b = finished('house', 4, 4, { level: 3, variant: 6 });
    expect(lookPartsOf(homes, 'house', b, land())).toMatchObject({ level: 3, variant: 2 });
  });

  it('are the first rank while it is being built', () => {
    const b = finished('house', 4, 4, { level: 3, built: 0.4 });
    expect(lookPartsOf(homes, 'house', b, land()).level).toBe(1);
  });

  it('take a quarry’s variant from the rock under it', () => {
    const quarries = drawing({ variants: 2 });
    const map = land();
    const b = finished('quarry', 4, 4, { variant: 3 });
    expect(lookPartsOf(quarries, 'quarry', b, map).variant).toBe(0);
    put(map, 'feature', Feature.Granite, [[b.x + b.w - 1, b.y + b.h - 1]]);
    expect(lookPartsOf(quarries, 'quarry', b, map).variant).toBe(1);
  });

  it('grow with a date grove, from the first step to the last', () => {
    const grove = drawing({ steps: [0, 0.3, 0.6, 1] });
    const at = (timer: number) =>
      lookPartsOf(grove, 'dateGrove', finished('dateGrove', 4, 4, { timer }), land()).step;
    expect([0, 200, 220, 500, 729, 730, 9999].map(at)).toEqual([0, 0, 1, 2, 2, 3, 3]);
  });

  it('follow the stages of a great work', () => {
    const steps = [0, 0.5, 1, 2, 3, 4];
    const works = drawing({ steps });
    const at = (built: number, stage: number) => {
      const b = finished('mastaba', 1, 1, { built, stage });
      const { at: rise } = riseOf({
        type: 'mastaba',
        w: b.w,
        h: b.h,
        level: 0,
        built: 1,
        stage,
        progress: built,
        hp: 100,
        variant: 0,
        active: false,
        season: 0,
      });
      expect(stepValue(b)).toBe(rise);
      return steps[lookPartsOf(works, 'mastaba', b, land()).step];
    };
    expect(at(0, 0)).toBe(0);
    expect(at(1, 4)).toBe(4);
    // The first stage is 300 of 3000 days of work: half of it is a twentieth of the whole.
    expect(at(0.05, 0)).toBe(0.5);
    expect(at(0.1, 1)).toBe(1);
  });
});

describe('the step that is shown', () => {
  it('is the last one that is not above the present value', () => {
    const steps = [0, 0.25, 0.5, 1];
    expect([0, 0.2, 0.25, 0.6, 0.99, 1, 7].map((v) => stepAt(steps, v))).toEqual([0, 0, 1, 2, 2, 3, 3]);
  });

  it('is the first when all are above it, and forgives rounding', () => {
    expect(stepAt([0.1, 0.5], 0)).toBe(0);
    expect(stepAt([0, 1], 1 - 1e-9)).toBe(1);
  });
});

describe('the condition that is shown', () => {
  const full = look(['idle', 'work', 'hurt', 'site0', 'site1', 'site2', 'site3']);

  it('goes through the four steps of a building site', () => {
    const at = (built: number) => stateOf(finished('granary', 4, 4, { built }), full);
    expect([0, 0.24, 0.25, 0.5, 0.75, 0.99].map(at)).toEqual([
      'site0',
      'site0',
      'site1',
      'site2',
      'site3',
      'site3',
    ]);
    expect(at(1)).toBe('idle');
  });

  it('is damaged below a condition of 60', () => {
    expect(stateOf(finished('granary', 4, 4, { hp: 60 }), full)).toBe('idle');
    expect(stateOf(finished('granary', 4, 4, { hp: 59 }), full)).toBe('hurt');
  });

  it('is whole where the pictures of a state are missing', () => {
    expect(stateOf(finished('granary', 4, 4, { hp: 5 }), look())).toBe('idle');
    expect(stateOf(finished('granary', 4, 4, { built: 0.2 }), look())).toBe('idle');
  });

  it('is busy when people work there today', () => {
    expect(isBusy(finished('granary', 4, 4, { active: true }), 0)).toBe(true);
    expect(isBusy(finished('granary', 4, 4, { active: true, built: 0.5 }), 9)).toBe(false);
    const works = finished('mastaba', 1, 1, { stage: 1, built: 0.3 });
    expect(isBusy(works, 12)).toBe(true);
    expect(isBusy(works, 0)).toBe(false);
    expect(isBusy({ ...works, paused: true }, 12)).toBe(false);
    expect(isBusy({ ...works, built: 1 }, 12)).toBe(false);
  });
});

describe('the drawing that stands for a building', () => {
  const mission = { drawAs: { granary: 'storePit' }, allowed: { buildings: [] } } as unknown as MissionDef;

  it('is its own, unless the mission names another that has been photographed', () => {
    const own: PictureList = { granary: drawing({}) };
    expect(pictureName(own, 'granary', null)).toBe('granary');
    expect(pictureName({ ...own, storePit: drawing({}) }, 'granary', mission)).toBe('storePit');
  });

  it('is what the old drawings show while the stand-in has no picture', () => {
    showDrawingsOf(mission);
    expect(pictureName({ granary: drawing({}) }, 'granary', mission)).toBe('storePit');
  });
});

describe('the pictures ordered before a map is shown', () => {
  const list: PictureList = {
    house: drawing({
      levels: [1, 2],
      variants: 2,
      looks: { l1v0: look(), l1v1: look(), l2v0: look(['idle', 'work', 'hurt']), l2v1: look() },
    }),
    granary: drawing({ looks: { '': look(['idle', 'work', 'hurt', 'site0', 'site1', 'site2', 'site3']) } }),
    dock: drawing({ facings: ['w', 'e'], looks: { w: look(), e: look() } }),
    mastaba: drawing({ steps: [0, 1], looks: { s00: look(), s01: look() } }),
  };
  const state = (buildings: Building[]) => ({ buildings, map: land() }) as unknown as GameState;
  const mission = (buildings: BuildingId[]) => ({ allowed: { buildings } }) as unknown as MissionDef;

  it('are first those of what stands there, as it stands', () => {
    const set = pictureSet(
      list,
      state([finished('house', 4, 4, { level: 2, variant: 0 }), finished('granary', 1, 1, { built: 0.3 })]),
      mission([]),
    );
    expect(set.first.sort()).toEqual([
      'granary-low2.webp?v=abcd1234',
      'granary-site1.webp?v=abcd1234',
      'house-l2v0-low.webp?v=abcd1234',
      'house-l2v0-work.webp?v=abcd1234',
      'house-l2v0.webp?v=abcd1234',
    ]);
    expect(set.later).toContain('house-l2v0-hurt.webp?v=abcd1234');
    expect(set.later).toContain('granary.webp?v=abcd1234');
    expect(set.later.some((address) => set.first.includes(address))).toBe(false);
  });

  it('are then the finished looks of all that the mission offers, of the first rank', () => {
    const set = pictureSet(list, state([]), mission(['house', 'dock', 'mastaba', 'temple']));
    expect(set.first).toEqual([]);
    const bodies = set.later.filter((address) => !address.includes('-low'));
    expect(bodies.sort()).toEqual([
      'dock-e.webp?v=abcd1234',
      'dock-w.webp?v=abcd1234',
      'house-l1v0.webp?v=abcd1234',
      'house-l1v1.webp?v=abcd1234',
      'mastaba-s01.webp?v=abcd1234',
    ]);
  });
});

describe('the list that is shipped', () => {
  const drawings = Object.entries(PICTURES);

  it('has the footprints of the buildings it is for', () => {
    for (const [name, d] of drawings) {
      const def = CONTENT.buildings[name as BuildingId];
      if (def) expect([d.w, d.h], name).toEqual([def.w, def.h]);
    }
  });

  it('names its looks by the rules above', () => {
    for (const [name, d] of drawings) {
      const names = new Set<string>();
      const levels = d.levels.length > 0 ? d.levels : [0];
      const sides = d.facings.length > 0 ? d.facings : (['e'] as const);
      for (const level of levels)
        for (let variant = 0; variant < d.variants; variant++)
          for (const side of sides)
            for (let step = 0; step < Math.max(1, d.steps.length); step++)
              names.add(lookName(d, { level, variant, side, step }));
      for (const tag of Object.keys(d.looks)) expect(names, `${name} ${tag}`).toContain(tag);
    }
  });

  it('has its steps in order, from 0', () => {
    for (const [name, d] of drawings) {
      expect(
        [...d.steps].sort((a, b) => a - b),
        name,
      ).toEqual([...d.steps]);
      if (d.steps.length > 0) expect(d.steps[0], name).toBe(0);
    }
  });

  it('has every file it names', () => {
    for (const [name, d] of drawings) {
      for (const tag of Object.keys(d.looks)) {
        const files = lookFiles(PICTURES, name, tag);
        expect(files, `${name} ${tag}`).not.toBeNull();
        for (const address of files ? filesAll(files) : []) {
          const file = address.replace(/\?.*/, '');
          expect(existsSync(`public/art/b/${file}`), file).toBe(true);
        }
      }
    }
  });

  it('has a shadow for every state that stands alone, and tells what of it goes under in the flood', () => {
    for (const [name, d] of drawings) {
      for (const [tag, l] of Object.entries(d.looks)) {
        const small: Record<string, string[]> = { low: [], low2: [] };
        for (const state of Object.keys(l.b) as PictureState[]) {
          // What is laid over the idle look while the place is busy throws no shadow of its own.
          if (state === 'work') continue;
          const which = `${name} ${tag} ${state}`;
          const cells = small[state === 'idle' ? 'low' : 'low2'] as string[];
          cells.push(`shade-${state}`);
          // By the heights of all that is seen; of a damaged look, and for the mud on a great work, by the strip at its foot.
          if (state === 'hurt') expect(l.front?.hurt, which).toBeUndefined();
          else expect(l.front?.[state], which).toBeDefined();
          if (state === 'hurt' || (state === 'idle' && d.steps.length > 0)) cells.push(`flood-${state}`);
        }
        // Nothing else lies on the small sheets: what nobody asks for only makes the game heavier.
        expect(Object.keys(l.low ?? {}).sort(), `${name} ${tag}`).toEqual((small.low as string[]).sort());
        expect(Object.keys(l.low2 ?? {}).sort(), `${name} ${tag}`).toEqual((small.low2 as string[]).sort());
      }
    }
  });

  it('is found from a building on the map', () => {
    for (const type of ['granary', 'temple'] as const) {
      const files = lookOf(PICTURES, type, finished(type, 1, 1), land());
      expect(files?.body.idle, type).toMatch(new RegExp(`^${type}.*\\.webp\\?v=`));
      expect(finishedLooks(PICTURES, type), type).toContain(files);
    }
  });
});
