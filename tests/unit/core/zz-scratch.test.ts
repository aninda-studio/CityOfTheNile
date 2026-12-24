// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { hudView } from '../../../src/core/selectors';
import { runTown, yearTable } from './town-player';
import type { Difficulty } from '../../../src/core/types';

const YEARS = Number(process.env.YEARS ?? 12);
const DIFF = (process.env.DIFF ?? 'standard') as Difficulty;
const EVERY = Number(process.env.EVERY ?? 0);

it('town', () => {
  const run = runTown({
    years: YEARS,
    difficulty: DIFF,
    eachDay: (s, ctx, day) => {
      if (EVERY && day % EVERY === 0) {
        const h = hudView(s, ctx);
        const st = s.stock;
        console.log(
          `d${s.day} p${s.people}+${s.homeless} w${s.labour.workers} f${s.labour.free} fd${h.foodDays} m${Math.round(s.maat.value)} ` +
            `gr${st.grain | 0} fi${st.fish | 0} ve${st.vegetables | 0} ra${st.rations | 0} re${st.reeds | 0} mb${st.mudbrick | 0} wo${st.wood | 0} po${st.pottery | 0} fl${st.flax | 0} li${st.linen | 0} pa${st.papyrus | 0} ls${st.limestone | 0} ` +
            `kn${s.knowledge.points.toFixed(0)} deb${s.trade.deben | 0} lab${JSON.stringify(Object.values(s.labour.assigned).map((x) => Math.round(x)))}/${JSON.stringify(Object.values(s.labour.demand).map((x) => Math.round(x)))} al:${h.alerts.map((a) => a.kind).join(',')}`,
        );
      }
    },
  });
  const { s } = run;
  console.log(yearTable(run.rows));
  console.log(run.rows.map((r) => `y${r.year} rank${r.rank} prestige${r.prestige}`).join(' | '));
  const types: Record<string, string> = {};
  for (const b of s.buildings) types[b.type] = `${(types[b.type] ?? '')}${b.built >= 1 ? 'F' : Math.round(b.built * 100)}${b.paused ? 'p' : ''}${b.active ? '' : '!'}`;
  console.log(Object.entries(types).map(([k, v]) => `${k}:${v.length > 12 ? v.length : v}`).join(' '));
  console.log('deeds', JSON.stringify({ ...run.player.deeds, canalTiles: run.player.deeds.canalTiles.length, dikeTiles: run.player.deeds.dikeTiles.length }));
  console.log('broken', run.broken, 'maat', run.maatMin, run.maatMax, 'outcome', s.outcome, 'known', s.knowledge.known.join(','));
  const ms = run.stepMs;
  console.log('avg ms', (ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(3), 'max', Math.max(...ms).toFixed(1));
  console.log('log tail', s.events.log.filter((e) => e.key === 'log.harvestLost').slice(-6).map((e) => `${e.day}:${JSON.stringify(e.args)}`).join(' '));
});
