// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a body moves over the ground. It gathers speed and loses it, turns no faster than its kind can, takes
// the gait that fits its speed, gives way to others, and its step advances with the ground it covers and
// never with the clock, so that no foot slides. Numbers: docs/research/life/nature-in-numbers.md 1 and 6.
import type { Being } from './being';
import { type CrowdGrid, gapBetween } from './crowd';
import type { Ids } from './ids';
import type { Kind } from './kinds';
import { G, type Land } from './land';
import type { Ways } from './ways';

/** What walking needs to know of the town. */
export interface Ground {
  readonly ids: Ids;
  readonly land: Land;
  readonly ways: Ways;
  readonly crowd: CrowdGrid;
  readonly seconds: number;
}

/** The pull of the earth in tiles a second, each second. */
const EARTH = 9.81 / 4.6;
/** Seconds in which one act goes over into the next. */
const BLEND = 1 / 3;
/** Water from this depth on is waded, in tiles: above the ankle. */
const WADES_FROM = 0.035;
/** Below this speed a body stands. */
const STILL = 0.012;
/** So far from its way, in radians, somebody slows down who has to mind the whole of its body, and turns first. */
const ASTRAY = 0.12;
export const SHARP = 0.45;
/** Strokes a second of one that swims on the spot. */
const TREADS_A_SECOND = 0.8;
/** Seconds of standing before somebody who cannot get on goes round, or squeezes past. */
const PATIENCE = 2.2;
/**
 * How one goes round: a turn of so much, a step or two to that side while it turns, and then on for half its own
 * length and `room` tiles more, however long that takes it, but no longer than `seconds`.
 */
const ROUND = { seconds: 7, angle: 1.25, room: 0.22, tries: 2, aside: 0.08, steps: 1.3 };
/** So much longer than somebody itself is the rope that tells which way it goes; tiles. */
const ROPE = 0.15;
/** Seconds between two looks at who is in the way. */
const LOOK_AHEAD = 0.05;

/** Whoever has less than this share of another's room is no obstacle for them: a bird at the feet of a cow sees to itself. */
const TINY = 0.25;
/** Nor are geese, dogs and cats for people, as long as they are on their feet; one that lies there is walked round. In tiles. */
const SMALL = { length: 0.2, breadth: 0.06 };

const NEAR: Being[] = [];

/** Acts that are done lying down; and those in which nobody can take a step yet. */
export const LYING: ReadonlySet<string> = new Set(['lie', 'chew', 'sleep', 'down']);
const RISES: ReadonlySet<string> = new Set([...LYING, 'up']);

