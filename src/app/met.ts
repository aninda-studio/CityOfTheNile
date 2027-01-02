// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which kinds of beasts and birds the player has ever looked at closely: the page "Beasts and birds" is written
// from it. It is kept on the device beside the settings and not in a saved game, so that it goes with the player
// from valley to valley.
import type { GameStorage } from './storage';

/** The name the list is kept under (see `GameStorage.readJson`). */
export const MET_NAME = 'beasts';

export interface MetStore {
  has(kind: string): boolean;
  /** Notes a kind. Returns true if it was not known before. */
  meet(kind: string): boolean;
  subscribe(listener: () => void): () => void;
}

/** The kinds from whatever was kept: what is no name of a kind is dropped. */
export function cleanMet(raw: unknown): string[] {
  const kept = typeof raw === 'object' && raw !== null ? (raw as { kinds?: unknown }).kinds : null;
  if (!Array.isArray(kept)) return [];
  return [
    ...new Set(kept.filter((kind): kind is string => typeof kind === 'string' && /^[a-z-]+$/.test(kind))),
  ];
}

export function createMet(storage: Pick<GameStorage, 'readJson' | 'writeJson'>): MetStore {
  const kinds = new Set(cleanMet(storage.readJson(MET_NAME)));
  const listeners = new Set<() => void>();
  return {
    has: (kind) => kinds.has(kind),
    meet(kind) {
      if (kinds.has(kind)) return false;
      kinds.add(kind);
      storage.writeJson(MET_NAME, { kinds: [...kinds] });
      for (const listener of [...listeners]) listener();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
