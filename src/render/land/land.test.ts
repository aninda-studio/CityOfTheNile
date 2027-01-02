// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the parts of the land layer that work without a graphics chip: what is packed for the
// shaders, what has to be painted again, and how the water's level moves.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../content';
import { K, QC } from '../../core/constants';
import { floodSills, riverLevel, updateFlood } from '../../core/flood';
import { plotsOf } from '../../core/plots';
import { newGame } from '../../core/sim';
import { Crop, CropStage, Feature, type MapState, Terrain } from '../../core/types';
import { type Block, Blocks } from './blocks';
import { bankBetween, Cells, Field, FLAX, fieldState, growthOf } from './cells';
import { CLOUD_SIZE, makeCloud } from './cloud';
import { cliffAt, dryBeds, regionOf, roundedLeast } from './desert';
import { FORM_SCALE, formOf } from './form';
import { handedOver, worthPainting } from './ground-store';
import { FILE_HEIGHT, GROUNDS, groundConstants, joinHeight, LAYERS, PICTURE, plainLayer } from './grounds';
import { BLOCK, LINE_REACH, LINE_SCALE, Line, Lines } from './lines';
import { chance, noise, noiseField, spread, toHalf } from './numbers';
import { chooseQuality, hopeless, middle, QUALITIES, qualityOn, stepsIn } from './pace';
import { type Rect, Ring } from './ring';
import { algaeOf, bakedOf, Floor, RiverGauge, siltOf } from './tide';

/** A plain valley: a river down the middle columns, soil beside it, sand at the edges. */
function valley(w = 20, h = 12): MapState {
  const { state } = newGame(CONTENT, 'm1', 'standard');
  const n = w * h;
  const map: MapState = {
    ...state.map,
    w,
    h,
    terrain: new Uint8Array(n).fill(Terrain.Soil),
    elev: new Uint8Array(n).fill(12 * QC),
    wet: new Uint8Array(n).fill(40),
    water: new Uint8Array(n),
    floodDays: new Uint16Array(n),
    feature: new Uint8Array(n),
    plan: new Uint8Array(n),
    planWork: new Uint16Array(n),
    dikeHp: new Uint8Array(n),
    crop: new Uint8Array(n),
    cropStage: new Uint8Array(n),
    cropAge: new Uint8Array(n),
    cropYield: new Uint8Array(n),
    bld: new Uint16Array(n),
    rev: 1,
  } as unknown as MapState;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x >= 8 && x < 11) {
        map.terrain[i] = Terrain.Water;
        map.elev[i] = 0;
      } else if (x < 3) {
        map.terrain[i] = Terrain.Sand;
        map.elev[i] = 20 * QC;
      }
    }
  }
  return map;
}

const at = (map: MapState, x: number, y: number): number => y * map.w + x;
/** A half-precision number as an ordinary one. */
const fromHalf = (v: number): number => {
  const size = (v & 0x7c00) >> 10;
  const part = v & 0x3ff;
  const value = size === 0 ? part * 2 ** -24 : (1 + part / 1024) * 2 ** (size - 15);
  return v & 0x8000 ? -value : value;
};
const whole = (map: MapState): Block => ({ x0: 0, y0: 0, x1: map.w, y1: map.h });
const listed = (blocks: Blocks): Block[] => {
  const all: Block[] = [];
  blocks.forEach((b) => {
    all.push({ ...b });
  });
  return all;
};

describe('numbers', () => {
  it('gives the same chance for the same place, between 0 and 1', () => {
    expect(chance(3, 4, 5)).toBe(chance(3, 4, 5));
    expect(chance(3, 4, 5)).not.toBe(chance(4, 3, 5));
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const v = chance(i, i * 7, 1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 2000).toBeCloseTo(0.5, 1);
  });

  it('makes noise that joins up where it is asked to repeat', () => {
    for (const y of [0.3, 2.7, 5.1])
      expect(noise(0.2, y, 9, 3, 0.5, 8)).toBeCloseTo(noise(8.2, y, 9, 3, 0.5, 8), 9);
  });

  it('fills a whole field with the same noise as one point after another', () => {
    const [W, H] = [60, 44];
    const most = (how: Parameters<typeof noiseField>[2]): number => {
      const field = noiseField(W, H, how);
      const { wide, high, seed, octaves, gain, east = 0 } = how;
      let off = 0;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const one = noise((x + 0.5) * wide + east, (y + 0.5) * high, seed, octaves, gain);
          off = Math.max(off, Math.abs((field[y * W + x] as number) - one));
        }
      return off;
    };
    expect(most({ wide: 1 / 12, high: 1 / 12, seed: 11, octaves: 3 })).toBeLessThan(1e-6);
    expect(most({ wide: 1 / 22, high: 1 / 14, seed: 23, octaves: 2, east: 7 })).toBeLessThan(1e-6);
    expect(most({ wide: 1 / 26, high: 1 / 17, seed: 43, octaves: 4, gain: 0.6 })).toBeLessThan(1e-6);
  });

  it('spreads equal tiles into an even field, and a step into a slope', () => {
    const even = spread(new Float32Array(12).fill(3), 4, 3, 4);
    expect(Math.max(...even)).toBeCloseTo(3, 5);
    expect(Math.min(...even)).toBeCloseTo(3, 5);
    const step = spread([0, 0, 0, 1, 1, 1], 6, 1, 4);
    for (let i = 1; i < 24; i++)
      expect(step[i] as number).toBeGreaterThanOrEqual((step[i - 1] as number) - 1e-6);
    expect(step[11] as number).toBeLessThan(0.5);
    expect(step[12] as number).toBeGreaterThan(0.5);
  });

  it('writes half-precision numbers as the chip reads them', () => {
    expect(toHalf(0)).toBe(0);
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-2)).toBe(0xc000);
    expect(toHalf(0.5)).toBe(0x3800);
    expect(toHalf(65504)).toBe(0x7bff);
    expect(toHalf(1e9)).toBe(0x7bff);
  });
});

