// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a ship at the dock is unloaded and laden: what her crew carries over the plank, what men of the town carry between
// the dock and the houses, and that none of them comes to harm or into another's way. docks.ts writes down what is seen
// there. That men went over one long plank in a file, with sacks on the shoulder, is seen (docs/research/visual/town-boats.md);
// who goes when, and how the plank is handled, is a guess.
import { describe, expect, it } from 'vitest';
import { removeBuilding } from '../../../src/core/construction';
import { stepDay } from '../../../src/core/sim';
import type { Being } from '../../../src/life/being';
import type { Cargo, Heap, Piece } from '../../../src/life/boats/cargo';
import type { Hold } from '../../../src/life/boats/crew';
import type { Mooring } from '../../../src/life/boats/mooring';
import { TRADERS } from '../../../src/life/boats/voyages';
import type { CompanyKind } from '../../../src/life/company';
import { PORTERS } from '../../../src/life/porters';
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
    /** Places on the mats that men of the town have still to fill. */
    readonly wanted: readonly unknown[];
    does(me: Being): string;
    arrives(): void;
    refills(): void;
  };
}

/** A town on a day of its second year, with its own dock, or with one that stands elsewhere instead of it. */
function dockOf(
  name: 'm5' | 'm8',
  day: number,
  at: readonly [number, number] | null = null,
  hour = 8,
  sorts: readonly CompanyKind[] = [TRADERS],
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
  return river(t, hour, sorts);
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
    // So many are to be brought by men of the town; when nobody looks they lie there at once.
    const { length } = loading.wanted;
    r.life.update(state, ctx, NOTHING, 0.05);
    loading.refills();
    const [now, next] = lies();
    expect([length > 2, now?.length, next?.length, loading.wanted.length]).toEqual([true, 0, length, 0]);
  });
});

describe('men of the town at a dock', () => {
  const portersOf = ({ life }: River): readonly Being[] =>
    life.town.beings.filter(({ role }) => role === 'porter');

  /** After it her crew has done its work, and it stays ten o'clock on a day on which the river leaves the dock alone. */
  const unloaded = (r: River, seen?: (dt: number) => void): Trader['loading'] => {
    const { loading } = traderOf(r);
    r.day = 150;
    until(r, 260, () => !loading.holds, seen);
    r.hour = 10;
    return loading;
  };

  it.each([
    ['m5', null],
    ['m5', [55, 12]],
    ['m8', null],
    ['m8', [37, 25]],
  ] as const)(
    'carry into the houses what a ship has landed, and bring what the next takes: %s, dock at %j',
    (name, at) => {
      const r = dockOf(name, 150, at, 8, [TRADERS, PORTERS]);
      const docks = new Docks(r.life);
      const look = (dt: number): void => docks.look(dt);
      const loading = unloaded(r, look);
      const { landed, ready } = loading.quay ?? {};
      const all = landed?.pieces.length ?? 0;
      until(r, 400, () => landed?.pieces.length === 0, look);
      expect([all > 2, docks.cleared, landed?.pieces.length]).toEqual([true, all, 0]);
      // As if she had turned round for her next voyage.
      loading.refills();
      const wanted = loading.wanted.length;
      until(r, 400, () => loading.wanted.length === 0, look);
      expect([wanted > 2, docks.brought, ready?.pieces.length]).toEqual([true, wanted, wanted]);
      // Every thing goes through somebody's hands, on dry ground, and never while her crew is at work there.
      expect([docks.swapped, docks.conjured, docks.meddled]).toEqual([0, 0, 0]);
      expect([docks.trampled, docks.soaked]).toEqual([0, 0]);
      expect(docks.reach).toBeLessThan(0.23);
      // Two who bend down have room beside each other.
      expect(docks.elbows).toBeGreaterThan(0.12);
    },
  );

  it('make room for a ship that finds the mats still full; where nobody comes she keeps her goods', () => {
    for (const isServed of [true, false]) {
      const r = dockOf('m5', 150, null, 8, isServed ? [TRADERS, PORTERS] : [TRADERS]);
      const { cargo } = traderOf(r);
      const loading = unloaded(r);
      // As if the next one came at once, and goods for her were still in the houses: they stay there until there is room.
      while (cargo.pieces.length < 3) cargo.changes(1);
      loading.refills();
      loading.arrives();
      const { landed, ready } = loading.quay ?? {};
      expect(loading.wanted.length).toBeGreaterThan(2);
      const goods = goodsOf(cargo);
      const before = landed?.pieces.length ?? 0;
      let least = before;
      until(
        r,
        260,
        () => loading.holds,
        () => {
          least = Math.min(least, landed?.pieces.length ?? 0);
        },
      );
      expect([before > 2, loading.holds, least]).toEqual([true, isServed, isServed ? 0 : before]);
      expect(ready?.pieces.length).toBe(0);
      if (!isServed) expect(goodsOf(cargo)).toEqual(goods);
    }
  });

  it('leave the mats to the crew of a ship that comes while they are at it, and take home what they were bringing', () => {
    const r = dockOf('m5', 150, null, 8, [TRADERS, PORTERS]);
    const docks = new Docks(r.life);
    const look = (dt: number): void => docks.look(dt);
    const loading = unloaded(r, look);
    until(r, 400, () => loading.quay?.landed.pieces.length === 0, look);
    loading.refills();
    const isLaden = (me: Being): boolean => me.bearing !== '' && !me.hidden;
    until(r, 200, () => docks.brought > 0 && portersOf(r).some(isLaden), look);
    const { brought } = docks;
    const laden = portersOf(r).filter(isLaden);
    loading.arrives();
    until(r, 30, () => loading.holds, look);
    expect([brought > 0, laden.length > 0, loading.holds]).toEqual([true, true, true]);
    let isHome = false;
    until(
      r,
      260,
      () => !loading.holds,
      (dt) => {
        look(dt);
        isHome ||= laden.every(({ hidden, bearing }) => hidden && bearing === '');
      },
    );
    expect([docks.brought - brought, docks.meddled, docks.swapped, docks.conjured]).toEqual([0, 0, 0, 0]);
    expect(isHome).toBe(true);
    // What they had not brought yet does not come on board either.
    expect(loading.wanted.length).toBeGreaterThan(0);
  });

  it('come by day only, and wait indoors when there is nothing to do', () => {
    const r = dockOf('m5', 150, null, 8, [TRADERS, PORTERS]);
    const areIndoors = (): boolean => portersOf(r).every(({ hidden }) => hidden);
    let isAbroad = false;
    const loading = unloaded(r, () => {
      isAbroad ||= traderOf(r).loading.holds && !areIndoors();
    });
    expect([portersOf(r).length, isAbroad]).toEqual([3, false]);
    r.hour = 22;
    r.pass(100);
    expect([areIndoors(), (loading.quay?.landed.pieces.length ?? 0) > 2]).toEqual([true, true]);
    r.hour = 9;
    r.pass(25);
    expect(areIndoors()).toBe(false);
  });

  it('take home what they carry when the dock is pulled down', () => {
    const r = dockOf('m5', 150, null, 8, [TRADERS, PORTERS]);
    const { state, ctx } = r.t;
    unloaded(r);
    until(r, 60, () => portersOf(r).some(({ bearing }) => bearing !== ''));
    expect(portersOf(r).some(({ bearing }) => bearing !== '')).toBe(true);
    for (const b of state.buildings.filter(({ type }) => type === 'dock')) removeBuilding(state, ctx, b);
    until(r, 60, () => portersOf(r).length === 0);
    expect(portersOf(r)).toEqual([]);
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
