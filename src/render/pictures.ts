// SPDX-License-Identifier: GPL-3.0-or-later
//
// The photographed pictures of buildings: the list that the workshop writes (src/art/pictures.json),
// the rules by which a building on the map finds its look in that list, and the store that fetches,
// decodes and keeps the files. The contract between the workshop and the game is in
// docs/design/notes/pictures.md; how a picture comes onto the screen is the business of src/render/scene/.
import { type BuildingSprite, drawnAs } from '../art';
import { bring } from '../art/bring';
import { riseOf } from '../art/buildings/works-kit';
import LIST from '../art/pictures.json';
import {
  type Building,
  type BuildingId,
  Feature,
  type GameState,
  type MapState,
  type MissionDef,
  Terrain,
} from '../core/types';
import { damageStep, growth } from './sprites';

// ---------------------------------------------------------------- the list

/** The side of a footprint on which the water lies. */
export type Side = 'w' | 'e' | 'n' | 's';

export type PictureState = 'idle' | 'work' | 'hurt' | 'site0' | 'site1' | 'site2' | 'site3';

/** Where a picture lies: its top left corner from the footprint's north-west corner, and its size, in picture pixels. */
export type Box = readonly [x: number, y: number, w: number, h: number];

/** A small picture on a sheet: its place on the sheet, then as a `Box`, at the drawing's `small` pixels a tile. */
export type Cell = readonly [sx: number, sy: number, x: number, y: number, w: number, h: number];

/** Where smoke rises while the place is busy: tiles from the footprint's corner, `z` upwards; and how thick it is. */
export type SmokePoint = readonly [x: number, y: number, z: number, size: number];

/**
 * Where somebody stands or works: tiles from the footprint's corner (`z` up), the way they face in degrees
 * (0 east, 90 south), the act, who it is, and what is held ("" for nothing).
 */
export type FolkPlace = readonly [
  x: number,
  y: number,
  z: number,
  face: number,
  act: string,
  who: string,
  thing: string,
];

export interface Look {
  b: Readonly<Partial<Record<PictureState, Box>>>;
  low?: Readonly<Record<string, Cell>>;
  low2?: Readonly<Record<string, Cell>>;
  /** How far south each point of the picture stands (docs/design/notes/living-town.md, Contract 1), by state. */
  front?: Readonly<Partial<Record<PictureState, Cell>>>;
  /** Places for people and beasts while the place is busy, and on its building site. */
  folk?: readonly FolkPlace[];
  folkSite?: Readonly<Partial<Record<PictureState, readonly FolkPlace[]>>>;
  /** Middles of the sills, the main door first: tiles from the footprint's corner. */
  doors?: readonly (readonly [x: number, y: number])[];
  /** Stakes in the ground for the ropes of boats: where a rope goes round each, and how high over the ground. */
  posts?: readonly (readonly [x: number, y: number, z: number])[];
  /** Places on the ground for goods that come and go. */
  piles?: readonly (readonly [x: number, y: number, w: number, h: number])[];
  smoke: readonly SmokePoint[];
  /** Changes when the pictures change. */
  v: string;
}

export interface Drawing {
  w: number;
  h: number;
  /** Picture pixels for one tile, and the same for the small sheets: shadows, strips under flood water, heights. */
  ppt: number;
  small: number;
  variants: number;
  /** Ranks of a home, sides the water may lie on, points of growth or of a great work's progress; empty where they do not apply. */
  levels: readonly number[];
  facings: readonly Side[];
  steps: readonly number[];
  looks: Readonly<Record<string, Look>>;
}

/** Every drawing that has been photographed, by its name: a building's id, or the name of a stand-in. */
export type PictureList = Readonly<Record<string, Drawing>>;

export const PICTURES = LIST as unknown as PictureList;

/** The parts of a look's name. Those a drawing does not have are passed over. */
export interface LookParts {
  level: number;
  variant: number;
  side: Side;
  /** Index into the drawing's `steps`. */
  step: number;
}

/** The name of a look, put together from the parts the drawing has: `l3v1`, `v0`, `e`, `s07`, or nothing. */
export function lookName(d: Drawing, p: LookParts): string {
  let name = d.levels.length > 0 ? `l${p.level}` : '';
  if (d.variants > 1) name += `v${p.variant}`;
  if (d.facings.length > 0) name += p.side;
  if (d.steps.length > 0) name += `s${String(p.step).padStart(2, '0')}`;
  return name;
}

