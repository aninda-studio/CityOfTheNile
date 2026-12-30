// SPDX-License-Identifier: GPL-3.0-or-later
//
// The dogs of the place. Every fifth home or so has one; hounds lie by the doors of the great and by the
// hunters' huts. A dog sleeps in the dust beside its door, trots its round in the cool of the morning with
// its nose to the ground, lies in the shade through the heat, and is up and about in the evening: it meets
// others, begs from whoever sits before the house, goes at the heel of its people. When a jackal comes near
// it runs at it and barks, and the barking spreads from yard to yard. At people who live elsewhere it barks as
// well, from where no hand reaches it. In winter there are puppies.
//
// From the cards of dog and hound and from part 4 of docs/research/life/animals-kept.md; seconds, distances
// and the chase at play are guesses.
import type { Building, BuildingId } from '../../core/types';
import type { Being } from '../being';
import type { Clock } from '../clock';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import { OFF_THE_BRINK, type Spot } from '../places';
import { scatter } from '../scatter';
import { follow, go, goInto, type Row, stay } from '../steps';
import { ageOfOne, counted, line, placeOf, type Traits, temperOf } from '../telling';
import type { Town } from '../town';
import type { BeingCard, Words } from '../types';
import { turnBetween } from '../walk';
import type { Why } from '../whys';
import { atTheBelly, type Hours, inLegs, toTheBelly, towards, within } from './common';
import { atTheWall, backToTheWall, type Ground, groundNear, type WallSpot } from './grounds';
import { chosen, homes, isGreat, leftBy, likelihood } from './keeps';
import { type Births, from } from './presence';

/** Up from five to past ten in the evening; few are awake just before the sun. */
const AWAKE: readonly Hours[] = [[5, 22.2]];
/** Through the heat about half of them lie in the shade. */
const HEAT: readonly Hours[] = [[9, 16]];
/** When puppies are up: the rest of the time they lie in one heap. */
const PUPPIES_UP: readonly Hours[] = [
  [7, 11],
  [16, 18.6],
];
const PUPPIES: Births = { born: from(12, 1, 2, 10), stays: 60 };

/** What it goes to see on its round, best first; and where it drinks. */
const ROUNDS: readonly Ground[] = ['heap', '@market', '@bakery', '@granary', 'rubbish', 'road'];
const WATER: readonly Ground[] = ['@well', 'bank'];
/** Tiles from its door that a round takes it at most: near by nearly always. */
const HOME_RANGE = [9, 22] as const;
const FAR_AFIELD = 0.15;

/** It goes where people go, over their roads and dikes, and swims only after something. */
const DRY = 'person';

/** Those that no dog lets come near. */
const WILD: ReadonlySet<string> = new Set(['jackal', 'fox', 'hyena', 'junglecat', 'mongoose', 'hare']);
const isWild = (m: Being): boolean => WILD.has(m.kind.name);
const SMELLS = 6.5;
/** One that lies flat is smelt only from so near. */
const SMELLS_FLAT = 1.2;
/** A dog guards what is its own: so many tiles round its door, and round where it stands when it smells one. */
const GUARDS = 14;
/** For so many seconds it leaves a beast in peace that it has seen off, and those that were with it. */
const LETS_BE = 80;
/**
 * People who pass its door: a stranger is one whose own place lies so many tiles off; it barks when one is so near to
 * itself and to its door, once, and then knows them for so many seconds. The bold are quicker to it: [guess].
 */
const STRANGER = { from: 10, near: 2.8, door: 4.5, knows: 700, rests: 160, chance: [0.15, 0.55] } as const;
const isOnTheWay = (m: Being): boolean => m.kind.set === 'people' && m.step?.do === 'go' && !m.hidden;
/** Nearer than this a stranger could lay hands on it. */
const OUT_OF_REACH = 1.1;
/** So far the barking of one is taken up by the next, in tiles; and so many seconds each is quiet after it. */
const HEARS = 14;
const QUIET_AFTER = 24;
/** The howling of a jackal carries farther; so many of the dogs that hear it answer: [guess]. */
const HEARS_HOWL = 40;
const ANSWERS_HOWL = 0.6;

