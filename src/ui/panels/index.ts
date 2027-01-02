// SPDX-License-Identifier: GPL-3.0-or-later
//
// The register of panels. The play screen opens a panel by its id and knows nothing else about it:
// each component lives in its own file in this folder and can be rewritten without touching the
// play screen, as long as it keeps its name and takes these props. See docs/design/notes/ui-play.md.
import type { FunctionComponent } from 'preact';
import type { PanelId } from '../../app/contract';
import type { CardView, FloodReport as FloodReportData } from '../../core';
import type { LensChoice } from '../game/LensMenu';
import type { Services } from '../hooks';
import { BeastsPanel } from './BeastsPanel';
import { CalendarPanel } from './CalendarPanel';
import { DecisionCard } from './DecisionCard';
import { FloodReport } from './FloodReport';
import { GoalsPanel } from './GoalsPanel';
import { HistoryPanel } from './HistoryPanel';
import { KnowledgePanel } from './KnowledgePanel';
import { LabourPanel } from './LabourPanel';
import { LogPanel } from './LogPanel';
import { MaatPanel } from './MaatPanel';
import { StoresPanel } from './StoresPanel';
import { TradePanel } from './TradePanel';

/** What every panel is handed. A panel draws itself as a `Sheet` and reads the game through `services.session`. */
export interface PanelProps {
  services: Services;
  /** Closes the panel. */
  close(): void;
  /** Shows another panel in this one's place. */
  open(panel: PanelId): void;
  /** Closes the panel, moves the map to the tile (its index in the map) and opens the card of what is there. */
  showOnMap(tile: number): void;
  /** Closes the panel and switches a lens on (or off, with `lens: 'none'`). */
  showLens(choice: Partial<LensChoice>): void;
}

/** The decision that waits for an answer. The card answers with `session.command({ t: 'card', uid, option })`. */
export interface DecisionCardProps {
  services: Services;
  card: CardView;
}

/** The report of the flood that has just gone. */
export interface FloodReportProps {
  services: Services;
  report: FloodReportData;
  close(): void;
  /** Closes the report and shows the flood lens at the height this flood reached. */
  showOnMap(): void;
}

export const PANELS: Record<PanelId, FunctionComponent<PanelProps>> = {
  calendar: CalendarPanel,
  labour: LabourPanel,
  stores: StoresPanel,
  maat: MaatPanel,
  knowledge: KnowledgePanel,
  trade: TradePanel,
  goals: GoalsPanel,
  log: LogPanel,
  beasts: BeastsPanel,
  history: HistoryPanel,
};

export { DecisionCard, FloodReport };
