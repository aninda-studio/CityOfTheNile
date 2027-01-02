// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which beasts and birds are at home in the valley of an age, by where one comes upon them: the lines of the page
// "Beasts and birds". Whether a kind belongs to an age is said by the tables of the evidence (presence.ts,
// keeps.ts); here stands only where to look for it, and under whose name the young stand in those tables.
import { KEEPS } from './keeps';
import { MET } from './presence';

/** A kind; the name under which the tables have it, where that is another; and the first age in which it is told apart. */
type Entry = string | readonly [kind: string, as: string, from?: number];

interface Place {
  readonly name: string;
  readonly table: Readonly<Record<string, string>>;
  readonly kinds: readonly Entry[];
}

const PLACES: readonly Place[] = [
  {
    name: 'yard',
    table: KEEPS,
    kinds: [
      'dog',
      ['cur', 'dog', 7],
      'hound',
      ['puppy', 'dog'],
      'cat',
      'goose',
      'gosling',
      'tamecrane',
      'pig',
      ['piglet', 'pig'],
      ['pen-gazelle', 'gazelle'],
      ['pen-ibex', 'ibex'],
      ['pen-oryx', 'oryx'],
      'monkey',
      'baboon',
    ],
  },
  {
    name: 'pasture',
    table: KEEPS,
    kinds: [
      'cow',
      'ox',
      ['calf', 'cow'],
      'donkey',
      ['foal', 'donkey'],
      'sheep',
      ['ram', 'sheep'],
      ['lamb', 'sheep'],
      'goat',
      ['kid', 'goat'],
    ],
  },
  {
    name: 'lanes',
    table: MET,
    kinds: [
      'sparrow',
      'dove',
      'hoopoe',
      'swallow',
      'swift',
      'beeeater',
      'crow',
      'kite',
      'falcon',
      'egret',
      'lapwing',
      ['northlapwing', 'lapwing'],
      'wagtail',
      ['yellowwagtail', 'wagtail'],
      'lark',
      'quail',
      'mouse',
      'rat',
      ['housebat', 'bat'],
      'bat',
      'hedgehog',
      'mongoose',
      'lizard',
      'cobra',
    ],
  },
  {
    name: 'river',
    table: MET,
    kinds: [
      'hippo',
      'hippocalf',
      'crocodile',
      'turtle',
      'monitor',
      'mullet',
      'junglecat',
      'boar',
      ['striped', 'boar'],
      'heron',
      ['littleegret', 'egret'],
      'ibis',
      'glossyibis',
      'stork',
      'blackstork',
      'saddlebill',
      'spoonbill',
      'flamingo',
      'crane',
      'pelican',
      'cormorant',
      'kingfisher',
      'plover',
      'avocet',
      'duck',
      ['teal', 'duck'],
      ['wildgoose', 'goose'],
      'nilegoose',
      'coot',
      'moorhen',
    ],
  },
  {
    name: 'desert',
    table: MET,
    kinds: [
      'gazelle',
      ['fawn', 'gazelle'],
      'hare',
      'hartebeest',
      'ibex',
      'oryx',
      'barbarysheep',
      'wildass',
      'aurochs',
      'ostrich',
      'jackal',
      'fox',
      'hyena',
      'vulture',
      'griffon',
      'raven',
      'hermitibis',
      'sandgrouse',
    ],
  },
];

/** Those that somebody who lives there meets at least a few times a year. */
const OFTEN: ReadonlySet<string> = new Set(['e', 'c', 's']);

/** One line of the list. */
export interface Line {
  readonly kind: string;
  readonly written: boolean;
}

/**
 * The lines for a valley of that age. A rare kind, or one that only the great have in their yards, has no line
 * until it has been met: nobody waits for it before an empty one. What never lived there never has one.
 */
export function linesOf(
  age: number,
  met: (kind: string) => boolean,
): { place: string; lines: readonly Line[] }[] {
  return PLACES.map(({ name, table, kinds }) => ({
    place: name,
    lines: kinds.flatMap((entry): Line[] => {
      const [kind, as, from] =
        typeof entry === 'string' ? [entry, entry, 1] : [entry[0], entry[1], entry[2] ?? 1];
      const letter = age < from ? '-' : (table[as]?.[age - 1] ?? '-');
      const written = letter !== '-' && met(kind);
      return written || OFTEN.has(letter) ? [{ kind, written }] : [];
    }),
  })).filter(({ lines }) => lines.length > 0);
}
