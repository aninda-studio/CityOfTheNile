// SPDX-License-Identifier: GPL-3.0-or-later
//
// The beasts and birds that people keep: docs/research/life/animals-kept.md, table 4 and cards. What stands
// there as a guess, and how quickly a body turns and gathers speed, is a guess here too.
import { beast, type Kind, type Look, mps, type Told, wings } from './kind';

/** Metres as tiles. */
const m = (metres: number): number => metres / 4.6;

const gaits = (walk: number, trot: number, run: number): Kind['gaits'] => [
  { act: 'walk', speed: mps(walk) },
  { act: 'trot', speed: mps(trot) },
  { act: 'run', speed: mps(run) },
];

/**
 * Of 150 cattle painted between about 2450 and 1840 BC 125 have long horns, 5 short ones and 20 none. After that
 * the long-horned give way to others: how many are left in the last age is a guess.
 */
const HORNS_OF_CATTLE: readonly Look[] = [
  { horns: 'horns-lyre', share: 125, ages: [1, 2, 3, 4, 5, 6, 7] },
  { horns: 'horns-short', share: 5, ages: [1, 2, 3, 4, 5, 6, 7] },
  { share: 20, ages: [1, 2, 3, 4, 5, 6, 7] },
  { horns: 'horns-lyre', share: 80, ages: [8] },
  { horns: 'horns-short', share: 40, ages: [8] },
  { share: 30, ages: [8] },
];
/** Horns with a twist, and until about 1900 BC plain ones like a sabre beside them: how many of these is a guess. */
const HORNS_OF_GOATS: readonly Look[] = [
  { horns: 'horns-twist', share: 2 },
  { horns: 'horns-sabre', share: 1, ages: [1, 2, 3, 4, 5, 6] },
];
/**
 * Two breeds of sheep. The old one is tall and has hair, and its ram level horns like corkscrews; from about 1900 BC
 * on one with a bushy fleece and curled horns walks in the same flocks, and in the last age it is alone.
 */
const EWES: readonly Look[] = [
  { bodies: ['sheep'], share: 1, ages: [1, 2, 3, 4, 5, 6, 7] },
  { bodies: ['fleece', 'sheep'], share: 1, ages: [7, 8] },
];
const RAMS: readonly Look[] = [
  { bodies: ['ram', 'sheep'], horns: 'horns-level', share: 1, ages: [1, 2, 3, 4, 5, 6, 7] },
  { bodies: ['fleece', 'sheep'], horns: 'horns-curled', share: 1, ages: [7, 8] },
];

/** Cattle: going somewhere 1.4 m/s, trotting to catch up; they swim well, "only heads and horns out". */
const cattle = (told: Told): Kind =>
  beast({
    pace: mps(1.35),
    gaits: gaits(1.75, 3.2, 5),
    ease: 0.9,
    brake: mps(1.8),
    turn: 0.9,
    grip: mps(1.6),
    leans: 0.15,
    length: m(2.2),
    breadth: 0.14,
    wades: 0.19,
    swims: mps(0.6),
    shy: [0.9, 0.22, 0],
    ...told,
  });

/** Sheep and goats: 1.1 m/s on the way, a third of that while they feed. */
const small = (told: Told): Kind =>
  beast({
    pace: mps(1.1),
    gaits: gaits(1.6, 2.8, 6),
    ease: 0.4,
    turn: 2.6,
    length: m(1.1),
    breadth: 0.08,
    wades: 0.08,
    swims: mps(0.4),
    shy: [1.3, 0.65, 0.35],
    ...told,
  });

/** Dogs trot when they are going somewhere: they walk only up to a metre a second. */
const dog = (told: Told): Kind =>
  beast({
    walker: 'dog',
    pace: mps(1.7),
    gaits: gaits(1.05, 2.4, 9),
    ease: 0.35,
    brake: mps(6),
    turn: 5,
    grip: mps(7),
    leans: 1,
    length: m(0.62),
    breadth: 0.05,
    size: [0.85, 1.12],
    wades: 0.07,
    swims: mps(0.8),
    // What a dog, a cat or a jackal does to the shy, against a man: [guess]. Oxen and bulls do not mind it.
    scares: 0.8,
    awes: m(1.95),
    ...told,
  });

