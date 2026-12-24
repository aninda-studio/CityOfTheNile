// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the ground art (ground, ground cover, water). There is no canvas here, so the drawings are
// made on a stand-in context that writes down every command; that is enough to check the drawing
// contract: same input, same picture; nothing drawn where there is nothing to show; sound numbers at
// every tile size and at the map's edges; stillness when motion is reduced. How the pictures look is
// judged on the sheet (dev-ground.html), which also compares pixels for seams.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMap } from '../core/map';
import { Crop, CropStage, Feature, type MapState, Terrain } from '../core/types';
import type { Ctx2D } from './brush';
import { drawGroundCover } from './cover';
import { growthStep } from './cover-fields';
import { canalJoins, joinMask, traceJoins } from './cover-lines';
import { drawGround } from './ground';
import { softCorner, traceAreaEdge, traceAreaTile } from './ground-shape';
import { BANK_TONES, bankTone, dampStep, mix, SLOPE_TONES, SOIL_TONES, soilTone } from './ground-tones';
import { drawWater } from './water';

interface Recorder {
  c: Ctx2D;
  log: string[];
}

function show(value: unknown): string {
  if (typeof value === 'number') return String(Math.round(value * 100) / 100);
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return '[' + value.map(show).join(',') + ']';
  return typeof value;
}

/** A stand-in for a 2D context: every call and every property set is written to `log`. */
function recorder(): Recorder {
  const log: string[] = [];
  const target: Record<string, unknown> = { createPattern: () => ({}) };
  const c = new Proxy(target, {
    get(t, prop) {
      const name = String(prop);
      if (name in t) return t[name];
      return (...args: unknown[]): void => {
        log.push(name + '(' + args.map(show).join(',') + ')');
      };
    },
    set(t, prop, value) {
      t[String(prop)] = value;
      log.push(String(prop) + '=' + show(value));
      return true;
    },
  });
  return { c: c as unknown as Ctx2D, log };
}

function set(map: MapState, x: number, y: number, terrain: number, cubits: number): number {
  const i = y * map.w + x;
  map.terrain[i] = terrain;
  map.elev[i] = cubits * 4;
  map.water[i] = terrain === Terrain.Water ? 1 : 0;
  return i;
}

/** A small valley: river, marsh, black land with a mound, sand, rock with both kinds of stone. */
function valley(): MapState {
  const map = createMap(12, 8);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (x < 2) set(map, x, y, Terrain.Water, 0);
      else if (x === 2) set(map, x, y, Terrain.Marsh, 7);
      else if (x < 8) {
        const i = set(map, x, y, Terrain.Soil, x === 5 && y === 4 ? 20 : 12);
        map.wet[i] = y * 12;
      } else if (x < 10) set(map, x, y, Terrain.Sand, 18 + x);
      else set(map, x, y, Terrain.Rock, 30 + y);
    }
  }
  map.feature[2 * map.w + 10] = Feature.Limestone;
  map.feature[5 * map.w + 11] = Feature.Granite;
  return map;
}

function field(map: MapState, x: number, y: number, crop: number, stage: number, age = 0): void {
  const i = y * map.w + x;
  map.crop[i] = crop;
  map.cropStage[i] = stage;
  map.cropAge[i] = age;
}

/** The valley with fields, a road, a dike with a breach, a canal, plans and a flood over the low ground. */
function farmed(): MapState {
  const map = valley();
  field(map, 3, 1, Crop.Grain, CropStage.Empty);
  field(map, 4, 1, Crop.Grain, CropStage.Sown, 3);
  field(map, 3, 2, Crop.Flax, CropStage.Growing, 60);
  field(map, 4, 2, Crop.Grain, CropStage.Ripe, 110);
  field(map, 6, 1, Crop.Flax, CropStage.Stubble);
  for (let x = 3; x < 10; x++) map.feature[6 * map.w + x] = Feature.Road;
  for (let y = 0; y < 3; y++) {
    map.feature[y * map.w + 7] = Feature.Dike;
    map.dikeHp[y * map.w + 7] = y === 1 ? 0 : 100;
  }
  for (let x = 2; x < 6; x++) map.feature[5 * map.w + x] = Feature.Canal;
  map.plan[5 * map.w + 6] = Feature.Canal;
  map.plan[3 * map.w + 7] = Feature.Dike;
  for (let y = 0; y < map.h; y++) {
    for (let x = 2; x < 5; x++) map.water[y * map.w + x] = 1;
  }
  map.water[5 * map.w + 5] = 1;
  return map;
}

function drawn(fn: (c: Ctx2D) => void): string[] {
  const r = recorder();
  fn(r.c);
  return r.log;
}

