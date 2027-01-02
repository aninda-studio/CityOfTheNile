// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the beasts of the desert's edge, the wet grass and the reeds live: which ground, how many together, at
// what hours. From part 4 and the cards of docs/research/life/animals-wild.md. How often a band is there at
// all in which age: presence.ts. Numbers of a band are those that find room on a map of a few hundred
// metres [guess], never more than the sheet has.
import type { Roams } from './band';
import { from } from './presence';

/** They feed early and late, and lie through the heat between. */
const COOL = [
  [5, 9],
  [16, 19.5],
] as const;

export const ROAMS: readonly Roams[] = [
  {
    // At low water the heat drives it to the river; when the river rises it goes back to the desert.
    kind: 'gazelle',
    group: [3, 8],
    young: { kind: 'fawn', share: 0.35, year: from(3, 10, 6, 15) },
    each: 170,
    most: 2,
    grounds: ['desertEdge', 'desert'],
    quiet: 5,
    drinks: {
      year: from(4, 1, 6, 24),
      at: [
        [5.4, 7],
        [17.4, 18.8],
      ],
    },
    feeds: [
      [5, 8.5],
      [16.6, 20.8],
    ],
    bite: 'browse',
    spread: 2.2,
    stays: [40, 100],
    fright: 'scatter',
  },
  {
    // One is always on watch; at its snort all are off in one file, with sudden turns.
    kind: 'hartebeest',
    group: [4, 9],
    each: 190,
    most: 1,
    grounds: ['grass', 'marsh', 'grazing'],
    quiet: 7,
    feeds: COOL,
    bite: 'graze',
    spread: 2.6,
    stays: [50, 120],
    fright: 'file',
  },
  {
    // Down the slope at dawn to feed and drink, at noon on the ledges.
    kind: 'ibex',
    group: [2, 6],
    each: 80,
    most: 1,
    grounds: ['cliff', 'desertEdge'],
    quiet: 4,
    drinks: { year: from(4, 1, 8, 31), at: [[5.2, 6.8]] },
    feeds: [
      [5, 9],
      [16.8, 19.5],
    ],
    bite: 'browse',
    spread: 1.6,
    stays: [45, 110],
    fright: 'file',
  },
  {
    kind: 'barbarysheep',
    group: [3, 7],
    each: 90,
    most: 1,
    grounds: ['cliff', 'desertEdge'],
    quiet: 5,
    keepsHours: true,
    feeds: [
      [5, 8],
      [17, 20],
    ],
    bite: 'graze',
    spread: 1.5,
    stays: [50, 120],
    fright: 'file',
  },
  {
    kind: 'ostrich',
    group: [2, 4],
    each: 260,
    most: 1,
    grounds: ['desert', 'desertEdge'],
    quiet: 7,
    feeds: [[5.6, 18.4]],
    bite: 'peck',
    spread: 2.6,
    stays: [35, 80],
    fright: 'scatter',
  },
  {
    // "It faces the hunter instead of fleeing": a hippo's weight on four quick legs.
    kind: 'aurochs',
    group: [3, 6],
    each: 200,
    most: 1,
    grounds: ['marsh', 'grass'],
    quiet: 7,
    drinks: { at: [[11, 12.5]] },
    feeds: COOL,
    bite: 'graze',
    spread: 2.4,
    stays: [60, 140],
    fright: 'faces',
  },
  {
    // It grazes at dusk and by night, scents a man, and is gone. Nobody sees it feed at noon, in winter either.
    kind: 'wildass',
    keepsHours: true,
    group: [2, 5],
    each: 240,
    most: 1,
    grounds: ['desert', 'desertEdge'],
    quiet: 7,
    feeds: [
      [16.5, 20.8],
      [4, 8.5],
    ],
    bite: 'graze',
    spread: 2.4,
    stays: [45, 110],
    fright: 'scatter',
  },
  {
    kind: 'oryx',
    group: [2, 4],
    each: 300,
    most: 1,
    grounds: ['desert'],
    quiet: 9,
    feeds: COOL,
    bite: 'graze',
    spread: 2.2,
    stays: [50, 120],
    fright: 'scatter',
  },
  {
    // Half-wild pigs of the northern marsh, "morning and evening".
    kind: 'boar',
    group: [1, 3],
    young: { kind: 'striped', share: 1.4, year: from(2, 15, 7, 1) },
    each: 110,
    most: 1,
    grounds: ['marsh'],
    quiet: 5,
    feeds: [
      [5, 8.5],
      [16.5, 20.5],
    ],
    bite: 'root',
    spread: 1.4,
    stays: [40, 90],
    fright: 'file',
  },
];