describe('the form of the land', () => {
  const map = valley();
  const form = formOf(map);
  const sample = (x: number, y: number): number =>
    Math.floor(y * FORM_SCALE) * form.w + Math.floor(x * FORM_SCALE);

  it('knows sand from soil, and how far out in the river a point lies', () => {
    expect(form.w).toBe(map.w * FORM_SCALE);
    expect(form.kinds[sample(1, 6) * 4 + 2] as number).toBeGreaterThan(230);
    expect(form.kinds[sample(6, 6) * 4 + 2] as number).toBeLessThan(25);
    const sign = (x: number): boolean => ((form.relief[sample(x, 6) * 4 + 3] as number) & 0x8000) === 0;
    expect(sign(9.5)).toBe(true);
    expect(sign(5.5)).toBe(false);
    expect(sign(13.5)).toBe(false);
  });

  it('puts the shore where the tiles of the river begin', () => {
    // Distances are half-precision numbers; near zero their size grows with the number itself.
    const size = (x: number): number => (form.relief[sample(x, 6) * 4 + 3] as number) & 0x7fff;
    expect(size(8.05)).toBeLessThan(size(7.3));
    expect(size(8.05)).toBeLessThan(size(8.9));
  });
});

describe('the desert beside the black land', () => {
  const known = new Map<string, ReturnType<typeof newGame>['state']['map']>();
  const mapOf = (mission: string): MapState => {
    const kept = known.get(mission) ?? newGame(CONTENT, mission, 'standard').state.map;
    known.set(mission, kept);
    return kept;
  };
  const isDry = (map: MapState, x: number, y: number): boolean => {
    const terrain = map.terrain[clampTo(y, map.h) * map.w + clampTo(x, map.w)];
    return terrain === Terrain.Sand || terrain === Terrain.Rock;
  };
  const clampTo = (v: number, n: number): number => Math.max(0, Math.min(n - 1, v));
  /** The share of desert at the middle of a tile, 0 to 1. */
  const shareAt = (form: ReturnType<typeof formOf>, x: number, y: number): number => {
    const i = Math.floor((y + 0.5) * FORM_SCALE) * form.w + Math.floor((x + 0.5) * FORM_SCALE);
    return ((form.kinds[i * 4 + 2] as number) + (form.kinds[i * 4 + 3] as number)) / 255;
  };

  it.each(['m1', 'm5', 'm8'])('%s: its edge winds to and fro, but by less than a tile', (mission) => {
    const map = mapOf(mission);
    const form = formOf(map);
    let bent = 0;
    let along = 0;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const dry = isDry(map, x, y);
        let same = true;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) same &&= isDry(map, x + dx, y + dy) === dry;
        const share = shareAt(form, x, y);
        if (same && dry) expect(share, `desert at ${x},${y}`).toBeGreaterThan(0.5);
        else if (same) expect(share, `black land at ${x},${y}`).toBeLessThan(0.5);
        else {
          along++;
          if (share > 0.5 !== dry) bent++;
        }
      }
    }
    // In good part of the tiles along the edge the picture shows the other kind of ground at the middle of the tile.
    expect(bent / along).toBeGreaterThan(0.08);
    expect(bent / along).toBeLessThan(0.4);
  });

  it('climbs a cliff in steps: broken stone, a wall, a ledge, a wall, and a slope to the flat top', () => {
    expect(cliffAt(-0.5)).toBe(0);
    expect(cliffAt(3.5)).toBeCloseTo(1, 6);
    const climb = (from: number, to: number): number => (cliffAt(to) - cliffAt(from)) / (to - from);
    for (let d = -0.5; d < 3.5; d += 0.1) expect(climb(d, d + 0.1)).toBeGreaterThanOrEqual(0);
    const [cone, wall, ledge, second, last] = [
      climb(-0.2, 0.7),
      climb(0.85, 1.05),
      climb(1.2, 1.85),
      climb(2, 2.15),
      climb(2.3, 3.3),
    ];
    expect(wall).toBeGreaterThan(cone * 3);
    expect(ledge).toBeLessThan(cone);
    expect(second).toBeGreaterThan(ledge * 5);
    expect(last).toBeLessThan(second / 4);
  });

  it.each(['m5', 'm8'])(
    '%s: dry valleys come down through the cliffs, the same ones every time',
    (mission) => {
      const map = mapOf(mission);
      const [W, H] = [map.w * FORM_SCALE, map.h * FORM_SCALE];
      const beds = dryBeds(map, W, H, FORM_SCALE);
      expect(dryBeds(map, W, H, FORM_SCALE)).toEqual(beds);
      let sand = 0;
      let rock = 0;
      let field = 0;
      for (let i = 0; i < beds.length; i++) {
        if ((beds[i] as number) <= 0) continue;
        const x = Math.floor((i % W) / FORM_SCALE);
        const y = Math.floor(i / W / FORM_SCALE);
        const terrain = map.terrain[y * map.w + x];
        if (terrain === Terrain.Rock) rock++;
        else if (terrain === Terrain.Sand) sand++;
        else field++;
      }
      const tile = FORM_SCALE * FORM_SCALE;
      expect(rock / tile).toBeGreaterThan(10);
      expect(sand / tile).toBeGreaterThan(rock / tile);
      // They spread their gravel at the edge of the fields and go no farther.
      expect(field).toBeLessThan(sand * 0.25);
      // Where one comes through, the plateau is open.
      const form = formOf(map);
      for (let i = 0; i < beds.length; i++)
        if ((beds[i] as number) > 0.45) expect(form.kinds[i * 4 + 3] as number).toBeLessThan(110);
    },
  );

  it('rounds the corner between two distances and is else the smaller of them', () => {
    expect(roundedLeast(1, 5, 1)).toBe(1);
    expect(roundedLeast(5, 1, 1)).toBe(1);
    expect(roundedLeast(2, 2, 1)).toBeCloseTo(1.75, 6);
  });

  it('is of the stone of its place, and sand blows in earnest only from the end of the old kingdom', () => {
    for (const mission of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', undefined]) {
      const { rock, drift } = regionOf(mission);
      const [r, g, b] = rock;
      // Never orange or red, never white.
      expect(r / b, `${mission}`).toBeLessThan(1.45);
      expect(Math.max(r, g, b), `${mission}`).toBeLessThan(1.15);
      expect(drift > 0.5, `${mission}`).toBe(mission === 'm6' || mission === 'm7');
    }
    // Giza is the greyest of all.
    expect(regionOf('m5').rock[2]).toBeGreaterThan(regionOf('m8').rock[2]);
  });
});

