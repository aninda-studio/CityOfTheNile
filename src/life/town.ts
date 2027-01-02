// SPDX-License-Identifier: GPL-3.0-or-later
//
// The town as the living know it, and the engine that lets them live: it founds companies and lets them
// go, asks each for its next step, carries the steps out, frightens the shy, and drives everybody before the
// rising water. Those in sight live in full at every look; all others live on cheaply, a few at each look,
// so that they are where they should be when they come into view. What need not be done at every look is done in
// turns: the hours of the companies, their thoughts, and the grid of who stands near whom.

import { dayOfYear, seasonOf } from '../core/calendar';
import type { Building, BuildingId, GameState, MissionDef, SimContext } from '../core/types';
import { glide, outOf, putAfloat } from './afloat';
import { ageOf, climateOf } from './ages';
import { Being, Leg } from './being';
import { A_DAY } from './clock';
import { type Company, type CompanyKind, THINKS_EVERY } from './company';
import { CrowdGrid, gapBetween, type Lying, nearestOf } from './crowd';
import type { Piece } from './fabric';
import { flyOn, leapOn, roundOf, sideOf, soarOn, takeOff } from './flight';
import { across, type Point } from './floors';
import { roomInFold } from './folds';
import { CALLING, type Ids } from './ids';
import type { Kind, Walker } from './kinds';
import type { Laid } from './laid';
import { Land } from './land';
import { acrossTheYard, intoTheYard, outOfTheYard, type Stance, type Stand } from './leeway';
import { Alarm, alarmAt, type Coming, heatAt } from './needs';
import { type Door, Places, SHADE_X, sideIn } from './places';
import { type Dice, scatter } from './scatter';
import {
  type Fly,
  type Follow,
  type Go,
  go,
  goInto,
  type Leap,
  type Point as Place,
  type Ride,
  type Row,
  type Sail,
  type Soar,
  type Stay,
  type Step,
  soar,
  stay,
} from './steps';
import { Footfall, Traces } from './traces';
import type { LifeView, Weather } from './types';
import { Unrest } from './unrest';
import {
  atHomeOnWater,
  atRest,
  floats,
  type Ground,
  gait,
  givesWay,
  goesTowards,
  hiddenBy,
  isOnDeck,
  LYING,
  onTheSpot,
  SHARP,
  settle,
  sidle,
  sinking,
  standing,
  standStill,
  stepApart,
  turnBetween,
  walkTowards,
  wantedSpeed,
  waterRound,
} from './walk';
import { dressOf, type Wear } from './wardrobe';
import { CLEARANCE, type Danger, Route, Ways } from './ways';
import { type Climate, easeWeather, gust, mildWeather, weatherOf } from './weather';
import type { Why } from './whys';

/** The longest step in which somebody in sight moves, and the step in which much time is made up at once. */
const FINE = 0.1;
const COARSE = 0.25;
/** Those out of sight live on at every so-manieth look. */
const TURNS = 8;
/** The hours of a company go on at every so-manieth look. */
const COMPANY_TURNS = 4;
/** For so many seconds the grid of who stands near whom is good: nobody gets far in that time. */
const CROWD_LASTS = 0.05;
/** Nobody takes up more room than that, in tiles from the middle: not the largest ship either. */
const WIDEST = 3;
/** Nor is any beast longer than that, a hippopotamus or a crocodile included. */
const LONGEST = 1;
/** After so many seconds behind somebody one who does not insist on its way has been held up. */
const HELD_UP = 0.5;
/** Tiles that the search for ways may look at in one look at the map: well under half a millisecond. */
const WAYS_BUDGET = 900;
/** Companies that are mustered in one look when the state has changed. */
const MUSTERS = 4;
/** Seconds after which it is asked again which companies there ought to be and who belongs to them. */
const FOUNDS_EVERY = 2;
/** How far outside the picture people are still followed in full, in tiles. */
const MARGIN = 1.5;
/**
 * So far beyond the edge of the map the haze has swallowed whoever is there (`OUTSKIRTS` in
 * src/render/land/water-glsl.ts), and whoever stands so near to the edge has come to it, in tiles.
 */
const BEYOND = 1.4;
const AT_THE_EDGE = 1;
/** So often at most whoever wants to leave the map and is cut off tries it again, every half minute. */
const TRIES = 10;
/** Pictures count heights upwards by this share. */
const RISE = 0.78;
/** Water that is on its way and deeper than this drives everybody off who only stands there, in tiles. */
const WET_SOON = 0.1;
/** Whoever has farther than this to go is on the way to somewhere else; a nearer goal is the next bite, in tiles. */
const ELSEWHERE = 1;
/** Whoever follows another goes in step with it within so many tiles of its place, and looks so far on along the way. */
const IN_STEP = 1.2;
const LOOKS_ON = 0.2;
/** On board people go at this share of their pace, and step up or down so fast at most, in tiles a second. */
const ON_BOARD = 0.7;
const CLIMBS = 0.5;
/** So far outside of her rail, in tiles, one has stepped off her, or lifts his foot to step on board. */
const STEPS = { down: 0.02, up: 0.1 } as const;
/** In a third of a second whoever lies down on a sloping deck has tilted by two thirds. */
const SETTLES = 3;
/** So near to the ground before a door one is out of it. Beasts of a herd push through a gate side by side. */
const outside = (me: Being): number => 0.12 + me.length * 0.5;
/** Whoever frightens the shy at least so much counts among the people who go about: men, boats and dogs. */
const STRANGE = 0.7;
/** Seconds with one person in sight in which a company gets half used to people, and in which it forgets them. */
const GETS_USED = 60;
const FORGETS = 900;

/** The town's fabric for a state. It is asked at every look, and answers with the same list as long as nothing has changed. */
export type FabricOf = (state: GameState, ctx: SimContext) => readonly Piece[];

export class Town implements Ground {
  /** Seconds of the town's own time since it was opened. */
  seconds = 0;
  /** Seconds for which it had stood before that: the days of its calendar at the calm pace. */
  private before = 0;
  readonly land = new Land();
  readonly ways = new Ways(this.land);
  /** Where people go about, for the shy that look for quiet ground. */
  readonly unrest = new Unrest();
  readonly places = new Places(
    this.land,
    this.ways,
    (x, y, room) => this.taken(x, y, room),
    (x, y) => this.unrest.at(x, y),
  );
  readonly crowd = new CrowdGrid();
  readonly traces = new Traces();
  /** Who has begun to call, in view, since the last update (voices.ts); and when and where a jackal howled last. */
  readonly callers: Being[] = [];
  readonly howl = { at: -99, x: 0, y: 0 };
  readonly footfall = new Footfall();
  readonly weather: Weather = mildWeather();
  /** The wind without its gusts. */
  windMean = 0.6;

  state!: GameState;
  ctx!: SimContext;
  seed = 1;
  /** Which of the eight missions' ages it is, 1 to 8; a free valley has that of its year. */
  age = 1;
  climate: Climate = 'north';
  /** Day of the year, 0 the first of the flood, and the season: 0 flood, 1 growing, 2 harvest, 3 the five days. */
  day = 0;
  season = 0;

  readonly companies: Company[] = [];
  readonly beings: Being[] = [];
  /** What stands or lies about and belongs to no company: a stake that one crew has left in the bank for the next. */
  readonly laid: Laid[] = [];
  /** For the diary: told of every step that begins and ends. Null in the game. */
  diary: ((me: Being, step: Step, ended: boolean) => void) | null = null;

  private readonly byWho = new Map<number, Being>();
  private readonly byId = new Map<number, Building>();
  private readonly byType = new Map<BuildingId, Building[]>();
  private readonly companyOf = new Map<string, Company>();
  /** What its companies have in common, by its class: the hands and their work, the traffic on the river, the fields. */
  private readonly common = new Map<unknown, unknown>();
  private nextWho = 1;
  private opening = false;
  private mapRev = -1;
  private sinceFound = 0;
  private toFound = 0;
  private toMuster = 0;
  private look = 0;
  /** The moment for which the grid of who stands near whom was made. */
  private crowdedAt = -1;
  private sunny: Weather = mildWeather();
  private view: LifeView = { x0: 0, y0: 0, x1: 0, y1: 0, tile: 32 };
  /** The part of the map in which everybody lives in full; and whether it has moved, so that all may be in it who were not. */
  private readonly sight = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private elsewhere = true;

  constructor(
    readonly ids: Ids,
    private readonly sorts: readonly CompanyKind[],
    /** What stands on the free ground of the town (fabric.ts), if somebody wants it known. */
    private readonly fabric: FabricOf | null = null,
    /** At which hour it is for everybody at the start, if not for each company at an hour of its own. */
    readonly opensAt: number | null = null,
  ) {}

  // ---------------------------------------------------------------- what companies ask of the town

  get mission(): MissionDef {
    return this.ctx.mission;
  }

  building(id: number): Building | undefined {
    return this.byId.get(id);
  }

  /** Buildings of a type, or all; building sites included. */
  buildings(type?: BuildingId): readonly Building[] {
    return type ? (this.byType.get(type) ?? []) : this.state.buildings;
  }

  being(who: number): Being | undefined {
    return this.byWho.get(who);
  }

  /** The company of a sort at a site, if there is one: the household of a house, the herd of a pasture. */
  company(sort: string, site: number): Company | undefined {
    return this.companyOf.get(`${sort}/${site}`);
  }

  /** What stands on the free ground between the buildings: pens, posts, ovens, heaps of ash (fabric.ts). */
  get between(): readonly Piece[] {
    return this.pieces ?? [];
  }

  /** The number of the tile on which a piece has its corner: the site of a company that belongs to it. */
  siteOf(piece: Piece): number {
    return piece.y * this.land.w + piece.x;
  }

  /**
   * The one thing of its class that all companies of this town have in common. It is made when somebody first asks for
   * it, and it is forgotten with everybody else: what is kept in a table beside the town outlives its people, and would
   * then give the work of those who are gone to whoever bears their numbers now.
   */
  inCommon<T>(Sort: new (town: Town) => T): T {
    const known = this.common.get(Sort) as T | undefined;
    if (known) return known;
    const made = new Sort(this);
    this.common.set(Sort, made);
    return made;
  }

  /** Workplaces whose people some company brings itself. */
  staffedBy(type: BuildingId): boolean {
    return this.sorts.some((sort) => sort.staffs?.includes(type));
  }

  /** Whether a kind has a body; everybody has one as long as no list of bodies is there at all. */
  hasBody(kind: Kind): boolean {
    if (this.ids.all.length === 0) return true;
    return kind.bodies.some((name) => this.ids.has(name));
  }

  /** How warm it feels to somebody at this hour of their day: -1 cold, 0 mild, 1 the greatest heat. */
  heatFor(me: Being): number {
    return heatAt(this.weather.heat, me.clock.hour);
  }

  /** Whether ground at a point is dry now and will be for some time. */
  dry(x: number, y: number): boolean {
    const { land } = this;
    const i = land.tile(x, y);
    // A tile that is dry as a whole may have a corner under water, for the painted edge does not follow the tiles.
    return i >= 0 && land.soon[i] < 0.02 && land.depthAt(x, y) <= 0;
  }

  /** Whether somebody can walk to a point at all: not over the river, not into a walled-up yard. */
  reaches(me: Being, x: number, y: number): boolean {
    const { door } = me;
    const by = me.kind.walker;
    return this.ways.sameLand(this.ways.near(by, door ? door.outX : me.x, door ? door.outY : me.y), x, y);
  }

  /** Whether the flood is up or on its way: herds go up, fields are left. */
  get flood(): boolean {
    return this.day >= 5 && this.day < 118;
  }

