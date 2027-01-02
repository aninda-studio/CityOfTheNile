// SPDX-License-Identifier: GPL-3.0-or-later
//
// The running game. The session owns the state, turns real time into game days, applies the
// player's commands, hands the simulation's effects to whoever listens, saves at each new season
// (while the mission is still being played) and keeps what is needed to take back the last placement. It knows nothing of the screen: the
// play screen calls `advance` every frame and reads the state through the views.
import { showDrawingsOf } from '../art';
import { showTextOf } from '../content/text';
import type { AlertKind, Command, Content, Fx, Game, GameState, SimContext, Verdict } from '../core';
import {
  applyCommand,
  checkCommand,
  deserialize,
  makeContext,
  newGame,
  seasonOf,
  serialize,
  stepDay,
} from '../core';
import type { SaveSlot, Session, Settings, Speed } from './contract';
import type { Native } from './native';
import type { ProgressStore } from './progress';
import type { GameStorage, StorageVerdict } from './storage';

/** Real milliseconds a game day lasts at speed 1: a year of about five and a half minutes (the designer's ruling of 24 December 2026). */
export const DAY_MS = 900;
/** Most days stepped in one call of `advance`: a frame that took seconds must not be paid back in days. */
export const MAX_DAYS_PER_ADVANCE = 3;
/** Least time between two calls of the listeners while the clock runs: about five a second. */
export const NOTIFY_MS = 200;

/** The alerts serious enough to slow the game down when they first show. */
const SERIOUS_ALERTS: readonly AlertKind[] = ['hunger', 'strike', 'floodDamage'];

/** Rounding in the sum of many small frame times must not hold a day back by a frame. */
const DAY_EPS = 1e-9;

export interface SessionDeps {
  /**
   * Where games are kept. `remove` lets the session clear the automatic save when its game ends;
   * `exportGame` and `importGame` carry a game to and from a file. A store without them (a test's)
   * simply cannot do those things.
   */
  storage: Pick<GameStorage, 'save' | 'load'> &
    Partial<Pick<GameStorage, 'remove' | 'exportGame' | 'importGame'>>;
  /** Read each time it matters, so a change in the settings screen is followed at once. */
  settings: { get(): Settings };
  /** Where a won mission is noted. Null keeps no progress (tests, the self-test). */
  progress: Pick<ProgressStore, 'recordGame'> | null;
  /** The device clock, milliseconds since 1970: only for the date written on a save. */
  now(): number;
}

/** What a session offers beside the contract, reached through the functions at the foot of this file. */
interface Internals {
  stepDays(days: number): number;
  problem(): StorageVerdict | null;
  saveToFile(): Promise<boolean>;
  loadFromFile(): Promise<boolean>;
}

const INTERNALS = new WeakMap<Session, Internals>();
const NO_GAME: Verdict = { ok: false, why: 'unknown' };

/** A listener that throws must not stop the day or the other listeners; the fault is still reported. */
function callSafely(call: () => void): void {
  try {
    call();
  } catch (error) {
    console.error(error);
  }
}

/**
 * Makes an object the same as another without another being put in its place, and gives it back: whoever holds it, or
 * one of its lists of numbers, holds the right thing afterwards.
 */
function putBack<T extends object>(here: T, kept: T): T {
  const [to, from] = [here, kept] as [Record<string, unknown>, Record<string, unknown>];
  for (const key of Object.keys(to)) if (!(key in from)) delete to[key];
  for (const [key, value] of Object.entries(from)) {
    const list = to[key];
    if (isList(value) && isList(list) && value.length === list.length) list.set(value);
    else to[key] = value;
  }
  return here;
}

const isList = (it: unknown): it is Uint8Array | Uint16Array =>
  it instanceof Uint8Array || it instanceof Uint16Array;

