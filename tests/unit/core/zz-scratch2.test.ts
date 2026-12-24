// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { checkPlacement } from '../../../src/core/commands';
import { floodHeights } from '../../../src/core/flood';
import { stepDay } from '../../../src/core/sim';
import { Feature, Terrain } from '../../../src/core/types';
import { startTown } from './town-player';

it('where', () => {
  const { s, ctx, player } = startTown('standard');
  for (let d = 0; d < Number(process.env.DAYS ?? 300); d++) {
    player.play();
    stepDay(s, ctx);
  }
  const m = s.map;
  const fh = floodHeights(m);
  const rows: string[] = [];
  for (let y = 22; y < 62; y++) {
    let r = '';
    for (let x = 26; x < 54; x++) {
      const i = y * m.w + x;
      const t = m.terrain[i];
      let c = '?';
      if (m.bld[i]) c = (s.buildings.find((b) => b.id === m.bld[i])?.type ?? '?')[0].toUpperCase();
      else if (m.crop[i]) c = m.crop[i] === 1 ? 'g' : 'f';
      else if (m.feature[i] === Feature.Road) c = '+';
      else if (m.feature[i] === Feature.Trees) c = 't';
      else if (m.feature[i] === Feature.Limestone) c = 'L';
      else if (m.feature[i] === Feature.Canal || m.plan[i] === Feature.Canal) c = '=';
      else if (m.feature[i] === Feature.Dike || m.plan[i] === Feature.Dike) c = '|';
      else if (t === Terrain.Water) c = '~';
      else if (t === Terrain.Marsh) c = '"';
      else if (t === Terrain.Rock) c = '#';
      else if (fh[i] === 255) c = t === Terrain.Sand ? ':' : '^';
      else c = (fh[i] - 9).toString(36);
      r += c;
    }
    rows.push(`${String(y).padStart(2)} ${r}`);
  }
  console.log(rows.join('\n'));
  for (const type of ['storehouse', 'house', 'potter', 'well'] as const) {
    let ok = 0;
    const whys: Record<string, number> = {};
    for (let y = 30; y < 52; y++)
      for (let x = 38; x < 50; x++) {
        const c = checkPlacement(s, ctx, type, x, y);
        if (c.ok) ok++;
        else whys[c.why] = (whys[c.why] ?? 0) + 1;
      }
    console.log(type, ok, JSON.stringify(whys));
  }
  console.log(JSON.stringify(s.stock), JSON.stringify(player.deeds.refused));
});
