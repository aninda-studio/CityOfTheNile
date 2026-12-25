// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a body moves through the air: it springs up, climbs, leans into its turns as far as its speed asks,
// beats its wings and glides by turns, and comes down against the wind, slower and slower.
import type { Being } from './being';
import type { Flight } from './kinds';
import type { Fly } from './steps';
import type { Weather } from './types';
import { type Ground, onTheSpot, turnBetween } from './walk';

/** The pull of the earth in tiles a second, each second: with it a bank of 45 degrees turns the way. */
const EARTH = 9.81 / 4.6;
/** Tiles before the place to land at which a bird turns into the wind. */
const APPROACH = 2.4;
/** Share of the cruising speed with which it touches down. */
const TOUCH = 0.22;

/** Takes wing. */
export function takeOff(me: Being): void {
  me.air = true;
  me.coming = false;
  me.flightTime = 0;
  me.speed = Math.max(me.speed, (me.kind.flight?.speed ?? 1) * 0.25);
  me.sunk = 0;
}

/** Flies on; returns true when it has settled. */
export function flyOn(me: Being, to: Fly, dt: number, weather: Weather, g: Ground): boolean {
  const wing = me.kind.flight;
  if (!wing) return true;
  me.flightTime += dt;
  // The wind blows towards `heading`; a bird lands facing it, so it comes from the side to which the wind blows.
  const wx = Math.cos(weather.heading);
  const wy = Math.sin(weather.heading);
  const far = Math.hypot(to.x - me.x, to.y - me.y);
  // One that circles its place for too long gives up the fine approach.
  const late = me.flightTime > 14 + (far / wing.speed) * 2;
  const ax = to.x + wx * APPROACH;
  const ay = to.y + wy * APPROACH;
  if (!me.coming && (late || Math.hypot(ax - me.x, ay - me.y) < 1.1 || far < 1.2)) me.coming = true;
  const tx = me.coming ? to.x : ax;
  const ty = me.coming ? to.y : ay;
  const height = Math.min(wing.height, 0.9 + Math.hypot(ax - me.x, ay - me.y) * 0.3);

  const slow = me.coming ? Math.max(TOUCH, Math.min(0.75, 0.16 + far * 0.24)) : 1;
  const follows = Math.cos(me.heading - weather.heading) * weather.wind * 0.12;
  const want = wing.speed * slow * (1 + (me.coming ? 0 : follows));
  me.speed += (want - me.speed) * (1 - Math.exp(-dt / 0.55));
  const off = turnBetween(me.heading, Math.atan2(ty - me.y, tx - me.x));
  const most = me.coming
    ? Math.max(2.2, EARTH / me.speed)
    : (EARTH * (late ? 3 : 1.1)) / Math.max(0.4, me.speed);
  const rate = Math.max(-most, Math.min(most, off * 2.4));
  me.heading += rate * dt;
  me.turning = rate;
  me.x += Math.cos(me.heading) * me.speed * dt;
  me.y += Math.sin(me.heading) * me.speed * dt;

  const before = me.z;
  const aim = me.coming ? to.z + far * 0.42 : height;
  const rise = Math.max(-wing.climb * 1.2, Math.min(wing.climb, (aim - me.z) * 2.2));
  me.z = Math.max(0, me.z + rise * dt);
  const ease = 1 - Math.exp(-dt * 5);
  me.roll += (Math.atan((me.speed * me.turning) / EARTH) * 0.9 - me.roll) * ease;
  me.pitch += (Math.atan2(me.z - before, Math.max(0.001, me.speed * dt)) * 0.7 - me.pitch) * ease;
  me.doAct(wingAct(me, wing, rise, far, g), g.ids);
  // Beats that are measured by the way go with it, as steps do.
  if (me.act.stride > 0) me.phase = (me.phase + (me.speed * dt) / (me.act.stride * me.size)) % 1;
  else onTheSpot(me, dt);
  if (!me.coming || far > Math.max(0.1, me.speed * dt * 1.2)) return false;
  touchDown(me, to);
  return true;
}

/** The act of the wings. What a kind's body cannot do is done with the plain beat. */
function wingAct(me: Being, wing: Flight, rise: number, far: number, g: Ground): string {
  if (me.coming)
    return far < 0.7 && me.can('land', g.ids) ? 'land' : me.can('glide', g.ids) ? 'glide' : 'fly';
  if (rise > wing.climb * 0.6 && me.flightTime < 1.4 && me.can('rise', g.ids)) return 'rise';
  // Some beats, a glide, some beats: a bar of three seconds, its own for every bird.
  const bar = (me.flightTime / 3 + me.temper.lively) % 1;
  return rise < wing.climb * 0.3 && bar > 1 - wing.glide && me.can('glide', g.ids) ? 'glide' : 'fly';
}

function touchDown(me: Being, to: Fly): void {
  me.z = to.z;
  me.air = false;
  me.speed = 0;
  me.turning = 0;
  me.pitch = 0;
  me.roll = 0;
}