/** Poultry walk with a waddle and hurry with spread wings; kept birds do not fly off. */
const fowl = (told: Told): Kind =>
  beast({
    walker: 'person',
    pace: mps(0.7),
    gaits: [
      { act: 'walk', speed: mps(0.95) },
      { act: 'run', speed: mps(1.3) },
    ],
    ease: 0.3,
    turn: 3.4,
    length: m(0.8),
    breadth: 0.055,
    wades: 0.03,
    swims: mps(0.5),
    draws: 0.24,
    shy: [0.9, 0.45, 0.2],
    ...told,
  });

export const KEPT: readonly Kind[] = [
  cattle({ name: 'cow', bodies: ['cow', 'ox'], looks: HORNS_OF_CATTLE, length: m(2.0) }),
  cattle({ name: 'ox', bodies: ['ox', 'cow'], looks: HORNS_OF_CATTLE }),
  beast({
    name: 'calf',
    pace: mps(1.3),
    gaits: gaits(1.6, 3, 5),
    ease: 0.5,
    turn: 1.8,
    length: m(1.0),
    breadth: 0.09,
    size: [0.8, 1.1],
    wades: 0.11,
    swims: mps(0.45),
    shy: [1.2, 0.5, 0.25],
  }),
  beast({
    name: 'donkey',
    pace: mps(1.3),
    gaits: gaits(1.7, 3.4, 8),
    ease: 0.6,
    turn: 1.6,
    length: m(1.6),
    breadth: 0.11,
    wades: 0.14,
    swims: mps(0.5),
    shy: [0.8, 0.22, 0],
  }),
  beast({
    name: 'foal',
    bodies: ['foal', 'donkey'],
    pace: mps(1.3),
    gaits: gaits(1.7, 3.4, 8),
    ease: 0.4,
    turn: 2.6,
    length: m(0.9),
    breadth: 0.08,
    size: [0.62, 0.72],
    wades: 0.1,
    swims: mps(0.4),
    shy: [1.2, 0.43, 0.2],
  }),
  small({ name: 'sheep', looks: EWES }),
  small({ name: 'ram', bodies: ['ram', 'sheep'], looks: RAMS, size: [1, 1.12], shy: [1.1, 0.5, 0.3] }),
  small({ name: 'goat', looks: HORNS_OF_GOATS, length: m(1.0), turn: 3, shy: [1.1, 0.43, 0.25] }),
  small({
    name: 'lamb',
    bodies: ['lamb', 'sheep'],
    pace: mps(1.1),
    turn: 3.5,
    length: m(0.5),
    breadth: 0.045,
    size: [0.5, 0.62],
    wades: 0.04,
    shy: [1.5, 0.75, 0.35],
  }),
  small({
    name: 'kid',
    bodies: ['kid', 'goat'],
    pace: mps(1.1),
    turn: 3.8,
    length: m(0.5),
    breadth: 0.045,
    size: [0.5, 0.62],
    wades: 0.04,
    shy: [1.5, 0.7, 0.3],
  }),
  beast({
    name: 'pig',
    walker: 'dog',
    pace: mps(0.75),
    gaits: gaits(1.0, 1.9, 5),
    ease: 0.4,
    turn: 2.6,
    length: m(1.15),
    breadth: 0.09,
    size: [0.85, 1.1],
    wades: 0.09,
    swims: mps(0.6),
    shy: [0.9, 0.42, 0.2],
  }),
  beast({
    name: 'piglet',
    bodies: ['piglet', 'pig'],
    walker: 'dog',
    pace: mps(0.8),
    gaits: gaits(0.9, 1.8, 3),
    ease: 0.25,
    turn: 5,
    length: m(0.35),
    breadth: 0.035,
    size: [0.3, 0.38],
    wades: 0.03,
    swims: mps(0.3),
    shy: [0.9, 0.42, 0.25],
  }),
  dog({ name: 'dog', size: [0.9, 1.08] }),
  // The small short-legged dog that lives beside the others from about 1900 BC on.
  dog({
    name: 'cur',
    bodies: ['cur', 'dog'],
    length: m(0.45),
    breadth: 0.038,
    size: [0.64, 0.74],
    wades: 0.05,
  }),
  dog({
    name: 'hound',
    bodies: ['hound', 'dog'],
    gaits: gaits(1.15, 2.6, 15),
    length: m(0.85),
    size: [0.98, 1.2],
    wades: 0.1,
  }),
  dog({
    name: 'puppy',
    bodies: ['puppy', 'dog'],
    pace: mps(0.7),
    gaits: gaits(0.6, 1.3, 2),
    length: m(0.28),
    breadth: 0.03,
    size: [0.4, 0.5],
    wades: 0.02,
    scares: 0,
  }),
  beast({
    name: 'cat',
    walker: 'dog',
    pace: mps(0.7),
    gaits: gaits(0.9, 2.2, 12),
    ease: 0.25,
    brake: mps(8),
    turn: 6,
    grip: mps(8),
    leans: 0.8,
    length: m(0.5),
    breadth: 0.035,
    size: [0.92, 1.08],
    wades: 0.02,
    // Doves and sparrows, rats and mice.
    scares: 0.45,
    awes: m(0.4),
    shy: [1.4, 0.65, 0.35],
  }),
  fowl({ name: 'goose', size: [1.2, 1.36], shy: [0.9, 0.45, 0.2] }),
  fowl({
    name: 'gosling',
    bodies: ['gosling', 'goose'],
    pace: mps(0.6),
    turn: 5,
    length: m(0.16),
    breadth: 0.018,
    size: [0.28, 0.42],
    wades: 0.01,
  }),
  fowl({ name: 'yardduck', bodies: ['duck'], pace: mps(0.3), length: m(0.55), breadth: 0.045 }),
  fowl({
    name: 'tamecrane',
    bodies: ['crane'],
    pace: mps(0.6),
    turn: 2.6,
    length: m(0.95),
    breadth: 0.06,
    wades: 0.07,
    swims: 0,
    draws: 0.74,
    shy: [0.6, 0.22, 0],
    size: [1, 1.12],
  }),
  // Kept desert beasts are led, or stand at a manger: they are used to people.
  beast({
    name: 'pen-oryx',
    bodies: ['oryx'],
    pace: mps(1.0),
    turn: 1.6,
    length: m(1.7),
    breadth: 0.1,
    shy: [0.7, 0.22, 0],
    size: [2, 2.2],
  }),
  beast({
    name: 'pen-ibex',
    bodies: ['ibex', 'goat'],
    pace: mps(0.9),
    turn: 2.4,
    length: m(1.25),
    breadth: 0.08,
    shy: [0.7, 0.22, 0],
    size: [1.08, 1.3],
  }),
  beast({
    name: 'pen-gazelle',
    bodies: ['gazelle'],
    pace: mps(0.9),
    turn: 3,
    length: m(0.95),
    breadth: 0.06,
    shy: [0.7, 0.22, 0],
  }),
  beast({
    name: 'monkey',
    walker: 'person',
    pace: mps(1.0),
    gaits: gaits(1.2, 2.5, 5),
    ease: 0.2,
    turn: 6,
    length: m(0.5),
    breadth: 0.035,
    shy: [0.8, 0.22, 0],
    size: [0.45, 0.67],
  }),
  beast({
    name: 'baboon',
    walker: 'person',
    pace: mps(1.0),
    gaits: gaits(1.2, 2.8, 8),
    ease: 0.3,
    turn: 4,
    length: m(0.76),
    breadth: 0.06,
    shy: [0.8, 0.22, 0],
  }),
  beast({
    name: 'horse',
    pace: mps(1.06),
    gaits: gaits(1.4, 2.9, 5.8),
    ease: 0.6,
    turn: 1.3,
    length: m(2.0),
    breadth: 0.12,
    wades: 0.16,
    shy: [1, 0.35, 0],
    size: [1.08, 1.18],
  }),
  // The caged turtle doves are let out only as birds of the loft.
  beast({
    name: 'loft-dove',
    bodies: ['dove'],
    walker: 'wild',
    pace: mps(0.35),
    gaits: [{ act: 'walk', speed: mps(0.8) }],
    ease: 0.2,
    turn: 6,
    length: m(0.27),
    breadth: 0.025,
    wades: 0.01,
    shy: [1.6, 0.8, 0.5],
    flight: wings({ speed: mps(16), beats: 5, glide: 0.12, bar: 1.5, height: 2, climb: mps(5), agile: 1.8 }),
  }),
];
