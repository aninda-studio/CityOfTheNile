// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a body moves through the air: it springs up, climbs, leans into its turns as far as its speed asks,
// beats its wings and glides by turns, and comes down against the wind, slower and slower. Others stay up:
// a kite goes round in slow circles, a swallow darts to and fro, a kestrel hangs on one spot.
import type { Being } from './being';
import type { Flight } from './kinds';
import { mps } from './kinds/kind';
import { scatter } from './scatter';
import type { Fly, Leap, Point, Soar } from './steps';
import type { Weather } from './types';
import { type Ground, onTheSpot, turnBetween } from './walk';

/** The pull of the earth in tiles a second, each second: with it a bank of 45 degrees turns the way. */
const EARTH = 9.81 / 4.6;
/** Tiles before the place to land at which a bird turns into the wind; and at which it lets itself down. */
const APPROACH = 2.4;
const LAST = 0.16;
/** Share of the cruising speed with which it touches down. */
const TOUCH = 0.22;
/** Seconds of its approach after which it takes the straight way down. */
const PATIENCE = 2.2;
/** How high above its place it is where its approach begins, in tiles; and what a tile more on the way there adds. */
const COMES_IN = 0.9;
const SLOPE = 0.3;
/**
 * How fast it lets itself down at most, in tiles a second. Vultures that came down quickly from some hundred metres
 * sank by 8.3 metres a second at the utmost (docs/research/life/birds.md, 1).
 */
const SINKS = mps(6);
/** What the wind adds to the way over the ground of one who flies with it, as a share of its speed. */
const DRIFT = 0.12;

/** Takes wing. */
export function takeOff(me: Being): void {
  me.air = true;
  me.coming = false;
  me.winds = 0;
  me.flightTime = 0;
  me.speed = Math.max(me.speed, (me.kind.flight?.speed ?? 1) * 0.25);
  me.sunk = 0;
  me.afloat = false;
  me.aimIn = 0;
}

/** Flies on; returns true when it has settled. */
export function flyOn(me: Being, to: Fly, dt: number, weather: Weather, g: Ground): boolean {
  const wing = me.kind.flight;
  if (!wing) return true;
  me.flightTime += dt;
  if (to.plunge) return plunge(me, wing, to, dt, g);
  if (to.through) return through(me, wing, to, dt, weather, g);
  // The wind blows towards `heading`; a bird lands facing it, so it comes from the side to which the wind blows.
  const wx = Math.cos(weather.heading);
  const wy = Math.sin(weather.heading);
  const far = Math.hypot(to.x - me.x, to.y - me.y);
  // Whoever has missed the spot by a little does not go round it for ever: it flutters over and lets itself down.
  if (me.coming) me.aimIn += dt;
  if (me.coming && far < LAST + Math.max(0, me.aimIn - PATIENCE) * 0.2) return setDown(me, to, far, dt, g);
  // One that circles its place for too long gives up the fine approach.
  const late = me.flightTime > 14 + (far / wing.speed) * 2;
  const ax = to.x + wx * APPROACH;
  const ay = to.y + wy * APPROACH;
  const off = Math.hypot(ax - me.x, ay - me.y);
  if (!me.coming) {
    const high = me.z - to.z;
    // From high above its place no bird drops like a stone: it goes round and round until it is low enough. (Whoever
    // comes down a slope at speed is always a little above it.)
    const slope = COMES_IN + off * SLOPE * 1.3 + me.speed * 0.15;
    if (!me.winds && high > slope + 0.3) me.winds = wayRound(me);
    const before = Math.cos(me.heading) * (to.x - me.x) + Math.sin(me.heading) * (to.y - me.y);
    const there = off < 1.1 && (!me.winds || before > far * 0.3);
    if (high < 0.8 + far * 0.8 && (late || there || far < 1.2)) {
      me.coming = true;
      me.aimIn = 0;
    } else if (me.winds) {
      windDown(me, wing, to.z + COMES_IN, { x: ax, y: ay }, dt, weather, g);
      return false;
    }
  }
  const tx = me.coming ? to.x : ax;
  const ty = me.coming ? to.y : ay;
  const height = Math.min(to.high || wing.height, to.z + COMES_IN + off * SLOPE);
  // It spreads its tail and brakes: fast fliers more, so that all come in at about the same speed.
  const slow = me.coming ? Math.max(TOUCH, Math.min(0.75, 0.16 + far * 0.24)) : 1;
  const want = me.coming
    ? Math.min(wing.speed * slow, 0.45 + far * 0.75)
    : wing.speed * windOver(me, weather);
  const most = me.coming
    ? Math.max(2.4, EARTH / Math.max(0.1, me.speed))
    : (EARTH * (late ? 3 : wing.agile)) / Math.max(0.4, me.speed);
  const rise = onTheWing(
    me,
    wing,
    Math.atan2(ty - me.y, tx - me.x),
    want,
    me.coming ? to.z + far * 0.42 : height,
    most,
    dt,
    1,
    SINKS,
  );
  beat(me, wingAct(me, wing, rise, far, g), dt, g);
  return false;
}

