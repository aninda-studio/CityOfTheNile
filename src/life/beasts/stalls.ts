// SPDX-License-Identifier: GPL-3.0-or-later
//
// Beasts at home: the goat in the yard of a house, the donkey that waits at a granary, an ox at its manger,
// two tied to the post by the storehouse, a few goats and sheep loose in a pen between the houses. They
// stand where the pictures have a place for them, most of the time with the head low and one leg at rest,
// and do small things: a mouthful, a shake, a scratch, a look at whoever goes by. They lie down to chew.
//
// What there is of each in which age, and what one sees of them: docs/research/life/animals-kept.md, parts 2
// to 5; the seconds are guesses.
import type { Building, BuildingId } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { gapBetween } from '../crowd';
import type { Piece } from '../fabric';
import { G } from '../land';
import { Alarm } from '../needs';
import type { Door, Spot } from '../places';
import { scatter } from '../scatter';
import { type GoWish, go, goInto, type Row, stay } from '../steps';
import { ageOfOne, counted, placeOf, temperOf } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { type Doing, oneOf } from './common';
import { fromTemples, isGreat, type KeptKind, likelihood } from './keeps';
import { from, inSeason, type Season } from './presence';

/** Where a beast stands at home: the place, the way it faces, and which beast the picture has in mind. */
interface Stand extends Spot {
  readonly who: string;
}

/** Who may stand at a place that a picture has for a beast. The kinds of the desert are kept for show. */
const MAY: Readonly<Record<string, readonly KeptKind[]>> = {
  goat: ['goat', 'sheep', 'gazelle', 'ibex'],
  sheep: ['sheep', 'goat'],
  pig: ['pig', 'goat', 'sheep'],
  donkey: ['donkey'],
  ox: ['ox', 'oryx'],
  cow: ['cow'],
  goose: ['goose', 'goat', 'sheep'],
};

/** The kinds as they stand in a yard: those of the desert are tied, and used to people (kinds/kept.ts). */
const AT_HOME: Readonly<Partial<Record<KeptKind, string>>> = {
  oryx: 'pen-oryx',
  ibex: 'pen-ibex',
  gazelle: 'pen-gazelle',
};
const KINDS: readonly KeptKind[] = [...new Set(Object.values(MAY).flat())];

/** The most that such places are filled: [guess]. A yard without a goat is a yard too. */
const FULL: Readonly<Partial<Record<BuildingId, number>>> = {
  house: 0.55,
  granary: 0.25,
  well: 0.5,
  expeditionOffice: 0.8,
};
const POSTS_FULL = 0.6;
const PENS_FULL = 0.95;
/** So far from a temple nobody keeps a pig, in tiles. */
const PIGS_FROM_TEMPLES = 8;

/** What each does while it stands about. */
const STANDING: Readonly<Record<string, readonly Doing[]>> = {
  donkey: [
    ['stand', 10, 7, 20],
    ['graze', 4, 5, 12],
    ['alert', 2, 2, 4],
    ['drink', 1, 3, 6],
    ['shake', 1, 1.4, 1.8],
    ['scratch', 1, 2, 3],
    ['call', 0.6, 3, 4],
    ['lie', 0.8, 12, 25],
  ],
  cattle: [
    ['chew', 7, 16, 40],
    ['graze', 5, 6, 14],
    ['stand', 4, 5, 14],
    ['alert', 1, 2, 4],
    ['shake', 1, 1.4, 1.8],
    ['call', 0.5, 2, 3],
  ],
  small: [
    ['chew', 5, 12, 28],
    ['graze', 5, 4, 9],
    ['stand', 4, 4, 10],
    ['alert', 2, 1.5, 4],
    ['call', 0.8, 1.2, 1.8],
    ['scratch', 0.8, 2, 3],
    ['shake', 0.5, 1.2, 1.6],
  ],
  pig: [
    ['lie', 6, 14, 30],
    ['sleep', 4, 14, 30],
    ['root', 5, 4, 10],
    ['stand', 1.5, 2, 5],
    ['shake', 0.5, 1.2, 1.6],
    ['call', 0.5, 1, 2],
  ],
  goose: [
    ['peck', 5, 3, 7],
    ['stand', 3, 3, 8],
    ['preen', 3, 4, 9],
    ['sleep', 3, 10, 24],
    ['alert', 1.5, 1.5, 3],
  ],
  desert: [
    ['stand', 5, 5, 14],
    ['graze', 5, 5, 11],
    ['chew', 4, 14, 30],
    ['alert', 3, 2, 5],
    ['scratch', 0.7, 2, 3],
    ['shake', 0.5, 1.2, 1.6],
  ],
};
const HABITS_OF: Readonly<Record<string, readonly Doing[]>> = {
  donkey: STANDING.donkey,
  ox: STANDING.cattle,
  cow: STANDING.cattle,
  pig: STANDING.pig,
  goose: STANDING.goose,
  'pen-oryx': STANDING.desert,
  'pen-ibex': STANDING.desert,
  'pen-gazelle': STANDING.desert,
};

