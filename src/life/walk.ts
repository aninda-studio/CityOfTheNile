// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a body moves over the ground. It gathers speed and loses it, turns no faster than its kind can, takes
// the gait that fits its speed, gives way to others, and its step advances with the ground it covers and
// never with the clock, so that no foot slides. Numbers: docs/research/life/nature-in-numbers.md 1 and 6.
import type { Being } from './being';
import { type CrowdGrid, gapBetween } from './crowd';
import type { Ids } from './ids';
import type { Land } from './land';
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
/** Seconds of standing before somebody who cannot get on squeezes past. */
const PATIENCE = 2.2;
/** Seconds between two looks at who is in the way. */
const LOOK_AHEAD = 0.05;

/** Whoever has less than this share of another's room is no obstacle for them: a bird at the feet of a cow sees to itself. */
const TINY = 0.25;

const NEAR: Being[] = [];

export function turnBetween(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** The speed it wants when it goes at `pace` times its own: slower with a load, in water and in great heat. */
export function wantedSpeed(me: Being, pace: number, heat: number): number {
  const { kind } = me;
  const top = kind.gaits[kind.gaits.length - 1]?.speed ?? me.pace;
  let v = me.pace * pace;
  if (me.bearing) v = Math.min(v, me.pace * 0.85);
  if (heat > 0.6) v *= 1 - 0.25 * (heat - 0.6);
  if (me.sunk > 0 && kind.set !== 'boats') {
    // The first 35 centimetres of water take nearly half of the speed, more depth takes little more.
    // Whoever flees swims harder too, but no more than three times as fast.
    if (me.sunk > kind.wades)
      v = Math.min(v, (kind.swims || kind.pace * 0.35) * Math.max(1, Math.min(pace, 3)));
    else v = Math.min(v, me.pace * 1.5) * (1 - 0.45 * Math.min(1, me.sunk / 0.076));
  }
  return Math.min(v, top);
}

/**
 * Goes towards a point at a wanted speed. `last` says that it is to stop there. Returns the distance that is
 * left. Bodies move only the way they face: they turn, and go.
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
  let towards = left > 1e-4 ? Math.atan2(dy, dx) : me.heading;
  let speed = want;
  if (last)
    speed = Math.min(
      speed,
      Math.max(me.pace * 0.22, left / (kind.ease * 1.25), Math.sqrt(left * kind.brake)),
    );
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
  // Whoever has to turn far slows down for it, and turns on the spot when the goal lies behind; a boat needs way on.
  if (kind.walker === 'boat') speed *= wide > 1.2 ? 0.4 : 1;
  else if (wide > 0.35) speed *= wide > 1.5 ? 0 : Math.max(0, Math.cos(wide)) ** 2;
  gather(me, speed, dt);
  steer(me, off, dt);
  step(me, dt, g, free);
  noteStuck(me, want, dt);
  return left;
}

/** Comes to a stand, and turns to face a way if there is one. */
export function standStill(me: Being, face: number | null, dt: number, g: Ground): void {
  gather(me, 0, dt);
  const off = face === null ? 0 : turnBetween(me.heading, face);
  if (Math.abs(off) > 0.04 && (me.speed > 0.02 || me.kind.walker !== 'boat')) steer(me, off, dt);
  else me.turning = 0;
  if (me.speed > 0 || me.turning !== 0) step(me, dt, g, me.door !== null);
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
  let mx = Math.cos(me.heading) * me.speed * dt;
  let my = Math.sin(me.heading) * me.speed * dt;
  if (!free && me.speed > 0) {
    const by = me.kind.walker;
    const inside = g.ways.open(by, me.x, me.y);
    if (inside && !g.ways.open(by, me.x + mx, me.y + my) && !swimsOver(me, g, me.x + mx, me.y + my)) {
      // Along the wall, if it can; the speed is that of the way it really makes.
      if (g.ways.open(by, me.x + mx, me.y)) my = 0;
      else if (g.ways.open(by, me.x, me.y + my)) mx = 0;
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

/** A herd on its way through a ford goes where a herd does not walk otherwise. */
function swimsOver(me: Being, g: Ground, x: number, y: number): boolean {
  return me.route.by === 'ford' && me.step?.do === 'go' && g.ways.open('ford', x, y);
}

// ---------------------------------------------------------------- the act of moving

/** Chooses the act that fits the speed and advances it by the ground covered. */
function gait(me: Being, covered: number, dt: number, ids: Ids): void {
  const { kind } = me;
  // Turning on the spot is done with the feet too.
  const shuffled = Math.abs(me.turning) * dt * (0.04 + kind.length * 0.3);
  if (me.speed <= STILL && Math.abs(me.turning) < 0.5) {
    if (me.act.stride > 0 || me.actName === 'walk') me.doAct('stand', ids);
    onTheSpot(me, dt);
    return;
  }
  me.doAct(movingAct(me), ids);
  const { stride, ms } = me.act;
  if (stride > 0) me.phase = (me.phase + Math.max(covered, shuffled) / (stride * me.scale)) % 1;
  else if (ms > 0) me.phase = (me.phase + (dt * 1000) / ms) % 1;
}

function movingAct(me: Being): string {
  const { kind, body } = me;
  const has = (name: string): boolean => !body || body.acts[name] !== undefined;
  if (kind.set === 'boats') return has('row') ? 'row' : 'stand';
  // It goes under while it still glides on.
  if (me.step?.do === 'stay' && me.step.act === 'under') return 'under';
  if (me.sunk > kind.wades) {
    if (has('swim')) return 'swim';
    // Birds paddle as they float.
    if (has('float')) return 'float';
  }
  if (me.sunk > WADES_FROM && has('wade')) return 'wade';
  if (me.bearing && has(me.bearing)) return me.bearing;
  if (me.step?.do === 'go' && me.step.gait && has(me.step.gait)) return me.step.gait;
  for (const { act, speed } of kind.gaits) {
    // It keeps the gait it has until the speed is clearly that of another.
    const limit = me.actName === act ? speed * 1.08 : speed * 0.94;
    if (me.speed <= limit && has(act)) return act;
  }
  const fastest = kind.gaits[kind.gaits.length - 1]?.act ?? 'walk';
  return has(fastest) ? fastest : 'walk';
}

/** Lets an act that is done on the spot go on by the clock. */
export function onTheSpot(me: Being, dt: number): void {
  const { ms, once, stride } = me.act;
  if (stride > 0) return;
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
    // Small boats rock every two seconds, large ones every four.
    const beat = g.seconds * (Math.PI / Math.max(1, kind.length)) + me.seed;
    me.pitch = 0.012 * (0.4 + windy) * Math.sin(beat * 0.8);
    me.roll += (0.025 * (0.4 + windy) * Math.sin(beat) + kind.leans * me.turning * me.speed - me.roll) * k;
    return;
  }
  // To the very end: what still seemed to stand a hair deep in water would go as slowly as one who wades.
  const deep = sinking(me, g.land);
  me.sunk = Math.abs(deep - me.sunk) < 0.001 ? deep : me.sunk + (deep - me.sunk) * k;
  const lean = kind.leans > 0 ? Math.atan((me.speed * me.turning) / EARTH) * kind.leans : 0;
  me.roll += (lean - me.roll) * k;
}

/** How deep the water comes on it: the depth it stands in, or as much of it as lies under water when it swims. */
export function sinking(me: Being, land: Land): number {
  if (me.door) return 0;
  const height = (me.body?.box[2] ?? me.kind.length * 0.6) * me.scale;
  // Gone under the water, down into its hole, or into a crack high up in the wall.
  if (me.actName === 'under') return height * 1.1;
  if (me.z > 0) return 0;
  const depth = land.depthAt(me.x, me.y);
  if (depth <= me.kind.wades) return depth;
  return Math.min(depth, height * me.kind.draws);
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
  let push = 0;
  let heed = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const other = NEAR[k];
    if (other === me || other.room < me.room * TINY) continue;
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
    if (closing <= 0.02) continue;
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

function noteStuck(me: Being, want: number, dt: number): void {
  if (want > 0.02 && me.speed < want * 0.12 && Math.abs(me.turning) < 0.3) me.stuck += dt;
  else me.stuck = Math.max(0, me.stuck - dt * 2);
  if (me.stuck < PATIENCE) return;
  me.stuck = 0;
  me.squeeze = 1.2;
}

/**
 * Two who have come to stand in one another step apart, slowly. Only the one with the higher number moves, or
 * the one who is on the way, so that they do not dance. The tiny get out from under the feet of the large, and quickly.
 */
export function stepApart(me: Being, dt: number, g: Ground): void {
  if (me.door || me.bearer || me.squeeze > 0) return;
  const n = g.crowd.around(me.x, me.y, 0.55, NEAR, 16);
  for (let k = 0; k < n; k++) {
    const other = NEAR[k];
    if (other === me || other.door || other.room < me.room * TINY) continue;
    const tiny = me.room < other.room * TINY;
    const itsTurn =
      other.speed === 0 ? me.speed === 0 && other.who > me.who : other.speed > 0 && me.speed === 0;
    if (itsTurn && !tiny) continue;
    const gap = gapBetween(me, other);
    if (gap >= 0) continue;
    const dx = me.x - other.x;
    const dy = me.y - other.y;
    const d = Math.hypot(dx, dy);
    const far = Math.min(-gap, (tiny ? 0.3 : 0.09) * dt);
    const ux = d > 0.001 ? dx / d : Math.cos(me.who);
    const uy = d > 0.001 ? dy / d : Math.sin(me.who);
    const by = me.kind.walker;
    // Straight away from the other, or along the wall that stands in the way.
    if (g.ways.open(by, me.x + ux * far, me.y + uy * far)) {
      me.x += ux * far;
      me.y += uy * far;
    } else if (g.ways.open(by, me.x - uy * far, me.y + ux * far)) {
      me.x -= uy * far;
      me.y += ux * far;
    } else continue;
    if (me.speed === 0) {
      me.claimX = me.x;
      me.claimY = me.y;
    }
    // A step to the side is a step too.
    if (me.act.stride > 0) me.phase = (me.phase + far / (me.act.stride * me.scale)) % 1;
  }
}