export function turnBetween(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** A stick, or a hoe over the shoulder: with these one goes as fast as with empty hands, and runs if need be. */
const WEIGHS_NOTHING: ReadonlySet<string> = new Set(['staff', 'drive', 'tool']);

/** The speed it wants when it goes at `pace` times its own: slower with a load, in water and in great heat. */
export function wantedSpeed(me: Being, pace: number, heat: number): number {
  const { kind } = me;
  const top = kind.gaits[kind.gaits.length - 1]?.speed ?? me.pace;
  let v = me.pace * pace;
  if (me.bearing && !WEIGHS_NOTHING.has(me.bearing)) v = Math.min(v, me.pace * 0.85);
  if (heat > 0.6) v *= 1 - 0.25 * (heat - 0.6);
  if (me.sunk > 0) {
    // The first 35 centimetres of water take nearly half of the speed, more depth takes little more.
    // Whoever flees swims harder too, but no more than three times as fast.
    if (me.afloat) v = Math.min(v, (kind.swims || kind.pace * 0.35) * Math.max(1, Math.min(pace, 3)));
    else v = Math.min(v, me.pace * 1.5) * (1 - 0.45 * Math.min(1, me.sunk / 0.076));
  }
  return Math.min(v, top);
}

/**
 * Goes towards a point at a wanted speed. `last` says that it is to stop there. Returns the distance that is
 * left. Bodies move only the way they face: they turn, and go. In a yard a beast sometimes goes a step backwards.
 */
export function walkTowards(
  me: Being,
  tx: number,
  ty: number,
  want: number,
  last: boolean,
  dt: number,
  g: Ground,
  free: boolean,
): number {
  const dx = tx - me.x;
  const dy = ty - me.y;
  const left = Math.hypot(dx, dy);
  const { kind } = me;
  const back = me.backs ? -1 : 1;
  let towards = left > 1e-4 ? Math.atan2(dy * back, dx * back) : me.heading;
  let speed = want;
  if (me.detour > 0 && !free) {
    me.detour -= dt / ROUND.seconds + (me.speed * dt) / (me.length * 0.5 + ROUND.room);
    towards += me.roundBy * ROUND.angle;
  } else if (last)
    // At full pace until the way that is left is just enough to come to a stand in: so it stands where it wanted to.
    speed = Math.min(speed, Math.max(0, (left - stopsIn(kind, me.speed)) * Math.min(4 / kind.ease, 8)));
  if (me.squeeze <= 0 && !free) {
    me.lookIn -= dt;
    if (me.lookIn <= 0) {
      me.lookIn = LOOK_AHEAD;
      lookAhead(me, towards, speed, left, g);
    }
    speed = Math.min(speed, me.heed);
    me.aside += (me.push - me.aside) * (1 - Math.exp(-dt * 6));
    towards += me.aside;
  }
  const off = turnBetween(me.heading, towards);
  const wide = Math.abs(off);
  // Whoever has to turn far slows down for it, and turns on the spot when the goal lies behind.
  // Where the whole body needs its room it first turns, and then goes. A step before the end it no longer minds.
  if (me.careful && me.door) {
    const astray = wide - 0.012 / Math.max(left, 0.012);
    if (astray > ASTRAY) speed *= astray > SHARP ? 0 : 0.3;
  } else if (wide > 0.35) speed *= wide > 1.5 ? 0 : Math.max(0, Math.cos(wide)) ** 2;
  gather(me, speed, dt);
  steer(me, off, dt);
  step(me, dt, g, free);
  noteStuck(me, want, dt, g);
  return left;
}

/**
 * Which way somebody is going, for those who follow. It is told by the way they have come, as by the rope of a
 * sledge: by the way they face the whole file would swing with every step that its first one takes aside.
 */
export function goesTowards(me: Being): number {
  const rope = ROPE + me.length;
  const dx = me.x - me.ropeX;
  const dy = me.y - me.ropeY;
  const far = Math.hypot(dx, dy);
  // Nobody has followed it before, or not for a while.
  if (!(far > 0.02 && far < rope * 3)) {
    me.ropeX = me.x - Math.cos(me.heading) * rope;
    me.ropeY = me.y - Math.sin(me.heading) * rope;
    return me.heading;
  }
  if (far > rope) {
    me.ropeX = me.x - (dx / far) * rope;
    me.ropeY = me.y - (dy / far) * rope;
  }
  return Math.atan2(dy, dx);
}

/** Comes to a stand, and turns to face a way if there is one. */
export function standStill(me: Being, face: number | null, dt: number, g: Ground): void {
  gather(me, 0, dt);
  const off = face === null ? 0 : turnBetween(me.heading, face);
  if (Math.abs(off) > 0.04 && (me.speed > 0.02 || me.kind.walker !== 'boat')) steer(me, off, dt);
  else me.turning = 0;
  if (me.speed > 0 || me.turning !== 0) step(me, dt, g, me.door !== null);
}

/** In how many tiles somebody comes to a stand from a speed when they let it go, by the rule of `gather`. */
export function stopsIn({ ease, brake }: Kind, speed: number): number {
  const soft = brake * ease;
  return speed <= soft ? speed * ease : (speed * speed) / (2 * brake) + (soft * ease) / 2;
}

/** `dv/dt = (wanted - v) / ease`, and no harder than the legs can. */
function gather(me: Being, want: number, dt: number): void {
  const { kind } = me;
  const change = (want - me.speed) * (1 - Math.exp(-dt / kind.ease));
  const most = kind.brake * dt;
  me.speed += Math.min(Math.max(change, -most), most);
  if (want === 0 && me.speed < STILL) me.speed = 0;
}

function steer(me: Being, off: number, dt: number): void {
  const { kind } = me;
  const most = Math.min(kind.turn, kind.grip / Math.max(me.speed, 0.02));
  const rate = Math.max(-most, Math.min(most, off * 4));
  const turn = Math.abs(rate * dt) > Math.abs(off) ? off : rate * dt;
  me.heading += turn;
  if (me.heading > Math.PI) me.heading -= Math.PI * 2;
  else if (me.heading < -Math.PI) me.heading += Math.PI * 2;
  me.turning = dt > 0 ? turn / dt : 0;
}

/** Moves by the speed and heading it has. A tile that is closed stops it, unless it goes through a door. */
function step(me: Being, dt: number, g: Ground, free: boolean): void {
  const way = me.backs ? -me.speed * dt : me.speed * dt;
  let mx = Math.cos(me.heading) * way;
  let my = Math.sin(me.heading) * way;
  if (!free && me.speed > 0) {
    if (!passes(me, g, me.x + mx, me.y + my)) {
      // Along the wall, if it can; the speed is that of the way it really makes.
      if (passes(me, g, me.x + mx, me.y)) my = 0;
      else if (passes(me, g, me.x, me.y + my)) mx = 0;
      else {
        mx = 0;
        my = 0;
      }
      if (dt > 0) me.speed = Math.hypot(mx, my) / dt;
    }
  }
  me.x += mx;
  me.y += my;
  const covered = Math.hypot(mx, my);
  gait(me, covered, dt, g.ids);
}

/**
 * Whether it can go from where it is to a point beside it. Whoever has got onto ground that is not for them,
 * because the water came or something was built there, may go on over it, but not through a wall.
 */
function passes(me: Being, g: Ground, x: number, y: number): boolean {
  const by = me.kind.walker;
  if (atABrink(me, g, x, y)) return false;
  if (g.ways.open(by, x, y) || swimsOver(me, g, x, y) || treads(me, g, x, y)) return true;
  if (g.ways.open(by, me.x, me.y)) return false;
  return g.land.groundAt(x, y) !== G.Closed || g.land.groundAt(me.x, me.y) === G.Closed;
}

/**
 * Whether the next step would lead into deeper water than it wants to stand in, though it only makes room for another.
 * Nor does whoever has come to the brink, and turns to the water to fill a jar, roll on into it.
 */
function atABrink({ step, x: hereX, y: hereY }: Being, { land }: Ground, x: number, y: number): boolean {
  if (step?.do === 'stay') return land.depthAt(hereX, hereY) <= 0 && land.depthAt(x, y) > 0;
  if (step?.do !== 'go' || step.deep === Number.POSITIVE_INFINITY) return false;
  return land.depthAt(x, y) > step.deep && land.depthAt(hereX, hereY) <= step.deep;
}

/** A herd on its way through a ford goes where a herd does not walk otherwise. */
function swimsOver(me: Being, g: Ground, x: number, y: number): boolean {
  return me.route.by === 'ford' && me.step?.do === 'go' && g.ways.open('ford', x, y);
}

/** A trodden way goes on over the dry edge of a tile that is river by the count, and over the edge of the map. */
function treads(me: Being, { land }: Ground, x: number, y: number): boolean {
  if (me.step?.do !== 'go' || !me.step.trodden) return false;
  return !land.holds(x, y) || (land.groundAt(x, y) !== G.Closed && land.depthAt(x, y) <= 0);
}

// ---------------------------------------------------------------- the act of moving

/** Chooses the act that fits the speed and advances it by the ground covered. */
export function gait(me: Being, covered: number, dt: number, ids: Ids): void {
  const { kind } = me;
  // Turning on the spot is done with the feet too.
  const shuffled = Math.abs(me.turning) * dt * (0.04 + kind.length * 0.3);
  if (me.speed <= STILL && Math.abs(me.turning) < 0.5) {
    if (me.act.stride > 0 || me.actName === 'walk') me.doAct(atRest(me), ids);
    onTheSpot(me, dt);
    return;
  }
  me.doAct(movingAct(me), ids);
  const { stride, ms } = me.act;
  if (stride > 0) {
    const on = (Math.max(covered, shuffled) / (stride * me.scale)) % 1;
    me.phase = (me.phase + (me.backs ? 1 - on : on)) % 1;
  } else if (ms > 0) me.phase = (me.phase + (dt * 1000) / ms) % 1;
}

function movingAct(me: Being): string {
  const { kind, body } = me;
  const has = (name: string): boolean => !body || body.acts[name] !== undefined;
  // It goes under while it still glides on.
  if (me.step?.do === 'stay' && me.step.act === 'under') return 'under';
  if (me.afloat && kind.swims > 0) {
    if (has('swim')) return 'swim';
    // Birds paddle as they float.
    if (has('float')) return 'float';
  }
  if (me.sunk > WADES_FROM && has('wade')) return 'wade';
  const brisk = kind.gaits[kind.gaits.length - 2]?.speed ?? Number.POSITIVE_INFINITY;
  const runs = me.speed > brisk && WEIGHS_NOTHING.has(me.bearing);
  if (me.bearing && has(me.bearing) && !runs) return me.bearing;
  if (me.step?.do === 'go' && me.step.gait && has(me.step.gait)) return me.step.gait;
  // The old only stroll: when they hurry they take their short steps faster.
  let fastest = 'walk';
  for (const { act, speed } of kind.gaits) {
    if (!has(act)) continue;
    // It keeps the gait it has until the speed is clearly that of another.
    const limit = me.actName === act ? speed * 1.08 : speed * 0.94;
    if (me.speed <= limit) return act;
    fastest = act;
  }
  return fastest;
}

/** What those who are at home on the water do there as well as on land. */
export const ON_THE_WATER: ReadonlySet<string> = new Set(
  'float swim dabble doze under drink preen alert call gape yawn leap'.split(' '),
);
/** And what they do there instead, whichever of these their body can do. */
const INSTEAD_AFLOAT: Readonly<Record<string, readonly string[]>> = {
  sleep: ['doze', 'float', 'swim'],
  peck: ['dabble', 'float', 'swim'],
  graze: ['dabble', 'float', 'swim'],
  probe: ['dabble', 'float', 'swim'],
};
/** What a duck does with ground under its feet in place of what it would do on the water. */
const INSTEAD_ASHORE: Readonly<Record<string, readonly string[]>> = {
  float: ['stand'],
  swim: ['stand'],
  under: ['stand'],
  dabble: ['peck', 'stand'],
  doze: ['sleep', 'stand'],
};
const TREADS: readonly string[] = ['swim', 'float'];
const RESTS: readonly string[] = ['float', 'swim'];

/** Whoever swims with less than this share of its height under water is at home on it, as a goose is. */
const LIGHT = 0.4;
export const atHomeOnWater = ({ walker, swims, draws }: Kind): boolean =>
  walker === 'swimmer' || (swims > 0 && draws < LIGHT);

/**
 * What somebody does who has no ground under the feet: the birds float and dabble, the others tread water. And
 * a water bird that has ground under them stands, sleeps and pecks on it.
 */
export function onWater(me: Being, act: string): string {
  if (me.kind.swims <= 0) return act;
  const { body } = me;
  const has = (name: string): boolean => !body || body.acts[name] !== undefined;
  if (!me.afloat) return (me.kind.draws < LIGHT && INSTEAD_ASHORE[act]?.find(has)) || act;
  if (act === 'under') return act;
  if (!atHomeOnWater(me.kind)) return TREADS.find(has) ?? act;
  if (ON_THE_WATER.has(act) && has(act)) return act;
  return (INSTEAD_AFLOAT[act] ?? RESTS).find(has) ?? act;
}

/** Every way of bearing something has a form for whoever stands with it: `shoulder-still`. */
const AT_REST = '-still';

/** What somebody does who only stands there: whoever bears something keeps hold of it. */
export function atRest(me: Being): string {
  const { body, bearing } = me;
  const still = bearing && !me.afloat ? bearing + AT_REST : '';
  return still && body?.acts[still] ? still : onWater(me, 'stand');
}

/**
 * What somebody does on the spot of whom an act is asked. An act of going cannot be done there: without ground to cover
 * it would stop in the middle of a stride, one foot in the air. So they stand, the load where the act has it.
 */
export function standing(me: Being, act: string): string {
  if (act === 'stand') return atRest(me);
  if (me.afloat || !((me.body?.acts[act]?.stride ?? 0) > 0)) return onWater(me, act);
  const still = act + AT_REST;
  return me.body?.acts[still] ? still : atRest(me);
}

/** Lets an act that is done on the spot go on by the clock. */
export function onTheSpot(me: Being, dt: number): void {
  const { ms, once, stride } = me.act;
  if (stride > 0) {
    // Whoever has no ground under the feet keeps them going.
    if (me.afloat) me.phase = (me.phase + dt * TREADS_A_SECOND) % 1;
    return;
  }
  const cycle = ms > 0 ? ms : once ? 900 : 0;
  if (cycle === 0) return;
  // Everybody has their own beat, a little quicker or slower.
  me.phase += (dt * 1000 * (0.9 + 0.2 * me.temper.lively)) / cycle;
  if (once) me.phase = Math.min(1, me.phase);
  else me.phase %= 1;
}

/** Everything about a body in sight that eases: the change of acts, how deep it stands, how it leans. */
export function settle(me: Being, dt: number, g: Ground, windy: number): void {
  if (me.mix > 0) {
    me.mix = Math.max(0, me.mix - dt / BLEND);
    const { ms, stride } = me.from;
    // The step that is being left goes on with the ground still covered.
    if (stride > 0) me.fromPhase = (me.fromPhase + (me.speed * dt) / (stride * me.scale)) % 1;
    else if (ms > 0 && !me.from.once) me.fromPhase = (me.fromPhase + (dt * 1000) / ms) % 1;
  }
  const { kind } = me;
  const k = 1 - Math.exp(-dt * 5);
  if (kind.set === 'boats') {
    // Small boats rock every two seconds, large ones every four; at the bank the water is quieter.
    const beat = g.seconds * (Math.PI / Math.min(2, Math.max(1, kind.length))) + me.seed;
    const rocks = (0.4 + windy) * (me.underWay ? 1 : 0.35);
    me.pitch += (0.012 * rocks * Math.sin(beat * 0.8) - me.pitch) * k;
    me.roll += (0.025 * rocks * Math.sin(beat) + kind.leans * me.turning * me.through - me.roll) * k;
    return;
  }
  me.corn = Math.abs(me.amid - me.corn) < 0.001 ? me.amid : me.corn + (me.amid - me.corn) * k;
  // Whoever goes over a deck, or beside her, stands and leans as he does there (town.ts onDeck).
  if (isOnDeck(me)) return;
  const depth = waterRound(me, g.land);
  me.afloat = floats(me, depth);
  // To the very end: what still seemed to stand a hair deep in water would go as slowly as one who wades.
  const deep = sinking(me, depth);
  me.sunk = Math.abs(deep - me.sunk) < 0.001 ? deep : me.sunk + (deep - me.sunk) * k;
  const lean = kind.leans > 0 ? Math.atan((me.speed * me.turning) / EARTH) * kind.leans : 0;
  me.roll += (lean - me.roll) * k;
}

/** Whether somebody goes about on a boat, or beside her as one of hers. */
export const isOnDeck = ({ step }: Being): boolean => step?.do === 'ride' && step.walks;

/** How deep the water is where somebody stands; none in a doorway, or above the ground. */
export const waterRound = (me: Being, land: Land): number =>
  me.door || me.z > 0 ? 0 : land.depthAt(me.x, me.y);

/** Whether water so deep is deeper than it can stand in. */
export const floats = (me: Being, depth: number): boolean => me.kind.set !== 'boats' && depth > me.kind.wades;

const tallness = (me: Being): number => (me.body?.box[2] ?? me.kind.length * 0.6) * me.scale;

/**
 * Whoever goes through the corn parts it, and one looks down between the stalks: so much of their height hides the
 * legs. But never more than so much of its own height, or children, dogs and birds would drown in it.
 */
const PARTED = 0.4;
const SHOWS = 0.45;

/** Up to which height the crop hides somebody who has come to where it stands. */
export function hiddenBy(me: Being, land: Land): number {
  if (me.door || me.z > 0 || (me.bearer && !me.ashore) || me.kind.set === 'boats') return 0;
  const tall = land.cornAt(me.x, me.y);
  return tall > 0 ? Math.min(tall * PARTED, tallness(me) * SHOWS) : 0;
}

/** How far water so deep comes up on it: the depth it stands in, or as much of it as lies under water when it swims. */
export function sinking(me: Being, depth: number): number {
  if (me.door) return 0;
  const { wades, draws, folds } = me.kind;
  const under = me.actName === 'under';
  if (!under && depth <= wades) return depth;
  const height = tallness(me);
  // Gone under the water, down into its hole, or into a crack high up in the wall.
  if (under) return height * Math.max(1.1, draws + 0.25);
  return Math.min(me.actName === 'float' ? depth + folds : depth, height * draws);
}

// ---------------------------------------------------------------- giving way

/**
 * Looks at those before it and writes into `me.push` by how much it is to go to the side, and into
 * `me.heed` the speed it may keep behind them. People go to the right when they meet; whoever is smaller makes the larger way; one who goes the
 * same way and more slowly is followed or passed, not walked into.
 */
function lookAhead(me: Being, towards: number, want: number, left: number, g: Ground): void {
  const hx = Math.cos(towards);
  const hy = Math.sin(towards);
  const halfLong = me.length / 2;
  const halfWide = me.breadth / 2;
  const look = 0.3 + halfLong + want * 1.6;
  const n = g.crowd.around(me.x + hx * look * 0.5, me.y + hy * look * 0.5, look * 0.5 + 0.35, NEAR, 24);
  const whom = me.step?.do === 'follow' ? me.step.whom : null;
  let push = 0;
  let heed = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const other = NEAR[k];
    if (other === me || givesWay(other, me) || inOneHeap(me, other) || isAshoreOf(other, me)) continue;
    if (isItsMother(me, other)) continue;
    const dx = other.x - me.x;
    const dy = other.y - me.y;
    const ahead = dx * hx + dy * hy;
    // Beyond the goal nobody is in the way.
    if (ahead < -0.02 || ahead > look || ahead > left + halfLong + 0.1) continue;
    const across = Math.abs(Math.sin(other.heading - towards));
    const along = Math.abs(Math.cos(other.heading - towards));
    const itsWide = other.breadth * 0.5 * along + other.length * 0.5 * across;
    const itsLong = other.length * 0.5 * along + other.breadth * 0.5 * across;
    const side = -dx * hy + dy * hx;
    const need = halfWide + itsWide + 0.045;
    const beside = Math.abs(side);
    if (beside >= need) continue;
    const itsSpeed = other.speed * Math.cos(other.heading - towards);
    const between = ahead - halfLong - itsLong;
    const closing = want - itsSpeed;
    // Whoever stands in another already may walk out of it.
    const inside = between < -0.6 * (halfLong + itsLong);
    if (between < 0.05 && !inside && beside < need * 0.8) heed = Math.min(heed, Math.max(0, itsSpeed * 0.9));
    // Whom it follows it does not overtake.
    if (closing <= 0.02 || other === whom) continue;
    if (between / closing > 2.4) continue;
    const yields = other.room / (other.room + me.room);
    const way = beside < 0.03 ? 1 : side > 0 ? -1 : 1;
    push += way * ((need - beside) / need + 0.25) * (1.1 - ahead / look) * (0.5 + yields);
  }
  if (push > 1.15) push = 1.15;
  else if (push < -1.15) push = -1.15;
  // Not aside into a wall or the river.
  if (Math.abs(push) > 0.05) {
    const a = towards + push;
    const by = me.kind.walker;
    if (!g.ways.open(by, me.x + Math.cos(a) * 0.3, me.y + Math.sin(a) * 0.3)) push *= 0.2;
  }
  me.push = push;
  me.heed = heed;
}

