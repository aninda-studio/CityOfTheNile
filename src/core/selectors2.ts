// SPDX-License-Identifier: GPL-3.0-or-later
//
// Views for ma'at, goals, knowledge, trade, cards, requests and the tutorial (technical design 5.17).
// PLACEHOLDER bodies; signatures are fixed.
import type { GameState, SimContext } from './types';
import type {
  CardView,
  GoalView,
  KnowledgeView,
  MaatView,
  RequestView,
  TradeView,
  TutorialView,
} from './views';

export function maatView(s: GameState, _ctx: SimContext): MaatView {
  return {
    value: s.maat.value,
    target: s.maat.target,
    parts: [],
    strike: s.maat.strike,
    festival: { possible: false, why: 'unknown', costRations: 0, daysUntil: 0 },
    productivity: 1,
  };
}

export function goalViews(_s: GameState, _ctx: SimContext): GoalView[] {
  return [];
}

export function knowledgeView(s: GameState, _ctx: SimContext): KnowledgeView {
  return { points: s.knowledge.points, perDay: 0, items: [], admin: { load: 0, capacity: 0 } };
}

export function tradeView(s: GameState, _ctx: SimContext): TradeView {
  return {
    deben: s.trade.deben,
    hasDock: false,
    partners: [],
    orders: [],
    hasOffice: false,
    expeditions: [],
  };
}

/** The card waiting for a decision, or null. */
export function cardView(_s: GameState, _ctx: SimContext): CardView | null {
  return null;
}

export function requestViews(_s: GameState, _ctx: SimContext): RequestView[] {
  return [];
}

export function tutorialView(_s: GameState, _ctx: SimContext): TutorialView | null {
  return null;
}
