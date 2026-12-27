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
  /** All gaps of the grown towns, and whether they are too even together; null when there are too few to tell. */
  gaps: number[];
  tooEven: boolean | null;
  /** Grown towns whose own gaps are too even. Those with too few gaps count in the sum alone. */
  even: string[];
}

export function judge(towns: readonly Town[]): Verdict {
  const kin = towns.reduce((sum, t) => sum + t.kin, 0);
  const same = towns.reduce((sum, t) => sum + t.same, 0);
  const grown = towns.filter((t) => !PLANNED.has(t.mission));
  const gaps = grown.flatMap((t) => t.gaps);
  return {
    kin,
    same,
    alike: looksAlike({ kin, same }),
    gaps,
    tooEven: tooEven(gaps),
    even: grown.filter((t) => tooEven(t.gaps)).map((t) => t.mission),
  };
}

/** Everything that is over a limit, in words; empty when the towns pass. */
export function faults(v: Verdict): string[] {
  return [
    ...(v.alike ? ['too many neighbours look the same'] : []),
    ...(v.tooEven ? ['the gaps are too even in the grown towns together'] : []),
    ...(v.even.length ? [`the gaps are too even in ${v.even.join(', ')}`] : []),
  ];
}

const share = (part: number, whole: number): string =>
  whole ? `${Math.round((100 * part) / whole)} %` : 'none';

const tiles = (width: number): string => `${width} ${width === 1 ? 'tile' : 'tiles'}`;

/** What is said of a town's gaps. */
function gapsOf(t: Town): string {
  if (PLANNED.has(t.mission)) return 'laid out by the state, not judged';
  const even = tooEven(t.gaps);
  if (even === null) return 'too few to tell by itself';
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
  const over = faults(v);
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
          t.gaps.length ? `${tiles(width)}, ${share(times, t.gaps.length)}` : '-',
          t.gaps.length ? spread(t.gaps).toFixed(2) : '-',
          gapsOf(t),
        ];
      }),
    ]),
    ...(v.gaps.length
      ? [
          `The towns that grew, together: ${v.gaps.length} gaps, ${share(commonest(v.gaps).times, v.gaps.length)} of them ${tiles(commonest(v.gaps).width)} wide, spread ${spread(v.gaps).toFixed(2)}${v.tooEven ? ': TOO EVEN' : ''}.`,
        ]
      : []),
    `The spread is 0 when all gaps are alike. It must be at least ${UNEVEN_FROM.toFixed(2)}.`,
    '',
    over.length ? `Not passed: ${over.join('; ')}.` : 'Passed.',
    ...(v.tooEven === null ? ['Too few gaps in the towns that grew to say how even they are.'] : []),
  ].join('\n');
}
