// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a ship at the dock is unloaded and laden: what her crew carries over the plank, and that none of them comes to harm
// or into another's way. docks.ts writes down what is seen there. That men went over one long plank in a file, with sacks
// on the shoulder, is seen (docs/research/visual/town-boats.md); who goes when, and how the plank is handled, is a guess.
import { describe, expect, it } from 'vitest';
import { removeBuilding } from '../../../src/core/construction';
import { stepDay } from '../../../src/core/sim';
import type { Being } from '../../../src/life/being';
import type { Cargo, Heap, Piece } from '../../../src/life/boats/cargo';
import type { Hold } from '../../../src/life/boats/crew';
import type { Mooring } from '../../../src/life/boats/mooring';
import { TRADERS } from '../../../src/life/boats/voyages';
import { Docks } from './docks';
import { isCrew, isLarge, type River, river } from './river';
import { NOTHING, openTown, setBuilding } from './towns';

/** A heap on the mats, and the room for it there. */
interface Mats extends Heap {
  readonly room: Hold;
  at(spot: { ahead: number; side: number }): { x: number; y: number };
}

/** What can be known of a trader only from within. */
interface Trader {
  readonly boat: Being;
  readonly cargo: Cargo;
  readonly rope: Mooring;
  readonly phase: string;
  readonly loading: {
    readonly holds: boolean;
    readonly isIn: boolean;
    readonly isInTheWay: boolean;
    readonly round: number;
    readonly plank: { readonly isOut: boolean; readonly isIn: boolean } | null;
    readonly quay: { readonly landed: Mats; readonly ready: Mats } | null;
    does(me: Being): string;
    refills(): void;
  };
}

/** A town on a day of its second year, with its own dock, or with one that stands elsewhere instead of it. */
function dockOf(
  name: 'm5' | 'm8',
  day: number,
  at: readonly [number, number] | null = null,
  hour = 8,
): River {
  const t = openTown(name);
  const { state, ctx } = t;
  if (at) {
    for (const b of state.buildings.filter(({ type }) => type === 'dock' || type === 'ferry'))
      removeBuilding(state, ctx, b);
    setBuilding(t, 'dock', ...at);
  }
  state.day = 365 + day;
  stepDay(state, ctx);
  return river(t, hour, [TRADERS]);
}

const traderOf = ({ life }: River): Trader => {
  const [ship] = life.town.beings.filter(isLarge);
  return ship?.company as unknown as Trader;
};

/** The sorts of all that lies in some heaps, thing for thing. */
const goodsOf = (...heaps: readonly (Heap | undefined)[]): string[] =>
  heaps.flatMap((heap) => (heap?.pieces ?? []).map(({ good }) => good)).sort();

/** Lets time pass until something is so, but no longer than so many seconds. */
function until(r: River, most: number, isSo: () => boolean, seen: (dt: number) => void = () => {}): void {
  for (let s = 0; s < most && !isSo(); s++) r.pass(1, seen);
}