function noteStuck(me: Being, want: number, dt: number, g: Ground): void {
  if (want > 0.02 && me.speed < want * 0.12 && Math.abs(me.turning) < 0.3) me.stuck += dt;
  else me.stuck = Math.max(0, me.stuck - dt * 2);
  if (me.stuck < PATIENCE) return;
  me.stuck = 0;
  // Round whoever stands there, the second time round the other side; between two walls there is only the way past.
  const side = me.rounds > 0 ? -me.roundBy : me.push !== 0 ? Math.sign(me.push) : me.who % 2 === 0 ? 1 : -1;
  for (const way of [side, -side]) {
    const a = me.heading + way * ROUND.angle;
    const reach = me.length * 0.5 + 0.2;
    if (me.rounds >= ROUND.tries || !passes(me, g, me.x + Math.cos(a) * reach, me.y + Math.sin(a) * reach))
      continue;
    me.rounds++;
    me.roundBy = way;
    me.detour = 1;
    // Long beasts that stand head to head would not come free by turning alone.
    const aside = me.heading + (way * Math.PI) / 2;
    const speed = Math.min(ROUND.aside, me.length * 0.2);
    me.sideX = Math.cos(aside) * speed;
    me.sideY = Math.sin(aside) * speed;
    me.sidles = ROUND.steps;
    return;
  }
  me.rounds = 0;
  me.squeeze = 1.2;
}

