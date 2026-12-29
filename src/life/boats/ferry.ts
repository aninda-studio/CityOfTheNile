// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ferries. A small boat with three men goes to and fro between two landings (src/render/land/landings.ts) from the
// early morning to the evening, and takes across whoever has come down to her: docs/research/visual/town-boats.md,
// ferry. She lies with her bow on the bank, where one of the men holds her; people step over the stem one after
// another, those first who get out. Then poles bring her off, she goes over with her bow in the stream, and poles
// bring her in. While the river stands over one of the landings she rests, and by night her crew sleeps on board.
// Who wants to go over and how often, and how long she waits for others, are guesses.
import type { Building } from '../../core/types';
import { lies } from '../afloat';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { smallBoat } from '../kinds/boats';
import type { LandingPlace } from '../places';
import { scatter } from '../scatter';
import {
  aboard,
  type Deck,
  go,
  goInto,
  type Helm,
  type Point,
  type Row,
  sail,
  stay,
  waitFor,
} from '../steps';
import { line, placeOf } from '../telling';
import type { BeingCard } from '../types';
import { turnBetween } from '../walk';
import { type Berth, berthAt, offBerth } from './berth';
import { onTheBank, putAboard, seatsOf, stemOf, strokeOf } from './crew';
import { against, reachOf, trafficOf, type Vessel } from './traffic';

/**
 * The hours between which people come down to her; until when she still takes those along who wait on the other bank,
 * since she goes home in the evening; and the hours between which her crew sleeps.
 */
const FROM = 5.5;
const TILL = 18.5;
const LAST = 19.8;
const [NIGHT, MORNING] = [20.2, 5];
/** Seconds that she waits for one more when somebody is on board, or when somebody waits on the other bank. */
const WAITS = 12;
/** Whoever holds her sits down again when for so many seconds nobody has come. */
const HOLDS = 6;
/** Whoever does not get on board or ashore in so many seconds loses the turn. */
const A_TURN = 30;
/** Before she is driven poles bring her off the bank and turn her so far out of the stream. */
const SLANT = 0.5;
/** She is off, or there, when she is so near to that point (tiles), and nearly turned as she shall be. */
const NEAR = { off: 0.15, turn: 0.3, there: 0.3 };
/** Where the river is so narrow that no more than that is left between the two, poles bring her all the way. */
const NARROW = 0.5;
/** For so many seconds the river has to be free before she sets out: that is how long she takes. */
const TAKES = 25;
/** Whoever holds her walks to another place when the water has moved her so far, in tiles. */
const MOVED = 0.12;

/** Those who often have something to do on the other bank, and how many of each. */
const GUESTS = { man: 2, woman: 2, worker: 2, workwoman: 1, elder: 1 } as const;
/** For so many seconds they are busy there, or at home. */
const BUSY = [40, 130] as const;
/** So many homes near a landing are asked for, and none farther off than that, in tiles. */
const HOMES = 8;
const FAR = 26;

/** 0: the landing of the ferry itself; 1: the one across the river. */
type Side = 0 | 1;
const SIDES: readonly Side[] = [0, 1];
const across = (side: Side): Side => (side === 0 ? 1 : 0);

interface Bank {
  readonly landing: LandingPlace;
  readonly berth: Berth;
  /** Where she floats free before it. */
  readonly off: Point;
  /** Whether one gets down there with dry feet, now and for the next weeks. */
  readonly dry: boolean;
}

/** She comes down the river, new; lies at the bank; is brought off; goes over; is brought in; and leaves for good. */
type Phase = 'comes' | 'lies' | 'off' | 'over' | 'in' | 'leaves';

/** What one of the crew has to do. */
type Task = 'steers' | 'drives' | 'sits' | 'holds' | 'sleeps';

class Ferry extends Company {
  private phase: Phase = 'lies';
  /** Where she lies, or goes to. */
  private at: Side = 0;
  private readonly banks: [Bank | null, Bank | null] = [null, null];
  /** Who has which place on the deck, and from which side they come. */
  private readonly seats: (Being | null)[] = [];
  private readonly from = new Map<Being, Side>();
  /** Who waits at a landing, the longest first; and who is on the way up from one. */
  private readonly waiting = new Set<Being>();
  private readonly leaving = new Set<Being>();
  /** Who may get on board or ashore now, and since when. */
  private turn: Being | null = null;
  private turnAt = 0;
  /** Since when nothing has happened at the landing. */
  private since = 0;
  /** People get on board or ashore here: one of the men stands on the bank and holds her. */
  private held = false;

