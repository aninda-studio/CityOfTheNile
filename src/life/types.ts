// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the living town (src/life/) tells the rest of the program: who is in sight, how each of them
// stands and moves at this moment, what the weather is, and who somebody is when the player taps them.
// This file is the contract between the lives and the scene that draws them (docs/design/notes/
// living-town.md, Contracts 3 and 4). Nothing here draws, and nothing here changes the state of the game.
import type { SetName } from '../art/live-types';
import type { GameState, SimContext } from '../core/types';
import type { Why } from './whys';

export type { SetName } from '../art/live-types';

/** The part of the map in sight, in tiles, and the size of a tile on the screen in device pixels. */
export interface LifeView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  tile: number;
}

/** One act of a body, looked up by its name once (ids.ts). See `ActEntry` in src/art/live-types.ts. */
export interface ActRef {
  readonly name: string;
  readonly at: number;
  readonly moments: number;
  readonly stride: number;
  readonly ms: number;
  readonly once: boolean;
}

/** One body, load or tool, looked up by its name once (ids.ts). */
export interface BodyRef {
  readonly set: SetName;
  readonly name: string;
  /** Its running number among all bodies of all sets, for sorting. */
  readonly slot: number;
  readonly rig: string;
  readonly bones: number;
  readonly acts: Readonly<Record<string, ActRef>>;
  /** Length, breadth and height in tiles, at size 1. */
  readonly box: readonly [number, number, number];
  /** Boats: where the crew has its places. */
  readonly seats?: readonly Seat[];
}

/** A place on a deck, in tiles seen from the middle of a boat at its water line, at size 1. */
export interface Seat {
  /**
   * What its man does there: `row`, `paddle`, `paddle-left`, `steer`, `steer-left`, `helm`, `helms`, `look`, `pole`,
   * `haul`, `fish`, `roof`; where one sits (`deck`) or lies (`lie`, `cabin`) and where a load has its place (`cargo`); and
   * the `corner` and `door` of the deck house, past which the ways over the deck go.
   */
  readonly role: string;
  /** Before the middle, to the right of it, and how high the deck is there. */
  readonly ahead: number;
  readonly side: number;
  readonly height: number;
  /** How far he is turned against the bow, in radians: those who row look back over the stern. */
  readonly turn: number;
  /** For whoever lies there: how steeply the deck rises to the bow, in radians. */
  readonly rise: number;
}

/**
 * Somebody in sight: all that the scene needs in order to draw them. The scene draws a figure whose feet
 * stand at (x, y) and are `z` above the ground (a bird on the wing, a man on a roof).
 */
export interface Figure {
  body: BodyRef;
  /** What it bears and what it works with. */
  load: BodyRef | null;
  tool: BodyRef | null;
  x: number;
  y: number;
  z: number;
  /** The way it faces, radians: 0 east, turning towards the south. */
  heading: number;
  /** Nose up, and right side down, radians: a boat on the waves, a bird in a turn. */
  pitch: number;
  roll: number;
  /** Its own size: 1 is the model's. */
  size: number;
  /** What it does now, and the point in that act's cycle, 0 to 1. */
  act: ActRef;
  phase: number;
  /** What it did before, and how much of that is still seen: 1 at the change, 0 a third of a second later. */
  from: ActRef;
  fromPhase: number;
  mix: number;
  /**
   * Its four colours, 0xrrggbb. People: skin, hair, cloth, trim. Beasts: coat, second colour, horn or beak,
   * and one that each body uses in its own way.
   */
  colours: [number, number, number, number];
  /** How much of the coat is patched with the second colour (0 to 1), and which patches these are. */
  pied: number;
  seed: number;
  /** The mirror image of its model: it lies on the other hip, and lays its head to the other flank. */
  mirrored: boolean;
  /** How deep it stands or lies in water, in tiles: what is below the surface is dimly seen, or not at all. */
  sunk: number;
  /** Up to which height the grain, flax or stubble it stands in hides it, in tiles; 0 beside the fields. */
  corn: number;
  /** For a tap and for the card. 0 when it is nobody in particular. */
  who: number;
}

/** Marks that the living leave for a moment on water and ground. */
export type TraceKind = 'ring' | 'wake' | 'splash' | 'dust' | 'print';

export interface Trace {
  kind: TraceKind;
  x: number;
  y: number;
  /** Radius in tiles when it is at its largest. */
  size: number;
  heading: number;
  /** 0 when it has just come, 1 when it is gone; below 0 it is still to come. */
  age: number;
  strength: number;
  /** Of what a boat leaves behind. */
  wake?: Wake;
}

