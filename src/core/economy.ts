// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stores and production (technical design 5.6).
import { K } from './constants';
import { FOOD_IDS, type GameState, type GoodId, type SimContext, type StoreClass } from './types';

type Goods = Partial<Record<GoodId, number>>;

/** Units of one store class now in store. */
export function storeUsed(s: GameState, ctx: SimContext, cls: StoreClass): number {
  let n = 0;
  for (const g in ctx.content.goods) {
    const id = g as GoodId;
    if (ctx.content.goods[id].store === cls) n += s.stock[id];
  }
  return n;
}

/** Adds up to `n` of a good, as far as the stores have room. Returns the amount added. */
export function addStock(s: GameState, ctx: SimContext, good: GoodId, n: number): number {
  if (n <= 0) return 0;
  const cls = ctx.content.goods[good].store;
  const room = Math.max(0, s.capacity[cls] - storeUsed(s, ctx, cls));
  const add = Math.min(n, room);
  s.stock[good] += add;
  return add;
}

/** Removes up to `n` of a good. Returns the amount removed. */
export function takeStock(s: GameState, good: GoodId, n: number): number {
  const take = Math.max(0, Math.min(n, s.stock[good]));
  s.stock[good] -= take;
  return take;
}

export function hasGoods(s: GameState, goods: Goods): boolean {
  for (const g in goods) {
    if (s.stock[g as GoodId] + 1e-9 < (goods[g as GoodId] ?? 0)) return false;
  }
  return true;
}

/** Removes all the goods listed, or none if any is short. */
export function takeGoods(s: GameState, goods: Goods): boolean {
  if (!hasGoods(s, goods)) return false;
  for (const g in goods) s.stock[g as GoodId] = Math.max(0, s.stock[g as GoodId] - (goods[g as GoodId] ?? 0));
  return true;
}

export function totalFood(s: GameState): number {
  let n = 0;
  for (const g of FOOD_IDS) n += s.stock[g];
  return n;
}

/** Days the food in store would feed everyone; 999 when nobody is there to eat. */
export function foodDays(s: GameState): number {
  const perDay = (s.people + s.homeless) * K.foodPerPersonDay;
  return perDay <= 0 ? 999 : Math.min(999, totalFood(s) / perDay);
}

/** PLACEHOLDER: capacity, spoilage and production are written by the core work. */
export function updateProduction(_s: GameState, _ctx: SimContext): void {}
