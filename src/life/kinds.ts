// SPDX-License-Identifier: GPL-3.0-or-later
//
// What each kind of being can do with its body: how fast it goes at each gait, how quickly it gathers and
// loses speed, how sharply it turns, how much room it takes, how deep it wades, how near it lets people
// come. Lengths in tiles (4.6 m), speeds in tiles a second, angles in radians.
//
// People and boats: docs/research/life/nature-in-numbers.md 1 and 6. The sheet of the kept animals was not
// finished when this was written, so the speeds of beasts and birds marked [guess] are common knowledge
// about living animals, to be set right from docs/research/life/animals-kept.md and birds.md.
import type { SetName } from '../art/live-types';

/** Metres a second as tiles a second. */
export const mps = (metres: number): number => metres / 4.6;

/** Who walks over the land in the same way: see ways.ts. */
export type Walker = 'person' | 'herd' | 'dog' | 'wild' | 'swimmer' | 'boat';

/** An act of moving and the fastest it is good for. */
export interface Gait {
  readonly act: string;
  readonly speed: number;
}

export interface Flight {
  /** Speed on the wing, and the height at which it travels, in tiles. */
  readonly speed: number;
  readonly height: number;
  /** Tiles a second upwards. */
  readonly climb: number;
  /** Share of a level flight that is spent gliding. */
  readonly glide: number;
}

export interface Kind {
  readonly name: string;
  readonly set: SetName;
  /** Names of the bodies it may have, the first that exists is taken. Default: its own name. */
  readonly bodies: readonly string[];
  readonly walker: Walker;
  /** What it goes at when nothing presses it. */
  readonly pace: number;
  /** From the slowest to the fastest. */
  readonly gaits: readonly Gait[];
  /** Seconds in which it comes near the speed it wants; and what it can gain or lose at most, tiles a second, each second. */
  readonly ease: number;
  readonly brake: number;
  /** The quickest turn on the spot, radians a second; and the sideways pull it bears while going, tiles a second, each second. */
  readonly turn: number;
  readonly grip: number;
  /** How far it leans into a turn: 1 as a runner does, 0 not at all. */
  readonly leans: number;
  /** Length and breadth of the room it takes, in tiles. */
  readonly length: number;
  readonly breadth: number;
  /** Smallest and largest of its kind against the model. */
  readonly size: readonly [number, number];
  /** Depth of water it walks through, in tiles; and whether it swims beyond that. */
  readonly wades: number;
  readonly swims: number;
  /** Distances from a person at which it lifts its head, goes away, flees. 0: it does not mind. */
  readonly shy: readonly [look: number, go: number, flee: number];
  readonly flight: Flight | null;
}

type Told = Partial<Kind> & Pick<Kind, 'name'>;

function beast(told: Told): Kind {
  return {
    set: 'beasts',
    bodies: [told.name],
    walker: 'herd',
    pace: mps(1),
    gaits: [{ act: 'walk', speed: mps(1.6) }],
    ease: 0.5,
    brake: mps(3),
    turn: 2.2,
    grip: mps(3),
    leans: 0.3,
    length: 0.3,
    breadth: 0.1,
    size: [0.92, 1.06],
    wades: 0.12,
    swims: 0,
    shy: [0, 0, 0],
    flight: null,
    ...told,
  };
}

/** A person: a pace of their own, 1.3 m/s on the average, and the rule `dv/dt = (wanted - v) / 0.54 s`. */
function person(told: Told): Kind {
  return beast({
    set: 'people',
    walker: 'person',
    pace: mps(1.35),
    gaits: [
      { act: 'stroll', speed: mps(0.85) },
      { act: 'walk', speed: mps(2.1) },
      { act: 'run', speed: mps(4.5) },
    ],
    ease: 0.54,
    brake: mps(3.5),
    turn: 4.5,
    grip: mps(4),
    leans: 0.25,
    length: 0.1,
    breadth: 0.12,
    size: [0.95, 1.05],
    wades: 0.2,
    // Whoever grew up at the river swims; boys who swim are in the tombs.
    swims: mps(0.5),
    ...told,
  });
}

