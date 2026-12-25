// SPDX-License-Identifier: GPL-3.0-or-later
//
// Shared interfaces of the app layer. The session, the interface, the audio engine and the tests are
// written by different hands against this file; see docs/design/03-interface.md.
import type { Command, Content, Difficulty, Fx, GameState, Season, SimContext, Verdict } from '../core/types';
import type { Call } from '../life/types';

/** Game speed: days per 0.9 seconds (`DAY_MS` in session.ts). 0 is paused. */
export type Speed = 0 | 1 | 3 | 8;

/** Where a game can be saved: the automatic save and three named places. */
export type SaveSlot = 'auto' | 'slot1' | 'slot2' | 'slot3';

/** What the save list shows for one slot, without loading the whole game. */
export interface SaveInfo {
  slot: SaveSlot;
  missionId: string;
  difficulty: Difficulty;
  /** Game day, for showing the date. */
  day: number;
  people: number;
  /** When it was saved: milliseconds since 1970, from the device clock. */
  savedAt: number;
}

export interface Settings {
  /** 0 to 1. */
  music: number;
  /** 0 to 1. */
  sound: number;
  reducedMotion: boolean;
  /** Drop to normal speed when a decision or a serious alert appears. */
  autoSlow: boolean;
  largeText: boolean;
  haptics: boolean;
  keepAwake: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  music: 0.6,
  sound: 0.8,
  reducedMotion: false,
  autoSlow: true,
  largeText: false,
  haptics: true,
  keepAwake: true,
};

/** Campaign progress kept between games. */
export interface Progress {
  /** Mission id to the best result so far. */
  won: Record<string, { difficulty: Difficulty; mastery: boolean[]; years: number }>;
}

export type ScreenId = 'title' | 'missions' | 'briefing' | 'play' | 'end' | 'settings' | 'about';

export type PanelId =
  'calendar' | 'labour' | 'stores' | 'maat' | 'knowledge' | 'trade' | 'goals' | 'log' | 'beasts' | 'history';

/**
 * The running game. It owns the state, steps the days, applies commands and saves.
 * The interface never changes the state itself: it sends commands and reads views.
 */
export interface Session {
  readonly content: Content;
  /** The game in play, or null on the menus. */
  state(): GameState | null;
  ctx(): SimContext | null;
  /** Grows whenever the state has changed (a day has passed or a command was applied). */
  rev(): number;
  /** Called after a change, at most about five times a second while the clock runs, and at once after a command. */
  subscribe(listener: () => void): () => void;
  /** Called once for each effect the simulation reports (a harvest, a building finished, a card). */
  onFx(listener: (fx: Fx, s: GameState) => void): () => void;

  start(missionId: string, difficulty: Difficulty, seed?: number): void;
  load(slot: SaveSlot): boolean;
  /**
   * Keeps the game in a place. The automatic place takes only a mission that is still being played:
   * for one that has ended, won or lost, the answer is false and nothing is kept there.
   */
  save(slot: SaveSlot): boolean;
  /** Ends play. A mission still being played is saved to the automatic slot first; a finished one is not. */
  leave(): void;

  speed(): Speed;
  setSpeed(speed: Speed): void;
  /** How far today has run, 0 to 1, for smooth drawing between days. */
  dayFraction(): number;
  /** Advances the clock; the play screen calls it every animation frame with the time since the last. */
  advance(dtMs: number): void;

  command(cmd: Command): Verdict;
  /** The same checks as command, changing nothing. */
  check(cmd: Command): Verdict;
  /** Takes back the last placement or painting, if no day has passed since. */
  undo(): boolean;
  canUndo(): boolean;
}

export type SoundId =
  | 'tap'
  | 'open'
  | 'close'
  | 'place'
  | 'paint'
  | 'refuse'
  | 'demolish'
  | 'built'
  | 'upgrade'
  | 'harvest'
  | 'flood'
  | 'card'
  | 'goal'
  | 'won'
  | 'lost'
  | 'alert';

/** What the music and background sound follow. */
export interface AudioScene {
  /** True on the play screen, false on the menus. */
  playing: boolean;
  paused: boolean;
  season: Season;
  /** How much of the flood is up: 0 low water, 1 the peak. */
  flood: number;
  /** How close the view is, 0 far to 1 near: nearer brings out the sounds of work. */
  closeness: number;
  /** Ma'at 0 to 100: the music is easier when it is high. */
  maat: number;
}

/**
 * The sound of the game. Music, river, wind, work and the short sounds are made in code with the Web Audio
 * API; the animals are recordings of real ones (art/voices/).
 */
export interface AudioEngine {
  /** Browsers allow sound only after a touch: call this from the first one. Safe to call again. */
  unlock(): void;
  setVolumes(music: number, sound: number): void;
  setScene(scene: AudioScene): void;
  play(sound: SoundId): void;
  /** Plays the sound, if any, for an effect from the simulation. */
  fx(fx: Fx): void;
  /** Whether anybody hears what happens on the map: false before the first touch, and with the sound turned off. */
  readonly listening: boolean;
  /** Lets an animal be heard that calls at this moment (`MapRenderer.hear`). */
  call(call: Call): void;
  /** Silence when the app goes to the background; back when it returns. */
  suspend(): void;
  resume(): void;
}
