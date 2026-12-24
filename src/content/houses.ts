// SPDX-License-Identifier: GPL-3.0-or-later
import type { HouseLevelDef, NeedId } from '../core/types';

/** The order of bits in Building.needsMet. */
export const NEED_ORDER: readonly NeedId[] = [
  'water',
  'food1',
  'food2',
  'food3',
  'pottery',
  'linen',
  'rations',
  'fine',
  'shrine',
  'temple',
  'court',
  'physician',
  'school',
];

/**
 * Each level lists every need it has, including those of the levels below. The five ranks hold 5, 7, 9,
 * 12 and 16 people: numbers of our own (the designer's ruling on homes).
 */
export const HOUSE_LEVELS: readonly HouseLevelDef[] = [
  { level: 1, capacity: 5, needs: ['water', 'food1'], upgradeCost: {}, prestige: 1 },
  {
    level: 2,
    capacity: 7,
    needs: ['water', 'food1', 'food2', 'pottery'],
    upgradeCost: { mudbrick: 10 },
    prestige: 2,
  },
  {
    level: 3,
    capacity: 9,
    needs: ['water', 'food1', 'food2', 'pottery', 'linen', 'rations', 'shrine'],
    upgradeCost: { mudbrick: 14, wood: 2 },
    prestige: 4,
  },
  {
    level: 4,
    capacity: 12,
    needs: [
      'water',
      'food1',
      'food2',
      'food3',
      'pottery',
      'linen',
      'rations',
      'shrine',
      'physician',
      'court',
    ],
    upgradeCost: { mudbrick: 20, wood: 4, limestone: 4 },
    prestige: 7,
  },
  {
    level: 5,
    capacity: 16,
    needs: [
      'water',
      'food1',
      'food2',
      'food3',
      'pottery',
      'linen',
      'rations',
      'fine',
      'shrine',
      'temple',
      'court',
      'physician',
      'school',
    ],
    upgradeCost: { mudbrick: 30, wood: 6, limestone: 10 },
    prestige: 11,
  },
];
