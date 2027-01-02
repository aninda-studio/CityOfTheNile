// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living town: people, beasts and boats with homes, days and habits, worked out from the state of the
// game and never changing it. See docs/design/notes/living-town.md, animals.md and, for those who write
// companies, life-engine.md. This file makes the figures of the engine (town.ts) into what the scene draws.
import type { SetName } from '../art/live-types';
import type { GameState, SimContext } from '../core/types';
import type { Being } from './being';
import { COMPANIES } from './companies';
import type { CompanyKind } from './company';
import { Ids, NO_ACT } from './ids';
import type { Laid } from './laid';
import { type FabricOf, Town } from './town';
import type { BeingCard, BodyRef, Call, Crowd, Ear, Figure, Life, LifeView, Trace, Weather } from './types';
import { Voices } from './voices';

export type { BeingCard, Call, Crowd, Ear, Figure, Life, LifeView, Trace, Weather, Words } from './types';
export { gust, wind } from './weather';

/** Most figures at a time by what the player chose or the device can draw (living-town.md, decision 9). */
const MOST: Readonly<Record<Crowd, number>> = { all: 600, fewer: 350, few: 150, none: 0 };
/** Things that lie about are small and plain: so many of them take the place of one of the living. */
const THINGS = 4;
/** Whoever is smaller than this on the screen is left out, in device pixels. */
const LEAST_PX = 1.6;
/** Pictures count heights upwards by this share. */
const RISE = 0.78;
/** Of two that are under one's finger the one is meant whose middle is nearer: so much each tile counts. */
const NEARER = 0.05;
/** A hull is no broader than that share of its length, whatever its oars reach; so much of the length its sail takes up, at such shares of the mast. */
const BEAM = 0.34;
const CANVAS = 0.2;
const SAIL = [0.35, 0.7, 1] as const;
/** Of what is rooted in the ground nothing is seen below so many tiles over it. */
const IN_THE_EARTH = 0.003;
/** Classes of rank by which a crowd that is too large is thinned out, always the same people first. */
const RANKS = 64;
/** Beasts and birds are never more than this share of them, so that no flock crowds out the town: 220 of 600. */
const BEASTS = 0.367;

/** Whether a picture with so many figures may hold fewer once the crowd is this one. */
export const thins = (crowd: Crowd, figures: number): boolean => figures > MOST[crowd] * BEASTS;

const SILENCE: readonly Call[] = [];
const NOBODY: BodyRef = { set: 'people', name: '', slot: 0, rig: '', bones: 0, acts: {}, box: [0, 0, 0] };

/** What is the same in everything that only lies there. */
const AT_REST = {
  ...{ load: null, tool: null, roll: 0 },
  ...{ phase: 0, fromPhase: 0, mix: 0, pied: 0, mirrored: false, who: 0 },
} as const satisfies Partial<Figure>;

export interface LifeParts {
  ids?: Ids;
  companies?: readonly CompanyKind[];
  /** The town's fabric (fabric.ts), so that nobody walks through what the scene draws there. The same pieces, please. */
  fabric?: FabricOf;
  /** The hour at which it is for everybody when the town is opened. Not given: each company at an hour of its own. */
  hour?: number;
}

/** The living town, with the engine behind it open to look at: for the diary, for tests and for the scene's clock. */
export class TownLife implements Life {
  readonly figures: Figure[] = [];
  count = 0;
  /** How many of them are alive; the others only lie there. */
  private alive = 0;
  crowd: Crowd = 'all';
  drawable: (set: SetName) => boolean = () => true;
  /** What `drawable` said at the last look. */
  private readonly drawn: Record<SetName, boolean> = {
    people: true,
    beasts: true,
    boats: true,
    things: true,
  };
  readonly town: Town;
  /** Those who are drawn, in the order of `figures`. */
  private readonly shown: Being[] = [];
  private readonly lying: Laid[] = [];
  private readonly voices = new Voices();
  private readonly people = new Int32Array(RANKS);
  private readonly beasts = new Int32Array(RANKS);

  constructor(parts: LifeParts = {}) {
    const { ids = new Ids(), companies = COMPANIES, fabric = null, hour = null } = parts;
    this.town = new Town(ids, companies, fabric, hour);
  }

  get traces(): readonly Trace[] {
    return this.town.traces.list;
  }

  get traceCount(): number {
    return this.crowd === 'none' ? 0 : this.town.traces.count;
  }

  get weather(): Weather {
    return this.town.weather;
  }

  get footfall(): { cells: Uint8Array; rev: number } {
    return this.town.footfall;
  }

