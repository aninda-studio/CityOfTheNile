// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the stores panel: it shows the view as plain lines until the finished panel replaces this file.
import { stockView } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

export function StoresPanel(props: PanelProps) {
  return <StandInPanel {...props} panel="stores" select={stockView} />;
}
