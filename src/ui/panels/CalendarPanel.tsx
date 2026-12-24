// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the calendar and river panel: it shows the view as plain lines until the finished panel replaces this file.
import type { GameState, SimContext } from '../../core';
import { hudView } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

function riverView(s: GameState, ctx: SimContext) {
  const hud = hudView(s, ctx);
  return { ...hud.date, ...hud.flood, lastFloods: s.flood.history.slice(-5) };
}

export function CalendarPanel(props: PanelProps) {
  return <StandInPanel {...props} panel="calendar" select={riverView} />;
}
