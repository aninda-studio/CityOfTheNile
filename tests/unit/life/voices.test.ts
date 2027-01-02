// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who is heard, and when, against decision 15 of docs/design/notes/animals.md: only who is in view and does what
// makes its kind call; quiet, seldom and never a loop. The hours and months are those of docs/research/life.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import coats from '../../../src/art/live-coats.json';
import table from '../../../src/audio/calls.json';
import { DOGS } from '../../../src/life/beasts/dogs';
import { HERDS } from '../../../src/life/beasts/herd';
import { PROWLERS } from '../../../src/life/beasts/prowl';
import { RIVER } from '../../../src/life/beasts/river';
import { WATERS } from '../../../src/life/beasts/waters';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { kindOf } from '../../../src/life/kinds';
import { stay } from '../../../src/life/steps';
import { pitchOf, reachOf, UNSEEN, VOICES, type Voice, voiceOf, wouldCall } from '../../../src/life/voices';
import { type Heard, type Listening, listenTo } from './listen';
import { addHerds } from './report';
import type { TestTown } from './towns';

const CALLS = table as unknown as Readonly<Record<string, readonly (readonly [number, number])[]>>;
const JANUARY = 200;
const MAY = 324;
const JULY = 15;
const SEPTEMBER = 75;

/** Lets somebody do one thing at once. */
function tell(w: Listening, me: Being, act: string, seconds = 3): void {
  w.town.interrupt(
    me,
    (function* () {
      yield stay(act, seconds, 'call');
    })(),
  );
}

/** Voices that follow each other within so many seconds are one occasion: the goat and the one that answers it. */
function occasions(heard: readonly Heard[], apart = 2): Heard[][] {
  const out: Heard[][] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const h of heard) {
    if (h.at > end + apart) out.push([]);
    out[out.length - 1].push(h);
    end = Math.max(end, h.at + CALLS[h.voice][h.nth][1] / h.pitch);
  }
  return out;
}

const seenOf = (heard: readonly Heard[]): Heard[] => heard.filter((h) => h.who > 0);

describe('the table of voices', () => {
  const all = [...Object.values(VOICES), ...Object.values(UNSEEN)];

  it('names only recordings that are there, and leaves none of them unused', () => {
    for (const { of } of all) {
      expect(CALLS[of]?.length, of).toBeGreaterThan(0);
      const file = fileURLToPath(new URL(`../../../public/art/voices/${of}.mp3`, import.meta.url));
      expect(existsSync(file), of).toBe(true);
    }
    expect(new Set(all.map((v) => v.of))).toEqual(new Set(Object.keys(CALLS)));
  });

  it('names only kinds that live in the game, by their coats where one body stands for several', () => {
    const kinds = coats.kinds as Record<string, readonly { name: string }[]>;
    for (const name of Object.keys(VOICES)) {
      const [body, coat] = name.split(' ');
      if (coat)
        expect(
          kinds[body].map((c) => c.name.split(/[ ,]/)[0]),
          name,
        ).toContain(coat);
      else expect(kindOf(name).name).toBe(name);
    }
  });

  it('gives every animal a height of voice of its own, always the same, and the young the higher one', () => {
    const w = listenTo('m5', [HERDS], { before: (t) => addHerds(t, 3), day: JANUARY });
    w.listen(1);
    const of = (name: string): Being[] => w.town.beings.filter((b) => b.kind.name === name);
    const pitch = (b: Being): number => pitchOf(b, voiceOf(b) as NonNullable<ReturnType<typeof voiceOf>>);
    const cows = of('cow').map(pitch);
    const calves = of('calf').map(pitch);
    expect(cows.length).toBeGreaterThan(3);
    expect(calves.length).toBeGreaterThan(0);
    expect(new Set(cows).size).toBe(cows.length);
    expect(of('cow').map(pitch)).toEqual(cows);
    expect(Math.min(...calves)).toBeGreaterThan(Math.max(...cows));
    for (const p of [...cows, ...calves]) expect(p > 0.7 && p < 1.8).toBe(true);
  });
});

describe('the air between', () => {
  it('lets a crane be heard over the whole valley and a wagtail only from near by', () => {
    const reach = (name: string) => reachOf(VOICES[name] as Voice);
    expect(reach('crane')).toBeGreaterThan(1000);
    expect(reach('donkey')).toBeGreaterThan(1000);
    expect(reach('wagtail')).toBeLessThan(80);
    // As loud as each other at one metre; but the plover screams three octaves above the bull.
    expect(reachOf({ of: 'lapwing', loud: 95 })).toBeLessThan(0.6 * reachOf({ of: 'cow', loud: 95 }));
    // The higher voice of the young does not carry as far either.
    expect(reachOf({ of: 'goat', loud: 90, pitch: 1.4 })).toBeLessThan(reachOf({ of: 'goat', loud: 90 }));
  });
});