  override muster(): void {
    const { town } = this;
    if (!this.building) return;
    this.keep('boat', smallBoat(town.age), 1);
    if (!this.boat) return;
    this.keep('steersman', 'worker', 1);
    this.keep('rower', 'worker', 2);
    for (const [guest, count] of Object.entries(GUESTS)) this.keep(guest, guest, count);
  }

  private get boat(): Being | undefined {
    return this.member('boat') ?? this.members.find((me) => me.role === 'boat' && !me.gone);
  }

  private vessel(boat: Being): Vessel {
    return trafficOf(this.town).join(boat);
  }

  // ---------------------------------------------------------------- how they come

  override arrive(me: Being): void {
    const { town, boat } = this;
    if (me === boat) this.launch(me);
    else if (isCrew(me) && boat) putAboard(me, boat, this.seatOf(me, boat));
    else {
      const home = this.homeOn(me, scatter(me.seed, 84) < 0.5 ? 0 : 1);
      if (home) town.putInside(me, home);
      else {
        const { x, y } = this.banks[0]?.landing.top ?? me;
        town.putAtEdge(me, x, y);
        hide(me);
      }
    }
  }

  /** She lies at her landing; if somebody looks at it who has just had the ferry built, she comes down the river first. */
  private launch(boat: Being): void {
    const { town } = this;
    this.lookAtTheBanks(boat);
    this.since = town.seconds;
    // When the town is opened she may just as well lie on the other side.
    if (boat.skips > 0 && this.banks[1] && scatter(this.seed, 83) < 0.5) this.at = 1;
    const berth = this.banks[this.at]?.berth;
    if (!berth) return;
    boat.x = berth.x;
    boat.y = berth.y;
    boat.heading = berth.heading;
    if (boat.skips > 0 || !town.inSight(berth.x, berth.y)) return;
    this.phase = 'comes';
    trafficOf(town).putInLane(this.vessel(boat), town.land.h + BEYOND, -1);
  }

  // ---------------------------------------------------------------- what they have in mind

  override think(): void {
    const { town, boat, turn } = this;
    if (!boat || this.closing) return;
    this.lookAtTheBanks(boat);
    if (this.phase !== 'lies') return;
    if (turn && (turn.gone || turn.leaving || town.seconds - this.turnAt > A_TURN)) this.forget(turn);
    if (this.turn) return;
    // Those who come down the way wait until those who go up have passed.
    const next = this.nextOut(boat) ?? (this.leaving.size > 0 ? null : this.nextIn());
    if (next) {
      this.held = true;
      this.since = town.seconds;
      if (!this.isHeld(boat)) return;
      this.turn = next;
      this.turnAt = town.seconds;
      return;
    }
    if (this.leaving.size > 0) return;
    const goes = this.setsOut();
    if (goes || (!this.seats.some((me) => me) && town.seconds - this.since > HOLDS)) this.held = false;
    if (goes && this.allAboard(boat) && this.riverIsFree(boat)) {
      this.at = across(this.at);
      this.phase = 'off';
    }
  }

  /** Whether people get down to her on both banks. */
  private get dry(): boolean {
    const [own, other] = this.banks;
    return own !== null && other !== null && own.dry && other.dry;
  }

  /** Whether somebody who waits on that bank is still taken over today. */
  private takes(side: Side): boolean {
    return this.dry && this.clock.between(FROM, side === 1 ? LAST : TILL);
  }

  private get asleep(): boolean {
    return this.phase === 'lies' && this.clock.between(NIGHT, MORNING);
  }

  private lookAtTheBanks(boat: Being): void {
    const { town, site } = this;
    const { fair } = trafficOf(town);
    for (const side of SIDES) {
      const landing = town.places.landing(site, side === 1);
      if (!landing) {
        this.banks[side] = null;
        continue;
      }
      const berth = berthAt(town.land, fair, boat, landing.bow);
      const off = offBerth(town.land, fair, boat, berth);
      this.banks[side] = { landing, berth, off, dry: town.dry(landing.top.x, landing.top.y) };
    }
  }

