// SPDX-License-Identifier: GPL-3.0-or-later
//
// The self-test (`?selftest=1`). It plays two game years of the development mission inside the real app
// with a small script of its own, draws a frame every thirty days through the app's own renderer,
// saves, loads and compares, looks for numbers that have gone wrong, waits until the loaded game is on
// the screen, and writes one console line that the Android emulator test waits for:
//
//   NILE_SELFTEST PASS {"people":64,"days":730,"frames":24,"ms":2150}
//   NILE_SELFTEST FAIL {"people":0,"days":212,"frames":7,"ms":900,"reason":"..."}
import type { BuildingId, GameState, MissionDef, SimContext } from '../core';
import { cardView, checkPaint, checkPlacement, floodHeights, serialize, tileView } from '../core';
import type { SaveSlot, Session } from './contract';
import { fastForward, lastProblem } from './session';

export interface SelfTestReport {
  pass: boolean;
  people: number;
  /** Game days played. */
  days: number;
  /** Frames drawn. */
  frames: number;
  /** Real milliseconds the whole test took. */
  ms: number;
  /** On failure: what went wrong, in a sentence. */
  reason?: string;
}

/** How much of the present game the map shows: nothing yet, all but some pictures that are still on their way, or all. */
export type MapShows = 'nothing' | 'partly' | 'whole';

const DAYS = 2 * 365;
const FRAME_EVERY = 30;
/** So long the two years may take; a phone too slow for that fails with a reason instead of hanging. */
const TIME_LIMIT_MS = 40_000;
/**
 * So long the map may take to show the new game: before its first picture the graphics chip has to learn how to paint,
 * and the old renderer of the Android emulator needs half a minute for that.
 */
const FIRST_MAP_LIMIT_MS = 60_000;
/** And so long to show the game that has been loaded, with all its pictures. */
const MAP_LIMIT_MS = 10_000;
/** How far from the town centre, in tiles, the script looks for room. */
const SEARCH_RADIUS = 14;
/** How often the script tries again to place something it found no room for, and how often at most. */
const RETRY_DAYS = 10;
const TRIES_MAX = 5;
/** Ground a flood of this height covers is watered in an ordinary year: where the fields go. */
const FIELD_FLOOD_CUBITS = 14;
/** How long to wait for an animation frame that may never come. */
const HIDDEN_PAGE_WAIT_MS = 100;
/** Rounding may leave a hair's breadth below nought; anything more is a fault. */
const BELOW_ZERO = -1e-6;

/** What the script builds and when (in days since it began). Homes, a food source, fields, a granary. */
const BUILD_PLAN: readonly { day: number; b: BuildingId; n: number }[] = [
  { day: 0, b: 'house', n: 4 },
  { day: 0, b: 'fishery', n: 1 },
  { day: 0, b: 'granary', n: 1 },
  { day: 60, b: 'house', n: 2 },
  { day: 60, b: 'fishery', n: 1 },
  { day: 150, b: 'house', n: 2 },
  { day: 365, b: 'house', n: 2 },
  { day: 365, b: 'granary', n: 1 },
];
const FIELD_PLAN: readonly { day: number; tiles: number }[] = [
  { day: 0, tiles: 60 },
  { day: 365, tiles: 40 },
];

interface Play {
  s: GameState;
  ctx: SimContext;
}

function clock(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Lets the browser show the frame just drawn. A hidden page gets no animation frames, so the wait
 * also ends by itself after a moment.
 */
function breathe(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') {
      setTimeout(resolve, 0);
      return;
    }
    const timer = setTimeout(resolve, HIDDEN_PAGE_WAIT_MS);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * The mission the test plays: the development mission, by its id. It is a fixture made for this (a
 * plain valley with everything allowed, hidden from players), so the test does not change when the
 * campaign does.
 */
export const SELF_TEST_MISSION = 'dev';

function testMission(session: Session): MissionDef | null {
  return session.content.missions.find((m) => m.id === SELF_TEST_MISSION) ?? null;
}

function play(session: Session): Play {
  const s = session.state();
  const ctx = session.ctx();
  if (!s || !ctx) throw new Error('The game is not running.');
  return { s, ctx };
}

function townCentre(s: GameState): { x: number; y: number } {
  const b = s.buildings.find((x) => x.type === 'townCentre') ?? s.buildings[0];
  return b
    ? { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) }
    : { x: s.map.w >> 1, y: s.map.h >> 1 };
}

// ---------------------------------------------------------------- the script

/**
 * The best spot near the start that `checkPlacement` allows: the nearest, but ground a flood would
 * reach, a workplace far from any store and a home with no water within reach are taken only for
 * want of better.
 */
