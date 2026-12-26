// SPDX-License-Identifier: GPL-3.0-or-later
//
// The English text of the game in one table, and the one function that turns a key into a sentence.
// Each part of the game keeps its own table in this folder; they are merged here. A translation is
// another set of tables with the same keys.
//
// A mission set in an age that did not yet have a thing may show it under another name: its `readAs`
// table sends one text key to another (ruling 5 of 24 December 2026). The mission on screen is told
// here with `showTextOf`, and `tr` then answers with that mission's words.
import type { MissionDef } from '../../core/types';
import { TEXT as LAND_TEXT } from './core-land.en';
import { TEXT as PLAY_TEXT } from './core-play.en';
import { TEXT as RULES_TEXT } from './core-rules.en';
import { TEXT as WORLD_TEXT } from './core-world.en';
import { TEXT as HISTORY_TEXT } from './history.en';
import { TEXT as LIFE_TEXT } from './life.en';
import { TEXT as MISSIONS_A_TEXT } from './missions-a.en';
import { TEXT as MISSIONS_B_TEXT } from './missions-b.en';
import { TEXT as MISSIONS_C_TEXT } from './missions-c.en';
import { TEXT as PANELS_TEXT } from './panels.en';
import { TEXT as UI_TEXT } from './ui.en';

/** The tables that make up the English text, in the order they are merged. A test checks they agree. */
export const TEXT_TABLES_EN: readonly Readonly<Record<string, string>>[] = [
  LAND_TEXT,
  WORLD_TEXT,
  PLAY_TEXT,
  RULES_TEXT,
  HISTORY_TEXT,
  LIFE_TEXT,
  PANELS_TEXT,
  UI_TEXT,
  MISSIONS_A_TEXT,
  MISSIONS_B_TEXT,
  MISSIONS_C_TEXT,
];

/** Every English text by key. */
export const TEXT_EN: Readonly<Record<string, string>> = Object.freeze(Object.assign({}, ...TEXT_TABLES_EN));

const PLACEHOLDER = /\{(\w+)\}/g;

const owns = Object.prototype.hasOwnProperty;

/** True if the table has its own entry for the key ('constructor' and the like are not text). */
function has(key: string): boolean {
  return owns.call(TEXT_EN, key);
}

/** The words the mission on screen shows in place of others, or null when it has none (or none is on). */
let readAsNow: Readonly<Record<string, string>> | null = null;

/**
 * Says whose words are shown from now on: the mission that has just been started or loaded, or null
 * when the game is left. Only the mission's `readAs` table is kept; the rules are not touched.
 */
export function showTextOf(mission: Pick<MissionDef, 'readAs'> | null): void {
  readAsNow = mission?.readAs ?? null;
}

/**
 * The key whose text is shown for `key` in the mission on screen: the key itself unless the mission
 * reads it as another. One step only: the answer is not looked up again, so two keys can never send
 * the reader in a circle. A table that keeps its own texts (the interface's) asks this first.
 */
export function readAs(key: string): string {
  if (readAsNow === null || !owns.call(readAsNow, key)) return key;
  const other = readAsNow[key];
  // A name that leads to no text would put a bare key on the screen: the usual words are better.
  return has(other) ? other : key;
}

/**
 * A value on its way into a sentence. The simulation names goods, buildings and the like by their text
 * keys ('good.grain', 'b.mastaba'), so a value that is itself a key is put into words first.
 */
function shown(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const key = readAs(value);
  return has(key) ? TEXT_EN[key] : value;
}

/**
 * The English text for a key, with each {name} placeholder filled from `args`. A placeholder with no
 * value is left as it stands, and a key with no text comes back as the key itself, so that a missing
 * entry shows up on the screen instead of hiding. The mission on screen may read the key as another
 * (see `readAs`).
 */
export function tr(key: string, args?: Record<string, string | number>): string {
  const read = readAs(key);
  if (!has(read)) return key;
  const text = TEXT_EN[read];
  if (!args) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) =>
    owns.call(args, name) ? shown(args[name]) : whole,
  );
}
