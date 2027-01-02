// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ferries. A small boat with three men goes to and fro between two landings (src/render/land/landings.ts) from the
// early morning to the evening, and takes across whoever has come down to her: docs/research/visual/town-boats.md,
// ferry. She lies with her bow on the bank, where one of the men holds her by her rope; people step over the stem one
// after another, those first who get out. Then he who steers pushes her off with a long pole. All the way over her bow
// points up the river (docs/research/life/nature-in-numbers.md, boats): where the other landing lies farther down, the
// stream carries her there while the oars rest, and it takes her way off before she is there. With the pole he brings
// her in. When nobody comes for a while he who holds her ties the rope to a stake. While the river stands over one of
// the landings she rests, and by night her crew sleeps on board.
// Most of the people live on that bank on which there are homes, and gather on the other what they can carry back;
// some live far off on the other. Who wants to go over, how often and what for, and how long she waits for others,
// are guesses.
import { K } from '../../core/constants';
import type { Building } from '../../core/types';
import { lies } from '../afloat';
import type { Being } from '../being';
import { A_DAY, WALKING_PACE } from '../clock';
import { Company, type CompanyKind } from '../company';
import { hullOf, smallBoat } from '../kinds/boats';
import { mps } from '../kinds/kind';
import type { LandingPlace } from '../places';
import { scatter } from '../scatter';
import {
  aboard,
  ashore,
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
import type { State } from '../whys';
import { type Berth, berthAt, offBerth } from './berth';
import {
  AMIDSHIPS,
  driversOf,
  gangway,
  goesOver,
  oarFor,
  poleAt,
  putAboard,
  seatsOf,
  sideTo,
  stemOf,
  strokeOf,
} from './crew';
import { Mooring } from './mooring';
import { against, reachOf, trafficOf, type Vessel } from './traffic';

/**
 * The hours between which people come down to her; until when she still sets out to fetch those who wait on the other
 * bank, since she goes home in the evening; and the hours between which her crew sleeps.
 */
const FROM = 5.5;
const TILL = 18.5;
const FETCHES = 18.8;
const [NIGHT, MORNING] = [20.2, 5];
/** Seconds that she waits for one more when somebody is on board, or when somebody waits on the other bank. */
const WAITS = 12;
/** But nobody sits on board longer than so many seconds for the sake of those who come after him. */
const PATIENT = 30;
/** Whoever holds her ties her up when for so many seconds nobody has come; and when nobody will, for so many. */
const HOLDS = { byDay: 14, late: 2 };
/** Seconds that it takes to untie her; and once that has begun nobody else gets in for so many seconds. */
const UNTIES = 12;
const READY = 35;
/** Whoever does not get on board or ashore in so many seconds loses the turn. */
const A_TURN = 30;
/** Before she is driven poles bring her off the bank and turn her so far out of the stream. */
const SLANT = 0.5;
/** She is off, or there, when she is so near to that point (tiles), and nearly turned as she shall be. */
const NEAR = { off: 0.15, turn: 0.3, there: 0.3 };
/** If the stream carries her past that point, poles take over as soon as she is no farther from it than this. */
const MISSES = 1;
/**
 * All the way over her bow points into the stream, as ferrymen hold a boat, and at most so far out of it, in radians: where
 * the other landing lies down the river the stream carries her there, with no more than such a share of its own pace, and
 * at every landing she comes in against it. In the bends she makes for a point so many tiles up or down the river from her.
 */
const LEANS = 0.85;
const DRIFTS = 0.8;
const AHEAD = 0.8;
/** Farther than that from the middle, in tiles, the water beside the first bank is slack: out of it she is driven with at least so much way. */
const SLACK = 0.3;
const OUT = 0.08;
/**
 * She comes to the landing with no more than so many tiles a second over the ground, and loses no more than that in a
 * second. It takes her crew so many seconds to change her way through the water, though they pull so much harder for it.
 */
const LANDS = { with: 0.09, loses: mps(0.08), late: 2, harder: 3 } as const;
/** For less way than that through the water, tiles a second, a few strokes will do, and then her oars rest for a while. */
const EASY = 0.12;
const RESTS = { above: 1.2, below: 0.9, spare: 0.015 } as const;
/** So many tiles before the landing he who steers takes his pole. */
const POLES = 1.5;
/** Where the river is so narrow that no more than that is left between the two, poles bring her all the way. */
const NARROW = 0.5;
/** For so many seconds the river has to be free before she sets out, and so many more for each row up or down it. */
const TAKES = 30;
const FARTHER = 13;
/** Whoever holds her walks to another place when the water has moved her so far, in tiles. */
const MOVED = 0.12;
/** And whoever wants to get in, when he stands so far from where one does by then. */
const ELSEWHERE = 0.2;

/** Those who often have something to do on the other bank, and how many of each. */
const GUESTS = { man: 2, woman: 2, worker: 2, workwoman: 1, elder: 1 } as const;
/** For so many seconds they are busy at home. */
const BUSY = [40, 130] as const;
/** So many homes near a landing are asked for, and none farther off than that, in tiles. */
const HOMES = 8;
const FAR = 16;
/** So many of them live on the bank with the homes, if there are homes on one bank only. */
const AT_HOME = 0.7;
/** A way winds: it is so much longer than the straight line. And while the flood is up nobody goes farther than that, in tiles. */
const WINDS = 1.25;
const IN_FLOOD = 6;
/** Whoever has to stay at a landing and stands so near to the top of its way, in tiles, looks for a better place. */
const CAMPS = 0.5;
/** An errand on the other bank takes as long as a walk of so many tiles. */
const THERE_AND_BACK = 10;
/** What they gather on the other bank: at so many places, for so many seconds, so near the landing, and until that hour. */
const GATHERS = { places: [2, 5], seconds: [9, 18], reach: 7, till: 16.5 } as const;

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
type Task = 'steers' | 'readies' | 'poles' | 'drives' | 'sits' | 'holds' | 'sleeps' | 'ties' | 'loosens';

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
  /** On which bank each of them lives, for good: the flood that cuts off a home does not change that. */
  private readonly lives = new Map<Being, Side>();
  /** Since when somebody has been sitting on board who goes over. */
  private first = 0;
  /** Who may get on board or ashore now, and since when. */
  private turn: Being | null = null;
  private turnAt = 0;
  /** Since when nothing has happened at the landing. */
  private since = 0;
  /** How far she was from the other bank at the last look. */
  private left = Number.POSITIVE_INFINITY;
  /** People get on board or ashore here: one of the men stands on the bank and holds her, unless she is tied up. */
  private held = false;
  /** Her rope; what has to be done with it; and until when she is ready to go over. */
  private rope: Mooring | null = null;
  private asks: '' | 'ties' | 'loosens' = '';
  private readyTill = 0;
  /** She would set out now, if the river were free. */
  private goes = false;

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
    return this.of('boat');
  }

  /** One of those who belong to the boat; also while they leave with her. */
  private of(role: string, n = 0): Being | undefined {
    return this.member(role, n) ?? this.members.find((me) => me.role === role && me.n === n && !me.gone);
  }

  private vessel(boat: Being): Vessel {
    return trafficOf(this.town).join(boat);
  }

  /** Whoever has got on board is over on the same evening: until then the hours go by as slowly as on a walk. */
  override haste(): number {
    return this.laden || this.asks !== '' || this.phase !== 'lies' ? WALKING_PACE : 1;
  }

  // ---------------------------------------------------------------- how they come

  override arrive(me: Being): void {
    const { town, boat } = this;
    if (me === boat) this.launch(me);
    else if (isCrew(me) && boat) putAboard(me, boat, this.seatOf(me, boat));
    else {
      const side = this.livesOn(me);
      const home = this.homeOn(me, side);
      if (home) town.putInside(me, home);
      else {
        const { x, y } = this.banks[side]?.landing.top ?? me;
        town.putAtEdge(me, x, y);
        hide(me);
      }
    }
  }

  /** She lies at her landing; if somebody looks at it who has just had the ferry built, she comes down the river first. */
  private launch(boat: Being): void {
    const { town } = this;
    this.rope = new Mooring(boat, () => this.lane);
    this.lookAtTheBanks(boat);
    this.since = town.seconds;
    // When the town is opened she may just as well lie on the other side.
    if (boat.skips > 0 && this.banks[1] && scatter(this.seed, 83) < 0.5) this.at = 1;
    const berth = this.banks[this.at]?.berth;
    if (!berth) return;
    trafficOf(town).putInBerth(this.vessel(boat), berth);
    if (boat.skips > 0) this.rope.tiesAtOnce();
    if (boat.skips > 0 || !town.inSight(berth.x, berth.y)) return;
    this.phase = 'comes';
    trafficOf(town).putInLane(this.vessel(boat), town.land.h + BEYOND, -1);
  }

  // ---------------------------------------------------------------- what they have in mind

  override think(): void {
    const { town, boat, turn } = this;
    if (!boat || this.closing) return;
    this.lookAtTheBanks(boat);
    this.goes = false;
    if (this.phase !== 'lies') return;
    if (turn && (turn.gone || turn.leaving || town.seconds - this.turnAt > A_TURN)) this.forget(turn);
    if (this.turn) return;
    const { seconds } = town;
    // Those who come down the way wait until those who go up have passed; and once she is ready to go, until she is back.
    const waits = this.leaving.size > 0 || seconds < this.readyTill;
    const next = this.nextOut(boat) ?? (waits ? null : this.nextIn());
    if (next) {
      this.held = true;
      this.since = seconds;
      this.asks = this.ropeAsks(false, false);
      if (!this.isHeld(boat)) return;
      this.turn = next;
      this.turnAt = seconds;
      return;
    }
    if (this.leaving.size > 0 || !this.haveSatDown(boat)) return;
    const goes = this.setsOut();
    this.goes = goes;
    const holds = this.takes(this.at) ? HOLDS.byDay : HOLDS.late;
    if (goes || (!this.laden && seconds - this.since > holds)) this.held = false;
    const isFree = goes && this.riverIsFree(boat);
    if (isFree) this.readyTill = seconds + READY;
    this.asks = this.ropeAsks(goes, isFree || seconds < this.readyTill);
    if (isFree && this.allAboard(boat)) {
      this.at = across(this.at);
      this.phase = 'off';
      this.readyTill = 0;
    }
  }

  /** What has to be done with her rope. `goes`: she wants to set out; `ready`: and the river is free, or was just now. */
  private ropeAsks(goes: boolean, ready: boolean): '' | 'ties' | 'loosens' {
    const { rope, held } = this;
    if (!rope) return '';
    // While somebody holds her by it, or she only waits for the others on the river, nobody ties her up.
    if (!rope.holds && (held || goes)) return '';
    return rope.wants(goes && ready, this.asleep);
  }

  /** She lies at the bank, ready to go, until others have passed. */
  private get letsPass(): boolean {
    return this.phase === 'lies' && this.goes && this.town.seconds >= this.readyTill;
  }

  /** The way that people take down to her where no building is, so that nobody stumbles over a stake there. */
  private get lane(): readonly Point[] {
    const landing = this.banks[this.at]?.landing;
    return landing ? [landing.top, ...(landing.foot.way ?? []), landing.bow] : [];
  }

  /** Whether people get down to her on both banks. */
  private get dry(): boolean {
    const [own, other] = this.banks;
    return own !== null && other !== null && own.dry && other.dry;
  }

  /** Whether somebody who waits on that bank is still taken over today. Whoever sees her come to fetch him is. */
  private takes(side: Side): boolean {
    if (!this.dry) return false;
    if (side === 1 && this.at === 1) return !this.clock.between(1, FROM);
    return this.clock.between(FROM, side === 1 ? FETCHES : TILL);
  }

  /** Whether anybody is on board who goes along, or has the place already. */
  private get laden(): boolean {
    return this.seats.some((me) => me);
  }

  private get asleep(): boolean {
    return this.phase === 'lies' && this.clock.between(NIGHT, MORNING) && !this.laden;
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
    if (!this.takes(this.at) || this.freeSeat() < 0 || this.impatient) return null;
    for (const me of this.waiting) if (this.sideOf(me) === this.at) return me;
    return null;
  }

  /** Whether those on board have waited long enough for others. */
  private get impatient(): boolean {
    return this.laden && this.town.seconds - this.first > PATIENT;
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
    const { at, dry, laden } = this;
    const waited = this.impatient || this.town.seconds - this.since > WAITS;
    // By night only those are taken over who are on board already.
    if (this.clock.between(NIGHT, MORNING)) return laden && waited;
    // Home, where she lies in the evening and as long as the flood is over the landings.
    if (at === 1 && !(dry && this.clock.between(FROM, TILL)))
      return this.banks[0] !== null && (waited || !dry);
    if (!dry) return false;
    if (this.freeSeat() < 0) return true;
    if (!waited) return false;
    if (laden) return true;
    if (this.takes(across(at))) for (const me of this.waiting) if (this.sideOf(me) !== at) return true;
    return false;
  }

  /** She is tied up, or the one who holds her has come to his place on the bank. */
  private isHeld(boat: Being): boolean {
    if (this.rope?.holds) return true;
    const me = this.bowman;
    return me?.bearer === boat && me.speed === 0 && me.ashore && me.actName === 'hands-still';
  }

  /** The crew is at its places, nothing holds her, and whoever goes along has sat down. */
  private allAboard(boat: Being): boolean {
    if (this.rope && !this.rope.isLoose) return false;
    const crew = this.members.filter(isCrew);
    if (crew.some((me) => me.bearer !== boat || me.speed > 0 || me.deckX > boat.length * 0.4)) return false;
    return this.haveSatDown(boat);
  }

  /** Nobody who goes along is still on the way to a place, so that he who holds her can get in after them. */
  private haveSatDown(boat: Being): boolean {
    return this.seats.every((me) => !me || (me.bearer === boat && me.speed === 0 && me.actName === 'sit'));
  }

  private riverIsFree(boat: Being): boolean {
    const [a, b] = [this.banks[0]?.berth.y ?? boat.y, this.banks[1]?.berth.y ?? boat.y];
    const takes = (this.rope?.holds ? UNTIES : 0) + TAKES + FARTHER * Math.abs(a - b);
    const traffic = trafficOf(this.town);
    const v = this.vessel(boat);
    const side = traffic.fair.beside(boat.x, boat.y, traffic.level) < 0 ? -1 : 1;
    return (
      !traffic.isSwept(v, a, b) && traffic.isClear(v, Math.min(a, b) - 1, Math.max(a, b) + 1, takes, side)
    );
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
      v.lands = null;
      v.needs = reachOf(boat);
      traffic.sweeps(v);
      if (this.phase === 'comes' && to && boat.y < to.off.y) this.phase = 'in';
      else {
        traffic.keepsOn(v, boat.pace, true, dt);
        helm.act = v.strokes ? this.stroke(boat) : 'stand';
        return helm;
      }
    }
    v.bound = 0;
    v.crosses = this.phase === 'off' || this.phase === 'over';
    v.lands = to?.berth ?? null;
    v.needs = boat.breadth / 2;
    // From the moment at which she makes ready the fishermen leave the way to her.
    const isStill = this.phase === 'lies' && this.town.seconds >= this.readyTill;
    traffic.sweeps(v, isStill ? undefined : from?.berth.y, to?.berth.y);
    if (this.phase === 'off' && from) {
      const { fair, level } = traffic;
      const near = from.off;
      // Whoever leaves for good, or has no landing on the other bank, only has to get clear of this one.
      const far = this.closing ? null : (to?.off ?? null);
      const over = far ? far.x > near.x : fair.beside(near.x, near.y, level) < 0;
      const heading = fair.at(near.y, level).down + Math.PI + (over ? -SLANT : SLANT);
      if (far && Math.hypot(far.x - near.x, far.y - near.y) < NARROW) this.phase = 'in';
      else if (
        boat.distanceTo(near.x, near.y) < NEAR.off &&
        Math.abs(turnBetween(boat.heading, heading)) < NEAR.turn
      ) {
        this.phase = 'over';
        this.left = Number.POSITIVE_INFINITY;
        v.strokes = true;
      } else return traffic.holds(v, near.x, near.y, heading);
    }
    if (!to) return helm;
    if (this.phase === 'over') {
      const { off } = to;
      const left = boat.distanceTo(off.x, off.y);
      const past = left < MISSES && left > this.left;
      this.left = left;
      if (left < NEAR.there || past) this.phase = 'in';
      else return this.glides(v, off, dt);
    }
    if (this.phase === 'lies') return traffic.lies(v, to.berth);
    const { x, y, heading } = to.berth;
    traffic.holds(v, x, y, heading);
    if (lies(boat, helm)) {
      this.phase = 'lies';
      this.since = this.town.seconds;
    }
    return helm;
  }

  /** Her crew leaves it to the stream just now to carry her over. */
  private get floats(): boolean {
    const { boat } = this;
    return boat !== undefined && !this.vessel(boat).strokes;
  }

  /** Over the river to a point beside the other bank, with her bow in the stream. */
  private glides(v: Vessel, there: Point, dt: number): Helm {
    const { boat, helm } = v;
    const traffic = trafficOf(this.town);
    const { fair, level } = traffic;
    v.needs = reachOf(boat);
    traffic.carries(v);
    let { x, y } = there;
    const rows = y - boat.y;
    const aside = fair.beside(boat.x, boat.y, level);
    const goal = fair.beside(x, y, level);
    if (Math.abs(rows) > AHEAD) {
      y = boat.y + Math.sign(rows) * AHEAD;
      x = fair.point(y, aside + ((goal - aside) * AHEAD) / Math.abs(rows), level).x;
    }
    // The way to that point: down the stream, and over it to the other bank.
    const stream = Math.hypot(helm.streamX, helm.streamY);
    const [dx, dy] = [helm.streamX / stream, helm.streamY / stream];
    const side = Math.sign(goal);
    const far = Math.max(1e-3, boat.distanceTo(x, y));
    const down = ((x - boat.x) * dx + (y - boat.y) * dy) / far;
    const over = (side * ((y - boat.y) * dx - (x - boat.x) * dy)) / far;
    // Over the ground she goes there as fast as her crew can make her in this stream, slower towards the end, and down the
    // river only so fast that her bow stays up. What the stream does not do is left for the oars.
    const most = against(boat, stream);
    let goes = down * stream + Math.sqrt(Math.max(0, most * most - stream * stream * over * over));
    const left = Math.max(0, this.left - NEAR.there - boat.speed * LANDS.late);
    goes = Math.min(goes, Math.sqrt(LANDS.with * LANDS.with + 2 * LANDS.loses * left));
    if (down > 0) goes = Math.min(goes, (DRIFTS * stream) / down);
    const off = Math.acos(Math.max(-1, Math.min(1, down)));
    const slant = off + LEANS;
    if (slant < Math.PI) goes = Math.min(goes, (stream * Math.sin(LEANS)) / Math.sin(slant));
    const isSlack = aside * side < -SLACK;
    const across = Math.max(isSlack ? OUT * Math.sin(LEANS) : 0, goes * over);
    const up = Math.max(isSlack ? OUT * Math.cos(LEANS) : 0, stream - goes * down);
    const through = Math.hypot(across, up);
    let leans = Math.atan2(across, up);
    // With more way on than she needs she is held nearer to the stream, or she would be over long before she is down.
    if (!isSlack && down > 0 && boat.through > through)
      leans = Math.min(leans, Math.max(0, Math.asin(Math.min(1, (stream * over) / boat.through)) - off));
    helm.x = x;
    helm.y = y;
    helm.berth = null;
    helm.points = Math.atan2(-dy, -dx) - side * leans;
    const isEasy = through < EASY;
    const above = through * (isEasy ? RESTS.above : 1) + RESTS.spare;
    if (boat.through > above) v.strokes = false;
    else if (boat.through < through * (isEasy ? RESTS.below : 1)) v.strokes = true;
    helm.through = v.strokes ? Math.min(most, boat.through + (above - boat.through) * LANDS.harder) : through;
    helm.act = v.strokes ? this.stroke(boat) : 'stand';
    helm.driven = v.strokes || boat.through > above;
    traffic.fends(v, dt);
    return helm;
  }

  /** What is seen of her while her crew drives her: paddles are no part of a boat, oars are. */
  private stroke(boat: Being): string {
    return hullOf(boat.kind).by === 'row' ? 'row' : 'stand';
  }

  // ---------------------------------------------------------------- what each of them does

  override *live(me: Being): Row {
    if (me === this.boat) yield sail((boat, dt) => this.helm(boat, dt), Number.POSITIVE_INFINITY, 'ferry');
    else if (isCrew(me)) yield* this.works(me);
    else {
      this.waiting.delete(me);
      this.leaving.delete(me);
      if (me.bearer && me.bearer === this.boat) yield* this.rides(me);
      else if (me.hidden) yield* this.leavesHome(me);
      else if (this.isStranger(me)) {
        yield* this.gathers(me);
        yield* this.waits(me);
      } else yield* this.goesHome(me);
    }
  }

  /** The one of the two who sits nearest to the bow gets out and holds her. */
  private get bowman(): Being | undefined {
    return this.of('rower');
  }

  private taskOf(me: Being): Task {
    const { phase } = this;
    if (phase === 'lies' && this.asks && me === this.bowman) return this.asks;
    if (this.asleep) return 'sleeps';
    const pushed = phase === 'off' || phase === 'in';
    if (me.role === 'steersman') {
      if (this.isPoleReady) return 'readies';
      return pushed ? 'poles' : phase === 'lies' ? 'sits' : 'steers';
    }
    if (!pushed && phase !== 'lies') return phase === 'over' && this.floats ? 'sits' : 'drives';
    return this.held && phase === 'lies' && me === this.bowman ? 'holds' : 'sits';
  }

  /**
   * He who steers has his pole ready: shortly before the landing, and there until another has her by the rope; and
   * again when she is about to leave, from the moment at which nothing else holds her.
   */
  private get isPoleReady(): boolean {
    const { phase, rope, goes, asks } = this;
    if (phase === 'over') return this.left < POLES;
    if (phase !== 'lies' || !rope) return false;
    return goes ? !rope.holds || asks === 'loosens' : rope.isLoose;
  }

  /** Where one of the crew has his place while she is under way; the same place is always the same object. */
  private seatOf(me: Being, boat: Being): Deck {
    const seats = me.role === 'steersman' ? seatsOf(boat, 'steer') : driversOf(boat);
    const own = seats[Math.min(me.n, seats.length - 1)] ?? AMIDSHIPS;
    const task = this.taskOf(me);
    if (task !== 'poles' && task !== 'readies') return own;
    // Off from the side of the bank that she leaves; in to the other from that of the river.
    const leaves = this.phase === 'off' || (this.phase === 'lies' && this.goes);
    const { x, y } = this.banks[this.phase === 'off' ? across(this.at) : this.at]?.berth ?? boat;
    const { fair, level } = trafficOf(this.town);
    const atWest = fair.beside(x, y, level) < 0;
    return poleAt(boat, sideTo(atWest === leaves ? -1 : 1), true) ?? own;
  }

  private *works(me: Being): Row {
    const { boat, rope } = this;
    if (!boat || !rope) return;
    rope.drops(me);
    const task = this.taskOf(me);
    if (task === 'ties' || task === 'loosens') {
      yield* task === 'ties' ? rope.makesFast(me, 'ferry') : rope.loosens(me, 'ferry');
      this.asks = '';
      return;
    }
    const at = this.seatOf(me, boat);
    const until = (): boolean =>
      this.taskOf(me) !== task || ((task === 'poles' || task === 'readies') && this.seatOf(me, boat) !== at);
    const beside = this.banks[this.at]?.landing.beside;
    if (task === 'holds' && beside) {
      rope.takenBy(me);
      if (!me.ashore) yield aboard(boat, stemOf(boat), 'stand', 0, 'ferry');
      const place = this.banks[this.at]?.landing.beside ?? beside;
      const moved = (): boolean => {
        const now = this.banks[this.at]?.landing.beside ?? place;
        return Math.hypot(now.x - place.x, now.y - place.y) > MOVED;
      };
      yield ashore(boat, place, 'hands-still', Number.POSITIVE_INFINITY, 'ferry', {
        until: () => until() || moved(),
      });
      return;
    }
    // Over the stem again.
    if (me.ashore) yield* rope.comesBack(me, 'ferry');
    if (task === 'sleeps') {
      me.hold('');
      const beds = seatsOf(boat, 'lie');
      const bed = beds[me.role === 'steersman' ? beds.length - 1 : me.n] ?? at;
      yield aboard(boat, bed, 'sleep', Number.POSITIVE_INFINITY, 'ferry', { until });
      return;
    }
    yield* goesOver(me, boat, at, 'ferry', until);
    if (until()) return;
    const stroke = driversOf(boat)[me.n]?.role ?? 'row';
    const act = {
      steers: 'steer',
      readies: 'pole-still',
      poles: 'pole',
      drives: stroke,
      sits: 'sit',
      holds: 'stand',
    }[task];
    me.hold(act.startsWith('pole') ? 'pole' : act.startsWith('paddle') ? act : oarFor(act));
    const beat = task === 'drives' ? { beat: () => strokeOf(boat, stroke) } : {};
    yield aboard(boat, at, act, Number.POSITIVE_INFINITY, 'ferry', { until, ...beat });
  }

  /** From home, or from beyond the edge of the map, when they want to go over. */
  private *leavesHome(me: Being): Row {
    // When the town is opened some of them are on the way already, or wait.
    if (!(me.skips > 0 && scatter(me.seed, 85) < 0.5)) yield stay('sit', me.dice.between(...BUSY), 'home');
    const side = this.sideOf(me);
    const { x, y } = this.banks[side]?.landing.top ?? me;
    // Whoever only gathers over there wants to be back before the river rises.
    const far = Math.max(me.distanceTo(x, y), this.livesOn(me) === side ? THERE_AND_BACK : 0);
    const may = (): boolean => this.takes(side) && this.inTime(me, far);
    if (!may()) {
      yield waitFor(may, 60, 'sit', 'home');
      return;
    }
    if (!me.door) me.hidden = false;
    yield* this.waits(me);
  }

  /** Whether somebody who sets out now has gone so many tiles before the river comes up over the land. */
  private inTime(me: Being, far: number): boolean {
    const { day } = this.town;
    if (day >= K.riseStart && day < K.fallEnd) return day >= K.riseEnd || far < IN_FLOOD;
    const rises = K.riseStart + (day < K.riseStart ? 0 : K.daysPerYear);
    return day + (far * WINDS) / me.pace / A_DAY < rises;
  }

  /** Whether somebody is on the bank on which he does not live, and where nobody takes him in. */
  private isStranger(me: Being): boolean {
    const side = this.sideOf(me);
    return this.livesOn(me) !== side && !this.homeOn(me, side);
  }

  /** On the other bank, near the landing: greens, and whatever burns. */
  private *gathers(me: Being): Row {
    const { places } = this.town;
    const top = this.banks[this.sideOf(me)]?.landing.top;
    if (!top) return;
    const wish = { reach: GATHERS.reach, by: 'person', room: 0.3, least: 1.2, roam: 0.8 } as const;
    for (let k = Math.round(me.dice.between(...GATHERS.places)); k > 0; k--) {
      if (!this.clock.between(MORNING, GATHERS.till)) return;
      const spot =
        places.near('grass', top.x, top.y, me.dice, wish) ?? places.near('high', top.x, top.y, me.dice, wish);
      if (!spot || !(yield go(spot, 'greens'))) return;
      yield stay(me.role === 'elder' ? 'squat' : 'glean', me.dice.between(...GATHERS.seconds), 'greens');
    }
  }

  /** Down to the ferry; on board when their turn has come. */
  private *waits(me: Being): Row {
    const { building } = this;
    if (!building) return;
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
    if (!this.laden) this.first = this.town.seconds;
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
    // While he came down the river has come up, and she with it: he steps back to where her bow lies now.
    const now = this.banks[side]?.landing.foot ?? foot;
    if (me.distanceTo(now.x, now.y) > ELSEWHERE)
      yield go({ ...now, way: [now] }, 'cross', { pace: 0.8, trodden: true });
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
    const way = gangway(boat, seat);
    if (me.bearer !== boat) {
      yield aboard(boat, stemOf(boat), 'stand', 0, 'cross');
      // The next one may come.
      if (this.turn === me) this.turn = null;
      this.since = town.seconds;
      for (const point of way) yield aboard(boat, point, 'stand', 0, 'cross');
    }
    yield aboard(boat, seat, 'sit', Number.POSITIVE_INFINITY, 'cross', { until: () => this.turn === me });
    const side = this.at;
    const bank = this.banks[side];
    if (!bank || !building) return;
    for (const point of [...way].reverse()) yield aboard(boat, point, 'stand', 0, 'cross');
    yield aboard(boat, stemOf(boat), 'stand', 0, 'cross');
    yield ashore(boat, bank.landing.foot, 'stand', 0, 'cross');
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

  /**
   * To a home on this bank, or on beyond the edge of the map. Whoever does not live there waits for the ferry; and
   * nobody sets out whose way will be under water before it is done.
   */
  private *goesHome(me: Being): Row {
    const { town } = this;
    const side = this.sideOf(me);
    const home = this.homeOn(me, side);
    const door = home && town.places.door(home);
    if (home) {
      const open = door && town.reaches(me, door.outX, door.outY);
      if (open && this.inTime(me, me.distanceTo(door.outX, door.outY)) && (yield goInto(home, 'home')))
        return;
    } else if (!this.building || this.livesOn(me) === side) {
      const edge = town.edgeFrom('person', me.x, me.y);
      if (edge && this.inTime(me, me.distanceTo(edge.x, edge.y)) && (yield go(edge, 'away', { near: 0.3 }))) {
        yield* town.over(me, 'away');
        hide(me);
        return;
      }
    }
    yield* this.camps(me, side);
  }

  /** Under the mat shade of the ferry or beside the landing, out of the others' way, until the water or the night is over. */
  private *camps(me: Being, side: Side): Row {
    const { clock, building } = this;
    const top = this.banks[side]?.landing.top;
    if (building && top && me.distanceTo(top.x, top.y) < CAMPS) {
      const place = this.waitingPlace(me, side, building);
      if (place) yield go(place, 'camp', place.inside ? { into: building } : {});
    }
    const night = clock.between(NIGHT, MORNING);
    const over = (): boolean =>
      clock.between(NIGHT, MORNING) !== night || (this.isStranger(me) && this.takes(side));
    yield waitFor(over, 40, night ? 'sleep' : 'squat', 'camp');
  }

  /** The home on one of the banks to which somebody goes: always the same one, as long as it stands. */
  private homeOn(me: Being, side: Side): Building | null {
    const homes = this.homesOn(side);
    return homes[Math.floor(scatter(me.seed, 87) * Math.min(HOMES, homes.length))] ?? null;
  }

  /** On which bank somebody lives. Where there are no homes, that is somewhere beyond the edge of the map. */
  private livesOn(me: Being): Side {
    let side = this.lives.get(me);
    if (side === undefined) {
      const draw = scatter(me.seed, 84);
      const [own, other] = SIDES.map((at) => this.homesOn(at).length > 0);
      if (own === other) side = draw < 0.5 ? 0 : 1;
      else side = draw < AT_HOME === own ? 0 : 1;
      this.lives.set(me, side);
    }
    return side;
  }

  /** The homes near a landing, on the same bank, the nearest first. */
  private homesOn(side: Side): Building[] {
    const { town } = this;
    const { fair, level } = trafficOf(town);
    const top = this.banks[side]?.landing.top;
    if (!top) return [];
    const west = fair.beside(top.x, top.y, level) < 0;
    const homes: { b: Building; far: number }[] = [];
    for (const b of town.buildings('house')) {
      if (b.built < 1) continue;
      const { outX, outY } = town.places.door(b);
      const far = Math.hypot(outX - top.x, outY - top.y);
      if (far < FAR && fair.beside(outX, outY, level) < 0 === west) homes.push({ b, far });
    }
    return homes.sort((a, b) => a.far - b.far || a.b.id - b.b.id).map(({ b }) => b);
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

  /** Off the bank as soon as she is untied and her crew on board, and then down the river. */
  private leaves(boat: Being, dt: number): Helm {
    this.held = false;
    this.goes = true;
    this.asks = this.phase === 'lies' ? (this.rope?.wants(true, false) ?? '') : '';
    // Whoever had a place on board and was still on the way to her turns back.
    for (let k = 0; k < this.seats.length; k++) if (this.seats[k]?.bearer !== boat) this.seats[k] = null;
    if (this.phase === 'lies' && this.allAboard(boat)) {
      this.at = across(this.at);
      this.phase = 'off';
    } else if (this.phase !== 'lies' && this.phase !== 'off') this.phase = 'leaves';
    return this.helm(boat, dt);
  }

  override card(me: Being): Partial<BeingCard> {
    const { building } = this;
    if (me.role === 'boat')
      return {
        title: { key: 'life.title.ferry' },
        ...(this.phase === 'lies' ? this.rests() : { act: 'going' }),
      };
    if (!isCrew(me)) {
      const home = this.homeOn(me, this.livesOn(me));
      const waits: State = 'waits';
      const sits = this.phase === 'lies' && me.bearer === this.boat && me.actName === 'sit';
      return { lines: home ? [line('home', placeOf(home))] : [], ...(sits ? { act: waits } : {}) };
    }
    const work = this.rope?.does(me);
    return {
      title: { key: 'life.title.ferryman' },
      lines: building ? [line('work', placeOf(building))] : [],
      ...(work ? { act: work } : this.taskOf(me) === 'sits' ? this.rests() : {}),
    };
  }

  /**
   * Why one of her crew sits still, if it is not for the sake of those who want to go over: the stream or a pole does
   * the work just now; or, as with herself, it is night, the river stands over a landing, or others are on the river.
   */
  private rests(): { readonly act?: State } {
    if (this.phase !== 'lies') return { act: 'rest' };
    if (this.asleep) return { act: 'night' };
    if (!this.dry) return { act: 'flood' };
    return this.letsPass ? { act: 'waits' } : {};
  }
}

/** So many tiles beyond the edge of the map she has come from, or is gone. */
const BEYOND = 3;
const isCrew = (me: Being): boolean => me.role === 'steersman' || me.role === 'rower';

/** Out of sight, beyond the edge of the map. */
function hide(me: Being): void {
  me.hidden = true;
  me.claimX = -9;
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