/**
 * One look with the addresses of its files worked out, so that no text is put together while a frame is
 * drawn. An address is a file's name with the mark of its contents: `temple-hurt.webp?v=d5b5b647`.
 */
export interface LookFiles {
  /** The name of the drawing and of its look: `house-l2v0`. */
  readonly name: string;
  readonly drawing: Drawing;
  readonly look: Look;
  readonly body: Readonly<Partial<Record<PictureState, string>>>;
  /**
   * The sheet with the shadow of the idle look, which the busy one throws too, and that with the shadows of the others. A
   * damaged look and the steps of a great work also have the strip there that lies at their foot.
   */
  readonly low: string | null;
  readonly low2: string | null;
  /** The sheet that says what stands in front of what. */
  readonly front: string | null;
}

function filesOf(name: string, tag: string, drawing: Drawing, look: Look): LookFiles {
  const base = tag ? `${name}-${tag}` : name;
  const address = (end: string): string => `${base}${end}.webp?v=${look.v}`;
  const body: Partial<Record<PictureState, string>> = {};
  for (const state of Object.keys(look.b) as PictureState[]) {
    body[state] = address(state === 'idle' ? '' : `-${state}`);
  }
  return {
    name: base,
    drawing,
    look,
    body,
    low: look.low ? address('-low') : null,
    low2: look.low2 ? address('-low2') : null,
    front: look.front ? address('-front') : null,
  };
}

const FILES = new WeakMap<Drawing, Map<string, LookFiles>>();

/** The look of that name, or null when it has not been photographed. */
export function lookFiles(list: PictureList, name: string, tag: string): LookFiles | null {
  const drawing = list[name];
  const look = drawing?.looks[tag];
  if (!drawing || !look?.b.idle) return null;
  const known = FILES.get(drawing) ?? new Map<string, LookFiles>();
  FILES.set(drawing, known);
  const files = known.get(tag) ?? filesOf(name, tag, drawing, look);
  known.set(tag, files);
  return files;
}

// ---------------------------------------------------------------- which look a building has

/**
 * The name of the drawing that stands for a building in a mission: the one its `drawAs` table names if it
 * has been photographed, else whatever the old drawings show.
 */
export function pictureName(list: PictureList, type: BuildingId, mission: MissionDef | null): string {
  const other = mission?.drawAs?.[type];
  return other !== undefined && list[other] ? other : drawnAs(type);
}

/** When two sides have as much water, the one that comes first here is taken. */
const SIDE_ORDER: readonly Side[] = ['w', 'e', 's', 'n'];

/** River or canal: water that is there all the year. Flood water, which comes and goes, turns no wharf round. */
function isWaterway(map: MapState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const i = y * map.w + x;
  return map.terrain[i] === Terrain.Water || map.feature[i] === Feature.Canal;
}

type Footprint = Pick<Building, 'x' | 'y' | 'w' | 'h'>;

/** Tiles of river or canal lying against one side of a footprint. */
function waterAgainst(map: MapState, b: Footprint, side: Side): number {
  const along = side === 'w' || side === 'e' ? b.h : b.w;
  let wet = 0;
  for (let k = 0; k < along; k++) {
    if (side === 'w' && isWaterway(map, b.x - 1, b.y + k)) wet++;
    if (side === 'e' && isWaterway(map, b.x + b.w, b.y + k)) wet++;
    if (side === 'n' && isWaterway(map, b.x + k, b.y - 1)) wet++;
    if (side === 's' && isWaterway(map, b.x + k, b.y + b.h)) wet++;
  }
  return wet;
}

/** The side of a footprint with the most water against it, out of those the drawing was photographed for. */
export function sideOfWater(map: MapState, b: Footprint, facings: readonly Side[]): Side {
  let best: Side = SIDE_ORDER.find((side) => facings.includes(side)) ?? 'e';
  let most = 0;
  for (const side of SIDE_ORDER) {
    if (!facings.includes(side)) continue;
    const wet = waterAgainst(map, b, side);
    if (wet > most) {
      most = wet;
      best = side;
    }
  }
  return best;
}

