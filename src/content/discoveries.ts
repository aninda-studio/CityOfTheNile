// SPDX-License-Identifier: GPL-3.0-or-later
import type { DiscoveryDef, DiscoveryId } from '../core/types';

const d = (id: DiscoveryId, cost: number, needs: DiscoveryId[] = []): DiscoveryDef => ({ id, cost, needs });

export const DISCOVERIES: Record<DiscoveryId, DiscoveryDef> = {
  basinIrrigation: d('basinIrrigation', 20),
  nilometer: d('nilometer', 15),
  recordKeeping: d('recordKeeping', 25),
  pottersWheel: d('pottersWheel', 20),
  brickMoulds: d('brickMoulds', 20),
  copperTools: d('copperTools', 40),
  oxPlough: d('oxPlough', 30),
  granaryDesign: d('granaryDesign', 30, ['recordKeeping']),
  stoneMasonry: d('stoneMasonry', 50, ['copperTools']),
  sledge: d('sledge', 40, ['stoneMasonry']),
  ramps: d('ramps', 60, ['sledge']),
  plankBoats: d('plankBoats', 45, ['copperTools']),
  weights: d('weights', 35, ['recordKeeping']),
  medicine: d('medicine', 45, ['recordKeeping']),
  starCalendar: d('starCalendar', 40, ['nilometer', 'recordKeeping']),
  shaduf: d('shaduf', 60, ['basinIrrigation']),
  bronze: d('bronze', 80, ['copperTools']),
};

/** Fixed display order. */
export const DISCOVERY_ORDER: readonly DiscoveryId[] = [
  'basinIrrigation',
  'nilometer',
  'recordKeeping',
  'pottersWheel',
  'brickMoulds',
  'oxPlough',
  'copperTools',
  'granaryDesign',
  'weights',
  'medicine',
  'starCalendar',
  'stoneMasonry',
  'plankBoats',
  'sledge',
  'ramps',
  'shaduf',
  'bronze',
];