  /** Whether somebody stands or is about to stand within `room` of a point. */
  taken(x: number, y: number, room: number, but?: Being): boolean {
    const { beings } = this;
    const far = room + WIDEST;
    for (let k = 0; k < beings.length; k++) {
      const b = beings[k];
      // Hardly anybody is near: that is asked first.
      const cx = b.claimX - x;
      if (cx > far || cx < -far) continue;
      const cy = b.claimY - y;
      if (cy > far || cy < -far) continue;
      if (b === but || b.gone || b.holed || (b.hidden && b.claimX < 0)) continue;
      const d = room + b.room;
      if (cx * cx + cy * cy < d * d) return true;
    }
    return false;
  }

  /**
   * Whether somebody could stand at a point, facing such a way, without standing in anybody who is there now. Where it
   * is in another already it is enough that it gets no deeper.
   */
  hasRoom(me: Being, x: number, y: number, heading: number): boolean {
    const { length, breadth } = me;
    const there = { x, y, heading, length, breadth };
    const n = this.crowd.around(x, y, length / 2 + LONGEST / 2, this.beside, MANY);
    for (let k = 0; k < n; k++) {
      const other = this.beside[k];
      if (other === me || givesWay(other, me)) continue;
      const gap = Math.min(gapBetween(there, other), gapBetween(other, there));
      if (gap < 0 && gap < Math.min(gapBetween(me, other), gapBetween(other, me))) return false;
      const asleep = sprawlOf(other);
      if (asleep && bothWays(there, asleep) < 0 && bothWays(me, asleep) >= 0) return false;
    }
    return true;
  }
  private readonly beside: Being[] = [];

  /**
   * Whether it has room to sleep as its kind does, turned so: to lay its head back on its flank, or to roll over on its
   * side, without its head in the fence or its legs in a neighbour. A litter that sleeps in one heap is no neighbour.
   */
  canSleep(me: Being, heading = me.heading): boolean {
    const mine = me.sprawl(heading);
    if (!mine) return true;
    if (!this.isClear(me, mine)) return false;
    const n = this.crowd.around(mine.x, mine.y, (mine.length + LONGEST) / 2, this.beside, MANY);
    for (let k = 0; k < n; k++) {
      const other = this.beside[k];
      // Whoever walks past is gone in a moment.
      if (other === me || other.speed > 0) continue;
      if (other.company === me.company && (me.kind.huddles || other.kind.huddles)) continue;
      const its = sprawlOf(other);
      if (bothWays(mine, other) < 0 || (its && bothWays(mine, its) < 0)) return false;
    }
    return true;
  }

  /** Whether nothing that is built stands on a piece of ground beside somebody: no fence, no wall, no trough. */
  private isClear(me: Being, { x, y, heading, length, breadth }: Lying): boolean {
    const { door, doorOf } = me;
    if (doorOf?.type === 'pasture') return roomInFold(doorOf, { x, y, heading, length, breadth }, []) >= 0;
    const yard = door?.yard;
    if (yard) return yard.floor.holds(x - yard.x, y - yard.y, heading, length, breadth);
    // In the open: its middle, and the side that lies farther out than the body itself.
    if (!this.dry(x, y)) return false;
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const side = -s * (x - me.x) + c * (y - me.y) > 0 ? breadth / 2 : -breadth / 2;
    for (const along of [-length / 2, 0, length / 2])
      if (!this.ways.open(me.kind.walker, x + c * along - s * side, y + s * along + c * side)) return false;
    return true;
  }

  /** Whether one can walk straight to a point without coming up against anybody who stands or lies there. */
  clearTo(me: Being, x: number, y: number): boolean {
    const [dx, dy] = [x - me.x, y - me.y];
    const length = Math.hypot(dx, dy);
    const way = {
      x: me.x + dx / 2,
      y: me.y + dy / 2,
      heading: Math.atan2(dy, dx),
      length,
      breadth: me.breadth,
    };
    const n = this.crowd.around(way.x, way.y, (length + LONGEST) / 2, this.beside, MANY);
    for (let k = 0; k < n; k++) {
      const other = this.beside[k];
      if (other === me || other.step?.do !== 'stay' || givesWay(other, me)) continue;
      // From beside another it can always walk away.
      if (gapBetween(other, way) < 0 && dx * (other.x - me.x) + dy * (other.y - me.y) > 0) return false;
    }
    return true;
  }

