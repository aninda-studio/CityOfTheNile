// SPDX-License-Identifier: GPL-3.0-or-later
//
// Saving and loading (technical design 5.16): a saved game comes back exactly, plays on exactly as
// the game it was saved from, never carries the day's effects, and is refused with a plain reason
// when it comes from another version or is not a save at all.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { SAVE_VERSION } from '../../../src/core/constants';
import { MAP_ARRAYS } from '../../../src/core/map';
import { deserialize, serialize } from '../../../src/core/save';
import { newGame, stepDay } from '../../../src/core/sim';
import { makeContext } from '../../../src/core/state';
import { Feature, type GameState } from '../../../src/core/types';
import { flatMap, land, villagePlayer } from './helpers';

/** A village some way into its first year, with sites, fields, people and a log. */
function villageAfter(days: number): GameState {
  const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
  const play = villagePlayer({ s, ctx });
  for (let day = 0; day < days; day++) {
    play();
    stepDay(s, ctx);
  }
  return s;
}

describe('a saved game', () => {
  it('comes back as the same state, typed arrays and all', () => {
    const s = villageAfter(120);
    const text = serialize(s);
    const back = deserialize(text, CONTENT);
    expect(serialize(back)).toBe(text);
    for (const name of MAP_ARRAYS) {
      expect(back.map[name].constructor).toBe(s.map[name].constructor);
      expect(back.map[name]).toEqual(s.map[name]);
    }
    expect(back.map.bld).toBeInstanceOf(Uint16Array);
    expect([back.map.w, back.map.h, back.map.rev, back.map.waterRev, back.map.cropRev]).toEqual([
      s.map.w,
      s.map.h,
      s.map.rev,
      s.map.waterRev,
      s.map.cropRev,
    ]);
    expect(back.buildings).toEqual(s.buildings);
    expect(back.stock).toEqual(s.stock);
    expect(back.events.log).toEqual(s.events.log);
    expect(back.acc).toEqual(s.acc);
  });

  it('plays on exactly as the game it was saved from: the same state after another 30 days', () => {
    const { state: s, ctx } = newGame(CONTENT, 'dev', 'standard');
    const play = villagePlayer({ s, ctx });
    // Saved in the middle of the harvest of the second year, with the flood, sites and trade behind it.
    for (let day = 0; day < 540; day++) {
      play();
      stepDay(s, ctx);
    }
    const loaded = deserialize(serialize(s), CONTENT);
    const loadedCtx = makeContext(CONTENT, loaded);
    for (let day = 0; day < 30; day++) {
      stepDay(s, ctx);
      stepDay(loaded, loadedCtx);
    }
    expect(loaded.day).toBe(s.day);
    expect(loaded.people).toBe(s.people);
    expect(serialize(loaded)).toBe(serialize(s));
  });

  it('plays on the same across a new year and a flood, when saved at the turn of the year', () => {
    const s = villageAfter(268);
    const ctx = makeContext(CONTENT, s);
    const loaded = deserialize(serialize(s));
    const loadedCtx = makeContext(CONTENT, loaded);
    for (let day = 0; day < 120; day++) {
      stepDay(s, ctx);
      stepDay(loaded, loadedCtx);
    }
    expect(loaded.stats.years).toHaveLength(1);
    expect(serialize(loaded)).toBe(serialize(s));
  });

  it('never carries the effects of the day', () => {
    const s = villageAfter(3);
    s.fx.length = 0;
    s.fx.push({ k: 'floodPeak' }, { k: 'built', id: 3 });
    const text = serialize(s);
    expect(text).not.toContain('"fx"');
    expect(text).not.toContain('floodPeak"}');
    expect(deserialize(text).fx).toEqual([]);
    // Saving does not disturb the game in play.
    expect(s.fx).toHaveLength(2);
  });

  it('is one line of text, far smaller than the map it holds', () => {
    const s = villageAfter(60);
    const text = serialize(s);
    expect(text).not.toContain('\n');
    const raw = s.map.w * s.map.h * 17;
    expect(text.length).toBeLessThan(raw / 2);
    console.log(`save of the development mission: ${text.length} characters (the map alone is ${raw} bytes)`);
  });
});