describe('a rise in the basin', () => {
  it('is a long low back and no box, while the river keeps its own steep bank', () => {
    const map = valley(40, 24);
    for (let y = 10; y < 13; y++) for (let x = 26; x < 29; x++) map.elev[at(map, x, y)] = 20 * QC;
    for (let y = 0; y < 24; y++) map.elev[at(map, 11, y)] = 17 * QC;
    const form = formOf(map);
    const slopeAt = (x: number, y: number): number => {
      const o = (Math.floor(y * FORM_SCALE) * form.w + Math.floor(x * FORM_SCALE)) * 4;
      return Math.hypot(fromHalf(form.relief[o + 1] as number), fromHalf(form.relief[o + 2] as number));
    };
    let steepest = 0;
    for (let y = 6; y < 17; y += 0.25)
      for (let x = 22; x < 33; x += 0.25) steepest = Math.max(steepest, slopeAt(x, y));
    // Eight cubits up in one tile are a slope of 0.9: here it takes several.
    expect(steepest).toBeLessThan(0.36);
    let bank = 0;
    for (let x = 11; x < 14; x += 0.25) bank = Math.max(bank, slopeAt(x, 20));
    expect(bank).toBeGreaterThan(0.3);
  });
});

describe('what is packed for each tile', () => {
  it('tells dry from ready ground, and grain from flax', () => {
    const map = valley();
    const i = at(map, 5, 5);
    expect(fieldState(map, i)).toBe(Field.None);
    map.crop[i] = Crop.Grain;
    map.wet[i] = K.sowMoisture - 1;
    expect(fieldState(map, i)).toBe(Field.Dry);
    map.wet[i] = K.sowMoisture;
    expect(fieldState(map, i)).toBe(Field.Ready);
    map.crop[i] = Crop.Flax;
    map.cropStage[i] = CropStage.Growing;
    expect(fieldState(map, i)).toBe(Field.Growing + FLAX);
    map.cropAge[i] = K.flaxDays;
    expect(growthOf(map, i)).toBe(255);
    map.crop[i] = Crop.Grain;
    expect(growthOf(map, i)).toBeLessThan(220);
    map.cropAge[i] = K.growDays;
    expect(growthOf(map, i)).toBe(255);
    map.cropAge[i] = 0;
    expect(growthOf(map, i)).toBe(0);
  });

  it('runs a bank round a field and between plots, whatever stands on them', () => {
    const map = valley();
    const { of } = plotsOf(map, 'm5');
    map.crop.fill(Crop.Grain);
    map.crop.fill(Crop.None, 0, map.w * 3);
    // Two neighbours in one plot, and two in different ones.
    const same = (i: number): boolean => i % map.w < map.w - 1 && of[i] === of[i + 1];
    const inside = [...of.keys()].find((i) => i > map.w * 4 && same(i) && same(i + 1)) as number;
    const between = [...of.keys()].find((i) => i > map.w * 4 && i % map.w < map.w - 1 && !same(i)) as number;
    const bank = (i: number, south = false): boolean => {
      const states = Uint8Array.from(map.crop, (_, k) => fieldState(map, k));
      return bankBetween(states, of, map.w, i, south);
    };
    expect(bank(inside)).toBe(false);
    expect(bank(between)).toBe(true);
    // The reapers have cut one tile and not the next, or flax was sown beside grain: no bank grows from nowhere.
    map.cropStage[inside] = CropStage.Ripe;
    expect(bank(inside)).toBe(false);
    map.crop[inside] = Crop.Flax;
    expect(bank(inside)).toBe(false);
    expect(bank(map.w * 2 + 4, true)).toBe(true);
    expect(bank(map.w + 4, true)).toBe(false);
  });

  it('closes every plot: a bank that is met can be followed all the way round', () => {
    const map = valley();
    const plots = plotsOf(map, 'm5');
    map.crop.fill(Crop.Grain);
    const cells = new Cells(map.w, map.h, plots);
    cells.pack(map, whole(map), 200);
    const banks = (i: number): number => (cells.tiles[i * 4 + 1] as number) >> 4;
    for (let i = 0; i < plots.of.length; i++) {
      const x = i % map.w;
      const beyond = (dx: number, dy: number): boolean => {
        const j = i + dx + dy * map.w;
        return x + dx < 0 || x + dx >= map.w || j < 0 || j >= plots.of.length || plots.of[j] !== plots.of[i];
      };
      const wanted =
        (beyond(0, -1) ? 1 : 0) | (beyond(1, 0) ? 2 : 0) | (beyond(0, 1) ? 4 : 0) | (beyond(-1, 0) ? 8 : 0);
      expect(banks(i)).toBe(wanted);
    }
  });

  it('names only the tiles that have changed', () => {
    const map = valley();
    const cells = new Cells(map.w, map.h, plotsOf(map, 'm5'));
    cells.pack(map, whole(map), 200);
    cells.pack(map, whole(map), 200);
    expect(cells.changed).toBe(false);
    expect(cells.struck).toHaveLength(0);
    expect(cells.soilChanged).toBe(false);
    map.crop[at(map, 13, 4)] = Crop.Grain;
    cells.pack(map, whole(map), 200);
    const [block] = listed(cells.struck);
    expect(cells.struck).toHaveLength(1);
    expect(block?.x0).toBeLessThanOrEqual(13);
    expect(block?.x1).toBeGreaterThanOrEqual(14);
    expect((block?.x1 ?? 99) - (block?.x0 ?? 0)).toBeLessThanOrEqual(3);
  });

  it('tells a field that was reaped from one that has grown by a day, and leaves out what nobody sees', () => {
    const map = valley();
    const cells = new Cells(map.w, map.h, plotsOf(map, 'm5'));
    for (let x = 12; x < 16; x++) {
      map.crop[at(map, x, 4)] = Crop.Grain;
      map.cropStage[at(map, x, 4)] = CropStage.Growing;
      map.cropAge[at(map, x, 4)] = 60;
    }
    cells.pack(map, whole(map), 200);
    for (let x = 12; x < 16; x++) (map.cropAge[at(map, x, 4)] as number)++;
    cells.pack(map, whole(map), 200);
    expect(cells.changed).toBe(true);
    expect(cells.struck).toHaveLength(0);
    for (let x = 12; x < 16; x++) map.cropStage[at(map, x, 4)] = CropStage.Stubble;
    cells.pack(map, whole(map), 200);
    expect(listed(cells.struck)).toEqual([{ x0: 12, y0: 4, x1: 16, y1: 5 }]);
    for (let x = 12; x < 16; x++) map.cropStage[at(map, x, 4)] = CropStage.Sown;
    cells.pack(map, { x0: 0, y0: 5, x1: map.w, y1: map.h }, 200);
    expect(cells.changed).toBe(true);
    expect(cells.struck).toHaveLength(0);
  });

  it('lets stubble go day by day, and every plot keep its own tone whatever stands on it', () => {
    const map = valley();
    const cells = new Cells(map.w, map.h, plotsOf(map, 'm5'));
    const i = at(map, 13, 4);
    map.crop[i] = Crop.Grain;
    const look = (stage: number, age: number): [spent: number, tone: number] => {
      map.cropStage[i] = stage;
      map.cropAge[i] = age;
      cells.pack(map, whole(map), 200);
      return [cells.tiles[i * 4 + 2] as number, cells.soil[i * 4 + 2] as number];
    };
    const [fresh, tone] = look(CropStage.Stubble, 0);
    expect(fresh).toBe(0);
    let last = 0;
    for (const days of [20, 40, 60]) {
      const [spent, same] = look(CropStage.Stubble, days);
      expect(spent).toBeGreaterThan(last);
      expect(same).toBe(tone);
      last = spent;
    }
    // By the time the river rises again the field is bare.
    expect(look(CropStage.Stubble, 100)[0]).toBe(255);
    expect(look(CropStage.Stubble, 255)[0]).toBe(255);
    for (const stage of [CropStage.Empty, CropStage.Sown, CropStage.Ripe])
      expect(look(stage, 5)).toEqual([0, tone]);
    expect(look(CropStage.Growing, 60)[1]).toBe(tone);
    const tones = new Set<number>();
    map.crop.fill(Crop.Grain);
    cells.pack(map, whole(map), 200);
    for (let k = 0; k < map.crop.length; k++) tones.add(cells.soil[k * 4 + 2] as number);
    expect(tones.size).toBeGreaterThan(3);
  });

  it('gathers what lies close together and never names more than ten blocks', () => {
    const blocks = new Blocks();
    blocks.add(5, 5);
    blocks.add(8, 6);
    blocks.add(40, 5);
    expect(listed(blocks)).toEqual([
      { x0: 5, y0: 5, x1: 9, y1: 7 },
      { x0: 40, y0: 5, x1: 41, y1: 6 },
    ]);
    blocks.clear();
    expect(blocks).toHaveLength(0);
    const seen: [number, number][] = [];
    for (let k = 0; k < 60; k++)
      seen.push([Math.floor(chance(k, 0, 5) * 90), Math.floor(chance(k, 1, 5) * 90)]);
    for (const [x, y] of seen) blocks.add(x, y);
    expect(blocks.length).toBeLessThanOrEqual(10);
    const all = listed(blocks);
    for (const [x, y] of seen)
      expect(all.some((b) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1)).toBe(true);
  });
});