/** The homes that have a dog, those of the rich that have hounds, and those whose bitch has puppies: [guess]. */
const HOMES_WITH_DOG = 0.28;
const RICH_WITH_HOUNDS = 0.35;
const HOMES_WITH_PUPPIES = 0.24;
/** From about 1900 BC on nearly every second one is of the small short-legged kind. */
const SMALL_KIND = 0.45;

export class Dogs extends Company {
  /** When and how loudly one of them barked last, and where. */
  bark = { at: -99, loud: 0, x: 0, y: 0 };

  override muster(): void {
    const { town, building: b, seed } = this;
    if (!b || b.built < 1) return;
    const hounds = houndsAt(town, b);
    const one = hounds === 0;
    const small = town.age >= 7 && scatter(seed, 50) < SMALL_KIND;
    this.keep('dog', small ? 'cur' : 'dog', one ? 1 : 0);
    this.keep('hound', 'hound', hounds);
    const litter = one && b.type === 'house' && chosen(town, b, 'litter', HOMES_WITH_PUPPIES);
    const most = litter ? 3 + Math.floor(scatter(seed, 51) * 3) : 0;
    this.keepYoung('puppy', 'puppy', most, PUPPIES, () => scatter(seed, 52));
  }

  /** Their rounds are part of the day, and the hours in which half of them lie about are the longest of it. */
  override readonly goesOn = 0.6;
  override haste(clock: Clock): number {
    return within(clock, HEAT) ? 0.4 : 0.75;
  }

  get awake(): boolean {
    return within(this.clock, AWAKE);
  }

  override *depart(me: Being): Row {
    const b = this.building;
    if (b) yield goInto(b, 'home');
    else yield* super.depart(me);
  }

  override *live(me: Being): Row {
    const { dice } = me;
    // Some are out and about all day, others sleep through most of it.
    const lazy = 1 - me.temper.lively;
    if (me.role === 'puppy') yield* this.puppy(me);
    else if (!this.awake) {
      yield* this.toBed(me);
      yield stay('sleep', dice.between(25, 50), 'sleep', { until: () => this.awake });
    } else if (this.member('puppy') && dice.chance(0.6)) yield* this.nurses(me);
    else if (me.role === 'hound' && dice.chance(0.2 + 0.75 * lazy)) yield* this.byTheDoor(me);
    else if (within(this.clock, HEAT) && dice.chance(0.1 + 0.8 * lazy)) yield* this.inTheShade(me);
    else if (dice.chance(0.7 * lazy - 0.2)) yield* this.naps(me);
    else yield* this.aboutTown(me);
  }

  // ---------------------------------------------------------------- at home

  /** Where the picture shows them, or along the wall to both sides of the door, the best first; and the state of the land they are for. */
  private beds: readonly (Spot | WallSpot)[] = [];
  private bedsFor = -1;

  /** Its bed: in the dust against the wall, beside the door; the others of the house lie in a row with it. */
  bedOf(me: Being): Spot | null {
    const { town, building: b } = this;
    if (!b) return null;
    if (this.bedsFor !== town.land.rev) {
      this.bedsFor = town.land.rev;
      const drawn = town.places.works(b).filter((p) => p.who === 'dog');
      this.beds = drawn.length > 0 ? drawn : atTheWall(town, b, DRY);
    }
    const at = this.beds[me.role === 'hound' ? me.n : 0] ?? this.beds[0];
    if (!at) return null;
    return 'open' in at ? backToTheWall(me, at) : at;
  }

