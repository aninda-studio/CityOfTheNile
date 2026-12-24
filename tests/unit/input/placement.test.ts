// SPDX-License-Identifier: GPL-3.0-or-later
//
// The placing and painting controller on a real game, with no screen.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Session } from '../../../src/app/contract';
import { createSession, fastForward } from '../../../src/app/session';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';
import type { GameState, SimContext } from '../../../src/core';
import { checkPaint, checkPlacement, Feature, Terrain } from '../../../src/core';
import { createPlacement, lineOfTiles, type PlacementController } from '../../../src/input/placement';

interface Bench {
  session: Session;
  s: GameState;
  ctx: SimContext;
  placement: PlacementController;
  /** How often the controller has told its listeners. */
  told: () => number;
}

function bench(): Bench {
  const session = createSession(CONTENT, {
    storage: createStorage(createMemoryStore()),
    settings: { get: () => DEFAULT_SETTINGS },
    progress: null,
    now: () => 0,
  });
  session.start('dev', 'standard');
  session.setSpeed(0);
  const placement = createPlacement(session);
  let told = 0;
  placement.subscribe(() => {
    told += 1;
  });
  return {
    session,
    s: session.state() as GameState,
    ctx: session.ctx() as SimContext,
    placement,
    told: () => told,
  };
}

/** The nearest tile to the town centre on which a home, centred there, may stand. */
function homeAim({ s, ctx }: Bench): { x: number; y: number } {
  const centre = s.buildings[0];
  for (let r = 2; r < 20; r++)
    for (let y = centre.y - r; y <= centre.y + r; y++)
      for (let x = centre.x - r; x <= centre.x + r; x++)
        if (checkPlacement(s, ctx, 'house', x, y).ok) return { x, y };
  throw new Error('no room for a home');
}

/** A row of `n` soil tiles side by side that the field tool accepts; returns the first. */
function fieldRow({ s, ctx }: Bench, n: number): { x: number; y: number } {
  for (let y = 0; y < s.map.h; y++)
    for (let x = 0; x + n <= s.map.w; x++) {
      const tiles = Array.from({ length: n }, (_, k) => y * s.map.w + x + k);
      if (checkPaint(s, ctx, 'grain', tiles).count === n) return { x, y };
    }
  throw new Error('no row of soil');
}

function riverTile({ s }: Bench): { x: number; y: number } {
  const i = s.map.terrain.indexOf(Terrain.Water);
  return { x: i % s.map.w, y: Math.floor(i / s.map.w) };
}

describe('a line of tiles', () => {
  it('joins two tiles through neighbours that share an edge, the start left out', () => {
    expect(lineOfTiles(2, 2, 2, 2)).toEqual([]);
    expect(lineOfTiles(0, 0, 3, 0)).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
    for (const [x1, y1] of [
      [5, 3],
      [-4, 7],
      [3, -9],
      [-6, -6],
      [0, 5],
    ]) {
      const line = lineOfTiles(0, 0, x1, y1);
      expect(line).toHaveLength(Math.abs(x1) + Math.abs(y1));
      expect(line[line.length - 1]).toEqual({ x: x1, y: y1 });
      let last = { x: 0, y: 0 };
      for (const p of line) {
        expect(Math.abs(p.x - last.x) + Math.abs(p.y - last.y)).toBe(1);
        last = p;
      }
    }
  });
});

