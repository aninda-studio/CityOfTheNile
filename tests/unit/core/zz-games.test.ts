// SPDX-License-Identifier: GPL-3.0-or-later
// Scratch: plays the games named in GAMES ("m7:hard:6,m8:hard:9") and prints how each went.
import { test } from 'vitest';
import { play, yearTable } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { CARELESS } from '../../../src/bots/sight';
import type { Content, GameState, SimContext } from '../../../src/core';

const games = (process.env.GAMES ?? '').split(',').filter(Boolean);
const granary = Number(process.env.GRANARY ?? 0);

test.each(games)(
  'scratch game %s',
  (name) => {
    const [mission, difficulty, years] = name.split(':');
    let content: Content = CONTENT;
    if (granary) {
      content = {
        ...CONTENT,
        buildings: {
          ...CONTENT.buildings,
          granary: { ...CONTENT.buildings.granary, storage: { food: granary } },
        },
      };
    }
    let wonOn = -1;
    let tracked = '';
    const trackLog: string[] = [];
    let from: { s: GameState; ctx: SimContext } | undefined;
    if (process.env.CARELESS) {
      const first = play({
        content, mission, difficulty: difficulty as 'hard', years: 1,
        steward: { ...CARELESS, greatWork: null },
      });
      from = { s: first.s, ctx: first.ctx };
    }
    const run = play({
      from,
      content,
      mission,
      difficulty: difficulty as 'hard',
      years: Number(years),
      steward: mission === 'dev' ? { greatWork: 'mastaba' } : {},
      eachDay: (s) => {
        if (wonOn < 0 && s.outcome === 'won') wonOn = s.day;
        if (process.env.FOOD && s.day > Number(process.env.FOOD) && s.day % 15 === 0) {
          const f = (g: string) => Math.round((s.stock as Record<string, number>)[g]);
          const n = (t: string) => { const a = s.buildings.filter((b) => b.type === t); return `${a.filter((b) => b.active).length}/${a.length}`; };
          let fields = 0, wet = 0; const stage = [0, 0, 0, 0, 0, 0];
          for (let i = 0; i < s.map.crop.length; i++) if (s.map.crop[i] === 1) { fields++; stage[s.map.cropStage[i]]++; if (s.map.wet[i] >= 50) wet++; }
          trackLog.push(`y${Math.floor(s.day / 365) + 1} d${s.day % 365}: people ${s.people} grain ${f('grain')} fish ${f('fish')} veg ${f('vegetables')} meat ${f('meat')} rations ${f('rations')} cap ${s.capacity.food} fields ${fields} wet ${wet} stages ${stage.join('/')} fishery ${n('fishery')} bakery ${n('bakery')} granary ${n('granary')} works paused ${s.buildings.filter((b) => b.built < 1 && b.paused).length} lab ${JSON.stringify(s.labour.demand)} got ${JSON.stringify(s.labour.assigned)} maat ${Math.round(s.maat.value)} harv ${Math.round(s.stats.harvestThisYear)}`);
        }
        if (process.env.IDLE && s.events.alerts.some((a) => a.kind === 'noWorkers')) {
          const c: Record<string, number> = {};
          for (const b of s.buildings) if ((b.idleDays ?? 0) >= 10) c[b.type] = (c[b.type] ?? 0) + 1;
          const l = s.labour;
          if (s.day % 5 === 0) trackLog.push(`y${Math.floor(s.day / 365) + 1} d${s.day % 365} ${JSON.stringify(c)} workers ${l.workers} farm ${l.farmHands} asked ${JSON.stringify(l.demand)} got ${JSON.stringify(l.assigned)}`);
        }
        if (process.env.TRACK) {
          const now =
            process.env.TRACK.split('+')
              .map((ty) => {
                const all = s.buildings.filter((b) => b.type === ty);
                return `${ty} ${all.filter((b) => b.active).length}/${all.filter((b) => b.built >= 1).length}/${all.length}`;
              })
              .join(', ') + ` wet ${s.buildings.filter((b) => b.hp < 100).length}`;
          if (now !== tracked) {
            tracked = now;
            trackLog.push(
              `y${Math.floor(s.day / 365) + 1} d${s.day % 365}: ${now} (people ${s.people}, river ${s.flood.level.toFixed(1)})`,
            );
          }
        }
      },
    });
    if (process.env.WHY) {
      const s = run.s;
      const counts: Record<string, string> = {};
      for (const b of s.buildings) {
        const k = b.type;
        const c = (counts[k] ?? '0/0').split('/').map(Number);
        counts[k] = `${c[0] + (b.active ? 1 : 0)}/${c[1] + 1}`;
      }
      console.log('WHY buildings active/all ' + JSON.stringify(counts));
      console.log('WHY labour ' + JSON.stringify(s.labour));
      console.log('WHY alerts ' + JSON.stringify(s.events.alerts));
      console.log('WHY thoughts ' + run.steward.thoughts.join('; '));
      console.log(
        'WHY stock ' +
          JSON.stringify(
            Object.fromEntries(
              Object.entries(s.stock)
                .filter(([, n]) => n > 0)
                .map(([g, n]) => [g, Math.round(n)]),
            ),
          ),
      );
      const h = s.buildings.find((b) => b.type === 'house');
      console.log('WHY a home ' + JSON.stringify(h));
    }
    if (process.env.IDLE || process.env.TRACK || process.env.FOOD)
      console.log('TRACK\n' + trackLog.slice(0, Number(process.env.TRACKN ?? 60)).join('\n'));
    const d = (n: number) => (n < 0 ? 'never' : `year ${Math.floor(n / 365) + 1} day ${n % 365}`);
    console.log(
      `GAME ${name}: won ${d(wonOn)}; lost ${d(run.lostOn)}; refused ${JSON.stringify([...run.refused])}; broken "${run.broken}"; people ${run.s.people}; flooded by year (homes/all) ${run.rows.map((r) => `${r.homesFlooded}/${r.buildingsFlooded}`).join(' ')}` +
        (process.env.TABLE ? `\n${yearTable(run.rows)}` : ''),
    );
  },
  900000,
);
