// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who is heard, and when. The voices themselves are recordings of real animals (art/voices/, played by
// src/audio/calls.ts); this file only says who calls. An animal is heard when it is in view and does what makes
// its kind call, seldom, and never in a loop (docs/design/notes/animals.md, decision 15). There are three ways:
//
//  - With the movement. Whoever lifts its head and calls is heard at that moment: the donkey, cattle, sheep and
//    goats, pigs, dogs, the jackal, the hippopotamus, baboons, geese in a yard.
//  - Of its own accord. Birds are too small for their beaks to be seen. Of all that are in view now and then one
//    calls, at the hours and in the months of its kind, on the ground or on the wing as its kind does, and now
//    and then another of its flock falls in. After that there is quiet for as long as chance will have it.
//  - Out of the ground. Frogs, toads and crickets are never seen (they would be smaller than a point), so they
//    belong to the ground that is in view. Frogs start all together and stop all together.
//
// The ear stands above the middle of the picture, nearer the closer the map is looked at. What is too far off for
// its strength is not heard, and dry air swallows high tones much sooner than low ones: so a wagtail is for whoever
// looks closely, and a crane is heard over the whole valley.
//
// When and where each kind calls is in the cards ("Voice") and tables of docs/research/life. How loud each is, and
// how often one animal calls, is a guess; no two of them were measured against each other.
import { swallowed } from '../audio/air';
import calls from '../audio/calls.json';
import { type Hours, within } from './beasts/common';
import { from, inSeason, type Season } from './beasts/presence';
import type { Being } from './being';
import { CALLING } from './ids';
import { G } from './land';
import { Alarm } from './needs';
import { Dice, scatter, seedOf } from './scatter';
import type { Town } from './town';
import type { Call, Ear } from './types';

/** The packed recordings: where each call begins in its file and how long it is, in seconds, and its middle tone in kHz. */
const CALLS = calls as unknown as Readonly<Record<string, readonly (readonly [number, number, number])[]>>;

export interface Voice {
  /** The recording, by its name in src/audio/calls.json. */
  readonly of: string;
  /** Decibels at one metre. */
  readonly loud: number;
  /** How much higher than the animal that was recorded: a calf than a cow. */
  readonly pitch?: number;
  /**
   * Of its own accord one animal calls once in so many seconds: on its feet, on the wing, and on the wing after
   * something has put it up. Not given: never.
   */
  readonly stands?: number;
  readonly flies?: number;
  readonly fled?: number;
  /** The hours of its day at which it does; not given: whenever it is awake. */
  readonly hours?: readonly Hours[];
  /** The months in which it does, and those in which it does so three times as often. */
  readonly months?: readonly Season[];
  readonly most?: readonly Season[];
  /** It minds the heat of a summer noon as little as the kite. */
  readonly noon?: boolean;
  /** How surely one of its flock falls in: 0 to 1. */
  readonly joins?: number;
  /** For as long as it makes the movement it calls again and again, as a dog does. */
  readonly again?: boolean;
  /** Seconds after which this voice may be heard once more. */
  readonly pause?: number;
}

const EARLY_AND_LATE: readonly Hours[] = [
  [5, 9],
  [16, 18.5],
];
/** Cranes and geese are over the valley when it grows light and before it grows dark. */
const ON_PASSAGE: readonly Hours[] = [
  [5.5, 9.5],
  [15.5, 18.5],
];

/**
 * The voices by kind (src/life/kinds/), or by kind and coat where one body stands for several species. A kind that is
 * not here is silent: storks because they only clatter, at the nest, and do not nest in Egypt; the others because no
 * free recording was found.
 */