/** Overlap that nobody minds, in tiles: a hand's breadth. One that lies gets up only when it is trodden on. */
const TOUCHES = 0.02;
const TROD = 0.06;
/** How fast one steps aside at most, tiles a second; the smaller the quicker, and the tiny jump out of the way. */
const SIDLES = 0.11;
const JUMPS = 3;

/**
 * Two who have come to stand in one another step apart, slowly. Only the one with the higher number moves, or
 * the one who is on the way, so that they do not dance; one that lies is left lying. The tiny get out from
 * under the feet of the large, and quickly. Called every few looks: `sidle` carries it out in between.
 */
export function stepApart(me: Being, dt: number, g: Ground): void {
  if (me.door || me.bearer || me.squeeze > 0) return;
  const n = g.crowd.around(me.x, me.y, 0.55, NEAR, 16);
  const lies = isDown(me);
  let worst = 0;
  let sx = 0;
  let sy = 0;
  let quick = 1;
  let within = 0.4;
  for (let k = 0; k < n; k++) {
    const other = NEAR[k];
    if (other === me || other.door || givesWay(other, me) || inOneHeap(me, other)) continue;
    if (isAshoreOf(other, me)) continue;
    const tiny = givesWay(me, other);
    if (!tiny && itsTurn(me, other, lies)) continue;
    const gap = gapBetween(me, other);
    if (gap >= 0) continue;
    const dx = me.x - other.x;
    const dy = me.y - other.y;
    const d = Math.hypot(dx, dy);
    sx += (d > 0.001 ? dx / d : Math.cos(me.who)) * -gap;
    sy += (d > 0.001 ? dy / d : Math.sin(me.who)) * -gap;
    worst = Math.max(worst, -gap);
    quick = Math.max(quick, tiny ? JUMPS : Math.min(2.5, other.room / me.room));
    if (tiny) within = 0.15;
  }
  // Whoever has begun to make room goes on until there is enough.
  if (worst <= (me.sidles > 0 ? 0 : lies ? TROD : TOUCHES)) {
    if (me.detour <= 0) me.sidles = 0;
    return;
  }
  const far = Math.max(1e-6, Math.hypot(sx, sy));
  const speed = Math.min(SIDLES * quick, Math.max(0.04, worst / within));
  let ux = sx / far;
  let uy = sy / far;
  // Straight away from the others, or along the wall that stands in the way.
  if (!passes(me, g, me.x + ux * 0.05, me.y + uy * 0.05)) {
    [ux, uy] = [-uy, ux];
    if (!passes(me, g, me.x + ux * 0.05, me.y + uy * 0.05)) [ux, uy] = [-ux, -uy];
  }
  me.sideX = ux * speed;
  me.sideY = uy * speed;
  me.sidles = dt * 1.5;
}

