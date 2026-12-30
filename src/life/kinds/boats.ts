// SPDX-License-Identifier: GPL-3.0-or-later
//
// Boats. A hull has neither feet nor a brake: it gathers way slowly, glides on when nobody drives it, and comes
// round in a curve. What they looked like and who sat in them: docs/research/visual/town-boats.md; how fast they
// went: docs/research/life/nature-in-numbers.md 6. Length and breadth are those of the hull without its oars.
import { beast, type Kind, mps, type Told } from './kind';

/** What only a boat has. */
export interface Hull {
  /** What her crew drives her with. */
  readonly by: 'row' | 'paddle' | 'pole';
  /** Tiles on which the water takes about two thirds of her way from her when nobody drives her. */
  readonly glides: number;
  /** Tiles from her middle line to the blades of her oars or paddles when they are out. */
  readonly reach: number;
  /**
   * Her speed before the wind as a share of the wind and the stream together; 0 for a boat without a mast. A light
   * ship makes 0.42 of it, one with a small sail or a full load 0.3.
   */
  readonly sails: number;
  /** Tiles from her middle line to the ends of her yards, and from her middle to her mast; 0 without a mast. */
  readonly yard: number;
  readonly mast: number;
}

type Shape = Told & Hull & { readonly length: number; readonly breadth: number };
/** What the middling boat of a size does not need to be told. */
type Usual = 'pace' | 'ease' | 'brake' | 'turn' | 'glides' | 'sails' | 'yard' | 'mast';
type Mine = Omit<Shape, Usual> & Partial<Pick<Shape, Usual>>;

const HULLS = new Map<string, Hull>();

function boat({ by, glides, reach, sails, yard, mast, ...told }: Shape): Kind {
  HULLS.set(told.name, { by, glides, reach, sails, yard, mast });
  return beast({
    set: 'boats',
    walker: 'boat',
    gaits: [],
    grip: mps(0.35),
    leans: -0.15,
    wades: 0,
    draws: 0,
    size: [1, 1],
    ...told,
  });
}

/** Two men, or four, in a boat of two tonnes: half a dozen seconds until she runs, and as long to stop her. */
const small = (told: Mine): Kind =>
  boat({
    pace: mps(1.2),
    ease: 6,
    brake: mps(0.15),
    turn: 0.3,
    glides: 8,
    sails: 0,
    yard: 0,
    mast: 0,
    // A quiet boat may come nearer than somebody on foot.
    scares: 0.7,
    ...told,
  });

/** Eighteen tonnes and more: she needs a quarter of a minute to gather way, and does not come round in her own length. */
const large = (told: Mine): Kind =>
  boat({
    pace: mps(1.3),
    ease: 12,
    brake: mps(0.06),
    turn: 0.12,
    glides: 26,
    sails: 0,
    yard: 0,
    mast: 0,
    scares: 1,
    ...told,
  });

export const BOATS: readonly Kind[] = [
  // Bundles of papyrus with one or two men on them, from the second mission on.
  boat({
    name: 'skiff',
    length: 1.03,
    breadth: 0.22,
    by: 'pole',
    reach: 0.2,
    glides: 2,
    sails: 0,
    yard: 0,
    mast: 0,
    pace: mps(0.8),
    ease: 3,
    brake: mps(0.2),
    turn: 0.5,
    scares: 0.7,
  }),
  // Before there were ships with sails: boats that men with paddles drove, looking where they went.
  small({ name: 'canoe', length: 1.42, breadth: 0.42, by: 'paddle', reach: 0.34 }),
  large({
    name: 'crescent',
    length: 2.6,
    breadth: 0.62,
    by: 'paddle',
    reach: 0.45,
    sails: 0,
    pace: mps(1.5),
    ease: 8,
    glides: 15,
  }),
  small({ name: 'boat', length: 1.66, breadth: 0.54, by: 'row', reach: 0.64 }),
  small({ name: 'boat-m7', length: 1.74, breadth: 0.5, by: 'row', reach: 0.61 }),
  small({ name: 'boat-m8', length: 1.84, breadth: 0.48, by: 'row', reach: 0.6 }),
  large({
    name: 'ship-m3',
    length: 2.54,
    breadth: 0.6,
    by: 'paddle',
    reach: 0.45,
    sails: 0.3,
    yard: 0.44,
    mast: 0.8,
  }),
  large({
    name: 'ship',
    length: 2.66,
    breadth: 0.78,
    by: 'row',
    reach: 0.8,
    sails: 0.42,
    yard: 0.5,
    mast: 0.34,
  }),
  large({
    name: 'ship-m7',
    length: 2.5,
    breadth: 0.62,
    by: 'row',
    reach: 0.72,
    sails: 0.42,
    yard: 0.66,
    mast: 0.24,
  }),
  large({
    name: 'ship-m8',
    length: 2.76,
    breadth: 0.7,
    by: 'row',
    reach: 0.75,
    sails: 0.42,
    yard: 1.06,
    mast: 0.2,
  }),
];

/** What a boat has that nobody else has. */
export function hullOf({ name }: Pick<Kind, 'name'>): Hull {
  const hull = HULLS.get(name);
  if (!hull) throw new Error(`"${name}" is no boat.`);
  return hull;
}

/** Yards that reach farther out than that, in tiles, are turned along the hull when the sail is down (art/blender/live/boats.py). */
const TURNED = 0.6;

/** Tiles from her middle line to the farthest that her hull and her yards reach: while the sail stands or moves, and when it is down. */
export function aloftOf({ kind }: { readonly kind: Kind }, down: boolean): number {
  const { yard } = hullOf(kind);
  return Math.max(kind.breadth / 2, down && yard > TURNED ? 0 : yard);
}

/** The boat of the ferries, of small errands and of a few men, in each of the eight ages. */
export const smallBoat = (age: number): string =>
  age <= 2 ? 'canoe' : age <= 6 ? 'boat' : age === 7 ? 'boat-m7' : 'boat-m8';

/** The largest that goes up and down the river in an age, with a crew and a cargo. */
export const largeBoat = (age: number): string =>
  age <= 2 ? 'crescent' : age === 3 ? 'ship-m3' : age <= 6 ? 'ship' : age === 7 ? 'ship-m7' : 'ship-m8';

/**
 * What the crew of a boat drives her with in an age. On the large ships of the Old Kingdom paddles gave way to oars:
 * crews still paddle in the fourth mission, row in the sixth, and in the fifth there were both. `draw`: 0 to 1.
 */
export function drivenBy(kind: Kind, age: number, draw: number): Hull['by'] {
  const paddles = kind.name === 'ship' && (age < 5 || (age === 5 && draw < 0.5));
  return paddles ? 'paddle' : hullOf(kind).by;
}