/** Every body of people has an early form for the first two missions (`early-man`). */
const LIST: readonly Kind[] = [
  person({ name: 'man', bodies: ['man', 'worker'] }),
  person({ name: 'worker', bodies: ['worker', 'man'] }),
  person({ name: 'herdsman', bodies: ['worker', 'man'] }),
  person({ name: 'woman', bodies: ['woman', 'workwoman'], pace: mps(1.2), size: [0.93, 1.02] }),
  person({ name: 'workwoman', bodies: ['workwoman', 'woman'], pace: mps(1.2), size: [0.93, 1.02] }),
  person({ name: 'elder', bodies: ['elder'], pace: mps(0.85), size: [0.93, 1.0], turn: 2.5, swims: 0 }),
  person({
    name: 'crone',
    bodies: ['crone', 'elder'],
    pace: mps(0.8),
    size: [0.92, 0.99],
    turn: 2.5,
    swims: 0,
  }),
  person({ name: 'boy', bodies: ['boy'], pace: mps(1.25), size: [0.9, 1.1], wades: 0.14 }),
  person({ name: 'girl', bodies: ['girl'], pace: mps(1.2), size: [0.9, 1.1], wades: 0.14 }),
  person({
    name: 'child',
    bodies: ['child', 'boy'],
    pace: mps(0.85),
    size: [0.85, 1.1],
    wades: 0.07,
    swims: 0,
  }),

  // Cattle [guess for the speeds]: about 1 m/s at a walk; a grazing step is slower; they trot at 2.5 to 3,
  // run at 6. They swim well, "only heads and horns out" (people-animals.md 4).
  ...(['cow', 'ox'] as const).map((name) =>
    beast({
      name,
      bodies: name === 'cow' ? ['cow', 'ox'] : ['ox', 'cow'],
      pace: mps(name === 'cow' ? 0.95 : 0.85),
      gaits: [
        { act: 'walk', speed: mps(1.7) },
        { act: 'trot', speed: mps(3.2) },
        { act: 'run', speed: mps(6) },
      ],
      ease: 0.9,
      brake: mps(1.8),
      turn: 0.9,
      grip: mps(1.6),
      leans: 0.15,
      length: 0.5,
      breadth: 0.14,
      wades: 0.19,
      swims: mps(0.6),
      shy: [0.9, 0.45, 0],
    }),
  ),
  beast({
    name: 'calf',
    pace: mps(1.05),
    gaits: [
      { act: 'walk', speed: mps(1.6) },
      { act: 'trot', speed: mps(3) },
      { act: 'run', speed: mps(5.5) },
    ],
    ease: 0.5,
    turn: 1.8,
    length: 0.29,
    breadth: 0.09,
    size: [0.85, 1.1],
    wades: 0.11,
    swims: mps(0.45),
    shy: [1.4, 0.8, 0.3],
  }),
  beast({
    name: 'donkey',
    pace: mps(1.2),
    gaits: [
      { act: 'walk', speed: mps(1.7) },
      { act: 'trot', speed: mps(3.4) },
      { act: 'run', speed: mps(7) },
    ],
    ease: 0.6,
    turn: 1.6,
    length: 0.38,
    breadth: 0.11,
    wades: 0.14,
    swims: mps(0.5),
    shy: [0.8, 0.35, 0],
  }),
  ...(['sheep', 'goat'] as const).map((name) =>
    beast({
      name,
      pace: mps(name === 'goat' ? 1.15 : 1.05),
      gaits: [
        { act: 'walk', speed: mps(1.6) },
        { act: 'trot', speed: mps(2.8) },
        { act: 'run', speed: mps(6) },
      ],
      ease: 0.4,
      turn: 2.6,
      length: 0.23,
      breadth: 0.08,
      wades: 0.08,
      swims: mps(0.4),
      shy: [1.3, 0.7, 0.35],
    }),
  ),
  beast({
    name: 'kid',
    pace: mps(1.1),
    turn: 3.5,
    length: 0.13,
    breadth: 0.05,
    wades: 0.04,
    shy: [1.5, 0.9, 0.4],
  }),
  beast({
    name: 'dog',
    walker: 'dog',
    pace: mps(1.4),
    gaits: [
      { act: 'walk', speed: mps(1.6) },
      { act: 'trot', speed: mps(3.6) },
      { act: 'run', speed: mps(10) },
    ],
    ease: 0.35,
    brake: mps(6),
    turn: 5,
    grip: mps(7),
    leans: 1,
    length: 0.2,
    breadth: 0.06,
    size: [0.85, 1.12],
    wades: 0.08,
    swims: mps(0.8),
  }),
  // The sacred ibis [guess for the numbers]: a slow, stalking walk; on the wing about 12 m/s with slow beats and
  // short glides, neck stretched, rarely high for a short way.
  beast({
    name: 'ibis',
    walker: 'wild',
    pace: mps(0.45),
    gaits: [
      { act: 'walk', speed: mps(0.9) },
      { act: 'run', speed: mps(2) },
    ],
    ease: 0.3,
    turn: 3,
    length: 0.14,
    breadth: 0.05,
    wades: 0.05,
    shy: [4.5, 3, 1.8],
    flight: { speed: mps(11), height: 3.2, climb: mps(3.2), glide: 0.3 },
  }),

  // A papyrus skiff with one or two men: 0.6 to 1 m/s, no brake, and it comes round in a curve.
  beast({
    name: 'skiff',
    set: 'boats',
    walker: 'boat',
    pace: mps(0.85),
    gaits: [{ act: 'row', speed: mps(1.3) }],
    ease: 4,
    brake: mps(0.12),
    turn: 0.35,
    grip: mps(0.35),
    leans: -0.15,
    length: 1,
    breadth: 0.22,
    size: [0.95, 1.05],
  }),
];

const BY_NAME = new Map(LIST.map((kind) => [kind.name, kind]));

/** The kind of that name. A name that is not in the table is a mistake of the caller and is said at once. */
export function kindOf(name: string): Kind {
  const kind = BY_NAME.get(name);
  if (!kind) throw new Error(`There is no kind of being called "${name}" in src/life/kinds.ts.`);
  return kind;
}

/** Adds a kind, or puts another in its place: for companies that bring their own, and for tests. */
export function addKind(told: Told, like?: string): Kind {
  const kind: Kind = like ? { ...kindOf(like), bodies: [told.name], ...told } : beast(told);
  BY_NAME.set(kind.name, kind);
  return kind;
}