describe('roads, dikes and canals', () => {
  const map = valley();
  for (let y = 0; y < map.h; y++) map.feature[at(map, 5, y)] = Feature.Road;
  map.feature[at(map, 14, 5)] = Feature.Dike;
  map.dikeHp[at(map, 14, 5)] = 100;
  const lines = new Lines(map);
  const drawAll = (): number => {
    let count = 0;
    for (let b = lines.nextStale(0, 0); b >= 0; b = lines.nextStale(0, 0)) {
      lines.draw(map, b);
      count++;
    }
    return count;
  };
  const distance = (x: number, y: number, kind: number): number => {
    const i = Math.floor(y * LINE_SCALE) * lines.w + Math.floor(x * LINE_SCALE);
    return ((lines.data[i * 4 + kind] as number) / 255) * LINE_REACH;
  };

  it('gives small distances on the line and none far from it', () => {
    lines.notice(map, []);
    drawAll();
    expect(distance(5.5, 6, Line.Road)).toBeLessThan(0.2);
    expect(distance(6.1, 6, Line.Road)).toBeGreaterThan(0.35);
    expect(distance(8.5, 6, Line.Road)).toBeCloseTo(LINE_REACH, 5);
    expect(distance(14.5, 5.5, Line.Dike)).toBeLessThan(0.15);
  });

  it('draws again only the blocks near a change', () => {
    lines.notice(map, []);
    expect(drawAll()).toBe(0);
    map.feature[at(map, 19, 10)] = Feature.Canal;
    lines.notice(map, []);
    expect(drawAll()).toBe(1);
    expect(distance(19.5, 10.5, Line.Canal)).toBeLessThan(0.15);
  });

  it('lays trodden ground under a building', () => {
    const house = { x: 12, y: 8, w: 2, h: 2, type: 'house' } as never;
    lines.notice(map, [house]);
    drawAll();
    expect(distance(13, 9, Line.Yard)).toBe(0);
    expect(distance(15.5, 9, Line.Yard)).toBeCloseTo(LINE_REACH, 5);
  });

  it('counts its blocks', () => {
    expect(lines.columns).toBe(Math.ceil(map.w / BLOCK));
    expect(lines.rows).toBe(1);
  });

  /** A valley in which some tiles carry a road, a dike or a canal, and the distances that are drawn in it. */
  const works = (
    feature: number,
    tiles: readonly (readonly [x: number, y: number])[],
    more: (map: MapState) => void = () => {},
  ): ((x: number, y: number, kind: number) => number) => {
    const own = valley();
    for (const [x, y] of tiles) {
      own.feature[at(own, x, y)] = feature;
      if (feature === Feature.Dike) own.dikeHp[at(own, x, y)] = 100;
    }
    more(own);
    const drawn = new Lines(own);
    drawn.notice(own, []);
    for (let b = drawn.nextStale(0, 0); b >= 0; b = drawn.nextStale(0, 0)) drawn.draw(own, b);
    return (x, y, kind) =>
      ((drawn.data[
        (Math.floor(y * LINE_SCALE) * drawn.w + Math.floor(x * LINE_SCALE)) * 4 + kind
      ] as number) /
        255) *
      LINE_REACH;
  };
  const row = (y: number, from: number, to: number): [number, number][] =>
    Array.from({ length: to - from }, (_, k) => [from + k, y]);

  it('takes a road on over a canal, but only where it lies on both sides of it', () => {
    const ditch = (own: MapState): void => {
      for (let y = 2; y < 9; y++) own.feature[at(own, 15, y)] = Feature.Canal;
    };
    const across = works(Feature.Road, [...row(5, 11, 15), ...row(5, 16, 20)], ditch);
    expect(across(15.5, 5.5, Line.Road)).toBeLessThan(0.25);
    expect(across(15.5, 5.5, Line.Canal)).toBeLessThan(0.15);
    // Beside the crossing the ditch lies open.
    expect(across(15.5, 3.5, Line.Road)).toBeGreaterThan(0.7);
    // A road that ends at the canal ends there.
    const until = works(Feature.Road, row(5, 11, 15), ditch);
    expect(until(14.5, 5.5, Line.Road)).toBeLessThan(0.25);
    expect(until(15.9, 5.5, Line.Road)).toBeGreaterThan(0.7);
  });

  it('joins two dikes that touch at a corner, for they hold the water between them', () => {
    const corner = [...row(4, 11, 15), ...row(5, 15, 19)];
    const joined = works(Feature.Dike, corner);
    // From the middle of the one over the corner to the middle of the other there is no gap.
    for (let t = 0; t <= 1; t += 0.1) expect(joined(14.5 + t, 4.5 + t, Line.Dike)).toBeLessThan(0.2);
    // One that has been breached holds nothing, so nothing leads over to it.
    const broken = works(Feature.Dike, corner, (own) => {
      own.dikeHp[at(own, 15, 5)] = 0;
    });
    expect(broken(15.3, 5.3, Line.Dike)).toBeGreaterThan(0.4);
  });

  it.each([
    ['dike', Feature.Dike, Line.Dike],
    ['canal', Feature.Canal, Line.Canal],
  ] as const)('lets a %s run out into the ground and not end as if cut off', (_name, feature, line) => {
    // Far from the river, into which a canal would run on.
    const lone = works(feature, row(5, 2, 6));
    const along = [3.5, 5.5, 5.6, 5.7, 5.8, 5.9].map((x) => lone(x, 5.5, line));
    // At its full height or depth over the whole of its tiles but the last half, and there less with every step.
    expect(along[0]).toBeLessThan(0.15);
    for (let k = 2; k < along.length; k++)
      expect(along[k] as number).toBeGreaterThanOrEqual((along[k - 1] as number) - 0.01);
    expect((along[5] as number) - (along[1] as number)).toBeGreaterThan(0.12);
    // It still fills its last tile, for that holds or carries the water too.
    expect(along[5]).toBeLessThan(0.5);
    expect(lone(6.6, 5.5, line)).toBeGreaterThan(0.6);
  });
});

