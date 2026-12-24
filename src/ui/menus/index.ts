// SPDX-License-Identifier: GPL-3.0-or-later
//
// The register of menu screens. The app shows a screen by its id and knows nothing else about it:
// each component lives in its own file in this folder and can be rewritten without touching the app
// or the play screen, as long as it keeps its name and takes these props. See docs/design/notes/ui-play.md.
import type { FunctionComponent } from 'preact';
import type { PanelId, SaveSlot, ScreenId } from '../../app/contract';
import type { Difficulty, TutorialView } from '../../core';
import type { Services } from '../hooks';
import { About } from './About';
import { Briefing } from './Briefing';
import { End } from './End';
import { Missions } from './Missions';
import { PauseMenu } from './PauseMenu';
import { SettingsScreen } from './SettingsScreen';
import { Title } from './Title';
import { TutorialCard } from './TutorialCard';

/** The mission the player has picked on the missions screen, for the briefing to show. */
export interface MissionChoice {
  missionId: string;
  difficulty: Difficulty;
}

/** What every menu screen is handed. */
export interface ScreenProps {
  services: Services;
  /** Shows another screen. */
  go(screen: ScreenId): void;
  /** Goes to the screen this one was reached from (what the back button does). */
  back(): void;
  /** The mission picked on the missions screen, or null. */
  choice: MissionChoice | null;
  choose(choice: MissionChoice): void;
  /**
   * Starts a mission and shows the play screen. If the game refuses, nothing changes and the answer
   * is the sentence to show the player; otherwise null.
   */
  start(missionId: string, difficulty: Difficulty): string | null;
  /** Loads a save and shows the play screen. False if it could not be loaded (`lastProblem(session)` says why). */
  resume(slot: SaveSlot): boolean;
}

/** The pause menu is a sheet over the play screen. The clock is already stopped while it shows. */
export interface PauseMenuProps {
  services: Services;
  /** Closes the menu; the game runs on at the speed it had. */
  close(): void;
  /** Leaves the play screen for another screen (settings); the game is kept and `back()` there returns to it. */
  go(screen: ScreenId): void;
  /** Closes the menu and opens a panel (the history card). */
  openPanel(panel: PanelId): void;
  /** Saves to the automatic slot, ends play and shows the title. */
  leave(): void;
}

/** The tutorial card sits above the bottom bar and never blocks the map. */
export interface TutorialCardProps {
  services: Services;
  view: TutorialView;
}

/** The screens other than the play screen, by id. */
export const SCREENS: Record<Exclude<ScreenId, 'play'>, FunctionComponent<ScreenProps>> = {
  title: Title,
  missions: Missions,
  briefing: Briefing,
  end: End,
  settings: SettingsScreen,
  about: About,
};

export { About, Briefing, End, Missions, PauseMenu, SettingsScreen, Title, TutorialCard };
