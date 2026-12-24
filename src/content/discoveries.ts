// SPDX-License-Identifier: GPL-3.0-or-later
import type { DiscoveryDef, DiscoveryId } from '../core/types';

const d = (id: DiscoveryId, cost: number, needs: DiscoveryId[] = []): DiscoveryDef => ({ id, cost, needs });

/**
 * Sixteen discoveries. Dikes and canals are not among them: basin irrigation was village work, older
 * than the kings, and needs no discovery (the designer's ruling on dikes, canals and the nilometer).
 * No discovery has a date in its note: the research found none it could stand behind.
 */
export const DISCOVERIES: Record<DiscoveryId, DiscoveryDef> = {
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
  shaduf: d('shaduf', 60),
  bronze: d('bronze', 80, ['copperTools']),
};

/** Fixed display order. */
export const DISCOVERY_ORDER: readonly DiscoveryId[] = [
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
