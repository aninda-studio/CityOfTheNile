// SPDX-License-Identifier: GPL-3.0-or-later
//
// Building, earthworks and repair (technical design 5.7).
import type { Building, GameState, SimContext } from './types';

/**
 * Takes a building off the map and out of the state. People living in it become homeless.
 * It gives nothing back; a refund is the business of the demolish command.
 */
export function removeBuilding(s: GameState, ctx: SimContext, b: Building): void {
  const at = s.buildings.indexOf(b);
  if (at < 0) return;
  s.buildings.splice(at, 1);
  const map = s.map;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = y * map.w + x;
      if (map.bld[i] === b.id) map.bld[i] = 0;
    }
  }
  const lodgers = b.people ?? 0;
  if (lodgers > 0) {
    s.people = Math.max(0, s.people - lodgers);
    s.homeless += lodgers;
  }
  ctx.cache.byId.delete(b.id);
  map.rev++;
}

/** PLACEHOLDER: repair, building sites and earthworks are written by the core work. */
export function updateConstruction(_s: GameState, _ctx: SimContext): void {}