  /**
   * A free spot within a radius of a point, for one of a herd or of a talking group: scattered, never in rows.
   * Null when there is no room. `on`: only on such ground, for whoever wants something to eat there.
   */
  spotAround(
    me: Being,
    x: number,
    y: number,
    radius: number,
    space = 0.1,
    on: ReadonlySet<number> | null = null,
  ): { x: number; y: number } | null {
    for (let k = on ? 18 : 10; k > 0; k--) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = radius * Math.sqrt(me.dice.roll());
      const sx = x + Math.cos(a) * r;
      const sy = y + Math.sin(a) * r;
      if (on && !on.has(this.land.groundAt(sx, sy))) continue;
      const cost = this.ways.cost(me.kind.walker, sx, sy);
      if (cost === 0 || cost > 60 || !this.dry(sx, sy) || this.taken(sx, sy, me.room + space)) continue;
      return { x: sx, y: sy };
    }
    return null;
  }

  /** The point of the map's edge that lies nearest and can be walked to. */
  edgeNear(me: Being): { x: number; y: number } {
    const { w } = this.land;
    return this.edgeFrom(me.kind.walker, me.x, me.y) ?? { x: me.x < w / 2 ? 0.2 : w - 0.2, y: me.y };
  }

  /** The nearest point of the map's edge that a sort of walker can get to from a point; null when there is none. */
  edgeFrom(by: Walker, fromX: number, fromY: number): { x: number; y: number } | null {
    const { w, h } = this.land;
    const from = this.ways.near(by, fromX, fromY);
    let best: { x: number; y: number } | null = null;
    let least = Number.POSITIVE_INFINITY;
    const offer = (x: number, y: number): void => {
      const d = Math.hypot(x - fromX, y - fromY);
      if (d >= least || !this.ways.sameLand(from, x, y)) return;
      least = d;
      best = { x, y };
    };
    for (let x = 0; x < w; x++) {
      offer(x + 0.5, 0.2);
      offer(x + 0.5, h - 0.2);
    }
    for (let y = 0; y < h; y++) {
      offer(0.2, y + 0.5);
      offer(w - 0.2, y + 0.5);
    }
    return best;
  }

  /** The point in the haze straight beyond the edge of the map from a place beside it; null for one farther in. */
  private beyond(x: number, y: number): { x: number; y: number } | null {
    const { w, h } = this.land;
    const least = Math.min(x, y, w - x, h - y);
    if (least < 0 || least > AT_THE_EDGE) return null;
    if (least === x) return { x: -BEYOND, y };
    if (least === y) return { x, y: -BEYOND };
    return least === w - x ? { x: w + BEYOND, y } : { x, y: h + BEYOND };
  }

  /** Whether one sees somebody go or stand on the ground. */
  private isAbroad(me: Being): boolean {
    if (!me.seen || me.hidden || me.air || me.bearer || me.actName === 'under') return false;
    return me.kind.walker !== 'boat' && this.land.holds(me.x, me.y);
  }

  /** On over the edge of the map, for one in sight who has come to it, until nothing is seen of them any more. */
  *over(me: Being, why: Why): Row {
    const out = this.isAbroad(me) ? this.beyond(me.x, me.y) : null;
    if (!out) return;
    // As fast as they have come to the edge.
    const pace = Math.max(1, me.speed / wantedSpeed(me, 1, this.heatFor(me)));
    yield go({ ...out, way: [out] }, why, { near: 0.1, pace, trodden: true });
  }

  /** Puts somebody new indoors: they come out by the door with their first step. */
  putInside(me: Being, home: Building): void {
    const door = this.places.door(home);
    me.x = door.x;
    me.y = door.y;
    me.door = door;
    me.doorOf = home;
    me.hidden = true;
    me.heading = door.face + Math.PI;
  }

  /** Somebody has come on to the ground of a building otherwise than by its door, over the water: by that it goes on. */
  standsIn(me: Being, b: Building): void {
    me.door = this.places.door(b);
    me.doorOf = b;
  }

  /** Puts somebody new at the edge of the map, on the side that is nearest to a point. */
  putAtEdge(me: Being, x = me.x, y = me.y): void {
    me.x = x;
    me.y = y;
    const edge = this.edgeNear(me);
    // Whoever is looked at there does not stand on the spot all at once, but comes in out of the haze.
    const at = (!this.opening && this.inSight(edge.x, edge.y) && this.beyond(edge.x, edge.y)) || edge;
    me.x = at.x;
    me.y = at.y;
    me.heading = Math.atan2(y - at.y, x - at.x);
  }

  /** Puts somebody down into a hole, or under the water: they are there, and nobody sees them until they come out. */
  putUnder(me: Being, x: number, y: number): void {
    me.x = x;
    me.y = y;
    me.z = 0;
    me.claimX = -9;
    me.doAct('under', this.ids);
    me.mix = 0;
    me.sunk = sinking(me, waterRound(me, this.land));
  }

  newBeing(company: Company, kind: Kind, seed: number, role: string, n: number): Being {
    const me = new Being(this.nextWho++, kind, company, seed, role, n);
    this.byWho.set(me.who, me);
    this.beings.push(me);
    me.actName = '';
    me.putOn(this.dressFor(me, company.outfit(me)), this.ids);
    me.doAct('stand', this.ids);
    me.mix = 0;
    this.colour(me);
    if (this.opening) me.skips = 3;
    const side = (scatter(seed, 8) - 0.5) * 2 * (CLEARANCE - 0.02);
    const other = (scatter(seed, 9) - 0.5) * 2 * (CLEARANCE - 0.02);
    me.laneX = side * 0.7;
    me.laneY = other * 0.7;
    return me;
  }

  private dressFor(me: Being, wear: Wear): string {
    const { name } = me.kind;
    const dress = dressOf(name, wear, this.age, scatter(me.seed, 23));
    return this.ids.has(dress) ? dress : '';
  }

  /** Whether what somebody has on will do for something. */
  isDressed(me: Being, wear: Wear): boolean {
    return this.dressFor(me, wear) === me.wears;
  }

  /** Dresses somebody for something. Nobody changes in the street: only whoever is indoors does. */
  wear(me: Being, wear: Wear): void {
    if (!me.hidden || this.isDressed(me, wear)) return;
    me.putOn(this.dressFor(me, wear), this.ids);
    // Other cloth, but the same skin and hair.
    const [skin, hair] = me.colours;
    this.colour(me);
    me.colours[0] = skin;
    me.colours[1] = hair;
  }

  private colour(me: Being): void {
    for (const name of me.bodies) {
      const coat = this.ids.coatOf(name, this.age, scatter(me.seed, 7));
      if (!coat) continue;
      me.colours = [...coat.colours];
      me.pied = coat.pied;
      me.coat = `${name} ${coat.name.split(/[ ,]/)[0]}`;
      return;
    }
  }

  /** Lets somebody go for good, by the way their company says. */
  dismiss(me: Being): void {
    if (me.leaving) return;
    me.leaving = true;
    if (!me.seen && me.hidden) {
      me.gone = true;
      return;
    }
    this.drop(me);
    me.rows.length = 0;
    me.rows.push({ row: this.leaves(me), step: null });
  }

  /**
   * Goes as its company goes. Nobody vanishes before one's eyes: whom the flood has cut off, say, waits until nobody
   * looks, and tries again now and then.
   */
  private *leaves(me: Being): Row {
    yield* me.company.depart(me);
    for (let tries = 0; tries < TRIES && this.isAbroad(me); tries++) {
      if (!this.beyond(me.x, me.y)) yield go(this.edgeNear(me), 'away', { near: 0.3 });
      yield* this.over(me, 'away');
      if (this.isAbroad(me)) yield stay('stand', 30, 'away', { until: () => !me.seen });
    }
  }

  /**
   * Breaks off what somebody does and lets them do a row of steps first; then they go on where they were. But whoever
   * is frightened again on the run forgets where it was running: that may lie behind the one that came up now.
   */
  interrupt(me: Being, row: Row, fright = false): void {
    const { rows } = me;
    const top = rows[rows.length - 1];
    if (fright && top?.fright) while (rows[rows.length - 1]?.fright) rows.pop();
    else if (top) top.step = me.step ? this.rest(me, me.step) : null;
    this.drop(me);
    rows.push({ row, step: null, fright });
  }

  /** Lets somebody forget what they were about: their company is asked anew at once. */
  thinkAgain(me: Being): void {
    if (me.leaving || me.air) return;
    this.drop(me);
    me.rows.length = 0;
  }

  /** What is left to do of a step that is broken off. */
  private rest(me: Being, step: Step): Step {
    if (step.do === 'go' || step.do === 'fly' || step.do === 'leap') return step;
    return { ...step, seconds: Math.max(0.5, step.seconds - me.stepTime) };
  }

  private drop(me: Being): void {
    if (me.route.state !== 'none') this.ways.drop(me.route);
    me.step = null;
  }

  // ---------------------------------------------------------------- time goes on

  update(state: GameState, ctx: SimContext, view: LifeView, seconds: number): void {
    this.lookOver(view);
    this.callers.length = 0;
    this.lookAt(state, ctx, seconds);
    const long = seconds > 0.5;
    const steps = Math.max(1, Math.ceil(seconds / (long ? COARSE : FINE) - 1e-6));
    // The first look finds everybody in the middle of their day, even if the game is paused.
    if (this.opening) {
      for (let k = 0; k < 5 || (k < 16 && this.onTheirWay()); k++) this.pass(0.02, true);
      // From now on somebody looks: whoever has not arrived yet walks there.
      for (const me of this.beings) me.skips = 0;
    }
    this.opening = false;
    if (seconds <= 0) return;
    for (let k = 0; k < steps; k++) this.pass(seconds / steps, long);
    this.elsewhere = false;
  }

  /** Takes in which part of the map the picture shows now. */
  private lookOver(view: LifeView): void {
    this.view = view;
    const { sight } = this;
    const [x0, y0, x1, y1] = [view.x0 - MARGIN, view.y0 - MARGIN, view.x1 + MARGIN, view.y1 + MARGIN];
    if (sight.x0 === x0 && sight.y0 === y0 && sight.x1 === x1 && sight.y1 === y1) return;
    Object.assign(sight, { x0, y0, x1, y1 });
    this.elsewhere = true;
  }

  /** Whether somebody has still to be set down where they were going when the town was opened. */
  private onTheirWay(): boolean {
    return this.beings.some((me) => me.skips > 0 && !me.gone);
  }

  /** Lets only the weather go on, for a town that shows nobody. */
  weatherOnly(state: GameState, ctx: SimContext, view: LifeView, seconds: number): void {
    this.view = view;
    this.state = state;
    this.ctx = ctx;
    this.seconds += seconds;
    this.takeAge(state);
    this.weigh(state, seconds, false);
  }

  /** Forgets everybody. */
  reset(): void {
    this.companies.length = 0;
    this.beings.length = 0;
    this.laid.length = 0;
    this.companyOf.clear();
    this.common.clear();
    this.byWho.clear();
    this.ways.forget();
    this.land.forget();
    this.pieces = null;
    this.traces.clear();
    this.callers.length = 0;
    this.howl.at = -99;
    this.mapRev = -1;
    this.sinceFound = 0;
    this.toFound = 0;
    this.toMuster = 0;
    this.seconds = 0;
    this.look = 0;
    this.nextWho = 1;
    this.elsewhere = true;
    this.crowdsIn();
  }

  /** Reads what has changed in the state, and lets the companies know. */
  private lookAt(state: GameState, ctx: SimContext, seconds: number): void {
    if (this.state && (this.land.map !== state.map || this.seed !== state.seed)) this.reset();
    this.state = state;
    this.ctx = ctx;
    const first = this.mapRev === -1;
    if (first) this.open(state);
    this.weigh(state, seconds, first);
    const other = this.shutFabric(state);
    this.land.look(state, first ? 1 : seconds);
    const built = first || this.mapRev !== state.map.rev || this.byId.size !== state.buildings.length;
    if (built || other) this.takeStock(state);
    else this.ways.refresh(false);
    this.sinceFound += seconds;
    // What the player has just built or torn down has its companies at once. All others follow at leisure, as they
    // follow the wavering of the days every few seconds: one sort of company after another. Who belongs to them is
    // settled from the next look on, a few companies at each, the newest first.
    if (built) for (const sort of this.sorts) if (first || sort.ofBuildings) this.found(sort);
    if (!built && this.toFound > 0) this.found(this.sorts[--this.toFound]);
    if (built || this.sinceFound >= FOUNDS_EVERY) {
      this.sinceFound = 0;
      // Whoever has not had their turn yet comes first.
      if (first) this.toFound = 0;
      else if (built || this.toFound === 0) this.toFound = this.sorts.length;
      if (built || this.toMuster === 0) this.toMuster = first ? 0 : this.companies.length;
    }
    for (let k = 0; k < MUSTERS && this.toMuster > 0 && !built; k++) {
      const company = this.companies[--this.toMuster];
      if (company && !company.closing) company.muster();
    }
    if (first) for (const company of this.companies) company.think(0);
  }

  /** The day, the season and the weather. */
  private weigh(state: GameState, seconds: number, first: boolean): void {
    this.day = dayOfYear(state.day);
    this.season = seasonOf(state.day);
    weatherOf(state.day, this.climate, this.seed, this.sunny);
    this.windMean += (this.sunny.wind - this.windMean) * (first ? 1 : 1 - Math.exp(-seconds / 2));
    easeWeather(this.weather, this.sunny, first ? 60 : seconds);
    const { view } = this;
    this.weather.wind = this.windMean * gust((view.x0 + view.x1) / 2, (view.y0 + view.y1) / 2, this.seconds);
  }

  private open(state: GameState): void {
    this.opening = true;
    this.before = state.day * A_DAY;
    this.takeAge(state);
    this.footfall.allot(state.map.w, state.map.h);
    this.unrest.open(state.map, state.buildings);
  }

  /** Seconds for which the town has stood: whoever comes seldom goes by this, and not by when somebody opens the game. */
  get stood(): number {
    return this.before + this.seconds;
  }

  private agedFor: MissionDef | null = null;
  private takeAge(state: GameState): void {
    this.seed = state.seed;
    if (this.agedFor === this.mission) return;
    this.agedFor = this.mission;
    this.age = ageOf(this.mission.yearBC);
    this.climate = climateOf(this.age);
  }

  private takeStock(state: GameState): void {
    this.mapRev = state.map.rev;
    this.byId.clear();
    this.byType.clear();
    for (const b of state.buildings) {
      this.byId.set(b.id, b);
      const list = this.byType.get(b.type);
      if (list) list.push(b);
      else this.byType.set(b.type, [b]);
    }
    this.ways.refresh(true);
    this.places.look(state, this.mission);
  }

  private pieces: readonly Piece[] | null = null;

  /**
   * Shuts the tiles on which a piece of the town's fabric stands that nobody walks through, and shows where its trees
   * stand. True when they are others than before.
   */
  private shutFabric(state: GameState): boolean {
    const pieces = this.fabric?.(state, this.ctx) ?? null;
    if (pieces === this.pieces) return false;
    this.pieces = pieces;
    const { w, h } = state.map;
    const shut = new Uint8Array(w * h);
    for (const p of pieces ?? []) {
      const tree = p.name.startsWith('tree-');
      if (!p.closed && !tree) continue;
      for (let y = p.y; y < p.y + p.h; y++)
        for (let x = p.x; x < p.x + p.w; x++) shut[y * w + x] = tree ? 2 : 1;
    }
    this.land.close(shut);
    this.places.heaped(this.pieces ?? [], w, h);
    return true;
  }

  private readonly wanted = new Set<number>();

  /** Founds the companies of a sort that are missing, and lets those go whose place is no more. */
  private found(sort: CompanyKind): void {
    const { wanted } = this;
    wanted.clear();
    for (const site of sort.sites(this)) {
      wanted.add(site);
      const key = `${sort.name}/${site}`;
      const there = this.companyOf.get(key);
      if (there) {
        there.closing = false;
        continue;
      }
      const company = sort.found(this, site, sort);
      // Whoever has lived here for days knows the people; whoever comes later has yet to get used to them.
      if (this.opening) company.used = 0.3 + 0.5 * scatter(company.seed, 14);
      this.companyOf.set(key, company);
      this.companies.push(company);
      // Else in its turn, for what is built costs enough at the look at which it is built.
      if (this.opening) company.muster();
    }
    for (const company of this.companies) {
      if (company.sort !== sort || wanted.has(company.site) || company.closing) continue;
      company.closing = true;
      for (const me of company.members) this.dismiss(me);
    }
  }

  /** When the water comes all look for other ways at once: then more is done at each look, for a second or two. */
  private waysBudget(long: boolean): number {
    if (long) return WAYS_BUDGET * 12;
    return WAYS_BUDGET * (this.opening ? 4 : 1 + Math.min(4, this.ways.pending / 20));
  }

  private pass(dt: number, long: boolean): void {
    this.seconds += dt;
    this.look++;
    this.ways.work(this.waysBudget(long));
    if (long || this.seconds - this.crowdedAt > CROWD_LASTS) this.crowdsIn();
    const { companies, beings, look, elsewhere } = this;
    for (let k = 0; k < companies.length; k++) {
      if (long || (k + look) % COMPANY_TURNS === 0) this.hoursGoOn(companies[k]);
    }
    let left = false;
    for (let k = 0; k < beings.length; k++) {
      const me = beings[k];
      // By its own number, not by its place in the list: that moves up when somebody before it is gone.
      const turn = long || (me.who + look) % TURNS === 0;
      // Whoever is out of sight does not come into it from one look to the next, unless they fly.
      if (!turn && !me.seen && !me.air && !elsewhere) continue;
      const seen = !long && this.isSeen(me);
      if (!seen && !turn) {
        me.seen = false;
        continue;
      }
      if (seen && !me.seen) this.comeIntoSight(me);
      const passed = this.seconds - me.lived;
      me.lived = this.seconds;
      this.live(me, passed, seen);
      me.seen = seen;
      if (me.gone) left = true;
      // Out of the door, or out of the hole.
      else if (!seen && !long && this.isSeen(me)) {
        this.comeIntoSight(me);
        me.seen = true;
      }
    }
    if (left) this.sweep();
    this.traces.pass(dt, this.land);
    this.footfall.pass(dt);
    this.unrest.pass(dt);
  }

  /** Makes the grid of who stands near whom anew. */
  private crowdsIn(): void {
    this.crowdedAt = this.seconds;
    this.crowd.fill(this.beings, this.land.w, this.land.h);
  }

  /** The hours of a company go on, slowly while many of them are on their way; and now and then it thinks. */
  private hoursGoOn(company: Company): void {
    const { members, clock } = company;
    let going = 0;
    for (let k = 0; k < members.length; k++) if (members[k].clock === clock && goes(members[k])) going++;
    clock.advance(
      (this.seconds - company.lived) * company.haste(clock),
      members.length > 0 ? Math.min(1, (2 * going) / members.length) : 0,
      company.goesOn,
    );
    company.lived = this.seconds;
    const since = this.seconds - company.thought;
    if (since < THINKS_EVERY) return;
    company.thought = this.seconds;
    company.think(since);
    company.used *= Math.exp(-since / FORGETS);
  }

  /** Whether somebody is seen; whoever is on a boat, when she is, and she already by the top of her sail. */
  isSeen(me: Being): boolean {
    if (me.hidden) return false;
    const { bearer } = me;
    if (bearer && bearer.kind.set === 'boats' && !me.ashore) return this.isSeen(bearer);
    const mast = me.kind.set === 'boats' && me.load ? me.load.box[2] * me.scale : 0;
    return this.inSight(me.x, me.y, me.z + mast);
  }

  /** Whether somebody at a point, so high above the ground, is seen, or the shadow that they throw. */
  inSight(x: number, y: number, z = 0): boolean {
    const { sight } = this;
    return x < sight.x1 && y > sight.y0 && x > sight.x0 - SHADE_X * z && y - RISE * z < sight.y1;
  }

  /** Any point of the land that is in sight now, as the dice fall; and how large a tile is seen there, in device pixels. */
  somewhereInSight(dice: Dice): { x: number; y: number; tile: number } {
    const { view, land } = this;
    const x0 = Math.max(0, view.x0);
    const y0 = Math.max(0, view.y0);
    const x = x0 + dice.roll() * Math.max(0, Math.min(land.w, view.x1) - x0);
    const y = y0 + dice.roll() * Math.max(0, Math.min(land.h, view.y1) - y0);
    return { x, y, tile: view.tile };
  }

  /** Tiles of land in sight. */
  get tilesInSight(): number {
    const { view, land } = this;
    const w = Math.min(land.w, view.x1) - Math.max(0, view.x0);
    const h = Math.min(land.h, view.y1) - Math.max(0, view.y0);
    return Math.max(0, w) * Math.max(0, h);
  }

  private comeIntoSight(me: Being): void {
    this.inTheWater(me);
    me.corn = me.amid = me.air ? 0 : hiddenBy(me, this.land);
    me.aside = 0;
    me.sidles = 0;
    me.mix = 0;
  }

  /** How deep it is in the water at this moment, and whether the water bears it, without easing into it. */
  private inTheWater(me: Being): void {
    if (isOnDeck(me)) return;
    const depth = me.air ? 0 : waterRound(me, this.land);
    me.sunk = me.air ? 0 : sinking(me, depth);
    me.afloat = floats(me, depth);
  }

  /** Takes those who have gone out of all lists. */
  private sweep(): void {
    let n = 0;
    for (const me of this.beings) {
      if (!me.gone) {
        this.beings[n++] = me;
        continue;
      }
      this.byWho.delete(me.who);
      this.drop(me);
      const { members } = me.company;
      members.splice(members.indexOf(me), 1);
    }
    this.beings.length = n;
    // The grid holds their numbers in the list.
    this.crowdsIn();
    for (let k = this.companies.length - 1; k >= 0; k--) {
      const company = this.companies[k];
      if (!company.closing || company.members.length > 0) continue;
      this.companies.splice(k, 1);
      this.companyOf.delete(`${company.sort.name}/${company.site}`);
      this.toMuster = Math.min(this.toMuster, this.companies.length);
    }
  }

  // ---------------------------------------------------------------- one being lives on

  private live(me: Being, dt: number, seen: boolean): void {
    if (me.gone) return;
    if (!me.step && !this.next(me)) return;
    if (me.clock !== me.company.clock)
      me.clock.advance(dt * me.company.haste(me.clock), goes(me) ? 1 : 0, me.company.goesOn);
    me.sinceLook += dt;
    if (me.sinceLook > me.kind.looksRound) this.feel(me, seen);
    const step = me.step;
    if (!step) return;
    me.stepTime += dt;
    const x = me.x;
    const y = me.y;
    let done = false;
    if (step.do === 'go') done = this.goOn(me, step, dt, seen);
    else if (step.do === 'stay') done = this.stayOn(me, step, dt, seen);
    else if (step.do === 'follow') done = this.followOn(me, step, dt, seen);
    else if (step.do === 'fly') done = this.flyOnwards(me, step, dt, seen);
    else if (step.do === 'ride') done = this.rideOn(me, step, dt, seen);
    else if (step.do === 'sail') done = this.sailOn(me, step, dt, seen);
    else if (step.do === 'leap') done = this.leapOnwards(me, step, dt, seen);
    else done = this.soarOnwards(me, step, dt, seen);
    if (me.squeeze > 0) me.squeeze -= dt;
    // Whoever is on a plank between a boat and the bank is on neither.
    const onGround = !me.bearer || (me.ashore && me.z === 0);
    if (seen && !me.hidden) {
      if (step.do === 'sail') {
        settle(me, dt, this, this.windMean);
      } else if (!me.air && step.do !== 'leap') {
        // Room is made slowly, and nobody is out of the corn at one stride: every fourth look is enough for both.
        if ((me.who + this.look) % 4 === 0) {
          stepApart(me, dt * 4, this);
          me.amid = hiddenBy(me, this.land);
        }
        sidle(me, dt, this);
        settle(me, dt, this, this.windMean);
        if (onGround) this.traces.leave(me, Math.hypot(me.x - x, me.y - y), this);
      } else if (me.mix > 0) me.mix = Math.max(0, me.mix - dt * 3);
    } else if (!me.hidden) this.inTheWater(me);
    const treads = !me.air && !me.hidden && !me.door && onGround && step.do !== 'sail';
    if (treads && (me.x !== x || me.y !== y)) this.footfall.tread(me);
    if (done) this.end(me, step);
  }

  private end(me: Being, step: Step): void {
    this.diary?.(me, step, true);
    if (me.seen && step.do === 'stay' && step.act === 'under') this.ringRound(me);
    if (me.route.state !== 'none') this.ways.drop(me.route);
    me.step = null;
    this.next(me);
  }

  /** Once for every step, when it has lifted its head and begins: whoever is in view is heard (voices.ts), and a howl is heard by the dogs. */
  private calls(me: Being, step: Stay): void {
    if (me.calledIn === step || me.actName !== step.act) return;
    me.calledIn = step;
    if (me.seen) this.callers.push(me);
    if (step.act === 'howl') Object.assign(this.howl, { at: this.seconds, x: me.x, y: me.y });
  }

  /** The water closes over somebody who goes under, and opens again. */
  private ringRound(me: Being): void {
    if (me.kind.stirs < 1 || this.land.depthAt(me.x, me.y) <= 0) return;
    this.traces.add('ring', me.x, me.y, me.length, me.heading, 0.8);
  }

  /** Begins the next step. False when there is none because they are gone. */
  private next(me: Being): boolean {
    for (let tries = 0; tries < 6; tries++) {
      let top = me.rows[me.rows.length - 1];
      if (!top) {
        if (me.leaving) {
          me.gone = true;
          return false;
        }
        top = { row: me.company.live(me), step: null };
        me.rows.push(top);
      }
      // A step that was broken off goes on first.
      const broken = top.step;
      top.step = null;
      if (broken) return this.begin(me, broken);
      const next = top.row.next(me.arrived);
      if (!next.done) return this.begin(me, next.value);
      me.rows.pop();
    }
    // Rows without a step in them: whoever wrote them is told by the diary's checks.
    me.spins++;
    return this.begin(me, stay('stand', 1));
  }

  private begin(me: Being, told: Step): boolean {
    const step = told.do === 'stay' ? this.asItCan(me, told) : told;
    me.step = step;
    me.stepTime = 0;
    me.arrived = true;
    me.why = step.why;
    me.underWay =
      step.do === 'fly' ||
      step.do === 'follow' ||
      (step.do === 'go' && me.distanceTo(step.x, step.y) > ELSEWHERE);
    if (step.do !== 'ride') {
      me.bearer = null;
      me.ashore = false;
    }
    this.diary?.(me, step, false);
    if (step.do === 'stay') {
      me.stepHour = step.hour < 0 ? 0 : me.clock.day * 24 + step.hour + (step.hour <= me.clock.hour ? 24 : 0);
      if (me.skips > 0 && step.seconds < 3) me.stepTime = step.seconds;
      else if (me.skips > 0) {
        // The town is being opened: this has been going on for a while.
        me.skips = 0;
        if (Number.isFinite(step.seconds)) me.stepTime = step.seconds * me.dice.roll() * 0.9;
        me.heading = step.face ?? me.face ?? me.dice.between(-Math.PI, Math.PI);
        this.lieDownAtOnce(me, step.act);
      } else if (me.seen && step.act === 'under') this.ringRound(me);
      return true;
    }
    me.face = null;
    me.untie();
    if (step.do === 'go') this.setOut(me, step);
    else if (step.do === 'fly') {
      me.claimX = step.x;
      me.claimY = step.y;
      if (!me.air && me.skips === 0) takeOff(me);
      me.coming = false;
      me.winds = 0;
      me.flightTime = 0;
    } else if (step.do === 'soar') {
      me.claimX = -9;
      if (!me.air) takeOff(me);
    } else if (step.do === 'leap') this.spring(me, step);
    else {
      const at = step.do === 'ride' ? step.ashore : null;
      me.claimX = at ? at.x : -9;
      me.claimY = at ? at.y : -9;
      me.leg = firstLeg(me);
    }
    return true;
  }

  /** Whoever is still in the air circles until it can come down; and who has no room to sleep lies with its head up. */
  private asItCan(me: Being, step: Stay): Step {
    if (me.air && me.skips === 0) return aloft(me, step);
    return step.act !== 'sleep' || this.canSleep(me, step.face ?? me.heading) ? step : headUp(step);
  }

  private lieDownAtOnce(me: Being, act: string): void {
    me.doAct(standing(me, act), this.ids);
    me.mix = 0;
    if (me.act.once) me.phase = 1;
  }

  // ---------------------------------------------------------------- going

  private setOut(me: Being, step: Go): void {
    me.rounds = 0;
    me.detour = 0;
    me.stuck = 0;
    me.claimX = step.x;
    me.claimY = step.y;
    me.enter = step.gate ?? (step.into ? this.places.door(step.into) : null);
    const stays =
      me.door !== null &&
      (step.gate ? sameDoor(me.door, step.gate) : step.into !== null && me.doorOf?.id === step.into.id);
    if (stays && me.door) {
      // The house may have been rebuilt since it came in.
      if (step.gate || !me.enter) me.enter = me.door;
      me.door = me.enter;
      if (!me.hidden && isBefore(me, me.door)) {
        // Somebody has stopped it on its way in, still before the gate.
        me.leg = Leg.Door;
        return;
      }
      if (me.door.inner) straightOn(me);
      else if (step.hide) out(me, me.door);
      else if (me.hidden) into(me, me.door, step);
      // Whoever knows the ground well goes straight there, also where the picture has things lying about.
      else if (step.trodden) straightOn(me);
      else about(me, me.door, step);
      me.leg = Leg.Within;
      return;
    }
    me.leg = firstLeg(me);
    const { walker } = me.kind;
    if (step.way && me.leg === Leg.Way && !me.enter && (step.by ?? walker) === walker)
      this.ways.lay(me.route, walker, me.x, me.y, step.way);
    else this.askWay(me, step);
  }

  private askWay(me: Being, step: Go): void {
    const from = me.door;
    const x0 = from && me.leg !== Leg.Way ? from.outX : me.x;
    const y0 = from && me.leg !== Leg.Way ? from.outY : me.y;
    const x1 = me.enter ? me.enter.outX : step.x;
    const y1 = me.enter ? me.enter.outY : step.y;
    this.ways.ask(me.route, step.by ?? me.kind.walker, x0, y0, x1, y1);
  }

  private goOn(me: Being, step: Go, dt: number, seen: boolean): boolean {
    if (me.skips > 0) return this.beThere(me, step);
    if (!this.onItsFeet(me, dt, seen)) return false;
    let want = wantedSpeed(me, step.pace, this.heatFor(me));
    if (step.atMost && me.leg <= Leg.Out && !me.hidden) {
      want = Math.min(want, step.atMost());
      if (want < 0.01) {
        if (seen) this.idle(me, dt);
        else me.speed = 0;
        return false;
      }
    }
    switch (me.leg) {
      case Leg.Inner:
      case Leg.Within: {
        if (me.hidden && !this.stepOut(me, seen)) return false;
        if (this.throughTheYard(me, want, dt, seen)) return false;
        me.leg = me.leg === Leg.Inner ? Leg.Sill : step.hide ? Leg.Door : Leg.In;
        return this.goOn(me, step, dt, seen);
      }
      case Leg.Sill: {
        const door = me.door;
        if (!door) {
          me.leg = Leg.Way;
          return false;
        }
        if (me.hidden && !this.stepOut(me, seen)) return false;
        me.z = Math.max(0, me.z - dt * 0.25);
        const { x, y } = inTheGate(me, door);
        if (this.to(me, door.x + x, door.y + y, want, false, dt, seen, true) < 0.1) me.leg = Leg.Out;
        return false;
      }
      case Leg.Out: {
        const door = me.door;
        const { x, y } = inTheGate(me, door);
        if (door && this.to(me, door.outX + x, door.outY + y, want, false, dt, seen, true) >= outside(me))
          return false;
        me.door = null;
        me.doorOf = null;
        me.z = 0;
        me.leg = Leg.Way;
        return false;
      }
      case Leg.Way:
        return this.along(me, step, want, dt, seen);
      case Leg.Door: {
        const door = me.enter;
        if (!door) return true;
        me.door = door;
        me.doorOf = step.into;
        const { x, y } = inTheGate(me, door);
        if (this.to(me, door.x + x, door.y + y, want, step.hide, dt, seen, true) >= 0.1) return false;
        if (step.hide) {
          me.hidden = true;
          me.speed = 0;
          me.claimX = -9;
          return true;
        }
        if (door.inner) straightOn(me, [beforeTheGate(me, door, door.inner)]);
        else into(me, door, step);
        me.leg = Leg.Within;
        return false;
      }
      default: {
        if (me.hidden && !this.stepOut(me, seen)) return false;
        me.enter = null;
        const left = this.to(me, step.x, step.y, want, true, dt, seen, true);
        // Up a stair or onto a platform as it nears the place.
        const near = Math.min(1, Math.max(0, 1 - left / 0.6));
        me.z = Math.max(me.z, step.z * near);
        if (left > (me.careful ? AT_THE_SPOT : 0.05)) return false;
        me.z = step.z;
        me.face = step.face;
        return true;
      }
    }
  }

  /** From bend to bend through a yard; false when the last of them is behind. */
  private throughTheYard(me: Being, want: number, dt: number, seen: boolean): boolean {
    const bend = me.bends[me.bend];
    me.backs = bend?.back ?? false;
    if (!bend) return false;
    if (!me.careful) {
      if (this.to(me, bend.x, bend.y, want, false, dt, seen, true) < 0.06 + me.length * 0.25) me.bend++;
      return true;
    }
    if (!me.atBend) {
      const next = me.bends[me.bend + 1];
      const goesOn = next && !next.back && !bend.back && bend.face === undefined;
      const on = goesOn ? Math.atan2(next.y - bend.y, next.x - bend.x) : null;
      // A gentle bend is no reason to come to a stand.
      const stands = on === null || Math.abs(turnBetween(me.heading, on)) > SHARP;
      const pace = bend.back ? want * BACKWARDS : want;
      me.atBend = this.to(me, bend.x, bend.y, pace, stands, dt, seen, true) < AT_THE_SPOT;
    } else if (bend.face !== undefined && seen && Math.abs(turnBetween(me.heading, bend.face)) > 0.1)
      standStill(me, bend.face, dt, this);
    else {
      me.atBend = false;
      me.bend++;
    }
    return true;
  }

  /** Comes out of the dark of a door, when nobody stands on the sill; whoever has waited there long enough squeezes out. */
  private stepOut(me: Being, seen: boolean): boolean {
    const door = me.door;
    if (!door) return true;
    if (me.stepTime < 3 && (seen || this.inSight(door.x, door.y))) {
      for (const other of this.beings) {
        if (other === me || other.hidden || other.air) continue;
        if (Math.hypot(other.x - door.x, other.y - door.y) < 0.2) return false;
      }
    }
    me.hidden = false;
    me.x = door.x;
    me.y = door.y;
    // Out into the lane, or from the gate into its own yard.
    me.heading = door.face + (me.leg === Leg.Within && door.yard ? 0 : Math.PI);
    me.speed = 0;
    me.doAct(atRest(me), this.ids);
    me.mix = 0;
    return true;
  }

  /** The town is being opened: whoever is on the way has arrived long ago. */
  private beThere(me: Being, step: Go): boolean {
    me.skips--;
    const { enter } = me;
    const { route } = me;
    const inside = me.leg === Leg.Within || me.leg === Leg.In || me.leg === Leg.Door;
    const ok =
      inside ||
      isKnown(step) ||
      this.ways.joined(step.by ?? me.kind.walker, route.x0, route.y0, route.x1, route.y1);
    this.ways.drop(route);
    if (!ok) return this.givesUp(me);
    if (me.kind.set !== 'boats' && !inside) this.wearIn(me, route.x0, route.y0, route.x1, route.y1);
    me.door = enter;
    me.doorOf = enter ? step.into : null;
    me.enter = null;
    me.hidden = step.hide;
    me.x = step.hide && enter ? enter.x : step.x;
    me.y = step.hide && enter ? enter.y : step.y;
    me.z = step.hide ? 0 : step.z;
    me.face = step.face;
    if (step.hide) me.claimX = -9;
    return true;
  }

  /** People have walked here for years before the player looks: their ways are found and trodden one after another. */
  private readonly toWear: Route[] = [];
  private wearIn(me: Being, x0: number, y0: number, x1: number, y1: number): void {
    if (this.toWear.length > 60 || Math.hypot(x1 - x0, y1 - y0) < 3) return;
    const route = new Route();
    this.toWear.push(route);
    this.ways.ask(route, me.kind.walker, x0, y0, x1, y1);
  }

  /** Along the way that was found, from bend to bend. */
  private along(me: Being, step: Go, want: number, dt: number, seen: boolean): boolean {
    const { route } = me;
    if (route.state === 'none') this.askWay(me, step);
    if (route.state === 'asked') {
      if (seen) this.idle(me, dt);
      return false;
    }
    if (!isKnown(step) && route.rev !== this.ways.revOf(route.by) && !this.ways.holds(route, me.x, me.y)) {
      this.askWay(me, step);
      return false;
    }
    if (route.wet && route.at === 0 && !this.braves(me, step)) {
      return this.givesUp(me);
    }
    if (step.waits?.()) {
      if (seen) this.idle(me, dt);
      else me.speed = 0;
      me.stepTime = Math.max(0, me.stepTime - dt);
      return false;
    }
    const last = route.at >= route.n - 1;
    const enters = me.enter !== null && route.whole;
    const lane = (last && !enters) || step.trodden ? 0 : 1;
    const tx = (route.xs[route.at] ?? me.x) + me.laneX * lane;
    const ty = (route.ys[route.at] ?? me.y) + me.laneY * lane;
    if (!seen) return this.alongUnseen(me, step, want * dt);
    // Down from the deck or the back it was on.
    if (me.z > 0) me.z = Math.max(0, me.z - dt * 0.6);
    const left = walkTowards(me, tx, ty, want, last && !enters, dt, this, false);
    if (!last) {
      if (left < 0.28 + me.speed * 0.35 + me.length * 0.25 || (left < 1.4 && this.cutsTheBend(me)))
        route.at++;
      return false;
    }
    if (!step.insists && me.stuck > HELD_UP) return this.givesUp(me);
    // The small ones can come to a stand nearer to a spot than the large ones.
    const close = Math.min(0.05, me.length * 0.25);
    const near = enters ? 0.3 : Math.max(step.near, close + me.speed * dt);
    if (left > near || (left > 0.06 && this.stillWades(me, step))) return this.tooLong(me, left);
    return this.atTheEnd(me, step);
  }

  /** Whoever goes to a dry spot through water does not stop a step before it, with its feet in the river. */
  private stillWades(me: Being, step: Go): boolean {
    const { land } = this;
    if (me.kind.walker === 'boat' || land.depthAt(me.x, me.y) <= 0) return false;
    return land.depthAt(step.x, step.y) <= 0;
  }

  /** Before rising water one goes home, up, off the map, or down to drink, but does not set out for anything else. */
  private braves(me: Being, step: Go): boolean {
    const { walker, flight } = me.kind;
    if (flight || walker === 'boat' || walker === 'swimmer' || step.by === 'ford') return true;
    if (step.why === 'water' && this.land.depth[this.land.tile(step.x, step.y)] === 0) return true;
    return (
      step.why === 'high' ||
      step.why === 'away' ||
      step.gate !== null ||
      (step.into !== null && step.into.id === me.company.site)
    );
  }

  /** In a crowd nobody insists on the very bend: whoever is held up and has the next stretch free before them takes it. */
  private cutsTheBend(me: Being): boolean {
    if (me.stuck < 0.15 && Math.abs(me.aside) < 0.25) return false;
    const { route } = me;
    const k = route.at + 1;
    return this.ways.line(route.by, me.x, me.y, route.xs[k], route.ys[k], Number.POSITIVE_INFINITY);
  }

  /** Somebody who cannot get to the very spot, because another stands there after all, is content with being near. */
  private tooLong(me: Being, left: number): boolean {
    const { route } = me;
    const fair = 14 + (route.length / Math.max(0.05, me.pace)) * 2.5;
    if (me.stepTime < fair) return false;
    return left < 1 || this.givesUp(me);
  }

  /** The step has failed: it stays where it is, and that is its place now. */
  private givesUp(me: Being): true {
    me.arrived = false;
    me.claimX = me.hidden ? -9 : me.x;
    me.claimY = me.y;
    return true;
  }

  private atTheEnd(me: Being, step: Go): boolean {
    const { route } = me;
    const near = Math.hypot(step.x - me.x, step.y - me.y) <= Math.max(step.near, 0.9);
    if (me.enter && route.whole) {
      me.leg = Leg.Door;
      return false;
    }
    me.arrived = route.whole || (near && !me.enter);
    me.face = me.arrived ? step.face : null;
    // Wherever it has come to is its place now.
    me.claimX = me.x;
    me.claimY = me.y;
    return true;
  }

  private alongUnseen(me: Being, step: Go, far: number): boolean {
    const { route } = me;
    let left = far;
    while (route.at < route.n) {
      const dx = route.xs[route.at] - me.x;
      const dy = route.ys[route.at] - me.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001) me.heading = Math.atan2(dy, dx);
      if (d > left) {
        me.x += (dx / d) * left;
        me.y += (dy / d) * left;
        me.speed = me.pace;
        return false;
      }
      me.x += dx;
      me.y += dy;
      left -= d;
      route.at++;
    }
    me.speed = 0;
    me.z = 0;
    return this.atTheEnd(me, step);
  }

  /** Goes straight towards a point; returns what is left of the way. */
  private to(
    me: Being,
    x: number,
    y: number,
    want: number,
    last: boolean,
    dt: number,
    seen: boolean,
    free: boolean,
  ): number {
    if (seen) {
      const left = walkTowards(me, x, y, want, last, dt, this, free);
      // Doorways are narrow: what cannot be reached in one turn is near enough. Whoever turns on the spot gets there.
      return me.stepTime > 40 && left < 0.4 && !me.careful ? 0 : left;
    }
    const dx = x - me.x;
    const dy = y - me.y;
    const d = Math.hypot(dx, dy);
    const back = me.backs ? -1 : 1;
    if (d > 0.001) me.heading = Math.atan2(dy * back, dx * back);
    me.speed = want;
    if (d <= want * dt) {
      me.x = x;
      me.y = y;
      return 0;
    }
    me.x += (dx / d) * want * dt;
    me.y += (dy / d) * want * dt;
    return d - want * dt;
  }

  // ---------------------------------------------------------------- staying

  private stayOn(me: Being, step: Stay, dt: number, seen: boolean): boolean {
    if (seen) {
      standStill(me, step.face ?? me.face, dt, this);
      if ((me.speed === 0 && Math.abs(me.turning) < 0.5) || step.act === 'under') this.doIt(me, step.act, dt);
    } else {
      me.speed = 0;
      if (!me.hidden) this.lieDownAtOnce(me, step.act);
    }
    if (CALLING.has(step.act)) this.calls(me, step);
    if (me.stepTime >= step.seconds) return true;
    if (me.stepHour > 0 && me.clock.day * 24 + me.clock.hour >= me.stepHour) return true;
    return step.until?.() ?? false;
  }

  /** Does an act on the spot. What is done lying begins with lying down, if its body has an act for that. */
  private doIt(me: Being, wish: string, dt: number): void {
    const act = standing(me, wish);
    // Another stands in the way: up first, and a few steps aside.
    if (me.sidles > 0 && !me.afloat && act !== 'under') {
      if (this.onItsFeet(me, dt, true)) me.doAct('walk', this.ids);
      return;
    }
    if (LYING.has(act) && !LYING.has(me.actName) && me.body?.acts.down) me.doAct('down', this.ids);
    // Whoever is just lying down does so to the end.
    if (me.actName !== act && !(me.actName === 'down' && me.phase < 1)) me.doAct(act, this.ids);
    onTheSpot(me, dt);
  }

  private idle(me: Being, dt: number): void {
    standStill(me, null, dt, this);
    if (me.speed === 0) this.doIt(me, 'stand', dt);
  }

  /** Gets up, if it lies, and in fright at a bound. True when it stands on its feet. */
  private onItsFeet(me: Being, dt: number, seen: boolean): boolean {
    const rises = me.actName === 'up';
    if (me.hidden || !seen || (!rises && !LYING.has(me.actName)) || !me.body?.acts.up) return true;
    if (!rises) {
      me.doAct('up', this.ids);
      return false;
    }
    onTheSpot(me, me.alarm >= Alarm.Flee ? dt * AT_A_BOUND : dt);
    if (me.phase < 1) return false;
    me.doAct('stand', this.ids);
    return true;
  }

  // ---------------------------------------------------------------- following

  private followOn(me: Being, step: Follow, dt: number, seen: boolean): boolean {
    const { whom } = step;
    if (whom.gone || me.stepTime >= step.seconds || step.until?.()) {
      me.arrived = !whom.gone;
      return true;
    }
    if (me.skips > 0) {
      me.skips--;
      me.door = null;
      me.doorOf = null;
      me.hidden = false;
      this.putBeside(me, whom);
      return false;
    }
    if (!this.onItsFeet(me, dt, seen)) return false;
    const { towards } = step;
    const way = towards ? Math.atan2(towards.y - whom.y, towards.x - whom.x) : goesTowards(whom);
    const c = Math.cos(way);
    const s = Math.sin(way);
    const { walker } = me.kind;
    let tx = whom.x - c * step.behind - s * step.side;
    let ty = whom.y - s * step.behind + c * step.side;
    // Where there is a wall at the side of the one before, it keeps in its track.
    if (!this.ways.open(walker, tx, ty)) [tx, ty] = [whom.x, whom.y];
    const d = me.distanceTo(tx, ty);
    const goesOn = whom.speed >= 0.03;
    // In step with the one before: quicker the farther it has fallen behind, slower when it has come before its place.
    const inStep = goesOn && d < IN_STEP;
    const late = inStep ? (tx - me.x) * c + (ty - me.y) * s : Math.max(0, d - 0.08);
    const most = d < 3 ? step.most : Number.POSITIVE_INFINITY;
    const want = Math.min(wantedSpeed(me, 3, 0), most, whom.speed + late * 0.5);
    if (whom.hidden || (!goesOn && d < 0.3) || want < 0.01) {
      if (seen) this.idle(me, dt);
      else me.speed = 0;
      return false;
    }
    if (me.door) {
      if (me.hidden && !this.stepOut(me, seen)) return false;
      const { x, y } = me.door;
      // Out of the door after the one it follows, not before it, to stand in the way there and look round.
      if (whom.doorOf && whom.doorOf === me.doorOf && whom.distanceTo(x, y) >= me.distanceTo(x, y) - 0.1) {
        if (seen) this.idle(me, dt);
        return false;
      }
      // A calf that comes out after its mother trots to her, but not into her heels.
      const trots = whom.door ? me.pace : Math.max(me.pace, Math.min(want, me.pace * 2));
      const room = me.distanceTo(whom.x, whom.y) - (whom.length + me.length) / 2 - 0.03;
      // If she stands right before the gate it squeezes past her.
      const pace = whom.door || whom.speed > 0.03 ? Math.min(trots, whom.speed + room * 0.9) : trots;
      if (pace < 0.01) {
        if (seen) this.idle(me, dt);
        else me.speed = 0;
        return false;
      }
      if (me.leg === Leg.Inner) {
        if (!this.throughTheYard(me, pace, dt, seen)) me.leg = Leg.Sill;
        return false;
      }
      if (this.to(me, me.door.outX, me.door.outY, pace, false, dt, seen, true) < outside(me)) {
        me.door = null;
        me.doorOf = null;
      }
      return false;
    }
    const { route } = me;
    if (d < 8 && this.ways.after(walker, me.x, me.y, tx, ty)) {
      if (route.state !== 'none') this.ways.drop(route);
      // It looks where they are going, not at the spot beside its own feet: that one would turn it this way and that.
      const ahead = inStep ? LOOKS_ON + me.length * 0.6 : 0;
      const on = ahead > 0 && this.ways.open(walker, tx + c * ahead, ty + s * ahead) ? ahead : 0;
      this.to(me, tx + c * on, ty + s * on, want, false, dt, seen, false);
      return false;
    }
    // Asked for once more when the one before is elsewhere by now, or when the end of it is reached. But where it
    // led only as near as one can get, to the bank of a channel, it would lead there again until they move on.
    const moved = route.state === 'ready' ? Math.hypot(route.x1 - tx, route.y1 - ty) : 0;
    const walked = route.state === 'ready' && route.at >= route.n && (route.whole || moved > 0.5);
    if (route.state === 'none' || moved > 2 || walked) this.ways.ask(route, walker, me.x, me.y, tx, ty);
    if (route.state === 'ready' && route.at < route.n) {
      if (this.to(me, route.xs[route.at], route.ys[route.at], want, false, dt, seen, false) < 0.35)
        route.at++;
    } else if (seen) this.idle(me, dt);
    else me.speed = 0;
    return false;
  }

  /** On free ground round somebody, or where they stand. */
  private putBeside(me: Being, whom: Being): void {
    for (let k = 0; k < 8; k++) {
      me.x = whom.x + me.dice.between(-0.6, 0.6);
      me.y = whom.y + me.dice.between(-0.6, 0.6);
      if (this.ways.open(me.kind.walker, me.x, me.y) && !this.taken(me.x, me.y, me.room)) return;
    }
    me.x = whom.x;
    me.y = whom.y;
  }

  // ---------------------------------------------------------------- on somebody's back

  /** Finds its footing on whoever bears it, and is borne along. */
  private rideOn(me: Being, step: Ride, dt: number, seen: boolean): boolean {
    const { whom } = step;
    if (whom.gone || whom.hidden) {
      me.arrived = false;
      return true;
    }
    if (step.walks) return this.onDeck(me, step, dt, seen);
    if (me.stepTime >= step.seconds || step.until?.()) return true;
    me.bearer = whom;
    me.door = null;
    me.doorOf = null;
    me.hidden = false;
    const c = Math.cos(whom.heading);
    const s = Math.sin(whom.heading);
    const { scale } = whom;
    const dx = whom.x + (c * step.ahead - s * step.side) * scale - me.x;
    const dy = whom.y + (s * step.ahead + c * step.side) * scale - me.y;
    const dz = whom.z - whom.sunk + step.height() * scale - me.z;
    // Whoever is not quite there yet gets there with a step or a hop, no quicker than that.
    const far = Math.hypot(dx, dy, dz);
    const most = seen && me.skips === 0 ? (whom.speed + 1) * dt : far;
    const k = far > most ? most / far : 1;
    me.skips = 0;
    me.x += dx * k;
    me.y += dy * k;
    me.z += dz * k;
    me.speed = 0;
    me.turning = 0;
    const turn = turnBetween(me.heading, whom.heading + step.turn);
    const turns = me.kind.turn * dt;
    me.heading += seen ? Math.max(-turns, Math.min(turns, turn * (1 - Math.exp(-dt * 6)))) : turn;
    if (seen) this.doIt(me, step.act, dt);
    else this.lieDownAtOnce(me, step.act);
    return false;
  }

  // ---------------------------------------------------------------- on board

  /** Walks over the deck to its place on a boat, or over her rail to one on the bank, and does there what it is for. */
  private onDeck(me: Being, step: Ride, dt: number, seen: boolean): boolean {
    const { whom, ashore } = step;
    const c = Math.cos(whom.heading);
    const s = Math.sin(whom.heading);
    if (me.bearer !== whom) {
      const [x, y] = [me.x - whom.x, me.y - whom.y];
      me.deckX = x * c + y * s;
      me.deckY = y * c - x * s;
      me.bearer = whom;
      me.door = null;
      me.doorOf = null;
      me.speed = 0;
    }
    me.hidden = step.inside;
    let { ahead, side } = step;
    let faces = whom.heading + step.turn;
    if (ashore) {
      const [dx, dy] = [ashore.x - whom.x, ashore.y - whom.y];
      ahead = dx * c + dy * s;
      side = dy * c - dx * s;
      faces = ashore.face ?? me.heading;
    }
    const x = ahead - me.deckX;
    const y = side - me.deckY;
    const far = Math.hypot(x, y);
    const atOnce = !seen || me.skips > 0;
    // Only on dry land does one walk as fast as ever.
    const own = me.pace * (me.z + me.sunk > 0 ? ON_BOARD : 1);
    const pace = me.afloat ? me.kind.swims : step.pace || own;
    const walks = pace * dt;
    const there = atOnce || far <= walks;
    me.deckX += there ? x : (x / far) * walks;
    me.deckY += there ? y : (y / far) * walks;
    me.x = whom.x + c * me.deckX - s * me.deckY;
    me.y = whom.y + s * me.deckX + c * me.deckY;
    const stood = me.z - me.sunk;
    const rises = this.footing(me, step) - stood;
    const climbs = CLIMBS * dt;
    const stands = stood + (atOnce ? rises : Math.max(-climbs, Math.min(climbs, rises)));
    me.z = Math.max(0, stands);
    me.sunk = Math.max(0, -stands);
    const turn = turnBetween(me.heading, there ? faces : whom.heading + Math.atan2(y, x));
    const turns = me.kind.turn * dt;
    me.heading += atOnce ? turn : Math.max(-turns, Math.min(turns, turn * (1 - Math.exp(-dt * 6))));
    // Whoever lies there lies as the deck does, and gets up straight again.
    const settles = atOnce ? 1 : 1 - Math.exp(-dt * SETTLES);
    const rise = there ? step.rise : 0;
    me.roll += (rise * Math.sin(step.turn) - me.roll) * settles;
    me.pitch += (rise * Math.cos(step.turn) - me.pitch) * settles;
    me.skips = 0;
    me.turning = 0;
    if (!there) {
      // What it does there has not begun yet.
      me.stepTime = 0;
      me.speed = pace;
      gait(me, walks, dt, this.ids);
      return false;
    }
    me.speed = 0;
    if (me.stepTime >= step.seconds || step.until?.()) return true;
    // Whoever only now takes the oar has not pulled yet.
    const was = me.actName === step.act ? me.phase : 1;
    if (seen) this.doIt(me, step.act, dt);
    else this.lieDownAtOnce(me, step.act);
    if (step.beat && me.actName === step.act) {
      me.phase = step.beat();
      if (seen) this.traces.strokes(me, whom, was);
    }
    return false;
  }

  /** How high the feet are of whoever goes over a deck, or between it and the bank: below 0 where he wades or swims. */
  private footing(me: Being, { whom, ashore, height, swims, over }: Ride): number {
    const out = outOf(whom, me.deckX, me.deckY);
    const plank = over?.() ?? null;
    if (plank !== null) {
      me.ashore = out > 0;
      me.afloat = false;
      return plank;
    }
    // Past her rail he steps down at once, and up when he comes near to it.
    me.ashore = out > (ashore ? STEPS.down : STEPS.up);
    const depth = me.ashore ? Math.max(0, this.land.depthAt(me.x, me.y)) : 0;
    me.afloat = swims && me.kind.swims > 0 && floats(me, depth);
    // Whoever is only taken over goes as on a bank that is no deeper than he can stand in.
    if (me.ashore) return -(me.afloat ? sinking(me, depth) : Math.min(me.kind.wades, depth));
    if (ashore) return me.z - me.sunk;
    // The deck goes up and down with her, and a thwart or the roof of a deck house is a step higher.
    const lifts = me.deckX * Math.sin(whom.pitch) - me.deckY * Math.sin(whom.roll);
    return whom.z - whom.sunk + height() + lifts;
  }

  /** A boat goes on as her helm says: driven, carried by the stream, or brought into her berth. */
  private sailOn(me: Being, step: Sail, dt: number, seen: boolean): boolean {
    if (me.stepTime >= step.seconds || step.until?.()) return true;
    const helm = step.helm(me, dt);
    me.underWay = helm.berth === null;
    if (me.skips > 0) putAfloat(me, helm);
    else glide(me, helm, dt);
    me.skips = 0;
    if (seen && !me.hidden) this.traces.wakes(me, helm, dt, this.land);
    if (seen) this.doIt(me, helm.act, dt);
    else this.lieDownAtOnce(me, helm.act);
    return false;
  }

  // ---------------------------------------------------------------- flying

  private flyOnwards(me: Being, step: Fly, dt: number, seen: boolean): boolean {
    if (me.skips > 0) {
      me.skips--;
      me.x = step.x;
      me.y = step.y;
      me.z = step.z;
      me.air = step.through;
      me.hidden = false;
      return true;
    }
    if (seen) {
      // Fine steps: a bird covers a quarter of a tile in a tenth of a second.
      const parts = Math.ceil(dt / 0.05);
      for (let k = 0; k < parts; k++) {
        if (!flyOn(me, step, dt / parts, this.weather, this)) continue;
        if (this.land.depthAt(me.x, me.y) > 0.01)
          this.traces.add('splash', me.x, me.y, 0.25, me.heading, 0.7);
        return true;
      }
      return false;
    }
    if (this.wingUnseen(me, step.x, step.y, step.z, dt)) {
      me.air = step.through;
      if (!me.air) me.speed = 0;
      return true;
    }
    const left = me.distanceTo(step.x, step.y);
    me.z = Math.min(step.high || (me.kind.flight?.height ?? 2), step.z + 0.5 + left * 0.3);
    return false;
  }

  // ---------------------------------------------------------------- leaping

  private spring(me: Being, step: Leap): void {
    me.claimX = step.x;
    me.claimY = step.y;
    step.from = { x: me.x, y: me.y, z: me.z, sunk: me.sunk };
    me.heading = Math.atan2(step.y - me.y, step.x - me.x);
    me.turning = 0;
    me.roll = 0;
    me.doAct(step.act, this.ids);
    if (me.seen && me.skips === 0) this.splashes(me, 0.5);
  }

  private leapOnwards(me: Being, step: Leap, dt: number, seen: boolean): boolean {
    if (me.skips > 0) me.skips--;
    else if (seen) {
      me.mix = Math.max(0, me.mix - dt * 6);
      if (!leapOn(me, step, me.stepTime)) return false;
      this.splashes(me, 0.9);
    } else if (me.stepTime < 1) return false;
    me.x = step.x;
    me.y = step.y;
    me.z = step.z;
    return true;
  }

  /** The water flies up where a body comes out of it or falls into it, and runs away in rings. */
  private splashes(me: Being, strength: number): void {
    if (this.land.depthAt(me.x, me.y) <= 0.01) return;
    const size = me.length * me.size;
    this.traces.add('splash', me.x, me.y, size * 1.9, me.heading, strength);
    this.traces.add('ring', me.x, me.y, size * 2.6, me.heading, strength, 0.12);
  }

  /** Keeps to the air until its time is over. It is still on the wing then: its next step brings it down. */
  private soarOnwards(me: Being, step: Soar, dt: number, seen: boolean): boolean {
    if (me.skips > 0) {
      // The town is being opened: it has been up there for a while.
      me.skips = 0;
      if (Number.isFinite(step.seconds)) me.stepTime = step.seconds * me.dice.roll() * 0.9;
      this.onItsRound(me, step);
      return false;
    }
    if (seen) {
      const parts = Math.ceil(dt / 0.05);
      for (let k = 0; k < parts; k++) soarOn(me, step, dt / parts, this.weather, this);
    } else if (me.distanceTo(step.over?.x ?? step.x, step.over?.y ?? step.y) < step.radius * 2 + 1) {
      this.onItsRound(me, step);
    } else {
      // It is still on its way there.
      this.wingUnseen(me, step.over?.x ?? step.x, step.over?.y ?? step.y, step.z, dt);
    }
    if (step.over?.gone) return true;
    return me.stepTime >= step.seconds || (step.until?.() ?? false);
  }

  /** Where one is on its ring at this moment; whoever comes into sight is met there. */
  private onItsRound(me: Being, step: Soar): void {
    const wing = me.kind.flight;
    const speed = (wing?.speed ?? 1) * (wing?.sails ?? 1);
    const r = step.way === 'hang' ? 0 : roundOf(me, step);
    const side = sideOf(me, step);
    const a = scatter(me.seed, 34) * 6.283 + (r > 0 ? (side * speed * this.seconds) / r : 0);
    me.air = true;
    me.hidden = false;
    me.x = (step.over?.x ?? step.x) + Math.cos(a) * r;
    me.y = (step.over?.y ?? step.y) + Math.sin(a) * r;
    me.z = step.z;
    me.heading = a + (side * Math.PI) / 2;
    me.speed = step.way === 'hang' ? 0 : speed;
  }

  private wingUnseen(me: Being, x: number, y: number, z: number, dt: number): boolean {
    const speed = me.kind.flight?.speed ?? 1;
    const d = me.distanceTo(x, y);
    if (d <= speed * dt) {
      me.x = x;
      me.y = y;
      me.z = z;
      return true;
    }
    me.heading = Math.atan2(y - me.y, x - me.x);
    me.x += Math.cos(me.heading) * speed * dt;
    me.y += Math.sin(me.heading) * speed * dt;
    me.speed = speed;
    return false;
  }

  // ---------------------------------------------------------------- what it feels

  /** About twice a second: hunger and thirst go on, strangers are noticed, rising water is fled from. */
  private feel(me: Being, seen: boolean): void {
    const passed = me.sinceLook;
    me.sinceLook = 0;
    const walks = goes(me);
    const shaded = me.hidden || me.sunk > 0.03 || me.step?.why === 'shade';
    // The hours are those of its own day; while it walks they go slowly.
    me.needs.pass((passed / 10) * (walks ? 0.3 : 1), me.actName, this.heatFor(me), walks ? 0.6 : 0, shaded);
    if (me.hidden || me.air || me.leaving || me.skips > 0) return;
    // Another has come to stand or to lie where it had laid its head: it lifts it.
    if (me.actName === 'sleep' && me.step?.do === 'stay' && !this.canSleep(me)) {
      me.step = headUp(me.step);
      me.why = me.step.why;
    }
    const { scares } = me.kind;
    if (scares >= STRANGE) this.unrest.note(me.x, me.y, passed * scares);
    if (me.calmIn > 0) me.calmIn -= passed;
    else me.alarm = Alarm.None;
    if (me.calmIn <= 0 && this.waterComes(me)) return;
    if (seen && me.kind.shy[0] > 0) this.beware(me, passed);
  }

  /** Water is on its way to where it only stands about: it goes up in time. */
  private waterComes(me: Being): boolean {
    // A goose floats: rising water is nothing to it.
    if (atHomeOnWater(me.kind) || me.kind.walker === 'boat') return false;
    const { step, kind } = me;
    const stands = step?.do === 'stay' || (step?.do === 'follow' && me.speed < 0.02);
    if (!stands || me.door || me.z > 0) return false;
    if (kind.flight) return this.wetSeat(me);
    const { land } = this;
    const i = land.tile(me.x, me.y);
    // What is still to come counts while the river rises: whoever stands at its edge in the dry months only drinks.
    const deep = land.depthAt(me.x, me.y) > kind.wades * 1.3 + 0.01;
    if (i < 0 || !(deep || (this.flood && land.soon[i] >= WET_SOON))) return false;
    me.calmIn = 6;
    const up = this.places.near('high', me.x, me.y, me.dice, {
      reach: 24,
      by: me.kind.walker,
      room: me.room,
      roam: 0.15,
    });
    const home = me.company.building;
    if (!up && !home) {
      if (!deep || kind.set === 'people') return false;
      // Cut off on the last dry hand's breadth, a hare swims for it, and is not seen again this year.
      this.dismiss(me);
      return true;
    }
    // Whatever it was about there is over.
    this.thinkAgain(me);
    // Without high ground in reach there is the roof of the house.
    me.rows.push({ row: up ? goUp(up) : goHome(home as Building), step: null });
    return true;
  }

  /** A bird that stands too deep looks for another seat. */
  private wetSeat(me: Being): boolean {
    if (this.land.depthAt(me.x, me.y) < me.kind.wades + 0.02) return false;
    me.calmIn = 3;
    this.thinkAgain(me);
    return true;
  }

  private readonly near: Being[] = [];

  /** Looks round for whoever is strange to it. With each who goes by and does nothing it minds the next a little less. */
  private beware(me: Being, passed: number): void {
    const { company } = me;
    const { shy, wary } = me.kind;
    const used = wary ? 0 : company.used;
    const n = this.crowd.around(me.x, me.y, shy[0] * 1.7, this.near, MANY, frightens);
    let worst: number = Alarm.None;
    let by: Being | null = null;
    let about = 0;
    for (let k = 0; k < n; k++) {
      const other = this.near[k];
      const { scares, awes } = other.kind;
      // Whoever is much smaller than itself, or hangs high in the air, frightens nobody.
      if (me.length > awes || other.company === company) continue;
      if (other.kind === me.kind || other.z > 2) continue;
      if (scares >= STRANGE) about++;
      const at = nearestOf(other, me.x, me.y);
      const far = me.distanceTo(at.x, at.y);
      const alarm = alarmAt(shy, far / scares, me.temper.bold, used, comingOf(other, me, at, far));
      if (alarm <= worst) continue;
      worst = alarm;
      by = other;
    }
    company.used += ((1 - company.used) * 0.7 * about * passed) / (GETS_USED * company.members.length);
    if (!by || worst <= me.alarm) return;
    this.frighten(me, by, worst);
  }

  /** Tells somebody that another has come too near; companies call it too, to pass an alarm on. */
  frighten(me: Being, by: Being, alarm: number): void {
    if (me.air || me.hidden || me.leaving || me.gone || alarm <= me.alarm) return;
    me.alarm = alarm;
    me.calmIn = alarm === Alarm.Look ? 4 : 7;
    const row = me.company.startled(me, by, alarm) ?? this.usualAnswer(me, by, alarm);
    if (row === 'calm') return;
    if (row === 'again') this.thinkAgain(me);
    else if (row) this.interrupt(me, row, true);
  }

  /** One lets itself fall on a place out of the air: whoever is there and no larger than itself goes up, or to its hole. */
  fallsOn(by: Being, x: number, y: number): void {
    const prey = (other: Being): boolean =>
      other.length <= by.length * 1.1 && other.kind.shy[2] > 0 && other.company !== by.company;
    const n = this.crowd.around(x, y, SHADOW, this.near, MANY, prey);
    for (const me of this.near.slice(0, n)) this.frighten(me, by, Alarm.Flee);
  }

  private usualAnswer(me: Being, by: Being, alarm: number): Row | null {
    // Whoever is on the way anyhow goes on.
    if (alarm === Alarm.Look) return me.step?.do === 'stay' ? lookUp(me) : null;
    const flees = alarm === Alarm.Flee;
    const spot = this.awayFrom(me, by, flees ? 4 : 1.1);
    return spot ? stepAside(me, spot, flees) : null;
  }

  /** Whom somebody who runs from one keeps off: from that one first, and from all others near who would frighten it. */
  private dangersFor(me: Being, by: Being, far: number): Danger[] {
    const { kind } = me;
    const { x, y } = nearestOf(by, me.x, me.y);
    const dangers: Danger[] = [{ x, y, keeps: Math.min(KEEPS_OFF, me.distanceTo(x, y) * 0.85) }];
    const n = this.crowd.around(me.x, me.y, far * 1.5, this.others, MANY, frightens);
    for (const other of this.others.slice(0, n)) {
      if (other === by || other.company === me.company || other.kind === kind) continue;
      if (me.length > other.kind.awes) continue;
      const at = nearestOf(other, me.x, me.y);
      const near = me.distanceTo(at.x, at.y) * 0.85;
      const keeps = Math.min(1, kind.shy[2] * other.kind.scares, near);
      if (keeps > 0.1) dangers.push({ x: at.x, y: at.y, keeps });
    }
    return dangers;
  }
  private readonly others: Being[] = [];

  /**
   * A free spot on the side turned away from another, about so far off, and the way there. Where walls stand on that
   * side it leads round the corner; past the other only out of a dead end, and into the water only when nothing
   * else is left. Whoever has a hole bends towards it, as far as the other leaves room.
   */
  awayFrom(me: Being, by: Being, far: number, hole: Point | null = null): Place | null {
    const { ways, land } = this;
    const dangers = this.dangersFor(me, by, far);
    const { dice, kind } = me;
    const { walker } = kind;
    const swims = atHomeOnWater(kind);
    let away = Math.atan2(me.y - dangers[0].y, me.x - dangers[0].x);
    if (hole) {
      const turn = turnBetween(away, Math.atan2(hole.y - me.y, hole.x - me.x));
      away += Math.max(-HOMEWARD, Math.min(HOMEWARD, turn));
    }
    const somewhere = (wide: number): Point => {
      const a = away + (dice.roll() - 0.5) * wide;
      const r = far * (0.7 + 0.6 * dice.roll());
      return { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r };
    };
    const good = (x: number, y: number, most: number): boolean => {
      const cost = ways.cost(walker, x, y);
      return cost > 0 && cost < most && !this.taken(x, y, me.room);
    };
    const dry = (x: number, y: number): boolean => swims || land.depthAt(x, y) <= 0;
    // Straight on, at the most at a right angle to whoever comes.
    for (let k = 0; k < 8; k++) {
      const at = somewhere(0.8 + k * 0.33);
      if (good(at.x, at.y, 60) && dry(at.x, at.y) && ways.past(walker, me, at, dangers))
        return { ...at, way: [at] };
    }
    const way = ways.out(walker, me, dangers, far * 1.5, (x, y) => good(x, y, 80) && dry(x, y));
    if (way) return { ...way[way.length - 1], way };
    for (let k = 0; k < 6; k++) {
      const at = somewhere(3 + k * 0.5);
      if (good(at.x, at.y, 60) && (k > 3 || dry(at.x, at.y))) return at;
    }
    return null;
  }

  /** Wears the ways of the years before, a few at each look. Called by the Life after everybody has lived on. */
  wearWays(): void {
    for (let k = this.toWear.length - 1; k >= 0; k--) {
      const route = this.toWear[k];
      if (route.state === 'asked') continue;
      this.toWear.splice(k, 1);
      let { x0: x, y0: y } = route;
      for (let i = 0; i < route.n; i++) {
        this.footfall.wear(x, y, route.xs[i], route.ys[i], 60);
        x = route.xs[i];
        y = route.ys[i];
      }
    }
  }
}