describe('who calls with a movement', () => {
  const herd = () => listenTo('m5', [HERDS], { before: (t) => addHerds(t, 3), day: JULY, zoom: 0.6 });
  const callers = (w: Listening): Being[] =>
    w.town.beings.filter((b) => ['cow', 'goat', 'sheep', 'donkey'].includes(b.kind.name) && !b.hidden);

  it('is heard as soon as it has opened its mouth, once, from its own side of the picture', () => {
    const w = herd();
    w.listen(20);
    const me = callers(w)[0];
    w.look(me.x + 3, me.y, 1);
    w.listen(8);
    tell(w, me, 'call', 4);
    let since = 0;
    let first = 99;
    const mine = w
      .listen(6, (now) => {
        if (me.actName === 'call') since += 1 / 30;
        if (now.some((c) => c.who === me.who)) first = Math.min(first, since);
      })
      .filter((h) => h.who === me.who);
    expect(mine.map((h) => h.voice)).toEqual([voiceOf(me)?.of]);
    expect(mine[0].aside).toBeLessThan(0);
    expect(first).toBeGreaterThan(0.1);
    expect(first).toBeLessThan(0.5);
  });

  it('is not heard when it is out of the picture', () => {
    const w = herd();
    w.listen(20);
    const me = callers(w)[0];
    w.look(me.x + 30, me.y, 1);
    w.listen(8);
    tell(w, me, 'call');
    expect(w.listen(4).filter((h) => h.who === me.who)).toEqual([]);
  });

  it('is heard only while it does so', () => {
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const w = listenTo(name, null, { zoom: 0.6 });
      let wrong = 0;
      w.listen(120, (now) => {
        for (const call of now) {
          const me = w.town.being(call.who);
          const voice = me && voiceOf(me);
          if (!me || !voice || voice.stands || voice.flies) continue;
          if (me.actName !== 'call' && me.actName !== 'howl') wrong++;
        }
      });
      expect(wrong, name).toBe(0);
    }
  });

  it('a dog goes on barking for as long as it stands and barks, and then is quiet', () => {
    const w = listenTo('m5', [DOGS], { zoom: 1 });
    w.listen(5);
    const dog = w.town.beings.find((b) => b.kind.name === 'dog' && !b.hidden) as Being;
    w.look(dog.x, dog.y, 1);
    w.listen(5);
    tell(w, dog, 'call', 8);
    const barks = w.listen(8).filter((h) => h.who === dog.who);
    expect(barks.length).toBeGreaterThan(2);
    expect(barks[barks.length - 1].at - barks[0].at).toBeLessThan(8);
    for (let k = 0; k < 50 && dog.actName === 'call'; k++) w.listen(0.1);
    expect(dog.actName).not.toBe('call');
    expect(w.listen(1).filter((h) => h.who === dog.who)).toEqual([]);
  });

  it('is not heard while its body cannot be drawn, though the frogs may be', () => {
    const w = listenTo('flood', null, { day: SEPTEMBER, zoom: 0.6 });
    w.hold(20);
    w.listen(20);
    const eight = callers(w).slice(0, 8);
    /** One after the other lifts its head, each in the middle of the picture; how many of them are heard? */
    const heardOf = (): number => {
      let heard = 0;
      for (const me of eight) {
        w.look(me.x, me.y, 1);
        tell(w, me, 'call', 4);
        if (w.listen(6).some((h) => h.who === me.who)) heard++;
      }
      return heard;
    };
    w.life.drawable = (set) => set === 'people';
    expect(heardOf()).toBe(0);
    w.look(eight[0].x, eight[0].y, 0.6);
    const silent = w.listen(240);
    expect(seenOf(silent)).toEqual([]);
    expect(silent.length).toBeGreaterThan(0);
    w.life.drawable = () => true;
    expect(heardOf()).toBe(8);
  });

  it('is heard once in three times when the town runs three times as fast, so that it is no noisier', () => {
    /** One goat after the other lifts its head, each long after the one before; how many of them are heard? */
    const heardOf = (pace: number, times: number): number => {
      const w = listenTo('m5', [HERDS], { before: (t) => addHerds(t, 3), day: JULY, zoom: 0.6, pace });
      w.listen(20);
      let heard = 0;
      for (let k = 0; k < times; k++) {
        const all = callers(w).filter((b) => b.kind.name === 'goat');
        const me = all[k % all.length];
        w.look(me.x, me.y, 1);
        tell(w, me, 'call', 4 * pace);
        // Up to three seconds after a voice no other of its kind begins.
        if (w.listen(6).some((h) => h.who === me.who)) heard++;
      }
      return heard / times;
    };
    expect(heardOf(1, 30)).toBeGreaterThan(0.95);
    const fast = heardOf(3, 90);
    expect(fast).toBeGreaterThan(0.2);
    expect(fast).toBeLessThan(0.47);
  });
});