  /** To its bed, or, when it is there already, round until it lies as it should. */
  private *toBed(me: Being): Row {
    const bed = this.bedOf(me);
    if (!bed) return;
    const away = me.hidden || me.distanceTo(bed.x, bed.y) > 0.12;
    if (away || Math.abs(turnBetween(me.heading, bed.face)) > 0.6)
      yield go(bed, 'home', { near: 0.06, by: DRY });
  }

  /** The hound beside the chair, or where the chair would be: it lies, sits, gets up, stretches its legs. */
  private *byTheDoor(me: Being): Row {
    const { dice } = me;
    if (dice.chance(0.25) && (yield* this.atHeel(me))) return;
    yield* this.toBed(me);
    yield stay(dice.pick(['lie', 'lie', 'sit', 'sleep']), dice.between(12, 32), 'home');
    if (dice.chance(0.3)) yield stay('scratch', dice.between(2, 3.5), 'scratch');
    if (dice.chance(0.4)) yield stay('sit', dice.between(4, 10), 'watch');
  }

  private *naps(me: Being): Row {
    const { dice } = me;
    yield* this.toBed(me);
    yield stay(dice.chance(0.6) ? 'sleep' : 'lie', dice.between(14, 36), 'rest', {
      until: () => !this.awake,
    });
  }

  /** Flat on its side, or with its head up where it sees who goes by; between two naps it scratches. */
  private *inTheShade(me: Being): Row {
    const { dice } = me;
    const door = this.home;
    const shade = door && this.shadeNear(me, door);
    if (shade && me.distanceTo(shade.x, shade.y) > 1.2) yield go(shade, 'shade', { near: 0.1, by: DRY });
    else if (!shade) yield* this.toBed(me);
    yield stay(dice.chance(0.6) ? 'sleep' : 'lie', dice.between(14, 36), 'shade', {
      until: () => !this.awake,
    });
    if (dice.chance(0.45)) yield stay('scratch', dice.between(1.8, 3.5), 'scratch');
    if (dice.chance(0.25)) yield stay('shake', 1.4, 'shake');
  }

  private shadeNear(me: Being, at: { x: number; y: number }): Spot | null {
    return this.town.places.near('shade', at.x, at.y, me.dice, {
      reach: 5,
      by: DRY,
      room: me.room,
      roam: 0.3,
    });
  }

  /** Before its own door. */
  private get home(): { x: number; y: number } | null {
    const { building: b, town } = this;
    if (!b) return null;
    const { outX, outY } = town.places.door(b);
    return { x: outX, y: outY };
  }

  /** The bitch lies on her side, and the little ones are at her. */
  private *nurses(me: Being): Row {
    const { dice } = me;
    yield* this.toBed(me);
    yield stay(dice.chance(0.6) ? 'lie' : 'sleep', dice.between(15, 40), 'nurse');
  }

  // ---------------------------------------------------------------- the round, others, and people

  /** One of the things that a dog has in mind, as often as they come: the rest is noses. */
  private *aboutTown(me: Being): Row {
    const { dice, clock } = this;
    const evening = clock.between(16, 22.2);
    const wish = dice.roll();
    if (wish < 0.24 && (yield* this.atHeel(me))) return;
    if (wish < (evening ? 0.46 : 0.32) && (yield* this.meets(me))) return;
    // The bold ones are there whenever somebody sits down to eat.
    const begs = 0.5 + 0.24 * me.temper.bold;
    if (wish < begs && (yield* this.begs(me))) return;
    if (wish < begs + 0.08) {
      yield* this.toBed(me);
      yield stay('sit', dice.between(5, 14), 'watch');
      return;
    }
    yield* this.round(me);
  }

