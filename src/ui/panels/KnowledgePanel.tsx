// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stand-in for the knowledge panel: it shows the view as plain lines until the finished panel replaces this file.
import { knowledgeView } from '../../core';
import type { PanelProps } from './index';
import { StandInPanel } from './standin';

export function KnowledgePanel(props: PanelProps) {
  return <StandInPanel {...props} panel="knowledge" select={knowledgeView} />;
}