  /** On which bank somebody is. */
  private sideOf(me: Being): Side {
    const { fair, level } = trafficOf(this.town);
    const top = this.banks[0]?.landing.top ?? me;
    return fair.beside(me.x, me.y, level) < 0 === fair.beside(top.x, top.y, level) < 0 ? 0 : 1;
  }

  /** Who gets out here next: whoever sits nearest to the bow. When the flood stops her all get out. */
  private nextOut(boat: Being): Being | null {
    let next: Being | null = null;
    for (const me of this.seats) {
      if (!me || me.bearer !== boat || (this.dry && this.from.get(me) === this.at)) continue;
      if (!next || me.deckX > next.deckX) next = me;
    }
    return next;
  }

  /** Who gets in here next, if there is a place left: whoever has waited longest. */
  private nextIn(): Being | null {
    if (!this.takes(this.at) || this.freeSeat() < 0) return null;
    for (const me of this.waiting) if (this.sideOf(me) === this.at) return me;
    return null;
  }

  /** The free place farthest from the bow. */
  private freeSeat(): number {
    const { boat } = this;
    if (!boat) return -1;
    const deck = seatsOf(boat, 'deck');
    let best = -1;
    for (let k = 0; k < deck.length; k++)
      if (!this.seats[k] && (best < 0 || deck[k].ahead < deck[best].ahead)) best = k;
    return best;
  }

  /** Whether it is time to go over. */
  private setsOut(): boolean {
    const { at, dry } = this;
    const waited = this.town.seconds - this.since > WAITS;
    // Home, where she lies by night and as long as the flood is over the landings.
    if (at === 1 && !(dry && this.clock.between(FROM, TILL)))
      return this.banks[0] !== null && (waited || !dry);
    if (!dry) return false;
    if (this.freeSeat() < 0) return true;
    if (!waited) return false;
    if (this.seats.some((me) => me)) return true;
    if (this.takes(across(at))) for (const me of this.waiting) if (this.sideOf(me) !== at) return true;
    return false;
  }

  /** The one who holds her has come to his place on the bank. */
  private isHeld(boat: Being): boolean {
    const me = this.bowman;
    return me?.bearer === boat && me.speed === 0 && me.deckX > boat.length / 2;
  }

  /** The crew is at its places, and whoever goes along has sat down. */
  private allAboard(boat: Being): boolean {
    const crew = this.members.filter(isCrew);
    if (crew.some((me) => me.bearer !== boat || me.speed > 0 || me.deckX > boat.length * 0.4)) return false;
    return this.seats.every((me) => !me || (me.bearer === boat && me.speed === 0));
  }

  private riverIsFree(boat: Being): boolean {
    const [a, b] = [this.banks[0]?.berth.y ?? boat.y, this.banks[1]?.berth.y ?? boat.y];
    return trafficOf(this.town).isClear(this.vessel(boat), Math.min(a, b) - 1, Math.max(a, b) + 1, TAKES);
  }

  /** Somebody is no longer waited for. */
  private forget(me: Being): void {
    this.waiting.delete(me);
    this.leaving.delete(me);
    if (this.turn === me) this.turn = null;
    const k = this.seats.indexOf(me);
    if (k >= 0 && me.bearer !== this.boat) this.seats[k] = null;
  }

  // ---------------------------------------------------------------- the boat

  private helm(boat: Being, dt: number): Helm {
    const v = this.vessel(boat);
    const { helm } = v;
    const traffic = trafficOf(this.town);
    const to = this.banks[this.at];
    const from = this.banks[across(this.at)];
    if (this.phase === 'comes' || this.phase === 'leaves') {
      v.bound = -1;
      v.crosses = false;
      v.needs = reachOf(boat);
      if (this.phase === 'comes' && to && boat.y < to.off.y) this.phase = 'in';
      else {
        traffic.keepsOn(v, boat.pace, this.stroke(boat), dt);
        return helm;
      }
    }
    v.bound = 0;
    v.crosses = this.phase !== 'lies';
    v.needs = boat.breadth / 2;
    if (!to) return helm;
    if (this.phase === 'off' && from) {
      const [near, far] = [from.off, to.off];
      const up = traffic.fair.at(near.y, traffic.level).down + Math.PI;
      const heading = up + (far.x > near.x ? -SLANT : SLANT);
      if (Math.hypot(far.x - near.x, far.y - near.y) < NARROW) this.phase = 'in';
      else if (
        boat.distanceTo(near.x, near.y) < NEAR.off &&
        Math.abs(turnBetween(boat.heading, heading)) < NEAR.turn
      )
        this.phase = 'over';
      else return moors(helm, near.x, near.y, heading);
    }
    if (this.phase === 'over') {
      const { x, y } = to.off;
      if (boat.distanceTo(x, y) < NEAR.there) this.phase = 'in';
      else {
        v.needs = reachOf(boat);
        traffic.carries(v);
        helm.x = x;
        helm.y = y;
        helm.berth = null;
        helm.through = against(boat, Math.hypot(helm.streamX, helm.streamY));
        helm.act = this.stroke(boat);
        return helm;
      }
    }
    const { x, y, heading } = to.berth;
    moors(helm, x, y, heading);
    if (this.phase !== 'lies' && lies(boat, helm)) {
      this.phase = 'lies';
      this.since = this.town.seconds;
    }
    return helm;
  }