describe('the river through the day', () => {
  const { state, ctx } = newGame(CONTENT, 'm1', 'standard');
  const day = (doy: number): void => {
    state.day = doy;
    updateFlood(state, ctx);
  };

  it('rises evenly from one day to the next and never runs back', () => {
    const gauge = new RiverGauge();
    day(30);
    gauge.follow(state, 1, 0, true);
    expect(gauge.level).toBeCloseTo(state.flood.level, 6);
    let before = gauge.level;
    let ms = 0;
    for (let d = 31; d < 40; d++) {
      day(d);
      for (let f = 0.1; f <= 1.001; f += 0.1) {
        ms += 33;
        gauge.follow(state, f, ms, false);
        expect(gauge.level).toBeGreaterThanOrEqual(before - 1e-9);
        before = gauge.level;
      }
      expect(gauge.level).toBeCloseTo(state.flood.level, 6);
    }
  });

  it('comes to rest at the day it shows when the game is stopped', () => {
    const gauge = new RiverGauge();
    day(30);
    gauge.follow(state, 1, 0, true);
    day(31);
    gauge.follow(state, 0.4, 33, false);
    expect(gauge.level).toBeLessThan(state.flood.level);
    for (let ms = 66; ms < 4000; ms += 33) gauge.follow(state, 0.4, ms, false);
    expect(gauge.level).toBe(state.flood.level);
    expect(gauge.follow(state, 0.4, 5000, false)).toBe(false);
  });

  it('jumps with a jump in time', () => {
    const gauge = new RiverGauge();
    day(20);
    gauge.follow(state, 1, 0, true);
    day(60);
    gauge.follow(state, 0, 33, false);
    expect(gauge.level).toBeCloseTo(riverLevel(state.flood.peak, 60), 6);
  });

  it('is brown in the flood, clears from November to February, and is green before the next flood', () => {
    expect(siltOf(60)).toBe(1);
    const [november, december, january] = [129, 170, 205].map(siltOf) as [number, number, number];
    expect(november).toBeGreaterThan(0.6);
    expect(november).toBeLessThan(0.9);
    expect(december).toBeLessThan(november - 0.2);
    expect(january).toBeLessThan(december - 0.2);
    expect(january).toBeGreaterThan(0);
    for (const doy of [235, 280, 330, 364, 0]) expect(siltOf(doy), `day ${doy}`).toBe(0);
  });

  it('is green for about fifteen days between 10 June and 10 July, and then all at once brown', () => {
    const [tenthOfJune, tenthOfJuly] = [350, 15];
    let days = 0;
    for (let doy = 0; doy < K.daysPerYear; doy++) {
      const green = algaeOf(doy);
      if (doy > tenthOfJuly && doy < tenthOfJune - 3) expect(green, `day ${doy}`).toBe(0);
      if (green > 0.5) days++;
    }
    expect(days).toBeGreaterThanOrEqual(13);
    expect(days).toBeLessThanOrEqual(19);
    expect(algaeOf(0)).toBe(1);
    expect(siltOf(6)).toBeLessThan(0.05);
    expect(siltOf(20)).toBe(1);
  });

  it('closes the cracks of the bare earth, and the sun opens them again until the next flood', () => {
    expect(bakedOf(K.fallEnd)).toBe(0);
    let before = 0;
    for (let doy = K.fallEnd; doy <= K.daysPerYear + K.riseEnd; doy++) {
      const now = bakedOf(doy % K.daysPerYear);
      expect(now, `day ${doy}`).toBeGreaterThanOrEqual(before);
      before = now;
    }
    expect(bakedOf(180)).toBeLessThan(0.4);
    expect(bakedOf(290)).toBe(1);
  });
});