/** Which way round one goes that winds down: as it is turning already, else as all of its company do. */
const wayRound = (me: Being): number =>
  Math.abs(me.turning) > 0.05 ? Math.sign(me.turning) : scatter(me.company.seed, 32) < 0.5 ? 1 : -1;

/**
 * Round and round on still wings, lower and lower. The ring touches the beginning of its approach, so that it comes
 * there against the wind.
 */
function windDown(
  me: Being,
  wing: Flight,
  height: number,
  at: Point,
  dt: number,
  weather: Weather,
  g: Ground,
): void {
  const speed = wing.speed * wing.sails * windOver(me, weather);
  const pull = EARTH * wing.agile;
  const r = Math.max(0.8, (1.3 * speed * speed) / pull);
  const x = at.x + Math.sin(weather.heading) * r * me.winds;
  const y = at.y - Math.cos(weather.heading) * r * me.winds;
  const towards = alongTheRing(me, x, y, r, me.winds);
  onTheWing(me, wing, towards, speed, height, pull / Math.max(0.4, me.speed), dt, 1, SINKS);
  const act = ['soar', 'glide'].find((name) => me.can(name, g.ids)) ?? 'fly';
  beat(me, act, dt, g);
}

/**
 * Through the air without wings, as a stone that is thrown: `time` seconds after it sprang. Out of the water it
 * comes as it went in, a hand's breadth at a time. Returns true when it is down.
 */
export function leapOn(me: Being, to: Leap, time: number): boolean {
  const { from } = to;
  const deep = from.z - from.sunk;
  const end = to.z - from.sunk;
  const top = Math.max(from.z, to.z) + to.high;
  const rises = Math.sqrt((2 * (top - deep)) / EARTH);
  const all = rises + Math.sqrt((2 * (top - end)) / EARTH);
  const t = Math.min(time, all);
  const share = t / all;
  const z = deep + EARTH * t * (rises - t / 2);
  me.x = from.x + (to.x - from.x) * share;
  me.y = from.y + (to.y - from.y) * share;
  me.z = Math.max(0, z);
  me.sunk = Math.max(0, -z);
  me.speed = Math.hypot(to.x - from.x, to.y - from.y) / all;
  me.pitch = Math.atan2(EARTH * (rises - t), Math.max(0.2, me.speed));
  me.phase = share * 0.999;
  if (time < all) return false;
  me.z = to.z;
  me.pitch = 0;
  return true;
}

/** The last hand's breadth: it lets itself down onto the very spot, be it a bough, a post or the edge of a roof. */
function setDown(me: Being, to: Fly, far: number, dt: number, g: Ground): boolean {
  const down = me.z - to.z;
  const left = Math.hypot(far, down);
  me.speed += (0.18 + left * 0.5 - me.speed) * (1 - Math.exp(-dt * 6));
  const goes = me.speed * dt;
  if (left <= goes || left < 0.004) {
    me.x = to.x;
    me.y = to.y;
    touchDown(me, to, g);
    return true;
  }
  const ease = 1 - Math.exp(-dt * 6);
  if (far > 0.06) me.heading += turnBetween(me.heading, Math.atan2(to.y - me.y, to.x - me.x)) * ease;
  me.x += ((to.x - me.x) / left) * goes;
  me.y += ((to.y - me.y) / left) * goes;
  me.z -= Math.min(SINKS * dt, down * Math.min(1, (goes / left) * 1.6));
  me.turning = 0;
  me.roll -= me.roll * ease;
  me.pitch += (0.5 - me.pitch) * ease;
  beat(me, me.can('land', g.ids) ? 'land' : 'fly', dt, g);
  return false;
}

/** On to a point in the air and past it. */
function through(me: Being, wing: Flight, to: Fly, dt: number, weather: Weather, g: Ground): boolean {
  const dx = to.x - me.x;
  const dy = to.y - me.y;
  const most = (EARTH * wing.agile) / Math.max(0.4, me.speed);
  const speed = wing.speed * windOver(me, weather);
  const rise = onTheWing(me, wing, Math.atan2(dy, dx), speed, to.z, most, dt);
  beat(me, wingAct(me, wing, rise, 99, g), dt, g);
  const far = Math.hypot(dx, dy);
  // A point that it has flown past at a little distance has been reached too.
  const past = dx * Math.cos(me.heading) + dy * Math.sin(me.heading) < 0 && far < 3;
  return past || far < Math.max(0.35, me.speed * dt * 1.5);
}

