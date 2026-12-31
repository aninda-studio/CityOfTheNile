// SPDX-License-Identifier: GPL-3.0-or-later
//
// A list of bodies without shapes: names, sizes and the length of a step of every body that the sample
// companies ask for. The tests and the diary live by it, so that neither waits for the workshop. It is
// never loaded by the game.
import type { ActEntry, LiveList, ModelEntry, RigEntry, SetEntry } from '../art/live-types';
import { Ids, shippedList } from './ids';
import type { Kind } from './kinds';
import { BIRDS } from './kinds/birds';
import { KEPT } from './kinds/kept';
import { WILD } from './kinds/wild';

/** Acts that move, with the ground covered by one cycle in tiles; and acts on the spot, with their length in ms. */
type Moves = Readonly<Record<string, number>>;

const PERSON_MOVES: Moves = {
  stroll: 0.22,
  walk: 0.28,
  run: 0.55,
  head: 0.24,
  shoulder: 0.25,
  hands: 0.25,
  lead: 0.26,
  drive: 0.27,
  wade: 0.22,
  swim: 0.3,
  // The sower scatters as he walks.
  sow: 0.23,
};
const PERSON_STAYS = [
  'stand',
  'talk',
  'squat',
  'sit',
  'sleep',
  'drink',
  'eat',
  'scoop',
  'hoe',
  'reap',
  'reap-up',
  'glean',
  'pluck',
  'pluck-up',
  'lift',
  'lean',
  'spin',
  'grind',
  'play',
  'watch',
  'alert',
  'row',
  'paddle',
  'paddle-left',
  'steer',
  'steer-left',
  'helm',
  'helms',
  'sound',
  'pole',
  'pole-still',
  'hands-still',
  'angle',
  'spear',
  'haul',
  'braces',
  'fill',
];
const CATTLE_MOVES: Moves = { walk: 0.36, forage: 0.2, trot: 0.6, run: 1.1, wade: 0.3, swim: 0.3 };
const BEAST_STAYS = ['stand', 'lie', 'alert', 'graze', 'drink', 'chew', 'sleep', 'scratch', 'shake', 'feed'];
const SMALL_MOVES: Moves = { walk: 0.2, forage: 0.11, creep: 0.16, trot: 0.34, run: 0.7, swim: 0.2 };
const WILD_STAYS = ['sit', 'sniff', 'float', 'yawn', 'under', 'call', 'root', 'browse'];
const BIRD_STAYS = [
  'stand',
  'alert',
  'probe',
  'sweep',
  'peck',
  'preen',
  'sleep',
  'float',
  'dabble',
  'doze',
  'under',
  'drink',
  'call',
];

const ONCE = new Set(['down', 'up', 'land', 'leap']);

function rig(moves: Moves, stays: readonly string[], once: readonly string[] = []): RigEntry {
  const acts: Record<string, ActEntry> = {};
  let at = 0;
  for (const [name, stride] of Object.entries(moves)) {
    acts[name] = [at, 12, stride, 0, 0];
    at += 24;
  }
  for (const name of [...stays, ...once]) {
    acts[name] = [at, 6, 0, ONCE.has(name) ? 1100 : 2400, once.includes(name) ? 1 : 0];
    at += 12;
  }
  return { bones: ['root'], acts };
}

const model = (rigName: string, box: readonly [number, number, number]): ModelEntry => ({
  rig: rigName,
  kind: 'body',
  near: [0, 1, 0, 3],
  box,
});

function set(rigs: Record<string, RigEntry>, models: Record<string, ModelEntry>): SetEntry {
  return {
    file: '',
    mark: '',
    reach: 2,
    points: [0, 1],
    indices: [0, 3],
    poses: [0, 1],
    colours: [],
    rigs,
    models,
  };
}

const grown = (tall: number): ModelEntry => model('adult', [0.09, 0.13, tall]);

/** Those that go close to the ground: they lie and are off again, without getting up first. */
const LOW: ReadonlySet<string> = new Set([
  'crocodile',
  'monitor',
  'lizard',
  'turtle',
  'cobra',
  'striped',
  'mongoose',
  'hedgehog',
  'rat',
  'mouse',
]);

/** A body for every kind that has none of its own here, as long and as broad as its kind is told to be. */
function forKinds(have: Record<string, ModelEntry>, kinds: readonly Kind[]): Record<string, ModelEntry> {
  const all = { ...have };
  for (const kind of kinds) {
    const name = kind.bodies[0] ?? kind.name;
    const { length, breadth } = kind;
    if (kind.flight) {
      all[name] ??= model('bird', [length, breadth, length * 0.9]);
      all[`${name}-wing`] ??= model('bird-wing', [length, length * 2.2, breadth]);
    } else all[name] ??= model(LOW.has(kind.name) ? 'low' : 'small', [length, breadth, length * 0.6]);
  }
  return all;
}

/** What a tied beast is tied with. */
const TETHERS: Record<string, ModelEntry> = {
  'tether-ox': { ...model('cattle', [0.3, 0.1, 0.2]), kind: 'tool' },
  'tether-donkey': { ...model('small', [0.2, 0.08, 0.15]), kind: 'tool' },
};

export function standInList(): LiveList {
  const adult = rig(PERSON_MOVES, PERSON_STAYS);
  const cattle = rig(CATTLE_MOVES, BEAST_STAYS, ['down', 'up']);
  const people = {
    man: grown(0.36),
    worker: grown(0.36),
    woman: grown(0.34),
    workwoman: grown(0.34),
    elder: grown(0.34),
    crone: grown(0.32),
    boy: model('child', [0.08, 0.1, 0.27]),
    girl: model('child', [0.08, 0.1, 0.27]),
    child: model('child', [0.07, 0.09, 0.2]),
  };
  const beasts = {
    ox: model('cattle', [0.53, 0.14, 0.33]),
    cow: model('cattle', [0.5, 0.13, 0.31]),
    calf: model('small', [0.3, 0.09, 0.2]),
    donkey: model('small', [0.38, 0.1, 0.28]),
    sheep: model('small', [0.24, 0.08, 0.16]),
    goat: model('small', [0.22, 0.07, 0.17]),
    dog: model('small', [0.2, 0.06, 0.13]),
  };
  return {
    v: 2,
    sets: {
      people: set({ adult, child: rig({ ...PERSON_MOVES, walk: 0.22 }, PERSON_STAYS) }, people),
      beasts: set(
        {
          cattle,
          small: rig(SMALL_MOVES, [...BEAST_STAYS, ...WILD_STAYS], ['down', 'up', 'leap']),
          low: rig(SMALL_MOVES, [...BEAST_STAYS, ...WILD_STAYS], ['leap']),
          bird: rig({ walk: 0.08, run: 0.14, hop: 0.05 }, BIRD_STAYS),
          'bird-wing': rig({}, ['fly', 'glide', 'soar', 'hover', 'dive'], ['rise', 'land']),
        },
        { ...forKinds(beasts, [...BIRDS, ...KEPT, ...WILD]), ...TETHERS },
      ),
      // The boats are those of the game: their crews sit where the seats in them are.
      boats: shippedList().sets.boats ?? set({ skiff: rig({}, ['stand', 'row']) }, {}),
      // And so are the things that lie about.
      things:
        shippedList().sets.things ??
        set({ laid: rig({}, ['stand']) }, { fodder: model('laid', [0.35, 0.35, 0.03]) }),
    },
  };
}

export const standIns = (): Ids => new Ids(standInList(), {});