function findSpot({ s, ctx }: Play, b: BuildingId): { x: number; y: number } | null {
  const centre = townCentre(s);
  let best: { x: number; y: number } | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let y = centre.y - SEARCH_RADIUS; y <= centre.y + SEARCH_RADIUS; y++) {
    for (let x = centre.x - SEARCH_RADIUS; x <= centre.x + SEARCH_RADIUS; x++) {
      let score = Math.abs(x - centre.x) + Math.abs(y - centre.y);
      if (score >= bestScore) continue;
      const check = checkPlacement(s, ctx, b, x, y);
      if (!check.ok) continue;
      if (check.warnings.includes('floodRisk')) score += 1000;
      if (check.warnings.includes('farFromStore')) score += 500;
      if (b === 'house' && !tileView(s, ctx, x, y)?.waterInReach) score += 2000;
      if (score >= bestScore) continue;
      best = { x, y };
      bestScore = score;
    }
  }
  return best;
}

/** Soil near the start that the field tool accepts, ground the ordinary flood waters first. */
function fieldTiles({ s, ctx }: Play, most: number): number[] {
  const centre = townCentre(s);
  const floods = floodHeights(s.map);
  const near: number[] = [];
  for (
    let y = Math.max(0, centre.y - SEARCH_RADIUS);
    y <= Math.min(s.map.h - 1, centre.y + SEARCH_RADIUS);
    y++
  )
    for (
      let x = Math.max(0, centre.x - SEARCH_RADIUS);
      x <= Math.min(s.map.w - 1, centre.x + SEARCH_RADIUS);
      x++
    )
      near.push(y * s.map.w + x);
  const allowed = checkPaint(s, ctx, 'grain', near).tiles;
  const far = (i: number) =>
    Math.abs((i % s.map.w) - centre.x) + Math.abs(Math.floor(i / s.map.w) - centre.y);
  const dry = (i: number) => (floods[i] <= FIELD_FLOOD_CUBITS ? 0 : 1);
  return near
    .filter((_, k) => allowed[k])
    .sort((a, b) => dry(a) - dry(b) || far(a) - far(b) || a - b)
    .slice(0, most);
}

/** The scripted player: call it once a day, before the day is stepped. */
function createScript(session: Session): (day: number) => void {
  const waiting = BUILD_PLAN.flatMap((step) => Array.from({ length: step.n }, () => ({ ...step, tries: 0 })));

  function build(game: Play, day: number): void {
    for (const want of [...waiting]) {
      if (want.day > day) continue;
      const allowed = game.ctx.mission.allowed.buildings.includes(want.b);
      const spot = allowed ? findSpot(game, want.b) : null;
      const done = spot !== null && session.command({ t: 'place', b: want.b, ...spot }).ok;
      want.tries += 1;
      if (done || !allowed || want.tries >= TRIES_MAX) waiting.splice(waiting.indexOf(want), 1);
    }
  }

  function markFields(game: Play, day: number): void {
    if (!game.ctx.mission.allowed.paint.includes('grain')) return;
    for (const step of FIELD_PLAN) {
      if (step.day !== day) continue;
      const tiles = fieldTiles(game, step.tiles);
      if (tiles.length > 0) session.command({ t: 'paint', tool: 'grain', tiles });
    }
  }

  /** A waiting decision card gets the first answer the settlement can pay for. */
  function answerCard({ s, ctx }: Play): void {
    const card = cardView(s, ctx);
    const option = card ? card.options.findIndex((o) => o.possible) : -1;
    if (card && option >= 0) session.command({ t: 'card', uid: card.uid, option });
  }

  return (day) => {
    const game = play(session);
    answerCard(game);
    // A tutorial step that only wants to be read is passed; the others pass as the script builds.
    if (game.s.tutorial >= 0) session.command({ t: 'tutorialNext' });
    if (day % RETRY_DAYS === 0) build(game, day);
    markFields(game, day);
  };
}

// ---------------------------------------------------------------- the checks

/** The first number in the saved part of the game that is not a number at all, as a path; or null. */
function brokenNumber(value: unknown, path: string, depth = 0): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : path;
  if (typeof value !== 'object' || value === null || ArrayBuffer.isView(value) || depth > 8) return null;
  for (const [key, inner] of Object.entries(value)) {
    const found = brokenNumber(inner, `${path}.${key}`, depth + 1);
    if (found) return found;
  }
  return null;
}

/** The first count that has fallen below nought, by name; or null. */
function negativeCount(s: GameState): string | null {
  const counts: [string, number][] = [
    ['people', s.people],
    ['homeless', s.homeless],
    ['hunger', s.hunger],
    ['labour.workers', s.labour.workers],
    ['labour.free', s.labour.free],
    ["ma'at", s.maat.value],
    ...Object.entries(s.stock).map(([good, n]): [string, number] => [`stock.${good}`, n]),
    ...Object.entries(s.capacity).map(([kind, n]): [string, number] => [`capacity.${kind}`, n]),
  ];
  for (const b of s.buildings) {
    counts.push(
      [`building ${b.id} hp`, b.hp],
      [`building ${b.id} staff`, b.staff],
      [`building ${b.id} built`, b.built],
    );
    if (b.people !== undefined) counts.push([`building ${b.id} people`, b.people]);
  }
  return counts.find(([, n]) => n < BELOW_ZERO)?.[0] ?? null;
}