/** A piece of a wake: the water that the bow of a boat has parted at one moment. */
export interface Wake {
  /** Seconds since then. */
  seconds: number;
  /** Tiles a second at which she went through the water, and how long she is along that way. */
  through: number;
  length: number;
  /** Tiles that she takes up across that way: more than her own breadth if she is held aslant in the stream. */
  breadth: number;
  /** Tiles of water to the left and to the right of her way. */
  left: number;
  right: number;
}

/** The weather, the same for everything that moves. */
export interface Weather {
  /** Wind: 0 still, 1 a fresh breeze, 1.6 a gale, gusts included; and the direction it blows towards, radians. */
  wind: number;
  heading: number;
  /** Felt warmth: -1 a cold winter morning, 0 mild, 1 the hottest day. */
  heat: number;
  /** 0 to 1 each. */
  dust: number;
  mist: number;
  rain: number;
  cloud: number;
}

/** A piece of text for the player: a key of the text tables and what goes into its gaps. */
export interface Words {
  key: string;
  args?: Readonly<Record<string, string | number>>;
}

/** Who somebody is, for the card that opens when the player taps them. */
export interface BeingCard {
  who: number;
  set: SetName;
  /** What it is: `ox`, `ibis`. By this word the interface finds what is known of such a one, and from which works. */
  kind: string;
  /** "Cow", "Night heron". */
  title: Words;
  /** Whose it is, with whom it lives, its age, what is particular about it: one short sentence each (telling.ts). */
  lines: readonly Words[];
  /**
   * What it is about, from the closed list of whys.ts, and at what one sees it: the name of an act, or `going` while
   * it is on its way to somewhere else. The interface puts the two into a sentence (src/ui/game/being-words.ts).
   */
  why: Why;
  act: string;
  /**
   * Where it works, if that is in a building: the names under which words for the work there may stand, the narrowest
   * first (`namesOfWork` in handwork.ts). The same movement may be other work there.
   */
  at?: readonly string[];
}

/** From where the town is heard: over the middle of the picture, so high, and how far the picture reaches to each side; in tiles. */
export interface Ear {
  x: number;
  y: number;
  high: number;
  halfW: number;
  halfH: number;
}

/** One call of one animal, to be heard now (voices.ts). */
export interface Call {
  /** The recording and which of its calls: `CALLS[voice][nth]` in src/audio/calls.json. */
  voice: string;
  nth: number;
  /** How much higher than it was recorded; 1 as it was. */
  pitch: number;
  /** How loud it arrives, in decibels as out of doors, and from how many metres away. */
  heard: number;
  far: number;
  /** From the left (-1), from below (0) or from the right (1). */
  aside: number;
  /** Who calls, or 0 for the frogs, toads and crickets that nobody sees. */
  who: number;
}

/** How many figures there may be: what the player chose, or what this device can draw. */
export type Crowd = 'all' | 'fewer' | 'few' | 'none';

export interface Life {
  /**
   * Lets everybody live on. `seconds` is the town's own time that has passed: real time, faster at higher
   * speeds, 0 while the game is paused. Then `figures` and `traces` hold who and what is in sight.
   */
  update(state: GameState, ctx: SimContext, view: LifeView, seconds: number): void;
  /** Who is in sight now, in no particular order. The list and its items are used again next time: do not keep them. */
  readonly figures: readonly Figure[];
  readonly count: number;
  readonly traces: readonly Trace[];
  readonly traceCount: number;
  readonly weather: Weather;
  crowd: Crowd;
  /**
   * Whether there are bodies to draw a set with; asked anew at every `update`. The bodies of the beasts may arrive after
   * those of the people, or never. Whoever cannot be drawn lives on but is not in sight: nobody is tapped, described or
   * heard who is not seen. Everybody can be drawn as long as nothing is said.
   */
  drawable: (set: SetName) => boolean;
  /** The one nearest to a point of the picture (a height is seen 0.78 of its measure further up), within `reach` tiles; 0 for nobody. */
  at(x: number, y: number, reach: number): number;
  /** Where somebody is now, for a mark that goes with them; null when they are gone. */
  where(who: number): { x: number; y: number; z: number } | null;
  describe(who: number): BeingCard | null;
  /**
   * Who is heard in the next `seconds` of real time, for an ear at a place. Call it after every `update` while the
   * town goes on and is listened to. The list is used again next time: do not keep it.
   */
  hear(seconds: number, ear: Ear): readonly Call[];
  /** How much each quarter of a tile is trodden, 0 to 255, four by four to a tile; `rev` rises when it has changed enough to be painted anew. */
  readonly footfall: { cells: Uint8Array; rev: number };
  /** Forgets everybody: another game is shown. */
  reset(): void;
}
