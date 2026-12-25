// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'vitest';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { Feature, Terrain } from '../../../src/core';
import { ensureCache, inReach, reachOfBuilding } from '../../../src/core/pathing';

test.each((process.env.GAMES ?? '').split(',').filter(Boolean))('gap %s', (name) => {
  const [mission, difficulty, years] = name.split(':');
  const out: string[] = [];
  const kinds = ['physician', 'court', 'market', 'shrine'] as const;
  let dry = new Map<string, number>();
  const run = play({
    content: CONTENT, mission, difficulty: difficulty as 'hard', years: Number(years),
    steward: {}, moreDays: Number(process.env.MORE ?? 0),
    eachDay: (s, ctx) => {
      const doy = s.day % 365;
      const y = Math.floor(s.day / 365) + 1;
      if (y < Number(years) - 1 || (doy !== 1 && doy !== 60)) return;
      ensureCache(s, ctx);
      const homes = s.buildings.filter((b) => b.type === 'house' && b.built >= 1);
      if (doy === 1) dry = new Map();
      for (const k of kinds) {
        const lost: string[] = [];
        for (const h of homes) {
          const r = reachOfBuilding(s, ctx, h, k);
          if (doy === 1) dry.set(`${k}${h.id}`, inReach(ctx, k, r) ? r : 65535);
          else if ((dry.get(`${k}${h.id}`) ?? 65535) < 65535 && !inReach(ctx, k, r)) lost.push(`(${h.x},${h.y}) ${dry.get(`${k}${h.id}`)}>${r}`);
        }
        if (doy === 60) out.push(`y${y} river ${s.flood.level.toFixed(1)} ${k}: ${lost.length} of ${homes.length} lost: ${lost.join(' ')}`);
      }
    },
  });
  const { s } = run;
  let bare = 0;
  if (process.env.MAP) {
    const c = s.buildings[0];
    const rows: string[] = [];
    for (let y = 0; y < s.map.h; y++) {
      let r = String(y).padStart(3) + ' ';
      for (let x = Math.max(0, c.x - 14); x < Math.min(s.map.w, c.x + 22); x++) {
        const i = y * s.map.w + x;
        const b = s.map.bld[i] ? s.buildings.find((q) => q.id === s.map.bld[i]) : undefined;
        const t = s.map.terrain[i];
        r += b ? ({ house: 'H', physician: 'P', court: 'C', market: 'M', shrine: 'S' } as Record<string, string>)[b.type] ?? 'b'
          : s.map.feature[i] === Feature.Road ? (t === Terrain.Marsh ? '%' : '#')
          : s.map.feature[i] === Feature.Dike ? 'D' : s.map.plan[i] === Feature.Dike ? 'd' : s.map.feature[i] === Feature.Canal ? 'c' : t === Terrain.Water ? '~' : t === Terrain.Marsh ? 'm' : t === Terrain.Soil ? '.' : t === Terrain.Sand ? ':' : '^';
      }
      rows.push(r);
    }
    console.log('MAP\n' + rows.join('\n'));
  }
  void bare;
  console.log(`GAP ${name}\n${out.join('\n')}`);
}, 900000);
