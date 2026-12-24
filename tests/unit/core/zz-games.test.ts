// SPDX-License-Identifier: GPL-3.0-or-later
// Scratch: plays the games named in GAMES ("m7:hard:6,m8:hard:9") and prints how each went.
import { test } from 'vitest';
import { play, yearTable } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import type { Content } from '../../../src/core';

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
    const run = play({
      content,
      mission,
      difficulty: difficulty as 'hard',
      years: Number(years),
      steward: mission === 'dev' ? { greatWork: 'mastaba' } : {},
      eachDay: (s) => {
        if (wonOn < 0 && s.outcome === 'won') wonOn = s.day;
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
    if (process.env.TRACK)
      console.log('TRACK\n' + trackLog.slice(0, Number(process.env.TRACKN ?? 60)).join('\n'));
    const d = (n: number) => (n < 0 ? 'never' : `year ${Math.floor(n / 365) + 1} day ${n % 365}`);
    console.log(
      `GAME ${name}: won ${d(wonOn)}; lost ${d(run.lostOn)}; refused ${JSON.stringify([...run.refused])}; broken "${run.broken}"; people ${run.s.people}; flooded by year (homes/all) ${run.rows.map((r) => `${r.homesFlooded}/${r.buildingsFlooded}`).join(' ')}` +
        (process.env.TABLE ? `\n${yearTable(run.rows)}` : ''),
    );
  },
  900000,
);