export const VOICES: Readonly<Record<string, Voice>> = {
  // --- kept
  cow: { of: 'cow', loud: 96, pause: 5 },
  ox: { of: 'cow', loud: 97, pitch: 0.9, pause: 5 },
  calf: { of: 'cow', loud: 90, pitch: 1.36, pause: 4 },
  donkey: { of: 'donkey', loud: 102, pause: 16 },
  sheep: { of: 'sheep', loud: 90, pause: 2 },
  ram: { of: 'sheep', loud: 91, pitch: 0.87, pause: 3 },
  lamb: { of: 'sheep', loud: 86, pitch: 1.38, pause: 2 },
  goat: { of: 'goat', loud: 90, pause: 2 },
  kid: { of: 'goat', loud: 86, pitch: 1.36, pause: 2 },
  pig: { of: 'pig', loud: 88, pause: 4 },
  piglet: { of: 'pig', loud: 82, pitch: 1.5, pause: 4 },
  dog: { of: 'dog', loud: 97, again: true },
  cur: { of: 'dog', loud: 94, pitch: 1.14, again: true },
  hound: { of: 'dog', loud: 98, pitch: 0.92, again: true },
  baboon: { of: 'baboon', loud: 98, pause: 3 },
  // Wild cats keep silent; the cat of the house speaks to people, in the evening.
  cat: { of: 'cat', loud: 76, stands: 70, hours: [[16, 23]], pause: 20 },
  goose: { of: 'goose', loud: 95, stands: 300, flies: 20, joins: 0.35, pause: 6 },
  tamecrane: { of: 'crane', loud: 100, stands: 260, hours: ON_PASSAGE, pause: 14 },

  // --- of the river, the desert and the reeds
  hippo: { of: 'hippo', loud: 106 },
  hippocalf: { of: 'hippo', loud: 92, pitch: 1.35 },
  jackal: { of: 'jackal', loud: 98 },
  boar: { of: 'pig', loud: 88, pitch: 0.82, pause: 6 },
  striped: { of: 'pig', loud: 78, pitch: 1.55, pause: 6 },

  // --- birds
  heron: { of: 'heron', loud: 92, flies: 22, fled: 4, pause: 6 },
  flamingo: { of: 'flamingo', loud: 88, stands: 420, flies: 40, fled: 9, joins: 0.6 },
  avocet: { of: 'avocet', loud: 84, stands: 120, flies: 12, fled: 4, joins: 0.4 },
  crane: { of: 'crane', loud: 103, stands: 420, flies: 34, hours: ON_PASSAGE, joins: 0.7, pause: 5 },
  teal: { of: 'teal', loud: 80, stands: 260, flies: 70, joins: 0.35, pause: 4 },
  coot: { of: 'coot', loud: 86, stands: 170, joins: 0.2, pause: 6 },
  moorhen: { of: 'moorhen', loud: 88, stands: 45, pause: 8 },
  wildgoose: { of: 'goose', loud: 98, stands: 260, flies: 22, hours: ON_PASSAGE, joins: 0.7 },
  nilegoose: { of: 'nilegoose', loud: 94, stands: 80, flies: 12, fled: 4, joins: 0.4, pause: 6 },
  // It wheels overhead screaming and warns every other bird.
  lapwing: { of: 'lapwing', loud: 92, stands: 60, flies: 8, fled: 2, joins: 0.5 },
  northlapwing: { of: 'northlapwing', loud: 84, stands: 420, flies: 60, fled: 25, joins: 0.3 },
  wagtail: { of: 'wagtail', loud: 72, stands: 60, flies: 6, joins: 0.3 },
  // From a clod, or while it runs ahead on the road.
  lark: { of: 'lark', loud: 82, stands: 32, flies: 20, most: [from(2, 1, 5, 31)], pause: 7 },
  quail: { of: 'quail', loud: 92, stands: 26, hours: EARLY_AND_LATE, pause: 5 },
  // Loud on the wing, on its way to the water and back.
  sandgrouse: { of: 'sandgrouse', loud: 86, flies: 16, fled: 8, joins: 0.6 },
  hoopoe: {
    of: 'hoopoe',
    loud: 86,
    stands: 24,
    hours: [[5, 11.5]],
    most: [from(3, 1, 4, 30), from(9, 1, 9, 30)],
    pause: 5,
  },
  'dove laughing': { of: 'laughingdove', loud: 80, stands: 70, joins: 0.25, pause: 4 },
  'dove turtle': { of: 'turtledove', loud: 80, stands: 70, months: [from(2, 5, 10, 15)], pause: 4 },
  sparrow: { of: 'sparrow', loud: 74, stands: 60, flies: 60, hours: EARLY_AND_LATE, joins: 0.5 },
  crow: { of: 'crow', loud: 93, stands: 80, flies: 60, joins: 0.35, pause: 4 },
  raven: { of: 'raven', loud: 95, stands: 60, flies: 40, joins: 0.4, pause: 6 },
  // Alone it bears the full glare of noon.
  kite: { of: 'kite', loud: 90, stands: 45, flies: 34, noon: true, joins: 0.2, pause: 6 },
  // Round its eggs and young: laid from the end of March to the end of May.
  'falcon kestrel': {
    of: 'falcon',
    loud: 90,
    stands: 120,
    flies: 60,
    fled: 10,
    months: [from(3, 15, 7, 15)],
    pause: 8,
  },
  swallow: { of: 'swallow', loud: 74, stands: 50, flies: 45, joins: 0.4 },
  // In rings round the cliffs.
  swift: { of: 'swift', loud: 84, flies: 100, hours: EARLY_AND_LATE, joins: 0.6 },
  beeeater: { of: 'beeeater', loud: 78, stands: 110, flies: 50, joins: 0.5 },
  'kingfisher pied': { of: 'kingfisher', loud: 84, stands: 55, flies: 9, pause: 5 },
};

