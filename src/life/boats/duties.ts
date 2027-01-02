// SPDX-License-Identifier: GPL-3.0-or-later
//
// What each man has to do on a boat that goes up and down the river, and at which of her places: who steers, who looks
// out and feels for the bed with a long pole, who hauls at the rope of the sail, who has the ropes of its yard in his
// hands up on the roof of the deck house, who pushes her off with a pole, and who sleeps where
// (docs/research/visual/town-boats.md, "boats"; docs/research/life/ranks.md 5.2). At a dock some of the hands carry her
// goods over the plank (loading.ts); for whom there is no room to lie on board he goes ashore for the night (camp.ts). Who
// of them does which, who gets one of the few places to lie down, and what they do while they rest, are guesses.
import type { Being } from '../being';
import type { Hull } from '../kinds/boats';
import type { Deck } from '../steps';
import type { Seat } from '../types';
import { AMIDSHIPS, driversOf, holdOf, oarFor, poleAt, seatsOf, steersOf } from './crew';

/** What one of the crew has to do. */
export type Task =
  | 'steers'
  | 'sounds'
  | 'drives'
  | 'poles'
  | 'hauls'
  | 'braces'
  | 'rests'
  | 'sleeps'
  | 'camps'
  | 'ties'
  | 'loosens'
  | 'carries';

/** What he has to do, at which place, and with what in his hands. The same place is always the same object. */
export interface Post {
  readonly task: Task;
  readonly at: Deck;
  readonly act: string;
  readonly tool: string;
}

/** What goes on on board, as far as it matters for what her crew has to do. */
export interface Trim {
  /** She is under way, or is brought in or off: she neither lies at the bank nor is beyond the edge of the map. */
  readonly busy: boolean;
  /** Her crew drives her with oars or paddles. */
  readonly strokes: boolean;
  /** On which side of her the poles are out: 1 her right, -1 her left, 0 none; and whether they are only held there. */
  readonly poles: -1 | 0 | 1;
  readonly still: boolean;
  /** Her mast stands; its sail is up, or on its way up or down; and the hands are wanted at its rope. */
  readonly mast: boolean;
  readonly sail: boolean;
  readonly hauls: boolean;
  /** What has to be done with the rope that holds her at the bank. */
  readonly rope: 'ties' | 'loosens' | '';
  /** So many of the hands carry goods over the plank, which lies on that side of her. */
  readonly carry: number;
  readonly plank: -1 | 1;
}

/** Hands on a large boat. */
const HANDS = 8;
/** Whoever lies along the ship takes up so many tiles before and behind his middle, and to each side. */
const LIES = { along: 0.18, aside: 0.05 };
/** Of the hands so many carry goods at most, and each needs so much room along the place where they stand. */
const PORTERS = 4;
const NEEDS = 0.125;

export class Crew {
  readonly steers: readonly Seat[];
  readonly look: readonly Seat[];
  readonly roof: readonly Seat[];
  /** The places of the hands, two and two, those nearest to the bow first. */
  readonly hands: readonly Seat[];
  /** For each of the hands his place at the rope of the sail, and his place to lie down, if he has one. */
  private readonly ropes: readonly (Seat | undefined)[];
  private readonly beds: readonly (Seat | undefined)[];
  /** The hand who is nearest to the stern, on her right and on her left. */
  private readonly last: Readonly<Record<-1 | 1, number>>;
  private readonly cabin: readonly Seat[];
  /** Role and number of those who have no place to lie on board, in the order in which they go ashore. */
  private readonly ashore: readonly string[];
  /** Those of the hands who carry goods when the bank is on her right, or on her left. */
  private readonly porters: Readonly<Record<-1 | 1, readonly number[]>>;
  /** On the roof there is room to lie along the ship. */
  private readonly aloft: readonly Deck[];

