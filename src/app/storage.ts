// SPDX-License-Identifier: GPL-3.0-or-later
//
// Saved games, settings and campaign progress on the device. Everything is kept in localStorage: one
// JSON record per save slot (what the save list shows, and the game itself as text), one for the
// settings and one for the progress. A full, missing or damaged store is answered with a refusal
// that says which it was; nothing here throws.
import type { Content, GameState } from '../core';
import { deserialize, SAVE_VERSION, serialize } from '../core';
import type { SaveInfo, SaveSlot } from './contract';
import type { Native } from './native';

/** The part of the browser's `Storage` this file needs. Tests pass `createMemoryStore()`. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Why a save could not be written or read. The interface has a sentence for each under
 * `save.why.<problem>`; where the game core gave a sentence of its own it is in `message`.
 */
export type SaveProblem =
  | 'none'
  /** Nothing is saved in this place. */
  | 'empty'
  /** The record cannot be read, or the game in it is broken. */
  | 'damaged'
  /** Made by a later version of the game. */
  | 'tooNew'
  /** The device has no room left for it. */
  | 'full'
  /** The device does not let the game keep anything (storage is switched off). */
  | 'unavailable'
  /** The player closed the file dialog without choosing. */
  | 'cancelled';

export interface StorageVerdict {
  ok: boolean;
  why: SaveProblem;
  /** A whole sentence for the player from the game core, when it gave one; otherwise null. */
  message: string | null;
}

export type LoadResult =
  | { ok: true; why: 'none'; message: null; state: GameState; info: SaveInfo }
  | { ok: false; why: SaveProblem; message: string | null };

/** What the save list shows for one place, saved in or not. */
export interface SlotStatus {
  slot: SaveSlot;
  /** Null when the place is empty or cannot be read. */
  info: SaveInfo | null;
  /** 'none' when `info` is there; otherwise why it is not. */
  problem: SaveProblem;
}

/** The record kept for a slot, and the content of an exported file. */
export interface SaveRecord {
  app: 'nile';
  /** Version of this wrapper; the game inside carries its own. */
  format: number;
  info: SaveInfo;
  /** The game as `serialize` wrote it. */
  game: string;
}

export const SAVE_SLOTS: readonly SaveSlot[] = ['auto', 'slot1', 'slot2', 'slot3'];
export const RECORD_FORMAT = 1;

const KEY_PREFIX = 'nile.';
const DIFFICULTIES: readonly string[] = ['gentle', 'standard', 'hard'];

export interface GameStorage {
  /** False when the device keeps nothing: every write is then refused as 'unavailable'. */
  readonly available: boolean;
  /** The readable saves, the automatic one first. */
  list(): SaveInfo[];
  /** All four places in order, each with its save or the reason it has none. */
  slots(): SlotStatus[];
  info(slot: SaveSlot): SaveInfo | null;
  save(slot: SaveSlot, s: GameState, savedAt: number): StorageVerdict;
  load(slot: SaveSlot, content: Content): LoadResult;
  remove(slot: SaveSlot): StorageVerdict;
  /** The slot's record as the text of an export file, or null if there is none. */
  exportText(slot: SaveSlot): string | null;
  /** Checks the text of an export file and, if it holds a game this version can play, keeps it in the slot. */
  importText(slot: SaveSlot, text: string, content: Content, now: number): StorageVerdict;
  /** Writes the slot to a file the player chooses (Android) or downloads (browser). */
  exportSave(slot: SaveSlot): Promise<StorageVerdict>;
  /** Lets the player choose a file and keeps the game in it in the slot. */
  importSave(slot: SaveSlot, content: Content, now: number): Promise<StorageVerdict>;
  /** Writes a game that is in no slot (the game in play) to a file, as `exportSave` writes a slot. */
  exportGame(s: GameState, savedAt: number): Promise<StorageVerdict>;
  /** Lets the player choose a file and opens the game in it, without keeping it in any slot. */
  importGame(content: Content, now: number): Promise<LoadResult>;
  /** Small JSON values kept beside the saves (the settings, the progress). Null if absent or unreadable. */
  readJson(name: string): unknown;
  writeJson(name: string, value: unknown): boolean;
}

const OK: StorageVerdict = { ok: true, why: 'none', message: null };

