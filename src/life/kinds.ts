// SPDX-License-Identifier: GPL-3.0-or-later
//
// Every kind of being by its name. What is told of a kind stands in kinds/kind.ts; the numbers stand with
// the kinds: people, kept beasts, wild beasts, birds, boats.
import { BIRDS } from './kinds/birds';
import { BOATS } from './kinds/boats';
import { KEPT } from './kinds/kept';
import { beast, type Kind, type Told } from './kinds/kind';
import { PEOPLE } from './kinds/people';
import { WILD } from './kinds/wild';

export { type Flight, type Gait, type Kind, mps, type Walker, wings } from './kinds/kind';

const BY_NAME = new Map([...PEOPLE, ...KEPT, ...WILD, ...BIRDS, ...BOATS].map((kind) => [kind.name, kind]));

/** The kind of that name. A name that is not in the table is a mistake of the caller and is said at once. */
export function kindOf(name: string): Kind {
  const kind = BY_NAME.get(name);
  if (!kind) throw new Error(`There is no kind of being called "${name}" in src/life/kinds/.`);
  return kind;
}

/** Adds a kind, or puts another in its place: for companies that bring their own, and for tests. */
export function addKind(told: Told, like?: string): Kind {
  const kind: Kind = like ? { ...kindOf(like), bodies: [told.name], ...told } : beast(told);
  BY_NAME.set(kind.name, kind);
  return kind;
}
