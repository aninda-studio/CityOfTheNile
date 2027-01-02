// SPDX-License-Identifier: GPL-3.0-or-later
//
// The boats that go up and down the river, and those that call at a dock. To the south they sail before the north
// wind, or are paddled in the age before there were sails; to the north they lay the mast down and go with the
// stream, by oars or paddles for a while and then drifting: docs/research/visual/town-boats.md, "boats". Hours,
// months and paces: docs/research/life/nature-in-numbers.md 6 and weather-and-people.md, "boats' day". When the wind
// dies, or blows hot from the south, they come to the bank: the hands haul the sail down, poles bring her in, and she
// is tied up there; by night the crew sleeps on board (what each of them does: duties.ts), and those on the bank for whom
// there is no room (camp.ts). At a dock some of the hands carry her goods ashore, and others on board (loading.ts). Nobody has modelled a small boat with a sail yet, so those
// are seen on their way down only.
// How many there are, how long they stay at a dock and how long they row before they rest are guesses.

import type { PartnerDef } from '../../core/types';
import { lies } from '../afloat';
import type { Being } from '../being';
import { WALKING_PACE } from '../clock';
import { Company, type CompanyKind } from '../company';
import { aloftOf, drivenBy, hullOf, largeBoat, smallBoat } from '../kinds/boats';
import { mps } from '../kinds/kind';
import { scatter } from '../scatter';
import { aboard, type Deck, type Helm, type Point, type Row, sail } from '../steps';
import { line, placeOf } from '../telling';
import type { Town } from '../town';
import type { BeingCard, Words } from '../types';
import { turnBetween } from '../walk';
import { FRESH } from '../weather';
import type { State, Why } from '../whys';
import { type Berth, berthAt, brinkAt, offBerth } from './berth';
import { Camp } from './camp';
import { Cargo, seenAs, type Trade } from './cargo';
import { goesOver, isInHouse, putAboard, sideTo, strokeOf } from './crew';
import { Crew, type Post, type Trim } from './duties';
import { leisureOf } from './leisure';
import { Loading } from './loading';
import { Mooring } from './mooring';
import { against, paceBefore, reachOf, stopsIn, trafficOf, type Vessel } from './traffic';

/** One boat for so many rows of the map, and never fewer or more than so many. */
const ROWS_EACH = 26;
const [FEWEST, MOST] = [2, 4];
/** With less water in the river than on these days of the year nobody sets out with a large boat: nine months remain. */
const [OPENS, CLOSES] = [25, 285];
/** Hours of the day in which paddlers go up the river, and in which somebody sets out down it: large boats, small ones. */
const PADDLES = [6, 17.5] as const;
const DOWN = { large: [6, 15], small: [5.5, 12.5] } as const;
/** Between these a boat may be on her way down when the town is opened: later she would not be off the map by night. */
const BY_DAY = [5.5, 15] as const;
/** Between these the crew sleeps. In the hour before the first they lie down one after another, and get up so within the last. */
const [NIGHT, MORNING] = [20, 5];
const [TURNS_IN, GETS_UP] = [1, 0.6];
/** Those who steer her and look out do so within the first so much of that hour. */
const FIRST = 0.3;
/**
 * Those who sleep on the bank go there from this hour on, one after another, each so much later than the one before.
 * From the second on nobody goes any more: whom the river has driven back on board then stays there until the morning.
 */
const ASHORE = { from: 16.8, each: 0.2, last: 1 };
/** The wind over the river by day, as a share of that which the weather gives: it is weaker in the valley of the south. */
const OVER_WATER = { north: 0.95, south: 0.65 } as const;
/** Seconds in which two thirds of a change of the wind are felt by a sail. */
const FEELS = 30;
/** No hull goes faster than so many metres a second for the root of its length and the pull of the earth. */
const WAVE = 0.22;
/** She must gain so many tiles a second against the stream, or she waits for a better wind; to set out, a little more. */
const GAINS = { on: 0.05, out: 0.07 };
/** Nobody sets out when the wind, or the day of the paddlers, is over in so many hours. */
const LASTS = 2.5;
/** So many hours before that whoever is on the way looks for a place for the night. */
const EARLY = 1;
/** Seconds in which a sail comes down, and goes up: as in art/blender/live/boats.py, for the slowest of them. */
const LOWERS = 10.2;
const HOISTS = 20.2;
/** It does not move before the hands stand at its rope, each so near to his place, in tiles; but nobody waits longer than that. */
const AT_IT = 0.03;
const GATHERS = 5;
/** Seconds that she lies at a dock at least, and at the bank; and that she is beyond the edge of the map. */
const AT_THE_DOCK = [200, 400] as const;
const AT_THE_BANK = 20;
const BEYOND_IT = [20, 70] as const;
/** So many tiles beyond the edge nothing of her is seen any more. */
const BEYOND = 3;
/** Seconds for which a crew rows or paddles down the river, and for which it lets her drift. */
const ROWS = [40, 70] as const;
const DRIFTS = [15, 30] as const;
/** She looks for a place at the bank within so many tiles of the first that she can reach; the places of others get so much room. */
const SEEKS = 11;
const ROOM = { ship: 0.8, landing: 1.5, people: 0.8 };
/** Beside her so much of the channel must be free that the broadest ship gets past her: her hull, or a yard with so much more. */
const PASSES = 1;
const YARDS = 0.4;
/** So many tiles before a place she steers for it; if it lies across the river she waits for a free moment farther off. */
const STEERS = 1.5;
const CROSSES = 2.5;
/** She gets over it slowly, so many tiles a second on the whole; and so many seconds later she is out of the others' way. */
const GETS_OVER = 0.12;
const OUT_OF_IT = 8;
/** The nearer she is to it the slower she goes: tiles a second for each tile, but no less than that. */
const SLOWS = 0.3;
const CREEPS = 0.05;
/** Tiles more than she needs for a stop within which nothing is sought. */
const SOONEST = 2.5;
/** So many tiles before she turns to it her sail comes down. */
const FURLS = 2.6;
/** Seconds that it takes to untie her rope; to push her off the bank; and until her sail is set and she has gathered way. */
const UNTIES = 16;
const PUSHES_OFF = 10;
const COMES_OFF = 34;
/** Once her crew makes ready to go nobody ties her up again for so many seconds, although others pass meanwhile. */
const READY = 40;
/** Between these hours her crew begins to carry goods at a dock; and when that is done she stays for so many seconds yet. */
const CARRIES = [5.5, 17] as const;
const RESTS = [15, 50] as const;
/** So near to his place somebody is back at it. */
const AT_HOME = 0.1;
/** So many things each of them carries ashore at a dock, about, and as many on board. */
const EACH = 2;
/** Tiles that are left between the bank and the end of her yard when the sail goes up. */
const CLEARS = 0.1;
/** She is off the bank when she is so near to the point there, in tiles, and nearly turned as she shall be. */
const NEAR = { off: 0.2, turn: 0.3, there: 0.3 };
/** From the east bank she points a little to the west when she sets out, in radians. */
const SLANT = 0.4;
/** Whoever is farther from her lane than that is still crossing the river. */
const ASIDE = 0.45;
/** What a man at rest does while he does nothing. */
const IDLE: ReadonlySet<string> = new Set(['sit', 'squat', 'stand']);
/** With less way than that over the ground, tiles a second, whoever lets another pass stands still for those who look on. */
const STANDS = 0.04;
/** Those with whom a town trades and who live down the river from it: a ship that calls at its dock comes from them. */
const DOWNRIVER: ReadonlySet<string> = new Set(['delta', 'itjtawy', 'north', 'nubt']);
/**
 * Up the river; steering for a place at the bank; brought in there; tied up; brought off again; down the river; and
 * beyond the edge of the map.
 */
