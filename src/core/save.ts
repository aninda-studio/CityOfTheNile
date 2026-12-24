// SPDX-License-Identifier: GPL-3.0-or-later
//
// Saving and loading (technical design 5.16).
//
// A saved game is one line of JSON: the game state as it is, except that the map's typed arrays are
// run-length encoded and written as base64 text, and the day's effects (`fx`) are left out. The reach
// fields and other derived data are never saved; `makeContext` rebuilds them after loading.
import { SAVE_VERSION } from './constants';
import { createMap, MAP_ARRAYS } from './map';
import type { Content, GameState, MapState } from './types';

type MapArray = Uint8Array | Uint16Array;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_VALUE = new Map<string, number>([...B64].map((ch, i) => [ch, i]));
/** The longest run one count byte can hold. */
const RUN_MAX = 255;

// ---------------------------------------------------------------- base64

/** Bytes to base64 text. Written out here because the core uses nothing that belongs to a browser. */
function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const third = i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    const fourth = i + 2 < bytes.length ? B64[c & 63] : '=';
    parts.push(`${B64[a >> 2]}${B64[((a & 3) << 4) | (b >> 4)]}${third}${fourth}`);
  }
  return parts.join('');
}

function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let held = 0;
  let at = 0;
  for (const ch of clean) {
    const value = B64_VALUE.get(ch);
    if (value === undefined) throw new Error('The saved game is damaged: part of the map cannot be read.');
    bits = (bits << 6) | value;
    held += 6;
    if (held < 8) continue;
    held -= 8;
    bytes[at++] = (bits >> held) & 255;
  }
  return bytes;
}

// ---------------------------------------------------------------- run-length encoding

/**
 * Packs an array as runs: a count (1 to 255) and then the value, in one byte for a byte array and two
 * (low, high) for a 16-bit array. Maps are mostly long runs of the same value, so they pack small.
 */
function packRuns(values: MapArray): Uint8Array {
  const wide = values.BYTES_PER_ELEMENT === 2;
  const out: number[] = [];
  let i = 0;
  while (i < values.length) {
    const value = values[i] ?? 0;
    let run = 1;
    while (run < RUN_MAX && values[i + run] === value) run++;
    out.push(run, value & 255);
    if (wide) out.push(value >> 8);
    i += run;
  }
  return Uint8Array.from(out);
}

/** Unpacks runs into `into`. Returns false if they do not fill it exactly. */
function unpackRuns(packed: Uint8Array, into: MapArray): boolean {
  const step = into.BYTES_PER_ELEMENT === 2 ? 3 : 2;
  if (packed.length % step !== 0) return false;
  let at = 0;
  for (let i = 0; i < packed.length; i += step) {
    const run = packed[i] ?? 0;
    const value = (packed[i + 1] ?? 0) | (step === 3 ? (packed[i + 2] ?? 0) << 8 : 0);
    if (run === 0 || at + run > into.length) return false;
    into.fill(value, at, at + run);
    at += run;
  }
  return at === into.length;
}

// ---------------------------------------------------------------- saving

function packMap(map: MapState): Record<string, unknown> {
  const packed: Record<string, unknown> = {
    w: map.w,
    h: map.h,
    rev: map.rev,
    waterRev: map.waterRev,
    cropRev: map.cropRev,
  };
  for (const name of MAP_ARRAYS) packed[name] = toBase64(packRuns(map[name]));
  return packed;
}

/** The whole game as text. The same state always gives the same text. */
export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, map: packMap(s.map), fx: undefined });
}

// ---------------------------------------------------------------- loading

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parse(text: string): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This is not a saved game: the text cannot be read.');
  }
  if (!isRecord(data) || typeof data.v !== 'number') throw new Error('This is not a saved game.');
  return data;
}

function unpackMap(packed: unknown): MapState {
  const size = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0);
  if (!isRecord(packed) || size(packed.w) * size(packed.h) === 0)
    throw new Error('The saved game is damaged: it has no map.');
  const map = createMap(size(packed.w), size(packed.h));
  for (const name of MAP_ARRAYS) {
    const text = packed[name];
    if (typeof text !== 'string' || !unpackRuns(fromBase64(text), map[name]))
      throw new Error(`The saved game is damaged: the map's "${name}" layer does not fit the map.`);
  }
  map.rev = size(packed.rev);
  map.waterRev = size(packed.waterRev);
  map.cropRev = size(packed.cropRev);
  return map;
}

/**
 * Rebuilds a game state from saved text. A save from another version of the game is refused, as is
 * text that is not a save at all; the error says which. With `content`, the mission must be one the
 * game still has.
 */
export function deserialize(text: string, content?: Content): GameState {
  const data = parse(text);
  if (data.v !== SAVE_VERSION) {
    throw new Error(
      `This saved game was made by a different version of the game (save format ${data.v}; this game reads format ${SAVE_VERSION}). It cannot be loaded.`,
    );
  }
  if (!Array.isArray(data.buildings) || !isRecord(data.stock))
    throw new Error('The saved game is damaged: part of it is missing.');
  if (content && !content.missions.some((m) => m.id === data.missionId))
    throw new Error(
      `The saved game belongs to a mission this game does not have: ${String(data.missionId)}.`,
    );
  const state = { ...data, map: unpackMap(data.map), fx: [] };
  return state as unknown as GameState;
}