describe('placing a building', () => {
  it('is idle with nothing in hand', () => {
    const { placement } = bench();
    expect(placement.view().mode).toBe('idle');
    expect(placement.ghost()).toBeNull();
    expect(placement.paintsWithOneFinger()).toBe(false);
    expect(placement.confirm()).toEqual({ ok: false, why: 'unknown', ask: false });
    expect(placement.undo()).toBe(false);
  });

  it('goes through a whole placement: pick, aim, see why not, move, confirm, another, undo', () => {
    const b = bench();
    const { placement, session, s, ctx } = b;
    const spot = homeAim(b);
    const river = riverTile(b);

    placement.pickBuilding('house');
    expect(b.told()).toBe(1);
    expect(placement.view()).toMatchObject({ mode: 'building', building: 'house', tool: null, placed: 0 });
    expect(placement.paintsWithOneFinger()).toBe(false);

    // On the river: refused, with the reason and every tile marked.
    placement.aim(river.x, river.y);
    let ghost = placement.ghost();
    if (ghost?.kind !== 'building') throw new Error('no building ghost');
    expect(ghost).toMatchObject({ b: 'house', x: river.x, y: river.y });
    expect(ghost.check).toEqual(checkPlacement(s, ctx, 'house', river.x, river.y));
    expect(ghost.check.ok).toBe(false);
    expect(placement.view()).toMatchObject({ canConfirm: false, reason: `why.${ghost.check.why}` });
    expect(placement.confirm().ok).toBe(false);
    expect(placement.view().placed).toBe(0);

    // On good ground: allowed.
    const told = b.told();
    placement.aim(spot.x + 0.6, spot.y + 0.2);
    expect(b.told()).toBe(told + 1);
    placement.aim(spot.x, spot.y);
    expect(b.told()).toBe(told + 1);
    ghost = placement.ghost();
    if (ghost?.kind !== 'building') throw new Error('no building ghost');
    expect(ghost.check.ok).toBe(true);
    expect(ghost.check.tiles.every(Boolean)).toBe(true);
    expect(placement.view()).toMatchObject({ canConfirm: true, reason: null, canUndo: false });

    const homes = s.buildings.length;
    expect(placement.confirm()).toEqual({ ok: true, why: 'ok', ask: false });
    expect(s.buildings).toHaveLength(homes + 1);
    expect(s.buildings[homes]).toMatchObject({ type: 'house', x: spot.x, y: spot.y });

    // The same building stays in hand; where it stands is now taken.
    expect(placement.view()).toMatchObject({ mode: 'building', building: 'house', placed: 1, canUndo: true });
    expect(placement.view()).toMatchObject({ canConfirm: false, reason: 'why.occupied' });
    expect(placement.confirm().ok).toBe(false);
    expect(s.buildings).toHaveLength(homes + 1);

    // Undo removes it; the spot is free again.
    expect(placement.undo()).toBe(true);
    expect(s.buildings).toHaveLength(homes);
    expect(placement.view()).toMatchObject({ placed: 0, canConfirm: true, canUndo: false });
    expect(placement.undo()).toBe(false);
    expect(session.state()).toBe(s);
  });

  it('centres a larger building on the aimed tile', () => {
    const { placement, session } = bench();
    const def = session.content.buildings.granary;
    placement.pickBuilding('granary');
    placement.aim(30, 40);
    const ghost = placement.ghost();
    if (ghost?.kind !== 'building') throw new Error('no building ghost');
    expect(ghost.x).toBe(30 - Math.floor((def.w - 1) / 2));
    expect(ghost.y).toBe(40 - Math.floor((def.h - 1) / 2));
    expect(ghost.check.tiles).toHaveLength(def.w * def.h);
  });

  it('gives the first warning that does not prevent building', () => {
    const b = bench();
    const { placement, s, ctx } = b;
    const spot = homeAim(b);
    placement.pickBuilding('house');
    placement.aim(spot.x, spot.y);
    const first = checkPlacement(s, ctx, 'house', spot.x, spot.y).warnings[0];
    expect(placement.view().warning).toBe(first ? `warn.${first}` : null);
    // With the stores emptied the home may still be marked out, with a word of advice.
    for (const good of Object.keys(s.stock) as (keyof typeof s.stock)[]) s.stock[good] = 0;
    // (The test changed the state behind the session's back; a change of speed makes it look again.)
    b.session.setSpeed(1);
    const warnings = checkPlacement(s, ctx, 'house', spot.x, spot.y).warnings;
    expect(warnings).toContain('noMaterials');
    expect(placement.view()).toMatchObject({ canConfirm: true, warning: `warn.${warnings[0]}` });
  });

  it('sees the ground change as days pass without being told', () => {
    const b = bench();
    const { placement, session, s } = b;
    const spot = homeAim(b);
    placement.pickBuilding('house');
    placement.aim(spot.x, spot.y);
    expect(placement.view().canConfirm).toBe(true);
    // Someone else builds there (here: a command not sent through the controller).
    expect(session.command({ t: 'place', b: 'house', ...spot }).ok).toBe(true);
    expect(placement.view().canConfirm).toBe(false);
    fastForward(session, 1);
    expect(s.buildings.length).toBeGreaterThan(0);
    expect(placement.view()).toMatchObject({ canConfirm: false, canUndo: false });
  });

  it('cancels: nothing in hand, no ghost, nothing built', () => {
    const b = bench();
    const { placement, s } = b;
    const spot = homeAim(b);
    const homes = s.buildings.length;
    placement.pickBuilding('house');
    placement.aim(spot.x, spot.y);
    const told = b.told();
    placement.cancel();
    expect(b.told()).toBe(told + 1);
    expect(placement.view().mode).toBe('idle');
    expect(placement.ghost()).toBeNull();
    expect(s.buildings).toHaveLength(homes);
    placement.cancel();
    expect(b.told()).toBe(told + 1);
  });
});