describe('the floor under the water', () => {
  it('takes over the sills, and moves to new ones in about a second', () => {
    const { state } = newGame(CONTENT, 'm1', 'standard');
    const { map } = state;
    const floor = new Floor(map);
    expect(floor.follow(map, 16, false)).toBe(true);
    expect(floor.follow(map, 16, false)).toBe(false);
    const sills = floodSills(map);
    const i = map.terrain.findIndex(
      (t, k) => t === Terrain.Soil && map.feature[k] === 0 && (sills[k] as number) < 80,
    );
    expect(floor.data[i * 4]).toBe(toHalf((sills[i] as number) / QC));
    expect(floor.data[i * 4 + 1]).toBe(0x3c00);
    map.elev[i] = (map.elev[i] as number) + 8;
    map.rev++;
    let frames = 0;
    while (floor.follow(map, 33, false)) frames++;
    expect(frames).toBeGreaterThan(5);
    expect(frames).toBeLessThan(90);
    expect(floor.data[i * 4]).toBe(toHalf((floodSills(map)[i] as number) / QC));
  });
});

describe('the ring of painted land', () => {
  const total = (rects: readonly Rect[]): number =>
    rects.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  const window = (x: number, y: number): Rect => ({ x0: x, y0: y, x1: x + 100, y1: y + 60 });

  it('paints everything once, then only what comes into view', () => {
    const ring = new Ring();
    ring.resize(100, 60);
    const out: Rect[] = [];
    expect(total(ring.need(window(0, 0), 0, out))).toBe(6000);
    expect(ring.need(window(0, 0), 0, out)).toHaveLength(0);
    expect(total(ring.need(window(10, -5), 0, out))).toBe(100 * 5 + 10 * 55);
    expect(total(ring.need(window(500, 500), 0, out))).toBe(6000);
  });

  it('renews what is out of date in portions', () => {
    const ring = new Ring();
    ring.resize(100, 60);
    const out: Rect[] = [];
    ring.need(window(0, 0), 0, out);
    ring.renew(window(0, 0), 4);
    let painted = 0;
    let frames = 0;
    while (ring.pending) {
      painted += total(ring.need(window(0, 0), 1500, out));
      frames++;
    }
    expect(painted).toBe(6000);
    expect(frames).toBe(4);
    ring.strike({ x0: 20, y0: 20, x1: 30, y1: 30 });
    ring.strike({ x0: 900, y0: 20, x1: 930, y1: 30 });
    expect(total(ring.need(window(0, 0), 1500, out))).toBe(100);
  });

  it('gives every row its turn, also when days pass faster than all of them can be painted', () => {
    const ring = new Ring();
    ring.resize(100, 60);
    const out: Rect[] = [];
    ring.need(window(0, 0), 0, out);
    /** The day whose look each row shows. */
    const shown = new Array<number>(60).fill(0);
    let oldest = 0;
    for (let day = 1; day <= 20; day++) {
      ring.renew(window(0, 0), 8);
      // Three pictures a day: a slow telephone, or the fastest speed on a good one.
      for (let k = 0; k < 3; k++) {
        for (const r of ring.need(window(0, 0), 100, out)) for (let y = r.y0; y < r.y1; y++) shown[y] = day;
      }
      if (day > 4) oldest = Math.max(oldest, day - Math.min(...shown));
    }
    expect(oldest).toBeLessThanOrEqual(3);
  });

  it('paints a field that was reaped whole and at once, however much else waits', () => {
    const ring = new Ring();
    ring.resize(100, 60);
    const out: Rect[] = [];
    ring.need(window(0, 0), 0, out);
    ring.renew(window(0, 0), 8);
    const field = { x0: 10, y0: 5, x1: 60, y1: 45 };
    ring.strike({ x0: 20, y0: 10, x1: 30, y1: 20 });
    ring.strike(field);
    expect(ring.need(window(0, 0), 100, out)).toEqual([field, { x0: 0, y0: 0, x1: 100, y1: 8 }]);
    // So many at once are painted as one block.
    for (let k = 0; k < 30; k++) ring.strike({ x0: k * 3, y0: k, x1: k * 3 + 2, y1: k + 1 });
    ring.need(window(0, 0), 10000, out);
    expect(out[0]).toEqual({ x0: 0, y0: 0, x1: 74, y1: 25 });
  });

  it('cuts blocks at the edges of the picture', () => {
    const ring = new Ring();
    ring.resize(100, 60);
    let covered = 0;
    let pieces = 0;
    ring.split({ x0: -30, y0: 50, x1: 40, y1: 80 }, (px, py, x, y, w, h) => {
      expect(px + w).toBeLessThanOrEqual(100);
      expect(py + h).toBeLessThanOrEqual(60);
      expect(((x % 100) + 100) % 100).toBe(px);
      expect(((y % 60) + 60) % 60).toBe(py);
      covered += w * h;
      pieces++;
    });
    expect(covered).toBe(70 * 30);
    expect(pieces).toBe(4);
  });
});