  /** What is seen of her while her crew drives her: paddles are no part of a boat, oars are. */
  private stroke(boat: Being): string {
    return seatsOf(boat, 'row').length > 0 ? 'row' : 'stand';
  }

  // ---------------------------------------------------------------- what each of them does

  override *live(me: Being): Row {
    if (me === this.boat) yield sail((boat, dt) => this.helm(boat, dt), Number.POSITIVE_INFINITY, 'ferry');
    else if (isCrew(me)) yield* this.works(me);
    else {
      this.waiting.delete(me);
      this.leaving.delete(me);
      if (me.bearer && me.bearer === this.boat) yield* this.rides(me);
      else if (me.hidden) yield* this.setsOutFor(me);
      else yield* this.goesHome(me);
    }
  }

  /** The one of the two who sits nearest to the bow gets out and holds her. */
  private get bowman(): Being | undefined {
    return this.member('rower', 0);
  }

  private taskOf(me: Being): Task {
    if (this.asleep) return 'sleeps';
    if (me.role === 'steersman') return 'steers';
    if (this.phase === 'over' || this.phase === 'comes' || this.phase === 'leaves') return 'drives';
    return this.held && this.phase === 'lies' && me === this.bowman ? 'holds' : 'sits';
  }

  /** Where one of the crew has his place while she is under way. */
  private seatOf(me: Being, boat: Being): Deck {
    const seats = me.role === 'steersman' ? seatsOf(boat, 'steer') : driversOf(boat);
    return seats[Math.min(me.n, seats.length - 1)] ?? AMIDSHIPS;
  }

  private *works(me: Being): Row {
    const { boat } = this;
    if (!boat) return;
    const task = this.taskOf(me);
    const until = (): boolean => this.taskOf(me) !== task;
    const at = this.seatOf(me, boat);
    if (task === 'holds') {
      const beside = (): Deck => {
        const bank = this.banks[this.at];
        return bank ? onTheBank(boat, bank.landing.beside) : at;
      };
      if (me.deckX < boat.length / 2 - 0.1) yield aboard(boat, stemOf(boat), 'stand', 0, 'ferry');
      const place = beside();
      const moved = (): boolean => {
        const { ahead, side } = beside();
        return Math.hypot(ahead - place.ahead, side - place.side) > MOVED;
      };
      yield aboard(boat, place, 'stand', Number.POSITIVE_INFINITY, 'ferry', {
        until: () => until() || moved(),
      });
      return;
    }
    // Over the stem again.
    if (me.deckX > boat.length / 2 - 0.1) yield aboard(boat, stemOf(boat), 'stand', 0, 'ferry');
    if (task === 'sleeps') {
      me.hold('');
      const deck = seatsOf(boat, 'deck');
      const bed = deck[me.role === 'steersman' ? deck.length - 1 : me.n] ?? at;
      yield aboard(boat, bed, 'sleep', Number.POSITIVE_INFINITY, 'ferry', { until });
      return;
    }
    const stroke = driversOf(boat)[me.n]?.role ?? 'row';
    const act = task === 'steers' ? 'steer' : task === 'drives' ? stroke : 'sit';
    me.hold(act === 'steer' ? 'oar' : act === 'row' || act === 'sit' ? '' : act);
    const beat = task === 'drives' ? { beat: () => strokeOf(boat, stroke) } : {};
    yield aboard(boat, at, act, Number.POSITIVE_INFINITY, 'ferry', { until, ...beat });
  }