/** Tiles that somebody who flees keeps from the one it flees from, if it was as far as that when it set out. */
const KEEPS_OFF = 2;

/** So far, in radians, whoever flees turns from straight away towards its hole. */
const HOMEWARD = 1;

/** So many times as fast as at leisure it is on its feet when it has to flee. */
const AT_A_BOUND = 3;

/** Tiles round the place on which a falcon falls where everything small has seen it come [guess]. */
const SHADOW = 2.4;

/** Whether anybody at all is afraid of such a one; and the most of them that one takes in at a look. */
const frightens = (other: Being): boolean => other.kind.scares > 0;
const MANY = 500;

/** How somebody comes, seen by one so far off. */
function comingOf(other: Being, me: Being, at: { x: number; y: number }, far: number): Coming {
  const { speed, step } = other;
  const towards =
    speed < 0.02 || far < 0.01
      ? 0
      : (Math.cos(other.heading) * (me.x - at.x) + Math.sin(other.heading) * (me.y - at.y)) / far;
  return { speed, busy: step?.do === 'stay' || (step?.do === 'sail' && !other.underWay), towards };
}

const sameDoor = (a: Door, b: Door): boolean => a.x === b.x && a.y === b.y;

const STRAIGHT_ON: readonly Stand[] = [];
/** So near to a bed, or to a stand on the way there, it has come to it where the whole of it needs its room. */
const AT_THE_SPOT = 0.02;
/** Backwards it goes at so much of its pace. */
const BACKWARDS = 0.6;

