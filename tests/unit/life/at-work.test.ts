// SPDX-License-Identifier: GPL-3.0-or-later
//
// People at their work, whatever their trade: where nobody can work, nobody does; and in the fields each does
// what the pictures of the time show.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { Crop, CropStage } from '../../../src/core';
import { deserialize, serialize } from '../../../src/core/save';
import { makeContext } from '../../../src/core/state';
import type { Being } from '../../../src/life/being';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { BY_TURNS, FIELDS, handsOf, rankOf } from '../../../src/life/hands';
import { type InTown, inTown, riverAt } from './in-town';
import type { TestTown, TownName } from './towns';

describe('at work', () => {
  it('stands nobody deeper in the water than to the knee', () => {
    // In Thebes some places at the water's edge then lie deep under it.
    const w = inTown('m8', [HOUSEHOLDS], { hour: 8, before: riverAt(17) });
    const { land } = w.town;
    const deep = w.t.state.buildings.filter((b) => land.depthAt(b.x + b.w / 2, b.y + b.h / 2) > 0.2);
    expect(deep.length).toBeGreaterThan(3);
    const wet = new Set<string>();
    let dry = 0;
    w.pass(40, () => {
      for (const me of w.town.beings) {
        if (me.hidden || me.step?.do !== 'stay' || me.step.why !== 'work') continue;
        if (land.depthAt(me.x, me.y) > 0.1)
          wet.add(`${me.step.act} at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`);
        else dry++;
      }
    });
    expect([...wet]).toEqual([]);
    expect(dry).toBeGreaterThan(1000);
  });
});

describe('who works where', () => {
  /** How many have work at each building and in the fields; and those who have a place at which they cannot stand. */
  const given = ({ town }: InTown): { places: Record<string, number>; amiss: string[] } => {
    const hands = handsOf(town);
    const places: Record<string, number> = {};
    const amiss: string[] = [];
    for (const me of town.beings) {
      const job = hands.jobOf(me);
      if (job === undefined) continue;
      places[job] = (places[job] ?? 0) + 1;
      if (me.role !== 'man' && me.role !== 'woman') amiss.push(`a ${me.role} works at ${job}`);
      const b = town.building(job);
      const seat = b && hands.seatOf(me, b);
      if (job !== FIELDS && !seat?.place && !seat?.beyond) amiss.push(`${me.who} has no place at ${job}`);
    }
    return { places, amiss };
  };

  it('is given out anew when the game goes back a step or another one is opened', () => {
    const w = inTown('m5', undefined, { hour: 9 });
    w.pass(20);
    const before = given(w);
    expect(before.amiss).toEqual([]);
    expect(Object.values(before.places).reduce((a, b) => a + b, 0)).toBeGreaterThan(80);
    // What was kept comes back into the same state, with a map of its own; and one more home stands there.
    Object.assign(w.t.state, deserialize(serialize(w.t.state), CONTENT));
    const home = w.t.state.buildings.findIndex((b) => b.type === 'house');
    w.t.state.buildings.push(...w.t.state.buildings.splice(home, 1));
    w.pass(3);
    expect(given(w)).toEqual(before);
  });
});

