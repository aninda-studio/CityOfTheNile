// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words of the menus. Their English is the table src/content/text/ui.en.ts (keys 'ui.*'); every
// other key is answered by the play screen's lookup, which goes on to the game's shared tables. The
// table is read here directly so that the menus have their words whether or not it has been merged
// into the shared tables yet; once it is, both ways give the same text.
import { readAs } from '../../content/text';
import { TEXT as UI_TEXT } from '../../content/text/ui.en';
import { hasText as hasShared, t as shared } from '../game/text';

const PLACEHOLDER = /\{(\w+)\}/g;
const owns = Object.prototype.hasOwnProperty;

/** True if any table has a text for the key. */
export function hasText(key: string): boolean {
  return owns.call(UI_TEXT, key) || hasShared(key);
}

/**
 * The text for a key with its `{name}` placeholders filled in. A value that is itself a key (a
 * month, a mission's title) is put into words first. A key with no text comes back as it is, so
 * that a missing entry shows on the screen instead of hiding.
 */
export function t(key: string, args?: Record<string, string | number>): string {
  // A key that the mission on screen reads as another is answered by the shared lookup.
  if (readAs(key) !== key || !owns.call(UI_TEXT, key)) return shared(key, args);
  const text = UI_TEXT[key];
  if (!args) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) => {
    if (!owns.call(args, name)) return whole;
    const value = args[name];
    return typeof value === 'string' && hasText(value) ? t(value) : String(value);
  });
}

/** The text for a key, or null if there is none: for parts of a screen that show only when written. */
export function optional(key: string, args?: Record<string, string | number>): string | null {
  return hasText(key) ? t(key, args) : null;
}