describe('painting', () => {
  it('goes through a whole painting: strokes, cost, undo of a stroke, confirm, undo of the lot', () => {
    const b = bench();
    const { placement, s } = b;
    const row = fieldRow(b, 6);
    const tile = (k: number, dy = 0) => (row.y + dy) * s.map.w + row.x + k;

    placement.pickPaint('grain');
    expect(placement.view()).toMatchObject({ mode: 'paint', tool: 'grain', tiles: 0, strokes: 0 });
    expect(placement.view()).toMatchObject({ canConfirm: false, reason: null, canUndo: false });
    expect(placement.paintsWithOneFinger()).toBe(true);
    expect(placement.ghost()).toBeNull();

    // First stroke: three tiles, the finger skipping one on the way.
    placement.strokeStart(row.x + 0.5, row.y + 0.5);
    placement.strokeTo(row.x + 2.9, row.y + 0.1);
    let ghost = placement.ghost();
    if (ghost?.kind !== 'paint') throw new Error('no paint ghost');
    expect(ghost.tiles).toEqual([tile(0), tile(1), tile(2)]);
    expect(ghost.ok).toEqual([true, true, true]);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({
      tiles: 3,
      refused: 0,
      strokes: 1,
      canConfirm: true,
      canUndo: true,
    });

    // Second stroke: over two old tiles and two new ones; a tile is counted once.
    placement.strokeStart(row.x + 1, row.y);
    placement.strokeTo(row.x + 4, row.y);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ tiles: 5, strokes: 2 });
    ghost = placement.ghost();
    if (ghost?.kind !== 'paint') throw new Error('no paint ghost');
    expect(ghost.tiles).toEqual([tile(0), tile(1), tile(2), tile(3), tile(4)]);

    // Undo takes back the last stroke only.
    expect(placement.undo()).toBe(true);
    expect(placement.view()).toMatchObject({ tiles: 3, strokes: 1 });

    // A third stroke, then confirm: the fields are marked on the map.
    placement.strokeStart(row.x + 5, row.y);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ tiles: 4, strokes: 2, work: 0 });
    expect(s.map.crop[tile(0)]).toBe(0);
    expect(placement.confirm()).toEqual({ ok: true, why: 'ok', ask: false });
    for (const k of [0, 1, 2, 5]) expect(s.map.crop[tile(k)]).not.toBe(0);
    expect(s.map.crop[tile(3)]).toBe(0);

    // The tool stays in hand with a clean slate; undo now takes back what was confirmed.
    expect(placement.view()).toMatchObject({
      mode: 'paint',
      tool: 'grain',
      tiles: 0,
      strokes: 0,
      canUndo: true,
    });
    expect(placement.ghost()).toBeNull();
    expect(placement.undo()).toBe(true);
    for (const k of [0, 1, 2, 5]) expect(s.map.crop[tile(k)]).toBe(0);
    expect(placement.view().canUndo).toBe(false);
  });

  it('marks refused tiles as it goes and says why when none can be painted', () => {
    const b = bench();
    const { placement, s } = b;
    const river = riverTile(b);
    const row = fieldRow(b, 2);
    placement.pickPaint('grain');
    placement.strokeStart(river.x, river.y);
    placement.strokeEnd();
    const ghost = placement.ghost();
    if (ghost?.kind !== 'paint') throw new Error('no paint ghost');
    expect(ghost.ok).toEqual([false]);
    const view = placement.view();
    expect(view).toMatchObject({ tiles: 0, refused: 1, canConfirm: false });
    expect(view.reason).toMatch(/^why\.(terrain|underWater|occupied)$/);
    expect(placement.confirm().ok).toBe(false);
    // The marks are kept after a refusal, so the player can add good ground or undo.
    expect(placement.view().strokes).toBe(1);

    placement.strokeStart(row.x, row.y);
    placement.strokeTo(row.x + 1, row.y);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ tiles: 2, refused: 1, canConfirm: true, reason: null });
    expect(placement.confirm().ok).toBe(true);
    expect(s.map.crop[row.y * s.map.w + row.x]).not.toBe(0);
  });

  it('counts the days of digging for a dike', () => {
    const b = bench();
    const { placement, s, ctx } = b;
    // Dikes need basin irrigation: the settlement is given the knowledge.
    s.knowledge.known.push('basinIrrigation');
    const row = fieldRow(b, 3);
    const tiles = [0, 1, 2].map((k) => row.y * s.map.w + row.x + k);
    placement.pickPaint('dike');
    placement.strokeStart(row.x, row.y);
    placement.strokeTo(row.x + 2, row.y);
    placement.strokeEnd();
    const want = checkPaint(s, ctx, 'dike', tiles);
    expect(want.work).toBeGreaterThan(0);
    expect(placement.view()).toMatchObject({ tiles: 3, work: want.work });
  });

  it('drops a stroke whole when a second finger arrives, painting nothing', () => {
    const b = bench();
    const { placement } = b;
    const row = fieldRow(b, 5);
    placement.pickPaint('road');
    placement.strokeStart(row.x, row.y);
    placement.strokeEnd();
    placement.strokeStart(row.x + 2, row.y);
    placement.strokeTo(row.x + 4, row.y);
    expect(placement.view().tiles).toBe(4);
    placement.strokeCancel();
    expect(placement.view()).toMatchObject({ tiles: 1, strokes: 1 });
    // The cancelled tiles can be painted by a later stroke.
    placement.strokeStart(row.x + 3, row.y);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ tiles: 2, strokes: 2 });
    // With nothing under the finger, a cancel or an end is nothing.
    const told = b.told();
    placement.strokeCancel();
    placement.strokeEnd();
    placement.strokeTo(row.x, row.y);
    expect(b.told()).toBe(told);
  });

  it('ignores tiles off the map', () => {
    const b = bench();
    const { placement, s } = b;
    placement.pickPaint('road');
    placement.strokeStart(-3, -3);
    placement.strokeTo(-1, s.map.h + 4);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ tiles: 0, refused: 0, strokes: 0 });
    expect(placement.ghost()).toBeNull();
  });

  it('cancels: every mark is dropped and nothing is painted', () => {
    const b = bench();
    const { placement, s } = b;
    const row = fieldRow(b, 3);
    placement.pickPaint('grain');
    placement.strokeStart(row.x, row.y);
    placement.strokeTo(row.x + 2, row.y);
    placement.strokeEnd();
    placement.cancel();
    expect(placement.view().mode).toBe('idle');
    expect(placement.ghost()).toBeNull();
    expect(s.map.crop[row.y * s.map.w + row.x]).toBe(0);
    // Taking the tool up again starts clean.
    placement.pickPaint('grain');
    expect(placement.view()).toMatchObject({ tiles: 0, strokes: 0 });
  });

  it('lets one finger move the map while Move is on', () => {
    const b = bench();
    const { placement } = b;
    const row = fieldRow(b, 3);
    placement.pickPaint('grain');
    placement.strokeStart(row.x, row.y);
    placement.setMoveMode(true);
    expect(placement.paintsWithOneFinger()).toBe(false);
    // The stroke that was under the finger is dropped.
    expect(placement.view()).toMatchObject({ moveMode: true, tiles: 0 });
    placement.setMoveMode(false);
    expect(placement.paintsWithOneFinger()).toBe(true);
    // Picking another tool switches Move off again.
    placement.setMoveMode(true);
    placement.pickPaint('road');
    expect(placement.view().moveMode).toBe(false);
  });

  it('asks before clearing a finished dike', () => {
    const b = bench();
    const { placement, s } = b;
    const row = fieldRow(b, 2);
    const dike = row.y * s.map.w + row.x;
    s.map.feature[dike] = Feature.Dike;
    s.map.dikeHp[dike] = 100;
    s.map.rev += 1;
    b.session.setSpeed(1);

    placement.pickPaint('erase');
    placement.strokeStart(row.x, row.y);
    placement.strokeEnd();
    expect(placement.view()).toMatchObject({ asks: 1, canConfirm: true });
    expect(placement.confirm()).toMatchObject({ ok: false, ask: true });
    expect(s.map.feature[dike]).toBe(Feature.Dike);
    expect(placement.view().strokes).toBe(1);
    expect(placement.confirm(true)).toEqual({ ok: true, why: 'ok', ask: false });
    expect(s.map.feature[dike]).toBe(Feature.None);
  });

  it('clears a field mark without asking', () => {
    const b = bench();
    const { placement, session, s } = b;
    const row = fieldRow(b, 1);
    const tile = row.y * s.map.w + row.x;
    session.command({ t: 'paint', tool: 'grain', tiles: [tile] });
    placement.pickPaint('erase');
    placement.strokeStart(row.x, row.y);
    placement.strokeEnd();
    expect(placement.view().asks).toBe(0);
    expect(placement.confirm().ok).toBe(true);
    expect(s.map.crop[tile]).toBe(0);
  });
});

describe('when the game changes under it', () => {
  it('puts down what is in hand when the mission is left', () => {
    const b = bench();
    const { placement, session } = b;
    placement.pickBuilding('house');
    session.leave();
    expect(placement.view().mode).toBe('idle');
    expect(placement.ghost()).toBeNull();
    expect(placement.confirm().ok).toBe(false);
  });

  it('forgets marks made on another game when one is loaded', () => {
    const b = bench();
    const { placement, session } = b;
    const row = fieldRow(b, 2);
    session.save('slot1');
    placement.pickPaint('grain');
    placement.strokeStart(row.x, row.y);
    placement.strokeEnd();
    expect(session.load('slot1')).toBe(true);
    expect(placement.view().mode).toBe('idle');
  });

  it('stops listening when destroyed', () => {
    const b = bench();
    b.placement.pickBuilding('house');
    b.placement.destroy();
    const told = b.told();
    b.session.leave();
    expect(b.told()).toBe(told);
  });
});