  /** From home, or from beyond the edge of the map, down to the ferry; on board when their turn has come. */
  private *setsOutFor(me: Being): Row {
    const { building } = this;
    // When the town is opened some of them are on the way already, or wait.
    if (!(me.skips > 0 && scatter(me.seed, 85) < 0.5)) yield stay('sit', me.dice.between(...BUSY), 'home');
    if (!building) return;
    if (!this.takes(0)) {
      yield waitFor(() => this.takes(0), 60, 'sit', 'home');
      return;
    }
    if (!me.door) me.hidden = false;
    const side = this.sideOf(me);
    const place = this.waitingPlace(me, side, building);
    if (!place || !(yield go(place, 'cross', side === 0 && place.inside ? { into: building } : {}))) {
      yield* this.goesHome(me);
      return;
    }
    this.waiting.add(me);
    const act = place.act || (scatter(me.seed, 86) < 0.6 ? 'squat' : 'stand');
    while (this.turn !== me && this.takes(side)) {
      yield waitFor(() => this.turn === me || !this.takes(side), 60, act, 'cross');
    }
    this.waiting.delete(me);
    const seat = this.freeSeat();
    const bank = this.banks[side];
    if (this.turn !== me || seat < 0 || !bank) {
      this.forget(me);
      yield* this.goesHome(me);
      return;
    }
    this.seats[seat] = me;
    this.from.set(me, side);
    const { top, foot } = bank.landing;
    if (side === 0) {
      yield go(top, 'cross', { into: building });
      yield go(foot, 'cross', { into: building });
    } else {
      yield go(top, 'cross', { near: 0.15 });
      yield go(foot, 'cross', { pace: 0.8, trodden: true });
    }
    if (this.turn !== me || this.phase !== 'lies' || this.at !== side) {
      this.forget(me);
      yield* this.goesHome(me);
      return;
    }
    yield* this.rides(me);
  }

  /** Over the stem to a place on her deck, and at the other bank ashore again. */
  private *rides(me: Being): Row {
    const { boat, building, town } = this;
    const seat = boat && (seatsOf(boat, 'deck')[this.seats.indexOf(me)] ?? AMIDSHIPS);
    if (!boat || !seat) return;
    const inside = { ...this.seatOf(me, boat), turn: 0, height: seat.height };
    if (me.bearer !== boat) {
      yield aboard(boat, stemOf(boat), 'stand', 0, 'cross');
      // The next one may come.
      if (this.turn === me) this.turn = null;
      this.since = town.seconds;
      yield aboard(boat, inside, 'stand', 0, 'cross');
    }
    yield aboard(boat, seat, 'sit', Number.POSITIVE_INFINITY, 'cross', { until: () => this.turn === me });
    const side = this.at;
    const bank = this.banks[side];
    if (!bank || !building) return;
    yield aboard(boat, inside, 'stand', 0, 'cross');
    yield aboard(boat, stemOf(boat), 'stand', 0, 'cross');
    yield aboard(boat, onTheBank(boat, bank.landing.foot), 'stand', 0, 'cross');
    this.seats[this.seats.indexOf(me)] = null;
    this.leaving.add(me);
    if (this.turn === me) this.turn = null;
    this.since = town.seconds;
    const { top, back } = bank.landing;
    if (side === 0) {
      town.standsIn(me, building);
      yield go(top, 'cross', { into: building });
    } else yield go({ ...top, way: back }, 'cross', { near: 0.2, pace: 0.75, face: null, trodden: true });
    this.leaving.delete(me);
    yield* this.goesHome(me);
  }

  /** Where one waits for her: at the places of the ferry's picture, or on open ground above the landing. */
  private waitingPlace(
    me: Being,
    side: Side,
    ferry: Building,
  ): { x: number; y: number; face?: number; act: string; inside: boolean } | null {
    const { town } = this;
    const top = this.banks[side]?.landing.top;
    if (!top) return null;
    if (side === 0)
      for (const { x, y, face, act } of town.places.works(ferry))
        if (!town.taken(x, y, 0.05, me)) return { x, y, face, act, inside: true };
    const [x, y] = [top.x - Math.cos(top.face) * 0.6, top.y - Math.sin(top.face) * 0.6];
    const spot = town.spotAround(me, x, y, 1, 0.1) ?? town.spotAround(me, x, y, 2, 0.1);
    return spot && { ...spot, face: Math.atan2(top.y - spot.y, top.x - spot.x), act: '', inside: false };
  }

