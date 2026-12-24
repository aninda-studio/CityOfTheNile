// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'vitest';
import { CONTENT } from '../../../src/content';
import { floodSills } from '../../../src/core/flood';
import { newGame } from '../../../src/core/sim';
import { Feature, Terrain } from '../../../src/core/types';

test('scratch: edge homes', () => {
  const { state: s, ctx } = newGame(CONTENT, process.env.M ?? 'm6', 'standard');
  const m = s.map;
  const sills = floodSills(m);
  const out: string[] = [];
  for (const b of s.buildings.filter((x) => x.type === 'house')) {
    let touch = false;
    for (let y = b.y - 1; y <= b.y + 2; y++)
      for (let x = b.x - 1; x <= b.x + 2; x++) if (m.terrain[y * m.w + x] === Terrain.Water) touch = true;
    if (!touch) continue;
    const low = (x: number, y: number) =>
      Math.min(
        sills[y * m.w + x],
        sills[y * m.w + x + 1],
        sills[(y + 1) * m.w + x],
        sills[(y + 1) * m.w + x + 1],
      ) / 4;
    out.push(
      `home ${b.x},${b.y} lowest ${low(b.x, b.y)} back(-1) ${low(b.x - 1, b.y)} back(+1) ${low(b.x + 1, b.y)}`,
    );
    for (let y = b.y - 4; y <= b.y + 5; y++) {
      let r = '';
      for (let x = b.x - 8; x <= b.x + 8; x++) {
        const i = y * m.w + x;
        const bb = m.bld[i] ? ctx.cache.byId.get(m.bld[i]) : undefined;
        r += bb
          ? bb.id === b.id
            ? 'H'
            : bb.type[0]
          : m.terrain[i] === Terrain.Water
            ? '~'
            : m.feature[i] === Feature.Road
              ? '-'
              : m.terrain[i] === Terrain.Marsh
                ? 'm'
                : String(Math.min(9, Math.max(0, Math.floor(sills[i] / 4) - 12)));
      }
      out.push(r);
    }
  }
  console.log(out.join('\n'));
});
