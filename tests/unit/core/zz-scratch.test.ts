// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'vitest';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { ensureCache, inReach, reachOfBuilding } from '../../../src/core/pathing';
import { type Building, Feature, type GameState, type SimContext, Terrain } from '../../../src/core/types';

const IDS = ['physician', 'court', 'market', 'granary', 'shrine'] as const;
type Id = (typeof IDS)[number];
const near = (s: GameState, ctx: SimContext, b: Building, id: Id) => inReach(ctx, id, reachOfBuilding(s, ctx, b, id));

/** Runs `probe` on a changed copy of the water and features, then puts the map back. */
function withMap<T>(s: GameState, ctx: SimContext, change: (i: number) => void, probe: () => T): T {
  const water = s.map.water.slice();
  const feature = s.map.feature.slice();
  for (let i = 0; i < water.length; i++) change(i);
  s.map.waterRev++; s.map.rev++; ensureCache(s, ctx);
  const out = probe();
  s.map.water.set(water); s.map.feature.set(feature);
  s.map.waterRev++; s.map.rev++; ensureCache(s, ctx);
  return out;
}

test('scratch: service gaps', () => {
  const lines: string[] = [];
  for (const [mission, difficulty] of [['dev', 'standard'], ['m3', 'standard'], ['m4', 'standard'], ['m8', 'standard']] as const) {
    const was = new Map<string, boolean>();
    const lost = new Map<string, { day: number; why: string }>();
    const tally: Record<string, { n: number; days: number }> = {};
    play({
      content: CONTENT, mission, difficulty, years: 6, steward: mission === 'dev' ? { greatWork: 'mastaba' } : {},
      eachDay: (s, ctx) => {
        ensureCache(s, ctx);
        const m = s.map;
        const homes = s.buildings.filter((b) => b.type === 'house' && b.built >= 1);
        const gone: [Building, Id][] = [];
        for (const b of homes) for (const id of IDS) {
          const key = `${b.id}:${id}`;
          const now = near(s, ctx, b, id);
          const before = was.get(key);
          was.set(key, now);
          if (before === true && !now) gone.push([b, id]);
          if (now && lost.has(key)) {
            const l = lost.get(key)!;
            lost.delete(key);
            tally[l.why] ??= { n: 0, days: 0 };
            tally[l.why].n++; tally[l.why].days += s.day - l.day;
          }
        }
        if (gone.length === 0) return;
        const probe = () => gone.map(([b, id]) => near(s, ctx, b, id));
        const dry = withMap(s, ctx, (i) => { m.water[i] = 0; }, probe);
        const reedsDry = withMap(s, ctx, (i) => { if (m.terrain[i] === Terrain.Marsh) m.water[i] = 0; }, probe);
        const reedRoadsDry = withMap(s, ctx, (i) => { if (m.terrain[i] === Terrain.Marsh && m.feature[i] === Feature.Road) m.water[i] = 0; }, probe);
        const reedsPaved = withMap(s, ctx, (i) => { if (m.terrain[i] === Terrain.Marsh && m.feature[i] === Feature.None && m.bld[i] === 0) m.feature[i] = Feature.Road; }, probe);
        const allPaved = withMap(s, ctx, (i) => { if (m.water[i] === 1 && m.terrain[i] !== Terrain.Water && m.feature[i] === Feature.None && m.bld[i] === 0 ) m.feature[i] = Feature.Road; }, probe);
        gone.forEach(([b, id], k) => {
          const src = s.buildings.filter((x) => x.type === id && x.built >= 1);
          const why = !dry[k]
            ? (src.some((x) => !x.active) ? 'source idle' : 'other')
            : reedsPaved[k] ? 'water: a road across the reeds would cure it'
            : reedRoadsDry[k] ? 'water: the road across the reeds is there, and is slow under water'
            : reedsDry[k] ? 'water on reeds: neither'
            : allPaved[k] ? 'water on fields: a road across them would cure it' : 'water on fields: no road would cure it';
          lost.set(`${b.id}:${id}`, { day: s.day, why: `${/physician|court/.test(id) ? 'physician/court' : 'market/granary/shrine'} ${why}` });
        });
      },
    });
    lines.push(`${mission}:\n` + Object.entries(tally).sort().map(([k, v]) => `   ${k}: ${v.n} times, ${Math.round(v.days / v.n)} days each`).join('\n'));
  }
  console.log(lines.join('\n'));
}, 900000);