  /** The town's own time in seconds: the moment for which `wind(x, y, seconds)` is to be asked. */
  get seconds(): number {
    return this.town.seconds;
  }

  update(state: GameState, ctx: SimContext, view: LifeView, seconds: number): void {
    const { town } = this;
    if (this.crowd === 'none') {
      // Nobody lives, but the weather goes on for the plants and the smoke.
      if (town.beings.length > 0) town.reset();
      town.weatherOnly(state, ctx, view, seconds);
      this.count = 0;
      this.alive = 0;
      return;
    }
    town.update(state, ctx, view, seconds);
    town.wearWays();
    this.gather(view);
  }

  private gather(view: LifeView): void {
    const { shown, people, beasts, town, drawn } = this;
    for (const set of Object.keys(drawn) as SetName[]) drawn[set] = this.drawable(set);
    let n = 0;
    people.fill(0);
    beasts.fill(0);
    const { beings } = town;
    for (let k = 0; k < beings.length; k++) {
      const me = beings[k];
      if (!me.body || !drawn[me.body.set] || !town.isSeen(me)) continue;
      if (me.length * view.tile < LEAST_PX) continue;
      // Nothing is seen of whoever has gone under the brown water.
      if (me.sunk > me.body.box[2] * me.scale) continue;
      shown[n++] = me;
      (me.body.set === 'beasts' ? beasts : people)[rankOf(me)]++;
    }
    const lying = this.lyingInSight(view);
    const most = MOST[this.crowd] - Math.ceil(lying.length / THINGS);
    const [lastBeast, kept] = thinned(beasts, Math.min(most, Math.round(MOST[this.crowd] * BEASTS)));
    const [last] = thinned(people, most - kept);
    let count = 0;
    for (let k = 0; k < n; k++) {
      const me = shown[k];
      if (rankOf(me) >= (me.body?.set === 'beasts' ? lastBeast : last)) continue;
      shown[count] = me;
      this.write(count++, me);
    }
    this.alive = count;
    for (const thing of lying) this.writeThing(count++, thing);
    this.count = count;
  }

  /** The things without life that are drawn: those near enough to be more than a dot. */
  private lyingInSight(view: LifeView): readonly Laid[] {
    const { lying, town, drawn } = this;
    lying.length = 0;
    const see = (things: readonly Laid[]): void => {
      for (let k = 0; k < things.length; k++) {
        const thing = things[k];
        const { body, moves } = thing;
        if (!drawn[body.set] || body.box[0] * view.tile < LEAST_PX) continue;
        if (moves && !moves(thing)) continue;
        if (town.inSight(thing.x, thing.y, 0)) lying.push(thing);
      }
    };
    see(town.laid);
    for (const { laid } of town.companies) if (laid.length > 0) see(laid);
    return lying;
  }

  private writeThing(k: number, thing: Laid): void {
    const f = this.figures[k] ?? newFigure();
    this.figures[k] = f;
    const { body, act, x, y, z, sunk, heading, pitch, roll, size, colours, seed } = thing;
    // The earth hides the foot of a stake as corn hides the legs of whoever stands in it.
    const corn = thing.rooted ? IN_THE_EARTH : 0;
    // The same figure may have been somebody in the picture before.
    Object.assign(f, AT_REST, { body, act, from: act, x, y, z, sunk, corn, heading, pitch, roll, size });
    Object.assign(f, { colours, seed });
  }

  private write(k: number, me: Being): void {
    const f = this.figures[k] ?? newFigure();
    this.figures[k] = f;
    f.body = me.body ?? NOBODY;
    f.load = me.load ?? me.horns;
    f.tool = me.tool;
    f.x = me.x;
    f.y = me.y;
    f.z = me.z;
    f.heading = me.heading;
    f.pitch = me.pitch;
    f.roll = me.roll;
    f.size = me.scale;
    f.act = me.act;
    f.phase = me.phase;
    f.from = me.from;
    f.fromPhase = me.fromPhase;
    f.mix = me.mix;
    f.colours = me.colours;
    f.pied = me.pied;
    f.seed = me.seed;
    f.mirrored = me.mirrored;
    f.sunk = me.sunk;
    f.corn = me.corn;
    f.who = me.who;
  }

  at(x: number, y: number, reach: number): number {
    let nearest = reach;
    let who = 0;
    for (let k = 0; k < this.alive; k++) {
      const f = this.figures[k];
      const d = f.body.set === 'boats' ? fromBoat(f, x, y) : fromBody(f, x, y);
      if (d >= nearest) continue;
      nearest = d;
      who = f.who;
    }
    return who;
  }

  where(who: number): { x: number; y: number; z: number } | null {
    const me = this.town.being(who);
    return me && !me.hidden && !me.gone ? { x: me.x, y: me.y, z: me.z } : null;
  }