/** Whether any of the ground under a footprint is a granite deposit: a quarry there cuts granite, as the rules have it. */
export function standsOnGranite(map: MapState, b: Footprint): boolean {
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) if (map.feature[y * map.w + x] === Feature.Granite) return true;
  }
  return false;
}

/** Room for rounding, so that a stage which has just ended is shown as ended. */
const STEP_SLACK = 1e-6;

/** The last step that is not above the present value; the first when all are. */
export function stepAt(steps: readonly number[], value: number): number {
  let step = 0;
  for (let i = 1; i < steps.length; i++) if ((steps[i] ?? 0) <= value + STEP_SLACK) step = i;
  return step;
}

/** One description, rewritten for each great work whose progress is read. */
const WORK: BuildingSprite = {
  type: 'pyramid',
  w: 1,
  h: 1,
  level: 0,
  built: 1,
  stage: 0,
  progress: 0,
  hp: 100,
  variant: 0,
  active: false,
  season: 0,
};

/** What a building's `steps` are measured against: a great work's stages done, or a grove's growth from 0 to 1. */
export function stepValue(b: Building): number {
  if (b.stage === undefined) return growth(b);
  WORK.type = b.type;
  WORK.stage = b.stage;
  WORK.progress = b.built;
  return riseOf(WORK).at;
}

/** A small whole number at or above 0, whatever the state holds. */
const whole = (n: number): number => Math.abs(Math.trunc(n)) || 0;

/** The parts of a building's look. A building site has the first rank and the first step: it is nothing yet. */
export function lookPartsOf(d: Drawing, name: string, b: Building, map: MapState): LookParts {
  const site = b.built < 1 && b.stage === undefined;
  const first = d.levels[0] ?? 0;
  const rock = standsOnGranite(map, b) ? 1 : 0;
  return {
    level: site ? first : (b.level ?? first),
    variant: name === 'quarry' ? rock : whole(b.variant) % Math.max(1, d.variants),
    side: d.facings.length > 0 ? sideOfWater(map, b, d.facings) : 'e',
    step: site || d.steps.length === 0 ? 0 : stepAt(d.steps, stepValue(b)),
  };
}

/** The look a building on the map has now, or null when it has not been photographed. */
export function lookOf(list: PictureList, name: string, b: Building, map: MapState): LookFiles | null {
  const drawing = list[name];
  return drawing ? lookFiles(list, name, lookName(drawing, lookPartsOf(drawing, name, b, map))) : null;
}

const SITE_STATES = ['site0', 'site1', 'site2', 'site3'] as const;

/** The picture that shows a building's condition: a step of the building site, damaged, or whole. */
export function stateOf(b: Building, look: Look): PictureState {
  if (b.built < 1 && look.b.site0) {
    const step = Math.min(SITE_STATES.length - 1, Math.max(0, Math.floor(b.built * SITE_STATES.length)));
    return SITE_STATES[step] ?? 'site0';
  }
  return damageStep(b.hp) > 0 && look.b.hurt ? 'hurt' : 'idle';
}

/** Whether people are at work in a building today. `worksHands`: labourers at the great works. */
export function isBusy(b: Building, worksHands: number): boolean {
  if (b.stage !== undefined && b.built < 1) return worksHands > 0 && !b.paused;
  return b.active && b.built >= 1;
}

// ---------------------------------------------------------------- what to load beforehand

const NOT_IDLE: readonly PictureState[] = ['work', 'hurt', 'site0', 'site1', 'site2', 'site3'];

/**
 * The files without which a building cannot be shown as it stands: its picture, what is laid over it, its
 * shadow, and what tells the people who walk there whether they are behind it.
 */
export function filesNow(files: LookFiles, state: PictureState): string[] {
  const out = [files.body[state], state === 'idle' ? files.body.work : undefined];
  out.push((state === 'idle' ? files.low : files.low2) ?? undefined, files.front ?? undefined);
  return out.filter((address) => address !== undefined);
}

/** Every file of a look. */
export function filesAll(files: LookFiles): string[] {
  const out = [files.body.idle, files.low ?? undefined, files.front ?? undefined];
  for (const state of NOT_IDLE) out.push(files.body[state]);
  out.push(files.low2 ?? undefined);
  return out.filter((address) => address !== undefined);
}