function refuse(
  why: SaveProblem,
  message: string | null = null,
): { ok: false; why: SaveProblem; message: string | null } {
  return { ok: false, why, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** A store that lives only as long as the page: for tests, and for a self-test that must not touch real saves. */
export function createMemoryStore(): KeyValue {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

/**
 * The device's localStorage, or null where there is none or it refuses a trial write (private
 * browsing in some browsers, a WebView with storage switched off).
 */
export function deviceStore(): KeyValue | null {
  try {
    const store = (globalThis as { localStorage?: KeyValue }).localStorage;
    if (!store) return null;
    const probe = `${KEY_PREFIX}probe`;
    store.setItem(probe, '1');
    store.removeItem(probe);
    return store;
  } catch {
    return null;
  }
}

/** What the save list shows for a game, read from the game itself. */
export function saveInfo(slot: SaveSlot, s: GameState, savedAt: number): SaveInfo {
  return {
    slot,
    missionId: s.missionId,
    difficulty: s.difficulty,
    day: s.day,
    people: Math.floor(s.people),
    savedAt,
  };
}

/** The info of a record if every field is what it should be, filed under `slot`. */
function readInfo(raw: unknown, slot: SaveSlot): SaveInfo | null {
  if (!isRecord(raw)) return null;
  const { missionId, difficulty, day, people, savedAt } = raw;
  if (typeof missionId !== 'string' || typeof difficulty !== 'string') return null;
  if (!DIFFICULTIES.includes(difficulty) || !isCount(day) || !isCount(people) || !isCount(savedAt))
    return null;
  return { slot, missionId, difficulty: difficulty as SaveInfo['difficulty'], day, people, savedAt };
}

type Parsed = { ok: true; record: SaveRecord } | { ok: false; why: SaveProblem };

/** Reads the text of a slot or of an export file. */
function parseRecord(text: string, slot: SaveSlot): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, why: 'damaged' };
  }
  if (!isRecord(data) || data.app !== 'nile' || typeof data.format !== 'number')
    return { ok: false, why: 'damaged' };
  if (data.format > RECORD_FORMAT) return { ok: false, why: 'tooNew' };
  const info = readInfo(data.info, slot);
  if (!info || typeof data.game !== 'string') return { ok: false, why: 'damaged' };
  return { ok: true, record: { app: 'nile', format: data.format, info, game: data.game } };
}

/** The save format number written in a game's text, or -1 if it cannot be found. */
function gameFormat(game: string): number {
  try {
    const data: unknown = JSON.parse(game);
    return isRecord(data) && typeof data.v === 'number' ? data.v : -1;
  } catch {
    return -1;
  }
}

/** Rebuilds the game in a record. The core's refusals are sentences for the player and are passed on. */
function openGame(record: SaveRecord, content: Content): LoadResult {
  try {
    const state = deserialize(record.game, content);
    return { ok: true, why: 'none', message: null, state, info: record.info };
  } catch (error) {
    const message = error instanceof Error ? error.message : null;
    return refuse(gameFormat(record.game) > SAVE_VERSION ? 'tooNew' : 'damaged', message);
  }
}

function exportName(info: SaveInfo): string {
  return `nile-${info.missionId}-day${info.day}.json`;
}

/**
 * The saves of this device. `store` is the device's localStorage by default; pass null to model a
 * device that keeps nothing. `native` is needed only for export to and import from a file.
 */
