// SPDX-License-Identifier: GPL-3.0-or-later
//
// The controller behind "Placing a building" and "Painting" (interface design, section 3). It
// knows what the player has in hand, where the ghost stands, whether it may go there and why not,
// which tiles have been painted so far and what they will cost; it confirms, cancels and undoes.
// It draws nothing: the renderer takes `ghost()`, the placing bar takes `view()`.
import type { Session } from '../app/contract';
import type { BuildingId, GameState, PaintCheck, PaintTool, PlacementCheck, Why } from '../core';
import { checkPaint, checkPlacement, Feature } from '../core';
import type { Ghost } from '../render/types';

/**
 * The flood, in cubits, whose reach is shown faintly while placing: an ordinary good year. The play
 * screen passes it to the renderer as the flood lens level.
 */
export const PLACING_FLOOD_CUBITS = 16;

export type PlacementMode = 'idle' | 'building' | 'paint';

/** Everything the placing bar shows. */
export interface PlacementView {
  mode: PlacementMode;
  /** The building in hand, or null. */
  building: BuildingId | null;
  /** The paint tool in hand, or null. */
  tool: PaintTool | null;
  /** May confirm be pressed now? */
  canConfirm: boolean;
  /** Text key of the reason confirm is off (`why.terrain`), or null if it is on or nothing is marked yet. */
  reason: string | null;
  /** Text key of advice that does not prevent building (`warn.floodRisk`), or null. */
  warning: string | null;
  /** Buildings placed since this one was taken in hand. */
  placed: number;
  /** Painting: tiles that will be painted on confirm. */
  tiles: number;
  /** Painting: tiles marked that cannot be painted. */
  refused: number;
  /** Painting: labour-days the digging will take (dikes and canals). */
  work: number;
  /** Painting: strokes made and not yet confirmed. */
  strokes: number;
  /** Clearing: finished dike and canal tiles among those marked. Above 0, ask before confirming. */
  asks: number;
  /** Painting with one finger is switched off so that one finger moves the map. */
  moveMode: boolean;
  /** Can undo take something back (the last stroke, or the last thing confirmed today)? */
  canUndo: boolean;
}

/** The answer to confirm: the game's verdict, and whether the player must be asked first. */
export interface ConfirmResult {
  ok: boolean;
  why: Why;
  /** True if nothing was done because finished earthworks would be removed: ask, then `confirm(true)`. */
  ask: boolean;
}

export interface PlacementController {
  view(): PlacementView;
  /** What the renderer should draw, or null. Cheap to call every frame. */
  ghost(): Ghost | null;
  /** True when a one-finger drag on the map should paint. */
  paintsWithOneFinger(): boolean;
  /** Called when the view or the ghost changes through the controller (not when a day passes). */
  subscribe(listener: () => void): () => void;

  /** Takes a building in hand. The ghost stands where `aim` last pointed. */
  pickBuilding(b: BuildingId): void;
  /** Takes a paint tool in hand. */
  pickPaint(tool: PaintTool): void;
  /**
   * Points the ghost at a tile: the building stands centred on it. The play screen calls it with
   * the tile at the middle of the map whenever the camera moves, and after a tap has sent the map
   * to a spot.
   */
  aim(tx: number, ty: number): void;

  /** A paint stroke: the finger comes down on a tile, moves over others, lifts. */
  strokeStart(tx: number, ty: number): void;
  strokeTo(tx: number, ty: number): void;
  strokeEnd(): void;
  /** A second finger arrived: the stroke in progress is dropped whole. */
  strokeCancel(): void;
  setMoveMode(on: boolean): void;

  /**
   * Places the building or paints the marked tiles. The same thing stays in hand for another.
   * `sure` says the player has agreed to remove finished dikes and canals.
   */
  confirm(sure?: boolean): ConfirmResult;
  /** Puts down what is in hand and forgets the marked tiles. */
  cancel(): void;
  /** Takes back the last stroke; with none left, the last placement or painting confirmed today. */
  undo(): boolean;
  /** Stops listening to the session. */
  destroy(): void;
}

const IDLE_VIEW: PlacementView = {
  mode: 'idle',
  building: null,
  tool: null,
  canConfirm: false,
  reason: null,
  warning: null,
  placed: 0,
  tiles: 0,
  refused: 0,
  work: 0,
  strokes: 0,
  asks: 0,
  moveMode: false,
  canUndo: false,
};

/**
 * The tiles on a line from one tile to another, the start left out and the end included, each
 * sharing an edge with the one before: a fast finger must not leave gaps in a road or a dike, and
 * tiles that touch only at a corner would be gaps.
 */