/** Without a look at the floor: by these bends, or straight to where it wants to be. */
function straightOn(me: Being, by: readonly Stand[] = STRAIGHT_ON): void {
  me.bends = by;
  me.bend = 0;
  me.careful = false;
  me.atBend = false;
  me.backs = false;
}

/** Lays its way through a yard: one on which the whole of a beast has room, or else one for its middle. */
function lay(me: Being, { yard }: Door, to: Point, whole: () => readonly Stand[] | null): void {
  straightOn(me);
  if (!yard) return;
  const stands = me.kind.set === 'beasts' && !me.kind.flight ? whole() : null;
  me.careful = stands !== null;
  me.bends = stands ?? across(yard, me, to);
}

const stanceOf = ({ x, y, heading }: Being): Stance => ({ x, y, face: heading });

const about = (me: Being, door: Door, to: Go): void =>
  lay(me, door, to, () => (door.yard ? acrossTheYard(door.yard, me, stanceOf(me), to, door) : null));
const into = (me: Being, door: Door, to: Go): void =>
  lay(me, door, to, () => (door.yard ? intoTheYard(door.yard, me, door, to) : null));
const out = (me: Being, door: Door): void =>
  lay(me, door, door, () => (door.yard ? outOfTheYard(door.yard, me, stanceOf(me), door) : null));

