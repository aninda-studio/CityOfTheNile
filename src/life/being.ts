// SPDX-License-Identifier: GPL-3.0-or-later
//
// Somebody: a person, a beast or a boat with a place, a heading, an act, a temper and needs of its own. What
// it does next its company says (company.ts); how it moves is the business of walk.ts and flight.ts.
import type { Building } from '../core/types';
import type { Clock } from './clock';
import type { Company } from './company';
import type { Lying } from './crowd';
import { CALLING, type Ids, NO_ACT, TAKES_UP } from './ids';
import type { Kind } from './kinds';
import { type Look, lookOf } from './kinds/kind';
import type { Stand } from './leeway';
import { Alarm, Needs } from './needs';
import type { Door } from './places';
import { Dice, lean, scatter, seedOf } from './scatter';
import type { Row, Step } from './steps';
import type { ActRef, BodyRef } from './types';
import { Route } from './ways';
import type { Why } from './whys';

/** What stays the same in somebody all their life: 0 to 1 each, 0.5 for the ordinary. */
export interface Temper {
  /** How near it lets others come, who goes first. */
  bold: number;
  /** How long it lies, how soon it is up. */
  lively: number;
}

/** A row of steps under way, and the step at which it was interrupted. */
export interface Going {
  row: Row;
  step: Step | null;
  /** The answer to a fright: a new one takes its place. */
  fright?: boolean;
}

/** How the body of a bird on the wing is called: `ibis-wing`. */
const WING = '-wing';
/** A collar, a rope straight down from it and a peg: `tether-ox`, `tether-donkey` ... */
const TETHER = 'tether';

/** The parts of a `go`: out by the door one is behind, along the way, in by the door of the goal. */
export const Leg = { Inner: 0, Sill: 1, Out: 2, Way: 3, Door: 4, Within: 5, In: 6 } as const;

export class Being {
  x = 0;
  y = 0;
  z = 0;
  heading = 0;
  pitch = 0;
  roll = 0;
  speed = 0;
  sunk = 0;
  /** The water bears it: it is deeper than its legs can stand in. */
  afloat = false;
  /** Up to which height the crop round it hides it, and up to which it will when it has gone on into it or out of it. */
  corn = 0;
  amid = 0;

  readonly dice: Dice;
  readonly temper: Temper;
  readonly needs: Needs;
  /** Its size against the model of the ground, and its own pace on level ground, tiles a second. */
  size: number;
  /** Its size against the body it has at this moment, which for a bird on the wing is another one. */
  scale: number;
  pace: number;
  /** Which name it has in its company: `cow`, `herdsman`, `mother`; and the how-manieth of these it is. */
  readonly role: string;
  readonly n: number;
  /** Its own hour of the day, or that of its company. */
  clock: Clock;

  // --- what is seen of it
  body: BodyRef | null = null;
  act: ActRef = NO_ACT;
  actName = 'stand';
  phase = 0;
  from: ActRef = NO_ACT;
  fromPhase = 0;
  mix = 0;
  load: BodyRef | null = null;
  tool: BodyRef | null = null;
  /** How it is made, where its kind knows several ways; and the horns that go with it. */
  readonly look: Look | null;
  horns: BodyRef | null = null;
  /** The dress that somebody has on, which is the name of a body (wardrobe.ts); empty for all who wear their own coat. */
  wears = '';
  colours: [number, number, number, number] = [0x8a6a4c, 0x1c1712, 0xe4dcc8, 0xc8bfa8];
  pied = 0;
  /** Every second beast is the mirror image of its model, or a whole herd would lie on the same hip. */
  readonly mirrored: boolean;
  /** Which coat it wears, with the name of its body before it: `dove laughing`, `falcon kestrel`. */
  coat = '';
  /** The step in which its voice was heard last: one call for each. */
  calledIn: Step | null = null;
  /** Indoors, or not on the map: nobody sees it and it takes no room. */
  hidden = false;
  /** On the wing. */
  air = false;
  /** Whose back or deck it is on. */
  bearer: Being | null = null;
  /** Where on the deck of a boat it stands: tiles before her middle and to the right of it. */
  deckX = 0;
  deckY = 0;
  /** It belongs to that boat, but stands on the bank beside her, or in the water there. */
  ashore = false;
  /** A boat's way through the water, the way she points, and how the water carries her; tiles a second (afloat.ts). */
  through = 0;
  driftX = 0;
  driftY = 0;