describe('the pictures of the ground', () => {
  it('gives every ground its layer and its height in the shader, and a plain tone until its picture is there', () => {
    const text = groundConstants();
    expect(text.split('\n')).toHaveLength(GROUNDS.length);
    for (const [i, g] of GROUNDS.entries())
      expect(text).toContain(`const vec2 ${g.name.toUpperCase()} = vec2(${i}., ${g.top.toFixed(3)});`);
    const plain = new Uint8Array(16);
    plainLayer(0, plain);
    expect([...plain.slice(0, 3)]).toEqual([0xd3, 0xb9, 0x8f]);
    plainLayer(LAYERS - 1, plain);
    expect(plain[0]).toBe(128);
  });

  it('joins colour and height', () => {
    const file = new Uint8ClampedArray(PICTURE * FILE_HEIGHT * 4);
    file.fill(200, 0, PICTURE * PICTURE * 4);
    file.fill(60, PICTURE * PICTURE * 4);
    const out = new Uint8Array(PICTURE * PICTURE * 4);
    joinHeight(file, out);
    expect([...out.slice(0, 4)]).toEqual([200, 200, 200, 60]);
    expect([...out.slice(-4)]).toEqual([200, 200, 200, 60]);
  });

  it('gives the rows where colour and height meet in a file their own tint back', () => {
    const file = new Uint8ClampedArray(PICTURE * FILE_HEIGHT * 4);
    const paint = (from: number, to: number, r: number, g: number, b: number) => {
      for (let o = from * PICTURE * 4; o < to * PICTURE * 4; o += 4) file.set([r, g, b, 255], o);
    };
    paint(0, PICTURE, 200, 170, 120);
    paint(PICTURE, FILE_HEIGHT, 60, 60, 60);
    // As the files come out of their packing: as light as ever, but the last rows of the sand have turned grey…
    paint(PICTURE - 6, PICTURE, 190, 172, 143);
    // …and the first row of the height map sandy.
    paint(PICTURE, PICTURE + 1, 74, 57, 35);
    const out = new Uint8Array(PICTURE * PICTURE * 4);
    joinHeight(file, out);
    const off = [0, 0, 0, 0];
    for (let o = 0; o < out.length; o += 4)
      for (const [k, right] of [200, 170, 120, 60].entries())
        off[k] = Math.max(off[k] as number, Math.abs((out[o + k] as number) - right));
    expect(Math.max(...off)).toBeLessThanOrEqual(2);
  });

  it('makes a cloud of middling tone that joins at its edges', () => {
    const cloud = makeCloud();
    let sum = 0;
    let jump = 0;
    let within = 0;
    for (let y = 0; y < CLOUD_SIZE; y++) {
      const row = y * CLOUD_SIZE;
      for (let x = 0; x < CLOUD_SIZE; x++) sum += cloud[(row + x) * 4] as number;
      jump += Math.abs((cloud[row * 4] as number) - (cloud[(row + CLOUD_SIZE - 1) * 4] as number));
      within += Math.abs((cloud[(row + 100) * 4] as number) - (cloud[(row + 101) * 4] as number));
    }
    expect(sum / CLOUD_SIZE ** 2).toBeCloseTo(127.5, -1);
    expect(jump).toBeLessThan(within * 1.6);
  });
});

