// SPDX-License-Identifier: GPL-3.0-or-later
//
// The text that scripts/dev/life-diary.mjs prints.
import { dayOfYear } from '../../../src/core/calendar';
import { stepDay } from '../../../src/core/sim';
import type { TownLife } from '../../../src/life';
import { lifeOf, openTown, type TestTown, type TownName, wholeMap } from './towns';
import { watch } from './watch';

export interface ReportWish {
  town: TownName;
  seconds: number;
  /** `herds` or `herds/12`; empty for one of each sort. */
  of: string;
  role: string;
  day: number;
  still: boolean;
  check: boolean;
}

function chosen(life: TownLife, wish: ReportWish): number[] {
  if (wish.check) return [];
  const { companies } = life.town;
  const [sort, site] = wish.of.split('/');
  const sorts = sort ? [sort] : [...new Set(companies.map((c) => c.sort.name))];
  const who: number[] = [];
  for (const name of sorts) {
    const company = companies.find((c) => c.sort.name === name && (site === undefined || c.site === Number(site)));
    const roles = new Set<string>();
    for (const m of company?.members ?? []) {
      // One of each role is enough, unless a role was asked for.
      if (wish.role ? m.role !== wish.role : roles.has(m.role)) continue;
      roles.add(m.role);
      who.push(m.who);
    }
  }
  return who;
}

/** Lets the calendar run to a day of the year. */
export function runTo(town: TestTown, day: number): void {
  for (let k = 0; k < 365 && dayOfYear(town.state.day) !== day; k++) stepDay(town.state, town.ctx);
}

export function report(wish: ReportWish): string {
  const town = openTown(wish.town);
  if (wish.day >= 0) runTo(town, wish.day);
  const start = dayOfYear(town.state.day);
  const { life, checks, diaries } = watch(town, {
    seconds: wish.seconds,
    days: !wish.still,
    whose: (l) => chosen(l, wish),
  });
  const out: string[] = [];
  for (const [k, diary] of diaries.entries()) {
    const me = life.town.being(chosen(life, wish)[k] ?? 0);
    out.push(`--- ${me ? `${me.company.sort.name}/${me.company.site} ${me.role} ${me.n}` : 'somebody who has gone'}`, ...diary.lines, '');
  }
  const { beings, companies, ways } = life.town;
  out.push(
    `${wish.town}: ${beings.length} beings in ${companies.length} companies, day ${start} to ${dayOfYear(town.state.day)} of the year, ` +
      `${beings.filter((b) => !b.hidden).length} in the open; ${ways.tally.found} ways found (${ways.tally.short} short of the goal), ` +
      `${Math.round(ways.tally.tiles / Math.max(1, ways.tally.found))} tiles looked at for each`,
    `Absurdities in ${Math.round(checks.watched / 60)} minutes of life: ${
      [...checks.found].map(([what, n]) => `${what} ${n}`).join(', ') || 'none'
    }`,
    ...checks.examples.map((line) => `  ${line}`),
  );
  return out.join('\n');
}

/** Milliseconds of the average, the 99th of a hundred and the longest look at the map. */
export function times(name: TownName, seconds: number): string {
  const out: string[] = [];
  for (const share of [1, 0.5]) {
    const town = openTown(name);
    const life = lifeOf();
    const whole = wholeMap(town.state);
    const view = { ...whole, y1: whole.y1 * share };
    life.update(town.state, town.ctx, view, 0);
    const spent: number[] = [];
    let figures = 0;
    let owed = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
      owed += 1 / 60;
      if (owed >= 0.9) {
        owed -= 0.9;
        stepDay(town.state, town.ctx);
        town.state.fx.length = 0;
      }
      const from = performance.now();
      life.update(town.state, town.ctx, view, 1 / 60);
      spent.push(performance.now() - from);
      figures += life.count;
    }
    const mean = spent.reduce((a, b) => a + b, 0) / spent.length;
    const sorted = [...spent].sort((a, b) => a - b);
    out.push(
      `${name}: ${life.town.beings.length} beings, ${Math.round(figures / spent.length)} figures: mean ${mean.toFixed(3)} ms, ` +
        `99 of 100 under ${(sorted[Math.floor(sorted.length * 0.99)] ?? 0).toFixed(2)} ms, longest ${(sorted[sorted.length - 1] ?? 0).toFixed(2)} ms`,
    );
  }
  return out.join('\n');
}
