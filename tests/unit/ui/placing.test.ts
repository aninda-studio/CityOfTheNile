// SPDX-License-Identifier: GPL-3.0-or-later
//
// The placing bar's warning that a spot at the water's edge leaves no room for a dike.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { newGame, Terrain, tileView } from '../../../src/core';
import type { Ghost } from '../../../src/input/placement';
import { touchesRiver } from '../../../src/ui/game/PlacingBar';
import { hasText, t } from '../../../src/ui/game/text';

const { state, ctx } = newGame(CONTENT, 'dev', 'standard');
const isWater = (x: number, y: number) => tileView(state, ctx, x, y)?.terrain === Terrain.Water;

/** A home held over a tile: all that `touchesRiver` reads of a ghost. */
const home = (x: number, y: number): Ghost => ({ kind: 'building', b: 'house', x, y }) as unknown as Ghost;

const size = CONTENT.buildings.house;

/** True if a home with its corner here stands wholly on land. */
function onLand(x: number, y: number): boolean {
  for (let dx = 0; dx < size.w; dx++) {
    for (let dy = 0; dy < size.h; dy++) if (isWater(x + dx, y + dy)) return false;
  }
  return true;
}

/** A place where a home would stand on land with the river against its east side; the river winds, so rows are tried in turn. */
function atTheBank(from: number): { x: number; y: number } {
  for (let y = from; y < state.map.h - size.h; y++) {
    for (let x = 2; x < state.map.w - size.w - 1; x++) {
      if (onLand(x, y) && isWater(x + size.w, y)) return { x, y };
    }
  }
  throw new Error('the valley has no bank with the river to its east');
}

/** A place in this row with no water within three tiles of a home. */
function wellBack(y: number): { x: number; y: number } {
  for (let x = 4; x < state.map.w - size.w - 4; x++) {
    let dry = true;
    for (let dx = -3; dx < size.w + 3 && dry; dx++) {
      for (let dy = -3; dy < size.h + 3 && dry; dy++) dry = !isWater(x + dx, y + dy);
    }
    if (dry) return { x, y };
  }
  throw new Error(`row ${y} has no ground away from the water`);
}

describe('a spot that touches the river', () => {
  const row = Math.floor(state.map.h / 2);

  it('is known by the water beside it', () => {
    const bank = atTheBank(row);
    expect(touchesRiver(state, ctx, CONTENT, home(bank.x, bank.y))).toBe(true);
  });

  it('is not a spot that stands back from the water, and nothing in hand touches nothing', () => {
    const back = wellBack(row);
    expect(touchesRiver(state, ctx, CONTENT, home(back.x, back.y))).toBe(false);
    expect(touchesRiver(state, ctx, CONTENT, null)).toBe(false);
  });

  it('has a sentence for the player', () => {
    expect(hasText('play.place.noDike')).toBe(true);
    expect(t('play.place.noDike')).toBe('No room for a dike on the river side.');
  });
});