  constructor(
    private readonly boat: Being,
    by: Hull['by'],
  ) {
    this.steers = steersOf(boat);
    this.look = seatsOf(boat, 'look');
    this.roof = seatsOf(boat, 'roof');
    this.cabin = seatsOf(boat, 'cabin');
    this.aloft = this.roof.map((at) => ({ ...at, turn: at.turn + Math.PI / 2 }));
    // Fewer than she has room for sit in the middle.
    const benches = driversOf(boat, by);
    const first = Math.floor(Math.max(0, benches.length - HANDS) / 4) * 2;
    this.hands = benches.slice(first, first + HANDS);
    const right = this.hands.flatMap((seat, n) => (seat.side > 0 ? [n] : []));
    const left = this.hands.flatMap((seat, n) => (seat.side < 0 ? [n] : []));
    this.last = { 1: right[right.length - 1] ?? -1, [-1]: left[left.length - 1] ?? -1 };
    const rope = seatsOf(boat, 'haul');
    const spare = Math.max(0, right.length - rope.length);
    this.ropes = this.hands.map((_, n) => (right.includes(n) ? rope[right.indexOf(n) - spare] : undefined));
    this.beds = this.bedsOf();
    this.ashore = this.ashoreOf();
    this.porters = { 1: this.portersOf(1), [-1]: this.portersOf(-1) };
  }

  /**
   * Those who sit nearest to the goods on the side of the bank, so that nobody else sits where they go past; the one who
   * sits nearest to the bow goes first. He who sees to her rope does not carry.
   */
  private portersOf(bank: -1 | 1): number[] {
    const hold = holdOf(this.boat);
    if (!hold) return [];
    const most = Math.min(PORTERS, Math.floor((hold.to - hold.from + 0.05) / NEEDS));
    const far = ({ ahead, side }: Seat): number =>
      Math.abs(ahead - (hold.from + hold.to) / 2) + (side * bank > 0 ? 0 : 1);
    const hands = this.hands.map((seat, n) => ({ seat, n })).slice(1);
    hands.sort((a, b) => far(a.seat) - far(b.seat));
    return hands
      .slice(0, most)
      .sort((a, b) => b.seat.ahead - a.seat.ahead)
      .map(({ n }) => n);
  }

  /** The numbers of those hands who carry goods when the bank is on her right (1) or on her left (-1), the first first. */
  readonly gang = (bank: -1 | 1): readonly number[] => this.porters[bank];

  /** Whether there is room to lie at a place beside the goods on her deck. */
  private isBesideGoods({ ahead, side }: Seat): boolean {
    const hold = holdOf(this.boat);
    if (!hold) return true;
    const { along, aside } = LIES;
    const { from, to, left, right } = hold;
    return ahead + along <= from || ahead - along >= to || side + aside <= left || side - aside >= right;
  }

  /** Whoever sits nearest to a place on the open deck lies there; what the look-out and the steersmen leave of the cabin comes last. */
  private bedsOf(): (Seat | undefined)[] {
    const beds: (Seat | undefined)[] = this.hands.map(() => undefined);
    const open = seatsOf(this.boat, 'lie')
      .filter((bed) => this.isBesideGoods(bed))
      .sort((a, b) => Math.abs(b.ahead) - Math.abs(a.ahead));
    const inside = this.cabin.slice(1, Math.max(1, this.cabin.length - this.steers.length));
    for (const bed of [...open, ...inside]) {
      let nearest = -1;
      let least = Number.POSITIVE_INFINITY;
      for (const [n, { ahead, side }] of this.hands.entries()) {
        const far = Math.abs(ahead - bed.ahead) + (side * bed.side > 0 ? 0 : 1);
        if (beds[n] || far >= least) continue;
        least = far;
        nearest = n;
      }
      if (nearest >= 0) beds[nearest] = bed;
    }
    return beds;
  }

  /**
   * Those who find no place to lie down go ashore for the night, that one first who sits nearest to the place on her rail
   * over which they go: his place in that row; -1: he lies on board.
   */
  readonly turnOf = ({ role, n }: Being): number => this.ashore.indexOf(`${role} ${n}`);

