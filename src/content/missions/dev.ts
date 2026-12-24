// SPDX-License-Identifier: GPL-3.0-or-later
//
// A plain stretch of valley with everything allowed. Tests and the bots use it, and free building
// starts from a copy of it.
import type { MissionDef } from '../../core/types';
import { BUILD_ORDER } from '../buildings';
import { DISCOVERY_ORDER } from '../discoveries';

export const DEV_MISSION: MissionDef = {
  id: 'dev',
  order: 99,
  hidden: true,
  text: 'mission.free',
  yearBC: 2500,
  seed: 20261223,
  map: {
    w: 64,
    h: 80,
    riverAt: 0.45,
    riverWidth: 5,
    meander: 0.5,
    plainWest: 14,
    plainEast: 9,
    desertWest: 8,
    desertEast: 6,
    marsh: 0.35,
    mounds: 4,
    trees: 6,
    limestone: 3,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 24,
    stock: { grain: 160, fish: 30, reeds: 60, mudbrick: 40, wood: 20, pottery: 10 },
    known: [],
    deben: 100,
  },
  allowed: {
    buildings: BUILD_ORDER,
    discoveries: DISCOVERY_ORDER,
    maxHouseLevel: 5,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  goals: [{ k: 'population', n: 300 }],
  mastery: [],
  lastYear: 0,
  partners: [
    {
      id: 'abu',
      sells: { granite: 1, gold: 1.2 },
      buys: { grain: 0.8, linen: 1, rations: 0.9, pottery: 0.9 },
      every: 60,
      capacity: 400,
    },
    {
      id: 'delta',
      sells: { copper: 1.2, cedar: 1.3, wood: 1.1 },
      buys: { linen: 1.1, papyrus: 1.1, jewellery: 1, grain: 0.7 },
      every: 75,
      capacity: 500,
    },
  ],
  expeditions: [
    {
      id: 'sinai',
      days: 120,
      workers: 30,
      rations: 60,
      cost: { wood: 10 },
      returns: { copper: 40 },
      risk: 0.2,
    },
    {
      id: 'nubia',
      days: 150,
      workers: 40,
      rations: 90,
      cost: { wood: 15 },
      returns: { gold: 12 },
      risk: 0.25,
    },
    {
      id: 'byblos',
      days: 180,
      workers: 40,
      rations: 110,
      cost: { wood: 30, linen: 20 },
      returns: { cedar: 60 },
      risk: 0.25,
      needsDiscovery: 'plankBoats',
    },
    {
      id: 'punt',
      days: 240,
      workers: 60,
      rations: 200,
      cost: { wood: 40, linen: 20 },
      returns: { incense: 40, gold: 6 },
      risk: 0.3,
      needsDiscovery: 'plankBoats',
    },
  ],
  requests: [],
  cards: [],
  historyCards: [],
};