/** What the store is asked for before a map is shown. */
export interface PictureSet {
  /** Needed to show the map as it is now. */
  first: string[];
  /** Soon needed: the other states of what stands there, and the finished look of all the mission offers. */
  later: string[];
}

/**
 * The pictures of what stands on the map, the `scenery` between the buildings included, and of what the player
 * may build there.
 */
export function pictureSet(
  list: PictureList,
  s: GameState,
  mission: MissionDef | null,
  scenery: readonly { kind: string; files: LookFiles }[] = [],
): PictureSet {
  const first = new Set<string>();
  const later = new Set<string>();
  for (const { kind, files } of scenery) {
    // Yards are drawn like buildings; of a tree or a plant only the picture and its shadow are needed.
    if (kind === 'piece') for (const address of filesNow(files, 'idle')) first.add(address);
    else for (const address of [files.body.idle, files.low]) if (address) first.add(address);
  }
  for (const b of s.buildings) {
    const files = lookOf(list, pictureName(list, b.type, mission), b, s.map);
    if (!files) continue;
    for (const address of filesNow(files, stateOf(b, files.look))) first.add(address);
    for (const address of filesAll(files)) later.add(address);
  }
  for (const type of mission?.allowed.buildings ?? []) {
    for (const files of finishedLooks(list, pictureName(list, type, mission))) {
      for (const address of filesNow(files, 'idle')) later.add(address);
    }
  }
  for (const address of first) later.delete(address);
  return { first: [...first], later: [...later] };
}

