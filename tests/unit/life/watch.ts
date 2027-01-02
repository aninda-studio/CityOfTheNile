// SPDX-License-Identifier: GPL-3.0-or-later
//
// Watches a living town: writes down in words what somebody does, and looks at everybody for things that
// cannot be (somebody in a wall, a sliding foot, two in one place). scripts/dev/life-diary.mjs prints what it
// finds, and the tests ask that it finds next to nothing.
import { stepDay } from '../../../src/core/sim';
import type { TownLife } from '../../../src/life';
import { type Being, Leg } from '../../../src/life/being';
import { behindTheHead, gapBetween } from '../../../src/life/crowd';
import { G } from '../../../src/life/land';
import type { Go, Step } from '../../../src/life/steps';
import { atHomeOnWater, ON_THE_WATER, turnBetween } from '../../../src/life/walk';
import { lifeOf, openTown, type TestTown, type TownName, wholeMap } from './towns';

// ---------------------------------------------------------------- the diary

const GROUND = [
  'a building',
  'deep water',
  'the shallows',
  'the marsh',
  'the grass',
  'bare ground',
  'a sown field',
  'a green field',
  'the ripe corn',
  'the stubble',
  'the sand',
  'the rocks',
  'the road',
  'the dike',
  'a dry canal',
  'the trees',
];

/** The words of the diary for what a step is about. */
const ABOUT: Readonly<Record<string, string>> = {
  home: 'home',
  water: 'to the water',
  waterHome: 'home with the water',
  work: 'to work',
  build: 'to the building site',
  field: 'to the fields',
  shade: 'into the shade',
  graze: 'to the grazing',
  high: 'to high ground',
  roost: 'to roost',
  fly: 'to other ground',
  pen: 'into the pen',
  aside: 'aside',
  doorstep: 'before the door',
  away: 'away for good',
};

export function placeName(life: TownLife, me: Being): string {
  const { town } = life;
  if (me.doorOf) return `${me.hidden ? 'in' : 'at'} the ${me.doorOf.type}`;
  const g = GROUND[town.land.groundAt(me.x, me.y)] ?? 'somewhere';
  return `on ${g}`;
}

function sentence(life: TownLife, me: Being, step: Step): string {
  if (step.do === 'stay') {
    const about = step.why === step.act ? '' : ` (${step.why})`;
    return `${step.act}${about}, ${placeName(life, me)}`;
  }
  if (step.do === 'follow') return `goes after the ${step.whom.role} (${step.why})`;
  if (step.do === 'ride') return `${step.act} on the ${step.whom.role} (${step.why})`;
  if (step.do === 'sail') return `is under way or at her berth (${step.why})`;
  if (step.do === 'soar') {
    const how = { round: 'circles', dart: 'darts about', hang: 'hangs in the air' }[step.way];
    return `${how} ${step.z.toFixed(1)} tiles high (${step.why}), over ${placeName(life, me).slice(3)}`;
  }
  const far = Math.hypot(step.x - me.x, step.y - me.y);
  if (step.do === 'leap') return `leaps ${far.toFixed(2)} tiles (${step.why}), ${placeName(life, me)}`;
  const how = step.do === 'fly' ? 'flies' : step.pace > 1.8 ? 'runs' : 'goes';
  return `${how} ${ABOUT[step.why] ?? `to ${step.why}`}, ${far.toFixed(far < 3 ? 1 : 0)} tiles`;
}

/** Writes down every step of one being. */
export class Diary {
  readonly lines: string[] = [];
  private last = '';
  private from: { x: number; y: number; at: number } = { x: 0, y: 0, at: 0 };

  constructor(
    private readonly life: TownLife,
    private readonly who: number,
  ) {}

