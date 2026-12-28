// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the living know of their own bodies (src/life/kinds) against the bodies that the game draws
// (public/art/live): that a beast stands on its place by the middle between nose and tail, that its mouth is where it is
// taken to be when it eats, and that it keeps the ground free that it lies on when it sleeps.
import { describe, expect, it } from 'vitest';
import type { Kind } from '../../../src/life/kinds';
import { KEPT } from '../../../src/life/kinds/kept';
import { WILD } from '../../../src/life/kinds/wild';
import { hasAct, type Posed, posed, setOf } from '../art/posed';

const BEASTS = setOf('beasts');
/** Every skeleton on four feet has these two bones. */
const onFourFeet = (body: string): boolean => {
  const bones = BEASTS.rigs[BEASTS.models[body]?.rig ?? '']?.bones ?? [];
  return bones.includes('footR') && bones.includes('hoofR');
};
const BODIES = Object.keys(BEASTS.models).filter((b) => BEASTS.models[b]?.kind === 'body' && onFourFeet(b));

const bodyOf = (kind: Kind): string => kind.bodies.find((b) => BEASTS.models[b]) ?? '';
const KINDS = [...KEPT, ...WILD].filter((kind) => onFourFeet(bodyOf(kind))).map((k) => [k.name, k] as const);

/** Of a body of the workshop, that of a middling one of its kind. */
const middling = ({ size }: Kind): number => (size[0] + size[1]) / 2;
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

/** How far ahead the lowest part of its head is. */
function muzzle(moment: readonly Posed[]): number {
  const head = moment.filter(({ bone }) => bone === 'head' || bone === 'jaw');
  const lowest = Math.min(...head.map(({ z }) => z));
  return mean(head.filter(({ z }) => z < lowest + 0.004).map(({ x }) => x));
}

describe('a body on four feet', () => {
  it.each(BODIES)('%s stands on its place by the middle between nose and tail', (body) => {
    const ahead = posed(BEASTS, body, 'stand')
      .flat()
      .map(({ x }) => x);
    const [tail, nose] = [Math.min(...ahead), Math.max(...ahead)];
    expect(Math.abs(tail + nose) / 2 / (nose - tail)).toBeLessThan(0.005);
  });

  it.each(KINDS)('%s has its mouth where it is taken to be, over its food and its water', (_name, kind) => {
    const body = bodyOf(kind);
    const acts = ['graze', 'drink'].filter((act) => hasAct(BEASTS, body, act));
    expect(acts.length).toBeGreaterThan(0);
    const far = acts.map((act) => mean(posed(BEASTS, body, act).map(muzzle)) * middling(kind));
    expect(kind.mouth).toBeGreaterThan(mean(far) - 0.012);
    expect(kind.mouth).toBeLessThan(mean(far) + 0.012);
  });

  it.each(KINDS.filter(([, kind]) => hasAct(BEASTS, bodyOf(kind), 'sleep')))(
    '%s asleep lies on the ground that is kept free for it',
    (_name, { sleeps, breadth, ...kind }) => {
      const size = middling(kind as Kind);
      // Its left is at y below 0. The room for a beast that stands has none for what lies farther out than its flank.
      const all = posed(BEASTS, bodyOf(kind as Kind), 'sleep').flat();
      const beside = all.filter(({ y }) => -y * size > breadth / 2 + 0.01);
      const outside = beside.filter(({ x, y }) => {
        if (!sleeps) return true;
        const along = Math.max(0, Math.abs(x * size - sleeps.ahead) - sleeps.length / 2);
        const across = Math.max(0, Math.abs(-y * size - sleeps.left) - sleeps.breadth / 2);
        return Math.hypot(along, across) > 0.01;
      });
      expect(outside.length / all.length).toBeLessThan(0.045);
    },
  );
});