describe('the pictures of the ground, as they come in', () => {
  /** Hands `all` pictures over that are read one every `readMs`, with a frame every `frameMs`. */
  function comeIn(all: number, readMs: number, frameMs: number) {
    let shown = 0;
    let before = 0;
    let paintedAt = Number.NEGATIVE_INFINITY;
    let unpainted = false;
    const each: number[] = [];
    const paintings: { at: number; shown: number }[] = [];
    for (let at = 0; shown < all || unpainted; at += frameMs) {
      const read = Math.min(all, Math.floor(at / readMs));
      const now = handedOver(read - shown, shown, frameMs);
      shown += now;
      if (now > 0) each.push(now);
      unpainted ||= now > 0;
      if (!unpainted || !worthPainting(shown, before, at - paintedAt, shown === all)) continue;
      unpainted = false;
      before = shown;
      paintedAt = at;
      paintings.push({ at, shown });
    }
    return { each, paintings };
  }

  it('go to a quick device one with each frame, and all are there in the end', () => {
    const { each, paintings } = comeIn(20, 12, 16);
    expect(Math.max(...each)).toBe(1);
    expect(paintings[paintings.length - 1]?.shown).toBe(20);
  });

  it('go to a device that needs half a second for a picture of the map in lots', () => {
    const { each, paintings } = comeIn(20, 100, 500);
    expect(each.length).toBeLessThanOrEqual(5);
    expect(paintings[paintings.length - 1]).toEqual({ at: 2000, shown: 20 });
  });

  it('do not have the whole land painted anew for every one of them', () => {
    for (const [readMs, frameMs] of [
      [500, 16],
      [500, 500],
      [2000, 30],
    ] as const) {
      const { paintings } = comeIn(20, readMs, frameMs);
      expect(paintings.length, `${readMs} ms a picture, ${frameMs} ms a frame`).toBeLessThanOrEqual(6);
      for (const [i, one] of paintings.entries()) {
        const next = paintings[i + 1];
        if (next && next.shown < 20) expect(next.at - one.at).toBeGreaterThanOrEqual(260);
      }
    }
  });
});

describe('the pace', () => {
  it('does in one go what a quick device spreads over its frames', () => {
    for (const ms of [-5, 0, 8, 16, 33, 60]) expect(stepsIn(ms, 8), `${ms} ms`).toBe(1);
    expect(stepsIn(100, 8)).toBe(3);
    for (const ms of [270, 1000, 60_000]) expect(stepsIn(ms, 8), `${ms} ms`).toBe(8);
    // With all the steps at once, nothing of a day's change is left waiting.
    const ring = new Ring();
    ring.resize(100, 80);
    const window: Rect = { x0: 0, y0: 0, x1: 100, y1: 80 };
    const share = (100 * 80) / 8 + 1;
    ring.need(window, share, []);
    ring.renew(window, 8);
    ring.need(window, share, []);
    expect(ring.pending).toBe(true);
    ring.renew(window, 8);
    ring.need(window, share * 8, []);
    expect(ring.pending).toBe(false);
  });

  it('paints as finely as the chip can', () => {
    expect(chooseQuality(10, 3)).toBe(1);
    expect(chooseQuality(50, 3)).toBe(0.75);
    expect(chooseQuality(20, 18)).toBe(0.75);
    expect(chooseQuality(400, 100)).toBe(0.5);
    expect(middle([3, 90, 4])).toBe(4);
  });

  it('gives up on a patch only where the whole screen would be far too slow even at the coarsest', () => {
    const share = 1 / 32;
    // A good telephone: 20 ms for a screen. One on the edge: its full screen is still timed properly.
    expect(hopeless(20 * share, share)).toBe(false);
    expect(hopeless(120 * share, share)).toBe(false);
    expect(chooseQuality(120, 3)).toBe(0.5);
    // Without a graphics chip: the better part of a second.
    expect(hopeless(600 * share, share)).toBe(true);
  });

  it('is not painted coarser still on a canvas that was made coarser as a whole', () => {
    for (const q of QUALITIES) expect(qualityOn(1, q)).toBe(q);
    // A telephone's screen has two points for each of the page's, or one and a half.
    expect(qualityOn(1 / 2, 0.5)).toBe(1);
    expect(qualityOn(1 / 1.5, 0.5)).toBe(0.75);
    for (const share of [1, 0.8, 1 / 1.5, 0.5]) {
      for (const q of QUALITIES) {
        const on = qualityOn(share, q);
        if (on < 1) expect(on * share).toBeGreaterThanOrEqual(q - 1e-6);
      }
    }
  });
});
