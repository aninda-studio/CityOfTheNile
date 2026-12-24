// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the trade panel: it shows the view as plain lines until the finished panel replaces this file.
import { tradeView } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

export function TradePanel(props: PanelProps) {
  return <StandInPanel {...props} panel="trade" select={tradeView} />;
}