describe('who calls of its own accord', () => {
  it('is in the picture, near enough for its strength, and one of a kind that has a voice', () => {
    for (const name of ['m1', 'm5', 'm8'] as const)
      for (const zoom of [0.6, 1.6]) {
        const w = listenTo(name, null, { zoom });
        for (const h of w.listen(120)) {
          expect(h.heard).toBeGreaterThanOrEqual(34);
          expect(Math.abs(h.aside)).toBeLessThanOrEqual(1);
          if (h.who > 0) expect(h.being && voiceOf(h.being)?.of).toBe(h.voice);
        }
      }
  });

  it('sparrows are for whoever looks closely', () => {
    let near = 0;
    for (const zoom of [0.6, 2.6]) {
      const w = listenTo('m5', null, { zoom });
      w.hold(7);
      for (let k = 0; k < 12; k++) {
        const flock = w.town.beings.filter((b) => b.kind.name === 'sparrow' && !b.hidden);
        const one = flock[k % Math.max(1, flock.length)];
        if (one) w.look(one.x, one.y, zoom);
        const n = w.listen(12).filter((h) => h.voice === 'sparrow').length;
        if (zoom < 1) expect(n).toBe(0);
        else near += n;
      }
    }
    expect(near).toBeGreaterThan(0);
  });

  it('keeps to the hours and the months of its kind, and is quiet through a hot noon, but for the kite', () => {
    const at = (day: number, hour: number) => {
      const w = listenTo('m5', null, { day, zoom: 0.6 });
      w.hold(hour);
      w.listen(2);
      return (kind: string, act: 'stand' | 'fly' = 'stand'): number => {
        const me = w.town.beings.find((b) => b.kind.name === kind || b.coat === kind);
        const voice = VOICES[kind];
        if (!me) return -1;
        me.air = act === 'fly';
        me.alarm = 0;
        me.actName = act;
        return wouldCall(w.town, me, voice) / (0.5 + me.temper.lively);
      };
    };
    const morning = at(MAY, 7);
    const noon = at(JULY, 13);
    const winter = at(JANUARY, 7);
    expect(morning('dove turtle')).toBeGreaterThan(0);
    // The turtle dove is away from the middle of October to February.
    expect(winter('dove turtle')).toBeLessThanOrEqual(0);
    expect(morning('lark')).toBeGreaterThan(winter('lark') * 2.5);
    expect(noon('lark')).toBeLessThan(winter('lark') * 0.3);
    expect(noon('sparrow')).toBe(0);
    expect(noon('kite', 'fly')).toBeCloseTo(morning('kite', 'fly'));
  });

  it('those put up cry more, at whatever hour', () => {
    const w = listenTo('m1', null, { zoom: 0.6 });
    w.listen(2);
    const heron = w.town.beings.find((b) => b.kind.name === 'heron') as Being;
    const voice = VOICES.heron;
    heron.actName = 'fly';
    heron.air = true;
    heron.alarm = 0;
    const calm = wouldCall(w.town, heron, voice);
    heron.alarm = 3;
    expect(wouldCall(w.town, heron, voice)).toBeGreaterThan(calm * 3);
    // It stands without a sound.
    heron.air = false;
    expect(wouldCall(w.town, heron, voice)).toBe(0);
  });
});

