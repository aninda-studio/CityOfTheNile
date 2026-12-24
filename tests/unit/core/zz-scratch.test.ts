// SPDX-License-Identifier: GPL-3.0-or-later
import { it } from 'vitest';
import { takeBearings } from '../../../src/bots/survey';
import { CONTENT } from '../../../src/content';
import { newGame } from '../../../src/core/sim';

it('scratch: crest widths', () => {
  const out: string[] = [];
  for (const m of CONTENT.missions) {
    const s = newGame(CONTENT, m.id, "standard").state;
    out.push(`${m.id}=${takeBearings(s).crest}`);
  }
  console.log('CREST', out.join(' '));
});
