// SPDX-License-Identifier: GPL-3.0-or-later
//
// One company to look at, whatever the tables of who is met when and where say, and a man for the shy to be
// shy of.
import type { TownLife } from '../../../src/life';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { type Row, stay } from '../../../src/life/steps';
import { lifeOf, openTown, type TestTown, type TownName, wholeMap } from './towns';

/** A man who stands about, for the shy to be shy of. */
class Stranger extends Company {
  override muster(): void {
    this.keep('man', 'man', 1);
  }
  override arrive(me: Being): void {
    me.x = 1;
    me.y = 1;
  }
  override *live(_me: Being): Row {
    yield stay('stand', 1000, 'stand');
  }
}
const STRANGER: CompanyKind = {
  name: 'stranger',
  sites: () => [1],
  found: (town, site, sort) => new Stranger(town, site, sort),
};

export interface Watched {
  life: TownLife;
  town: TestTown;
  beasts: Being[];
  man: Being;
  company: Company;
  pass(seconds: number, look?: () => void): void;
  /** Makes it that hour of their day from now on, and lets them settle to it for so many seconds. */
  at(hour: number, seconds?: number): void;
}

/** One company of a sort, whatever the table of who is met when says, and a man; the town is opened at that hour. */
export function watch(sort: CompanyKind, town: TownName, day?: number, hour?: number): Watched {
  const t = openTown(town);
  // Only the season is asked for; water and corn stay as they were saved.
  if (day !== undefined) t.state.day += day - (t.state.day % 365);
  const life = lifeOf([{ ...sort, sites: () => [1] }, STRANGER], hour);
  life.update(t.state, t.ctx, wholeMap(t.state), 0);
  const { companies, beings } = life.town;
  const company = companies.find((c) => c.sort.name === sort.name) as Company;
  const man = beings.find((b) => b.kind.name === 'man') as Being;
  let held = -1;
  const clocks = (): Set<Being['clock']> => new Set([company.clock, ...company.members.map((m) => m.clock)]);
  const pass = (seconds: number, look?: () => void): void => {
    for (let s = 0; s < seconds - 1e-9; s += 1 / 30) {
      // A shown day takes three minutes: without this the noon of a test would soon be evening.
      if (held >= 0) for (const clock of clocks()) clock.hour = held;
      life.update(t.state, t.ctx, wholeMap(t.state), 1 / 30);
      look?.();
    }
  };
  return {
    life,
    town: t,
    beasts: company.members,
    man,
    company,
    pass,
    at(hour, seconds = 1) {
      held = hour;
      pass(seconds);
    },
  };
}