  note(me: Being, step: Step, ended: boolean): void {
    if (me.who !== this.who) return;
    const { town } = this.life;
    if (ended) {
      if (step.do === 'stay') return;
      const took = town.seconds - this.from.at;
      const straight = Math.hypot(me.x - this.from.x, me.y - this.from.y);
      const round = me.route.length > straight * 1.5 + 1 ? ` by a way of ${me.route.length.toFixed(0)}` : '';
      const line = this.lines[this.lines.length - 1];
      if (line === undefined) return;
      this.lines[this.lines.length - 1] =
        `${line}; ${me.arrived ? 'there' : 'NOT there'} after ${took.toFixed(0)} s${round}, ${placeName(this.life, me)}`;
      return;
    }
    this.from = { x: me.x, y: me.y, at: town.seconds };
    const text = sentence(this.life, me, step);
    if (text === this.last) return;
    this.last = text;
    this.lines.push(
      `${String(Math.round(town.seconds)).padStart(4)} s  day ${me.clock.day} ${me.clock.text}  ${text}`,
    );
  }
}

// ---------------------------------------------------------------- what cannot be

export type Absurdity =
  | 'in a wall'
  | 'off the floor'
  | 'in deep water'
  | 'far from the water'
  | 'standing in another'
  | 'walking through another'
  | 'sliding'
  | 'jumping'
  | 'spinning'
  | 'out of nothing'
  | 'waiting for ever'
  | 'waiting for a way'
  | 'to and fro'
  | 'no steps';

/**
 * So many tiles from any water nobody of the river has business, whatever it is about. Hippos graze as far from it
 * as src/life/beasts/river.ts sends them, and that only from dusk till dawn.
 */
const FROM_THE_WATER: Readonly<Record<string, number>> = {
  hippo: 18,
  hippocalf: 6,
  crocodile: 5,
  turtle: 5,
  monitor: 10,
  mullet: 1,
};

/** Tiles to the nearest water, or `most` when there is none within that. */
function toTheWater(town: TownLife['town'], x: number, y: number, most: number): number {
  for (let r = 0; r < most; r += 0.5)
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      if (town.land.depthAt(x + Math.cos(a) * r, y + Math.sin(a) * r) > 0) return r;
    }
  return most;
}

interface Watched {
  x: number;
  y: number;
  heading: number;
  phase: number;
  act: string;
  under: boolean;
  hidden: boolean;
  seen: boolean;
  inside: boolean;
  step: Step | null;
  /** Seconds that each lasting oddity has gone on. */
  still: number;
  wall: number;
  off: number;
  deep: number;
  dry: number;
  stood: number;
  through: number;
  asked: number;
  slid: number;
  /** Ends of its last longer walks: seconds and place. */
  walks: { at: number; x: number; y: number }[];
  spins: number;
  moved: number;
}

export class Checks {
  readonly found = new Map<Absurdity, number>();
  readonly examples: string[] = [];
  private readonly seen = new Map<number, Watched>();
  private readonly near: Being[] = [];
  /** Seconds that all together were watched. */
  watched = 0;

  constructor(
    private readonly life: TownLife,
    /** How many examples of each oddity are told. */
    private readonly most = 6,
  ) {}

  private tell(what: Absurdity, me: Being, more = ''): void {
    const n = (this.found.get(what) ?? 0) + 1;
    this.found.set(what, n);
    if (n > this.most) return;
    const { town } = this.life;
    const step = me.step ? `${me.step.do} ${me.step.why}` : 'nothing';
    this.examples.push(
      `${what}: ${me.company.sort.name}/${me.company.site} ${me.role} ${me.n} (#${me.who}) at ${me.x.toFixed(2)},${me.y.toFixed(2)}, ` +
        `${me.clock.text}, second ${town.seconds.toFixed(1)}, ${step}, ${me.actName} ${more}`,
    );
  }

