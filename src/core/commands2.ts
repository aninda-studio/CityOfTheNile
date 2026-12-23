// SPDX-License-Identifier: GPL-3.0-or-later
//
// Commands for knowledge, trade, expeditions, festivals, cards, requests and the tutorial.
// PLACEHOLDER body; the signature is fixed. commands.ts calls this for any command it does not handle.
import type { Command, GameState, SimContext, Verdict } from './types';

/** Checks and applies one of this file's commands. Returns null if the command is not one of them. */
export function applyWorldCommand(
  _s: GameState,
  _ctx: SimContext,
  _cmd: Command,
  _checkOnly: boolean,
): Verdict | null {
  return null;
}