/**
 * With which leg somebody sets out: from deep in a yard round what stands there to the gate, or by the point before
 * the gate; from a sill straight out.
 */
function firstLeg(me: Being): number {
  const { door } = me;
  straightOn(me);
  if (!door) return Leg.Way;
  // Whoever has come to a halt just outside is not sent in again.
  if (isBefore(me, door)) return Leg.Sill;
  const { inner } = door;
  if (inner) {
    const deep = me.distanceTo(door.x, door.y) > Math.hypot(inner.x - door.x, inner.y - door.y);
    if (deep) straightOn(me, [beforeTheGate(me, door, inner)]);
  } else if (!me.hidden) out(me, door);
  return me.bends.length > 0 ? Leg.Inner : Leg.Sill;
}

/** Whether somebody is still before a gate, or once more. A yard may reach round both sides of its gate. */
const isBefore = ({ x, y }: Being, door: Door): boolean =>
  (x - door.x) * Math.cos(door.face) + (y - door.y) * Math.sin(door.face) < 0 &&
  !door.yard?.floor.floored(x - door.yard.x, y - door.yard.y);

const MIDDLE = { x: 0, y: 0 };

/** Where a small one goes through a wide gate, against its middle: there is room for two of them side by side. */
function inTheGate(me: Being, door: Door | null): { x: number; y: number } {
  const side = door?.wide ? sideIn(door.wide, me) * door.wide * 0.24 : 0;
  return door && side !== 0 ? { x: -Math.sin(door.face) * side, y: Math.cos(door.face) * side } : MIDDLE;
}

