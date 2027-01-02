// SPDX-License-Identifier: GPL-3.0-or-later
//
// The parts of the scene that can be tested without a graphics chip: smoke, the sprites that are used
// again from frame to frame, the sizes old drawings are painted at, water climbing a wall, and the ways the
// scene and the marks above it notice that something has changed.
import { Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { CONTENT } from '../../../src/content';
import { putBuilding } from '../../../src/core/commands';
import { QC } from '../../../src/core/constants';
import { createMap } from '../../../src/core/map';
import { newGame } from '../../../src/core/sim';
import { makeBuilding } from '../../../src/core/state';
import { type Building, type BuildingId, Terrain } from '../../../src/core/types';
import { DEVICE } from '../../../src/render/device';
import { CUBIT } from '../../../src/render/land/form';
import { lookOf, PICTURES } from '../../../src/render/pictures';
import { conditionOf } from '../../../src/render/scene';
import { DRAWING_FALL, SHADOW_RIGHT, SHADOW_UP } from '../../../src/render/scene/light';
import { Fingerprint, ghostBuilding, HandPhoto } from '../../../src/render/scene/marks';
import { type Cause, ChipQueue, Pace, type Queue } from '../../../src/render/scene/pace';
import { SpritePool } from '../../../src/render/scene/pool';
import { slant } from '../../../src/render/scene/shadows';
import { type Puff, puffAt } from '../../../src/render/scene/smoke';
import { fittingSize, sizeFor } from '../../../src/render/scene/stand-ins';
import { standsInWater } from '../../../src/render/scene/town';
import {
  DEEP_STEP,
  deepOver,
  noteFlood,
  RISE_MS,
  type Shore,
  stepsOf,
  wetness,
} from '../../../src/render/scene/under';
import { type Dry, WetPictures } from '../../../src/render/scene/wet';
import { roomFor, type StandIn } from '../../../src/render/sprites';
import { TILE } from '../../../src/render/types';

const finished = (type: BuildingId, more: Partial<Building> = {}): Building => ({
  ...makeBuilding(CONTENT, 1, type, 4, 4),
  built: 1,
  ...more,
});

describe('a puff of smoke', () => {
  const at = (age: number, size = 1, own = 0.5, wind = 0.5): Puff =>
    puffAt({ off: 0, up: 0, radius: 0, alpha: 0 }, age, size, own, wind);
  const ages = Array.from({ length: 21 }, (_, i) => i / 20);

  it('rises, spreads and goes with the wind as it grows old', () => {
    for (let i = 1; i < ages.length; i++) {
      const [before, after] = [at(ages[i - 1] as number), at(ages[i] as number)];
      expect(after.up).toBeGreaterThan(before.up);
      expect(after.radius).toBeGreaterThan(before.radius);
    }
    expect(at(1).off).toBeGreaterThan(at(0.5).off);
    expect(at(0.5).off).toBeGreaterThan(at(0).off);
  });

  it('stands up in a calm and lies down in a fresh wind', () => {
    expect(at(1, 1, 0.5, 0).off).toBeCloseTo(0, 1);
    expect(at(1, 1, 0.5, 0).up).toBeGreaterThan(at(1, 1, 0.5, 1).up);
    expect(at(1, 1, 0.5, 1).off).toBeGreaterThan(at(1, 1, 0.5, 0.5).off);
  });

  it('comes out of nothing and thins to nothing, so that none is seen to jump', () => {
    expect(at(0).alpha).toBe(0);
    expect(at(1).alpha).toBe(0);
    for (const age of ages) {
      expect(at(age).alpha).toBeGreaterThanOrEqual(0);
      expect(at(age).alpha).toBeLessThanOrEqual(1);
    }
    for (let i = 2; i < ages.length; i++) {
      expect(at(ages[i] as number).alpha).toBeLessThan(at(ages[i - 1] as number).alpha);
    }
  });

  it('is larger and rises higher over a larger fire', () => {
    expect(at(0.5, 2).up).toBeGreaterThan(at(0.5, 1).up);
    expect(at(0.5, 2).radius).toBeGreaterThan(at(0.5, 1).radius);
  });
});

describe('the sprites of a layer', () => {
  const picture = () => new Texture();

  it('are used again from frame to frame, in the order they are put down', () => {
    const pool = new SpritePool();
    pool.begin();
    const first = pool.put(picture(), 1, 2, 0.5);
    const second = pool.put(picture(), 3, 4, 1);
    pool.end();
    expect(pool.node.children).toEqual([first, second]);
    expect([first.x, first.y, first.scale.x]).toEqual([1, 2, 0.5]);
    pool.begin();
    expect(pool.put(picture(), 5, 6, 1)).toBe(first);
    pool.end();
    expect(pool.count).toBe(1);
  });

  it('come back plain, whatever was done to them before', () => {
    const pool = new SpritePool();
    pool.begin();
    const sprite = pool.put(picture(), 0, 0, 1);
    sprite.alpha = 0.2;
    sprite.skew.set(1, 0);
    sprite.pivot.set(9, 9);
    pool.end();
    pool.begin();
    const again = pool.put(picture(), 0, 0, 1);
    expect(again).toBe(sprite);
    expect([again.alpha, again.skew.x, again.pivot.x]).toEqual([1, 0, 0]);
  });

  it('are hidden when they are not put down again, and let go of their pictures', () => {
    const pool = new SpritePool();
    pool.begin();
    pool.put(picture(), 0, 0, 1);
    const second = pool.put(picture(), 0, 0, 1);
    pool.end();
    pool.begin();
    pool.put(picture(), 0, 0, 1);
    pool.end();
    expect(second.visible).toBe(false);
    expect(second.texture).toBe(Texture.EMPTY);
    pool.begin();
    pool.put(picture(), 0, 0, 1);
    expect(pool.put(picture(), 0, 0, 1)).toBe(second);
    expect(second.visible).toBe(true);
  });
});

describe('the size an old drawing is painted at', () => {
  it('is never much smaller than it is shown, nor needlessly large', () => {
    for (const zoom of [0.4, 0.45, 0.7, 1, 1.6, 2, 2.4]) {
      for (const dpr of [1, 1.5, 2]) {
        const shown = TILE * zoom * dpr;
        const size = sizeFor(shown);
        expect(size).toBeGreaterThanOrEqual(Math.min(128, shown * 0.9));
        expect(size).toBeLessThanOrEqual(Math.max(32, shown * 2));
      }
    }
  });

  it('is cut down for a very large drawing, so that no picture is too big for a phone', () => {
    const room = (right: number, above: number): StandIn => ({
      left: 1,
      above,
      right,
      below: 1,
      paint: () => {},
    });
    expect(fittingSize(room(3, 3), 128)).toBe(128);
    const huge = room(25, 28);
    const size = fittingSize(huge, 128);
    expect(size).toBeLessThan(128);
    const { w, h } = roomFor(huge, size);
    expect(w * h).toBeLessThanOrEqual(4_200_000);
  });
});

describe('water at the walls of a building', () => {
  it('has always been there when the building is first seen', () => {
    const flood = noteFlood(undefined, true, 5000);
    expect(wetness(flood, 5000, false)).toBe(1);
    expect(wetness(noteFlood(undefined, false, 5000), 5000, false)).toBe(0);
  });

  it('climbs and falls within a second', () => {
    const flood = noteFlood(undefined, false, 0);
    noteFlood(flood, true, 1000);
    expect(wetness(flood, 1000, false)).toBe(0);
    expect(wetness(flood, 1000 + RISE_MS / 2, false)).toBeCloseTo(0.5);
    expect(wetness(flood, 1000 + RISE_MS, false)).toBe(1);
    noteFlood(flood, false, 9000);
    expect(wetness(flood, 9000, false)).toBe(1);
    expect(wetness(flood, 9000 + RISE_MS, false)).toBe(0);
  });

  it('turns round where it is when it goes before it has come', () => {
    const flood = noteFlood(undefined, false, 0);
    noteFlood(flood, true, 1000);
    const turned = 1000 + RISE_MS * 0.3;
    const before = wetness(flood, turned, false);
    noteFlood(flood, false, turned);
    expect(wetness(flood, turned, false)).toBeCloseTo(before);
    expect(wetness(flood, turned + RISE_MS * 0.3, false)).toBeCloseTo(0);
  });

  it('is there or gone at once when motion is reduced', () => {
    const flood = noteFlood(undefined, false, 0);
    noteFlood(flood, true, 1000);
    expect(wetness(flood, 1000, true)).toBe(1);
  });

  it('is remembered as deep as it last stood while it goes away', () => {
    const flood = noteFlood(undefined, true, 0, 4);
    expect(flood.deep).toBe(4);
    noteFlood(flood, true, 100, 6);
    expect(flood.deep).toBe(6);
    noteFlood(flood, false, 200, 0);
    expect(flood).toMatchObject({ wet: false, deep: 6 });
  });

  it('is as deep as the river stands over the wet part of the ground on the average', () => {
    const map = createMap(12, 12);
    for (let y = 0; y < 12; y++) map.terrain[y * 12] = Terrain.Water;
    map.elev.fill(12 * QC);
    // The home at 4, 4 is two tiles wide and deep: two of its tiles lie a cubit lower, one a cubit higher.
    map.elev[4 * 12 + 4] = 11 * QC;
    map.elev[4 * 12 + 5] = 11 * QC;
    map.elev[5 * 12 + 5] = 13 * QC;
    const home = finished('house');
    const steps = (cubits: number) => Math.max(1, Math.round((cubits * CUBIT) / DEEP_STEP));
    expect(deepOver(map, home, 14)).toBe(steps((2 + 2 + 2 + 1) / 4));
    // At thirteen cubits the highest tile is dry, and is not counted.
    expect(deepOver(map, home, 13)).toBe(steps((1 + 1 + 1) / 3));
    expect(deepOver(map, home, 5)).toBe(1);
    expect(deepOver(map, home, 24)).toBe(deepOver(map, home, 60));
  });

  it('climbs in steps of a hand, and in fewer where no chip helps to draw them', () => {
    expect(stepsOf(0)).toBe(1);
    expect([1, 2, 3, 4, 5].map((n) => stepsOf(n * DEEP_STEP))).toEqual([1, 2, 3, 4, 5]);
    DEVICE.slow = true;
    expect([1, 2, 3, 4, 5].map((n) => stepsOf(n * DEEP_STEP))).toEqual([2, 2, 4, 4, 6]);
    DEVICE.slow = false;
  });

  it('is counted when it covers more than half of the footprint', () => {
    const map = createMap(12, 12);
    const home = finished('house');
    expect(standsInWater(map, home)).toBe(false);
    map.water[4 * 12 + 4] = 1;
    map.water[4 * 12 + 5] = 1;
    expect(standsInWater(map, home)).toBe(false);
    map.water[5 * 12 + 4] = 1;
    expect(standsInWater(map, home)).toBe(true);
  });
});

describe('the pictures of what stands in water', () => {
  /** A maker that notes what it is asked for; each picture weighs so many bytes. */
  function store(bytes = 1) {
    const made: string[] = [];
    const maker = {
      make: (d: Dry, deep: number, shore: Shore | null) => {
        const texture = new Texture();
        texture.label = `${d.body.label} ${shore ? `on ${shore.name}` : deep.toFixed(2)}`;
        made.push(texture.label);
        return { texture, x: 0, y: 0, shade: null, bytes };
      },
      destroy: vi.fn(),
    };
    const pictures = new WetPictures(maker);
    const get = (name: string, deep: number | Shore): string => {
      const body = new Texture();
      body.label = name;
      return pictures.get(name, deep, () => ({ body }) as unknown as Dry).texture.label ?? '';
    };
    return { made, maker, pictures, get };
  }

  it('are made once for each look and depth', () => {
    const t = store();
    t.pictures.beginFrame();
    expect(t.get('house', 2)).toBe('house 0.08');
    t.pictures.beginFrame();
    expect([t.get('house', 2), t.get('house', 3), t.get('house', 2)]).toEqual([
      'house 0.08',
      'house 0.12',
      'house 0.08',
    ]);
    expect(t.made).toEqual(['house 0.08', 'house 0.12']);
  });

  it('are made once for each shore and level too, and serve again when the river falls', () => {
    const t = store();
    const shore = (name: string) => ({ name }) as unknown as Shore;
    t.pictures.beginFrame();
    expect([t.get('dock', shore('1 at 12')), t.get('dock', shore('1 at 12.5'))]).toEqual([
      'dock on 1 at 12',
      'dock on 1 at 12.5',
    ]);
    t.pictures.beginFrame();
    expect(t.get('dock', shore('1 at 12'))).toBe('dock on 1 at 12');
    expect(t.made).toHaveLength(2);
  });

  it('are not all made in one frame when the river has climbed a step: others stand in until then', () => {
    const t = store();
    const names = Array.from({ length: 8 }, (_, i) => `house${i}`);
    t.pictures.beginFrame();
    // What has never been shown in water is made at once: nothing could stand in for it.
    for (const name of names) expect(t.get(name, 2)).toBe(`${name} 0.08`);
    expect(t.pictures.behind).toBe(false);
    let frames = 0;
    do {
      t.pictures.beginFrame();
      const before = t.made.length;
      const shown = names.map((name) => t.get(name, 3));
      expect(t.made.length - before).toBeLessThanOrEqual(3);
      for (const [i, label] of shown.entries()) expect(label).toMatch(new RegExp(`^house${i} 0\\.(08|12)$`));
      t.pictures.endFrame();
      frames++;
    } while (t.pictures.behind && frames < 20);
    expect(frames).toBe(3);
    expect(names.map((name) => t.get(name, 3))).toEqual(names.map((name) => `${name} 0.12`));
  });

  it('are let go when they take too much room, those first that were not shown for longest', () => {
    const t = store(15 * 1024 * 1024);
    for (const name of ['a', 'b', 'c']) {
      t.pictures.beginFrame();
      t.get(name, 1);
      t.pictures.endFrame();
    }
    expect(t.made.length).toBe(3);
    t.pictures.beginFrame();
    expect([t.get('b', 1), t.get('c', 1)]).toEqual(['b 0.04', 'c 0.04']);
    expect(t.made.length).toBe(3);
    // The first had to go, whatever its depth, and is made again.
    expect(t.get('a', 1)).toBe('a 0.04');
    expect(t.made.length).toBe(4);
    t.pictures.destroy();
    expect(t.maker.destroy).toHaveBeenCalledOnce();
  });
});

describe('the shadow of an old drawing', () => {
  /** Where a point of a sheared picture comes to lie, as Pixi works it out from slant and scale. */
  const lie = (up: number) => {
    const { scaleY, skewX } = slant(1);
    return { right: Math.sin(skewX) * scaleY * -up, down: Math.cos(skewX) * scaleY * -up };
  };

  it('falls from the foot to the right and up the screen, as the shadows of the photographs do', () => {
    // The top of a thing one tile high lies one tile above its foot in the drawing.
    const top = lie(1);
    expect(top.right).toBeCloseTo(SHADOW_RIGHT);
    expect(top.down).toBeCloseTo(-SHADOW_UP);
    expect(DRAWING_FALL.down).toBeGreaterThan(0);
  });

  it('stays at the foot for what lies on the ground', () => {
    expect(Math.hypot(lie(0).right, lie(0).down)).toBe(0);
  });
});

describe('the pace of the map', () => {
  /** A chip that draws one picture after the other and takes `takes` milliseconds for each. */
  class Chip implements Queue {
    now = 0;
    /** The most pictures that ever lay before it at one time. */
    most = 0;
    private readonly ends: number[] = [];

    constructor(private readonly takes: number) {}

    mark(): void {
      this.ends.push(Math.max(this.now, this.ends[this.ends.length - 1] ?? 0) + this.takes);
      this.most = Math.max(this.most, this.ahead);
    }

    get ahead(): number {
      while (this.ends.length > 0 && (this.ends[0] as number) <= this.now) this.ends.shift();
      return this.ends.length;
    }

    forget(): void {
      this.ends.length = 0;
    }
  }

  /**
   * Plays a device for `span` milliseconds at sixty frames a second, on which every frame asks for a picture
   * for the same `cause`. `longest` is the longest time between two of them.
   */
  function play(takes: number, span = 4000, cause: Cause = 'turn') {
    const chip = new Chip(takes);
    const pace = new Pace(chip);
    let painted = 0;
    let last = 0;
    let longest = 0;
    for (; chip.now < span; chip.now += 1000 / 60) {
      if (!pace.due(chip.now, cause)) continue;
      pace.asked(chip.now);
      pace.painted(chip.now);
      painted++;
      longest = Math.max(longest, chip.now - last);
      last = chip.now;
    }
    return { painted: painted / (span / 1000), busy: (painted * takes) / span, most: chip.most, longest };
  }

  it('is about thirty pictures a second where a chip draws them', () => {
    expect(play(8).painted).toBeGreaterThanOrEqual(28);
    expect(play(8).painted).toBeLessThanOrEqual(32);
    expect(play(30).painted).toBeGreaterThanOrEqual(28);
  });

  it('leaves a slow device half of its time, and still moves', () => {
    for (const takes of [60, 100, 140]) {
      const { painted, busy } = play(takes);
      expect(busy).toBeLessThanOrEqual(0.55);
      expect(painted).toBeGreaterThanOrEqual(3);
    }
    // However slow it is: what takes the better part of a second is not begun again as soon as it is done.
    for (const takes of [300, 700]) {
      const { painted, busy } = play(takes, 30_000);
      expect(busy, `${takes} ms`).toBeLessThanOrEqual(0.55);
      expect(painted, `${takes} ms`).toBeGreaterThan(0.6);
    }
  });

  it("follows the player's hand as often as the chip can, and never lets pictures pile up before it", () => {
    // A quick chip has a picture for every frame, and one lies ready while it draws.
    expect(play(8, 4000, 'hand').painted).toBeGreaterThanOrEqual(58);
    expect(play(25, 4000, 'hand').painted).toBeGreaterThanOrEqual(38);
    for (const takes of [8, 25, 60, 200, 1000]) {
      const { most, painted } = play(takes, 20_000, 'hand');
      expect(most, `${takes} ms`).toBeLessThanOrEqual(2);
      if (takes > 45) expect(most, `${takes} ms`).toBe(1);
      if (takes > 17) expect(painted, `${takes} ms`).toBeGreaterThan(0.75 * (1000 / (takes + 17)));
    }
  });

  it('fills an emptied canvas at once, whatever the chip is at', () => {
    const chip = new Chip(400);
    const pace = new Pace(chip);
    pace.painted(0);
    chip.now = 16;
    expect(pace.due(16, 'turn')).toBe(false);
    expect(pace.due(16, 'empty')).toBe(true);
  });

  it('says how long a picture takes, but not of one that had to wait for another', () => {
    const chip = new Chip(20);
    const heard: number[] = [];
    const pace = new Pace(chip, (ms) => heard.push(ms));
    const at = (now: number) => {
      chip.now = now;
      return pace.due(now, 'hand');
    };
    at(0);
    pace.painted(0);
    at(16);
    pace.painted(16);
    at(33);
    // The second is done after 40 ms, 24 of them its own.
    at(50);
    expect(heard).toEqual([33]);
  });

  it('waits once for a chip that never answers, and then no more', () => {
    for (const cause of ['turn', 'hand'] as const) {
      const { painted, longest } = play(Number.POSITIVE_INFINITY, 60_000, cause);
      expect(longest).toBeLessThan(9000);
      // Eight seconds for the first, then ten in every second at the least.
      expect(painted * 60).toBeGreaterThan(450);
    }
  });

  /** A chip that needs 10 ms for a picture and is stuck from `from` on, for so long. */
  const stuck = (from: number, ms: number) => {
    const state = { now: 0, looked: 0, marks: [] as number[] };
    const queue: Queue = {
      mark: () => state.marks.push(state.now),
      get ahead() {
        const { looked, marks } = state;
        // As in a browser: a look tells how things stood at the end of the look before.
        state.looked = state.now;
        const done = (at: number) =>
          looked >= from && looked < from + ms ? at + 10 < from : looked >= at + 10;
        while (marks.length > 0 && done(marks[0] as number)) marks.shift();
        return marks.length;
      },
      forget: () => {
        state.marks.length = 0;
      },
    };
    const pace = new Pace(queue);
    const painted: number[] = [];
    return (until: number, step = 1000 / 60): number[] => {
      for (; state.now < until; state.now += step) {
        if (!pace.due(state.now)) continue;
        pace.asked(state.now);
        pace.painted(state.now);
        painted.push(state.now);
      }
      return painted;
    };
  };

  it('is patient with a chip that has answered before: it is only slow', () => {
    const painted = stuck(1000, 20_000)(40_000);
    const between = painted.filter((at) => at > 1100 && at < 21_000);
    // Given up twice, and not a third time, so nothing piles up before it.
    expect(between.length).toBeLessThanOrEqual(3);
    expect(painted.filter((at) => at > 30_000).length).toBeGreaterThan(250);
  });

  it('does not blame the chip when the page itself was held up', () => {
    const run = stuck(Number.POSITIVE_INFINITY, 0);
    // The first picture, and then no frame for nine seconds: the answer is heard only at the second look.
    expect(run(1, 9000).length).toBe(1);
    // Taken for mute it would get ten a second for good, answered or not.
    const later = run(30_000).filter((at) => at > 15_000);
    expect(later.length).toBeGreaterThan(400);
  });

  it('asks the marks of a WebGL context in their order, and takes them away', () => {
    const done = new Set<object>();
    const gone: unknown[] = [];
    const gl = {
      fenceSync: () => ({}),
      flush: () => {},
      deleteSync: (fence: unknown) => gone.push(fence),
      getSyncParameter: (fence: object) => (done.has(fence) ? 'yes' : 'no'),
      SIGNALED: 'yes',
    };
    const fences: object[] = [];
    vi.spyOn(gl, 'fenceSync').mockImplementation(() => {
      const fence = {};
      fences.push(fence);
      return fence;
    });
    const queue = new ChipQueue(gl as unknown as WebGL2RenderingContext);
    queue.mark();
    queue.mark();
    queue.mark();
    expect(queue.ahead).toBe(3);
    done.add(fences[0] as object).add(fences[1] as object);
    expect(queue.ahead).toBe(1);
    expect(gone).toEqual(fences.slice(0, 2));
    queue.forget();
    expect(queue.ahead).toBe(0);
    expect(gone).toEqual(fences);
  });

  it('does not ask again at every frame when nothing has moved', () => {
    const pace = new Pace({ mark: () => {}, ahead: 0, forget: () => {} });
    expect(pace.due(1000)).toBe(true);
    pace.asked(1000);
    expect(pace.due(1016)).toBe(false);
    expect(pace.due(1034)).toBe(true);
  });
});

describe('noticing a change', () => {
  it('compares a whole row of values with the last one', () => {
    const print = new Fingerprint();
    expect(print.changed(1, 'a', null)).toBe(true);
    expect(print.changed(1, 'a', null)).toBe(false);
    expect(print.changed(1, 'b', null)).toBe(true);
    expect(print.changed(1, 'b')).toBe(true);
    print.forget();
    expect(print.changed(1, 'b')).toBe(true);
  });

  it('sees every state of a building that is shown differently', () => {
    const home = finished('house', { level: 1, active: true });
    const well = finished('well');
    const plain = conditionOf([home, well]);
    expect(conditionOf([{ ...home }, { ...well }])).toBe(plain);
    for (const change of [
      { active: false },
      { paused: true },
      { level: 2 },
      { hp: 40 },
      { built: 0.5 },
      { stage: 3 },
    ] as Partial<Building>[]) {
      expect(conditionOf([{ ...home, ...change }, well]), JSON.stringify(change)).not.toBe(plain);
    }
    expect(conditionOf([home])).not.toBe(plain);
  });
});

describe('the building in hand', () => {
  const { state: s, ctx } = newGame(CONTENT, 'm1', 'standard');

  it('is shown finished and whole, a great work with its last stage', () => {
    const home = ghostBuilding(s, CONTENT, 'house', 3, 4);
    expect([home.x, home.y, home.built, home.hp]).toEqual([3, 4, 1, 100]);
    expect(home.stage).toBeUndefined();
    const stages = CONTENT.monuments.pyramid?.stages.length ?? 0;
    expect(ghostBuilding(s, CONTENT, 'pyramid', 0, 0).stage).toBe(stages - 1);
  });

  it('has the look it will have when it stands', () => {
    for (let k = 0; k < 12; k++) {
      const [x, y] = [4 + (k % 4) * 3, 4 + Math.floor(k / 4) * 3];
      const { variant } = ghostBuilding(s, CONTENT, 'house', x, y);
      expect(putBuilding(s, ctx, 'house', x, y).variant).toBe(variant);
    }
  });

  it('leaves its place empty while its photograph is on the way, and asks for an old drawing only if there is none', async () => {
    const home = lookOf(PICTURES, 'house', { ...finished('house'), level: 1 }, s.map);
    const other = lookOf(PICTURES, 'granary', finished('granary'), s.map);
    const closed: string[] = [];
    const arrive: Record<string, () => void> = {};
    const photo = new HandPhoto(
      (address) =>
        new Promise((give, refuse) => {
          const picture = { close: () => closed.push(address) } as unknown as ImageBitmap;
          arrive[address] = () => (address.startsWith('granary') ? refuse(new Error('lost')) : give(picture));
        }),
    );
    const settle = (): Promise<void> => new Promise((done) => setTimeout(done));
    const address = home?.body.idle as string;
    expect(photo.of('house', home)).toBe('coming');
    expect(photo.of('house', home)).toBe('coming');
    arrive[address]?.();
    await settle();
    expect(photo.of('house', home)).toMatchObject({ name: 'house', files: home });
    // Another building is taken in hand: the house is not shown in its place, and its picture is given back.
    expect(photo.of('granary', other)).toBe('coming');
    expect(closed).toEqual([address]);
    arrive[other?.body.idle as string]?.();
    await settle();
    expect(photo.of('granary', other)).toBeNull();
    expect(photo.of('nothing', null)).toBeNull();
  });
});