/** What is wrong with the state, in a sentence; or null if nothing is. */
function faultIn(s: GameState): string | null {
  // The map's layers are whole numbers by construction; everything else is walked.
  const broken = brokenNumber({ ...s, map: null }, 'state');
  if (broken) return `A value is not a number: ${broken} on day ${s.day}.`;
  const negative = negativeCount(s);
  if (negative) return `A count is below nought: ${negative} on day ${s.day}.`;
  if (s.maat.value > 100) return `Ma'at is above 100 on day ${s.day}.`;
  return null;
}

/**
 * Where the test saves: a named place, which takes a game in any state (the automatic save refuses
 * a mission that has ended).
 */
const TEST_SLOT: SaveSlot = 'slot1';

/** Saves, loads and compares. Returns what went wrong, or null. */
function saveAndLoadFault(session: Session): string | null {
  const before = serialize(play(session).s);
  if (!session.save(TEST_SLOT))
    return `The game could not be saved (${lastProblem(session)?.why ?? 'unknown'}).`;
  if (!session.load(TEST_SLOT)) {
    const problem = lastProblem(session);
    return `The saved game could not be loaded (${problem?.message ?? problem?.why ?? 'unknown'}).`;
  }
  return serialize(play(session).s) === before
    ? null
    : 'The loaded game differs from the one that was saved.';
}

// ---------------------------------------------------------------- the run

interface Tally {
  days: number;
  frames: number;
}

/** Waits for the map: until it shows the game at all, or the whole of it. Returns whether it does in time. */
async function mapComes(shows: () => MapShows, wanted: MapShows, most: number): Promise<boolean> {
  const from = clock();
  for (;;) {
    const now = shows();
    if (now === 'whole' || now === wanted) return true;
    // Pictures that are slow to come are no fault, for an old drawing stands in for each; a map that never comes is one.
    if (clock() - from > most) return now === 'partly';
    await breathe();
  }
}

/** Plays the two years. Returns what went wrong, or null. */
async function playThrough(
  session: Session,
  renderFrame: () => void,
  mapShows: () => MapShows,
  tally: Tally,
): Promise<string | null> {
  const mission = testMission(session);
  if (!mission) return `The game has no mission "${SELF_TEST_MISSION}" to play.`;
  session.start(mission.id, 'standard');
  session.setSpeed(0);
  if (!(await mapComes(mapShows, 'partly', FIRST_MAP_LIMIT_MS))) return 'The map does not show the new game.';
  const from = clock();
  const script = createScript(session);
  for (let day = 0; day < DAYS; day++) {
    script(day);
    if (fastForward(session, 1) !== 1) return `The mission was lost on day ${play(session).s.day}.`;
    tally.days += 1;
    if ((day + 1) % FRAME_EVERY !== 0) continue;
    const fault = faultIn(play(session).s);
    if (fault) return fault;
    renderFrame();
    tally.frames += 1;
    await breathe();
    if (clock() - from > TIME_LIMIT_MS)
      return `Too slow: ${tally.days} days took ${Math.round(clock() - from)} ms.`;
  }
  const fault = faultIn(play(session).s) ?? saveAndLoadFault(session);
  session.setSpeed(0);
  if (fault) return fault;
  // A loaded game lies under a veil until its pictures are there. Whoever looks at the screen after the verdict has to
  // see the game and not the veil.
  return (await mapComes(mapShows, 'whole', MAP_LIMIT_MS)) ? null : 'The map does not show the loaded game.';
}

/**
 * Runs the self-test on the given session and writes its one line to the console. `renderFrame`
 * draws the map as the play screen does; `mapShows` says how much of the game is on the screen. It saves
 * into the first named place, so the app should give it a session whose saves the player will not miss.
 */
export async function runSelfTest(
  session: Session,
  renderFrame: () => void,
  mapShows: () => MapShows = () => 'whole',
): Promise<SelfTestReport> {
  const t0 = clock();
  const tally: Tally = { days: 0, frames: 0 };
  let reason: string | null;
  try {
    reason = await playThrough(session, renderFrame, mapShows, tally);
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }
  const report: SelfTestReport = {
    pass: reason === null,
    people: Math.floor(session.state()?.people ?? 0),
    days: tally.days,
    frames: tally.frames,
    ms: Math.round(clock() - t0),
  };
  if (reason !== null) report.reason = reason;
  const { pass, ...json } = report;
  console.log(`NILE_SELFTEST ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify(json)}`);
  return report;
}