describe('where the work goes by turns', () => {
  const BEASTS = new Set(['ox', 'donkey', 'goat', 'sheep', 'dog']);

  it.each(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'])(
    'gets everything done in time that the pictures show, and one man keeps the books: %s',
    (mission) => {
      const w = inTown(mission === 'm1' || mission === 'm8' ? mission : 'm5', [HOUSEHOLDS], {
        hour: 9,
        // The town of the fifth mission as it would look in another age.
        before: (t) => {
          t.state.missionId = mission;
          t.ctx = makeContext(CONTENT, t.state);
          for (const b of t.state.buildings)
            if (BY_TURNS.has(b.type)) b.staff = CONTENT.buildings[b.type].jobs;
        },
      });
      const { town } = w;
      const hands = handsOf(town);
      const undone: string[] = [];
      let kinds = 0;
      for (const b of w.t.state.buildings) {
        if (!BY_TURNS.has(b.type) || b.built < 1) continue;
        const crew = town.beings.filter((me) => hands.jobOf(me) === b.id);
        const places = town.places.works(b).filter((p) => !BEASTS.has(p.who));
        // In the smallest towns there are not hands enough for everything at once.
        if (crew.length < CONTENT.buildings[b.type].jobs) continue;
        kinds++;
        const done = new Set<unknown>();
        const clerks = new Set<Being>();
        for (let shift = 0; shift < 14; shift++) {
          const now = crew.map((me) => hands.seatOf(me, b).place);
          expect(new Set(now.filter(Boolean)).size).toBe(now.filter(Boolean).length);
          now.forEach((place, k) => {
            done.add(place);
            if (place?.who === 'official') clerks.add(crew[k]);
          });
          // They leave one after the other, and each comes back before the next one leaves.
          w.pass(0.1);
          const me = crew[shift % crew.length];
          hands.leaves(me, b);
          if (shift % 2 === 0) hands.seatOf(me, b);
        }
        for (const p of places) if (!done.has(p)) undone.push(`${b.type}: ${p.act} (${p.who})`);
        const clerk = places.some((p) => p.who === 'official');
        expect(clerks.size, `${b.type}: those who count`).toBe(clerk ? 1 : 0);
        const best = Math.max(...crew.filter((me) => me.role === 'man').map(rankOf));
        for (const me of clerks) expect(rankOf(me), `${b.type}: rank`).toBe(best);
      }
      expect(kinds).toBeGreaterThan(1);
      expect([...new Set(undone)]).toEqual([]);
    },
  );
});

describe('in the fields at sowing time', () => {
  /** Wet, bare earth on every field, with hands enough: how many hoe and sow within a minute on this day of the year. */
  const atIt = (doy: number, crop: number): number => {
    const w = inTown('m5', [HOUSEHOLDS], {
      hour: 8,
      day: doy,
      before: ({ state }) => {
        const { map } = state;
        for (let i = 0; i < map.crop.length; i++) {
          if (map.crop[i] === Crop.None) continue;
          map.crop[i] = crop;
          map.cropStage[i] = CropStage.Empty;
          map.wet[i] = 100;
          map.water[i] = 0;
        }
        map.cropRev++;
        state.labour.farmHands = 90;
      },
    });
    const seen = new Set<number>();
    w.pass(60, () => {
      for (const me of w.town.beings)
        if (!me.hidden && me.step && ['hoe', 'sow'].includes(me.step.why)) seen.add(me.who);
    });
    return seen.size;
  };

  it('hoes and sows from the first day of the season to its last, and on no other', () => {
    expect(atIt(89, Crop.Grain)).toBe(0);
    expect(atIt(90, Crop.Grain)).toBeGreaterThan(10);
    expect(atIt(119, Crop.Flax)).toBe(0);
    expect(atIt(120, Crop.Flax)).toBeGreaterThan(10);
    expect(atIt(180, Crop.Grain)).toBeGreaterThan(10);
    expect(atIt(181, Crop.Grain)).toBe(0);
  });
});

