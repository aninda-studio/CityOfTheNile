// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bodies, loads, tools and their acts by name, looked up once in the list that the workshop writes
// (src/art/live.json), and the coats they may wear (src/art/live-coats.json). Lives can be written before
// every body is finished: an act that is missing falls back to `stand`, a missing body to nobody.
import type { ActEntry, LiveList, SeatEntry, SetName } from '../art/live-types';
import { drawn } from './scatter';
import type { ActRef, BodyRef, Seat } from './types';

const LISTS = import.meta.glob<unknown>('../art/live*.json', { eager: true, import: 'default' });

const SETS: readonly SetName[] = ['people', 'beasts', 'boats', 'things'];
const EMPTY: LiveList = { v: 2, sets: {} };

/** The list the game is shipped with; an empty one as long as there is none. */
export function shippedList(): LiveList {
  const list = LISTS['../art/live.json'] as LiveList | undefined;
  return list?.v === 2 ? list : EMPTY;
}

/** Skeletons whose bones lie like those of another (art/blender/live/builds.py): the old hold and bear what grown people do. */
const LIKE: Readonly<Record<string, string>> = { old: 'adult' };

/** Whether what was made for one skeleton lies right in the hands and on the back of another. */
export const sharesThings = (made: string, bearer: string): boolean =>
  made === bearer || LIKE[bearer] === made;

/** What one of a kind may look like. */
export interface Coat {
  readonly name: string;
  /** Skin, hair, cloth, trim; or coat, second colour, horn or beak, and the fourth. */
  readonly colours: readonly [number, number, number, number];
  /** How much of it is patched with the second colour. */
  readonly pied: number;
  /** How common it is among the coats of its kind. */
  readonly share: number;
  /** Missions 1 to 8 that have it; empty for all. */
  readonly missions: readonly number[];
}

/** The coats by body. */
export type CoatList = Readonly<Record<string, readonly Coat[]>>;

function colourOf(value: unknown): number {
  if (typeof value === 'number') return value;
  const n = typeof value === 'string' ? Number.parseInt(value.replace('#', ''), 16) : Number.NaN;
  return Number.isFinite(n) ? n : 0x8a7a66;
}

/**
 * Reads a list of coats as the workshop writes it (art/blender/live/store.py): `{ "v": 1, "kinds": { "cow":
 * [{ "name", "colours": ["#…", …], "pied", "common", "missions" }, …] } }`. What is missing is taken as plain.
 */
export function readCoats(raw: unknown): CoatList {
  const out: Record<string, Coat[]> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [body, list] of Object.entries((raw as { kinds?: object }).kinds ?? raw)) {
    if (!Array.isArray(list)) continue;
    out[body] = list.map((entry: Partial<Record<keyof Coat | 'common', unknown>>): Coat => {
      const c = Array.isArray(entry.colours) ? entry.colours : [];
      const first = colourOf(c[0]);
      return {
        name: String(entry.name ?? ''),
        colours: [first, colourOf(c[1] ?? first), colourOf(c[2] ?? first), colourOf(c[3] ?? first)],
        pied: Number(entry.pied ?? 0),
        share: Number(entry.common ?? entry.share ?? 1),
        missions: Array.isArray(entry.missions) ? entry.missions.map(Number) : [],
      };
    });
  }
  return out;
}

export const shippedCoats = (): CoatList => readCoats(LISTS['../art/live-coats.json']);

/** What is done by somebody who has no body yet: it is never drawn, but time and ways go on. */
export const NO_ACT: ActRef = { name: 'stand', at: 0, moments: 1, stride: 0, ms: 0, once: false };

/** Acts with which a voice goes: each begins with the mouth still shut, and is heard when it opens (voices.ts). */
export const CALLING: ReadonlySet<string> = new Set(['call', 'howl']);
/** Movements that begin with the hands still empty, and take something up in the midst of it (loads.ts). */
export const TAKES_UP: ReadonlySet<string> = new Set(['lift', 'fill']);

/** What is seen instead of an act that has not been made for a body yet; at the end of every row comes `stand`. */
const INSTEAD: Readonly<Record<string, string>> = {
  chew: 'lie',
  sleep: 'lie',
  lie: 'squat',
  squat: 'sit',
  sit: 'stand',
  lean: 'stand',
  play: 'squat',
  spin: 'sit',
  grind: 'sit',
  sieve: 'sit',
  browse: 'graze',
  // A goat up on its hind legs at a bush.
  reach: 'browse',
  // Dogs, cats and their wild cousins, and what lies in the sun by the river.
  crouch: 'lie',
  curl: 'lie',
  gape: 'lie',
  listen: 'alert',
  sniff: 'graze',
  dig: 'sniff',
  pounce: 'dig',
  howl: 'call',
  call: 'alert',
  creep: 'walk',
  // A step or two on with the head still down.
  forage: 'walk',
  // Birds that find something, and apes with something in the hand.
  eat: 'feed',
  feed: 'peck',
  peck: 'graze',
  probe: 'peck',
  sweep: 'probe',
  root: 'graze',
  scoop: 'drink',
  soar: 'glide',
  dive: 'glide',
  glide: 'fly',
  land: 'glide',
  hover: 'fly',
  rise: 'fly',
  dabble: 'float',
  doze: 'float',
  yawn: 'float',
  under: 'float',
  float: 'stand',
  wade: 'walk',
  stroll: 'walk',
  hands: 'head',
  shoulder: 'head',
  head: 'walk',
};