/** Which serious alerts are showing, one bit each. */
function seriousAlerts(s: GameState): number {
  let bits = 0;
  for (const alert of s.events.alerts) {
    const at = SERIOUS_ALERTS.indexOf(alert.kind);
    if (at >= 0) bits |= 1 << at;
  }
  return bits;
}

/**
 * Tells the words and the pictures which mission is on screen, or that none is. A mission set before
 * a thing existed shows it under another name and drawing (`readAs` and `drawAs` of its definition);
 * the text tables and the art answer for the mission named here.
 */
function showMission(mission: SimContext['mission'] | null): void {
  showTextOf(mission);
  showDrawingsOf(mission);
}

export function createSession(content: Content, deps: SessionDeps): Session {
  let game: Game | null = null;
  let rev = 0;
  let speed: Speed = 0;
  /** Days owed to the game: the whole part is stepped, the rest is how far today has run. */
  let owed = 0;
  let sinceNotify = 0;
  let notifiedRev = 0;
  /** The game as it was just before the last placement or painting, and the day that was done. */
  let undoShot: { day: number; text: string } | null = null;
  let problem: StorageVerdict | null = null;
  /** True while the automatic save holds this very game: loaded from it, or written to it since. */
  let autoIsOurs = false;
  const listeners = new Set<() => void>();
  const fxListeners = new Set<(fx: Fx, s: GameState) => void>();

  function notify(): void {
    notifiedRev = rev;
    sinceNotify = 0;
    for (const listener of [...listeners]) callSafely(listener);
  }

  function changed(): void {
    rev += 1;
    notify();
  }

  function deliverFx(s: GameState): void {
    if (s.fx.length === 0) return;
    const happened = s.fx.splice(0);
    for (const fx of happened) for (const listener of [...fxListeners]) callSafely(() => listener(fx, s));
  }

  /** A decision card waiting for its answer holds the clock, whatever the speed. */
  function held(s: GameState): boolean {
    return s.events.cards.length > 0;
  }

  function begin(next: Game, fromAuto = false): void {
    game = next;
    autoIsOurs = fromAuto;
    showMission(next.ctx.mission);
    // What happened before play began (the first flood, an earlier sitting) is not news.
    next.state.fx.length = 0;
    owed = 0;
    undoShot = null;
    speed = next.state.outcome === 'playing' ? 1 : 0;
    changed();
  }

  const finished = (g: Game): boolean => g.state.outcome !== 'playing';

  /**
   * The automatic save is the game in progress, which "Continue" goes back to. A mission that has
   * ended, won or lost, is not in progress: it is never written there, and what was written of it
   * before goes when it ends. The player's own places take any game.
   */
  function save(slot: SaveSlot): boolean {
    if (!game) return false;
    if (slot === 'auto' && finished(game)) {
      forgetAuto();
      problem = null;
      return false;
    }
    const verdict = deps.storage.save(slot, game.state, deps.now());
    problem = verdict.ok ? null : verdict;
    if (slot === 'auto' && verdict.ok) autoIsOurs = true;
    return verdict.ok;
  }

  /** Clears the automatic save if it holds this game; another game's is left alone. */
  function forgetAuto(): void {
    if (!autoIsOurs) return;
    deps.storage.remove?.('auto');
    autoIsOurs = false;
  }

  /**
   * One day, and everything that follows from it. Returns true if something happened that the
   * interface should hear of at once (a card, a serious alert, the end of the mission).
   */
  function stepOne(g: Game): boolean {
    const s = g.state;
    const before = { season: seasonOf(s.day), outcome: s.outcome, cards: s.events.cards.length };
    const alertsBefore = seriousAlerts(s);
    stepDay(s, g.ctx);
    rev += 1;
    undoShot = null;

    const ended = before.outcome === 'playing' && s.outcome !== 'playing';
    const cardCame = before.cards === 0 && s.events.cards.length > 0;
    const alertCame = (seriousAlerts(s) & ~alertsBefore) !== 0;
    // A won mission goes on for its mastery goals, so a goal reached later is noted too.
    if (s.outcome === 'won' && (ended || s.fx.some((fx) => fx.k === 'goal'))) deps.progress?.recordGame(s);
    if (ended) {
      speed = 0;
      owed = 0;
      forgetAuto();
    } else if ((cardCame || alertCame) && speed > 1 && deps.settings.get().autoSlow) {
      speed = 1;
    }
    deliverFx(s);
    // A listener may have left the mission or started another; the autosave is for this one only.
    if (game === g && seasonOf(s.day) !== before.season) save('auto');
    return ended || cardCame || alertCame;
  }

  function advance(dtMs: number): void {
    const ms = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
    sinceNotify = Math.min(NOTIFY_MS, sinceNotify + ms);
    let urgent = false;
    const g = game;
    if (g && speed > 0 && !held(g.state)) {
      owed += (ms * speed) / DAY_MS;
      for (let steps = 0; owed >= 1 - DAY_EPS && steps < MAX_DAYS_PER_ADVANCE; steps++) {
        owed = Math.max(0, owed - 1);
        const speedWas = speed;
        urgent = stepOne(g) || urgent;
        // Days owed at the old speed, or to a game a listener has just left, are not played.
        if (game !== g || speed === 0 || held(g.state)) owed = 0;
        else if (speed !== speedWas) owed -= Math.floor(owed);
      }
      // Whatever is still owed after that is forgiven.
      if (owed >= 1) owed -= Math.floor(owed);
    }
    if (rev !== notifiedRev && (urgent || sinceNotify >= NOTIFY_MS)) notify();
  }

  function command(cmd: Command): Verdict {
    if (!game) return NO_GAME;
    const { state, ctx } = game;
    const undoable = cmd.t === 'place' || cmd.t === 'paint';
    const shot =
      undoable && checkCommand(state, ctx, cmd).ok ? { day: state.day, text: serialize(state) } : null;
    const verdict = applyCommand(state, ctx, cmd);
    if (!verdict.ok) return verdict;
    // Any other deed in between closes the way back: undoing must not also take back, say, a card's answer.
    undoShot = shot;
    deliverFx(state);
    changed();
    return verdict;
  }

  function canUndo(): boolean {
    return game !== null && undoShot !== null && undoShot.day === game.state.day;
  }

  /**
   * Puts the snapshot back into the same objects: the state, its context, the map with its tables, and the buildings
   * that stand there still. Whoever holds them keeps holding the right thing, and for the painted land and the people
   * of the town a step back is a change like any other and not another valley, in which everything would begin anew.
   * The change counters of the map only ever go up, or the renderer would take its cached ground for current.
   */
  function restore(g: Game, text: string): boolean {
    let old: GameState;
    try {
      old = deserialize(text, content);
    } catch {
      return false;
    }
    const { map, buildings } = g.state;
    old.map.rev = Math.max(old.map.rev, map.rev) + 1;
    old.map.waterRev = Math.max(old.map.waterRev, map.waterRev) + 1;
    old.map.cropRev = Math.max(old.map.cropRev, map.cropRev) + 1;
    old.map = putBack(map, old.map);
    const standing = new Map(buildings.map((b) => [b.id, b]));
    old.buildings = old.buildings.map((b) => {
      const same = standing.get(b.id);
      return same ? putBack(same, b) : b;
    });
    Object.assign(g.state, old);
    g.ctx.cache = makeContext(content, g.state).cache;
    return true;
  }

  function undo(): boolean {
    if (!game || !undoShot || !canUndo()) return false;
    const done = restore(game, undoShot.text);
    undoShot = null;
    if (done) changed();
    return done;
  }

  function load(slot: SaveSlot): boolean {
    const result = deps.storage.load(slot, content);
    if (!result.ok) {
      problem = result;
      return false;
    }
    problem = null;
    begin({ state: result.state, ctx: makeContext(content, result.state) }, slot === 'auto');
    return true;
  }

  /** Writes the game in play to a file the player chooses. */
  async function saveToFile(): Promise<boolean> {
    if (!game || !deps.storage.exportGame) return false;
    const verdict = await deps.storage.exportGame(game.state, deps.now());
    problem = verdict.ok ? null : verdict;
    return verdict.ok;
  }

  /** Lets the player choose a file and plays the game in it. The game in play is left alone if it cannot be read. */
  async function loadFromFile(): Promise<boolean> {
    if (!deps.storage.importGame) return false;
    const result = await deps.storage.importGame(content, deps.now());
    if (!result.ok) {
      problem = result;
      return false;
    }
    problem = null;
    begin({ state: result.state, ctx: makeContext(content, result.state) });
    return true;
  }

  function setSpeed(next: Speed): void {
    if (!game) return;
    // A lost mission is over; a won one may be played on.
    const wanted = game.state.outcome === 'lost' ? 0 : next;
    if (wanted === speed) return;
    speed = wanted;
    changed();
  }

  function leave(): void {
    if (!game) return;
    save('auto');
    game = null;
    showMission(null);
    speed = 0;
    owed = 0;
    undoShot = null;
    changed();
  }

  /** Days stepped one after another with no regard to the speed or to a waiting card. */
  function stepDays(days: number): number {
    let done = 0;
    while (game && done < days && game.state.outcome !== 'lost') {
      stepOne(game);
      done += 1;
    }
    owed = 0;
    if (done > 0) notify();
    return done;
  }

  const session: Session = {
    content,
    state: () => game?.state ?? null,
    ctx: (): SimContext | null => game?.ctx ?? null,
    rev: () => rev,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onFx: (listener) => {
      fxListeners.add(listener);
      return () => {
        fxListeners.delete(listener);
      };
    },
    start: (missionId, difficulty, seed) => begin(newGame(content, missionId, difficulty, seed)),
    load,
    save,
    leave,
    speed: () => speed,
    setSpeed,
    dayFraction: () => Math.min(1, Math.max(0, owed)),
    advance,
    command,
    check: (cmd) => (game ? checkCommand(game.state, game.ctx, cmd) : NO_GAME),
    undo,
    canUndo,
  };
  INTERNALS.set(session, { stepDays, problem: () => problem, saveToFile, loadFromFile });
  return session;
}

