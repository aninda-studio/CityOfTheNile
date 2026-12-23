// SPDX-License-Identifier: GPL-3.0-or-later
//
// Requests, decision cards, alerts, the log and the tutorial (technical design 5.13).
// PLACEHOLDER bodies; signatures are fixed.
import type { GameState, SimContext } from './types';

export function updateEvents(_s: GameState, _ctx: SimContext): void {}

/** Adds a line to the log (kept to the last 100). */
export function logEvent(s: GameState, key: string, args?: Record<string, string | number>): void {
  s.events.log.push({ day: s.day, key, args });
  if (s.events.log.length > 100) s.events.log.splice(0, s.events.log.length - 100);
}