describe('the whole of it', () => {
  /** Five minutes at each zoom, on three days in a row; of the closest look, which hears few, one day is enough. */
  const LISTENS = [
    [0.6, 0],
    [1, 0],
    [2.2, 0],
    [0.6, 1],
    [1, 1],
    [0.6, 2],
    [1, 2],
  ] as const;
  const TOWNS = [
    ['m1', 195],
    ['m5', 295],
    ['m8', 200],
  ] as const;

  const done = new Map<string, { w: Listening; heard: Heard[]; zoom: number; told: string }[]>();
  /** What was heard in one town, listened to once for all who ask. */
  function heardIn(name: 'm1' | 'm5' | 'm8', day: number) {
    let all = done.get(name);
    if (!all) {
      all = LISTENS.map(([zoom, later]) => {
        const w = listenTo(name, null, { zoom, day: day + later });
        const told = `${name} at ${zoom} on day ${day + later}`;
        return { w, heard: seenOf(w.listen(300)), zoom, told };
      });
      done.set(name, all);
    }
    return all;
  }

  it.each(TOWNS)(
    'is quiet: a few occasions a minute, of more than one kind (%s)',
    { timeout: 300_000 },
    (name, day) => {
      for (const { w, heard, zoom, told } of heardIn(name, day)) {
        const times = occasions(heard);
        expect((times.length * 60) / 300, told).toBeLessThan(9);
        expect((heard.length * 60) / 300, told).toBeLessThan(15);
        // Most of the time nobody speaks.
        const long = heard.reduce((sum, h) => sum + CALLS[h.voice][h.nth][1] / h.pitch, 0);
        expect(long / 300, told).toBeLessThan(0.4);
        if (times.length < 6 || zoom > 2) continue;
        // Nor is it one kind alone. Six occasions could be three kinds by chance: with so few one listens on.
        const kinds = new Set(heard.map((h) => h.voice));
        if (times.length < 12) for (const { voice } of seenOf(w.listen(300))) kinds.add(voice);
        expect(kinds.size, told).toBeGreaterThan(3);
      }
    },
  );

  it('is never a loop: there is silence of every length between them', () => {
    /**
     * Every silence as a share of the middle one of its place, all places together. Of a single day there are about a
     * hundred and fifty, and their shares swing by a third from one day to the next: too few to prove anything.
     */
    const silences: number[] = [];
    for (const [name, day] of TOWNS)
      for (const { heard } of heardIn(name, day)) {
        const times = occasions(heard);
        if (times.length < 6) continue;
        const gaps = times.slice(1).map((of, k) => of[0].at - times[k][0].at);
        const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        silences.push(...gaps.map((gap) => gap / mean));
      }
    expect(silences.length).toBeGreaterThan(300);
    const spread = Math.sqrt(silences.reduce((sum, gap) => sum + (gap - 1) ** 2, 0) / silences.length);
    expect(spread).toBeGreaterThan(0.5);
    const share = (such: (gap: number) => boolean) => silences.filter(such).length / silences.length;
    expect(share((gap) => gap < 0.5)).toBeGreaterThan(0.15);
    expect(share((gap) => gap > 1.5)).toBeGreaterThan(0.12);
    // Alone it has to listen to all three towns itself.
  }, 300_000);

  it('is not more when the player lets the town run faster', () => {
    // Of a single town the numbers swing by a quarter from one listening to the next, of all three by a seventh.
    const count = (pace: number): number =>
      TOWNS.reduce(
        (sum, [name, day]) =>
          sum + occasions(seenOf(listenTo(name, null, { zoom: 0.6, pace, day }).listen(300))).length,
        0,
      );
    const calm = count(1);
    expect(calm).toBeGreaterThan(30);
    expect(count(3)).toBeLessThan(calm * 1.4);
  }, 300_000);

  it('is nothing when nobody is to be seen', () => {
    const w = listenTo('m1', null, { zoom: 0.6 });
    w.listen(10);
    w.life.crowd = 'none';
    expect(w.listen(60)).toEqual([]);
  });
});

