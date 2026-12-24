// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the goals panel: it shows the view as plain lines until the finished panel replaces this file.
import { goalViews } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

export function GoalsPanel(props: PanelProps) {
  return <StandInPanel {...props} panel="goals" select={goalViews} />;
}