/**
 * Plays on by so many days at once, whatever the speed, with all that a day brings (effects,
 * the save at a new season, the end of the mission). A waiting decision card does not hold it up.
 * For tests and the self-test. Returns the days played: fewer if the mission was lost on the way.
 */
export function fastForward(session: Session, days: number): number {
  return INTERNALS.get(session)?.stepDays(days) ?? 0;
}

/**
 * Why the last `save` or `load` of this session was refused, or null if it was not. `message`, when
 * there is one, is a whole sentence from the game core, to be shown as written.
 */
export function lastProblem(session: Session): StorageVerdict | null {
  return INTERNALS.get(session)?.problem() ?? null;
}

/**
 * Writes the game in play to a file the player chooses (Android) or downloads (a browser). False if
 * it was not written; `lastProblem` then says why (`cancelled` if the player chose no file).
 */
export function saveToFile(session: Session): Promise<boolean> {
  return INTERNALS.get(session)?.saveToFile() ?? Promise.resolve(false);
}

/**
 * Lets the player choose a file and plays the game in it. False if no game was loaded: the game in
 * play then goes on untouched, and `lastProblem` says why.
 */
export function loadFromFile(session: Session): Promise<boolean> {
  return INTERNALS.get(session)?.loadFromFile() ?? Promise.resolve(false);
}

/**
 * Saves the game in play to the automatic slot whenever the app goes to the background (Android may
 * close it there without a word). Returns a function that stops doing so.
 */
export function saveInBackground(session: Session, native: Pick<Native, 'onPause'>): () => void {
  return native.onPause(() => {
    if (session.state()) session.save('auto');
  });
}
