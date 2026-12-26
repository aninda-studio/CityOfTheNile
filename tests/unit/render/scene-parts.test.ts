// SPDX-License-Identifier: GPL-3.0-or-later
//
// The parts of the scene that can be tested without a graphics chip: smoke, the sprites that are used
// again from frame to frame, the sizes old drawings are painted at, water climbing a wall, and the ways the
// scene and the marks above it notice that something has changed.
import { Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { putBuilding } from '../../../src/core/commands';
import { createMap } from '../../../src/core/map';
import { newGame } from '../../../src/core/sim';
import { makeBuilding } from '../../../src/core/state';
import type { Building, BuildingId } from '../../../src/core/types';
import { lookOf, PICTURES } from '../../../src/render/pictures';
import { conditionOf } from '../../../src/render/scene';
import { DRAWING_FALL, SHADOW_RIGHT, SHADOW_UP } from '../../../src/render/scene/light';
import { Fingerprint, ghostBuilding, HandPhoto } from '../../../src/render/scene/marks';
import { Pace } from '../../../src/render/scene/pace';
import { SpritePool } from '../../../src/render/scene/pool';
import { slant } from '../../../src/render/scene/shadows';
import { type Puff, puffAt } from '../../../src/render/scene/smoke';
import { fittingSize, sizeFor } from '../../../src/render/scene/stand-ins';
import { standsInWater } from '../../../src/render/scene/town';
import { noteFlood, RISE_MS, wetness } from '../../../src/render/scene/wet';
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

describe('the pace of a map at rest', () => {
  /** Plays a device that takes `takes` milliseconds for a picture, for `span` milliseconds at sixty frames a second. */
  function play(takes: number, span = 4000): { painted: number; busy: number } {
    let time = 0;
    let markedAt = 0;
    const pace = new Pace({
      mark: () => {
        markedAt = time;
      },
      reached: () => time - markedAt >= takes,
    });
    let painted = 0;
    for (; time < span; time += 1000 / 60) {
      if (!pace.due(time)) continue;
      pace.asked(time);
      pace.painted(time);
      painted++;
    }
    return { painted: painted / (span / 1000), busy: (painted * takes) / span };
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
  });

  it('does not wait for ever for a chip that does not answer', () => {
    expect(play(Number.POSITIVE_INFINITY, 10_000).painted).toBeGreaterThan(0.3);
  });

  it('does not ask again at every frame when nothing has moved', () => {
    const pace = new Pace({ mark: () => {}, reached: () => true });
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
