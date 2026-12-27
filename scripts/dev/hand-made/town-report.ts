// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which test towns are measured, and what is said of them (scripts/dev/check-streets.mjs).
import { commonest, looksAlike, type Measured, SAME_AT_MOST, tooEven, UNEVEN_FROM } from './streets';
import { spread } from './words';

/** The missions, and the years after which their towns have several hundred people and are quickly played. */
export const MISSIONS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'] as const;
export const YEARS = 4;

/**
 * Towns that the state laid out for pyramid builders and settlers, with straight streets and like plots
 * (docs/research/life/town-plans.md, "Towns made by the state"). There even gaps are right, so they are told but
 * not judged.
 */
export const PLANNED: ReadonlySet<string> = new Set(['m5', 'm7']);

export interface Town extends Measured {
  mission: string;
  years: number;
  people: number;
  buildings: number;
}

export interface Verdict {
  /** The towns together, because one small town has too few pairs of a kind to tell. */
  kin: number;
  same: number;
  alike: boolean;
  /** Grown towns whose gaps are too even, and those with too few gaps to tell. */
  even: string[];
  unsure: string[];
}

export function judge(towns: readonly Town[]): Verdict {
  const kin = towns.reduce((sum, t) => sum + t.kin, 0);
  const same = towns.reduce((sum, t) => sum + t.same, 0);
  const grown = towns.filter((t) => !PLANNED.has(t.mission));
  return {
    kin,
    same,
    alike: looksAlike({ kin, same }),
    even: grown.filter((t) => tooEven(t.gaps) === true).map((t) => t.mission),
    unsure: grown.filter((t) => tooEven(t.gaps) === null).map((t) => t.mission),
  };
}

const share = (part: number, whole: number): string =>
  whole ? `${Math.round((100 * part) / whole)} %` : 'none';

/** What is said of a town's gaps. */
function gapsOf(t: Town): string {
  const even = tooEven(t.gaps);
  if (even === null) return 'too few gaps to tell';
  if (PLANNED.has(t.mission)) return 'laid out by the state, not judged';
  return even ? 'TOO EVEN' : 'uneven enough';
}

/** Columns as wide as their widest cell: the first and the last to the left, numbers to the right. */
function table(rows: readonly (readonly string[])[]): string[] {
  const wide = (rows[0] ?? []).map((_, i) => Math.max(...rows.map((row) => row[i]?.length ?? 0)));
  return rows.map((row) =>
    row
      .map((cell, i) =>
        i === 0 || i === row.length - 1 ? cell.padEnd(wide[i] ?? 0) : cell.padStart(wide[i] ?? 0),
      )
      .join('  ')
      .trimEnd(),
  );
}

export function report(towns: readonly Town[]): string {
  const v = judge(towns);
  const kinds = new Map<string, { same: number; of: number }>();
  for (const { type, same, of } of towns.flatMap((t) => t.kinds)) {
    const sum = kinds.get(type) ?? { same: 0, of: 0 };
    kinds.set(type, { same: sum.same + same, of: sum.of + of });
  }
  const told = (list: readonly { type: string; same: number; of: number }[]): string =>
    list
      .filter((k) => k.same)
      .map((k) => `${k.type} ${k.same} of ${k.of}`)
      .join(', ');
  const all = told([...kinds].map(([type, k]) => ({ type, ...k })).sort((a, b) => b.same - a.same));
  const years = [...new Set(towns.map((t) => t.years))].join(' and ');
  return [
    `Measured ${towns.length} test ${towns.length === 1 ? 'town' : 'towns'}, laid out by the test player in ${years} years.`,
    '',
    'NEIGHBOURS OF ONE KIND THAT LOOK THE SAME',
    ...table([
      ['town', 'people', 'buildings', 'neighbours', 'of one kind', 'the same look', 'share', ''],
      ...towns.map((t) => [
        t.mission,
        `${t.people}`,
        `${t.buildings}`,
        `${t.pairs}`,
        `${t.kin}`,
        `${t.same}`,
        share(t.same, t.kin),
        told(t.kinds),
      ]),
    ]),
    `Together ${v.same} of ${v.kin} pairs, ${share(v.same, v.kin)}. At most ${share(SAME_AT_MOST, 1)} may look the same.`,
    ...(all ? [`By kind: ${all}.`] : []),
    '',
    'THE GAPS BETWEEN NEIGHBOURS ON ONE SIDE OF A STREET',
    ...table([
      ['town', 'wall to wall', 'with a gap', 'built or planted', 'commonest gap', 'spread', ''],
      ...towns.map((t) => {
        const { width, times } = commonest(t.gaps);
        return [
          t.mission,
          `${t.touching}`,
          `${t.gaps.length}`,
          `${t.filled}`,
          t.gaps.length ? `${width} ${width === 1 ? 'tile' : 'tiles'}, ${share(times, t.gaps.length)}` : '-',
          t.gaps.length ? spread(t.gaps).toFixed(2) : '-',
          gapsOf(t),
        ];
      }),
    ]),
    `The spread is 0 when all gaps are alike. A town that grew must have at least ${UNEVEN_FROM.toFixed(2)}.`,
    '',
    v.alike || v.even.length
      ? `Not passed: ${[
          ...(v.alike ? ['too many neighbours look the same'] : []),
          ...(v.even.length ? [`the gaps are too even in ${v.even.join(', ')}`] : []),
        ].join('; ')}.`
      : `Passed${v.unsure.length ? `, but too few gaps to tell in ${v.unsure.join(', ')}` : ''}.`,
  ].join('\n');
}
