// SPDX-License-Identifier: GPL-3.0-or-later
import { appendFileSync } from 'node:fs';
import { expect, test } from 'vitest';
const OUT = process.env.OUT ?? '/tmp/claude-0/s/069141286365/scratchpad/out.txt';
const say = (...a: unknown[]): void => appendFileSync(OUT, a.map(String).join(' ') + '\n');
import { milestoneList, play, seasonTable, yearTable } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { floodHeights, Terrain } from '../../../src/core';

const LETTER: Record<string, string> = { house: 'H', fishery: 'W', garden: 'G', granary: 'N', storehouse: 'S', well: 'o', townCentre: 'T', reedCutter: 'R', brickyard: 'B', market: 'M', shrine: 'I', dock: 'D', mastaba: 'A', cemetery: 'C', ferry: 'F' };
function drawMap(run: ReturnType<typeof play>): void {
  {
    const m = run.s.map;
    const byId = new Map(run.s.buildings.map((b) => [b.id, b]));
    const fh = floodHeights(m);
    const lines: string[] = [];
    for (let y = 0; y < m.h; y++) {
      let row = '';
      for (let x = 0; x < m.w; x++) {
        const i = y * m.w + x;
        const t = m.terrain[i];
        if (m.bld[i]) row += LETTER[byId.get(m.bld[i])?.type ?? ''] ?? '#';
        else if (m.feature[i] === 1) row += '=';
        else if (m.feature[i] === 2 || m.plan[i] === 2) row += '|';
        else if (m.feature[i] === 3 || m.plan[i] === 3) row += '+';
        else if (m.feature[i] > 3) row += 'f';
        else if (m.crop[i] === 1) row += ':';
        else if (m.crop[i] === 2) row += ';';
        else if (t === Terrain.Water) row += '~';
        else if (t === Terrain.Marsh) row += ',';
        else if (t === Terrain.Rock) row += '^';
        else if (t === Terrain.Sand) row += '.';
        else row += fh[i] === 255 ? 'M' : (fh[i] - 9).toString(16);
      }
      lines.push(String(y).padStart(2) + ' ' + row);
    }
    say(lines.join('\n'));
  }
}

test('explore', async () => {
  const mode = process.env.EX ?? 'map';
  if (mode === 'map') {
    drawMap(play({ content: CONTENT, mission: 'dev', difficulty: 'standard', years: 0 }));
    return;
  }
  const diff = (process.env.DIFF ?? 'standard') as 'standard';
  const years = Number(process.env.YEARS ?? 15);
  const t0 = Date.now();
  let seen = 0;
  const log: string[] = [];
  const run = play({
    content: CONTENT,
    mission: 'dev',
    difficulty: diff,
    years,
    moreDays: Number(process.env.MORE ?? 0),
    steward: { greatWork: 'mastaba', homesFirst: process.env.CARELESS === '1' },
    eachDay: (s) => {
      for (const b of s.buildings) {
        if (b.id <= seen) continue;
        seen = b.id;
        if (process.env.LOG) log.push(`${s.day}:${b.type}@${b.x},${b.y} p${s.people}`);
      }
    },
  });
  if (process.env.LOG) say(log.slice(0, Number(process.env.LOG)).join('  '));
  say(yearTable(run.rows));
  say(milestoneList(run));
  say(seasonTable(run.rows));
  say('placed', JSON.stringify(run.steward.deeds), 'refused', [...run.refused], run.broken, run.lostOn, Date.now() - t0, 'ms');
  say('stock', JSON.stringify(run.s.stock), 'free', run.s.labour.free, 'workers', run.s.labour.workers, JSON.stringify(run.s.labour.demand), JSON.stringify(run.s.labour.assigned));
  say('thoughts', run.steward.thoughts.join(' | '));
  if (process.env.WHO) {
    const { buildingView } = await import('../../../src/core');
    const tally = new Map<string, string[]>();
    for (const b of run.s.buildings) {
      const v = buildingView(run.s, run.ctx, b.id);
      const k = v?.advice ? `${v.advice.key}:${JSON.stringify(v.advice.args ?? {})}` : '';
      if (!k) continue;
      const list = tally.get(k) ?? [];
      list.push(`${b.type}@${b.x},${b.y}`);
      tally.set(k, list);
    }
    for (const [k, list] of tally) say(k, list.length, list.slice(0, 14).join(' '));
    say('alerts', JSON.stringify(run.s.events.alerts));
  }
  if (process.env.MAP) drawMap(run);
  expect(run.broken).toBe('');
});
