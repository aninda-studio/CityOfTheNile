// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { reachOfBuilding } from '../../../src/core/pathing';
import { runTown } from './town-player';

it('probe potter', () => {
  let last = -1;
  runTown({
    years: 11,
    difficulty: 'standard',
    eachDay: (s, ctx, day) => {
      const p = s.buildings.find((b) => b.type === 'potter');
      if (!p) return;
      const d = reachOfBuilding(s, ctx, p, 'store');
      const state = d >= 65535 ? 1 : 0;
      if (state !== last) {
        last = state;
        const near = s.buildings.filter((b) => Math.abs(b.x - p.x) <= 4 && Math.abs(b.y - p.y) <= 4).map((b) => `${b.type}@${b.x},${b.y}(${b.w}x${b.h})#${b.id}`);
        console.log(`day ${day} potter@${p.x},${p.y} store dist ${d} near: ${near.join(' ')}`);
        const rows: string[] = [];
        for (let y = p.y - 4; y <= p.y + 5; y++) {
          let row = '';
          for (let x = p.x - 5; x <= p.x + 6; x++) {
            const i = y * s.map.w + x;
            row += s.map.bld[i] ? String.fromCharCode(65 + (s.map.bld[i] % 26)) : s.map.water[i] ? '~' : s.map.terrain[i] === 4 ? '#' : '.';
          }
          rows.push(row);
        }
        console.log(rows.join('\n'));
      }
    },
  });
});
