// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the beasts sleep: cattle, sheep, goats and game with the head laid back on the flank, dogs and pigs flat on their
// side. Either takes room beside the straight body, so whoever has none lies with its head up.
import { describe, expect, it } from 'vitest';
import { AT_HOME_SORTS } from '../../../src/life/beasts/stalls';
import type { Being } from '../../../src/life/being';
import { gapBetween, type Lying } from '../../../src/life/crowd';
import { roomInFold } from '../../../src/life/folds';
import { herdOf } from './herd-of';
import { inTown } from './in-town';
import type { TownName } from './towns';

const JANUARY = 200;
/** Looks at them each second. */
const LOOKS = 2;
/** So many seconds may pass before a sleeper notices who has come to lie at its head. */
const NOTICES = 1;
/** Tiles by which two may touch. */
const TOUCH = 0.005;

const nearest = (a: Lying, b: Lying): number => Math.min(gapBetween(a, b), gapBetween(b, a));
/** A bitch among her puppies and a sow among her piglets do not mind them, nor these each other. */
const herLitter = (a: Being, b: Being): boolean =>
  a.company === b.company && (a.kind.huddles || b.kind.huddles);

/** What is in the way of a sleeper: a fence, a wall, a tray, or somebody else; empty when nothing is. */
function inTheWay(me: Being, all: readonly Being[]): string {
  const at = me.sprawl();
  if (!at) return '';
  const { doorOf, door } = me;
  // Of a pasture the fence and the trays are known by their lines, of all other yards by the squares of their floor.
  if (doorOf?.type === 'pasture') {
    if (roomInFold(doorOf, at, []) < -TOUCH) return 'the fence or a tray';
  } else if (door?.yard) {
    const { floor, x, y } = door.yard;
    if (!floor.holds(at.x - x, at.y - y, at.heading, at.length, at.breadth)) return 'a wall';
  }
  const other = all.find((one) => one !== me && !herLitter(me, one) && nearest(at, one) < -TOUCH);
  return other ? `${other.kind.name} ${other.who}` : '';
}

/** Follows them for a while and tells who slept, how often, and the longest that anything was in somebody's way. */
function watchThem(pass: (seconds: number, seen: () => void) => void, those: () => Being[]) {
  const slept = new Map<string, number>();
  const since = new Map<number, number>();
  let longest = 0;
  let what = '';
  let look = 0;
  pass(120, () => {
    if (++look % (30 / LOOKS) !== 0) return;
    const all = those().filter((m) => m.door && !m.hidden && !m.gone);
    for (const me of all) {
      const name = me.kind.name;
      const asleep = me.actName === 'sleep' && me.mix === 0;
      if (asleep) slept.set(name, (slept.get(name) ?? 0) + 1);
      const way = asleep ? inTheWay(me, all) : '';
      const looks = way ? (since.get(me.who) ?? 0) + 1 : 0;
      since.set(me.who, looks);
      if (looks <= longest) continue;
      longest = looks;
      what = `${name} ${me.who} lies with its head in ${way} for ${looks / LOOKS} s`;
    }
  });
  return { slept, longest: longest / LOOKS, what };
}

describe('whoever sleeps', () => {
  it.each<TownName>(['m1', 'm5', 'm8'])(
    'in a pen of %s has its head neither in the fence nor in another',
    (name) => {
      const w = herdOf(name, true, JANUARY);
      w.at(20.5, 0);
      const { slept, longest, what } = watchThem(w.pass, () => w.herds.flatMap((h) => h.members));
      expect(longest, what).toBeLessThanOrEqual(NOTICES);
      // There is room enough that most do lay it back at some time.
      for (const kind of ['cow', 'ox', 'sheep', 'goat', 'ram'])
        expect(slept.get(kind) ?? 0, kind).toBeGreaterThan(60);
    },
  );

  it.each<TownName>(['m1', 'm5', 'm8'])('in a yard of %s has it neither in a wall nor in another', (name) => {
    const y = inTown(name, AT_HOME_SORTS, { hour: 21.5 });
    const { slept, longest, what } = watchThem(y.pass, () => [...y.town.beings]);
    expect(longest, what).toBeLessThanOrEqual(NOTICES);
    expect(slept.get('sheep') ?? 0).toBeGreaterThan(100);
  });

  it('lifts its head when another comes to lie where it has it', () => {
    const w = herdOf('m5', true, JANUARY);
    w.at(21.5, 5);
    const all = w.herds.flatMap((h) => h.members);
    const me = all.find((m) => m.kind.name === 'cow' && m.actName === 'sleep' && m.mix === 0);
    const at = me?.sprawl();
    const other = me && all.find((m) => m.company === me.company && m !== me && m.kind.name === 'cow');
    if (!me || !at || !other) throw new Error('no cow is asleep');
    expect(me.why).toBe('sleep');
    w.pass(NOTICES, () => Object.assign(other, { x: at.x, y: at.y }));
    expect([me.step?.do === 'stay' && me.step.act, me.why]).toEqual(['lie', 'lie']);
  });
});