  // --- what it is about
  readonly rows: Going[] = [];
  step: Step | null = null;
  /** Why it does what it does, also between two steps; and whether its step takes it to somewhere else. */
  why: Why = 'stand';
  underWay = false;
  /** Seconds since the step began, and the hour of its clock at which it ends (days counted in), if it has one. */
  stepTime = 0;
  stepHour = 0;
  /** Whether the last step went as wanted. */
  arrived = true;
  leg: number = Leg.Way;
  readonly route = new Route();
  /** The bends of its way through a yard, and the next of them. */
  bends: readonly Stand[] = [];
  bend = 0;
  /**
   * Whether the way was found for the whole of its body: then it comes to a stand at each bend and turns there on the
   * spot; and whether it stands at the next one.
   */
  careful = false;
  atBend = false;
  /** Whether it goes to the next of them backwards. */
  backs = false;
  /** Whether it is tied where it stands. */
  tied = false;
  /** The door it is behind, and that of the building it is going into. */
  door: Door | null = null;
  doorOf: Building | null = null;
  enter: Door | null = null;
  /** The way it faces while it stays, if the place asks for one. */
  face: number | null = null;
  /** What it walks with when it bears something: `head`, `shoulder`, `pole2`. */
  bearing = '';
  /** Where it will stand or stands: nobody else chooses this spot. */
  claimX = -9;
  claimY = -9;
  /** Goes a little beside the middle of every way, always to the same side, so that a street is not one file. */
  laneX = 0;
  laneY = 0;
  /** How frightened: 0 not, 1 has lifted its head, 2 goes, 3 flees. */
  alarm = 0;
  calmIn = 0;
  /** It is leaving for good; and it has left. */
  leaving = false;
  gone = false;

  // --- kept for the engine
  /** Whether it is in sight, and the moment of the town's time up to which it has lived. */
  seen = false;
  lived: number;
  /** Steps that are done at once because the town is just being opened: nobody has seen anything yet. */
  skips = 0;
  spins = 0;
  aside = 0;
  push = 0;
  heed = Number.POSITIVE_INFINITY;
  lookIn = 0;
  stuck = 0;
  /** How much of its way round whoever stands before it is left, of 1; to which side; and how often it has tried that on this walk. */
  detour = 0;
  rounds = 0;
  roundBy = 1;
  squeeze = 0;
  turning = 0;
  /** It makes room for another: how fast it steps aside, tiles a second, and for how many seconds it still does. */
  sideX = 0;
  sideY = 0;
  sidles = 0;
  /** How often it has been set down elsewhere at once, because the ground where it stood was built anew. */
  moved = 0;
  trodden = -1;
  /** The end of a rope that it drags behind itself: where it has come from, for those who follow it. */
  ropeX = Number.NaN;
  ropeY = Number.NaN;
  /** Ground covered since it last left a mark, and the seconds since its needs and fears were last looked at. */
  since = 0;
  sinceLook = 0;
  flightTime = 0;
  coming = false;
  /** Which way round it goes while it winds down from high above its place; 0 if it does not. */
  winds = 0;
  /** Where one that darts about in the air is off to at this moment, how high, and for how long yet. */
  aimX = 0;
  aimY = 0;
  aimZ = 0;
  aimIn = 0;
  readonly rank: number;
  /** Its size against a middling one of its kind. */
  private grown: number;
  /** One of the young: how many days old it is. -1 for all others, of whom nobody counts the days. */
  days = -1;

  constructor(
    /** For a tap and for the card: above 0, never the same twice. */
    readonly who: number,
    readonly kind: Kind,
    readonly company: Company,
    readonly seed: number,
    role: string,
    n: number,
  ) {
    this.role = role;
    this.n = n;
    this.lived = company.town.seconds;
    this.dice = new Dice(seed);
    this.temper = { bold: scatter(seed, 1), lively: scatter(seed, 2) };
    this.needs = new Needs(seed);
    const [small, large] = kind.size;
    this.size = small + (large - small) * Math.max(0, Math.min(1, 0.5 + lean(seed, 3) * 0.22));
    this.scale = this.size;
    this.grown = (2 * this.size) / (small + large);
    this.pace = kind.pace * (1 + lean(seed, 4) * 0.12);
    this.rank = scatter(seed, 5);
    this.look = lookOf(kind, company.town.age, scatter(seed, 10));
    this.mirrored = kind.set === 'beasts' && scatter(seed, 22) < 0.5;
    this.clock = company.clock;
  }

  /** Names of the bodies it may have: the first that exists is taken. */
  get bodies(): readonly string[] {
    if (this.wears) return [this.wears, ...this.kind.bodies];
    return this.look?.bodies ?? this.kind.bodies;
  }

  /** Changes its dress: it goes on with what it does in the other body. */
  putOn(dress: string, ids: Ids): void {
    this.wears = dress;
    if (!this.body) return;
    const { actName } = this;
    this.body = null;
    this.actName = '';
    this.doAct(actName, ids);
  }

  /**
   * One of the young has come to so many days of the so many for which it is young, and goes from the least size of
   * its kind to the largest. It never grows smaller.
   */
  grows(days: number, stays: number): void {
    if (days <= this.days) return;
    this.days = days;
    const [small, large] = this.kind.size;
    this.size = small + (large - small) * Math.max(0, Math.min(1, days / stays + lean(this.seed, 3) * 0.06));
    this.scale = this.size;
    this.grown = (2 * this.size) / (small + large);
  }

  /** The hour of its day, 0 to 24. */
  get hour(): number {
    return this.clock.hour;
  }