export function lineOfTiles(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x1 > x0 ? 1 : -1;
  const sy = y1 > y0 ? 1 : -1;
  let x = x0;
  let y = y0;
  let err = dx - dy;
  while (x !== x1 || y !== y1) {
    // One step along whichever axis is further behind; never both at once.
    if (y === y1 || (x !== x1 && err * 2 > -dy)) {
      err -= dy;
      x += sx;
    } else {
      err += dx;
      y += sy;
    }
    out.push({ x, y });
  }
  return out;
}

export function createPlacement(session: Session): PlacementController {
  const listeners = new Set<() => void>();
  let building: BuildingId | null = null;
  let tool: PaintTool | null = null;
  let aimed = { x: 0, y: 0 };
  let placed = 0;
  let moveMode = false;
  /** Finished strokes, each the tiles it added; and the stroke under the finger, if any. */
  let strokes: number[][] = [];
  let stroke: number[] | null = null;
  let last = { x: 0, y: 0 };
  const marked = new Set<number>();
  /** The game the marks belong to: another game's tile numbers mean nothing. */
  let markedFor: GameState | null = null;
  /** Checks are worked out once for each state of the game and of the hand. */
  let version = 0;
  let cacheKey = '';
  let cachedPlace: PlacementCheck | null = null;
  let cachedPaint: { tiles: number[]; check: PaintCheck } | null = null;

  function changed(): void {
    version += 1;
    for (const listener of [...listeners]) listener();
  }

  function clearMarks(): void {
    strokes = [];
    stroke = null;
    marked.clear();
  }

  function putDown(): void {
    building = null;
    tool = null;
    placed = 0;
    moveMode = false;
    clearMarks();
  }

  /** Brings the cached checks up to date; they go stale when a day passes or the hand changes. */
  function refresh(): void {
    const s = session.state();
    const ctx = session.ctx();
    const key = `${session.rev()}/${version}`;
    if (key === cacheKey) return;
    cacheKey = key;
    cachedPlace = null;
    cachedPaint = null;
    if (!s || !ctx) return;
    if (building) cachedPlace = checkPlacement(s, ctx, building, origin().x, origin().y);
    if (tool) {
      const tiles = [...strokes.flat(), ...(stroke ?? [])];
      cachedPaint = { tiles, check: checkPaint(s, ctx, tool, tiles) };
    }
  }

  /** The north-west tile of the footprint when the building is centred on the aimed tile. */
  function origin(): { x: number; y: number } {
    const def = building ? session.content.buildings[building] : undefined;
    if (!def) return aimed;
    return { x: aimed.x - Math.floor((def.w - 1) / 2), y: aimed.y - Math.floor((def.h - 1) / 2) };
  }

  function ghost(): Ghost | null {
    refresh();
    if (building && cachedPlace) return { kind: 'building', b: building, ...origin(), check: cachedPlace };
    if (tool && cachedPaint && cachedPaint.tiles.length > 0)
      return { kind: 'paint', tool, tiles: cachedPaint.tiles, ok: cachedPaint.check.tiles };
    return null;
  }

  /** Finished dikes and canals among the tiles the clearing tool has marked. */
  function earthworksMarked(s: GameState, tiles: readonly number[]): number {
    if (tool !== 'erase') return 0;
    let n = 0;
    for (const i of tiles)
      if (s.map.feature[i] === Feature.Dike || s.map.feature[i] === Feature.Canal) n += 1;
    return n;
  }

  function buildingView(check: PlacementCheck): PlacementView {
    return {
      ...IDLE_VIEW,
      mode: 'building',
      building,
      canConfirm: check.ok,
      reason: check.ok ? null : `why.${check.why}`,
      warning: check.warnings.length > 0 ? `warn.${check.warnings[0]}` : null,
      placed,
      canUndo: session.canUndo(),
    };
  }

  function paintView(s: GameState, paint: { tiles: number[]; check: PaintCheck }): PlacementView {
    const { tiles, check } = paint;
    const nothing = tiles.length > 0 && check.count === 0;
    return {
      ...IDLE_VIEW,
      mode: 'paint',
      tool,
      canConfirm: check.count > 0,
      // With every marked tile refused, the game's own verdict gives the reason for the first.
      reason: nothing && tool ? `why.${session.check({ t: 'paint', tool, tiles }).why}` : null,
      tiles: check.count,
      refused: new Set(tiles).size - check.count,
      work: check.work,
      strokes: strokes.length,
      asks: earthworksMarked(s, tiles),
      moveMode,
      canUndo: strokes.length > 0 || session.canUndo(),
    };
  }

  function view(): PlacementView {
    refresh();
    const s = session.state();
    if (s && building && cachedPlace) return buildingView(cachedPlace);
    if (s && tool && cachedPaint) return paintView(s, cachedPaint);
    return IDLE_VIEW;
  }

  function addTile(s: GameState, x: number, y: number): void {
    if (!stroke || x < 0 || y < 0 || x >= s.map.w || y >= s.map.h) return;
    const i = y * s.map.w + x;
    if (marked.has(i)) return;
    marked.add(i);
    stroke.push(i);
  }

  function strokeStart(tx: number, ty: number): void {
    const s = session.state();
    if (!s || !tool) return;
    if (stroke) dropStroke();
    markedFor = s;
    stroke = [];
    last = { x: Math.floor(tx), y: Math.floor(ty) };
    addTile(s, last.x, last.y);
    changed();
  }

  function strokeTo(tx: number, ty: number): void {
    const s = session.state();
    if (!s || !stroke) return;
    const to = { x: Math.floor(tx), y: Math.floor(ty) };
    if (to.x === last.x && to.y === last.y) return;
    const before = stroke.length;
    for (const p of lineOfTiles(last.x, last.y, to.x, to.y)) addTile(s, p.x, p.y);
    last = to;
    if (stroke.length !== before) changed();
  }

  function strokeEnd(): void {
    if (!stroke) return;
    if (stroke.length > 0) strokes.push(stroke);
    stroke = null;
    changed();
  }

  function dropStroke(): void {
    for (const i of stroke ?? []) marked.delete(i);
    stroke = null;
  }

  function strokeCancel(): void {
    if (!stroke) return;
    dropStroke();
    changed();
  }

  function confirmBuilding(b: BuildingId): ConfirmResult {
    const verdict = session.command({ t: 'place', b, ...origin() });
    if (verdict.ok) placed += 1;
    changed();
    return { ...verdict, ask: false };
  }

  function confirmPaint(s: GameState, paintTool: PaintTool, sure: boolean): ConfirmResult {
    if (stroke) strokeEnd();
    const tiles = strokes.flat();
    if (!sure && earthworksMarked(s, tiles) > 0) return { ok: false, why: 'ok', ask: true };
    const verdict = session.command({ t: 'paint', tool: paintTool, tiles });
    if (verdict.ok) clearMarks();
    changed();
    return { ...verdict, ask: false };
  }

  function confirm(sure = false): ConfirmResult {
    const s = session.state();
    if (s && building) return confirmBuilding(building);
    if (s && tool) return confirmPaint(s, tool, sure);
    return { ok: false, why: 'unknown', ask: false };
  }

  function undo(): boolean {
    if (tool && stroke) {
      strokeCancel();
      return true;
    }
    const lastStroke = tool ? strokes.pop() : undefined;
    if (lastStroke) {
      for (const i of lastStroke) marked.delete(i);
      changed();
      return true;
    }
    if (!session.undo()) return false;
    if (building && placed > 0) placed -= 1;
    changed();
    return true;
  }

  function pick(nextBuilding: BuildingId | null, nextTool: PaintTool | null): void {
    putDown();
    building = nextBuilding;
    tool = nextTool;
    markedFor = session.state();
    changed();
  }

  // When the game ends or another is loaded, what was in hand belonged to the old one.
  const stopWatching = session.subscribe(() => {
    if ((building || tool) && session.state() !== markedFor) {
      putDown();
      changed();
    }
  });

  return {
    view,
    ghost,
    paintsWithOneFinger: () => tool !== null && !moveMode,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    pickBuilding: (b) => pick(b, null),
    pickPaint: (t) => pick(null, t),
    aim: (tx, ty) => {
      const next = { x: Math.floor(tx), y: Math.floor(ty) };
      if (next.x === aimed.x && next.y === aimed.y) return;
      aimed = next;
      if (building) changed();
    },
    strokeStart,
    strokeTo,
    strokeEnd,
    strokeCancel,
    setMoveMode: (on) => {
      if (on === moveMode) return;
      moveMode = on;
      if (stroke) dropStroke();
      changed();
    },
    confirm,
    cancel: () => {
      if (!building && !tool) return;
      putDown();
      changed();
    },
    undo,
    destroy: () => {
      stopWatching();
      listeners.clear();
    },
  };
}