/** A voice out of the ground that is in view. */
interface Unseen extends Voice {
  readonly hours: readonly Hours[];
  /** In these months it is heard at any hour. */
  readonly always?: Season;
  /** Where it sits: at still water, or on dry ground. */
  readonly wet: boolean;
  /** Seconds of quiet after it: at least, at most. */
  readonly rests: readonly [number, number];
}

export const UNSEEN: Readonly<Record<'frog' | 'toad' | 'cricket', Unseen>> = {
  frog: {
    of: 'frog',
    loud: 84,
    hours: [[15.5, 9.5]],
    months: [from(2, 1, 11, 30)],
    always: from(5, 1, 5, 31),
    wet: true,
    rests: [22, 55],
  },
  toad: { of: 'toad', loud: 90, hours: [[18, 5]], wet: true, rests: [14, 40] },
  cricket: {
    of: 'cricket',
    loud: 80,
    hours: [[19, 4]],
    months: [from(4, 1, 9, 30)],
    wet: false,
    rests: [9, 26],
  },
};

/** Metres of a tile, and the least that is heard, in decibels: the hum of a quiet country lies there. */
const METRES = 4.6;
const HUM = 34;
/** No voice is asked for from farther away than so many metres. */
const FARTHEST = 3000;
/** How often the birds and the ground are looked over, in seconds. */
const LOOK = 0.25;
/** However many are in view, one comes to call of its own accord no sooner than after so many seconds, on average. */
const LEAST = 2;
/**
 * The quiet after such a voice, in seconds: at least, and at most so many more, mostly few, so that several often come
 * close together. One time in seven nobody takes up for the better part of a minute.
 */