  /** From its door to the heap, the market, the granary, in legs, with its nose down; there it noses about. */
  private *round(me: Being): Row {
    const { town, home } = this;
    const { dice } = me;
    if (!home) return;
    const drinks = dice.chance(0.2);
    const goal = this.goal(me, home, drinks ? WATER : ROUNDS);
    if (!goal) {
      yield stay('sit', dice.between(5, 12), 'watch');
      return;
    }
    yield* inLegs(me, town, goal, {
      why: 'round',
      by: DRY,
      pace: 1,
      leg: 2.6,
      goes: () => this.awake,
      stop: () => {
        const act = dice.chance(0.7) ? 'sniff' : 'alert';
        return stay(act, dice.between(0.8, 2.6), act);
      },
    });
    if (!me.arrived) return;
    if (drinks) {
      yield stay('drink', dice.between(3, 6), 'drink');
      return;
    }
    yield stay('sniff', dice.between(1.5, 4), 'sniff');
    if (dice.chance(0.45)) yield stay('dig', dice.between(1.5, 4), 'dig');
    if (dice.chance(0.4)) yield stay('eat', dice.between(3, 7), 'eat');
    // Where there is something to be had and one sees who comes, it stays for a while.
    if (dice.chance(0.6)) yield stay(dice.pick(['lie', 'lie', 'sit']), dice.between(8, 24), 'watch');
  }

  private goal(me: Being, home: { x: number; y: number }, grounds: readonly Ground[]): Spot | null {
    const { town } = this;
    const { dice } = me;
    const first = Math.floor(dice.roll() ** 1.4 * grounds.length);
    for (const reach of dice.chance(FAR_AFIELD) ? HOME_RANGE.slice(1) : HOME_RANGE)
      for (let k = 0; k < grounds.length; k++) {
        const spot = groundNear(town, grounds[(first + k) % grounds.length], home.x, home.y, dice, {
          reach,
          by: DRY,
          roam: 0.75,
          room: me.room,
          least: 1.5,
          afoot: true,
          brink: grounds === WATER ? 0 : OFF_THE_BRINK,
        });
        if (spot) return spot;
      }
    return null;
  }

  /** Whether it gets to a point without wetting its feet. */
  private dryTo(me: Being, x: number, y: number): boolean {
    const { door } = me;
    return this.town.ways.joined(DRY, door ? door.outX : me.x, door ? door.outY : me.y, x, y);
  }

  /** Those of its people who are out of doors and near. */
  private folk(me: Being, so: (m: Being) => boolean): Being | null {
    const { town, site } = this;
    let best: Being | null = null;
    let least = 9;
    for (const m of town.company('households', site)?.members ?? []) {
      if (m.hidden || m.leaving || m.gone || m.door || !so(m)) continue;
      const far = me.distanceTo(m.x, m.y);
      if (far >= least || !this.dryTo(me, m.x, m.y)) continue;
      least = far;
      best = m;
    }
    return best;
  }

  /** Behind somebody of its house who is on the way somewhere, to the right or to the left, not always the same. */
  private *atHeel(
    me: Being,
  ): Generator<ReturnType<typeof stay> | ReturnType<typeof follow>, boolean, boolean> {
    const { dice } = me;
    const whom = this.folk(me, (m) => m.step?.do === 'go');
    if (!whom) return false;
    yield follow(whom, dice.between(14, 34), 'heel', {
      behind: dice.between(0.22, 0.34),
      side: (dice.chance(0.5) ? 1 : -1) * dice.between(0.12, 0.24),
      until: () => whom.hidden || whom.gone || whom.door !== null || !this.awake,
    });
    yield stay('sit', dice.between(3, 8), 'watch', whom.gone ? {} : { face: towards(me, whom) });
    return true;
  }

  /** Sits down before somebody who sits or eats, and looks at them. */
  private *begs(me: Being): Generator<ReturnType<typeof stay> | ReturnType<typeof go>, boolean, boolean> {
    const { dice } = me;
    const whom = this.folk(me, (m) => m.step?.do === 'stay' && m.actName !== 'sleep');
    if (!whom) return false;
    const a = whom.heading + dice.between(-0.7, 0.7);
    const far = 0.36 + whom.room;
    const spot = { x: whom.x + Math.cos(a) * far, y: whom.y + Math.sin(a) * far };
    if (!this.town.ways.open(DRY, spot.x, spot.y)) return false;
    yield go(spot, 'beg', { near: 0.12, by: DRY });
    if (!me.arrived) return true;
    const until = (): boolean => whom.hidden || whom.gone || whom.step?.do !== 'stay';
    yield stay('sit', dice.between(5, 13), 'beg', { face: towards(me, whom), until });
    if (dice.chance(0.3) && !until()) yield stay('eat', dice.between(1.5, 3), 'eat');
    return true;
  }