describe('men who carry goods between a ship and the dock', () => {
  it.each([
    ['m5', 62, null],
    ['m5', 150, null],
    ['m5', 265, null],
    ['m5', 150, [56, 2]],
    ['m5', 150, [64, 29]],
    ['m8', 62, null],
    ['m8', 150, null],
    ['m8', 150, [28, 32]],
    ['m8', 150, [36, 110]],
  ] as const)('go over the plank and round each other: %s, day %i, dock at %j', (name, day, at) => {
    const r = dockOf(name, day, at);
    const docks = new Docks(r.life);
    r.pass(170, (dt) => docks.look(dt));
    expect(docks.landed).toBeGreaterThan(2);
    // The feet of two of them have room beside each other, and nobody steps on what lies there, or beside the plank.
    expect(docks.nearest).toBeGreaterThan(0.07);
    expect([docks.trampled, docks.inAir, docks.soaked]).toEqual([0, 0, 0]);
    expect(docks.falls).toBeLessThan(0.03);
    expect(docks.jumps).toBeLessThan(0.02);
    // They wait until the flood has gone from the yard of the dock. After that they get wet to the knee at most, at the
    // foot of the plank, which goes down the bank with the ship while the river falls.
    expect(docks.wet).toBeLessThan(0.13);
    // Whatever moves is in somebody's hands, and he has bent down for it where it lay.
    expect([docks.swapped, docks.conjured]).toEqual([0, 0]);
    expect(docks.reach).toBeLessThan(0.23);
    // The plank lies clear of the stakes and of her rope, and its foot on land; when it moves somebody hauls.
    expect(docks.footWet).toBeLessThan(0.13);
    expect(docks.nearStake).toBeGreaterThan(0.1);
    expect(docks.crossed).toBe(0);
    expect(docks.idle).toBeLessThan(0.2);
  });

  it('wait until the flood has gone from the last corner of the mats', () => {
    // At Thebes one end of them stands in it for a month longer than the other.
    const r = dockOf('m8', 62);
    const { loading } = traderOf(r);
    const deepest = (): number => {
      const { landed, ready } = loading.quay ?? {};
      const corners = [landed, ready].flatMap((mats) => {
        const { from = 0, to = 0, left = 0, right = 0 } = mats?.room ?? {};
        return [from, to].flatMap((ahead) => [left, right].map((side) => mats?.at({ ahead, side })));
      });
      return Math.max(...corners.map((at) => (at ? r.life.town.land.depthAt(at.x, at.y) : 9)));
    };
    const before = deepest();
    until(r, 60, () => loading.holds);
    expect([before > 0.3, loading.holds, deepest()]).toEqual([true, true, 0]);
  });

  it('leave nothing behind: what she has brought lies on the dock, and what was to go lies on her deck', () => {
    for (const [name, at] of [
      ['m5', [56, 2]],
      ['m8', null],
    ] as const) {
      const r = dockOf(name, 150, at);
      const trader = traderOf(r);
      const { quay } = trader.loading;
      const [brought, goes] = [goodsOf(trader.cargo, quay?.landed), goodsOf(quay?.ready)];
      expect([name, brought.length > 4, goes.length > 4]).toEqual([name, true, true]);
      until(r, 200, () => !trader.loading.holds);
      expect([trader.phase, trader.loading.holds]).toEqual(['lies', false]);
      expect(goodsOf(quay?.landed)).toEqual(brought);
      expect(goodsOf(trader.cargo)).toEqual(goes);
      expect(goodsOf(quay?.ready)).toEqual([]);
    }
  });

  it('are all on board, and the plank too, before she is untied and goes on her way', () => {
    const r = dockOf('m5', 265);
    const trader = traderOf(r);
    const docks = new Docks(r.life);
    until(
      r,
      250,
      () => trader.phase !== 'lies',
      (dt) => docks.look(dt),
    );
    expect(trader.phase).toBe('off');
    expect([docks.landed > 2, docks.leftBehind, trader.loading.isIn]).toEqual([true, 0, true]);
  });

  it('let the man who sees to her rope past only between two rounds', () => {
    // Here the falling river takes her so far away from her stake that she has to be tied to another.
    const r = dockOf('m8', 150, [25, 19]);
    const { boat, rope, loading } = traderOf(r);
    const crew = boat.company.members.filter(isCrew);
    let [atRope, atOnce] = [0, 0];
    until(
      r,
      220,
      () => !loading.holds,
      (dt) => {
        if (!crew.some((me) => rope.does(me) !== '')) return;
        const { plank, isInTheWay } = loading;
        const isHauled = plank !== null && !plank.isOut && !plank.isIn;
        atRope += dt;
        if (isInTheWay || isHauled) atOnce += dt;
      },
    );
    expect([loading.round > 2, atRope > 10, atOnce]).toEqual([true, true, 0]);
  });

  it.each([
    ['by night', 150, 22],
    ['while the river rises to its highest', 12, 8],
    ['when it might rise again before they are back', 325, 8],
  ])('do not begin %s', (_, day, hour) => {
    const r = dockOf('m5', day, null, hour);
    r.hour = hour;
    const trader = traderOf(r);
    expect(trader.phase).toBe('lies');
    let [works, seen] = [0, 0];
    r.pass(25, () => {
      seen++;
      works += trader.loading.holds || !trader.loading.isIn ? 1 : 0;
    });
    expect([seen > 400, works]).toEqual([true, 0]);
  });

  it('go back on board when the dock is pulled down, and nothing is left in the air where it stood', () => {
    const r = dockOf('m5', 150);
    const trader = traderOf(r);
    const docks = new Docks(r.life);
    const crew = trader.boat.company.members.filter(isCrew);
    until(r, 60, () => crew.filter((me) => me.ashore && me.bearing !== '').length > 1);
    expect(crew.filter((me) => me.ashore).length).toBeGreaterThan(1);
    const { state, ctx } = r.t;
    const b = state.buildings.find(({ type }) => type === 'dock');
    if (b) removeBuilding(state, ctx, b);
    r.pass(40, (dt) => docks.look(dt));
    expect(crew.map((me) => [me.role, me.n, me.ashore, me.bearing])).toEqual(
      crew.map((me) => [me.role, me.n, false, '']),
    );
    expect([docks.wet < 0.05, docks.inAir, docks.jumps < 0.02, docks.falls < 0.03]).toEqual([
      true,
      0,
      true,
      true,
    ]);
    expect([trader.loading.quay?.landed.pieces, trader.loading.quay?.ready.pieces]).toEqual([[], []]);
    // The plank lies on the ground, nobody has its rope in his hands any more, and she goes on her way.
    const goods = trader.cargo.pieces.map(({ thing }) => thing);
    const seen = trader.boat.company.laid.filter((thing) => !goods.includes(thing) && thing.moves?.(thing));
    expect(seen.map(({ body, z, pitch }) => [body.name, z, pitch])).toEqual([['gangplank', 0, 0]]);
    expect(trader.phase).toBe('up');
  });

  it('find the mats filled anew, and empty ones beside them, but only if nobody has looked', () => {
    const r = dockOf('m5', 150);
    const { state, ctx } = r.t;
    const { loading } = traderOf(r);
    until(r, 200, () => !loading.holds);
    const lies = (): readonly (readonly Piece[])[] => [
      [...(loading.quay?.landed.pieces ?? [])],
      [...(loading.quay?.ready.pieces ?? [])],
    ];
    const [landed, ready] = lies();
    expect([(landed?.length ?? 0) > 2, ready?.length]).toEqual([true, 0]);
    loading.refills();
    expect(lies()).toEqual([landed, ready]);
    r.life.update(state, ctx, NOTHING, 0.05);
    loading.refills();
    const [now, next] = lies();
    expect([now?.length, (next?.length ?? 0) > 2]).toEqual([0, true]);
  });
});

describe('the card of a ship that is unloaded', () => {
  it('counts what is still on board: less and less, then nothing, then more and more', () => {
    const r = dockOf('m8', 150);
    const trader = traderOf(r);
    const told: number[] = [];
    const acts = new Set<string>();
    until(
      r,
      200,
      () => !trader.loading.holds,
      () => {
        const card = r.life.describe(trader.boat.who);
        if (card) acts.add(card.act);
        const lines = (card?.lines ?? []).filter(({ key }) => key.startsWith('life.line.load.'));
        const n = lines.reduce((sum, { key, args }) => {
          if (key.endsWith('.none')) return sum;
          return sum + (key.endsWith('.one') ? 1 : Number(String(args?.n).replace('life.n.', '')));
        }, 0);
        if (told[told.length - 1] !== n) told.push(n);
      },
    );
    const none = told.indexOf(0);
    expect(told.length).toBeGreaterThan(6);
    expect(told.slice(0, none + 1)).toEqual(told.slice(0, none + 1).sort((a, b) => b - a));
    expect(told.slice(none)).toEqual(told.slice(none).sort((a, b) => a - b));
    expect([...acts].slice(0, 2)).toEqual(['unloads', 'loads']);
  });
});