describe('in the fields at harvest', () => {
  /** A third of the fields is ripe grain, a third ripe flax, and a third was cut lately, or long ago in every second row. */
  const harvest = ({ state }: TestTown): void => {
    const { map } = state;
    for (let i = 0; i < map.crop.length; i++) {
      if (map.crop[i] === Crop.None) continue;
      const third = Math.floor((i % map.w) / 2) % 3;
      map.crop[i] = third === 1 ? Crop.Flax : Crop.Grain;
      map.cropStage[i] = third === 2 ? CropStage.Stubble : CropStage.Ripe;
      map.cropAge[i] = third < 2 ? 155 : Math.floor(i / map.w) % 2 === 0 ? 3 : 60;
    }
    map.cropRev++;
    state.labour.farmHands = 90;
  };

  /** Who was seen at what, as "man: reap", with the times at which the ground did not fit the work. */
  const seenIn = (
    name: TownName,
  ): { done: Set<string>; amiss: Set<string>; rows: { most: number; share: number } } => {
    const w = inTown(name, [HOUSEHOLDS], { hour: 8, before: harvest });
    const { map } = w.t.state;
    const { land } = w.town;
    /** What is painted at a place: the edges of the fields are bent, and not those of the tiles. */
    const seen = (x: number, y: number): string => {
      const i = land.fieldAt(x, y);
      if (i < 0) return '';
      if (map.cropStage[i] === CropStage.Stubble) return map.cropAge[i] < 10 ? 'glean' : 'stubble';
      return map.crop[i] === Crop.Flax ? 'pull' : 'reap';
    };
    /** Whoever cuts stands before the corn, not in it, and has it within an arm's length; ears are picked up underfoot. */
    const fits = (why: string, { x, y, heading }: Being): boolean => {
      const here = seen(x, y);
      if (why === 'glean') return here === why;
      if (here === 'pull' || here === 'reap') return false;
      for (let d = 0.02; d <= 0.2; d += 0.02) {
        const there = seen(x + Math.cos(heading) * d, y + Math.sin(heading) * d);
        if (there === 'pull' || there === 'reap') return there === why;
      }
      return false;
    };
    /** The others who are at the same work side by side with somebody, and look the same way. */
    const beside = (me: Being, back: number): number =>
      w.town.beings.filter((m) => {
        if (m === me || m.hidden || m.step?.why !== me.step?.why || m.actName === 'flute') return false;
        const ahead = (m.x - me.x) * Math.cos(me.heading) + (m.y - me.y) * Math.sin(me.heading);
        const off = (m.y - me.y) * Math.cos(me.heading) - (m.x - me.x) * Math.sin(me.heading);
        const alike = Math.cos(m.heading - me.heading) > 0.95;
        return alike && Math.abs(ahead - back) < 0.45 && Math.abs(off) < 1.25;
      }).length;
    const done = new Set<string>();
    const amiss = new Set<string>();
    let alone = 0;
    let inRows = 0;
    let most = 0;
    // Some women pull flax for more than a minute before they glean.
    w.pass(120, () => {
      for (const me of w.town.beings) {
        const { step } = me;
        if (me.hidden || step?.do !== 'stay' || !['reap', 'pull', 'glean'].includes(step.why)) continue;
        if (step.act !== me.actName) continue;
        done.add(`${me.role}: ${step.act}`);
        // Whoever plays for the reapers stands behind them; everybody else has the crop before them.
        const right = step.act === 'flute' ? beside(me, 0.6) >= 2 : fits(step.why, me);
        if (!right) amiss.add(`${step.act} at ${me.x.toFixed(2)}, ${me.y.toFixed(2)}`);
        if (step.why === 'glean' || step.act === 'flute') continue;
        const others = beside(me, 0);
        most = Math.max(most, others + 1);
        if (others > 0) inRows++;
        else alone++;
      }
    });
    return { done, amiss, rows: { most, share: inRows / (inRows + alone) } };
  };

  it('cuts the grain and pulls the flax, bent to the ground, and no woman is at it in the age of the pyramids', () => {
    const { done, amiss, rows } = seenIn('m5');
    expect([...amiss]).toEqual([]);
    expect([...done].sort()).toEqual(['man: flute', 'man: pluck', 'man: reap']);
    expect(rows.most).toBe(5);
    expect(rows.share).toBeGreaterThan(0.8);
  });

  it('does both almost upright in the eighth mission, where women pull flax too and glean behind the reapers', () => {
    const { done, amiss, rows } = seenIn('m8');
    expect(rows.most).toBe(5);
    expect(rows.share).toBeGreaterThan(0.8);
    expect([...amiss]).toEqual([]);
    expect([...done].sort()).toEqual(['man: pluck-up', 'man: reap-up', 'woman: glean', 'woman: pluck-up']);
  });
});