  get length(): number {
    return this.kind.length * this.grown;
  }

  get breadth(): number {
    return this.kind.breadth * this.grown;
  }

  /** How far before its middle its mouth is when its head is down. */
  get mouth(): number {
    return this.kind.mouth * this.grown;
  }

  /** The ground beside its straight body that it takes up when it sleeps turned so; a mirror image lies the other way. */
  sprawl(heading = this.heading): Lying | null {
    const { sleeps } = this.kind;
    if (!sleeps) return null;
    const { grown } = this;
    const [c, s] = [Math.cos(heading) * grown, Math.sin(heading) * grown];
    const left = this.mirrored ? -sleeps.left : sleeps.left;
    return {
      x: this.x + c * sleeps.ahead + s * left,
      y: this.y + s * sleeps.ahead - c * left,
      heading,
      length: sleeps.length * grown,
      breadth: sleeps.breadth * grown,
    };
  }

  /** A number that says how much room it is given: half its length and half its breadth, taken together. */
  get room(): number {
    return (this.kind.length + this.kind.breadth) * 0.25 * this.grown;
  }

  /** Down in its hole, its burrow or a crack in the wall: nobody sees it, and nobody meets it there. */
  get holed(): boolean {
    return this.actName === 'under' && this.kind.walker !== 'swimmer';
  }

  /** Its flight is over, and it looks back: whoever comes after it frightens it anew. */
  gotAway(): void {
    this.alarm = Math.min(this.alarm, Alarm.Look);
  }

  distanceTo(x: number, y: number): number {
    return Math.hypot(x - this.x, y - this.y);
  }

  /**
   * Takes something up: a load, and the act it walks with while it bears it (`head`, `shoulder`, `hands`,
   * `yoke`). A jar is made once for the hands and once for the shoulder: the one that belongs to the walk is taken.
   * Loads that nobody has made yet are not seen, but the walk is that of a bearer.
   */
  carry(thing: string, walk: string): void {
    const { ids } = this.company.town;
    this.load = ids.thingFor(`${thing}-${walk}`, this.body) ?? ids.thingFor(thing, this.body);
    this.bearing = walk;
  }

  /** Puts down what it bears. */
  putDown(): void {
    this.load = null;
    this.bearing = '';
  }

  /** Takes a tool in hand, or puts it away with an empty name. */
  hold(tool: string): void {
    this.tool = tool ? this.company.town.ids.thingFor(tool, this.body) : null;
  }

  /** Has nothing in the hands any more. */
  empties(): void {
    this.hold('');
    this.putDown();
  }

  /** Ties it to a peg where it stands, for as long as it stays there. */
  tie(): void {
    this.tied = true;
    this.hold(TETHER);
  }

  untie(): void {
    if (!this.tied) return;
    this.tied = false;
    this.hold('');
  }

  /** Begins an act; the one before is still seen for a third of a second. */
  doAct(name: string, ids: Ids): void {
    if (name === this.actName) return;
    this.actName = name;
    const body = this.bodyFor(name, ids);
    const act = ids.actOf(body, name);
    if (body !== this.body) {
      // Another body has other bones: there is nothing to go over from.
      this.body = body;
      this.scale = body?.name.endsWith(WING) ? this.size * this.kind.aloft : this.size;
      this.horns = this.look?.horns ? ids.thingFor(this.look.horns, body) : null;
      if (this.tied) this.hold(TETHER);
      this.from = act;
      this.mix = 0;
    } else if (act !== this.act) {
      this.from = this.act;
      this.fromPhase = this.phase;
      this.mix = 1;
    } else return;
    // Two ways of walking go on in step with each other; what is done once, what is heard and what takes up a load
    // begin at their beginning, and everything else anywhere, or a whole herd would chew as one.
    if (!(act.stride > 0 && this.from.stride > 0))
      this.phase = act.once || CALLING.has(name) || TAKES_UP.has(name) ? 0 : scatter(this.seed, 6, act.at);
    this.act = act;
  }

  /** Whether its body can do an act. Those who have no body yet can do everything. */
  can(act: string, ids: Ids): boolean {
    if (!this.body || this.body.acts[act]) return true;
    for (const name of this.bodies) if (ids.able(name, act)) return true;
    return false;
  }

  /** The body that is seen while it does an act: the same one as long as it can do it. Birds have one for the air. */
  private bodyFor(act: string, ids: Ids): BodyRef | null {
    if (this.body?.acts[act] && this.body.name.endsWith(WING) === (this.air && this.kind.flight !== null))
      return this.body;
    for (const name of this.bodies) {
      if (this.air && ids.has(name + WING)) return ids.bodyOf(name + WING, act);
      if (ids.has(name)) return ids.bodyOf(name, act);
    }
    return null;
  }
}

/** The seed of somebody, from that of the company and its place in it. */
export function seedOfMember(company: number, role: number, n: number): number {
  return seedOf(company, role, n + 1);
}
