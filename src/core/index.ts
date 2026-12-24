// SPDX-License-Identifier: GPL-3.0-or-later
//
// The public face of the simulation. The app and the scripted players import from here and nowhere
// else in src/core: they start or load a game, step it, send commands and read views.
export { dayOfMonth, dayOfYear, monthOf, seasonOf, yearOf } from './calendar';
export { applyCommand, checkCommand, checkPaint, checkPlacement } from './commands';
export { DIFF_INDEX, K, QC, SAVE_VERSION } from './constants';
export { floodHeights, floodReachAt, riverLevel } from './flood';
export { deserialize, serialize } from './save';
export {
  alertLine,
  buildingView,
  buildOptions,
  dateView,
  hudView,
  labourView,
  paintOptions,
  stockView,
  tileView,
} from './selectors';
export {
  cardView,
  floodBand,
  floodRecord,
  goalViews,
  knowledgeView,
  logView,
  maatView,
  requestViews,
  tradeView,
  tutorialView,
} from './selectors2';
export { type Game, newGame, stepDay } from './sim';
export { makeContext } from './state';
export * from './types';
export type * from './views';