  describe(who: number): BeingCard | null {
    const me = this.town.being(who);
    if (!me || !this.isDrawn(me)) return null;
    const { kind } = me;
    return {
      who,
      set: kind.set,
      kind: kind.name,
      title: { key: `life.kind.${kind.name}` },
      lines: [],
      why: me.why,
      act: seenAt(me),
      ...me.company.card(me),
    };
  }

  hear(seconds: number, ear: Ear): readonly Call[] {
    if (this.crowd === 'none') return SILENCE;
    const { callers } = this.town;
    let n = 0;
    for (const me of callers) if (this.isDrawn(me)) callers[n++] = me;
    callers.length = n;
    return this.voices.hear(this.town, this.shown, this.alive, seconds, ear);
  }

  private isDrawn(me: Being): boolean {
    return !me.body || this.drawn[me.body.set];
  }

  reset(): void {
    this.town.reset();
    this.voices.reset();
    this.count = 0;
    this.alive = 0;
  }
}

/** The same is said of whoever does a thing on the left of a boat, or with another sort of oar. */
const SAID: Readonly<Record<string, string>> = {
  'steer-left': 'steer',
  helm: 'steer',
  helms: 'steer',
  'paddle-left': 'paddle',
};

/**
 * The act that somebody is about, also while they still sit down to it; `going` on the way to somewhere else, which
 * is not said of one that feeds as it goes.
 */
function seenAt(me: Being): string {
  const { step } = me;
  if (step?.do === 'go' && step.gait === 'forage') return 'forage';
  if (me.underWay) return 'going';
  const act = step && 'act' in step ? step.act : me.actName;
  return SAID[act] ?? act;
}

function newFigure(): Figure {
  return {
    body: NOBODY,
    load: null,
    tool: null,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    size: 1,
    act: NO_ACT,
    phase: 0,
    from: NO_ACT,
    fromPhase: 0,
    mix: 0,
    colours: [0, 0, 0, 0],
    pied: 0,
    seed: 0,
    mirrored: false,
    sunk: 0,
    corn: 0,
    who: 0,
  };
}

export function createLife(parts: LifeParts = {}): TownLife {
  return new TownLife(parts);
}

/** Tiles between a point of the screen and somebody. One taps the middle of a body, or anywhere from its feet to its head. */
function fromBody(f: Figure, x: number, y: number): number {
  const foot = f.y - RISE * f.z;
  const head = foot - RISE * f.body.box[2] * f.size;
  const dy = y > foot ? y - foot : y < head ? head - y : 0;
  const half = f.body.box[0] * f.size * 0.5 * Math.abs(Math.cos(f.heading));
  const dx = Math.max(0, Math.abs(x - f.x) - half);
  return Math.hypot(dx, dy) + NEARER * Math.hypot(x - f.x, y - (foot + head) / 2);
}

/** The same for a boat: one taps her hull anywhere, or her sail. Whoever stands on her is nearer where he is tapped himself. */
function fromBoat(f: Figure, x: number, y: number): number {
  const c = Math.cos(f.heading);
  const s = Math.sin(f.heading);
  const over = (length: number, breadth: number, high: number): number => {
    const dx = x - f.x;
    const dy = y - f.y + RISE * high * f.size;
    const along = Math.max(0, Math.abs(dx * c + dy * s) - (length / 2) * f.size);
    const across = Math.max(0, Math.abs(dy * c - dx * s) - (breadth / 2) * f.size);
    return Math.hypot(along, across);
  };
  const [length, breadth, high] = f.body.box;
  const beam = Math.min(breadth, length * BEAM);
  let least = Math.min(over(length, beam, 0), over(length, beam, high));
  if (f.load) {
    const [, yard, top] = f.load.box;
    for (const share of SAIL) least = Math.min(least, over(length * CANVAS, yard, top * share));
  }
  return least + NEARER * Math.hypot(x - f.x, y - f.y);
}

/** The class of somebody; whoever rides on another's back is seen when that one is. Of the few boats and their crews none is left out. */
function rankOf(me: Being): number {
  const { step } = me;
  const whom = step?.do === 'ride' ? step.whom : me;
  return whom.kind.set === 'boats' ? 0 : Math.floor(whom.rank * RANKS);
}

/** The first class that is left out when there may be only so many, and how many are left. */
function thinned(ranks: Int32Array, most: number): readonly [last: number, kept: number] {
  let kept = 0;
  let last = 0;
  while (last < RANKS && kept + ranks[last] <= most) kept += ranks[last++];
  return [last, kept];
}
