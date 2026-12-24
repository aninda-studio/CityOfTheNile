// SPDX-License-Identifier: GPL-3.0-or-later
import type { BuildingDef, MapState } from './types';

/** An empty map of sand at height 20 cubits. Map generation and tests start from this. */
export function createMap(w: number, h: number): MapState {
  const n = w * h;
  const elev = new Uint8Array(n).fill(80);
  return {
    w,
    h,
    terrain: new Uint8Array(n).fill(3),
    elev,
    wet: new Uint8Array(n),
    water: new Uint8Array(n),
    floodDays: new Uint8Array(n),
    feature: new Uint8Array(n),
    plan: new Uint8Array(n),
    planWork: new Uint16Array(n),
    dikeHp: new Uint8Array(n),
    crop: new Uint8Array(n),
    cropStage: new Uint8Array(n),
    cropAge: new Uint8Array(n),
    cropYield: new Uint8Array(n),
    bld: new Uint16Array(n),
    rev: 1,
    waterRev: 1,
    cropRev: 1,
  };
}

export function inMap(m: MapState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < m.w && y < m.h;
}

export function idx(m: MapState, x: number, y: number): number {
  return y * m.w + x;
}

/** Calls `fn` for each of the four neighbours of tile i that lie on the map. */
export function forNeighbours4(m: MapState, i: number, fn: (j: number) => void): void {
  const x = i % m.w;
  if (x > 0) fn(i - 1);
  if (x < m.w - 1) fn(i + 1);
  if (i >= m.w) fn(i - m.w);
  if (i < m.w * (m.h - 1)) fn(i + m.w);
}

/** The typed arrays of a map, by name, for saving and copying. */
export const MAP_ARRAYS = [
  'terrain',
  'elev',
  'wet',
  'water',
  'floodDays',
  'feature',
  'plan',
  'planWork',
  'dikeHp',
  'crop',
  'cropStage',
  'cropAge',
  'cropYield',
  'bld',
] as const;

/**
 * True if flood water does this kind of building no harm: it is marked flood-proof, or its place is
 * the water's edge. A wharf, a reed cutter's hut or a brick pit must stand on the bank, which goes
 * under every year, so it is made to be flooded; otherwise the river would sweep it away each Akhet.
 */
export function standsInFlood(def: BuildingDef): boolean {
  const rule = def.placement;
  return (
    def.floodProof === true ||
    rule.besideWater === true ||
    rule.besideWaterOrMarsh === true ||
    rule.besideMarsh === true
  );
}