  /** Two sniff at one another; and now and then one makes off, and the other after it, until they are tired. */
  private *meets(me: Being): Generator<ReturnType<typeof stay> | ReturnType<typeof go>, boolean, boolean> {
    const { town } = this;
    const { dice } = me;
    const other = this.another(me);
    if (!other) return false;
    const a = towards(other, me);
    const far = (me.length + other.length) * 0.5;
    yield go({ x: other.x + Math.cos(a) * far, y: other.y + Math.sin(a) * far }, 'meet', {
      near: 0.1,
      by: DRY,
    });
    if (other.gone || other.step?.do !== 'stay' || me.distanceTo(other.x, other.y) > far + 0.4) return true;
    const long = dice.between(2, 4.5);
    town.interrupt(other, sniffsAt(other, me, long));
    yield stay('sniff', long, 'meet', { face: towards(me, other) });
    if (!dice.chance(0.45) || other.gone) return true;
    // Down on its elbows, up and away.
    yield stay('crouch', 0.9, 'play', { face: towards(me, other) });
    town.interrupt(other, after(other, me));
    for (let k = 0; k < 3; k++) {
      const to = town.awayFrom(me, other, 2.6);
      if (to) yield go(to, 'play', { pace: dice.between(3.5, 5.5), near: 0.4 });
    }
    yield stay('stand', dice.between(1.5, 3), 'pant');
    return true;
  }

