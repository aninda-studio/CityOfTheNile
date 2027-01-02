// SPDX-License-Identifier: GPL-3.0-or-later
//
// The frame of the app: which screen shows, and the path back from it. It is handed the one session,
// the settings, the storage and the bridge (made in main.tsx), starts the sound and passes all of it
// on to every screen as the services. The play screen is src/ui/game; the other screens come from
// the register in src/ui/menus.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AudioEngine, AudioScene, SaveSlot, ScreenId } from '../app/contract';
import { runSelfTest, type SelfTestReport } from '../app/selftest';
import { createAudio } from '../audio';
import type { Difficulty } from '../core';
import { createPlacement, PLACING_FLOOD_CUBITS } from '../input/placement';
import { MapCanvas, type MapHandle, type MapLook } from './game/MapCanvas';
import { PlayScreen } from './game/PlayScreen';
import { t } from './game/text';
import { type Services, ServicesContext, useBack } from './hooks';
import { type MissionChoice, SCREENS } from './menus';

/** What main.tsx hands the app: the services without the sound, which the app starts itself. */
export type AppParts = Omit<Services, 'audio'>;

/** What the sound follows on the menus: no game, low water, a calm valley. */
const MENU_SCENE: AudioScene = { playing: false, paused: false, season: 0, flood: 0, closeness: 0, maat: 60 };

const PLAIN_LOOK: MapLook = {
  lens: 'none',
  lensLevel: PLACING_FLOOD_CUBITS,
  lensReach: 'store',
  selectedId: 0,
  markTile: -1,
  markedBeing: 0,
};

/**
 * The sound: made once, kept in step with the settings, silenced while the app is in the background
 * and told of everything the simulation reports. The answer is the slot the screens ask each time
 * they want a sound; it is empty where the device has none, and during the self-test.
 */
function useAudio({ session, settings, native }: AppParts, wanted: boolean): () => AudioEngine | null {
  const slot = useRef<AudioEngine | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let engine: AudioEngine;
    try {
      engine = createAudio();
    } catch (error) {
      // A game without sound is still the game.
      console.warn(error);
      return;
    }
    slot.current = engine;
    const now = settings.get();
    engine.setVolumes(now.music, now.sound);
    // Browsers allow sound only after a touch; asking again on later touches does no harm.
    const unlock = () => engine.unlock();
    window.addEventListener('pointerdown', unlock, true);
    const stops = [
      settings.subscribe((s) => engine.setVolumes(s.music, s.sound)),
      // The bridge reports the page being hidden and shown as well as Android's own pause and resume.
      native.onPause(() => engine.suspend()),
      native.onResume(() => engine.resume()),
      session.onFx((fx) => engine.fx(fx)),
    ];
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      for (const stop of stops) stop();
      engine.suspend();
      slot.current = null;
    };
  }, [session, settings, native, wanted]);
  return useCallback(() => slot.current, []);
}

/** What the app itself offers the tests' hooks (`?hooks=1`), beside the services and the map. */
export interface AppHandle {
  /**
   * Starts a mission by its id and shows the play screen, as if the player had chosen it on the
   * menus: the same call the briefing's Start button makes. A hidden mission can be started this
   * way and in no other. The answer is null, or the game's sentence if the mission cannot be made.
   */
  start(missionId: string, difficulty: Difficulty): string | null;
}

export interface AppProps {
  parts: AppParts;
  /** Run the self-test instead of the game (the page was opened with ?selftest=1). */
  selfTest?: boolean;
  /** Where the play screen's map handle is kept, for the tests' hooks. */
  mapHandle?: { current: MapHandle | null };
  /** Where the app's own handle is kept, for the tests' hooks. */
  appHandle?: { current: AppHandle | null };
}

/**
 * The self-test inside the real app: the real session, the real renderer on the real canvas. The
 * line it writes to the console is also shown on the page.
 */
function SelfTest({ services }: { services: Services }) {
  const { session } = services;
  const handle = useRef<MapHandle | null>(null);
  const placement = useMemo(() => createPlacement(session), [session]);
  const [report, setReport] = useState<SelfTestReport | null>(null);

  useEffect(() => {
    // The test saves and loads; main.tsx gave its session a store that is not the player's.
    void runSelfTest(
      session,
      () => handle.current?.drawFrame(),
      () => handle.current?.shows() ?? 'nothing',
    ).then(setReport);
    return () => placement.destroy();
  }, [session, placement]);

  const state = report ? (report.pass ? 'pass' : 'fail') : 'running';
  const line = !report
    ? t('play.selftest.running')
    : report.pass
      ? t('play.selftest.pass', {
          days: report.days,
          people: report.people,
          frames: report.frames,
          ms: report.ms,
        })
      : t('play.selftest.fail', { reason: report.reason ?? '' });
  return (
    <div class="play" data-screen="selftest">
      <MapCanvas
        services={services}
        placement={placement}
        look={PLAIN_LOOK}
        onTap={() => {}}
        onTapBeing={() => {}}
        handle={handle}
        runClock={false}
      />
      <p class="selftest-line" data-selftest={state}>
        {line}
      </p>
    </div>
  );
}

export function App({ parts, selfTest, mapHandle, appHandle }: AppProps) {
  const { session, native } = parts;
  const audio = useAudio(parts, !selfTest);
  const services = useMemo<Services>(() => ({ ...parts, audio }), [parts, audio]);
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

  // The tests start the mission they need by its id, through the same door as the player.
  useEffect(() => {
    if (!appHandle) return;
    appHandle.current = { start };
    return () => {
      appHandle.current = null;
    };
  }, [appHandle, start]);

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
    'frame',
  );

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