/** Lying it does not turn round. */
const LIES: ReadonlySet<string> = new Set(['chew', 'lie', 'sleep']);
/** For how many of those who go by it lifts its head: the shy one for nearly all, the calm one for hardly any. */
const looksUp = (me: Being): number => 0.04 + 0.8 * (1 - me.temper.bold) ** 1.5;

/** What the beasts of a house, of a post and of a pen have in common. */
export abstract class AtHome extends Company {
  /** Its places, always in the same order. */
  protected abstract stands(): readonly Stand[];
  /** The building or piece that it stands in. */
  protected abstract way(): GoWish;
  /** The way in, which whoever stands inside is taken to have come by. */
  protected abstract gate(): Door | null;
  protected abstract readonly full: number;
  /** Whether a yard for show is meant, and whether pigs may be kept there. */
  protected great = false;
  protected pigs = true;
  /** Who stands at which place: the kinds in the order of the places. */
  private filled: { kind: string; stand: Stand }[] = [];

  override muster(): void {
    this.filled = [];
    const stands = this.stands();
    // Where the picture has three geese there is room for two goats: the last places first.
    for (let k = stands.length - 1; k >= 0; k--) {
      const stand = stands[k];
      const kind = this.kindFor(k, stand.who);
      if (!kind || (stand.who === 'goose' && kind !== 'goose' && this.close(stand))) continue;
      this.filled.push({ kind: AT_HOME[kind] ?? kind, stand });
    }
    for (const kept of KINDS) {
      const kind = AT_HOME[kept] ?? kept;
      this.keep(kind, kind, this.filled.filter((f) => f.kind === kind).length);
    }
    // The house has been rebuilt, and the beasts stand where its new yard has room for them.
    for (const me of this.members) {
      const at = this.standOf(me);
      if (at && me.step?.do === 'stay' && me.distanceTo(at.x, at.y) > this.strays) this.place(me, at);
    }
  }

  /** Tiles that one may be from its place. */
  protected readonly strays: number = 0.3;

  private close(at: Spot): boolean {
    return this.filled.some((f) => Math.hypot(f.stand.x - at.x, f.stand.y - at.y) < 0.2);
  }

  /** Which beast stands at the k-th place: always the same as long as the place is there. */
  private kindFor(k: number, who: string): KeptKind | null {
    const { town, seed } = this;
    const may = (MAY[who] ?? []).map(
      (kind) => [kind, kind === 'pig' && !this.pigs ? 0 : likelihood(kind, town.age, this.great)] as const,
    );
    const sum = may.reduce((all, [, n]) => all + n, 0);
    const full = Math.min(this.full, sum);
    if (scatter(seed, 60, k) >= full) return null;
    // Goats and sheep share a pen; pigs and geese have theirs to themselves.
    let draw = scatter(seed, 61, who === 'pig' || who === 'goose' ? 0 : k) * sum;
    for (const [kind, n] of may) {
      draw -= n;
      if (draw < 0) return kind;
    }
    return null;
  }