  private ashoreOf(): string[] {
    const [rail] = seatsOf(this.boat, 'plank');
    const crew = [
      ...this.steers.map(({ ahead }, n) => ({ role: 'steersman', n, ahead })),
      ...this.hands.map(({ ahead }, n) => ({ role: 'hand', n, ahead })),
    ];
    const far = ({ ahead }: { ahead: number }): number => Math.abs(ahead - (rail?.ahead ?? 0));
    return crew
      .filter((one) => !this.bedOf(one))
      .sort((a, b) => far(a) - far(b))
      .map(({ role, n }) => `${role} ${n}`);
  }

  /** Whoever sits on the same bench as one of the hands, on the other side of her. */
  readonly mateOf = ({ role, n }: Being): number => (role === 'hand' && this.hands[n ^ 1] ? n ^ 1 : -1);

  /** The place that somebody has by day. */
  private placeOf({ role, n }: Being, { mast }: Trim): Deck {
    if (role === 'steersman') return this.steers[n] ?? AMIDSHIPS;
    if (role === 'lookout') return this.look[n] ?? AMIDSHIPS;
    // When the mast is laid down it lies over the roof.
    if (role === 'ropes') return (mast ? this.roof[n] : seatsOf(this.boat, 'lie')[n]) ?? AMIDSHIPS;
    return this.hands[n] ?? AMIDSHIPS;
  }

  /** Where he lies by night. Whoever finds no room sits it out at his place, and has an eye on the ropes. */
  private bedOf({ role, n }: Pick<Being, 'role' | 'n'>): Deck | undefined {
    if (role === 'lookout') return this.cabin[0];
    if (role === 'steersman') {
      const k = this.cabin.length - 1 - n;
      return k > 0 ? this.cabin[k] : undefined;
    }
    return role === 'ropes' ? this.aloft[n] : this.beds[n];
  }

  /** The place from which he pushes with a pole, if he is one of those who do: on a small boat it is he who steers. */
  private poleOf({ role, n }: Being, side: -1 | 1): Seat | undefined {
    if (this.look.length === 0)
      return role === 'steersman' && n === 0 ? poleAt(this.boat, side, true) : undefined;
    if (role === 'lookout') return poleAt(this.boat, side, false);
    return role === 'hand' && n === this.last[side] ? poleAt(this.boat, side, true) : undefined;
  }

  /** What he has to do now. `camps`: he goes ashore for the night, if nothing has to be done before. */
  postOf(me: Being, trim: Trim, asleep: boolean, camps: boolean): Post {
    const { busy, poles, strokes, sail, hauls, rope: ashore } = trim;
    const at = this.placeOf(me, trim);
    // The hand who sits nearest to the bow sees to that, and before he lies down.
    if (ashore && me.role === 'hand' && me.n === 0) return { task: ashore, at, act: 'stand', tool: '' };
    if (trim.carry > 0 && me.role === 'hand') {
      const k = this.porters[trim.plank].indexOf(me.n);
      if (k >= 0 && k < trim.carry) return { task: 'carries', at, act: 'stand', tool: '' };
    }
    if (camps) return { task: 'camps', at, act: 'squat', tool: '' };
    if (asleep) {
      const bed = this.bedOf(me);
      return { task: 'sleeps', at: bed ?? at, act: bed ? 'sleep' : 'squat', tool: '' };
    }
    const pole = poles === 0 ? undefined : this.poleOf(me, poles);
    if (pole) return { task: 'poles', at: pole, act: trim.still ? 'pole-still' : 'pole', tool: 'pole' };
    const rests: Post = { task: 'rests', at, act: 'sit', tool: '' };
    if (me.role === 'ropes') return sail ? { task: 'braces', at, act: 'braces', tool: '' } : rests;
    if (me.role === 'steersman') {
      const act = this.steers[me.n]?.role ?? 'steer';
      return busy ? { task: 'steers', at, act, tool: oarFor(act) } : rests;
    }
    if (me.role === 'lookout') return busy ? { task: 'sounds', at, act: 'sound', tool: 'pole' } : rests;
    const rope = hauls ? this.ropes[me.n] : undefined;
    if (rope) return { task: 'hauls', at: rope, act: 'haul', tool: '' };
    if (!strokes) return rests;
    const act = this.hands[me.n]?.role ?? 'row';
    return { task: 'drives', at, act, tool: act === 'row' ? '' : act };
  }
}