/** The finished looks a new building of a drawing may have: every variant and side, of the first rank. */
export function finishedLooks(list: PictureList, name: string): LookFiles[] {
  const d = list[name];
  if (!d) return [];
  const out: LookFiles[] = [];
  for (let variant = 0; variant < Math.max(1, d.variants); variant++) {
    for (const side of d.facings.length > 0 ? d.facings : (['e'] as const)) {
      const parts = { level: d.levels[0] ?? 0, variant, side, step: Math.max(0, d.steps.length - 1) };
      const files = lookFiles(list, name, lookName(d, parts));
      if (files) out.push(files);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the store

/** A decoded picture, as `createImageBitmap` gives it. */
export interface Decoded {
  readonly width: number;
  readonly height: number;
  close(): void;
}

export interface StoreParts<D extends Decoded, T> {
  /** Fetches and decodes the picture at an address; rejects with `NoPicture` when there is none. */
  load(address: string): Promise<D>;
  /** Turns a decoded picture into the thing that is kept (a texture). The store closes the picture afterwards. */
  make(picture: D, address: string): T;
  /** Gives the memory of a kept thing back. */
  free(kept: T): void;
  /** Bytes that may be kept before what was shown longest ago is dropped. */
  budget: number;
  /** Called when a picture has arrived, so that the map can be painted again. */
  arrived?(): void;
  now?(): number;
}

/** There is no such picture, and asking again will not help. */
export class NoPicture extends Error {}

/** Files fetched and decoded at the same time. */
const AT_ONCE = 6;
/** A fetch that failed for another reason than a missing file is tried again after so long, and at most so often. */
const RETRY_MS = 4000;
const TRIES_MAX = 4;
/** A picture that comes after the map has been shown grows visible in this time. */
export const RISES_MS = 350;
/**
 * When no picture at all has come for so long, the map waits no longer: the old drawings stand in for all that is still
 * on its way. Without this a town would stay empty for as long as the line is dead.
 */
const SILENT_MS = 15_000;
/** Once this share of the budget is full, nothing more is fetched that nobody has asked to see yet. */
const LATER_SHARE = 0.75;
/** A picture with its smaller copies (mipmaps) takes a third more room than the picture alone. */
const BYTES_PER_PIXEL = (4 * 4) / 3;

interface Entry<T> {
  state: 'waiting' | 'loading' | 'ready' | 'failed';
  kept: T | null;
  bytes: number;
  /** The painted frame in which it was last asked for. */
  used: number;
  tries: number;
  failedAt: number;
  /** Whether the map has given up waiting for it: see `givenUp`. */
  late: boolean;
  /** Whether the map asked for it before it was here, and when it came: then it rises slowly, see `risen`. */
  missed: boolean;
  cameAt: number;
  /** Who waits for it to arrive or to fail. */
  waiting: (() => void)[];
}

/**
 * Pictures by address. `want` answers at once: the picture, or null while it is on its way or when there
 * is none. What the map asks for is fetched before what was only ordered for later.
 */
export class PictureStore<D extends Decoded, T> {
  private readonly entries = new Map<string, Entry<T>>();
  /** Addresses to fetch, the next at the end: what is wanted now, and what is ordered for later. */
  private urgent: string[] = [];
  private later: string[] = [];
  private loading = 0;
  private bytes = 0;
  private frame = 0;
  /** When a picture last came, or when the first was asked for after a pause; and how often the map gave up waiting. */
  private heardAt = 0;
  private gaveUp = 0;
  /** Raised by `reset`, so that a picture still on its way from before is not kept. */
  private age = 0;

  constructor(private readonly parts: StoreParts<D, T>) {}

  /** Pictures asked for and not here yet. */
  get pending(): number {
    return this.loading + this.urgent.length + this.later.length;
  }

  /** Pictures kept, and the bytes they take. */
  get size(): { pictures: number; bytes: number } {
    let pictures = 0;
    for (const e of this.entries.values()) if (e.kept !== null) pictures++;
    return { pictures, bytes: this.bytes };
  }

  /** The picture if it is here, else null: then it is fetched before everything else. */
  want(address: string): T | null {
    const e = this.entries.get(address);
    if (!e) {
      const added = this.add(address);
      added.used = this.frame;
      added.missed = true;
      this.urgent.push(address);
      this.fetchMore();
      return null;
    }
    e.used = this.frame;
    if (e.kept === null) e.missed = true;
    if (e.state === 'waiting') this.hurry(address);
    else if (e.state === 'failed') this.tryAgain(address, e);
    return e.kept;
  }

  /** The picture if it is here, else null, without asking for it. It counts as used. */
  have(address: string): T | null {
    const e = this.entries.get(address);
    if (!e?.kept) return null;
    e.used = this.frame;
    return e.kept;
  }

  /**
   * How often the map has given up waiting, because nothing came for `SILENT_MS`. Ask at every look at the map: it is
   * found out here, and when the number has risen the map looks different.
   */
  get givenUp(): number {
    if (this.loading === 0 || this.now() - this.heardAt < SILENT_MS) return this.gaveUp;
    this.heardAt = this.now();
    this.gaveUp++;
    for (const e of this.entries.values()) e.late = e.state === 'waiting' || e.state === 'loading';
    return this.gaveUp;
  }

  /**
   * Whether a picture is on its way and nothing has gone wrong so far. Its place on the map is left empty for so
   * long; one that failed to come, or that keeps the map waiting too long, is stood in for by the old drawing.
   */
  comes(address: string): boolean {
    const e = this.entries.get(address);
    if (!e || e.late) return false;
    return (e.state === 'waiting' && e.tries === 0) || (e.state === 'loading' && e.tries === 1);
  }

  /** How far a picture that was missed on the map has risen since it came, 0 to 1. One that was here in time is there at once. */
  risen(address: string): number {
    const e = this.entries.get(address);
    if (!e?.missed || e.kept === null) return 1;
    const share = Math.max(0, (this.now() - e.cameAt) / RISES_MS);
    if (share >= 1) e.missed = false;
    return Math.min(1, share);
  }

  /** Orders pictures for later. The promise is kept when each of them is here or has failed; it never breaks. */
  order(addresses: readonly string[]): Promise<void> {
    const waits: Promise<void>[] = [];
    for (const address of addresses) {
      let e = this.entries.get(address);
      if (e && (e.state === 'ready' || e.state === 'failed')) continue;
      if (!e) {
        e = this.add(address);
        this.later.unshift(address);
      }
      const entry = e;
      waits.push(new Promise((done) => entry.waiting.push(done)));
    }
    this.fetchMore();
    return Promise.all(waits).then(() => undefined);
  }

  /** Call before a frame is painted: what is asked for from now on counts as in use. */
  beginFrame(): void {
    this.frame++;
  }

  /** Call after a frame was painted: drops what was shown longest ago while there is too much, but nothing on the screen. */
  endFrame(): void {
    if (this.bytes <= this.parts.budget) return;
    const old = [...this.entries].filter(([, e]) => e.kept !== null && e.used < this.frame);
    old.sort(([, a], [, b]) => a.used - b.used);
    for (const [address, e] of old) {
      if (this.bytes <= this.parts.budget) break;
      this.drop(address, e);
    }
  }

  /** Drops everything, and forgets what was missing. */
  reset(): void {
    this.age++;
    for (const [address, e] of this.entries) {
      this.drop(address, e);
      this.settle(e);
    }
    this.urgent = [];
    this.later = [];
    this.loading = 0;
  }

  private add(address: string): Entry<T> {
    const e: Entry<T> = {
      state: 'waiting',
      kept: null,
      bytes: 0,
      used: -1,
      tries: 0,
      failedAt: 0,
      late: false,
      missed: false,
      cameAt: 0,
      waiting: [],
    };
    this.entries.set(address, e);
    return e;
  }

  private drop(address: string, e: Entry<T>): void {
    if (e.kept !== null) this.parts.free(e.kept);
    this.bytes -= e.bytes;
    e.kept = null;
    this.entries.delete(address);
  }

  private settle(e: Entry<T>): void {
    for (const done of e.waiting) done();
    e.waiting = [];
  }

  /** Moves a picture that was ordered for later to the front. */
  private hurry(address: string): void {
    const i = this.later.indexOf(address);
    if (i < 0) return;
    this.later.splice(i, 1);
    this.urgent.push(address);
  }

  private tryAgain(address: string, e: Entry<T>): void {
    if (e.tries >= TRIES_MAX || this.now() - e.failedAt < RETRY_MS) return;
    e.state = 'waiting';
    this.urgent.push(address);
    this.fetchMore();
  }

  private now(): number {
    return this.parts.now ? this.parts.now() : performance.now();
  }

  private fetchMore(): void {
    while (this.loading < AT_ONCE) {
      const address = this.urgent.pop() ?? this.nextLater();
      if (address === undefined) return;
      const e = this.entries.get(address);
      if (e?.state === 'waiting') void this.fetchOne(address, e);
    }
  }

  /** The next picture that was ordered for later. When the store is nearly full, the orders are let go instead. */
  private nextLater(): string | undefined {
    if (this.bytes < this.parts.budget * LATER_SHARE) return this.later.pop();
    for (const address of this.later) {
      const e = this.entries.get(address);
      if (e?.state !== 'waiting') continue;
      this.entries.delete(address);
      this.settle(e);
    }
    this.later = [];
    return undefined;
  }

  private async fetchOne(address: string, e: Entry<T>): Promise<void> {
    const age = this.age;
    e.state = 'loading';
    e.tries++;
    if (this.loading++ === 0) this.heardAt = this.now();
    let picture: D | null = null;
    try {
      picture = await this.parts.load(address);
      if (age === this.age) this.keep(address, e, picture);
    } catch (error) {
      e.state = 'failed';
      e.failedAt = this.now();
      if (error instanceof NoPicture) e.tries = TRIES_MAX;
    }
    picture?.close();
    // A store that was emptied meanwhile has forgotten this picture and counts afresh.
    if (age !== this.age) return;
    this.loading--;
    this.settle(e);
    this.fetchMore();
  }

  private keep(address: string, e: Entry<T>, picture: D): void {
    const bytes = Math.round(picture.width * picture.height * BYTES_PER_PIXEL);
    e.kept = this.parts.make(picture, address);
    e.bytes = bytes;
    e.state = 'ready';
    e.cameAt = this.now();
    this.heardAt = e.cameAt;
    // One that was only ordered counts as used now, or the next frame would drop it again.
    if (e.used < 0) e.used = this.frame;
    this.bytes += bytes;
    this.parts.arrived?.();
  }
}

/** Fetches and decodes a picture that is shipped with the game. */
export async function loadPicture(address: string): Promise<ImageBitmap> {
  const file = await bring(`art/b/${address}`);
  if (!file) throw new NoPicture(address);
  // Said outright, because browsers differ in what they do unasked: colours already thinned by the alpha.
  return createImageBitmap(file, { premultiplyAlpha: 'premultiply' });
}