export function createStorage(
  store: KeyValue | null = deviceStore(),
  native: Native | null = null,
): GameStorage {
  const slotKey = (slot: SaveSlot) => `${KEY_PREFIX}save.${slot}`;

  function readText(key: string): string | null {
    try {
      return store ? store.getItem(key) : null;
    } catch {
      return null;
    }
  }

  /** Writes, and tells a full store from one that is not there. */
  function writeText(key: string, text: string): StorageVerdict {
    if (!store) return refuse('unavailable');
    try {
      store.setItem(key, text);
      return OK;
    } catch {
      return refuse('full');
    }
  }

  function status(slot: SaveSlot): SlotStatus {
    const text = readText(slotKey(slot));
    if (text === null) return { slot, info: null, problem: store ? 'empty' : 'unavailable' };
    const parsed = parseRecord(text, slot);
    return parsed.ok
      ? { slot, info: parsed.record.info, problem: 'none' }
      : { slot, info: null, problem: parsed.why };
  }

  function save(slot: SaveSlot, s: GameState, savedAt: number): StorageVerdict {
    let game: string;
    try {
      game = serialize(s);
    } catch {
      return refuse('damaged');
    }
    const record: SaveRecord = { app: 'nile', format: RECORD_FORMAT, info: saveInfo(slot, s, savedAt), game };
    return writeText(slotKey(slot), JSON.stringify(record));
  }

  function load(slot: SaveSlot, content: Content): LoadResult {
    const text = readText(slotKey(slot));
    if (text === null) return refuse(store ? 'empty' : 'unavailable');
    const parsed = parseRecord(text, slot);
    return parsed.ok ? openGame(parsed.record, content) : refuse(parsed.why);
  }

  function remove(slot: SaveSlot): StorageVerdict {
    if (!store) return refuse('unavailable');
    try {
      store.removeItem(slotKey(slot));
      return OK;
    } catch {
      return refuse('unavailable');
    }
  }

  /**
   * The game in the text of a file, filed under `slot`, with the game's own text. An export file is
   * a slot record; a bare game as `serialize` writes it is taken too. The info is filled from the
   * game itself, so a file edited by hand cannot show one thing and load another.
   */
  function openText(
    slot: SaveSlot,
    text: string,
    content: Content,
    now: number,
  ): { result: LoadResult; game: string } {
    const parsed = parseRecord(text, slot);
    const game = parsed.ok ? parsed.record.game : text;
    if (!parsed.ok && parsed.why === 'tooNew') return { result: refuse('tooNew'), game };
    const placeholder: SaveRecord = {
      app: 'nile',
      format: RECORD_FORMAT,
      info: { slot, missionId: '', difficulty: 'standard', day: 0, people: 0, savedAt: now },
      game,
    };
    const opened = openGame(placeholder, content);
    if (!opened.ok) return { result: opened, game };
    const savedAt = parsed.ok ? parsed.record.info.savedAt : now;
    return { result: { ...opened, info: saveInfo(slot, opened.state, savedAt) }, game };
  }

  function importText(slot: SaveSlot, text: string, content: Content, now: number): StorageVerdict {
    const { result, game } = openText(slot, text, content, now);
    if (!result.ok) return result;
    const record: SaveRecord = { app: 'nile', format: RECORD_FORMAT, info: result.info, game };
    return writeText(slotKey(slot), JSON.stringify(record));
  }

  async function exportSave(slot: SaveSlot): Promise<StorageVerdict> {
    const state = status(slot);
    const text = readText(slotKey(slot));
    if (!state.info || text === null) return refuse(state.problem === 'none' ? 'empty' : state.problem);
    if (!native) return refuse('unavailable');
    return (await native.exportFile(exportName(state.info), text)) ? OK : refuse('cancelled');
  }

  async function importSave(slot: SaveSlot, content: Content, now: number): Promise<StorageVerdict> {
    if (!native) return refuse('unavailable');
    const text = await native.importFile();
    return text === null ? refuse('cancelled') : importText(slot, text, content, now);
  }

  async function exportGame(s: GameState, savedAt: number): Promise<StorageVerdict> {
    if (!native) return refuse('unavailable');
    let game: string;
    try {
      game = serialize(s);
    } catch {
      return refuse('damaged');
    }
    // A file belongs to no place; it is filed under the place it is loaded into.
    const info = saveInfo('auto', s, savedAt);
    const record: SaveRecord = { app: 'nile', format: RECORD_FORMAT, info, game };
    return (await native.exportFile(exportName(info), JSON.stringify(record))) ? OK : refuse('cancelled');
  }

  async function importGame(content: Content, now: number): Promise<LoadResult> {
    if (!native) return refuse('unavailable');
    const text = await native.importFile();
    return text === null ? refuse('cancelled') : openText('auto', text, content, now).result;
  }

  function readJson(name: string): unknown {
    const text = readText(KEY_PREFIX + name);
    if (text === null) return null;
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }

  return {
    available: store !== null,
    list: () => SAVE_SLOTS.map(status).flatMap((entry) => (entry.info ? [entry.info] : [])),
    slots: () => SAVE_SLOTS.map(status),
    info: (slot) => status(slot).info,
    save,
    load,
    remove,
    exportText: (slot) => (status(slot).info ? readText(slotKey(slot)) : null),
    importText,
    exportSave,
    importSave,
    exportGame,
    importGame,
    readJson,
    writeJson: (name, value) => writeText(KEY_PREFIX + name, JSON.stringify(value)).ok,
  };
}
