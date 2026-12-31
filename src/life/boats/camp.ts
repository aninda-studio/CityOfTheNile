// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where those of a crew sleep for whom there is no room to lie on board: on the bank beside their ship, each on a mat of
// his own. In the evening he carries it ashore, spreads it and sits there with the others until it is dark; in the
// morning he rolls it up and goes back on board with it. That a crew spends the evening on the bank stands in
// docs/research/life/ranks.md 2.7, crew ("a fire on the bank"); that some of them slept there, on mats, and how they lay,
// are guesses. They have no fire yet.
import { outOf } from '../afloat';
import type { Being } from '../being';
import { type Laid, thingAt } from '../laid';
import { G } from '../land';
import { DOWN, UP } from '../loads';
import { scatter } from '../scatter';
import { aboard, ashore, type Deck, type Point, type Row, type Step } from '../steps';
import type { Town } from '../town';
import type { Why } from '../whys';
import { Bank, CELL, type Goes } from './bank';
import { goesOver, onTheBank, overRail, pointOf, seatsOf, toTheRail, whereOn } from './crew';
import { besideLine } from './lines';
import { isAtTree, type Mooring, OPEN } from './mooring';

/** Where somebody lies on the bank, and over which place of her rail he goes there. */
interface Bed {
  readonly at: Point & { readonly face: number };
  readonly rail: Deck;
  /** Null as long as it has not been spread. */
  mat: Laid | null;
}

type At = Pick<Point, 'x' | 'y'>;

/** How a rolled mat is borne: its name among the loads, and where on him. */
const ROLLED = ['mat', 'shoulder'] as const;
/** No mat lies nearer to the rail than that, in tiles: there everybody goes past. */
const OFF = 0.7;
/**
 * What he likes: a place near to the others, more than one near to the ship; a short way over her deck; and not to lie
 * in rank and file.
 */
const LIKES = { others: 0.8, deck: 0.6, chance: 0.35, turns: 0.45 };
/** Room for each of them along his mat and across it, from middle to middle; half of the mat itself; and a foot beside it. */
const ROOM = { along: 0.46, across: 0.23 };
const HALF = { long: 0.17, broad: 0.075 };
const FOOT = 0.055;
/** So far a mat keeps from the rope, from a trunk and from other people. */
const CLEAR = { rope: 0.25, trees: 0.22, people: 0.12 };
/** And so much open floor he needs to all sides on the ground of a dock, along his mat and on the way there. */
const FLOOR = { lies: 0.08, goes: 0.04 };
/** Water through which he wades to get there, and swims a stroke or two where it is deeper; and what will stand beside his mat in a moment. */
const WADES = 0.2;
const WET = 0.02;
/** So far from her side he wades past her; but so near to the place where he steps down he is still close to it. */
const HULL = 0.04;
const STEPS_DOWN = { within: 0.32, hull: -0.05 };
/** Ground over which nobody goes there: what has been sown; nor so near to a trunk. */
const BARRED: ReadonlySet<number> = new Set([G.Sown, G.Growing, G.Ripe]);
const TRUNKS = 0.12;
/** From so far off he spreads his mat, and rolls it up. */
const BESIDE = 0.2;
/** Seconds between two of them who go one behind the other; and between the last word and lying down. */
const APART = 2.6;
const TURNS_IN = 1;
/** With somebody so near he has a word. */
const HEARS = 0.9;
/** Where no place has been found nobody looks for one again within so many seconds. */
const LATER = 60;

export class Camp {
  private readonly beds = new Map<Being, Bed>();
  /** Before that nobody goes, over the rail or back; and nobody looks for a place again. */
  private goesAt = 0;
  private looksAt = 0;

  /** `isFloor`: whether there is open floor round a point on the ground of the dock at which she lies. */
  constructor(
    private readonly boat: Being,
    private readonly rope: Mooring,
    private readonly isFloor: (at: At, room: number) => boolean,
  ) {}

  private get town(): Town {
    return this.boat.company.town;
  }

  /** Somebody is ashore for the night, or on his way there or back. */
  get isUsed(): boolean {
    return this.beds.size > 0;
  }

  isOut(me: Being): boolean {
    return this.beds.has(me);
  }

  /** Nobody has looked there in vain a moment ago. */
  get hasRoom(): boolean {
    return this.town.seconds >= this.looksAt;
  }

  // ---------------------------------------------------------------- where they lie

