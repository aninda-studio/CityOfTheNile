// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the labour panel: it shows the view as plain lines until the finished panel replaces this file.
import { labourView } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

export function LabourPanel(props: PanelProps) {
  return <StandInPanel {...props} panel="labour" select={labourView} />;
}