const QUIET = { least: 2, more: 24, mostly: 4, hushed: 0.15, hush: [20, 50] } as const;
/** A kind that has just been heard is not soon heard again: after so many seconds it calls as often as ever. */
const FORGOTTEN = 60;
/** Voices that go with a movement: no more than so many in so many seconds. */
const MOST = 3;
const WITHIN = 4;
/** How fast the town runs is measured over about so many seconds, and never taken for more than this. */
const PACE_OVER = 0.5;
const PACE_MOST = 5;
/** The head goes up and the mouth opens in so many seconds; then the voice comes. */
const OPENS = 0.25;
/** From this warmth on birds sit silent through the middle of the day. */
const HOT = 0.35;
const NOON: readonly Hours[] = [[11.5, 15]];
const NOON_SHARE = 0.15;
/** In its best months a kind calls so many times as often. */
const BEST = 3;
/** Pictures count heights upwards by this share; and so many tiles beyond the edge of the picture still count as in view. */
const RISE = 0.78;
const EDGE = 0.5;

/** Acts in which nobody calls of its own accord. */
const SILENT: ReadonlySet<string> = new Set(['sleep', 'under', 'doze', 'curl', 'crouch', 'hide']);

interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Somebody, or a spot, from which a voice comes a little later. */
interface Due {
  at: number;
  voice: Voice;
  from: Being | Spot;
  nth: number;
  pitch: number;
  /** Only if it still makes the movement then. */
  moving?: boolean;
}

export class Voices {
  private readonly dice = new Dice(seedOf(0x564f4943));
  /** Real seconds in which somebody has listened. */
  private now = 0;
  /** Seconds that pass in the town while one passes for whoever listens, and the town's clock when last asked. */
  private pace = 1;
  private clock = 0;
  private looked = 0;
  private birdsFrom = 1.5;
  private groundFrom = 4;
  /** Of each voice: from when on it may be heard again, when it was heard last, and which of its calls. */
  private readonly free = new Map<string, number>();
  private readonly ended = new Map<string, number>();
  private readonly last = new Map<string, number>();
  /** When the last voices began that went with a movement. */
  private readonly begun: number[] = [];
  /** Until when those who call again and again are at it. */
  private readonly busy = new Map<Being, number>();
  private due: Due[] = [];
  private readonly out: Call[] = [];

  /**
   * What is heard in the next `seconds` (of real time). `inView` holds those who are drawn. The list is used again
   * next time: do not keep it.
   */
  hear(town: Town, inView: readonly Being[], count: number, seconds: number, ear: Ear): readonly Call[] {
    this.out.length = 0;
    this.now += seconds;
    this.keepPace(town.seconds, seconds);
    for (const me of town.callers) this.withTheMovement(me, ear);
    town.callers.length = 0;
    this.goOn(ear);
    const passed = this.now - this.looked;
    if (passed >= LOOK) {
      this.looked = this.now;
      this.ofItsOwnAccord(town, inView, count, passed, ear);
      this.outOfTheGround(town, ear);
    }
    if (this.due.length > 0) this.fallDue(ear);
    return this.out;
  }

  /** Another town: whatever was still to be heard is not. */
  reset(): void {
    this.due = [];
    this.busy.clear();
    this.free.clear();
    this.ended.clear();
    this.birdsFrom = this.now + 1.5;
    this.groundFrom = this.now + 4;
  }

  /** The town moves on with every picture and the ear listens at its own times, so one step alone says little. */
  private keepPace(clock: number, seconds: number): void {
    const lived = clock - this.clock;
    this.clock = clock;
    if (seconds <= 0 || lived < 0) return;
    this.pace += (Math.min(PACE_MOST, lived / seconds) - this.pace) * Math.min(1, seconds / PACE_OVER);
  }

  // ---------------------------------------------------------------- with the movement

  /**
   * In a town that runs three times as fast three times as many heads go up in a minute. Heard would be three times
   * the noise, so of three only one is, as chance will have it, and the player's minute is as quiet as ever.
   */
  private withTheMovement(me: Being, ear: Ear): void {
    const voice = voiceOf(me);
    if (!voice || !arrives(voice, me, ear)) return;
    if (this.pace > 1.05 && !this.dice.chance(1 / this.pace)) return;
    if (!this.mayBegin(voice)) return;
    const nth = this.pick(voice);
    const pitch = pitchOf(me, voice);
    this.due.push({ at: this.now + OPENS, voice, from: me, nth, pitch, moving: true });
    if (voice.again)
      this.busy.set(me, this.now + OPENS + lengthOf(voice, nth) / pitch + this.dice.between(0.08, 0.45));
  }

