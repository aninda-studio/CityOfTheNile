// SPDX-License-Identifier: GPL-3.0-or-later
import { appendFileSync } from 'node:fs';
import { expect, test } from 'vitest';
const OUT = process.env.OUT ?? '/tmp/claude-0/s/069141286365/scratchpad/out.txt';
const say = (...a: unknown[]): void => appendFileSync(OUT, a.map(String).join(' ') + '\n');
import { milestoneList, play, seasonTable, yearTable } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { floodHeights, Terrain } from '../../../src/core';

test('explore', () => {
  const mode = process.env.EX ?? 'map';
  if (mode === 'map') {
    const run = play({ content: CONTENT, mission: 'dev', difficulty: 'standard', years: 0 });
    const m = run.s.map;
    const fh = floodHeights(m);
    const lines: string[] = [];
    for (let y = 0; y < m.h; y++) {
      let row = '';
      for (let x = 0; x < m.w; x++) {
        const i = y * m.w + x;
        const t = m.terrain[i];
        if (m.bld[i]) row += '#';
        else if (m.feature[i] === 1) row += '=';
        else if (m.feature[i] > 1) row += 'f';
        else if (t === Terrain.Water) row += '~';
        else if (t === Terrain.Marsh) row += ',';
        else if (t === Terrain.Rock) row += '^';
        else if (t === Terrain.Sand) row += '.';
        else row += fh[i] === 255 ? 'M' : (fh[i] - 9).toString(16);
      }
      lines.push(String(y).padStart(2) + ' ' + row);
    }
    say(lines.join('\n'));
    return;
  }
  const diff = (process.env.DIFF ?? 'standard') as 'standard';
  const years = Number(process.env.YEARS ?? 15);
  const t0 = Date.now();
  const run = play({ content: CONTENT, mission: 'dev', difficulty: diff, years, steward: { greatWork: 'mastaba' } });
  say(yearTable(run.rows));
  say(milestoneList(run));
  say(seasonTable(run.rows));
  say('placed', JSON.stringify(run.steward.deeds), 'refused', [...run.refused], run.broken, run.lostOn, Date.now() - t0, 'ms');
  expect(run.broken).toBe('');
});