  /** Looks at everybody once; `dt` seconds have passed since the last time. */
  look(dt: number): void {
    const { town } = this.life;
    for (const me of town.beings) {
      const was = this.seen.get(me.who);
      if (!was) {
        this.seen.set(me.who, this.first(me));
        const { w, h } = town.land;
        const edge = me.x < 1 || me.y < 1 || me.x > w - 1 || me.y > h - 1;
        const inside = me.hidden || me.door || me.actName === 'under';
        if (!inside && !edge && town.seconds > 1) this.tell('out of nothing', me);
        this.byTheWater(me, 0);
        continue;
      }
      this.watched += dt;
      if (!me.hidden) this.compare(me, was, dt);
      else {
        was.still = 0;
        was.stood = 0;
      }
      if (me.step !== was.step) this.newStep(me, was);
      if (me.spins > was.spins) this.tell('no steps', me);
      Object.assign(was, {
        x: me.x,
        y: me.y,
        heading: me.heading,
        phase: me.phase,
        act: me.act.name,
        under: me.actName === 'under',
        hidden: me.hidden,
        seen: me.seen,
      });
      was.inside = me.door !== null;
      was.step = me.step;
      was.spins = me.spins;
      was.moved = me.moved;
    }
  }

  private first(me: Being): Watched {
    const { x, y, heading, phase, hidden, step } = me;
    const none = {
      still: 0,
      wall: 0,
      off: 0,
      deep: 0,
      dry: 0,
      stood: 0,
      through: 0,
      asked: 0,
      slid: 0,
      walks: [],
      spins: 0,
    };
    const { moved } = me;
    return {
      x,
      y,
      heading,
      phase,
      hidden,
      seen: me.seen,
      step,
      act: me.act.name,
      under: me.actName === 'under',
      inside: me.door !== null,
      ...none,
      moved,
    };
  }

  private newStep(me: Being, was: Watched): void {
    was.still = 0;
    const old = was.step;
    if (old?.do !== 'go' || !me.arrived) return;
    const { seconds } = this.life.town;
    was.walks.push({ at: seconds, x: me.x, y: me.y });
    if (was.walks.length < 4) return;
    const [a, b, c, d] = was.walks as [
      Watched['walks'][0],
      Watched['walks'][0],
      Watched['walks'][0],
      Watched['walks'][0],
    ];
    was.walks.shift();
    const far = Math.hypot(a.x - b.x, a.y - b.y);
    const back = Math.hypot(a.x - c.x, a.y - c.y) < 0.4 && Math.hypot(b.x - d.x, b.y - d.y) < 0.4;
    if (far > 1.5 && back && d.at - a.at < far * 14 + 12) this.tell('to and fro', me);
  }

  /** A crocodile lies by the water and not in the desert; when the flood runs off, it is given a while to follow. */
  private byTheWater(me: Being, dt: number): void {
    const most = FROM_THE_WATER[me.kind.name];
    const was = this.seen.get(me.who);
    if (most === undefined || !was) return;
    const { town } = this.life;
    const { step } = me;
    // Whoever slept in its hole while the flood ran off has a long way back to the water in the morning.
    const back = step?.do === 'go' && (step.why === 'pool' || step.why === 'away');
    const follows = back && toTheWater(town, step.x, step.y, 1) < 1;
    // One that waits under the water for its hour to leap is nowhere yet.
    const away = me.actName !== 'under' && !follows && toTheWater(town, me.x, me.y, most) >= most;
    const before = was.dry;
    was.dry = away ? before + dt : 0;
    if (away && (dt === 0 || (was.dry >= 12 && before < 12))) this.tell('far from the water', me);
  }