/** Straight down onto the point, faster and faster. */
function plunge(me: Being, wing: Flight, to: Fly, dt: number, g: Ground): boolean {
  const dx = to.x - me.x;
  const dy = to.y - me.y;
  const dz = to.z - me.z;
  const far = Math.hypot(dx, dy, dz);
  me.speed = Math.min(wing.speed * 1.4, me.speed + EARTH * dt);
  const goes = me.speed * dt;
  if (far <= goes || far < 0.03) {
    me.x = to.x;
    me.y = to.y;
    me.z = to.z;
    if (!to.through) touchDown(me, to, g);
    return true;
  }
  me.x += (dx / far) * goes;
  me.y += (dy / far) * goes;
  me.z = Math.max(0, me.z + (dz / far) * goes);
  if (Math.hypot(dx, dy) > 0.05) me.heading = Math.atan2(dy, dx);
  me.turning = 0;
  me.roll *= Math.exp(-dt * 8);
  me.pitch += (Math.atan2(dz, Math.hypot(dx, dy)) - me.pitch) * (1 - Math.exp(-dt * 9));
  beat(me, 'dive', dt, g);
  return false;
}

/** Keeps to the air over a point or over somebody. When to stop is asked in town.ts. */
export function soarOn(me: Being, to: Soar, dt: number, weather: Weather, g: Ground): void {
  const wing = me.kind.flight;
  if (!wing) return;
  me.flightTime += dt;
  const x = to.over?.x ?? to.x;
  const y = to.over?.y ?? to.y;
  if (to.way === 'hang') hang(me, wing, x, y, to.z, dt, weather, g);
  else if (to.way === 'dart') dart(me, wing, to, x, y, dt, weather, g);
  else goRound(me, wing, to, x, y, dt, weather, g);
}

/** The radius that one keeps among others that circle over the same place, and the way round. */
export const roundOf = (me: Being, to: Soar): number => to.radius * (0.7 + 0.6 * scatter(me.seed, 31));
export const sideOf = (me: Being, to: Soar): number => to.side || (scatter(me.seed, 32) < 0.5 ? 1 : -1);

/** The heading that keeps one on a ring round a point, or brings it there. */
function alongTheRing(me: Being, x: number, y: number, r: number, side: number): number {
  const [dx, dy] = [x - me.x, y - me.y];
  // 0 on the ring, 1 far outside it, below 0 within.
  const off = Math.max(-0.6, Math.min(1, (Math.hypot(dx, dy) - r) / r));
  return Math.atan2(dy, dx) - side * (Math.PI / 2) * (off > 0 ? 1 - off : 1 - off * 0.7);
}

/** Slow circles on spread wings. Each keeps its own radius and height, so that no two fly the same ring. */
function goRound(
  me: Being,
  wing: Flight,
  to: Soar,
  x: number,
  y: number,
  dt: number,
  weather: Weather,
  g: Ground,
): void {
  const speed = wing.speed * wing.sails * windOver(me, weather);
  const most = (EARTH * wing.agile) / Math.max(0.4, me.speed);
  const height = to.z * (0.85 + 0.3 * scatter(me.seed, 33));
  const towards = alongTheRing(me, x, y, roundOf(me, to), sideOf(me, to));
  const rise = onTheWing(me, wing, towards, speed, height, most, dt);
  const act = wingAct(me, wing, rise, 99, g);
  beat(me, act === 'glide' && me.can('soar', g.ids) ? 'soar' : act, dt, g);
}

/** To and fro after flies: straight on for a moment, then sharply round, now high, now a hand above the ground. */
function dart(
  me: Being,
  wing: Flight,
  to: Soar,
  x: number,
  y: number,
  dt: number,
  weather: Weather,
  g: Ground,
): void {
  me.aimIn -= dt;
  if (me.aimIn <= 0 || Math.hypot(me.aimX - me.x, me.aimY - me.y) < 0.4) {
    const a = me.dice.roll() * Math.PI * 2;
    const r = to.radius * Math.sqrt(me.dice.roll());
    me.aimX = x + Math.cos(a) * r;
    me.aimY = y + Math.sin(a) * r;
    me.aimZ = Math.max(0.05, to.z * me.dice.between(0.12, 1));
    me.aimIn = me.dice.between(0.5, 2.2);
  }
  const speed = wing.speed * (0.75 + 0.25 * me.temper.lively) * windOver(me, weather);
  const most = (EARTH * wing.agile * 2) / Math.max(0.4, me.speed);
  const rise = onTheWing(me, wing, Math.atan2(me.aimY - me.y, me.aimX - me.x), speed, me.aimZ, most, dt, 1.8);
  beat(me, wingAct(me, wing, rise, 99, g), dt, g);
}

