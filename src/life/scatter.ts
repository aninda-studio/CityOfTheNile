// SPDX-License-Identifier: GPL-3.0-or-later
//
// Chance for the living town. Nothing here is drawn from a running generator that all share: a number
// comes out of whole numbers that stay the same (the home's id, the place in the family), so the same
// being gets the same coat and temper every time the town is opened, and the same state and steps give
// the same town.

/** A number in [0, 1) from up to three whole numbers: the same for the same input, every time. */
export function scatter(seed: number, a = 0, b = 0): number {
  let h = (seed ^ Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A whole number above 0 from up to three others: a seed of one's own. */
export function seedOf(seed: number, a = 0, b = 0): number {
  return 1 + Math.floor(scatter(seed, a, b) * 0x7ffffffe);
}

/** A whole number out of a word, so that companies of different names never share their chances. */
export function seedOfWord(word: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** The one of a list that a number between 0 and 1 draws, each as often as its share says; null from an empty list. */
export function drawn<T extends { readonly share: number }>(list: readonly T[], draw: number): T | null {
  let left = draw * list.reduce((sum, { share }) => sum + share, 0);
  for (const one of list) {
    left -= one.share;
    if (left < 0) return one;
  }
  return list[list.length - 1] ?? null;
}

/** Roughly a normal value (mean 0, spread 1, within about -2.4 and 2.4), for sizes and paces. */
export function lean(seed: number, a = 0): number {
  const t = scatter(seed, a, 1) + scatter(seed, a, 2) + scatter(seed, a, 3) + scatter(seed, a, 4);
  return (t - 2) * 1.732 * 0.7;
}

/** The dice of one being: a row of throws that belongs to it alone and is the same every time. */
export class Dice {
  private thrown = 0;
  constructor(private readonly seed: number) {}

  /** A number in [0, 1). */
  roll(): number {
    return scatter(this.seed, ++this.thrown, 0x5bd1);
  }

  between(low: number, high: number): number {
    return low + (high - low) * this.roll();
  }

  /** True so many times in one hundred, given as a share: `chance(0.3)`. */
  chance(share: number): boolean {
    return this.roll() < share;
  }

  /** One of the list. An empty list is a mistake of the caller. */
  pick<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.roll() * list.length))] as T;
  }
}