  /** A dog that still barks when its first bark is over barks again. */
  private goOn(ear: Ear): void {
    for (const [me, until] of this.busy) {
      const barks = CALLING.has(me.actName) && !me.hidden && !me.gone;
      if (barks && this.now < until) continue;
      this.busy.delete(me);
      const voice = voiceOf(me);
      // Not when its movement is nearly at an end.
      const left = me.step?.do === 'stay' ? me.step.seconds - me.stepTime : 0;
      if (!barks || !voice || left < 0.5) continue;
      const long = this.utter(voice, me, ear);
      if (long > 0) this.busy.set(me, this.now + long + this.dice.between(0.08, 0.45));
    }
  }

  private mayBegin(voice: Voice): boolean {
    const { begun, now } = this;
    if (now < (this.free.get(voice.of) ?? 0)) return false;
    while (begun.length > 0 && begun[0] < now - WITHIN) begun.shift();
    if (begun.length >= MOST) return false;
    begun.push(now);
    return true;
  }

  // ---------------------------------------------------------------- of its own accord

  private ofItsOwnAccord(
    town: Town,
    inView: readonly Being[],
    count: number,
    passed: number,
    ear: Ear,
  ): void {
    const { dice, now } = this;
    if (now < this.birdsFrom) return;
    let all = 0;
    let one: Being | null = null;
    for (let k = 0; k < count; k++) {
      const me = inView[k] as Being;
      const voice = voiceOf(me);
      if (!voice || now < (this.free.get(voice.of) ?? 0)) continue;
      const often = wouldCall(town, me, voice) * this.missed(voice);
      if (often <= 0 || !arrives(voice, me, ear)) continue;
      all += often;
      // Each has its fair chance, whatever comes after it in the list.
      if (dice.roll() * all < often) one = me;
    }
    if (!one || !dice.chance(1 - Math.exp(-Math.min(all, 1 / LEAST) * passed))) return;
    const voice = voiceOf(one) as Voice;
    let long = this.utter(voice, one, ear);
    long = Math.max(long, this.fallIn(town, one, voice, long));
    const { least, more, mostly, hushed, hush } = QUIET;
    const quiet = dice.chance(hushed) ? dice.between(...hush) : least + more * dice.roll() ** mostly;
    this.birdsFrom = now + long + quiet;
  }

  /** 0 for a voice that has only just been heard, 1 for one that has not been heard for long. */
  private missed(voice: Voice): number {
    return Math.min(1, (this.now - (this.ended.get(voice.of) ?? -FORGOTTEN)) / FORGOTTEN);
  }

  /** Others of its flock answer, up to three of them, one a little after the other; how long that takes. */
  private fallIn(town: Town, first: Being, voice: Voice, long: number): number {
    const { dice } = this;
    let at = long * dice.between(0.35, 1);
    let end = 0;
    for (const m of first.company.members) {
      if (end > 0 && this.due.length >= 3) break;
      if (m === first || m.hidden || !m.seen || !dice.chance((voice.joins ?? 0) * 0.5)) continue;
      if (voiceOf(m) !== voice || wouldCall(town, m, voice) <= 0) continue;
      const nth = this.pick(voice);
      this.due.push({ at: this.now + at, voice, from: m, nth, pitch: pitchOf(m, voice) });
      end = at + lengthOf(voice, nth);
      at += dice.between(0.25, 1.1);
    }
    return end;
  }

  // ---------------------------------------------------------------- out of the ground