const actRef = (name: string, [at, moments, stride, ms, once]: ActEntry): ActRef => ({
  name,
  at,
  moments,
  stride,
  ms,
  once: once === 1,
});

const seatOf = ([role, ahead, side, height, turn, rise = 0]: SeatEntry): Seat => ({
  role,
  ahead,
  side,
  height,
  turn: (turn * Math.PI) / 180,
  rise: (rise * Math.PI) / 180,
});

/**
 * The skeletons on which masts and sails hang begin with this word: they are loads, and a boat with any skeleton may
 * bear them.
 */
const RIGGING = 'rigging';

export class Ids {
  /** All bodies, loads and tools; `slot` is the place in this list. */
  readonly all: BodyRef[] = [];
  private readonly named = new Map<string, BodyRef>();
  /** Bodies by the first part of their name: `ibis` has `ibis` and `ibis-wing`. */
  private readonly family = new Map<string, BodyRef[]>();
  private readonly coats: CoatList;

  constructor(list: LiveList = shippedList(), coats: CoatList = shippedCoats()) {
    this.coats = coats;
    for (const set of SETS) {
      const entry = list.sets[set];
      if (!entry) continue;
      for (const [name, model] of Object.entries(entry.models)) {
        const rig = entry.rigs[model.rig];
        const acts: Record<string, ActRef> = {};
        for (const [act, at] of Object.entries(rig?.acts ?? {})) acts[act] = actRef(act, at);
        const { box, seats } = model;
        this.add({
          set,
          name,
          slot: this.all.length,
          rig: model.rig,
          bones: rig?.bones.length ?? 0,
          acts,
          box,
          ...(seats ? { seats: seats.map(seatOf) } : {}),
        });
      }
    }
  }

  private add(body: BodyRef): void {
    this.all.push(body);
    this.named.set(body.name, body);
    for (let at = body.name.length; at > 0; at = body.name.lastIndexOf('-', at - 1)) {
      const root = body.name.slice(0, at);
      const list = this.family.get(root) ?? [];
      list.push(body);
      this.family.set(root, list);
    }
  }

  /** Whether there is any body for this name. */
  has(name: string): boolean {
    return this.family.has(name);
  }

  /**
   * The body of that name, if it has the act, else one of its family that has it; else the first of them; null for
   * nobody. The name itself comes first, or the boat of one age would turn into that of a later one.
   */
  bodyOf(name: string, act: string): BodyRef | null {
    const list = this.family.get(name);
    if (!list) return null;
    const own = this.named.get(name);
    if (own?.acts[act]) return own;
    for (const body of list) if (body.acts[act]) return body;
    return own ?? list[0] ?? null;
  }

  /** Whether some body of that name can do an act. */
  able(name: string, act: string): boolean {
    return this.family.get(name)?.some((body) => body.acts[act] !== undefined) ?? false;
  }

  /** The act of a body; the next best when it has not been made, and whatever there is when nothing fits. */
  actOf(body: BodyRef | null, act: string): ActRef {
    if (!body) return NO_ACT;
    for (let name: string | undefined = act; name; name = INSTEAD[name])
      if (body.acts[name]) return body.acts[name];
    return body.acts.stand ?? Object.values(body.acts)[0] ?? NO_ACT;
  }

  /**
   * A load or tool for a bearer with this skeleton: `basket`, or the `basket-…` made for a child. The mast and the sail
   * of a boat (`ship-sail`) are such loads too.
   */
  thingFor(name: string, bearer: BodyRef | null): BodyRef | null {
    if (!bearer) return null;
    const afloat = bearer.set === 'boats';
    const fits = ({ rig }: BodyRef): boolean =>
      afloat ? rig.startsWith(RIGGING) : sharesThings(rig, bearer.rig);
    const own = this.named.get(name);
    if (own && fits(own)) return own;
    for (const thing of this.family.get(name) ?? []) if (fits(thing)) return thing;
    return null;
  }

  /** The coat that a number between 0 and 1 draws among those of a kind in a mission; null when none is listed. */
  coatOf(name: string, mission: number, draw: number): Coat | null {
    const list = this.coats[name];
    if (!list) return null;
    return drawn(
      list.filter((c) => c.missions.length === 0 || c.missions.includes(mission)),
      draw,
    );
  }
}