const TILES = [14, 16, 24, 32, 48, 64, 96];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ground tones', () => {
  it('mixes two colours from one to the other', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#102030', '#304050', 0.5)).toBe('#203040');
  });

  it('gives wetter soil a darker tone, never out of range', () => {
    expect(soilTone(0)).toBe(0);
    expect(soilTone(100)).toBe(SOIL_TONES.length - 1);
    expect(soilTone(-5)).toBe(0);
    expect(soilTone(180)).toBe(SOIL_TONES.length - 1);
    for (let wet = 0; wet < 100; wet += 10) {
      expect(soilTone(wet + 10)).toBeGreaterThanOrEqual(soilTone(wet));
    }
  });
});

/** How light a colour is, from 0 (black) to 255 (white), as the eye weighs red, green and blue. */
function lightness(hex: string): number {
  const part = (at: number): number => Number.parseInt(hex.slice(at, at + 2), 16);
  return 0.299 * part(1) + 0.587 * part(3) + 0.114 * part(5);
}

/** Flat dry basin, 9 by 9, in which `raise` lifts some tiles to a height in cubits. */
function basin(raise: (x: number, y: number) => number): MapState {
  const map = createMap(9, 9);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) set(map, x, y, Terrain.Soil, raise(x, y) || 12);
  }
  return map;
}

