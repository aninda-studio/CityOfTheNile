// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history panel is the mission's history card: there is one history sheet in the game, the one
// the briefing and the pause menu show (src/ui/menus/HistoryCard.tsx), and this is its entry in the
// register of panels. The notes on single buildings, goods and discoveries are shown where the
// player meets those things (src/ui/history.tsx), so no second sheet lists them.
import { HistorySheet } from '../menus/HistoryCard';
import type { PanelProps } from './index';

export function HistoryPanel({ services, close }: PanelProps) {
  const mission = services.session.ctx()?.mission;
  return mission ? <HistorySheet mission={mission} onClose={close} /> : null;
}
