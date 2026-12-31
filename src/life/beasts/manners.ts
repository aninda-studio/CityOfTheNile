// SPDX-License-Identifier: GPL-3.0-or-later
//
// What birds do on the ground and on the water, each in the manner of its kind: the ibis walks and probes,
// the heron stands like a post and stabs, the plover runs and stops dead, the duck floats and dips.
// From the cards in docs/research/life/birds.md; the seconds are guesses that look right.
import type { Being } from '../being';
import { go, type Row, stay } from '../steps';
import { FIELDS, hasABite, nextBite } from './common';
import type { Flock } from './flock';

export type Manner = 'probe' | 'sweep' | 'stalk' | 'run' | 'pick' | 'graze' | 'hop' | 'swim' | 'dive';

/** Lives as its kind does until the flock flies on (`same` is no longer so). */
export type LivesSo = (me: Being, flock: Flock, same: () => boolean) => Row;

/**
 * The next step over the ground: towards its own place in the flock when that has moved on, else a little
 * way before it. Null when there is nowhere to step.
 */
function nextStep(me: Being, flock: Flock, least: number, most: number): { x: number; y: number } | null {
  const { dice } = me;
  const own = flock.ownPlace(me);
  const far = me.distanceTo(own.x, own.y);
  const strays = far > 0.45;
  for (let k = 0; k < 5; k++) {
    const straight = strays ? Math.atan2(own.y - me.y, own.x - me.x) : me.heading;
    const a = straight + (dice.roll() - 0.5) * (strays ? 0.9 : 1.6) * (1 + k * 0.6);
    const r = dice.between(least, most) * (strays && far > 1.2 ? 1.6 : 1);
    const x = me.x + Math.cos(a) * r;
    const y = me.y + Math.sin(a) * r;
    if (!flock.passes(me, x, y) || flock.town.taken(x, y, me.room + 0.015)) continue;
    // Round somebody who stands before it there may be a pool.
    if (flock.town.clearTo(me, x, y)) return { x, y };
  }
  return null;
}

/** What all of them do between bites: look up, put their feathers in order, sleep through the heat. */
function* between(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  yield* flock.finds(me);
  if (flock.resting) {
    yield stay(me.dice.chance(0.6) ? 'sleep' : 'preen', me.dice.between(6, 16), 'rest', { until });
    return;
  }
  const roll = me.dice.roll();
  // In every flock some keep watch while the others feed.
  if (roll < 0.09) yield stay('alert', me.dice.between(1, 2.8), 'watch', { until });
  else if (roll < 0.16) yield stay('preen', me.dice.between(3, 8), 'preen', { until });
}

function* probe(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  while (same()) {
    yield* between(me, flock, same);
    if (flock.resting) continue;
    yield stay('probe', me.dice.between(1.7, 5), 'probe', { until });
    const next = nextStep(me, flock, 0.1, 0.34);
    if (next && same()) yield go(next, 'probe', { near: 0.04, pace: 0.9, deep: flock.brink });
  }
}

/** Spoonbills and avocets walk through the shallows without a stop and swing the open bill from side to side. */
function* sweep(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  while (same()) {
    yield* between(me, flock, same);
    if (flock.resting) continue;
    yield stay('sweep', me.dice.between(1, 2.4), 'sweep', { until });
    const next = nextStep(me, flock, 0.2, 0.55);
    if (next && same()) yield go(next, 'sweep', { near: 0.05, pace: 1.1, deep: flock.brink });
  }
}

/** A heron: for half a minute it might be a stick. One slow step; then the bill has shot out and is back. */
function* stalk(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  const { dice } = me;
  while (same()) {
    if (flock.resting) {
      yield* between(me, flock, same);
      continue;
    }
    yield* flock.finds(me);
    yield stay(dice.chance(0.7) ? 'alert' : 'stand', dice.between(6, 24), 'stalk', { until });
    for (let k = 1 + Math.floor(dice.roll() * 3); k > 0 && same(); k--) {
      const next = nextStep(me, flock, 0.07, 0.2);
      if (next) yield go(next, 'stalk', { near: 0.03, pace: 0.7, deep: flock.brink });
      yield stay('alert', dice.between(0.6, 2.2), 'stalk', { until });
    }
    if (same() && dice.chance(0.45)) {
      yield stay('peck', 1.1, 'strike');
      if (dice.chance(0.5)) yield stay('drink', 1.6, 'swallow');
    }
    if (dice.chance(0.08)) yield stay('preen', dice.between(5, 12), 'preen', { until });
  }
}