  /** To a home on this bank; where nobody lives, on beyond the edge of the map. */
  private *goesHome(me: Being): Row {
    const { town } = this;
    const home = this.homeOn(me, this.sideOf(me));
    if (home) {
      if (yield goInto(home, 'home')) return;
    }
    const edge = town.edgeFrom('person', me.x, me.y);
    if (edge && (yield go(edge, 'away', { near: 0.3 }))) hide(me);
    else yield stay('squat', 20, 'rest');
  }

  /** The home on one of the banks to which somebody goes: always the same one, as long as it stands. */
  private homeOn(me: Being, side: Side): Building | null {
    const { town } = this;
    const top = this.banks[side]?.landing.top;
    if (!top) return null;
    const { ways, places } = town;
    const land = ways.near('person', top.x, top.y);
    const homes: { b: Building; far: number }[] = [];
    for (const b of town.buildings('house')) {
      if (b.built < 1) continue;
      const { outX, outY } = places.door(b);
      const far = Math.hypot(outX - top.x, outY - top.y);
      if (far < FAR && ways.sameLand(land, outX, outY)) homes.push({ b, far });
    }
    homes.sort((a, b) => a.far - b.far || a.b.id - b.b.id);
    return homes[Math.floor(scatter(me.seed, 87) * Math.min(HOMES, homes.length))]?.b ?? null;
  }

  // ---------------------------------------------------------------- the end, and the card

  /** When the ferry is pulled down she goes off down the river with whoever is on board. */
  override *depart(me: Being): Row {
    const { boat } = this;
    if (me === boat) {
      const gone = (): boolean => me.y < -BEYOND;
      yield sail((b, dt) => this.leaves(b, dt), Number.POSITIVE_INFINITY, 'away', gone);
    } else if (isCrew(me)) {
      while (boat && !boat.gone) yield* this.works(me);
    } else if (boat && me.bearer === boat) {
      const seat = seatsOf(boat, 'deck')[this.seats.indexOf(me)] ?? AMIDSHIPS;
      yield aboard(boat, seat, 'sit', Number.POSITIVE_INFINITY, 'away');
    } else yield* this.goesHome(me);
  }

  /** Off the bank as soon as her crew is on board, and then down the river. */
  private leaves(boat: Being, dt: number): Helm {
    this.held = false;
    if (this.phase === 'lies' && this.allAboard(boat)) {
      this.at = across(this.at);
      this.phase = 'off';
    } else if (this.phase !== 'lies' && this.phase !== 'off') this.phase = 'leaves';
    return this.helm(boat, dt);
  }

  override card(me: Being): Partial<BeingCard> {
    const { building } = this;
    if (me.role === 'boat') return { title: { key: 'life.title.ferry' } };
    if (!isCrew(me)) return {};
    return {
      title: { key: 'life.title.ferryman' },
      lines: building ? [line('work', placeOf(building))] : [],
    };
  }
}

/** So many tiles beyond the edge of the map she has come from, or is gone. */
const BEYOND = 3;
const AMIDSHIPS: Deck = { ahead: 0, side: 0, height: 0.06, turn: 0 };

const isCrew = (me: Being): boolean => me.role === 'steersman' || me.role === 'rower';

/** The places of those who drive her, that nearest to the bow first. */
const driversOf = (boat: Being) =>
  [...seatsOf(boat, 'row', 'paddle', 'paddle-left')].sort((a, b) => b.ahead - a.ahead);

/** Out of sight, beyond the edge of the map. */
function hide(me: Being): void {
  me.hidden = true;
  me.claimX = -9;
}

/** Poles bring her to a point and hold her there, turned so. */
function moors(helm: Helm, x: number, y: number, heading: number): Helm {
  helm.x = x;
  helm.y = y;
  helm.berth = heading;
  helm.through = 0;
  helm.act = 'stand';
  helm.streamX = 0;
  helm.streamY = 0;
  return helm;
}

export const FERRIES: CompanyKind = {
  name: 'ferries',
  ofBuildings: true,
  staffs: ['ferry'],
  sites: (town) =>
    town
      .buildings('ferry')
      .filter((b) => b.built >= 1)
      .map((b) => b.id),
  found: (town, site, sort) => new Ferry(town, site, sort),
};