  private finds(me: Being): Bed | null {
    const { boat, rope } = this;
    // The head lies to the right of the way he faces, and so away from the water.
    const inland = boat.heading + (rope.bank * Math.PI) / 2 + (scatter(me.seed, 109) - 0.5) * LIKES.turns;
    const face = inland - Math.PI / 2;
    const others = [...this.beds.values()];
    const deckTo = (rail: Deck): number =>
      LIKES.deck * Math.hypot(rail.ahead - me.deckX, rail.side - me.deckY);
    // Nobody lies nearer to another than the breadth of his place.
    const leastOff = others.length > 0 ? LIKES.others * ROOM.across : 0;
    let best: Bed | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const rail of [...rope.rails].sort((a, b) => deckTo(a) - deckTo(b))) {
      const deck = deckTo(rail);
      new Bank(pointOf(boat, rail), (at) => this.goes(at, rail, others)).spreads((beside, far) => {
        if (far + deck + leastOff >= least) return true;
        const x = beside.x + Math.cos(inland) * BESIDE;
        const y = beside.y + Math.sin(inland) * BESIDE;
        let near = others.length > 0 ? Number.POSITIVE_INFINITY : 0;
        for (const { at } of others) near = Math.min(near, Math.hypot(at.x - x, at.y - y));
        const chance = LIKES.chance * scatter(me.seed, 110, Math.round(x * 97) * 1009 + Math.round(y * 97));
        const cost = far + deck + LIKES.others * near + chance;
        if (far < OFF || cost >= least || !this.isFree(me, { x, y, face })) return false;
        least = cost;
        best = { at: { x, y, face }, rail, mat: null };
        return false;
      });
    }
    return best;
  }

  private isFree(me: Being, at: Bed['at']): boolean {
    const { town, boat, rope } = this;
    if (!this.isGood(at) || town.taken(at.x, at.y, CLEAR.people, me)) return false;
    const { at: stake } = rope;
    const [tie] = seatsOf(boat, 'tie');
    if (stake && tie && besideLine(pointOf(boat, tie), stake, at) < CLEAR.rope) return false;
    return [...this.beds.values()].every((bed) => {
      const { along, across } = onMat(bed, at);
      return along >= ROOM.along || across >= ROOM.across;
    });
  }

  /** Whether the ground under a mat is open and dry from end to end: it lies across the way he faces. */
  private isGood({ x, y, face }: Bed['at']): boolean {
    const { land } = this.town;
    return [-HALF.long, 0, HALF.long].every((along) => {
      const at = { x: x - Math.sin(face) * along, y: y + Math.cos(face) * along };
      if (!this.isDry(at)) return false;
      const ground = land.groundAt(at.x, at.y);
      if (ground === G.Closed) return this.isFloor(at, FLOOR.lies);
      return OPEN.has(ground) && !isAtTree(land, at.x, at.y, CLEAR.trees);
    });
  }

  private isDry({ x, y }: At): boolean {
    const { town } = this;
    return town.dry(x, y) && town.land.soonAt(x, y) <= WET;
  }

  /** How he gets over a point: not through her side, nor over the mats of the others. */
  private goes(at: At, rail: Deck, others: readonly Bed[]): Goes {
    const { boat } = this;
    const { land } = this.town;
    const { x, y } = at;
    const { ahead, side } = onTheBank(boat, at);
    const isAtRail = Math.hypot(ahead - rail.ahead, side - rail.side) < STEPS_DOWN.within;
    if (outOf(boat, ahead, side) < (isAtRail ? STEPS_DOWN.hull : HULL)) return 'barred';
    const ground = land.groundAt(x, y);
    if (BARRED.has(ground) || isAtTree(land, x, y, TRUNKS)) return 'barred';
    if (land.depthAt(x, y) > WADES) return 'swims';
    if (ground === G.Closed && !this.isFloor(at, FLOOR.goes)) return 'barred';
    const isOnMat = others.some((bed) => {
      const { along, across } = onMat(bed, at);
      return along < HALF.long + FOOT && across < HALF.broad + FOOT;
    });
    return isOnMat ? 'barred' : 'walks';
  }

  /**
   * The bends of the way from her rail to the point beside his mat, and that itself. Where others have lain down across
   * it since he chose his place, he steps over them.
   */
  private wayTo(bed: Bed, rail: Deck): Point[] {
    const goal = this.beside(bed);
    const others = [...this.beds.values()].filter((other) => other !== bed);
    for (const round of others.length > 0 ? [others, []] : [[]]) {
      const bank = new Bank(pointOf(this.boat, rail), (at) => this.goes(at, rail, round));
      bank.spreads(({ x, y }) => Math.hypot(goal.x - x, goal.y - y) < CELL);
      const way = bank.wayTo(goal);
      if (way.length > 0) return [...way.slice(0, -1), goal];
    }
    return [goal];
  }

  // ---------------------------------------------------------------- the evening, the night and the morning

  /**
   * He goes ashore with his mat, sits there until it `isLate`, sleeps until all that `isOver`, and comes back with it to
   * his own place on deck. False: there is no room for him, and he stays on board.
   */
  *sleeps(
    me: Being,
    home: Deck,
    why: Why,
    isLate: () => boolean,
    isOver: () => boolean,
  ): Generator<Step, boolean, boolean> {
    const { boat } = this;
    if (me.skips === 0) yield* this.waits(isOver, (s) => aboard(boat, whereOn(boat, me), 'squat', s, why));
    const bed = isOver() ? null : this.finds(me);
    if (!bed) {
      if (!isOver()) this.looksAt = this.town.seconds + LATER;
      return false;
    }
    this.beds.set(me, bed);
    const { at, rail } = bed;
    // When the town is opened he has been there for a while.
    if (me.skips > 0) this.spreads(me, bed);
    else {
      yield aboard(boat, whereOn(boat, me), 'lift', DOWN, why);
      me.carry(...ROLLED);
      yield aboard(boat, whereOn(boat, me), 'lift', UP, why);
      yield* toTheRail(me, boat, rail, why);
      yield* overRail(me, boat, rail, why, true);
      for (const bend of this.wayTo(bed, rail)) yield ashore(boat, bend, 'stand', 0, why);
      yield ashore(boat, this.beside(bed), 'lift', DOWN, why);
      me.putDown();
      this.spreads(me, bed);
      yield ashore(boat, this.beside(bed), 'lift', UP, why);
    }
    // The river may come in the night.
    const ends = (): boolean => isOver() || !this.isDry(at);
    const until = (): boolean => ends() || isLate();
    while (!until()) yield this.sits(me, at, why, until);
    // He turns the way in which he will lie, and then lies down.
    if (me.skips === 0) yield ashore(boat, at, 'squat', TURNS_IN, why, { until: ends });
    yield ashore(boat, at, 'sleep', Number.POSITIVE_INFINITY, why, { until: ends });
    yield* this.comesBack(me, home, why);
    return true;
  }

  /** Whoever is ashore for the night takes up his mat, if it has been spread, and goes back on board with it. */
  *comesBack(me: Being, home: Deck, why: Why): Row {
    const { boat, rope } = this;
    const bed = this.beds.get(me);
    if (bed?.mat) {
      const { at } = bed;
      yield* this.waits(
        () => !this.isDry(at),
        (s) => ashore(boat, at, 'sit', s, why),
      );
      yield ashore(boat, this.beside(bed), 'lift', DOWN, why);
      this.rolls(bed);
      me.carry(...ROLLED);
      yield ashore(boat, this.beside(bed), 'lift', UP, why);
    }
    if (me.ashore) {
      // Meanwhile a plank may lie where he has come from.
      const rail = rope.rails.find((other) => other === bed?.rail) ?? (rope.rails[0] as Deck);
      const way = bed ? this.wayTo(bed, rail) : [];
      for (const { x, y } of way.reverse().slice(1)) yield ashore(boat, { x, y }, 'stand', 0, why);
      yield* overRail(me, boat, rail, why, false);
    }
    if (me.bearing) {
      yield* goesOver(me, boat, home, why, () => false);
      yield aboard(boat, whereOn(boat, me), 'lift', DOWN, why);
      me.putDown();
      yield aboard(boat, whereOn(boat, me), 'lift', UP, why);
    }
    this.beds.delete(me);
  }

  /** One goes behind the other, and not two at once. */
  private *waits(isOver: () => boolean, meanwhile: (seconds: number) => Step): Row {
    const { town } = this;
    while (town.seconds < this.goesAt && !isOver()) yield meanwhile(this.goesAt - town.seconds);
    this.goesAt = town.seconds + APART;
  }

  /** On his mat, with his face to somebody near by who is awake too, or to the river. */
  private sits(me: Being, at: Bed['at'], why: Why, until: () => boolean): Step {
    const { dice } = me;
    let mate: Being | null = null;
    let least = HEARS;
    for (const [other, { mat }] of this.beds) {
      const far = other.distanceTo(at.x, at.y);
      if (other === me || !mat || other.actName === 'sleep' || far >= least) continue;
      least = far;
      mate = other;
    }
    const act = dice.pick(mate ? ['talk', 'talk', 'squat', 'sit', 'eat'] : ['squat', 'sit', 'eat']);
    const river = at.face - Math.PI / 2;
    const face = mate ? Math.atan2(mate.y - at.y, mate.x - at.x) : river + dice.between(-0.7, 0.7);
    return ashore(this.boat, { ...at, face }, act, dice.between(5, 12), why, { until });
  }

  /** The point before his mat at which he bends down to it: on the side of the water. */
  private beside({ at }: Bed): Point {
    const land = at.face + Math.PI / 2;
    return { x: at.x - Math.cos(land) * BESIDE, y: at.y - Math.sin(land) * BESIDE, face: land };
  }

  private spreads(me: Being, bed: Bed): void {
    const { x, y, face } = bed.at;
    const { ids, age } = this.town;
    const mat = thingAt(ids, 'mat', age, x, y, me.seed, () => this.isDry({ x, y }));
    if (!mat) return;
    mat.heading = face + Math.PI / 2;
    bed.mat = mat;
    this.boat.company.laid.push(mat);
  }

  private rolls(bed: Bed): void {
    const { laid } = this.boat.company;
    const k = bed.mat ? laid.indexOf(bed.mat) : -1;
    if (k >= 0) laid.splice(k, 1);
    bed.mat = null;
  }
}

/** How far a point is from the middle of a mat along it, and across it. */
function onMat({ at }: Bed, { x, y }: At): { along: number; across: number } {
  const [c, s] = [Math.cos(at.face), Math.sin(at.face)];
  const [dx, dy] = [x - at.x, y - at.y];
  return { along: Math.abs(dy * c - dx * s), across: Math.abs(dx * c + dy * s) };
}