/** Plovers, lapwings, wagtails and larks run a few steps, stop dead, look, and tip forward. */
function* run(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  const { dice } = me;
  while (same()) {
    yield* between(me, flock, same);
    if (flock.resting) continue;
    const next = nextStep(me, flock, 0.18, 0.7);
    if (next) yield go(next, 'run', { near: 0.05, pace: dice.between(1.6, 2.8), deep: flock.brink });
    yield stay('alert', dice.between(0.4, 1.7), 'look', { until });
    if (same() && dice.chance(0.6)) yield stay('peck', dice.between(0.9, 1.8), 'peck', { until });
  }
}

/** Crows, doves, cranes, quail, vultures: a few steps, a few pecks. */
function* pick(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  while (same()) {
    yield* between(me, flock, same);
    if (flock.resting) continue;
    yield stay('peck', me.dice.between(1.2, 4.2), 'peck', { until });
    const next = nextStep(me, flock, 0.05, 0.3);
    if (next && same()) yield go(next, 'peck', { near: 0.03, deep: flock.brink });
  }
}

/** Geese graze like sheep: the head stays down over the same few blades, then two steps, and down again. */
function* graze(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  const { dice } = me;
  while (same()) {
    yield* between(me, flock, same);
    if (flock.resting) continue;
    if (hasABite(me, flock.town, FIELDS)) yield stay('graze', dice.between(5, 15), 'graze', { until });
    else yield stay(dice.chance(0.5) ? 'stand' : 'preen', dice.between(2, 6), 'rest', { until });
    const next = nextBite(me, flock.town, FIELDS, 0.06, 0.24) ?? nextStep(me, flock, 0.1, 0.4);
    if (next && same()) yield go(next, 'graze', { near: 0.03, pace: 0.8 });
  }
}

/** Sparrows are never still: two hops, a peck, up and down again a hand farther on. */
function* hop(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  while (same()) {
    yield stay('peck', me.dice.between(0.5, 1.8), 'peck', { until });
    const next = nextStep(me, flock, 0.03, 0.16);
    if (next && same()) yield go(next, 'peck', { near: 0.02, pace: 1.3, deep: flock.brink });
    if (me.dice.chance(0.12)) yield stay('alert', me.dice.between(0.4, 1.4), 'look', { until });
  }
}

/** Ducks and geese on the water: they drift, paddle on, dip their heads, stand on them. */
function* swim(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  const { dice } = me;
  while (same()) {
    yield* flock.finds(me);
    if (flock.resting) {
      yield stay(dice.chance(0.5) ? 'float' : 'doze', dice.between(8, 18), 'rest', { until });
      continue;
    }
    const roll = dice.roll();
    if (roll < 0.4) yield stay('dabble', dice.between(1.8, 5), 'dabble', { until });
    else if (roll < 0.5) yield stay('preen', dice.between(3, 7), 'preen', { until });
    else yield stay('float', dice.between(2, 8), 'float', { until });
    const next = nextStep(me, flock, 0.15, 0.8);
    if (next && same()) yield go(next, 'swim', { near: 0.08, pace: dice.between(0.6, 1.1) });
  }
}

/** Tiles of water that hide whoever dives, about knee-deep to a man, also when it falls a little meanwhile [guess]. */
const HIDES = 0.08;

/** Coots and cormorants go under: a small leap, a ring, nothing; and up again some way off. */
function* dive(me: Being, flock: Flock, same: () => boolean): Row {
  const until = flock.leavesOff(me, same);
  const { dice } = me;
  const { land } = flock.town;
  while (same()) {
    yield* flock.finds(me);
    const deep = !flock.resting && land.depthAt(me.x, me.y) > HIDES;
    const risen = deep && dice.chance(0.55) ? nextStep(me, flock, 0.4, 1.2) : null;
    if (risen && land.depthAt(risen.x, risen.y) > HIDES) {
      yield stay('under', dice.between(4, 12), 'dive');
      // Only the water that has closed over it hides how it gets there.
      if (same() && me.actName === 'under') {
        me.x = risen.x;
        me.y = risen.y;
      }
      yield stay('float', dice.between(1.5, 4), 'float', { until });
    } else yield stay(dice.chance(0.25) ? 'preen' : 'float', dice.between(3, 9), 'float', { until });
    const next = nextStep(me, flock, 0.2, 0.8);
    if (next && same()) yield go(next, 'swim', { near: 0.08 });
  }
}

export const MANNERS: Readonly<Record<Manner, LivesSo>> = {
  probe,
  sweep,
  stalk,
  run,
  pick,
  graze,
  hop,
  swim,
  dive,
};
