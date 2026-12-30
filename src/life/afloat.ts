// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a boat moves. She has neither feet nor a brake: her crew or the wind drives her through the water, the stream
// takes the water along and her with it, and what way she has on she keeps for a good while. She comes round in a
// curve, and to get to a point across the stream she points above it. Into her berth poles and ropes bring her,
// slowly. Numbers: docs/research/life/nature-in-numbers.md 6.
import type { Being } from './being';
import { hullOf } from './kinds/boats';
import type { Helm } from './steps';
import { turnBetween } from './walk';

/** The longest step in which a hull is moved, in seconds. */
const STEP = 0.1;
/** Seconds in which two thirds of a change of the stream are felt by a hull, and of a change of the rudder. */
const TAKES = 2.5;
const ANSWERS = 0.9;
/** Radians a second of turn for each radian that she is off her course. */
const STEERS = 0.4;
/** With way on she comes round in a curve so many times as wide as she is long. */
const CURVE = 2.5;
/** Poles and ropes move a boat no faster than that, in tiles a second: half a metre. */
const WARPS = 0.1;
/** She lies in her berth when she is so near to her place, so nearly turned as she shall be, and hardly moves. */
const LIES = { far: 0.03, off: 0.06, speed: 0.02 };

const within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

/** Moves a boat for so many seconds as her helm says. */
export function glide(me: Being, helm: Helm, seconds: number): void {
  const n = Math.max(1, Math.ceil(seconds / STEP - 1e-6));
  for (let k = 0; k < n; k++) {
    if (helm.berth === null) runs(me, helm, seconds / n);
    else warps(me, helm, helm.berth, seconds / n);
  }
  me.speed = Math.hypot(
    me.driftX + me.through * Math.cos(me.heading),
    me.driftY + me.through * Math.sin(me.heading),
  );
}

/** Puts her at once where she would be before long: in her berth, or under way with the pace that she keeps. */
export function putAfloat(me: Being, helm: Helm): void {
  me.turning = 0;
  if (helm.berth !== null) {
    me.x = helm.x;
    me.y = helm.y;
    me.heading = helm.berth;
    me.driftX = 0;
    me.driftY = 0;
    me.through = 0;
  } else {
    me.driftX = helm.streamX;
    me.driftY = helm.streamY;
    me.through = helm.through;
    me.heading = courseTo(me, helm);
  }
  glide(me, helm, 0);
}

/** Whether she lies in her berth. */
export function lies(me: Being, helm: Helm): boolean {
  return (
    helm.berth !== null &&
    me.speed < LIES.speed &&
    me.distanceTo(helm.x, helm.y) < LIES.far &&
    Math.abs(turnBetween(me.heading, helm.berth)) < LIES.off
  );
}

/** The way she has to point to come to her goal, unless her crew holds her otherwise: into the stream, by as much as it sets her off. */
function courseTo(me: Being, { x, y, through, points }: Helm): number {
  if (points !== null) return points;
  const far = me.distanceTo(x, y);
  if (far < 0.05) return me.heading;
  const tx = (x - me.x) / far;
  const ty = (y - me.y) / far;
  const across = me.driftY * tx - me.driftX * ty;
  const drives = Math.max(me.through, through * 0.5);
  return Math.atan2(ty, tx) + (drives > 0.02 ? Math.asin(within(-across / drives, 0.97)) : 0);
}

/**
 * Let go by poles and ropes she goes on over the ground as she went, or stays where she is: but the water runs past her,
 * and so she has way on through it. If her bow points up the river the stream takes a while to carry her down.
 */
function letGo(me: Being, { streamX, streamY }: Helm): void {
  const [c, s] = [Math.cos(me.heading), Math.sin(me.heading)];
  me.through = (me.driftX - streamX) * c + (me.driftY - streamY) * s;
  me.driftX -= me.through * c;
  me.driftY -= me.through * s;
}

/** Under way. */
function runs(me: Being, helm: Helm, dt: number): void {
  const { kind } = me;
  if (me.through === 0) letGo(me, helm);
  // The water takes her along with it, but not at once: she has weight.
  const taken = 1 - Math.exp(-dt / TAKES);
  me.driftX += (helm.streamX - me.driftX) * taken;
  me.driftY += (helm.streamY - me.driftY) * taken;
  const off = turnBetween(me.heading, courseTo(me, helm));
  const most = kind.turn + Math.abs(me.through) / (CURVE * kind.length);
  me.turning += (within(off * STEERS, most) - me.turning) * (1 - Math.exp(-dt / ANSWERS));
  me.heading += me.turning * dt;
  const goal = helm.through * Math.max(0.25, Math.cos(off));
  if (goal > me.through) me.through += (goal - me.through) * (1 - Math.exp(-dt / kind.ease));
  else {
    // The water takes her way from her, the more of it the faster she goes; her crew can help it with oars and poles.
    const helped = helm.driven ? kind.brake : 0;
    const lost = (me.through * me.through) / hullOf(kind).glides + helped;
    me.through = Math.max(goal, me.through - lost * dt);
  }
  me.x += (me.driftX + me.through * Math.cos(me.heading)) * dt;
  me.y += (me.driftY + me.through * Math.sin(me.heading)) * dt;
}

/** Brought into her berth, or held there while the water rises and falls: `drift` is now all the way that she has over the ground. */
function warps(me: Being, helm: Helm, berth: number, dt: number): void {
  me.driftX += me.through * Math.cos(me.heading);
  me.driftY += me.through * Math.sin(me.heading);
  me.through = 0;
  const { turn, brake } = me.kind;
  const dx = helm.x - me.x;
  const dy = helm.y - me.y;
  const far = Math.hypot(dx, dy);
  const off = turnBetween(me.heading, berth);
  // Both are done at the same time, the way and the turn; and gently at the end.
  const time = Math.max(far / WARPS, Math.abs(off) / (turn * 0.8), 0.01);
  const gentle = brake * 2;
  const v = Math.min(far / time, Math.sqrt(gentle * far), far * 1.5);
  const share = far > 1e-5 ? v / far : 0;
  const ex = dx * share - me.driftX;
  const ey = dy * share - me.driftY;
  const change = Math.hypot(ex, ey);
  const k = Math.min(1, (gentle * 2 * dt) / Math.max(1e-6, change));
  me.driftX += ex * k;
  me.driftY += ey * k;
  const rate = Math.sign(off) * Math.min(Math.abs(off) / time, Math.abs(off) * 0.8);
  me.turning += (rate - me.turning) * (1 - Math.exp(-dt / ANSWERS));
  me.heading += me.turning * dt;
  me.x += me.driftX * dt;
  me.y += me.driftY * dt;
}

/** How far a point of a boat's frame is outside of her hull, seen from above, in tiles; below 0: so far within her rail. */
export function outOf({ length, breadth }: Being, ahead: number, side: number): number {
  const half = length / 2;
  const along = Math.abs(ahead) / half;
  if (along >= 1) return Math.hypot((along - 1) * half, side);
  return Math.abs(side) - (breadth / 2) * (1 - along * along * along * along);
}
