// SPDX-License-Identifier: GPL-3.0-or-later
//
// Commands for knowledge, trade, expeditions, festivals, cards, requests and the tutorial
// (technical design 5.15). commands.ts calls this for any command it does not handle itself.
//
// Every command here has a checking function and a doing function that begins with the same check,
// so a preview (`checkOnly`) and the real thing always give the same verdict.
import { answerCard, checkCard, checkRequest, checkTutorialNext, meetRequest, tutorialNext } from './events';
import { checkResearch, research } from './knowledge';
import { checkFestival, holdFestival } from './maat';
import { checkExpedition, checkOrder, setOrder, startExpedition } from './trade';
import type { Command, GameState, SimContext, Verdict } from './types';

/**
 * Checks and applies one of this file's commands. With `checkOnly` the state is left untouched and the
 * verdict is the one the command would get. Returns null if the command is not one of them.
 */
export function applyWorldCommand(
  s: GameState,
  ctx: SimContext,
  cmd: Command,
  checkOnly: boolean,
): Verdict | null {
  switch (cmd.t) {
    case 'research':
      return checkOnly ? checkResearch(s, ctx, cmd.d) : research(s, ctx, cmd.d);
    case 'order':
      return checkOnly ? checkOrder(s, ctx, cmd) : setOrder(s, ctx, cmd);
    case 'expedition':
      return checkOnly ? checkExpedition(s, ctx, cmd.dest) : startExpedition(s, ctx, cmd.dest);
    case 'festival':
      return checkOnly ? checkFestival(s, ctx) : holdFestival(s, ctx);
    case 'card':
      return checkOnly ? checkCard(s, ctx, cmd.uid, cmd.option) : answerCard(s, ctx, cmd.uid, cmd.option);
    case 'request':
      return checkOnly ? checkRequest(s, cmd.id) : meetRequest(s, ctx, cmd.id);
    case 'tutorialNext':
      return checkOnly ? checkTutorialNext(s, ctx) : tutorialNext(s, ctx);
    default:
      return null;
  }
}