  private outOfTheGround(town: Town, ear: Ear): void {
    const { dice, now } = this;
    if (now < this.groundFrom) return;
    // The water has one clock, by which the fish rise and the frogs begin.
    const clock = town.companies.find((c) => c.sort.name === 'waters')?.clock;
    this.groundFrom = now + 2;
    if (!clock) return;
    const name = dice.pick(['frog', 'frog', 'toad', 'cricket'] as const);
    const voice = UNSEEN[name];
    const hour = within(clock, voice.hours) || (voice.always && inSeason(town.day, [voice.always]));
    if (!hour || !inSeason(town.day, voice.months)) return;
    const at = this.ground(town, voice, ear);
    if (!at) return;
    const long = name === 'frog' ? this.chorus(voice, at) : this.alone(voice, at, name === 'cricket');
    this.groundFrom = now + long + dice.between(voice.rests[0], voice.rests[1]);
  }

  /** A spot in view where such a one can sit. */
  private ground(town: Town, voice: Unseen, ear: Ear): Spot | null {
    const { land } = town;
    for (let k = 0; k < 10; k++) {
      const { x, y } = town.somewhereInSight(this.dice);
      const i = land.tile(x, y);
      if (i < 0 || !arrives(voice, { x, y, z: 0 }, ear)) continue;
      const depth = land.depthAt(x, y);
      // In the current of the river sits none.
      const still = depth > 0.005 && (land.shore[i] > 0 || land.ground[i] === G.Marsh);
      if (voice.wet ? still : depth <= 0 && land.ground[i] !== G.Closed) return { x, y, z: 0 };
    }
    return null;
  }

  /** One strikes up, the others fall in, each at its own height of voice; and all break off as one. */
  private chorus(voice: Voice, at: Spot): number {
    const { dice, now } = this;
    const long = dice.between(5, 9);
    for (let n = 4 + Math.floor(dice.roll() * 4); n > 0; n--) {
      const from = { x: at.x + dice.between(-1.4, 1.4), y: at.y + dice.between(-1, 1), z: 0 };
      const pitch = dice.between(0.88, 1.12);
      const pace = dice.between(0.95, 1.6);
      for (let t = this.due.length === 0 ? 0 : dice.between(0.5, 2.2); t < long; t += pace) {
        const nth = this.pick(voice);
        if (t + lengthOf(voice, nth) > long + 0.3) break;
        this.due.push({ at: now + t, voice, from, nth, pitch });
        t += dice.between(0, 0.3);
      }
    }
    return long;
  }

  /** A toad gives its long dull call once or twice; a cricket goes on for a while with the same one. */
  private alone(voice: Voice, from: Spot, goesOn: boolean): number {
    const { dice, now } = this;
    const pitch = dice.between(0.95, 1.05);
    const nth = this.pick(voice);
    let at = 0;
    for (let n = goesOn ? 3 + Math.floor(dice.roll() * 4) : 1 + Math.floor(dice.roll() * 2); n > 0; n--) {
      this.due.push({ at: now + at, voice, from, nth, pitch });
      at += lengthOf(voice, nth) / pitch + dice.between(0.2, goesOn ? 0.5 : 2.5);
    }
    return at;
  }

  // ---------------------------------------------------------------- the voice itself

  private fallDue(ear: Ear): void {
    const { now } = this;
    const later: Due[] = [];
    for (const one of this.due) {
      if (one.at > now) later.push(one);
      else if (now - one.at > 0.5) continue;
      else if (!one.moving || CALLING.has((one.from as Being).actName))
        this.utter(one.voice, one.from, ear, one);
    }
    this.due = later;
  }

