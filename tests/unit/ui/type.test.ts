// SPDX-License-Identifier: GPL-3.0-or-later
// The type on the screen is the device's own: no font comes with the game. So the style sheets may
// only ask for what every system font has.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const UI = join(process.cwd(), 'src/ui');

function styleSheets(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return styleSheets(path);
    return entry.name.endsWith('.css') ? [path] : [];
  });
}

describe('the type on the screen', () => {
  it('never asks for small capitals, which some system fonts hold only in part', () => {
    const sheets = styleSheets(UI);
    expect(sheets.length).toBeGreaterThan(2);
    const asking = sheets.filter((path) =>
      /font-variant(-caps)?\s*:[^;]*(small|petite|unicase)/.test(readFileSync(path, 'utf8')),
    );
    expect(asking).toEqual([]);
  });
});