/** The point inside a pen before its gate, on the side on which one goes through. */
function beforeTheGate(me: Being, door: Door, inner: Point): Point {
  const { x, y } = inTheGate(me, door);
  return { x: inner.x + x, y: inner.y + y };
}

/** Whether somebody is on the way: then their clock goes slowly. */
function goes(me: Being): boolean {
  const { step } = me;
  if (step?.do === 'ride') return goes(step.whom);
  if (step?.do === 'sail') return me.underWay;
  if (step === null || step.do === 'stay' || step.do === 'soar' || me.hidden) return false;
  return me.speed > 0.01 || me.air || step.do === 'go';
}

/** The nearest that two come to one another, whichever of them ends in the other. */
const bothWays = (a: Lying, b: Lying): number => Math.min(gapBetween(a, b), gapBetween(b, a));

/** A trodden way that somebody has seen itself: it keeps to it, also where the count of tiles knows of none. */
const isKnown = (step: Go): boolean => step.trodden && step.way !== null;

/** The head that a sleeper has laid back, or the whole of it on its side; nothing of whoever is awake. */
const sprawlOf = (b: Being): Lying | null => (b.actName === 'sleep' ? b.sprawl() : null);

/** To lie awake instead of sleeping, for whoever has no room to lay its head back. */
const headUp = (step: Stay): Stay => ({ ...step, act: 'lie', why: step.why === 'sleep' ? 'lie' : step.why });

/** Whoever is still on the wing does nothing on the spot: it goes round over the place until that time is over. */
function aloft(me: Being, step: Stay): Soar {
  const { why, until, seconds } = step;
  const over = { x: me.x, y: me.y, z: Math.max(1.2, me.z) };
  return soar(over, Math.min(seconds, 12), why, { radius: 1.6, until: until ?? undefined });
}

function* lookUp(me: Being): Row {
  yield stay('alert', me.dice.between(1.2, 3), 'alert');
}

function* stepAside(me: Being, to: Place, flees: boolean): Row {
  yield go(to, 'aside', { pace: flees ? 4 : 1.2, near: 0.15 });
  me.gotAway();
  yield stay('alert', flees ? 3 : 1.5, 'alert');
}

function* goHome(home: Building): Row {
  yield goInto(home, 'home', 1.2);
}

function* goUp(to: { x: number; y: number }): Row {
  yield go(to, 'high', { pace: 1.2, near: 0.2 });
}