  protected standOf(me: Being): Stand | undefined {
    return this.filled.filter((f) => f.kind === me.role)[me.n]?.stand;
  }

  private place(me: Being, at: Spot): void {
    const gate = this.gate();
    me.moved++;
    me.x = at.x;
    me.y = at.y;
    me.heading = at.face;
    me.door = gate;
    me.doorOf = this.way().into ?? null;
    me.hidden = false;
  }

  /** They are there when the yard is there. */
  override arrive(me: Being): void {
    const at = this.standOf(me);
    if (at) this.place(me, at);
    else super.arrive(me);
  }

  override *live(me: Being): Row {
    const at = this.standOf(me);
    if (!at) {
      yield stay('stand', 5, 'stand');
      return;
    }
    if (!me.door || me.distanceTo(at.x, at.y) > this.strays) yield go(at, 'stall', this.way());
    yield* this.aboutTheYard(me, at);
  }

  protected *aboutTheYard(me: Being, at: Spot): Row {
    yield* atEase(me, at.face);
  }

  /** They know everybody who goes by, and lift their heads for some. */
  override startled(me: Being, by: Being, alarm: number): Row | 'calm' {
    if (alarm < Alarm.Look || LIES.has(me.actName) || !me.dice.chance(looksUp(me))) return 'calm';
    return lookAt(me, by);
  }

  /** Whose they are. */
  protected abstract get owner(): Building | undefined;
  /** How they are kept there: `life.line.<kept>`. */
  protected abstract readonly kept: string;

  override card(me: Being): Partial<BeingCard> {
    const { owner } = this;
    const lines = owner
      ? [
          counted(
            this.kept,
            this.count(() => true),
            placeOf(owner),
          ),
        ]
      : [];
    return {
      lines: [...lines, ...ageOfOne(me), ...temperOf(me, { bold: 'bold.home', shy: 'shy.home' })],
    };
  }
}

function* lookAt(me: Being, by: Being): Row {
  const off = Math.atan2(by.y - me.y, by.x - me.x) - me.heading;
  // Tied as they are they turn the head and not themselves.
  const turned = me.heading + Math.max(-0.35, Math.min(0.35, Math.atan2(Math.sin(off), Math.cos(off))));
  yield stay('alert', me.dice.between(1.4, 3), 'look', { face: turned });
}

/** One of the small things that a beast at home does; at night, and in the heat of noon, it lies. */
export function* atEase(me: Being, face: number): Row {
  const { dice } = me;
  const { clock } = me;
  const habits = HABITS_OF[me.role] ?? STANDING.small;
  const night = !clock.between(5, 20);
  const drowsy = night || (clock.between(11.5, 14.5) && dice.chance(0.5));
  if (drowsy && me.role !== 'donkey') {
    const chews = me.role !== 'pig' && me.role !== 'goose';
    const act = !chews || (night && dice.chance(0.6)) ? 'sleep' : 'chew';
    yield stay(act, dice.between(16, 36), 'rest', { face: me.heading });
    return;
  }
  const [act, , least, most] = oneOf(dice, habits);
  const turned = LIES.has(act) ? me.heading : face + dice.between(-0.3, 0.3);
  // Here there is no grass: it is given its fodder.
  const why = act === 'stand' ? 'doze' : act === 'graze' ? 'eat' : act;
  yield stay(act, dice.between(least, most), why, { face: turned });
}

// ---------------------------------------------------------------- in the yards of buildings

class Stall extends AtHome {
  protected override readonly kept = 'stall';

  protected override get owner(): Building | undefined {
    return this.building;
  }