describe('high ground and low ground', () => {
  it('reads dampness on high ground in three steps that only rise', () => {
    expect(dampStep(0)).toBe(0);
    expect(dampStep(100)).toBe(2);
    for (let wet = 0; wet < 100; wet += 5) expect(dampStep(wet + 5)).toBeGreaterThanOrEqual(dampStep(wet));
    for (const wet of [0, 50, 100]) {
      expect(BANK_TONES[bankTone(wet, false)]).toBeDefined();
      expect(BANK_TONES[bankTone(wet, true)]).toBeDefined();
    }
  });

  it('keeps the bank paler than the basin at every dampness, with its fall between the two', () => {
    for (let wet = 0; wet <= 100; wet += 10) {
      const low = lightness(SOIL_TONES[soilTone(wet)] ?? '');
      const fall = lightness(SLOPE_TONES[dampStep(wet)] ?? '');
      const crest = lightness(BANK_TONES[bankTone(wet, false)] ?? '');
      const rise = lightness(BANK_TONES[bankTone(wet, true)] ?? '');
      expect(fall - low).toBeGreaterThan(8);
      expect(crest - fall).toBeGreaterThan(8);
      expect(rise - fall).toBeGreaterThan(8);
    }
    // The two dry tones, which once were the same, are far apart.
    expect(lightness(BANK_TONES[bankTone(0, false)] ?? '')).toBeGreaterThan(
      lightness(SOIL_TONES[0] ?? '') + 30,
    );
    // Even a soaked crest or rise is paler than the basin when the basin has dried right out.
    expect(lightness(BANK_TONES[bankTone(100, false)] ?? '')).toBeGreaterThan(lightness(SOIL_TONES[0] ?? ''));
    expect(lightness(BANK_TONES[bankTone(100, true)] ?? '')).toBeGreaterThan(lightness(SOIL_TONES[0] ?? ''));
  });

  it("paints dry high soil in the bank's own earth, and dry basin without it", () => {
    const dryBank = BANK_TONES[0] ?? '';
    const flat = drawn((c) =>
      drawGround(
        c,
        basin(() => 0),
        0,
        0,
        9,
        9,
        32,
      ),
    );
    const banked = drawn((c) =>
      drawGround(
        c,
        basin((x) => (x < 3 ? 18 : x < 5 ? 16 : 0)),
        0,
        0,
        9,
        9,
        32,
      ),
    );
    expect(flat).not.toContain('fillStyle=' + dryBank);
    expect(banked).toContain('fillStyle=' + dryBank);
    expect(banked).toContain('fillStyle=' + (SLOPE_TONES[0] ?? ''));
    expect(banked.length).toBeGreaterThan(flat.length);
  });

  it('draws a rise as round ground, not as a square of tiles', () => {
    const rise = (x: number, y: number): number => (x >= 3 && x <= 5 && y >= 3 && y <= 5 ? 20 : 0);
    const log = drawn((c) => drawGround(c, basin(rise), 0, 0, 9, 9, 32));
    // Each of its four corner tiles is a quarter disc a whole tile in radius.
    const quarter = log.filter((line) => /^ellipse\([\d.]+,[\d.]+,32,32,0,/.test(line));
    expect(quarter.length).toBeGreaterThanOrEqual(4);
    expect(log.join(' ')).not.toMatch(/NaN|Infinity|undefined/);
  });
});

describe('rounded areas', () => {
  it('finds the free corners of a block, and none on its sides or on a staircase', () => {
    const block = (x: number, y: number): boolean => x >= 2 && x <= 4 && y >= 2 && y <= 4;
    expect(softCorner(block, 2, 2)).toBe(0);
    expect(softCorner(block, 4, 2)).toBe(1);
    expect(softCorner(block, 4, 4)).toBe(2);
    expect(softCorner(block, 2, 4)).toBe(3);
    expect(softCorner(block, 3, 2)).toBe(-1);
    expect(softCorner(block, 3, 3)).toBe(-1);
    // A staircase running down to the south-east: its steps keep the small radius.
    const stairs = (x: number, y: number): boolean => x <= y;
    expect(softCorner(stairs, 3, 3)).toBe(-1);
  });

  it('draws a tile in the middle of an area as a plain square', () => {
    const log = drawn((c) => traceAreaTile(c, () => true, 3, 3, 0, 0, 32, 32));
    expect(log).toEqual(['rect(0,0,32,32)']);
  });

  it('rounds all four corners of a lone tile', () => {
    const lone = (x: number, y: number): boolean => x === 3 && y === 3;
    const log = drawn((c) => traceAreaTile(c, lone, 3, 3, 0, 0, 32, 32));
    expect(log.filter((line) => line.startsWith('arcTo'))).toHaveLength(4);
  });

  it('fills an inside corner only when the area truly wraps around it', () => {
    const wrapped = (x: number, y: number): boolean => !(x === 3 && y === 3);
    expect(drawn((c) => traceAreaTile(c, wrapped, 3, 3, 0, 0, 32, 32)).length).toBeGreaterThan(0);
    // Two tiles that only touch at their corners stay apart: no sliver, no arc between them.
    const diagonal = (x: number, y: number): boolean => (x === 2 && y === 3) || (x === 3 && y === 2);
    expect(drawn((c) => traceAreaTile(c, diagonal, 3, 3, 0, 0, 32, 32))).toEqual([]);
    expect(drawn((c) => traceAreaEdge(c, diagonal, 3, 3, 0, 0, 32, 32))).toEqual([]);
  });
});

describe('lines from tile to tile', () => {
  it('reports the sides across which a line continues', () => {
    const joins = (x: number, y: number): boolean => (x === 1 && y === 0) || (x === 0 && y === 1);
    expect(joinMask(joins, 1, 1)).toBe(1 | 8);
    expect(joinMask(joins, 5, 5)).toBe(0);
  });

  it('joins a canal to other canals and to the river, not to dry land', () => {
    const map = valley();
    map.feature[3 * map.w + 3] = Feature.Canal;
    const joins = canalJoins(map);
    expect(joins(1, 3)).toBe(true);
    expect(joins(3, 3)).toBe(true);
    expect(joins(4, 3)).toBe(false);
    expect(joins(-1, 3)).toBe(false);
  });

  it('leaves a gap in the middle of a breached piece', () => {
    const whole = drawn((c) => traceJoins(c, 10, 0, 0, 0, 0, 100, 0)).join(' ');
    const broken = drawn((c) => traceJoins(c, 10, 0, 0, 0, 0, 100, 0, 0.1)).join(' ');
    expect(whole).toContain('lineTo(50,50)');
    expect(broken).not.toContain('lineTo(50,50)');
  });
});

describe('drawGround', () => {
  it('gives the same picture for the same input', () => {
    const map = valley();
    const once = drawn((c) => drawGround(c, map, 0, 0, map.w, map.h, 32));
    expect(once.length).toBeGreaterThan(100);
    expect(drawn((c) => drawGround(c, map, 0, 0, map.w, map.h, 32))).toEqual(once);
  });

  it('clips to its region before it paints', () => {
    const log = drawn((c) => drawGround(c, valley(), 4, 2, 4, 3, 32));
    expect(log.slice(0, 4)).toEqual(['save()', 'beginPath()', 'rect(0,0,128,96)', 'clip()']);
    expect(log[log.length - 1]).toBe('restore()');
  });

  it('draws sound numbers at every tile size, also across the edge of the map', () => {
    const map = valley();
    for (const tile of TILES) {
      const log = drawn((c) => drawGround(c, map, -3, -2, map.w + 6, map.h + 5, tile)).join(' ');
      expect(log).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe('drawGroundCover', () => {
  it('paints nothing on untouched ground', () => {
    const map = valley();
    const log = drawn((c) => drawGroundCover(c, map, 0, 0, map.w, map.h, 32, 100));
    expect(log.filter((line) => /^(fill|stroke|fillRect)\(/.test(line))).toEqual([]);
  });

  it('gives the same picture for the same input, whatever the day', () => {
    const map = farmed();
    const once = drawn((c) => drawGroundCover(c, map, 0, 0, map.w, map.h, 32, 10));
    expect(once.length).toBeGreaterThan(100);
    expect(drawn((c) => drawGroundCover(c, map, 0, 0, map.w, map.h, 32, 300))).toEqual(once);
  });

  it('shows every state of a field differently', () => {
    const looks = new Set<string>();
    const add = (stage: number, age: number, wet: number, crop: number): void => {
      const map = valley();
      field(map, 4, 3, crop, stage, age);
      map.wet[3 * map.w + 4] = wet;
      looks.add(drawn((c) => drawGroundCover(c, map, 0, 0, map.w, map.h, 32, 0)).join(' '));
    };
    add(CropStage.Empty, 0, 20, Crop.Grain);
    add(CropStage.Empty, 0, 80, Crop.Grain);
    add(CropStage.Sown, 2, 80, Crop.Grain);
    for (const age of [12, 40, 65, 95]) add(CropStage.Growing, age, 60, Crop.Grain);
    add(CropStage.Ripe, 110, 40, Crop.Grain);
    add(CropStage.Stubble, 0, 20, Crop.Grain);
    add(CropStage.Growing, 65, 60, Crop.Flax);
    add(CropStage.Ripe, 110, 40, Crop.Flax);
    expect(looks.size).toBe(11);
  });

  it('counts growth in four steps from sprouting to nearly ripe', () => {
    expect(growthStep(0)).toBe(0);
    expect(growthStep(10)).toBe(0);
    expect(growthStep(104)).toBe(3);
    expect(growthStep(255)).toBe(3);
    for (let age = 10; age < 105; age++) expect(growthStep(age + 1)).toBeGreaterThanOrEqual(growthStep(age));
  });

  it('shows a breached dike differently from a sound one, and a plan differently from both', () => {
    const look = (hp: number, plan: number): string => {
      const map = valley();
      for (let x = 3; x < 7; x++) {
        map.feature[2 * map.w + x] = plan ? Feature.None : Feature.Dike;
        map.plan[2 * map.w + x] = plan;
        map.dikeHp[2 * map.w + x] = 100;
      }
      map.dikeHp[2 * map.w + 5] = hp;
      return drawn((c) => drawGroundCover(c, map, 0, 0, map.w, map.h, 32, 0)).join(' ');
    };
    const sound = look(100, 0);
    expect(look(0, 0)).not.toBe(sound);
    expect(look(100, Feature.Dike)).not.toBe(sound);
    expect(look(100, Feature.Dike)).not.toBe(look(100, Feature.Canal));
  });

  it('draws sound numbers at every tile size, also across the edge of the map', () => {
    const map = farmed();
    for (const tile of TILES) {
      const log = drawn((c) => drawGroundCover(c, map, -2, -2, map.w + 4, map.h + 4, tile, 0)).join(' ');
      expect(log).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe('drawWater', () => {
  /** Lets the water layer build its ripple pattern without a browser. */
  function stubCanvas(): void {
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(
          public width: number,
          public height: number,
        ) {}
        getContext(): Ctx2D {
          return recorder().c;
        }
      },
    );
  }

  it('draws nothing where there is no water', () => {
    const map = createMap(8, 8);
    expect(drawn((c) => drawWater(c, map, 0, 0, 8, 8, 32, 0, false))).toEqual([]);
  });

  it('paints the flood, and paints it the same way twice', () => {
    const map = farmed();
    const once = drawn((c) => drawWater(c, map, 0, 0, map.w, map.h, 32, 250, false));
    expect(once).toContain('fill()');
    expect(drawn((c) => drawWater(c, map, 0, 0, map.w, map.h, 32, 250, false))).toEqual(once);
  });

  it('follows the water when it changes', () => {
    const map = farmed();
    const before = drawn((c) => drawWater(c, map, 0, 0, map.w, map.h, 32, 0, false));
    for (let y = 0; y < map.h; y++) map.water[y * map.w + 5] = 1;
    map.waterRev++;
    expect(drawn((c) => drawWater(c, map, 0, 0, map.w, map.h, 32, 0, false))).not.toEqual(before);
  });

  it('moves the ripples with time, and keeps them still when motion is reduced', () => {
    stubCanvas();
    const map = farmed();
    const at = (time: number, still: boolean): string[] =>
      drawn((c) => drawWater(c, map, 0, 0, map.w, map.h, 40, time, still));
    expect(at(0, false).some((line) => line.startsWith('fillRect('))).toBe(true);
    expect(at(500, false)).not.toEqual(at(0, false));
    expect(at(9000, true)).toEqual(at(0, true));
  });

  it('draws sound numbers at every tile size, also across the edge of the map', () => {
    const map = farmed();
    for (const tile of TILES) {
      const log = drawn((c) => drawWater(c, map, -3, -3, map.w + 6, map.h + 6, tile, 1234, false)).join(' ');
      expect(log).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});
