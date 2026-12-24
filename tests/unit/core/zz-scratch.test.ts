// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { generateMap } from '../../../src/core/mapgen';

it('scratch: map hashes', () => {
  const out: string[] = [];
  for (const m of CONTENT.missions) {
    const map = generateMap(m.map, m.seed);
    let h = 0;
    for (let i = 0; i < map.terrain.length; i++) h = (Math.imul(h, 31) + map.terrain[i] * 7 + map.elev[i]) | 0;
    out.push(`${m.id}=${h}`);
  }
  console.log('HASH', out.join(' '));
});
