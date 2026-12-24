// SPDX-License-Identifier: GPL-3.0-or-later
import type { GoodDef, GoodId, StoreClass } from '../core/types';

const g = (id: GoodId, store: StoreClass, value: number, spoil = 0): GoodDef => ({ id, store, value, spoil });

/**
 * Value matters only for trade. A unit of grain is worth 1, so the player reads every value as
 * "worth 12 measures of grain". The code calls the unit `deben`, after a weight used to reckon prices
 * in New Kingdom records; that word belongs to one period and is never shown to the player.
 */
export const GOODS: Record<GoodId, GoodDef> = {
  grain: g('grain', 'food', 1, 0.005),
  fish: g('fish', 'food', 1.2, 0.03),
  vegetables: g('vegetables', 'food', 1, 0.04),
  meat: g('meat', 'food', 3, 0.03),
  dates: g('dates', 'food', 1.5, 0.01),
  rations: g('rations', 'food', 2, 0.02),
  reeds: g('reeds', 'bulk', 0.5),
  mudbrick: g('mudbrick', 'bulk', 0.3),
  wood: g('wood', 'bulk', 2),
  limestone: g('limestone', 'bulk', 1.5),
  granite: g('granite', 'bulk', 6),
  copper: g('copper', 'goods', 10),
  pottery: g('pottery', 'goods', 2),
  flax: g('flax', 'goods', 1.5),
  linen: g('linen', 'goods', 5),
  papyrus: g('papyrus', 'goods', 4),
  tools: g('tools', 'goods', 14),
  jewellery: g('jewellery', 'goods', 40),
  cedar: g('cedar', 'bulk', 12),
  incense: g('incense', 'goods', 30),
  gold: g('gold', 'goods', 60),
};
