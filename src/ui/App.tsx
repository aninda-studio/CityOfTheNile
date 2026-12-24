// SPDX-License-Identifier: GPL-3.0-or-later
//
// The frame of the app: which screen shows, and the path back from it. The one session, the settings
// and the sound live in the services it is handed (made in main.tsx) and are passed on to every
// screen. The play screen is src/ui/game; the other screens come from the register in src/ui/menus.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AudioScene, SaveSlot, ScreenId } from '../app/contract';
import { runSelfTest, type SelfTestReport } from '../app/selftest';
import type { Difficulty } from '../core';
import { createPlacement, PLACING_FLOOD_CUBITS } from '../input/placement';
import { MapCanvas, type MapHandle, type MapLook } from './game/MapCanvas';
import { PlayScreen } from './game/PlayScreen';
import { t } from './game/text';
import { type Services, ServicesContext, useBack } from './hooks';
import { type MissionChoice, SCREENS } from './menus';

/** What the sound follows on the menus: no game, low water, a calm valley. */
const MENU_SCENE: AudioScene = { playing: false, paused: false, season: 0, flood: 0, closeness: 0, maat: 60 };

const PLAIN_LOOK: MapLook = {
  lens: 'none',
  lensLevel: PLACING_FLOOD_CUBITS,
  lensReach: 'store',
  selectedId: 0,
  markTile: -1,
};

export interface AppProps {
  services: Services;
  /** Run the self-test instead of the game (the page was opened with ?selftest=1). */
  selfTest?: boolean;
  /** Where the play screen's map handle is kept, for the tests' hooks. */
  mapHandle?: { current: MapHandle | null };
}

/**
 * The self-test inside the real app: the real session and storage, the real renderer on the real
 * canvas. The line it writes to the console is also shown on the page.
 */
function SelfTest({ services }: { services: Services }) {
  const { session, storage } = services;
  const handle = useRef<MapHandle | null>(null);
  const placement = useMemo(() => createPlacement(session), [session]);
  const [report, setReport] = useState<SelfTestReport | null>(null);

  useEffect(() => {
    // The test saves to the automatic slot. A player's own save there is put back afterwards.
    const kept = storage.exportText('auto');
    void runSelfTest(session, () => handle.current?.drawFrame()).then((result) => {
      if (kept !== null) storage.importText('auto', kept, session.content, Date.now());
      else storage.remove('auto');
      setReport(result);
    });
    return () => placement.destroy();
  }, [session, storage, placement]);

  const state = report ? (report.pass ? 'pass' : 'fail') : 'running';
  const line = !report
    ? t('play.selftest.running')
    : report.pass
      ? t('play.selftest.pass', { days: report.days, people: report.people, frames: report.frames, ms: report.ms })
      : t('play.selftest.fail', { reason: report.reason ?? '' });
  return (
    <div class="play" data-screen="selftest">
      <MapCanvas
        services={services}
        placement={placement}
        look={PLAIN_LOOK}
        onTap={() => {}}
        handle={handle}
        runClock={false}
      />
      <p class="selftest-line" data-selftest={state}>
        {line}
      </p>
    </div>
  );
}

export function App({ services, selfTest, mapHandle }: AppProps) {
  const { session, native } = services;
  // The way here: the last entry is the screen that shows, the one before it is where back leads.
  const [trail, setTrail] = useState<ScreenId[]>(['title']);
  const [choice, setChoice] = useState<MissionChoice | null>(null);
  const screen = trail[trail.length - 1];

  const go = useCallback((next: ScreenId) => {
    setTrail((was) => {
      // The title starts afresh; the play screen and the end of a mission have only the title behind them.
      if (next === 'title') return ['title'];
      if (next === 'play' || next === 'end') return ['title', next];
      return was[was.length - 1] === next ? was : [...was, next];
    });
  }, []);

  const back = useCallback(() => {
    // Leaving the end of a mission ends the game that was played.
    if (screen === 'end') session.leave();
    setTrail((was) => (was.length > 1 ? was.slice(0, -1) : was));
  }, [screen, session]);

  const start = useCallback(
    (missionId: string, difficulty: Difficulty): string | null => {
      try {
        session.start(missionId, difficulty);
      } catch (error) {
        // The game's own sentence for the player (a mission that cannot be made).
        return error instanceof Error ? error.message : String(error);
      }
      go('play');
      return null;
    },
    [session, go],
  );

  const resume = useCallback(
    (slot: SaveSlot): boolean => {
      const loaded = session.load(slot);
      if (loaded) go('play');
      return loaded;
    },
    [session, go],
  );

  // The back button on the menus. The play screen and its sheets answer for themselves, and on the
  // title nobody does, so that the press leaves the app.
  const menuBack = screen !== 'title' && screen !== 'play' && !selfTest;
  useBack(
    native,
    menuBack
      ? () => {
          back();
          return true;
        }
      : null,
  );

  // Sound may start only after a touch; the engine may also arrive late, so every touch offers.
  useEffect(() => {
    const unlock = () => services.audio()?.unlock();
    window.addEventListener('pointerdown', unlock, true);
    return () => window.removeEventListener('pointerdown', unlock, true);
  }, [services]);

  // On the menus the music is told so; on the play screen the map tells it what the valley is like.
  useEffect(() => {
    if (screen !== 'play') services.audio()?.setScene(MENU_SCENE);
  }, [screen, services]);

  // A desktop browser has no back button: Escape stands in for it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && native.back()) event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [native]);

  if (selfTest) return <SelfTest services={services} />;

  // A game must be in play for the play screen and the end screen; without one the title shows.
  const shown: ScreenId = (screen === 'play' || screen === 'end') && !session.state() ? 'title' : screen;
  if (shown === 'play') {
    return (
      <ServicesContext.Provider value={services}>
        <PlayScreen services={services} go={go} mapHandle={mapHandle} />
      </ServicesContext.Provider>
    );
  }
  const Screen = SCREENS[shown];
  return (
    <ServicesContext.Provider value={services}>
      <Screen
        services={services}
        go={go}
        back={back}
        choice={choice}
        choose={setChoice}
        start={start}
        resume={resume}
      />
    </ServicesContext.Provider>
  );
}
