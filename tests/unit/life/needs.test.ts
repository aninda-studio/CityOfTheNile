// SPDX-License-Identifier: GPL-3.0-or-later
//
// How alarmed the shy are by one who comes, and where people have gone about.
import { describe, expect, it } from 'vitest';
import { Feature } from '../../../src/core/types';
import { kindOf } from '../../../src/life/kinds';
import { Alarm, alarmAt, type Coming } from '../../../src/life/needs';
import { Unrest } from '../../../src/life/unrest';
import { openTown } from './towns';

/** Somebody of middling courage, not used to people; and who comes at the pace of a walk. */
const SHY = [6, 4, 2] as const;
const STRAIGHT: Coming = { speed: 0.3, busy: false, towards: 1 };
const PAST: Coming = { ...STRAIGHT, towards: 0 };
const AWAY: Coming = { ...STRAIGHT, towards: -1 };
const AT_WORK: Coming = { speed: 0, busy: true, towards: 0 };
const RUNS: Coming = { ...STRAIGHT, speed: 0.6 };

/** From how far off it is alarmed so much, in tiles. */
function reach(alarm: number, coming: Coming, bold = 0.5, used = 0): number {
  for (let d = 20; d > 0; d -= 0.01) if (alarmAt(SHY, d, bold, used, coming) >= alarm) return d;
  return 0;
}

describe('how near one lets another come', () => {
  it('lifts its head first, then goes, and flees only from one who is near', () => {
    const look = reach(Alarm.Look, STRAIGHT);
    const goes = reach(Alarm.Go, STRAIGHT);
    const flees = reach(Alarm.Flee, STRAIGHT);
    expect(look).toBeCloseTo(6, 1);
    expect(goes).toBeCloseTo(4, 1);
    expect(flees).toBeCloseTo(2, 1);
    expect(alarmAt(SHY, look + 0.1, 0.5, 0, STRAIGHT)).toBe(Alarm.None);
  });

  it('minds who comes straight on more than who goes past or away, and who runs most', () => {
    const straight = reach(Alarm.Go, STRAIGHT);
    expect(reach(Alarm.Go, PAST)).toBeCloseTo(straight / 2, 1);
    expect(reach(Alarm.Go, AWAY)).toBeCloseTo(straight / 2, 1);
    expect(reach(Alarm.Go, RUNS)).toBeCloseTo(straight * 1.5, 1);
    // Nearly past is past: the way has to lead at it.
    expect(reach(Alarm.Go, { ...STRAIGHT, towards: 0.5 })).toBeLessThan(straight * 0.6);
  });

  it('lets people who are at work and do not look up come nearest', () => {
    expect(reach(Alarm.Go, AT_WORK)).toBeLessThan(reach(Alarm.Go, PAST));
    expect(reach(Alarm.Go, AT_WORK)).toBeGreaterThan(1);
  });

  it('is shorter for the bold and for those who are used to people, but never nothing', () => {
    const middling = reach(Alarm.Flee, STRAIGHT);
    expect(reach(Alarm.Flee, STRAIGHT, 1)).toBeLessThan(middling);
    expect(reach(Alarm.Flee, STRAIGHT, 0)).toBeGreaterThan(middling);
    const used = reach(Alarm.Flee, STRAIGHT, 0.5, 1);
    expect(used).toBeLessThan(middling / 2);
    expect(used).toBeGreaterThan(middling / 3);
  });

  it('follows the measured distances: who was seen to let a man come near does so here, too', () => {
    // birds.md: sparrows and town doves 5 to 15 metres, a heron 25 to 60, a crane 100. Animals of the time were tamer.
    const flees = (kind: string): number => kindOf(kind).shy[2] * 4.6;
    expect(flees('sparrow')).toBeLessThan(5);
    expect(flees('heron')).toBeGreaterThan(flees('sparrow') * 1.5);
    expect(flees('crane')).toBeGreaterThan(flees('heron'));
    expect(flees('crane')).toBeLessThan(25);
  });
});

describe('where people go about', () => {
  const m5 = openTown('m5').state;

  /** The opened town's ground, as the shy take it to be. */
  function ground(): Unrest {
    const unrest = new Unrest();
    unrest.open(m5.map, m5.buildings);
    return unrest;
  }

  it('is guessed at first from roads and workplaces: none in the desert, some among the houses', () => {
    const unrest = ground();
    const homes = m5.buildings.filter((b) => b.type === 'house');
    const among = homes.reduce((sum, b) => sum + unrest.at(b.x, b.y), 0) / homes.length;
    expect(among).toBeGreaterThan(0.5);
    const { w, h, feature, bld } = m5.map;
    let lonely = 0;
    let quiet = 0;
    for (let y = 8; y < h - 8; y += 3) {
      for (let x = 8; x < w - 8; x += 3) {
        let any = false;
        for (let dy = -8; dy <= 8; dy++)
          for (let dx = -8; dx <= 8; dx++) {
            const i = (y + dy) * w + x + dx;
            if (feature[i] === Feature.Road || bld[i] !== 0) any = true;
          }
        if (any) continue;
        lonely++;
        if (unrest.at(x, y) === 0) quiet++;
      }
    }
    expect(lonely).toBeGreaterThan(10);
    expect(quiet).toBe(lonely);
  });

  it('counts about how many are there, is less next door, and is forgotten in some minutes', () => {
    const { state } = openTown('dry');
    const unrest = new Unrest();
    unrest.open(state.map, []);
    const before = unrest.at(30, 30);
    // Three people stay for ten minutes.
    for (let s = 0; s < 600; s += 1) {
      unrest.note(30, 30, 3);
      unrest.pass(1);
    }
    const there = unrest.at(30, 30) - before;
    expect(there).toBeGreaterThan(2.5);
    expect(there).toBeLessThan(3.5);
    expect(unrest.at(35, 30) - before).toBeLessThan(there);
    expect(unrest.at(35, 30) - before).toBeGreaterThan(0.5);
    for (let s = 0; s < 400; s++) unrest.pass(1);
    expect(unrest.at(30, 30)).toBeLessThan(0.1);
  });
});
