// SPDX-License-Identifier: GPL-3.0-or-later
//
// Towns to live in, for the tests of the living town and for its diary: three that the steward of src/bots/
// played and saved (tests/unit/life/towns/), and the renderer's test scene. The saves were made with
// `play({ mission, difficulty: 'gentle', years: 0, moreDays })`: m1 day 560, m5 day 660, m8 day 930.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTENT } from '../../../src/content';
import { deserialize } from '../../../src/core/save';
import { makeContext } from '../../../src/core/state';
import type { Building, BuildingId, GameState, SimContext } from '../../../src/core/types';
import { makeFixture } from '../../../src/dev/fixture';
import type { LifeView } from '../../../src/life';
import { TownLife } from '../../../src/life';
import type { CompanyKind } from '../../../src/life/company';
import { standIns } from '../../../src/life/stand-in';

export interface TestTown {
  state: GameState;
  ctx: SimContext;
}

export type TownName = 'm1' | 'm5' | 'm8' | 'test' | 'growing' | 'harvest' | 'dry' | 'flood';

export function openTown(name: TownName): TestTown {
  if (name !== 'm1' && name !== 'm5' && name !== 'm8') return makeFixture({ season: name });
  const file = fileURLToPath(new URL(`./towns/${name}.json`, import.meta.url));
  const state = deserialize(readFileSync(file, 'utf8'), CONTENT);
  return { state, ctx: makeContext(CONTENT, state) };
}

/** The whole map in view, or an empty corner outside it. */
export const wholeMap = (s: GameState): LifeView => ({ x0: 0, y0: 0, x1: s.map.w, y1: s.map.h, tile: 40 });
export const NOTHING: LifeView = { x0: -90, y0: -90, x1: -80, y1: -80, tile: 40 };

/** A life with bodies that have no shapes, for the given sorts of company or all. */
export const lifeOf = (companies?: readonly CompanyKind[]): TownLife =>
  new TownLife(companies ? { ids: standIns(), companies } : { ids: standIns() });

/** Sets a finished, staffed building on the map without asking the rules. */
export function setBuilding(
  t: TestTown,
  type: BuildingId,
  x: number,
  y: number,
  more: Partial<Building> = {},
): Building {
  const { state, ctx } = t;
  const { w, h, jobs } = ctx.content.buildings[type];
  const b: Building = {
    id: state.nextId++,
    type,
    x,
    y,
    w,
    h,
    built: 1,
    paid: true,
    hp: 100,
    staff: jobs,
    eff: 1,
    buf: 0,
    paused: false,
    variant: 0,
    active: true,
    ...more,
  };
  state.buildings.push(b);
  for (let ty = y; ty < y + h; ty++)
    for (let tx = x; tx < x + w; tx++) state.map.bld[ty * state.map.w + tx] = b.id;
  state.map.rev++;
  return b;
}
