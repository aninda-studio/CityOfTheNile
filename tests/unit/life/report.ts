// SPDX-License-Identifier: GPL-3.0-or-later
//
// The text that scripts/dev/life-diary.mjs prints.
import { dayOfYear } from '../../../src/core/calendar';
import { stepDay } from '../../../src/core/sim';
import { Feature, Terrain } from '../../../src/core/types';
import type { TownLife } from '../../../src/life';
import { lifeOf, openTown, setBuilding, type TestTown, type TownName, wholeMap } from './towns';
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
  /** Lists who lives there: of each kind how many at once, on the average and at most. */
  who?: boolean;
}

/** Counts every kind each few seconds while the town lives, without looking for anything else. */
function census(wish: ReportWish): string {
  const town = openTown(wish.town);
  if (wish.day >= 0) runTo(town, wish.day);
  const life = lifeOf();
  const view = wholeMap(town.state);
  life.update(town.state, town.ctx, view, 0);
  const most = new Map<string, number>();
  const sum = new Map<string, number>();
  let looks = 0;
  let days = 0;
  let largest = 0;
  for (let k = 0; k < wish.seconds * 10; k++) {
    days += 0.1 / 0.9;
    if (!wish.still && days >= 1) {
      days -= 1;
      stepDay(town.state, town.ctx);
      town.state.fx.length = 0;
    }
    life.update(town.state, town.ctx, view, 0.1);
    if (k % 50 !== 0) continue;
    looks++;
    const now = new Map<string, number>();
    for (const b of life.town.beings) now.set(b.kind.name, (now.get(b.kind.name) ?? 0) + 1);
    largest = Math.max(largest, life.town.beings.length);
    for (const [name, n] of now) {
      most.set(name, Math.max(most.get(name) ?? 0, n));
      sum.set(name, (sum.get(name) ?? 0) + n);
    }
  }
  const lines = [...most]
    .sort((a, b) => (sum.get(b[0]) ?? 0) - (sum.get(a[0]) ?? 0))
    .map(([name, n]) => `${name} ${((sum.get(name) ?? 0) / looks).toFixed(1)} (${n})`);
  return `${wish.town} from day ${wish.day}, ${wish.seconds} s, at most ${largest} at once: ${lines.join(', ')}`;
}

function chosen(life: TownLife, wish: ReportWish): number[] {
  if (wish.check) return [];
  const { companies } = life.town;
  const [sort, site] = wish.of.split('/');
  const sorts = sort ? [sort] : [...new Set(companies.map((c) => c.sort.name))];
  const who: number[] = [];
  for (const name of sorts) {
    const company = companies.find(
      (c) => c.sort.name === name && (site === undefined || c.site === Number(site)),
    );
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
  if (wish.who) return census(wish);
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
    out.push(
      `--- ${me ? `${me.company.sort.name}/${me.company.site} ${me.role} ${me.n}` : 'somebody who has gone'}`,
      ...diary.lines,
      '',
    );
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

/** Pastures here and there on dry open ground, until so many beasts are in the town. */
export function addHerds(town: TestTown, pastures: number): void {
  const { map } = town.state;
  const { w, h } = town.ctx.content.buildings.pasture;
  let left = pastures;
  for (let y = 2; y < map.h - h - 1 && left > 0; y += 2) {
    for (let x = 2; x < map.w - w - 1 && left > 0; x += 2) {
      let free = true;
      for (let ty = y - 1; ty <= y + h && free; ty++) {
        for (let tx = x - 1; tx <= x + w && free; tx++) {
          const i = ty * map.w + tx;
          free = map.bld[i] === 0 && map.terrain[i] !== Terrain.Water && map.feature[i] === Feature.None;
        }
      }
      if (!free) continue;
      setBuilding(town, 'pasture', x, y);
      left--;
      x += w + 6;
    }
  }
}

export interface Times {
  beings: number;
  beasts: number;
  figures: number;
  /** Milliseconds a frame: the average, that under which 99 of 100 lie, and the longest. */
  mean: number;
  most: number;
  longest: number;
}

/**
 * How long a look at the map takes when a town lives `seconds` with 60 looks a second. A busy machine breaks
 * in on any measurement, so the very same life (it is the same every time) is lived several times over, and
 * for each look the shortest time counts.
 */
export function timesOf(open: () => TestTown, seconds: number, share: number, rounds = 5): Times {
  const looks = Math.round(seconds * 60);
  const spent = new Float64Array(looks).fill(Number.POSITIVE_INFINITY);
  const out: Times = { beings: 0, beasts: 0, figures: 0, mean: 0, most: 0, longest: 0 };
  for (let round = 0; round < rounds; round++) {
    const town = open();
    const life = lifeOf();
    const whole = wholeMap(town.state);
    const view = { ...whole, y1: whole.y1 * share };
    life.update(town.state, town.ctx, view, 0);
    let owed = 0;
    let figures = 0;
    for (let k = 0; k < looks; k++) {
      owed += 1 / 60;
      if (owed >= 0.9) {
        owed -= 0.9;
        stepDay(town.state, town.ctx);
        town.state.fx.length = 0;
      }
      const from = performance.now();
      life.update(town.state, town.ctx, view, 1 / 60);
      spent[k] = Math.min(spent[k], performance.now() - from);
      figures += life.count;
    }
    const { beings } = life.town;
    out.beings = beings.length;
    out.beasts = beings.filter((b) => b.kind.set === 'beasts').length;
    out.figures = Math.round(figures / looks);
  }
  const sorted = [...spent].sort((a, b) => a - b);
  out.mean = sorted.reduce((a, b) => a + b, 0) / looks;
  out.most = sorted[Math.floor(looks * 0.99)] as number;
  out.longest = sorted[looks - 1] as number;
  return out;
}

export function times(name: TownName, seconds: number, pastures = 0): string {
  const out: string[] = [];
  const open = (): TestTown => {
    const town = openTown(name);
    addHerds(town, pastures);
    return town;
  };
  for (const share of [1, 0.6]) {
    const t = timesOf(open, seconds, share);
    out.push(
      `${name}: ${t.beings} beings, ${t.beasts} of them beasts, ${t.figures} figures in sight: mean ${t.mean.toFixed(3)} ms, ` +
        `99 of 100 under ${t.most.toFixed(2)} ms, longest ${t.longest.toFixed(2)} ms`,
    );
  }
  return out.join('\n');
}