/** Flies to a point in the air and hangs there, head to the wind, wings beating fast. */
function hang(
  me: Being,
  wing: Flight,
  x: number,
  y: number,
  z: number,
  dt: number,
  weather: Weather,
  g: Ground,
): void {
  const dx = x - me.x;
  const dy = y - me.y;
  const far = Math.hypot(dx, dy);
  if (far > 0.35) {
    const speed = wing.speed * Math.min(1, 0.25 + far * 0.3);
    const rise = onTheWing(me, wing, Math.atan2(dy, dx), speed, z, 4, dt);
    beat(me, wingAct(me, wing, rise, 99, g), dt, g);
    return;
  }
  const k = 1 - Math.exp(-dt * 2.5);
  const sway = 0.05 * Math.sin(me.flightTime * 1.7 + me.seed);
  me.x += (dx + sway) * k;
  me.y += dy * k;
  me.z += (z - me.z + sway * 0.6) * k;
  me.speed *= Math.exp(-dt * 4);
  me.heading += turnBetween(me.heading, weather.heading + Math.PI) * k;
  me.turning = 0;
  me.roll += (sway - me.roll) * k;
  me.pitch -= me.pitch * k;
  beat(me, 'hover', dt, g);
}

const windOver = (me: Being, weather: Weather): number =>
  1 + Math.cos(me.heading - weather.heading) * weather.wind * DRIFT;

/**
 * Turns towards a heading as sharply as `most` lets it, gains or loses speed and height, and moves on. Returns
 * how fast it climbs, tiles a second. `quick`: how much faster than usual it changes its height; `sinks`: how fast
 * it loses it at most.
 */
function onTheWing(
  me: Being,
  wing: Flight,
  towards: number,
  speed: number,
  height: number,
  most: number,
  dt: number,
  quick = 1,
  sinks = wing.climb * 1.2 * quick,
): number {
  me.speed += (speed - me.speed) * (1 - Math.exp(-dt / 0.55));
  const rate = Math.max(-most, Math.min(most, turnBetween(me.heading, towards) * 2.4 * quick));
  me.heading += rate * dt;
  if (me.heading > Math.PI) me.heading -= Math.PI * 2;
  else if (me.heading < -Math.PI) me.heading += Math.PI * 2;
  me.turning = rate;
  me.x += Math.cos(me.heading) * me.speed * dt;
  me.y += Math.sin(me.heading) * me.speed * dt;

  const before = me.z;
  const rise = Math.max(-sinks, Math.min(wing.climb * quick, (height - me.z) * 2.2 * quick));
  me.z = Math.max(0, me.z + rise * dt);
  const ease = 1 - Math.exp(-dt * 5);
  me.roll += (Math.atan((me.speed * me.turning) / EARTH) * 0.9 - me.roll) * ease;
  me.pitch += (Math.atan2(me.z - before, Math.max(0.001, me.speed * dt)) * 0.7 - me.pitch) * ease;
  return rise;
}

/** Tiles a second downwards at which a bird leaves off beating its wings. */
const GOES_DOWN = -0.35;
/** Acts of beating wings, and how much quicker than in level flight they beat. */
const BEATS: Readonly<Record<string, number>> = { fly: 1, rise: 1.25, land: 1.3, hover: 1.4 };

/** Shows an act of the wings and lets it go on: so many beats a second as its kind has, or by the act's own time. */
function beat(me: Being, act: string, dt: number, g: Ground): void {
  me.doAct(act, g.ids);
  const quick = BEATS[me.act.name];
  const beats = me.kind.flight?.beats ?? 0;
  if (quick && beats > 0 && !me.act.once)
    me.phase = (me.phase + beats * quick * (0.94 + 0.12 * me.temper.lively) * dt) % 1;
  else onTheSpot(me, dt);
}

/** The act of the wings. What a kind's body cannot do is done with the plain beat. */
function wingAct(me: Being, wing: Flight, rise: number, far: number, g: Ground): string {
  if (me.coming)
    return far < 0.7 && me.can('land', g.ids) ? 'land' : me.can('glide', g.ids) ? 'glide' : 'fly';
  if (rise > wing.climb * 0.6 && me.flightTime < 1.4 && me.can('rise', g.ids)) return 'rise';
  // Whoever loses height quickly holds its wings still.
  if (rise < GOES_DOWN && me.can('glide', g.ids)) return 'glide';
  // Some beats, a glide, some beats: a bar of three seconds, its own for every bird.
  const bar = (me.flightTime / wing.bar + me.temper.lively) % 1;
  return rise < wing.climb * 0.3 && bar > 1 - wing.glide && me.can('glide', g.ids) ? 'glide' : 'fly';
}

function touchDown(me: Being, to: Fly, g: Ground): void {
  me.z = to.z;
  me.air = false;
  me.speed = 0;
  me.turning = 0;
  me.pitch = 0;
  me.roll = 0;
  me.doAct('stand', g.ids);
}