  private compare(me: Being, was: Watched, dt: number): void {
    const { town } = this.life;
    const { kind } = me;
    const moved = Math.hypot(me.x - was.x, me.y - was.y);
    const top = kind.flight?.speed ?? kind.gaits[kind.gaits.length - 1]?.speed ?? 1;
    // Under the water a diver swims unseen, and comes up elsewhere; nobody sees either who is down in a hole.
    const dived = me.actName === 'under' || was.under;
    // The house behind whose door it stands has another yard now, and it was set down where that has room for it.
    const anew = me.moved > was.moved && me.door !== null;
    const watched = was.seen && !was.hidden && !dived && !anew;
    if (watched && me.seen && moved > top * 1.5 * dt + 0.03)
      this.tell('jumping', me, `${moved.toFixed(2)} tiles at once`);
    let turned = Math.abs(me.heading - was.heading) % (Math.PI * 2);
    if (turned > Math.PI) turned = Math.PI * 2 - turned;
    if (!me.air && watched && me.seen && turned > kind.turn * 1.25 * dt + 0.02)
      this.tell('spinning', me, `${turned.toFixed(2)} at once`);
    // Whoever is borne along goes as its bearer goes, and where that one may go; and in a leap there is no ground.
    if (me.air || me.bearer || !me.seen || me.step?.do === 'leap') return;
    this.byTheWater(me, dt);

    if (watched) this.feet(me, was, moved, dt);
    const ground = town.land.groundAt(me.x, me.y);
    // Under the eaves of a house, or in a crack of its wall, there is room for a sparrow; and beyond the edge of the
    // map, where one comes from and goes to, nothing is closed: the land only has no word for the ground there.
    const wall = ground === G.Closed && town.land.holds(me.x, me.y) && !me.door && me.z < 0.2;
    was.wall = wall ? was.wall + dt : 0;
    if (wall && was.wall >= 0.3 && was.wall - dt < 0.3) this.tell('in a wall', me);
    this.inTheYard(me, was, dt);
    // Those who are at home on the water float and dabble there, all others have to swim.
    const swims = atHomeOnWater(kind) ? ON_THE_WATER.has(me.actName) : me.actName === 'swim';
    const deep =
      !me.door &&
      !swims &&
      !dived &&
      kind.walker !== 'boat' &&
      // A bird on a bough or on a reed sits above the water.
      me.z < 0.2 &&
      town.land.depthAt(me.x, me.y) > kind.wades + (kind.flight ? 0.12 : 0.06);
    was.deep = deep ? was.deep + dt : 0;
    if (deep && was.deep >= 1 && was.deep - dt < 1)
      this.tell('in deep water', me, `${town.land.depthAt(me.x, me.y).toFixed(2)} deep`);
    this.company(me, was, dt);

    const stays = me.step?.do === 'stay' && me.actName !== 'sleep';
    was.still = stays ? was.still + dt : 0;
    if (was.still >= 100 && was.still - dt < 100) this.tell('waiting for ever', me);
    was.asked = me.route.state === 'asked' ? was.asked + dt : 0;
    if (was.asked >= 2 && was.asked - dt < 2) this.tell('waiting for a way', me);
  }

  /** The step has to advance by the ground covered. */
  private feet(me: Being, was: Watched, moved: number, dt: number): void {
    // Whoever swims has no ground under the feet, and those at home on the water drift on it.
    const { land } = this.life.town;
    const afloat = atHomeOnWater(me.kind) && land.depthAt(me.x, me.y) > me.kind.wades;
    if (dt <= 0 || me.kind.set === 'boats' || afloat) return;
    let slid = 0;
    if (me.act.stride > 0 && was.act === me.act.name) {
      // Backwards the steps run backwards too.
      const step = ((((me.phase - was.phase) * (me.backs ? -1 : 1)) % 1) + 1) % 1;
      slid = moved - step * me.act.stride * me.scale;
    } else if (me.act.stride === 0) slid = moved;
    // Stepping apart and a turn on the spot are allowed their few centimetres.
    was.slid = Math.max(0, was.slid + slid - 0.02 * dt);
    if (was.slid < 0.12) return;
    was.slid = 0;
    this.tell('sliding', me);
  }

  /**
   * In its yard a beast stands and walks with the whole of its body on the floor, not in the trough, in a wall or on a
   * heap of jars; only who goes through the gate crosses the line of the wall.
   */
  private inTheYard(me: Being, was: Watched, dt: number): void {
    const off = me.kind.set !== 'people' && !me.air && !onItsFloor(me);
    was.off = off ? was.off + dt : 0;
    if (off && was.off >= 0.5 && was.off - dt < 0.5) this.tell('off the floor', me);
  }

