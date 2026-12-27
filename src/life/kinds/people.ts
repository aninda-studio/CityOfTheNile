// SPDX-License-Identifier: GPL-3.0-or-later
//
// People and boats: docs/research/life/nature-in-numbers.md 1 and 6.
import { beast, type Kind, mps, type Told } from './kind';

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
    // All distances at which beasts are shy are those from a man.
    scares: 1,
    ...told,
  });
}

/** Every body of people has an early form for the first two missions (`early-man`). */
export const PEOPLE: readonly Kind[] = [
  person({ name: 'man', bodies: ['man', 'worker'] }),
  person({ name: 'worker', bodies: ['worker', 'man'] }),
  person({ name: 'herdsman', bodies: ['worker', 'man'] }),
  person({ name: 'driver', bodies: ['worker', 'man'] }),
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
];

export const BOATS: readonly Kind[] = [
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
    // A quiet boat may come nearer than somebody on foot.
    scares: 0.7,
  }),
];