  /** Lets one voice be heard and says for how many seconds, 0 when it is too far off. */
  private utter(voice: Voice, at: Being | Spot, ear: Ear, how?: { nth: number; pitch: number }): number {
    const being = 'who' in at ? at : null;
    if (being && (being.gone || being.hidden)) return 0;
    if (!arrives(voice, at, ear)) return 0;
    const far = metresTo(at, ear);
    const heard = voice.loud - 20 * Math.log10(far);
    const nth = how?.nth ?? this.pick(voice);
    const pitch = how?.pitch ?? (being ? pitchOf(being, voice) : 1);
    const long = lengthOf(voice, nth) / pitch;
    this.ended.set(voice.of, this.now + long);
    this.free.set(voice.of, this.now + long + (voice.pause ?? 0) * this.dice.between(0.7, 1.4));
    const aside = ((at.x - ear.x) * METRES) / far;
    this.out.push({ voice: voice.of, nth, pitch, heard, far, aside, who: being?.who ?? 0 });
    return long;
  }

  /** One of the calls of a voice, and not the same as last time where there is another. */
  private pick(voice: Voice): number {
    const { last, dice } = this;
    const n = CALLS[voice.of]?.length ?? 1;
    const before = last.get(voice.of) ?? -1;
    let nth = Math.min(n - 1, Math.floor(dice.roll() * n));
    if (nth === before && n > 1) nth = (nth + 1) % n;
    last.set(voice.of, nth);
    return nth;
  }
}

/** The voice of somebody, or null if it has none. */
export function voiceOf(me: Being): Voice | null {
  return VOICES[me.kind.name] ?? VOICES[me.coat] ?? null;
}

/** Its own height of voice, always the same: a big one is deeper than a small one, and no two are alike. */
export function pitchOf(me: Being, voice: Voice): number {
  const [small, large] = me.kind.size;
  const size = (2 * me.size) / (small + large);
  return (voice.pitch ?? 1) * size ** -0.6 * (0.95 + 0.1 * scatter(me.seed, 91));
}

/** How often in a second somebody would call of its own accord now, 0 for not at all. */
export function wouldCall(town: Town, me: Being, voice: Voice): number {
  const fled = me.air && me.alarm >= Alarm.Go;
  const every = fled ? (voice.fled ?? voice.flies) : me.air ? voice.flies : voice.stands;
  if (every === undefined || SILENT.has(me.actName)) return 0;
  if (!inSeason(town.day, voice.months)) return 0;
  // Fear has no hours.
  if (!fled && voice.hours && !within(me.clock, voice.hours)) return 0;
  let often = (0.5 + me.temper.lively) / every;
  if (voice.most && inSeason(town.day, voice.most)) often *= BEST;
  if (!fled && !voice.noon && town.weather.heat > HOT && within(me.clock, NOON)) often *= NOON_SHARE;
  return often;
}

const lengthOf = (voice: Voice, nth: number): number => CALLS[voice.of]?.[nth]?.[1] ?? 1;

function metresTo(at: Spot, ear: Ear): number {
  return METRES * Math.hypot(at.x - ear.x, at.y - ear.y, Math.max(1, ear.high - at.z));
}

/** Whether a voice is heard from there; nothing is from beyond the edge of the picture. */
function arrives(voice: Voice, at: Spot, ear: Ear): boolean {
  const seen =
    Math.abs(at.x - ear.x) < ear.halfW + EDGE && Math.abs(at.y - RISE * at.z - ear.y) < ear.halfH + EDGE;
  return seen && metresTo(at, ear) <= reachOf(voice);
}

/** From how many metres away a voice is still heard above the hum of the country. */
export function reachOf(voice: Voice): number {
  const known = REACH.get(voice);
  if (known !== undefined) return known;
  const tones = CALLS[voice.of] ?? [[0, 1, 1]];
  const khz = (tones.reduce((sum, call) => sum + call[2], 0) / tones.length) * (voice.pitch ?? 1);
  let near = 1;
  let far = FARTHEST;
  while (far - near > 0.5) {
    const at = (near + far) / 2;
    if (voice.loud - 20 * Math.log10(at) - at * swallowed(khz) >= HUM) near = at;
    else far = at;
  }
  REACH.set(voice, near);
  return near;
}
const REACH = new Map<Voice, number>();
