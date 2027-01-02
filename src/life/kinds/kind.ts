// SPDX-License-Identifier: GPL-3.0-or-later
//
// What can be told of a kind of being: how fast it goes at each gait, how quickly it gathers and loses
// speed, how sharply it turns, how much room it takes, how deep it wades, how near it lets people come, how
// it flies. Lengths in tiles (4.6 m), speeds in tiles a second, angles in radians.
import type { SetName } from '../../art/live-types';
import { drawn } from '../scatter';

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
  /** Beats of its wings a second in level flight. */
  readonly beats: number;
  /** Share of a level flight that is spent gliding, and the seconds in which beats and glide take turns. */
  readonly glide: number;
  readonly bar: number;
  /** Share of its speed at which it circles on spread wings. */
  readonly sails: number;
  /** How sharply it turns: the sideways pull it bears, in weights of its own. Big soarers 1, swallows 3. */
  readonly agile: number;
}

/** A way of flying, with what is common to most birds filled in. */
export const wings = (told: Partial<Flight> & Pick<Flight, 'speed'>): Flight => ({
  height: 2.5,
  climb: mps(3),
  beats: 5,
  glide: 0.2,
  bar: 3,
  sails: 0.75,
  agile: 1.1,
  ...told,
});

/** One of the ways in which one of a kind may be made: another body, or horns, which are things of their own. */
export interface Look {
  /** Names of the bodies it may have; none named: those of its kind. */
  readonly bodies?: readonly string[];
  readonly horns?: string;
  /** How common it is among the looks of its kind. */
  readonly share: number;
  /** Ages 1 to 8 in which it is seen; none named: all. */
  readonly ages?: readonly number[];
}

/**
 * The ground that a beast takes up beside its straight body when it sleeps: the middle of it so far ahead of its own
 * and so far to the left, and how long and broad it is, in tiles.
 */
export interface Aside {
  readonly ahead: number;
  readonly left: number;
  readonly length: number;
  readonly breadth: number;
}

/** The head laid back on the flank, as cattle, sheep, goats and game sleep; `long`: from tail to nose as it stands. */
export const headBack = (long: number): Aside => ({
  ahead: 0.13 * long,
  left: 0.24 * long,
  length: 0.28 * long,
  breadth: 0.24 * long,
});

/** Flat on its side, as pigs, dogs and cats sleep: its back lies where its middle was, and its legs point to the left. */
export const onItsSide = (long: number): Aside => ({
  ahead: 0,
  left: 0.35 * long,
  length: 0.98 * long,
  breadth: 0.6 * long,
});

export interface Kind {
  readonly name: string;
  readonly set: SetName;
  /** Names of the bodies it may have, the first that exists is taken. Default: its own name. */
  readonly bodies: readonly string[];
  /** The ways in which one of it may be made; empty where all are made alike. */
  readonly looks: readonly Look[];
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
  /** Length and breadth of the room that a middling one of its kind takes, in tiles. */
  readonly length: number;
  readonly breadth: number;
  /**
   * How far before its middle a middling one has its mouth when its head is down to eat or to drink, in tiles: for
   * whoever has a neck less than half its length (measured in the bodies, and tested against them).
   */
  readonly mouth: number;
  /** What it takes up beside that when it sleeps; null for whoever sleeps as it stands or lies. */
  readonly sleeps: Aside | null;
  /** The young of one litter sleep in one heap, half on top of each other, and she who bore them does not mind them. */
  readonly huddles: boolean;
  /** Smallest and largest of its kind against the model, which may be that of a larger or smaller cousin. */
  readonly size: readonly [number, number];
  /** The size of its body in the air against that on the ground: the two may be borrowed from different cousins. */
  readonly aloft: number;
  /**
   * Depth of water it walks through, in tiles; its speed when it swims beyond that; and how much of its height is
   * then under water: more than 1 where it holds its head up, higher than it stands.
   */
  readonly wades: number;
  readonly swims: number;
  readonly draws: number;
  /** Tiles by which it lies lower than it stands when it rests on the bottom, where the water is too shallow to hide it. */
  readonly folds: number;
  /** How much it stirs the water it moves in: 1 as others do; below that it goes under and comes up without a ring. */
  readonly stirs: number;
  /** Distances from a person at which it lifts its head, goes away, flees. 0: it does not mind. */
  readonly shy: readonly [look: number, go: number, flee: number];
  /** Whether it never gets used to people, however many have gone by and done nothing. */
  readonly wary: boolean;
  /** So often it looks round for whoever comes, in seconds: the nearer it lets one come, the more often. */
  readonly looksRound: number;
  /** How much it frightens those who are shy: 1 as a man does, 0.5 only at half the distance, 0 nobody. */
  readonly scares: number;
  /** Length of the largest that mind it, in tiles: a bull does not run from a cat. Everybody minds a man. */
  readonly awes: number;
  readonly flight: Flight | null;
}

/** The look that a number between 0 and 1 draws for one of a kind in an age; null where its kind says nothing for it. */
export const lookOf = ({ looks }: Kind, age: number, draw: number): Look | null =>
  drawn(
    looks.filter(({ ages }) => !ages || ages.includes(age)),
    draw,
  );

/** What is told of one kind; the rest is that of a middling beast. */
export type Told = Partial<Kind> & Pick<Kind, 'name'>;

export function beast(told: Told): Kind {
  return {
    set: 'beasts',
    bodies: [told.name],
    looks: [],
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
    mouth: (told.length ?? 0.3) / 2,
    sleeps: null,
    huddles: false,
    size: [0.92, 1.06],
    aloft: 1,
    wades: 0.12,
    swims: 0,
    draws: 0.74,
    folds: 0,
    stirs: 1,
    shy: [0, 0, 0],
    wary: false,
    looksRound: 0.6,
    scares: 0,
    awes: 99,
    flight: null,
    ...told,
  };
}