  protected override get full(): number {
    const type = this.building?.type;
    return (type && FULL[type]) ?? 0.6;
  }

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    this.great = isGreat(this.town, b);
    this.pigs = fromTemples(this.town, b) > PIGS_FROM_TEMPLES;
    super.muster();
  }

  protected override stands(): readonly Stand[] {
    const b = this.building;
    return b ? this.town.places.works(b).filter((p) => MAY[p.who]) : [];
  }

  protected override way(): GoWish {
    return { into: this.building };
  }

  protected override gate(): Door | null {
    return this.building ? this.town.places.door(this.building) : null;
  }

  override *depart(me: Being): Row {
    const b = this.building;
    if (b) yield goInto(b, 'home');
    else yield* super.depart(me);
  }
}

/** Buildings whose beasts are nobody else's: the herds have their pastures, and dogs have a life of their own. */
const YARDS: readonly BuildingId[] = ['house', 'granary', 'well', 'expeditionOffice', 'sunTemple'];

const STALLS: CompanyKind = {
  name: 'stalls',
  sites: (town) =>
    YARDS.flatMap((type) => town.buildings(type))
      .filter((b) => b.built >= 1 && town.places.works(b).some((p) => MAY[p.who]))
      .map((b) => b.id),
  found: (town, site, sort) => new Stall(town, site, sort),
};

// ---------------------------------------------------------------- at a post, and in a pen

/** Where one goes in, seen from the corner of the piece in tiles, and the way one faces then in degrees; and where the water stands. */
interface Enclosure {
  readonly gate: readonly [x: number, y: number, face: number];
  readonly trough?: readonly [x: number, y: number];
}

const POST: Enclosure = { gate: [0.5, 0.95, -90] };

/** Read off the pictures: the gap in each wall, fence or hedge of thorns, and the trough or bowl. */
export const PENS: Readonly<Record<string, readonly Enclosure[]>> = {
  'fab-pen': [
    { gate: [1.52, 0.77, -90], trough: [0.6, 0.24] },
    { gate: [0.12, 0.46, 0], trough: [0.72, 0.18] },
    { gate: [1.2, 0.85, -90], trough: [1.3, 0.32] },
  ],
  'fab-penEarly': [
    { gate: [1.45, 0.74, -90], trough: [0.6, 0.29] },
    { gate: [0.54, 0.75, -90], trough: [1.39, 0.28] },
  ],
  'fab-penSmall': [
    { gate: [0.83, 0.62, 180], trough: [0.37, 0.23] },
    { gate: [0.51, 0.85, -90], trough: [0.61, 0.42] },
    { gate: [0.73, 0.78, -90], trough: [0.65, 0.34] },
  ],
  'fab-penSmallEarly': [
    { gate: [0.8, 0.66, 180], trough: [0.36, 0.33] },
    { gate: [0.4, 0.8, -90], trough: [0.36, 0.34] },
  ],
};

/** The room inside a pen: half its length and half its breadth, about its middle. */
const ROOM = { wide: { x: 1, y: 0.53, rx: 0.52, ry: 0.15 }, small: { x: 0.5, y: 0.55, rx: 0.15, ry: 0.11 } };

/** The least clear space that beasts in a pen keep, in tiles: they stand close, and touch now and then. */
const CLEAR = -0.015;

const YOUNG: Readonly<Record<string, string>> = { goat: 'kid', sheep: 'lamb' };
const SPRING: Season = from(1, 10, 5, 31);

/** The beasts of a piece of the town's fabric. */
abstract class Enclosed extends AtHome {
  private known: Piece | undefined;
  /** The house that it belongs to. */
  private home = 0;

  /** The piece itself; the fabric is grown anew whenever the town changes, and mostly it is the same again. */
  protected get piece(): Piece | undefined {
    const { town, site, known } = this;
    if (known && town.between.includes(known)) return known;
    this.known = town.between.find((p) => p.name.startsWith(this.name) && town.siteOf(p) === site);
    return this.known;
  }