describe('packing the map', () => {
  it('keeps long runs, short runs, 16-bit values and the last tile', () => {
    const l = land(flatMap(40, 30, 20));
    const map = l.s.map;
    // 1,200 tiles of one value: several full runs of 255 and a remainder.
    map.elev.fill(70);
    for (let i = 0; i < map.wet.length; i++) map.wet[i] = i % 7;
    map.bld[0] = 65535;
    map.bld[1] = 256;
    map.bld[2] = 255;
    map.bld.fill(300, 500, 900);
    map.planWork[map.planWork.length - 1] = 40;
    map.plan[map.plan.length - 1] = Feature.Canal;
    map.elev[map.elev.length - 1] = 255;
    const back = deserialize(serialize(l.s));
    for (const name of MAP_ARRAYS) expect(back.map[name]).toEqual(map[name]);
  });

  it('keeps a map of a single tile and a map with no two tiles alike', () => {
    const one = land(flatMap(1, 1, 12));
    expect(deserialize(serialize(one.s)).map.elev).toEqual(one.s.map.elev);
    const mixed = land(flatMap(16, 16, 12));
    for (let i = 0; i < 256; i++) {
      mixed.s.map.elev[i] = i;
      mixed.s.map.planWork[i] = i * 257;
    }
    const back = deserialize(serialize(mixed.s));
    expect(back.map.elev).toEqual(mixed.s.map.elev);
    expect(back.map.planWork).toEqual(mixed.s.map.planWork);
  });
});

describe('text that cannot be loaded', () => {
  const good = serialize(land(flatMap(8, 8, 20)).s);

  it('refuses a save from another version, and says which', () => {
    const newer = good.replace(`{"v":${SAVE_VERSION},`, `{"v":${SAVE_VERSION + 1},`);
    expect(newer).not.toBe(good);
    expect(() => deserialize(newer)).toThrow(/different version of the game/);
    expect(() => deserialize(newer)).toThrow(new RegExp(`save format ${SAVE_VERSION + 1}`));
    const older = good.replace(`{"v":${SAVE_VERSION},`, '{"v":0,');
    expect(() => deserialize(older)).toThrow(/different version of the game/);
    // Format 1 kept a number for each tile that this game no longer has: such a save is refused
    // with the same plain sentence, not half read.
    expect(SAVE_VERSION).toBe(2);
    const first = good.replace(`{"v":${SAVE_VERSION},`, '{"v":1,');
    expect(() => deserialize(first)).toThrow(
      'This saved game was made by a different version of the game (save format 1; this game reads format 2). It cannot be loaded.',
    );
  });

  it('refuses text that is not a saved game', () => {
    expect(() => deserialize('')).toThrow(/not a saved game/);
    expect(() => deserialize('the river rises')).toThrow(/not a saved game/);
    expect(() => deserialize('[1,2,3]')).toThrow(/not a saved game/);
    expect(() => deserialize('{"day":4}')).toThrow(/not a saved game/);
  });

  it('refuses a save whose map is missing or does not fit', () => {
    const data = JSON.parse(good);
    expect(() => deserialize(JSON.stringify({ ...data, map: undefined }))).toThrow(/damaged/);
    expect(() => deserialize(JSON.stringify({ ...data, map: { ...data.map, w: 9 } }))).toThrow(/damaged/);
    expect(() => deserialize(JSON.stringify({ ...data, map: { ...data.map, elev: '!!!' } }))).toThrow(
      /damaged/,
    );
    expect(() => deserialize(JSON.stringify({ ...data, map: { ...data.map, bld: 'AAAA' } }))).toThrow(
      /damaged/,
    );
    expect(() => deserialize(JSON.stringify({ ...data, buildings: undefined }))).toThrow(/damaged/);
  });

  it('refuses a save of a mission the game does not have, when asked to check', () => {
    expect(() => deserialize(good, CONTENT)).toThrow(/mission/);
    // Without the content tables there is nothing to check the mission against.
    expect(deserialize(good).missionId).toBe('land-test');
  });
});
