// SPDX-License-Identifier: GPL-3.0-or-later
//
// Chance for the sound: which note comes next, when a ripple runs up the bank. It has its own seed, apart from the
// simulation's, so that what is heard never changes what happens in the game.
import { rand } from '../core/rng';

export interface Dice {
  /** A number from 0 up to, but not reaching, 1. */
  next(): number;
  /** A whole number from 0 to n - 1. */
  int(n: number): number;
  between(low: number, high: number): number;
  chance(share: number): boolean;
  pick<T>(items: readonly T[]): T;
}

/** The same seed always gives the same run of numbers. */
export function makeDice(seed: number): Dice {
  const state = { rng: seed >>> 0 };
  const next = () => rand(state);
  const int = (n: number) => Math.floor(next() * n);
  return {
    next,
    int,
    between: (low, high) => low + (high - low) * next(),
    chance: (share) => next() < share,
    pick: (items) => items[int(items.length)] as (typeof items)[number],
  };
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}
