// SPDX-License-Identifier: GPL-3.0-or-later
//
// What every screen is handed (the services) and the hooks that tie components to them: a component
// draws again when the session reports a change, when the settings change, when the phone is turned.
import { createContext } from 'preact';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { AudioEngine, Session, Settings, SoundId } from '../app/contract';
import type { HapticKind, Native } from '../app/native';
import type { ProgressStore } from '../app/progress';
import type { SettingsStore } from '../app/settings';
import type { GameStorage } from '../app/storage';
import type { GameState, SimContext } from '../core';
import type { PlacementController, PlacementView } from '../input/placement';

/** The long-lived parts of the app. Made once in main.tsx and handed to every screen, panel and menu. */
export interface Services {
  session: Session;
  settings: SettingsStore;
  storage: GameStorage;
  progress: ProgressStore;
  native: Native;
  /** The sound, or null while it has not loaded or where there is none. Ask every time. */
  audio(): AudioEngine | null;
}

/** The services for components that are not handed them as a prop (the sheet). */
export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services | null {
  return useContext(ServicesContext);
}

/** Draws the component again whenever the session reports a change. Returns a number that grows each time. */
export function useSession(session: Session): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setTick((n) => n + 1);
    return session.subscribe(() => setTick((n) => n + 1));
  }, [session]);
  return tick;
}

/**
 * A view of the game in play, worked out again when the session reports a change; null on the menus.
 * `select` is one of the core's view functions or a small function over the state.
 */
export function useView<T>(session: Session, select: (s: GameState, ctx: SimContext) => T): T | null {
  const tick = useSession(session);
  const s = session.state();
  const ctx = session.ctx();
  // The state is changed in place, so the tick, not the object, says when to look again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `tick` stands for the state's contents.
  return useMemo(() => (s && ctx ? select(s, ctx) : null), [tick, s, ctx, select]);
}

/** The settings, kept up to date. */
export function useSettings(store: SettingsStore): Settings {
  const [settings, setSettings] = useState(store.get());
  useEffect(() => {
    setSettings(store.get());
    return store.subscribe(setSettings);
  }, [store]);
  return settings;
}

/** What is in hand, kept up to date: the controller reports picks and strokes, the session the days. */
export function usePlacement(session: Session, placement: PlacementController): PlacementView {
  useSession(session);
  const [, setTick] = useState(0);
  useEffect(() => placement.subscribe(() => setTick((n) => n + 1)), [placement]);
  return placement.view();
}

/**
 * Puts a handler on the back button for as long as the component shows it. The handler returns true
 * if it used the press. Null takes no part.
 */
export function useBack(native: Native | null, handler: (() => boolean) | null): void {
  const active = handler !== null;
  // The newest handler is called without taking the old one off the stack: its place must not change.
  const latest = useLatest(handler);
  useEffect(() => {
    if (!native || !active) return;
    return native.pushBack(() => latest.current?.() ?? false);
  }, [native, active, latest]);
}

/** A box that always holds the newest value, for callbacks that outlive a render. */
export function useLatest<T>(value: T): { current: T } {
  const box = useRef(value);
  box.current = value;
  return box;
}

const LANDSCAPE = '(orientation: landscape)';

/** True while the screen is wider than it is tall: sheets then open at the right. */
export function useLandscape(): boolean {
  const [landscape, setLandscape] = useState(() => matchMedia(LANDSCAPE).matches);
  useEffect(() => {
    const query = matchMedia(LANDSCAPE);
    const listen = () => setLandscape(query.matches);
    listen();
    query.addEventListener('change', listen);
    return () => query.removeEventListener('change', listen);
  }, []);
  return landscape;
}

/** A sound and a short buzz for something the player did. Either may be left out. */
export function feedback(services: Services, sound: SoundId | null, haptic: HapticKind | null = null): void {
  if (sound) services.audio()?.play(sound);
  if (haptic) services.native.haptic(haptic);
}