/** Whether the first gets out of the way of the second by itself, and quickly. */
export function givesWay(me: Being, other: Being): boolean {
  // A hedgehog that has rolled up lies where it is: whoever comes goes round it.
  if (me.actName === 'curl') return false;
  if (me.room < other.room * TINY) return true;
  const { set, length, breadth } = me.kind;
  if (set !== 'beasts' || other.kind.set !== 'people') return false;
  return length < SMALL.length && breadth < SMALL.breadth && !isDown(me);
}

/** Whether the other lies in the heap of its litter, sucks there or is on its way: its brothers and sisters crawl over it. */
const inOneHeap = (me: Being, other: Being): boolean =>
  me.kind.huddles &&
  other.kind.huddles &&
  other.company === me.company &&
  (other.why === 'heap' || other.why === 'suck' || LYING.has(other.actName));

/** Whether the other is the mother that lies there, and it is on its way to her: it does not stop a step before her. */
const isItsMother = (me: Being, other: Being): boolean =>
  me.kind.huddles &&
  me.why === 'heap' &&
  other.company === me.company &&
  !other.kind.huddles &&
  LYING.has(other.actName);

/** Whether the other is a boat at the bank of whoever walks there: her stem stands over the brink, and they step round it. */
const isAshoreOf = (boat: Being, me: Being): boolean =>
  boat.kind.set === 'boats' && me.kind.walker !== 'swimmer';

/** Whether the other one of the two is to make room. */
function itsTurn(me: Being, other: Being, lies: boolean): boolean {
  if (me.speed > 0) return false;
  if (other.speed > 0) return true;
  if (lies !== isDown(other)) return lies;
  return other.who > me.who;
}

/** Whether one lies on the ground. A bird sleeps on its feet. */
const isDown = (me: Being): boolean => LYING.has(me.actName) && !me.kind.flight;

/** Goes on making room for another, with its feet: a step to the side is a step too. */
export function sidle(me: Being, dt: number, g: Ground): void {
  if (me.sidles <= 0) return;
  me.sidles -= dt;
  if (me.speed === 0 && RISES.has(me.actName)) return;
  const x = me.x + me.sideX * dt;
  const y = me.y + me.sideY * dt;
  if (!passes(me, g, x, y)) {
    me.sidles = 0;
    return;
  }
  me.x = x;
  me.y = y;
  if (me.speed === 0) {
    me.claimX = x;
    me.claimY = y;
  }
  const { stride } = me.act;
  if (stride > 0) me.phase = (me.phase + (Math.hypot(me.sideX, me.sideY) * dt) / (stride * me.scale)) % 1;
}