  /** The nearest dog of another house that is awake and has nothing better to do. */
  private another(me: Being): Being | null {
    let best: Being | null = null;
    let least = 9;
    for (const c of dogsOf(this.town)) {
      if (c === this || !c.awake) continue;
      for (const m of c.members) {
        if (m.role === 'puppy' || m.hidden || m.leaving || m.step?.do !== 'stay') continue;
        if (m.actName === 'sleep' || m.alarm > 0) continue;
        const far = me.distanceTo(m.x, m.y);
        if (far >= least || far < 0.5 || !this.dryTo(me, m.x, m.y)) continue;
        least = far;
        best = m;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- barking

  /** Smells what is wild, sees who does not belong here, and hears the other dogs. */
  override think(): void {
    const { town } = this;
    if (town.seconds - this.bark.at < 6) return;
    for (const me of this.members) {
      if (me.role === 'puppy' || me.hidden || me.leaving) continue;
      const beast = this.smells(me);
      if (beast) {
        this.knows(beast);
        this.bark = { at: town.seconds, loud: 1, x: me.x, y: me.y };
        town.interrupt(me, this.seesOff(me, beast));
        return;
      }
      const stranger = this.stranger(me);
      if (stranger) {
        this.scolded = town.seconds;
        // At night one is enough to wake them all.
        const night = !within(this.clock, AWAKE);
        this.bark = { at: town.seconds, loud: night ? 1 : 0.6, x: me.x, y: me.y };
        town.interrupt(me, this.scolds(me, stranger));
        return;
      }
      if (this.hears(me)) return;
    }
  }

  /** Those that it has seen off, and people whom it has looked over, and when. */
  private readonly known = new WeakMap<Being, number>();
  private knows(beast: Being): void {
    for (const m of beast.company.members) this.known.set(m, this.town.seconds);
  }

  private smells(me: Being): Being | null {
    const { town, home } = this;
    if (!home) return null;
    // Asleep it needs one that comes very near.
    const reach = me.actName === 'sleep' ? SMELLS * 0.55 : SMELLS;
    const n = town.crowd.around(me.x, me.y, reach, NEAR, NEAR.length, isWild);
    for (let k = 0; k < n; k++) {
      const beast = NEAR[k];
      if (beast.actName === 'under' || beast.leaving) continue;
      if (town.seconds - (this.known.get(beast) ?? -99) < LETS_BE) continue;
      if (Math.hypot(beast.x - home.x, beast.y - home.y) > GUARDS) continue;
      if (me.distanceTo(beast.x, beast.y) < (beast.actName === 'crouch' ? SMELLS_FLAT : reach)) return beast;
    }
    return null;
  }

  /** When it barked at somebody last. */
  private scolded = -999;

  /** Somebody on the way past its door who lives, or keeps beasts, elsewhere; it makes up its mind once about each. */
  private stranger(me: Being): Being | null {
    const { town, home } = this;
    const { from: far, near, door, knows, rests, chance } = STRANGER;
    if (!home || me.actName === 'sleep' || town.seconds - this.scolded < rests) return null;
    const n = town.crowd.around(me.x, me.y, near, NEAR, NEAR.length, isOnTheWay);
    for (let k = 0; k < n; k++) {
      const who = NEAR[k];
      if (Math.hypot(who.x - home.x, who.y - home.y) > door) continue;
      if (town.seconds - (this.known.get(who) ?? -9999) < knows) continue;
      this.known.set(who, town.seconds);
      const b = who.company.building;
      if (b) {
        const { outX, outY } = town.places.door(b);
        if (Math.hypot(outX - home.x, outY - home.y) < far) continue;
      }
      const [least, more] = chance;
      if (me.dice.chance(least + more * me.temper.bold)) return who;
    }
    return null;
  }

  /** It keeps its distance, tail down, and barks once or twice at whoever goes by. */
  private *scolds(me: Being, who: Being): Row {
    const { town } = this;
    const { dice } = me;
    const gone = (): boolean => who.gone || who.hidden;
    yield stay('alert', dice.between(0.3, 0.8), 'alert', { face: towards(me, who) });
    for (let k = dice.chance(0.5) ? 2 : 1; k > 0 && !gone(); k--) {
      const to = me.distanceTo(who.x, who.y) < OUT_OF_REACH ? town.awayFrom(me, who, 0.9) : null;
      if (to) yield go(to, 'stranger', { pace: 1.3, near: 0.15, by: DRY });
      yield stay('call', dice.between(1.2, 2.2), 'stranger', { face: towards(me, who) });
    }
    yield stay('alert', dice.between(2, 5), 'watch', { face: towards(me, who) });
  }

  /** The howl that it has heard last. */
  private howl = -99;

  /** The barking of another is taken up, a little less loud every time, and dies away; and a jackal's howl is answered. */
  private hears(me: Being): boolean {
    const { town } = this;
    if (town.seconds - this.bark.at < QUIET_AFTER) return false;
    const far = town.howl;
    if (far.at !== this.howl && town.seconds - far.at > 1.5) {
      this.howl = far.at;
      const near = town.seconds - far.at < 5 && me.distanceTo(far.x, far.y) < HEARS_HOWL;
      if (near && me.dice.chance(ANSWERS_HOWL)) {
        this.bark = { at: town.seconds, loud: 0.8, x: me.x, y: me.y };
        town.interrupt(me, answers(me, Math.atan2(far.y - me.y, far.x - me.x), 'howl'));
        return true;
      }
    }
    for (const c of dogsOf(town)) {
      const { at, loud, x, y } = c.bark;
      const since = town.seconds - at;
      if (c === this || since < 0.6 || since > 3 || loud < 0.35 || me.distanceTo(x, y) > HEARS) continue;
      this.bark = { at: town.seconds, loud: loud * 0.72, x: me.x, y: me.y };
      const face = Math.atan2(y - me.y, x - me.x);
      town.interrupt(me, me.dice.chance(loud) ? answers(me, face) : listens(me, face));
      return true;
    }
    return false;
  }

  /** Runs at it, stands and barks, runs again, until it is gone or too far off. From behind a wall it only barks. */
  private *seesOff(me: Being, beast: Being): Row {
    const { town } = this;
    const { dice } = me;
    const [x, y] = [me.x, me.y];
    const gone = (): boolean => beast.gone || beast.hidden || beast.actName === 'under';
    yield stay('alert', dice.between(0.4, 0.9), 'alert', { face: towards(me, beast) });
    for (let k = 0; k < 4 && !gone(); k++) {
      const far = me.distanceTo(beast.x, beast.y);
      if (far > SMELLS * 1.6 || Math.hypot(beast.x - x, beast.y - y) > GUARDS) break;
      const part = 1 - 1.5 / far;
      const to = { x: me.x + (beast.x - me.x) * part, y: me.y + (beast.y - me.y) * part };
      const straight = far > 2 && town.ways.line(me.kind.walker, me.x, me.y, to.x, to.y, far * 40);
      if (straight) yield go(to, 'guard', { pace: 4.5, near: 0.3 });
      town.frighten(beast, me, me.distanceTo(beast.x, beast.y) < 3 ? Alarm.Flee : Alarm.Go);
      this.knows(beast);
      this.bark = { at: town.seconds, loud: 1, x: me.x, y: me.y };
      yield stay('call', dice.between(1.4, 2.8), 'guard', { face: towards(me, beast) });
    }
    yield stay('alert', dice.between(1.5, 4), 'watch', { face: towards(me, beast) });
  }

  // ---------------------------------------------------------------- puppies

  /** Asleep in one heap beside the bed; and then awake all at once: they tumble, pounce, run and sit down. */
  private *puppy(me: Being): Row {
    const { town, clock, building: b } = this;
    const { dice } = me;
    const mother = this.member('dog');
    const bed = (mother && this.bedOf(mother)) ?? this.home;
    if (!bed) return;
    if (!within(clock, PUPPIES_UP) || dice.chance(0.18)) {
      // At her belly when she lies on her bed, else side by side before it.
      const hers = (): Spot | null => {
        if (!mother || mother.hidden || mother.distanceTo(bed.x, bed.y) > 0.25) return null;
        return ['lie', 'sleep'].includes(mother.actName) ? atTheBelly(me, mother, town, me.n) : null;
      };
      const wall = b ? town.places.door(b).face : -Math.PI / 2;
      const along = (me.n - 1.5) * 0.035;
      const at = hers() ?? {
        x: bed.x - Math.cos(wall) * 0.1 - Math.sin(wall) * along,
        y: bed.y - Math.sin(wall) * 0.1 + Math.cos(wall) * along,
        face: wall + dice.between(-0.4, 0.4),
      };
      if (me.hidden || !mother) yield go(at, 'heap', { near: 0.015, pace: 1.6 });
      else if (me.distanceTo(at.x, at.y) > 0.025) yield* toTheBelly(me, mother, at, 1.6);
      // She has come home, or has rolled over: it crawls after her.
      const until = (): boolean => {
        const there = hers();
        return there !== null && me.distanceTo(there.x, there.y) > 0.03;
      };
      yield stay('sleep', dice.between(12, 30), 'sleep', { face: at.face, until });
      return;
    }
    const others = this.members.filter((m) => m.role === 'puppy' && m !== me && !m.hidden);
    const wish = dice.roll();
    if (wish < 0.35 && others.length > 0) {
      const other = dice.pick(others);
      yield follow(other, dice.between(1.5, 4), 'play', { behind: 0.09, side: dice.between(-0.05, 0.05) });
      yield stay('pounce', 0.8, 'play', { face: towards(me, other) });
    } else if (wish < 0.7) {
      const spot = town.spotAround(me, bed.x, bed.y + 0.25, 0.75, 0.02);
      if (spot) yield go(spot, 'play', { pace: dice.between(1, 3.5), near: 0.04 });
    }
    yield stay(dice.pick(['sit', 'sniff', 'scratch', 'crouch', 'shake']), dice.between(0.8, 3), 'play');
  }

  override card(me: Being): Partial<BeingCard> {
    const b = this.building;
    const litter = this.count((m) => m.role === 'puppy');
    if (me.role === 'puppy') return { lines: [counted('puppy', litter)] };
    const lines: Words[] = [];
    if (b && me.role === 'hound')
      lines.push(
        counted(
          'hound',
          this.count((m) => m.role === 'hound'),
          placeOf(b),
        ),
      );
    else if (b) lines.push(line('dog', placeOf(b)));
    if (litter > 0) lines.push(counted('bitch', litter));
    const traits: Traits = { bold: 'bold.dog', lazy: 'lazy.dog' };
    const outdoors: Traits = me.role === 'hound' ? traits : { ...traits, lively: 'lively.dog' };
    // With puppies to nurse she keeps no habits of her own.
    return { lines: [...lines, ...ageOfOne(me), ...(litter > 0 ? [] : temperOf(me, outdoors))] };
  }
}

const NEAR: Being[] = new Array(16);

function* sniffsAt(me: Being, other: Being, seconds: number): Row {
  yield stay('sniff', seconds, 'meet', { face: towards(me, other) });
}

function* after(me: Being, other: Being): Row {
  yield follow(other, me.dice.between(3, 6), 'play', { behind: 0.3, side: me.dice.between(-0.2, 0.2) });
  yield stay('stand', me.dice.between(1, 3), 'pant');
}

function* listens(me: Being, face: number): Row {
  yield stay('alert', me.dice.between(1.5, 3), 'listen', { face });
}

function* answers(me: Being, face: number, why: Why = 'bark'): Row {
  const { dice } = me;
  yield stay('alert', dice.between(0.3, 1.1), 'listen', { face });
  yield stay('call', dice.between(1.2, 2.8), why, { face });
}

const dogsOf = (town: Town): Dogs[] => town.companies.filter((c): c is Dogs => c instanceof Dogs);

/**
 * Where hounds lie, and how many: [guess] but for the three or four of a great house. There are a few of them on a
 * map, always fewer than dogs: about every third house of a rich man has some.
 */
function houndsAt(town: Town, b: Building): number {
  if (b.built < 1 || likelihood('hound', town.age, true) <= 0) return 0;
  const draw = scatter(b.id, 54, town.seed);
  if (b.type === 'huntersCamp') return town.age >= 3 ? 2 : 0;
  if (b.type === 'expeditionOffice') return 1;
  if (b.type === 'court') return draw < 0.3 ? 1 : 0;
  if (town.age < 3 && draw > 0.2) return 0;
  if (b.type === 'townCentre') return 1 + Math.floor(draw * 2.4);
  if (b.type !== 'house' || !isGreat(town, b) || draw >= RICH_WITH_HOUNDS) return 0;
  const [least, more] = b.level === 5 ? [2, 3] : [1, 2];
  return least + Math.floor((draw / RICH_WITH_HOUNDS) * more);
}

/** Buildings beside the homes of the great that have hounds. */
const WITH_HOUNDS: readonly BuildingId[] = ['huntersCamp', 'expeditionOffice', 'court'];

export const DOGS: CompanyKind = {
  name: 'dogs',
  ofBuildings: true,
  sites: (town) => {
    const share = HOMES_WITH_DOG * leftBy(town);
    const at = homes(town).filter((b) => houndsAt(town, b) > 0 || chosen(town, b, 'dog', share));
    for (const type of WITH_HOUNDS) at.push(...town.buildings(type).filter((b) => houndsAt(town, b) > 0));
    at.push(...town.buildings('guardPost').filter((b) => b.built >= 1));
    return at.map((b) => b.id);
  },
  found: (town, site, sort) => new Dogs(town, site, sort),
};
