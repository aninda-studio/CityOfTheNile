// SPDX-License-Identifier: GPL-3.0-or-later
//
// A small plan of a place, drawn by hand in letters, with the ways over it.
import { K, QC } from '../../../src/core/constants';
import { Feature, Terrain } from '../../../src/core/types';
import { Land } from '../../../src/life/land';
import { Ways } from '../../../src/life/ways';
import { openTown } from './towns';

/** How high all of it lies, in cubits. */
export const GROUND = 24;

/**
 * Ground 24 cubits high, a tile for each letter: `.` bare, `#` a wall, `=` a road, `s` sand, `c` a canal. The river
 * stands so high (in cubits), and the canals are full when it is above their beds.
 */
export function planAt(
  level: number,
  ...rows: readonly string[]
): {
  land: Land;
  ways: Ways;
  tile: (x: number, y: number) => number;
} {
  const { state } = openTown('dry');
  state.flood.level = level;
  const w = rows[0].length;
  const h = rows.length;
  const n = w * h;
  const letters = rows.join('');
  const of = (letter: string, is: number, else_: number): Uint8Array =>
    Uint8Array.from(letters, (c) => (c === letter ? is : else_));
  state.map = {
    ...state.map,
    ...{ w, h, terrain: of('s', Terrain.Sand, Terrain.Soil), elev: new Uint8Array(n).fill(GROUND * QC) },
    ...{
      wet: new Uint8Array(n),
      water: of('c', level > GROUND - K.canalBed ? 1 : 0, level > GROUND ? 1 : 0),
      floodDays: new Uint8Array(n),
    },
    ...{
      feature: Uint8Array.from(letters, (c) =>
        c === '=' ? Feature.Road : c === 'c' ? Feature.Canal : Feature.None,
      ),
      plan: new Uint8Array(n),
      planWork: new Uint16Array(n),
    },
    ...{ dikeHp: new Uint8Array(n), crop: new Uint8Array(n), cropStage: new Uint8Array(n) },
    ...{ cropAge: new Uint8Array(n), cropYield: new Uint8Array(n), bld: new Uint16Array(n) },
  };
  const land = new Land();
  land.close(of('#', 1, 0));
  land.look(state, 1);
  return { land, ways: new Ways(land), tile: (x, y) => y * w + x };
}

/** The same at the river's low water. */
export const plan = (...rows: readonly string[]): ReturnType<typeof planAt> => planAt(K.lowWater, ...rows);