type Phase = 'up' | 'to' | 'in' | 'lies' | 'off' | 'down' | 'away';

/** Her sail stands, comes down, lies on its lower yard, goes up; or there is none, or the mast is laid down with it. */
type Rig = 'set' | 'lower' | 'moored' | 'hoist' | 'laid';

/** Where somebody ties up for a night: a row of the west bank (-1) or of the east bank (1). */
interface Spot {
  readonly side: -1 | 1;
  readonly row: number;
}

/** A place at the bank. */
interface Place {
  readonly berth: Berth;
  /** Where she floats free before it. */
  readonly off: Point;
  /** The west bank is -1, the east bank 1. */
  readonly side: -1 | 1;
}

class Voyage extends Company {
  private phase: Phase = 'away';
  /** Beyond the edge: the way that she will go next. 1 is to the south. */
  private next: 1 | -1 = 1;
  private rig: Rig = 'laid';
  private rigAt = 0;
  /** What her sail shall be; what the hands have been called to its rope for; and until when she waits for them. */
  private wants: 'set' | 'moored' = 'set';
  private calls: 'lower' | 'hoist' | null = null;
  private callsTill = 0;
  private crew: Crew | null = null;
  /** What goes on on board; and a number that goes up whenever that changes, so that nobody need ask more than that. */
  private trim: Trim = {
    busy: false,
    strokes: false,
    poles: 0,
    still: false,
    mast: false,
    sail: false,
    hauls: false,
    rope: '',
    carry: 0,
    plank: 1,
  };
  private told = '';
  private turn = 0;
  /** The place for which she makes or where she lies, and on which bank and row it is; null: at her dock. */
  private place: Place | null = null;
  private spot: Spot | null = null;
  /** She has been at her dock on this voyage. */
  private called = false;
  /** Until then she stays where she is; and she would set out, but the river is not free, or her rope not untied. */
  private until = 0;
  private waits = false;
  /** Under way up the river, she has stopped for another. */
  private lets = false;
  /** What she has on her deck; and how it is carried ashore at her dock. */
  private cargo: Cargo | null = null;
  private loading: Loading | null = null;
  /** The rope that holds her at the bank; what has to be done with it; and until when she is ready to go. */
  private rope: Mooring | null = null;
  /** Where those of her crew sleep for whom she has no room. */
  private camp: Camp | null = null;
  private asks: Trim['rope'] = '';
  private readyTill = 0;
  /** She is off the bank, and nobody comes in whose way she would be before she is on her side of the river. */
  private free = false;
  /** The crew drives her down the river, or lets her drift, until then. */
  private rows = true;
  private rowsTill = 0;
  /** The wind as her sail feels it, in tiles a second. */
  private wind = -1;
  /** Her crew paddles although she has oars (kinds/boats.ts). */
  private paddles = false;

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    private readonly small: boolean,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const { town, small } = this;
    this.keep('boat', small ? smallBoat(town.age) : largeBoat(town.age), 1);
    const { crew } = this;
    if (!crew) return;
    this.keep('steersman', 'worker', crew.steers.length);
    this.keep('hand', 'worker', crew.hands.length);
    this.keep('lookout', 'man', crew.look.length);
    this.keep('ropes', 'worker', crew.roof.length);
  }

  private get boat(): Being | undefined {
    return this.members.find((me) => me.role === 'boat' && !me.gone);
  }

  /**
   * Under way the hours go by slowly, and so they do while a crew brings her in or off, ties her up or unties her, or
   * carries her goods: that is done within one or two of them. And whoever only waits until others have passed does not
   * wait for half a day.
   */
  override haste(): number {
    const { waits, asks, phase, loading } = this;
    const works = asks !== '' || (phase === 'lies' && loading?.holds);
    return waits || works || phase === 'in' || phase === 'off' ? WALKING_PACE : 1;
  }

  // ---------------------------------------------------------------- how they come

  override arrive(me: Being): void {
    const { boat } = this;
    if (me === boat) this.launch(me);
    else if (boat) putAboard(me, boat, this.postOf(me).at);
  }

  /** When the town is opened she is somewhere on the river, or lies at the bank or her dock; else she comes to it. */
  private launch(boat: Being): void {
    const { town, seed } = this;
    this.paddles = !this.small && drivenBy(boat.kind, town.age, scatter(seed, 88)) === 'paddle';
    const crew = new Crew(boat, this.paddles ? 'paddle' : hullOf(boat.kind).by);
    this.crew = crew;
    this.cargo = new Cargo(boat, this.laid, seed, this.tradeOf(crew));
    if (!this.goesDownOnly) {
      this.rope = new Mooring(boat);
      this.camp = new Camp(boat, this.rope, (at, room) => this.loading?.isFloor(at, room) ?? false);
    }
    if (this.building)
      this.loading = new Loading(boat, this.cargo, this.rope, crew.gang, () => this.isAtRope);
    this.starts(trafficOf(town).join(boat));
    this.orders(boat);
  }

  /** What she brings to the town of her dock, and takes from there. */
  private tradeOf({ gang }: Crew): Trade | null {
    const { partner } = this;
    if (!partner) return null;
    return { brings: seenAs(partner.sells), takes: seenAs(partner.buys), most: EACH * gang(1).length };
  }

  /** Where she is, and what she is about, when she is seen for the first time. */
  private starts(v: Vessel): void {
    const { boat } = v;
    const { town, seed, site, clock } = this;
    const { h } = town.land;
    if (boat.skips === 0) {
      this.goesAway(v, this.goesDownOnly ? -1 : 1);
      this.until = town.seconds + 5;
      return;
    }
    const row = this.building
      ? h * scatter(seed, 89)
      : (h * (site - 0.75 + scatter(seed, 89) * 0.5)) / boatsOn(town);
    const byDay = clock.between(...BY_DAY);
    if (this.goesDownOnly || scatter(seed, 90) < 0.5) {
      if (byDay && !this.building && (this.small || this.inSeason)) this.sets(v, row, -1);
      else if (this.goesDownOnly) this.goesAway(v, -1);
      else this.rests(v, row);
    } else if (this.goesUp(boat, true) && this.inSeason && !this.building) this.sets(v, row, 1);
    else this.rests(v, row);
  }

  /** Lies at her dock, or at the bank to the south of a row. */
  private rests(v: Vessel, row: number): void {
    const { boat } = v;
    this.changes(v, 1);
    if (this.building) {
      this.spot = null;
      this.place = this.placeAt(boat, null);
      this.called = true;
    } else {
      boat.y = row;
      this.seeks(boat);
    }
    if (!this.place) {
      this.goesAway(v, 1);
      return;
    }
    trafficOf(this.town).putInBerth(v, this.place.berth);
    this.rope?.tiesAtOnce();
    if (this.clock.between(...CARRIES)) this.loading?.opens();
    this.phase = 'lies';
    this.wants = 'moored';
    if (this.rig === 'set') this.rigs(v, 'moored');
    // Whoever is tied up at the bank waits for nothing but the wind.
    const most = this.building ? AT_THE_DOCK[0] : 3 * AT_THE_BANK;
    this.until = this.town.seconds + this.dice.between(AT_THE_BANK, most);
  }

  // ---------------------------------------------------------------- where she goes, and when

  /** Small boats have no sail, and nobody rows them up the river all day long: paddlers do. */
  private get goesDownOnly(): boolean {
    return this.small && this.boat !== undefined && hullOf(this.boat.kind).by !== 'paddle';
  }

  private get inSeason(): boolean {
    const { day } = this.town;
    return this.small || (day >= OPENS && day < CLOSES);
  }

  /** The hours of the day in which the north wind blows; not every boat trusts it as early as the next. */
  private get breeze(): readonly [number, number] {
    const { climate, day } = this.town;
    const later = scatter(this.seed, 92);
    // From April to October, and in the winter.
    const summer = day >= 280 || day < 129;
    if (climate === 'south') return [11 + later, summer ? 18 : 16.5];
    return [(summer ? 9 : 11) + later, summer ? 19.3 : 18.3];
  }

  /**
   * Whether she gets on up the river now: before the wind as long as it blows, or with paddles by day. `out`: whether
   * it is worth while to set out.
   */
  private goesUp(boat: Being, out: boolean): boolean {
    const { town, clock } = this;
    const { sails } = hullOf(boat.kind);
    const [from, to] = sails === 0 ? PADDLES : this.breeze;
    if (out ? !clock.between(from, to - LASTS) : !clock.between(MORNING, to - EARLY)) return false;
    if (sails === 0) return true;
    if (town.weather.dust > 0) return false;
    const { fair, level } = trafficOf(town);
    const stream = fair.stream(fair.at(boat.y, level).middle, boat.y, level);
    return this.pace(boat, stream) - stream > (out ? GAINS.out : GAINS.on);
  }

  /** How fast she goes up the river through the water, with the stream against her: before the wind, or by paddles. */
  private pace(boat: Being, stream: number): number {
    const { sails } = hullOf(boat.kind);
    if (sails === 0) return against(boat, stream);
    if (this.wind < 0) this.feels(0);
    const most = mps(WAVE * Math.sqrt((9.81 * boat.length * 0.9) / mps(1)));
    const goes = Math.min(most, sails * (this.wind + stream));
    // Whoever has to go for good does not wait for the wind.
    return this.closing ? Math.max(goes, stream + 0.12) : goes;
  }

  /** The wind changes every few seconds, because the calendar runs: a sail feels its mean. */
  private feels(dt: number): void {
    const { climate, windMean } = this.town;
    const now = mps(windMean * FRESH * OVER_WATER[climate]);
    this.wind = this.wind < 0 ? now : this.wind + (now - this.wind) * (1 - Math.exp(-dt / FEELS));
  }

  override think(): void {
    const { town, boat, phase } = this;
    if (!boat || this.closing) return;
    const v = trafficOf(town).join(boat);
    if (phase === 'away') {
      if (this.setsOut(boat)) this.sets(v, this.next > 0 ? -BEYOND : town.land.h + BEYOND, this.next);
    } else if (phase === 'up') this.looksAhead(boat);
    else if (phase === 'to' || phase === 'in' || phase === 'lies') {
      this.place = this.placeAt(boat, this.spot) ?? this.place;
      if (phase === 'lies') this.staysOrGoes(v);
    }
  }

  /** From beyond the edge of the map. */
  private setsOut(boat: Being): boolean {
    const { town, next, clock, small } = this;
    if (town.seconds < this.until || !this.inSeason) return false;
    const [from, to] = small ? DOWN.small : DOWN.large;
    if (next > 0 ? !this.goesUp(boat, true) : !clock.between(from, to)) return false;
    // Nobody is there who leaves just now, or has just come.
    const edge = next > 0 ? 0 : town.land.h;
    return trafficOf(town).isClear(trafficOf(town).join(boat), edge - 4, edge + 4, 1);
  }

  /**
   * At the bank she is tied up first of all. When the wind is up, and nobody comes along whom she would hinder, her rope
   * is untied; and she is pushed off when whoever has done that is back on board.
   */
  private staysOrGoes(v: Vessel): void {
    const { town, place, rope, loading } = this;
    const { seconds } = town;
    this.loads();
    const isFree = !loading?.holds && !this.camp?.isUsed && seconds >= this.until;
    const goes = isFree && this.inSeason && this.goesUp(v.boat, true);
    const y = place?.off.y ?? v.boat.y;
    const more = rope?.holds ? UNTIES : 0;
    const clear = goes && trafficOf(town).isClear(v, y - 3, y + 2, PUSHES_OFF + more, 0, COMES_OFF + more);
    if (clear) this.readyTill = seconds + READY;
    const asks = rope?.wants(goes && (clear || seconds < this.readyTill), this.isNight) ?? '';
    this.asks = loading?.isInTheWay ? '' : asks;
    // Whoever has just been tied up stays for a while.
    if (this.asks === 'ties' && !rope?.isInVain) this.until = Math.max(this.until, seconds + AT_THE_BANK);
    this.waits = goes;
    if (clear && place && this.isLoose) this.pushesOff();
  }

  /** At her dock her goods are carried ashore once she is tied up, and others on board; then she stays for a while yet. */
  private loads(): void {
    const { loading, rope, camp, spot, clock, town } = this;
    loading?.clears();
    if (!loading || spot) return;
    if (loading.holds) this.until = town.seconds + this.dice.between(...RESTS);
    else {
      const isFree = !this.isAtRope && !camp?.isUsed;
      loading.thinks((!rope || rope.holds || rope.isInVain) && isFree && clock.between(...CARRIES));
    }
  }

  /** Somebody sees to her rope, or is on his way there or back, or would go if nobody stood in his way. */
  private get isAtRope(): boolean {
    if (this.asks !== '' || this.rope?.wants(false, this.isNight)) return true;
    const me = this.members.find(({ role, n }) => role === 'hand' && n === 0);
    if (!me) return false;
    const { ahead, side } = this.postOf(me).at;
    return me.ashore || Math.hypot(me.deckX - ahead, me.deckY - side) > AT_HOME;
  }

  /** Nothing holds her at the bank any more, and all of her crew are on board. */
  private get isLoose(): boolean {
    const { boat, rope, loading } = this;
    if ((rope && !rope.isLoose) || (loading && !loading.isIn)) return false;
    return this.members.every((me) => me === boat || (me.bearer === boat && !me.ashore));
  }

  private pushesOff(): void {
    this.phase = 'off';
    this.asks = '';
    this.waits = false;
    this.free = false;
  }

  /** On her way up: whether her dock is near, or it is time to look for a place at the bank. */
  private looksAhead(boat: Being): void {
    const { town } = this;
    if (this.building && !this.called && !this.spot) {
      const dock = this.placeAt(boat, null);
      const far = dock ? dock.off.y - boat.y : -1;
      if (far > 0.5 && far < SOONEST + stopsIn(boat.speed) + SEEKS) {
        this.place = dock;
        return;
      }
    }
    if (this.place && this.spot) {
      this.place = this.isFree(boat, this.place.berth) ? this.placeAt(boat, this.spot) : null;
      if (this.place) return;
    }
    this.place = null;
    if (!this.goesUp(boat, false) && boat.y > 0 && boat.y < town.land.h) this.seeks(boat);
  }

  /**
   * The next free place before her bow where the others get past her. At the west bank, along which she comes; where a
   * town leaves nothing free there she goes over to the other one.
   */
  private seeks(boat: Being): void {
    const { places } = this.town;
    const { length } = boat;
    const first = boat.y + length / 2 + SOONEST + stopsIn(boat.speed);
    const passes = Math.max(PASSES, trafficOf(this.town).widest + YARDS);
    for (const side of [-1, 1] as const) {
      for (let row = first; row <= first + SEEKS; row += 0.5) {
        if (places.landsBetween(side, row - length - ROOM.people, row + ROOM.people, ROOM.landing)) continue;
        const spot = { side, row };
        const place = this.placeAt(boat, spot);
        if (!place || !this.isFree(boat, place.berth) || this.leaves(boat, place) < passes) continue;
        if (this.isUnderTrees(boat, place)) continue;
        this.spot = spot;
        this.place = place;
        return;
      }
    }
    this.spot = null;
    this.place = null;
  }

  /** Whether nobody lies at a place, or is about to. */
  private isFree(boat: Being, { y }: Berth): boolean {
    return trafficOf(this.town).vessels.every((o) => {
      if (o.boat === boat || o.boat.gone || o.bound !== 0 || o.away) return true;
      return Math.abs(o.boat.y - y) > (o.boat.length + boat.length) / 2 + ROOM.ship;
    });
  }

  /** Whether her mast would stand among the branches of a tree there, or her yards when the sail is set again. */
  private isUnderTrees(boat: Being, { berth, off }: Place): boolean {
    const traffic = trafficOf(this.town);
    const { mast } = traffic.join(boat);
    if (mast === 0) return false;
    const { x, y, heading } = berth;
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    if (traffic.isUnderTree(x + c * mast, y + s * mast, heading, aloftOf(boat, true))) return true;
    const up = traffic.fair.at(off.y, traffic.level).down + Math.PI;
    const [cu, su] = [Math.cos(up), Math.sin(up)];
    return traffic.isUnderTree(off.x + cu * mast, off.y + su * mast, up, aloftOf(boat, false));
  }

  /** Tiles of the channel that are free beside her when she lies at a place. */
  private leaves(boat: Being, { berth: { x, y, heading }, side }: Place): number {
    const { fair, level } = trafficOf(this.town);
    const [c, s] = [Math.cos(heading) * boat.length, Math.sin(heading) * boat.length];
    let least = Number.POSITIVE_INFINITY;
    for (const at of [-0.5, -0.25, 0]) {
      const reach = fair.at(y + s * at, level);
      const aside = (x + c * at - reach.middle) / reach.wide;
      const free = side < 0 ? reach.east - aside : reach.west + aside;
      least = Math.min(least, free - (at < -0.4 ? 0.1 : boat.breadth / 2));
    }
    return least;
  }

  /** Her berth at a row of one of the banks, or at her dock. */
  private placeAt(boat: Being, spot: Spot | null): Place | null {
    const { town, site } = this;
    const { fair, level } = trafficOf(town);
    const bow = spot ? brinkAt(town.land, fair, spot.side, spot.row) : town.places.landing(site, false)?.bow;
    if (!bow) return null;
    const berth = berthAt(town.land, fair, boat, bow);
    const side = fair.beside(bow.x, bow.y, level) < 0 ? -1 : 1;
    return { berth, off: offBerth(town.land, fair, boat, berth), side };
  }

  // ---------------------------------------------------------------- the boat

  /** Under way at a row, in her lane. */
  private sets(v: Vessel, row: number, bound: 1 | -1): void {
    this.changes(v, bound);
    trafficOf(this.town).putInLane(v, row, bound);
    v.away = false;
    this.phase = bound > 0 ? 'up' : 'down';
    this.place = null;
    this.spot = null;
    this.called = false;
    this.rowsTill = 0;
  }

  /** Beyond the edge of the map, from where she comes back another time. */
  private goesAway(v: Vessel, next: 1 | -1): void {
    const { town } = this;
    this.changes(v, next);
    trafficOf(town).putInLane(v, next > 0 ? -BEYOND : town.land.h + BEYOND, next);
    v.bound = 0;
    v.away = true;
    this.next = next;
    this.phase = 'away';
    this.until = town.seconds + this.dice.between(...BEYOND_IT);
  }

  /** Other goods, and mast and sail for the way up the river or for the way down. Where nobody sees it. */
  private changes(v: Vessel, bound: 1 | -1): void {
    const { boat } = v;
    // She comes back down with what she has taken on at the dock.
    if (bound > 0 || !this.loading?.isLaden) this.cargo?.changes(bound);
    if (bound > 0) this.loading?.refills();
    if (v.mast === 0) return;
    this.wants = 'set';
    this.rigs(v, bound > 0 ? 'set' : 'laid');
    boat.carry(`${boat.kind.name}-${bound > 0 ? 'sail' : 'down'}`, '');
  }

  /** From now on her sail is set, comes down and so on; and so far her yards reach out to each side then. */
  private rigs(v: Vessel, rig: Rig): void {
    this.rig = rig;
    this.rigAt = this.town.seconds;
    this.calls = null;
    v.aloft = rig === 'laid' ? v.boat.breadth / 2 : aloftOf(v.boat, rig === 'moored');
  }

  /** Works on her sail until it is as it shall be: the hands are called to the rope, and when they are there it moves. */
  private tends(v: Vessel): void {
    const { rig, wants, calls } = this;
    const { seconds } = this.town;
    if (rig === 'lower' && seconds - this.rigAt > LOWERS) this.rigs(v, 'moored');
    else if (rig === 'hoist' && seconds - this.rigAt > HOISTS) this.rigs(v, 'set');
    else if (rig === wants || (rig !== 'set' && rig !== 'moored')) this.calls = null;
    else if (!calls) {
      this.calls = rig === 'set' ? 'lower' : 'hoist';
      this.callsTill = seconds + GATHERS;
    } else if (seconds > this.callsTill || this.areAtIt()) this.rigs(v, calls);
  }

  /** Whether all who haul stand at the rope and have it in their hands: nobody who is just going away from it. */
  private areAtIt(): boolean {
    return this.members.every((me) => {
      if (me.role !== 'hand') return true;
      const { task, at, act } = this.postOf(me);
      if (task !== 'hauls') return true;
      return me.actName === act && Math.hypot(me.deckX - at.ahead, me.deckY - at.side) < AT_IT;
    });
  }

  private helm(boat: Being, dt: number): Helm {
    const { town } = this;
    const traffic = trafficOf(town);
    const v = traffic.join(boat);
    this.feels(dt);
    v.readies = this.phase === 'off';
    if (this.phase === 'up') this.up(v, dt);
    else if (this.phase === 'down') this.down(v, dt);
    else if (this.phase === 'to') this.to(v, dt);
    else this.atTheBank(v);
    this.tends(v);
    this.orders(boat);
    v.helm.act = this.shown(boat);
    return v.helm;
  }

  private up(v: Vessel, dt: number): void {
    const { boat } = v;
    const traffic = trafficOf(this.town);
    const { fair, level } = traffic;
    let waits = false;
    const byHand = hullOf(boat.kind).sails === 0;
    v.bound = 1;
    v.lands = null;
    v.needs = byHand ? reachOf(boat) : boat.breadth / 2;
    const { place, rig } = this;
    this.wants = 'set';
    // If her place is taken from her when her sail has come down already, poles hold her until it is up again.
    let most = rig === 'moored' || rig === 'hoist' ? CREEPS : Number.POSITIVE_INFINITY;
    if (place) {
      const left = place.off.y - boat.y;
      if (left < -0.5) {
        // Too late: she goes on, and looks for another one.
        this.called = true;
        this.place = null;
        this.spot = null;
      } else {
        const over = place.side > 0;
        const takes = boat.distanceTo(place.off.x, place.off.y) / GETS_OVER + OUT_OF_IT;
        waits = over && !traffic.isClear(v, place.off.y - CROSSES - 0.5, place.off.y + STEERS, takes);
        const stop = over ? CROSSES : STEERS;
        if (left < stop + 0.2 && !waits) {
          this.phase = 'to';
          this.to(v, dt);
          return;
        }
        const far = Math.max(0, left - stop);
        most = Math.max(waits ? 0 : CREEPS, Math.min(SLOWS * far, paceBefore(far)));
        if (far < FURLS) this.wants = 'moored';
      }
    }
    const stream = fair.stream(boat.x, boat.y, level);
    traffic.keepsOn(v, this.pace(boat, stream), byHand, dt, most);
    this.lets = (waits || v.waits !== null) && boat.speed < STANDS;
    v.crosses = Math.abs(fair.beside(boat.x, boat.y, level) - v.lane) > ASIDE;
    if (boat.y > this.town.land.h + BEYOND) this.goesAway(v, -1);
  }

  private down(v: Vessel, dt: number): void {
    const { boat } = v;
    const { town } = this;
    v.bound = -1;
    v.crosses = false;
    v.needs = reachOf(boat);
    if (town.seconds > this.rowsTill) {
      this.rows = this.rowsTill === 0 ? this.dice.chance(0.7) : !this.rows;
      const [least, most] = this.rows ? ROWS : DRIFTS;
      this.rowsTill = town.seconds + this.dice.between(least, most);
    }
    trafficOf(town).keepsOn(v, this.rows ? boat.pace : 0, this.rows, dt);
    if (boat.y < -BEYOND) this.goesAway(v, this.goesDownOnly ? -1 : 1);
  }

  /** Slowly over to a point off the bank. */
  private to(v: Vessel, dt: number): void {
    const { boat, helm } = v;
    const { place } = this;
    if (!place) {
      this.phase = 'up';
      return;
    }
    const { x, y } = place.off;
    const far = boat.distanceTo(x, y);
    v.bound = 1;
    v.crosses = place.side > 0;
    v.lands = place.berth;
    this.wants = 'moored';
    if (far < NEAR.there || y < boat.y - 0.1) {
      this.phase = 'in';
      this.atTheBank(v);
      return;
    }
    trafficOf(this.town).carries(v);
    const stream = Math.hypot(helm.streamX, helm.streamY);
    // Poles reach the bed nearly everywhere: with them she is pushed on, and slowed down.
    helm.x = x;
    helm.y = y;
    helm.berth = null;
    helm.through = Math.max(CREEPS, Math.min(SLOWS * far, paceBefore(far))) + stream;
    helm.driven = true;
    trafficOf(this.town).fends(v, dt);
  }

  /** Brought in by poles and ropes, tied up there, and brought off again; or beyond the edge of the map. */
  private atTheBank(v: Vessel): void {
    const { boat, helm } = v;
    const { town, place } = this;
    const traffic = trafficOf(town);
    v.bound = 0;
    v.crosses = false;
    v.lands = null;
    v.needs = boat.breadth / 2;
    if (this.phase === 'away' || !place) {
      traffic.holds(v, boat.x, boat.y, boat.heading);
      return;
    }
    if (this.phase === 'lies') {
      traffic.lies(v, place.berth);
      // Her dock has been pulled down: she goes as soon as she is untied.
      if (this.closing) {
        this.loading?.clears();
        this.asks = this.rope?.wants(true, false) ?? '';
        if (this.isLoose) this.pushesOff();
      }
      return;
    }
    const { fair, level } = traffic;
    const { berth, off } = place;
    if (this.phase === 'in') {
      // Her yards come down where there is room for them, and only then she is brought in.
      if (this.rig === 'set' || this.rig === 'lower') {
        traffic.holds(v, off.x, off.y, fair.at(off.y, level).down + Math.PI);
        return;
      }
      traffic.holds(v, berth.x, berth.y, berth.heading);
      if (lies(boat, helm)) {
        this.phase = 'lies';
        this.until = town.seconds + (this.spot ? AT_THE_BANK : this.dice.between(...AT_THE_DOCK));
        this.loading?.arrives();
      }
      return;
    }
    const { x, y } = off;
    const heading = fair.at(y, level).down + Math.PI + (place.side > 0 ? SLANT : 0);
    traffic.holds(v, x, y, heading);
    const isThere = boat.distanceTo(x, y) <= NEAR.off;
    v.crosses = !isThere;
    // From the east bank she has to get over to her own side, and makes ready for that only when nobody comes.
    if (!this.free) {
      const takes = COMES_OFF - PUSHES_OFF + (2 * Math.abs(v.lane)) / GETS_OVER;
      this.free = place.side < 0 || traffic.isClear(v, y - 1, y + CROSSES, takes);
    }
    // And her yards go up as soon as they have room again.
    const room = Math.min(
      aloftOf(boat, false) - boat.breadth / 2 + CLEARS,
      Math.hypot(x - berth.x, y - berth.y) - NEAR.off,
    );
    this.wants = this.free && boat.distanceTo(berth.x, berth.y) >= room ? 'set' : 'moored';
    if (!this.free || !isThere || (this.rig !== 'set' && this.rig !== 'laid')) return;
    if (Math.abs(turnBetween(boat.heading, heading)) > NEAR.turn) return;
    this.phase = 'up';
    this.called = true;
    this.place = null;
    this.spot = null;
    v.bound = 1;
    v.lane = fair.beside(boat.x, boat.y, level);
  }

  /** Whether the hands work her oars or paddles just now. */
  private strokes(boat: Being): boolean {
    const { phase } = this;
    if (phase === 'to') return hullOf(boat.kind).sails === 0;
    return (phase === 'down' || phase === 'up') && trafficOf(this.town).join(boat).strokes;
  }

  /** What is seen of her: her oars, and what is done with her sail. A crew with paddles hides the oars of its boat. */
  private shown(boat: Being): string {
    const { rig, paddles } = this;
    if (rig === 'lower' || rig === 'moored' || rig === 'hoist')
      return paddles && boat.kind.name === 'ship' ? `paddle-${rig}` : rig;
    if (paddles && boat.kind.name === 'ship') return 'paddle';
    return hullOf(boat.kind).by === 'row' && this.strokes(boat) ? 'row' : 'stand';
  }

  // ---------------------------------------------------------------- what each of them does

  /** Which way she goes, or that she lies at the bank, is brought in or off, or that her sail is on its way up or down. */
  private get why(): Why {
    const { phase, rig, calls } = this;
    if (phase === 'down' || (phase === 'away' && this.next < 0)) return 'downriver';
    if (phase !== 'up' && phase !== 'away') return 'moor';
    return calls || rig === 'lower' || rig === 'moored' || rig === 'hoist' ? 'moor' : 'upriver';
  }

  /** The same for the boat herself: at her dock she does not wait for the wind. */
  private get hers(): Why {
    return this.building && this.phase === 'lies' && !this.spot ? 'dock' : this.why;
  }

  /** What else there is to be told of her: what is done with her sail, or how it is with her at the bank. */
  private get state(): State | 'going' | 'lower' | 'moored' | 'hoist' {
    const { phase, rig, calls } = this;
    if (calls || rig === 'lower' || rig === 'hoist') return calls ?? (rig === 'lower' ? 'lower' : 'hoist');
    if (phase === 'off') return 'off';
    if (phase === 'up' && this.lets) return 'waits';
    if (phase !== 'lies') return 'going';
    if (this.isNight) return this.camp?.isUsed ? 'camp' : 'night';
    return this.inSeason ? 'moored' : 'low';
  }

  /** What goes on on board just now. Whoever has something else to do then learns it at once. */
  private orders(boat: Being): void {
    const { phase, rig, calls, place, clock } = this;
    const rope = phase === 'lies' ? this.asks : '';
    const carry = (phase === 'lies' && this.loading?.needs) || 0;
    const bank = place ? sideTo(place.side) : 0;
    // They push her in from the side of the river, and off from that of the bank. The poles are ready as soon as her sail
    // is down; and once she is untied they hold her until the river is clear.
    const nears = phase === 'up' && rig === 'moored';
    const isHeld = this.waits && rope === '' && this.rope !== null && !this.rope.holds;
    const comes = phase === 'to' || phase === 'in' || nears;
    const poles = comes ? (-bank as -1 | 0 | 1) : phase === 'off' || isHeld ? bank : 0;
    const strokes = this.strokes(boat);
    // Every few minutes of the hour somebody may lie down, or get up.
    const told = [phase, rig, calls, poles, isHeld, strokes, rope, carry, Math.floor(clock.hour * 12)].join(
      ' ',
    );
    if (told === this.told) return;
    this.told = told;
    this.turn++;
    this.trim = {
      busy: phase !== 'lies' && phase !== 'away',
      strokes,
      poles,
      still: nears || isHeld,
      mast: rig !== 'laid',
      sail: rig === 'set' || rig === 'lower' || rig === 'hoist' || calls !== null,
      hauls: rig === 'lower' || rig === 'hoist' || calls !== null,
      rope,
      carry,
      plank: this.loading?.side ?? 1,
    };
  }

  private get isNight(): boolean {
    return this.clock.between(NIGHT, MORNING);
  }

  /** The hands lie down one after another within an hour of the evening, those who answer for the boat first. */
  private isAsleep(me: Being): boolean {
    if (this.phase !== 'lies') return false;
    const own = scatter(me.seed, 94);
    const late = me.role === 'hand' ? own : own * FIRST;
    return this.clock.between(NIGHT - TURNS_IN * (1 - late), MORNING + GETS_UP * own);
  }

  /** For whom she has no room to lie down he goes ashore in the evening, when nothing is left to be done. */
  private camps(me: Being): boolean {
    const { camp, crew, phase, clock } = this;
    const turn = crew?.turnOf(me) ?? -1;
    if (!camp || turn < 0 || phase !== 'lies' || this.closing) return false;
    const [from, to] = [ASHORE.from + ASHORE.each * turn, MORNING + GETS_UP * scatter(me.seed, 94)];
    if (camp.isOut(me)) return clock.between(from, to);
    if (this.asks !== '' || this.loading?.holds || !camp.hasRoom) return false;
    return clock.between(from, ASHORE.last);
  }

  private postOf(me: Being): Post {
    return (this.crew as Crew).postOf(me, this.trim, this.isAsleep(me), this.camps(me));
  }

  override *live(me: Being): Row {
    const { hers } = this;
    if (me === this.boat)
      yield sail(
        (boat, dt) => this.helm(boat, dt),
        Number.POSITIVE_INFINITY,
        hers,
        () => this.hers !== hers,
      );
    else yield* this.works(me);
  }

  private *works(me: Being): Row {
    const { boat, why, rope, camp, loading } = this;
    if (!boat) return;
    rope?.drops(me);
    loading?.drops(me);
    const { task, at, act, tool } = this.postOf(me);
    if (camp?.isOut(me) && task !== 'camps') {
      yield* camp.comesBack(me, at, 'ashore');
      return;
    }
    if (rope && (task === 'ties' || task === 'loosens')) {
      yield* task === 'ties' ? rope.makesFast(me, why) : rope.loosens(me, why);
      // So that he does not begin with it once more before the next thought.
      this.asks = '';
      this.orders(boat);
      return;
    }
    if (loading?.isAway(me)) yield* loading.comesBack(me, why);
    if (loading && task === 'carries') {
      yield* loading.carries(me, why);
      return;
    }
    if (rope && me.ashore) yield* rope.comesBack(me, why);
    let { turn } = this;
    let over = false;
    const until = (): boolean => {
      if (over || turn === this.turn) return over;
      turn = this.turn;
      const now = this.postOf(me);
      over = now.task !== task || now.at !== at || this.why !== why;
      return over;
    };
    if (camp && task === 'camps') {
      yield* camp.sleeps(me, at, 'ashore', () => this.isAsleep(me), until);
      return;
    }
    yield* goesOver(me, boat, at, why, until);
    if (until()) return;
    me.hold(tool);
    if (task === 'rests') yield leisureOf(me, boat, at, this.mateOf(me), !this.trim.sail, why, until);
    else {
      const beat = task === 'drives' ? { beat: () => strokeOf(boat, act) } : {};
      const inside = task === 'sleeps' && isInHouse(at);
      yield aboard(boat, at, act, Number.POSITIVE_INFINITY, why, { until, inside, ...beat });
    }
  }

  /** Who sits on the same bench as he, if that one has nothing to do either. */
  private mateOf(me: Being): (Deck & { readonly seed: number }) | null {
    const n = this.crew?.mateOf(me) ?? -1;
    const mate = n < 0 ? undefined : this.members.find((other) => other.role === 'hand' && other.n === n);
    if (!mate || mate.bearer !== this.boat || mate.ashore) return null;
    const { task, at } = this.postOf(mate);
    return task === 'rests' ? { ...at, seed: mate.seed } : null;
  }

  // ---------------------------------------------------------------- the end, and the card

  /** When her dock is pulled down she goes off up the river, or on as she was going. */
  override *depart(me: Being): Row {
    const { boat } = this;
    this.loading?.ends();
    if (me === boat) {
      if (this.phase === 'in' || this.phase === 'to') this.pushesOff();
      else if (this.phase === 'up') {
        // She was making for it: now she passes it by.
        this.place = null;
        this.spot = null;
      }
      yield sail(
        (b, dt) => this.helm(b, dt),
        Number.POSITIVE_INFINITY,
        'upriver',
        () => this.phase === 'away',
      );
    } else while (boat && !boat.gone) yield* this.works(me);
  }

  /** With whom she trades who calls at the dock: a ship that comes up the river comes from those who live down it. */
  private get partner(): PartnerDef | undefined {
    if (!this.building) return undefined;
    return this.town.mission.partners.find(({ id }) => DOWNRIVER.has(id.split('.').pop() ?? ''));
  }

  private from(): Words[] {
    const { partner } = this;
    return partner ? [line(`from.${partner.id.split('.').pop()}`)] : [];
  }

  override card(me: Being): Partial<BeingCard> {
    const { building } = this;
    const place = building && placeOf(building);
    if (me.role === 'boat') {
      const { hers, state } = this;
      const calls = place && hers !== 'dock' ? [line('calls', place)] : [];
      return {
        why: hers,
        act: (this.phase === 'lies' && this.loading?.state) || state,
        lines: [...calls, ...this.from(), ...(this.cargo?.told() ?? [])],
      };
    }
    const title = me.role === 'steersman' || me.role === 'lookout' ? me.role : 'boatman';
    const work = this.rope?.does(me) || this.loading?.does(me);
    return {
      title: { key: `life.title.${title}` },
      lines: place ? [line('crew', place)] : [],
      ...(work ? { act: work } : this.idles(me)),
    };
  }

  /**
   * Whoever sits up by night keeps watch; who has no part in it when she comes to the bank or leaves does not simply
   * wait for that to be over; and on the way up the river it is no wind that lets a crew rest while they wait for
   * another boat to pass, or have paddles.
   */
  private idles(me: Being): Partial<BeingCard> {
    const { trim, phase, lets } = this;
    const { task, act } = this.postOf(me);
    if (task === 'sleeps' && act !== 'sleep' && me.actName === act) return { act: 'watch' };
    if (task !== 'rests' || !IDLE.has(me.actName)) return {};
    if (phase !== 'lies' && this.why === 'moor') return { act: 'clears' };
    if (phase !== 'up' || (trim.mast && !lets)) return {};
    const state: State = lets ? 'waits' : 'rest';
    return { act: state };
  }
}

/** How many boats there are on the river of a town besides those of its docks. None before the second mission. */
function boatsOn(town: Town): number {
  if (town.age < 2 || !trafficOf(town).fair.through) return 0;
  return Math.max(FEWEST, Math.min(MOST, Math.round(town.land.h / ROWS_EACH)));
}

/** Those that only pass: a large one, a small one, and so on. */
export const VOYAGES: CompanyKind = {
  name: 'voyages',
  sites: (town) => Array.from({ length: boatsOn(town) }, (_, k) => k + 1),
  found: (town, site, sort) => new Voyage(town, site, sort, site % 2 === 0),
};

/** Those that call at a dock: a large boat for each. */
export const TRADERS: CompanyKind = {
  name: 'traders',
  ofBuildings: true,
  sites: (town) =>
    boatsOn(town) === 0
      ? []
      : town
          .buildings('dock')
          .filter((b) => b.built >= 1)
          .map((b) => b.id),
  found: (town, site, sort) => new Voyage(town, site, sort, false),
};