describe('those that nobody sees', () => {
  const wet = (day: number) => listenTo('flood', WATERS, { day, zoom: 0.6 });
  const of = (heard: readonly Heard[], voice: string): Heard[] => heard.filter((h) => h.voice === voice);

  it('frogs start together and stop together, and then it is quiet for a while', () => {
    const w = wet(SEPTEMBER);
    w.hold(21);
    const heard = of(w.listen(400), 'frog');
    expect(heard.every((h) => h.who === 0)).toBe(true);
    const choirs = occasions(heard, 6);
    expect(choirs.length).toBeGreaterThan(3);
    for (const choir of choirs) {
      // Several of them, each at its own height of voice.
      expect(new Set(choir.map((h) => h.pitch.toFixed(3))).size).toBeGreaterThan(2);
      expect(choir[choir.length - 1].at - choir[0].at).toBeLessThan(10);
    }
    for (let k = 1; k < choirs.length; k++) expect(choirs[k][0].at - choirs[k - 1][0].at).toBeGreaterThan(20);
  });

  it('frogs are silent at noon and in winter, but in May they are heard at any hour', () => {
    const at = (day: number, hour: number): number => {
      const w = wet(day);
      w.hold(hour);
      return of(w.listen(240), 'frog').length;
    };
    expect(at(SEPTEMBER, 12)).toBe(0);
    expect(at(JANUARY, 21)).toBe(0);
    expect(at(MAY, 12)).toBeGreaterThan(0);
  });

  it('the toad calls in the evening of every month, the cricket in the nights of summer', () => {
    const night = wet(JANUARY);
    night.hold(21);
    const winter = night.listen(400);
    expect(of(winter, 'toad').length).toBeGreaterThan(0);
    expect(of(winter, 'cricket')).toEqual([]);
    // High and thin: whoever looks from far above does not hear it.
    const above = listenTo('m5', WATERS, { day: JULY, zoom: 0.6 });
    above.hold(22);
    expect(of(above.listen(200), 'cricket')).toEqual([]);
    const july = listenTo('m5', WATERS, { day: JULY, zoom: 1.2 });
    july.hold(22);
    const warm = july.listen(300);
    expect(of(warm, 'cricket').length).toBeGreaterThan(5);
    july.hold(12);
    expect(of(july.listen(200), 'cricket')).toEqual([]);
  });
});

describe('who answers whom', () => {
  it('the dogs of the place answer a jackal that howls', () => {
    const jackal = { ...(PROWLERS.find((p) => p.name === 'prowl-jackal') as CompanyKind), sites: () => [1] };
    const w = listenTo('m5', [DOGS, jackal], { day: JANUARY, zoom: 0.5 });
    w.hold(20);
    w.listen(20);
    const one = w.town.beings.find((b) => b.kind.name === 'jackal') as Being;
    const dogs = w.town.beings.filter((b) => b.kind.name === 'dog');
    const barkIn = (seconds: number): number => {
      const barked = new Set<number>();
      w.listen(seconds, () => {
        for (const d of dogs) if (d.actName === 'call') barked.add(d.who);
      });
      return barked.size;
    };
    // Twelve tiles from the nearest, too far to be smelt.
    let far: readonly [number, number] = [0, 0];
    for (let a = 0; a < 6.3; a += 0.2) {
      const at = [dogs[0].x + Math.cos(a) * 14, dogs[0].y + Math.sin(a) * 14] as const;
      const nearest = Math.min(...dogs.map((d) => d.distanceTo(at[0], at[1])));
      if (w.town.ways.open('wild', at[0], at[1]) && nearest > 9) far = at;
    }
    expect(far[0]).toBeGreaterThan(0);
    let answered = 0;
    let unasked = 0;
    for (let k = 0; k < 6; k++) {
      w.listen(30);
      unasked += barkIn(6) > 0 ? 1 : 0;
      one.x = far[0];
      one.y = far[1];
      tell(w, one, 'howl', 4);
      answered += barkIn(8) > 0 ? 1 : 0;
    }
    expect(answered).toBeGreaterThan(3);
    expect(unasked).toBeLessThan(answered);
  });

  it('where one hippopotamus bellows, others of its pod do so after it', () => {
    let bellows = 0;
    let answered = 0;
    for (let seed = 1; seed <= 6; seed++) {
      // The river is low in March, and many share little water.
      const before = (t: TestTown): void => {
        t.state.seed = seed;
      };
      const w = listenTo('m1', RIVER, { day: 270, zoom: 0.5, before });
      w.hold(11);
      const calling = new Set<Being>();
      const calls: { at: number; of: Being }[] = [];
      let now = 0;
      w.listen(240, () => {
        now += 1 / 30;
        for (const b of w.town.beings) {
          if (b.kind.name !== 'hippo' && b.kind.name !== 'hippocalf') continue;
          if (b.actName !== 'call') calling.delete(b);
          else if (!calling.has(b)) {
            calling.add(b);
            calls.push({ at: now, of: b });
          }
        }
      });
      for (const { at, of } of calls) {
        const pod = calls.filter((c) => c.of.company === of.company);
        if (pod.some((c) => c.at < at && at - c.at < 7)) continue;
        bellows++;
        if (pod.some((c) => c.at > at && c.at - at < 7 && c.of !== of)) answered++;
      }
    }
    expect(bellows).toBeGreaterThan(5);
    expect(answered / bellows).toBeGreaterThan(0.5);
  });
});