  private company(me: Being, was: Watched, dt: number): void {
    const n = this.life.town.crowd.around(me.x, me.y, 0.6, this.near, 32);
    let least = 0;
    let other: Being | null = null;
    for (let k = 0; k < n; k++) {
      const o = this.near[k];
      // Those in a yard are measured against each other, and those outside.
      if (!o || o === me || o.hidden || (o.door === null) !== (me.door === null)) continue;
      const gap = gapBetween(me, o);
      if (gap >= least) continue;
      least = gap;
      other = o;
    }
    const stands = other !== null && least < -0.03 && me.speed === 0 && other.speed === 0;
    was.stood = stands ? was.stood + dt : 0;
    if (stands && was.stood >= 3 && was.stood - dt < 3)
      this.tell('standing in another', me, `with #${other?.who} ${other?.role}, ${(-least).toFixed(2)}`);
    const walks = other !== null && least < -0.04 && me.speed > 0;
    was.through = walks ? was.through + dt : 0;
    if (walks && was.through >= 1.5 && was.through - dt < 1.5)
      this.tell('walking through another', me, `with #${other?.who} ${other?.role}, ${(-least).toFixed(2)}`);
  }
}

/**
 * Whether the body of a beast that is in a yard has floor under it, but for the outermost of it; anywhere else it has.
 * Whoever stands at a trough holds its head over the rim, and goes back from it before it turns.
 */
export function onItsFloor(me: Being): boolean {
  const { door } = me;
  const yard = door?.yard;
  if (!door || !yard) return true;
  if (me.step?.do === 'go' && (me.leg === Leg.Sill || me.leg === Leg.Out || me.leg === Leg.Door)) return true;
  const [x, y] = [me.x - yard.x, me.y - yard.y];
  // In the gate itself its middle has to be inside.
  if (me.distanceTo(door.x, door.y) < me.length * 0.7) return yard.floor.floored(x, y);
  const body = { x, y, heading: me.heading, length: me.length * 0.9, breadth: me.breadth * 0.8 };
  const walks = me.speed > 0.02 && me.step?.do === 'go' && !takesItsLastStep(me, me.step);
  const at = walks && !me.backs ? body : behindTheHead(body);
  return yard.floor.bears(at.x, at.y, at.heading, at.length, at.breadth);
}

/** Whether it already faces what it is going to, less than half its length before it. */
const takesItsLastStep = (me: Being, { x, y, face }: Go): boolean =>
  face !== null && me.distanceTo(x, y) < me.length / 2 && Math.abs(turnBetween(me.heading, face)) < 0.3;

// ---------------------------------------------------------------- letting a town live

export interface Watch {
  town: TestTown;
  life: TownLife;
  checks: Checks;
  diaries: Diary[];
}

export interface WatchWish {
  seconds: number;
  /** Seconds of one look at the map. Default a thirtieth. */
  dt?: number;
  /** Whether the calendar goes on: a day in 0.9 seconds. Default true. */
  days?: boolean;
  /** Whose diary is kept: called once when the town has been opened. */
  whose?: (life: TownLife) => number[];
}

export function watch(where: TownName | TestTown, wish: WatchWish, life: TownLife = lifeOf()): Watch {
  const town = typeof where === 'string' ? openTown(where) : where;
  const { state, ctx } = town;
  const dt = wish.dt ?? 1 / 30;
  const view = wholeMap(state);
  const checks = new Checks(life, Number(process.env.MOST ?? 6));
  life.update(state, ctx, view, 0);
  const diaries = (wish.whose?.(life) ?? []).map((who) => new Diary(life, who));
  life.town.diary = (me, step, ended) => {
    for (const diary of diaries) diary.note(me, step, ended);
  };
  checks.look(0);
  let owed = 0;
  for (let t = 0; t < wish.seconds; t += dt) {
    owed += dt;
    if (wish.days !== false && owed >= 0.9) {
      owed -= 0.9;
      stepDay(state, ctx);
      state.fx.length = 0;
    }
    life.update(state, ctx, view, dt);
    checks.look(dt);
  }
  return { town, life, checks, diaries };
}