  protected abstract readonly name: string;
  protected abstract enclosure(p: Piece): Enclosure;

  protected override get owner(): Building | undefined {
    return this.town.building(this.home);
  }

  override muster(): void {
    const { piece, town } = this;
    if (!piece) return;
    this.home = piece.of;
    const owner = town.building(piece.of);
    this.great = isGreat(town, owner);
    this.pigs = !owner || fromTemples(town, owner) > PIGS_FROM_TEMPLES;
    super.muster();
  }

  protected override stands(): readonly Stand[] {
    const { piece } = this;
    return piece ? this.town.places.inPiece(piece).filter((p) => MAY[p.who]) : [];
  }

  protected override gate(): Door | null {
    const { piece } = this;
    if (!piece) return null;
    const [x, y, degrees] = this.enclosure(piece).gate;
    const face = (degrees * Math.PI) / 180;
    const [gx, gy] = [piece.x + x, piece.y + y];
    // The first open ground before the gate.
    let out = 0.35;
    while (out < 1.2 && inside(piece, gx - Math.cos(face) * out, gy - Math.sin(face) * out)) out += 0.1;
    return { x: gx, y: gy, face, outX: gx - Math.cos(face) * out, outY: gy - Math.sin(face) * out };
  }

  protected override way(): GoWish {
    return { gate: this.gate() };
  }

  /** Into the house to which the pen or post belonged, or away. */
  override *depart(me: Being): Row {
    const { owner } = this;
    if (owner) yield goInto(owner, 'home');
    else yield* super.depart(me);
  }
}

const inside = (p: Piece, x: number, y: number): boolean =>
  x > p.x - 0.05 && x < p.x + p.w + 0.05 && y > p.y - 0.05 && y < p.y + p.h + 0.05;

class AtPost extends Enclosed {
  protected override readonly name = 'fab-post';
  protected override readonly kept = 'post';
  protected override readonly full = POSTS_FULL;

  protected override enclosure(): Enclosure {
    return POST;
  }
}

class Penned extends Enclosed {
  protected override readonly name = 'fab-pen';
  protected override readonly kept = 'pen';
  protected override readonly full = PENS_FULL;
  protected override readonly strays: number = 1.2;

  protected override enclosure(p: Piece): Enclosure {
    return PENS[p.name]?.[p.look] ?? POST;
  }

  override muster(): void {
    super.muster();
    // Kids and lambs from January to May, one or two in every other pen.
    const { town, seed } = this;
    const mothers = this.count((m) => YOUNG[m.role] !== undefined);
    const now = mothers > 0 && inSeason(town.day, [SPRING]) && scatter(seed, 66) < 0.55;
    const of = this.members.find((m) => YOUNG[m.role])?.role ?? '';
    for (const [role, young] of Object.entries(YOUNG)) this.keep(young, young, now && of === role ? 1 : 0);
  }

  protected override standOf(me: Being): Stand | undefined {
    const own = super.standOf(me);
    if (own) return own;
    // The young one begins its days beside its mother.
    const mother = this.members.find((m) => YOUNG[m.role] === me.role);
    return mother && { x: mother.x + 0.05, y: mother.y + 0.08, face: mother.heading, who: me.role };
  }

  /** Now and then to another corner, or to the water; the young skip. */
  protected override *aboutTheYard(me: Being): Row {
    const { dice } = me;
    const awake = me.clock.between(5, 20);
    const small = me.role === 'kid' || me.role === 'lamb';
    // One at a time: there is no room in a pen for two that change places.
    const quiet = !this.members.some((m) => m !== me && m.step?.do === 'go');
    if (awake && quiet && dice.chance(small ? 0.6 : 0.3)) {
      const trough = !small && dice.chance(0.25) ? this.trough(me) : null;
      const to = trough ?? this.corner(me);
      if (to) {
        const skips = small && dice.chance(0.6);
        yield go(to, skips ? 'play' : 'stroll', { ...this.way(), near: 0.03, pace: skips ? 2.4 : 0.6 });
        if (trough) yield stay('drink', dice.between(3, 6), 'drink', { face: trough.face });
      }
    }
    const turned = me.heading + dice.between(-0.8, 0.8);
    yield* atEase(me, this.clear(me, me.x, me.y, turned) ? turned : me.heading);
  }

  /** They stand as the picture has them, turned a little where one is too big for that. */
  override arrive(me: Being): void {
    super.arrive(me);
    const { x, y, heading } = me;
    const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6].map((turn) => heading + turn);
    const best = Math.max(...turns.map((turn) => Math.min(CLEAR, this.gap(me, x, y, turn))));
    me.heading = turns.find((turn) => this.gap(me, x, y, turn) >= best) ?? heading;
  }

  /** The clear space that one would have, standing there with its head that way. */
  private gap(me: Being, x: number, y: number, heading: number): number {
    const there = { x, y, heading, length: me.length, breadth: me.breadth };
    let least = 9;
    for (const m of this.members) if (m !== me && !m.gone) least = Math.min(least, gapBetween(there, m));
    return least;
  }

  private clear(me: Being, x: number, y: number, heading: number): boolean {
    return this.gap(me, x, y, heading) >= CLEAR;
  }

  /** Whether one can walk straight to a point without treading on anybody. */
  private free(me: Being, x: number, y: number): boolean {
    const way = Math.atan2(y - me.y, x - me.x);
    const steps = Math.ceil(Math.hypot(x - me.x, y - me.y) / 0.05);
    for (let k = 0; k <= steps; k++) {
      if (!this.clear(me, me.x + ((x - me.x) * k) / steps, me.y + ((y - me.y) * k) / steps, way))
        return false;
    }
    return true;
  }

  /** Before the water, with the head over it. */
  private trough(me: Being): Spot | null {
    const { piece } = this;
    const at = piece && this.enclosure(piece).trough;
    if (!piece || !at) return null;
    const [x, y] = [piece.x + at[0], piece.y + at[1]];
    for (const lean of [0, 0.5, -0.5]) {
      const face = -Math.PI / 2 + lean;
      const far = me.length * 0.5 + 0.03;
      const to = { x: x - Math.cos(face) * far, y: y - Math.sin(face) * far, face };
      if (this.free(me, to.x, to.y) && this.clear(me, to.x, to.y, face)) return to;
    }
    return null;
  }

  /** A free corner of the pen to which nobody is in the way. */
  private corner(me: Being): { x: number; y: number } | null {
    const { piece } = this;
    if (!piece) return null;
    const room = piece.w > 1 ? ROOM.wide : ROOM.small;
    for (let k = 0; k < 8; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = Math.sqrt(me.dice.roll());
      const x = piece.x + room.x + Math.cos(a) * r * room.rx;
      const y = piece.y + room.y + Math.sin(a) * r * room.ry;
      if (me.distanceTo(x, y) > 0.12 && this.free(me, x, y)) return { x, y };
    }
    return null;
  }
}

const pieces = (town: Town, name: string): readonly number[] =>
  town.between.filter((p) => p.name.startsWith(name)).map((p) => town.siteOf(p));

/** Pens and posts, houses and granaries. */
export const AT_HOME_SORTS: readonly CompanyKind[] = [
  STALLS,
  {
    name: 'posts',
    sites: (town) => pieces(town, 'fab-post'),
    found: (town, site, sort) => new AtPost(town, site, sort),
  },
  {
    name: 'pens',
    sites: (town) => pieces(town, 'fab-pen'),
    found: (town, site, sort) => new Penned(town, site, sort),
  },
];

/** Whether the ground before a gate can be stood on; for tests. */
export const opens = (town: Town, door: Door): boolean =>
  town.land.groundAt(door.outX, door.outY) !== G.Closed;
