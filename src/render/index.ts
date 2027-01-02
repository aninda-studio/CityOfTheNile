// SPDX-License-Identifier: GPL-3.0-or-later
//
// The map renderer (technical design, section 6; docs/design/notes/pictures.md). It reads the game state
// and draws it; it never changes it. There are two ways to draw the map:
//
//   - the scene (scene/index.ts): photographed buildings on painted land, drawn by the graphics chip on a
//     canvas of its own just below the given one;
//   - the old painting (scene/flat.ts): everything drawn by code on the given 2D canvas. It is used, whole,
//     until the scene is ready, where the page cannot have WebGL 2, and while the chip has been taken away.
//
// Over either lie the marks for the player (scene/marks.ts): lenses, the selection, the ghost, effects.
// They are always on the given canvas, which is clear above the scene.
import type { Ctx2D } from '../art';
import type { GameState, SimContext } from '../core/types';
import { createLife } from '../life';
import type { BeingCard, Call, Ear, Life } from '../life/types';
import {
  centreCameraOn,
  clampCamera,
  DPR_MAX,
  makeViewport,
  panCamera,
  screenOfTile,
  type TileRect,
  tileAtPoint,
  type ViewTransform,
  viewTransform,
  visibleTiles,
  zoomCameraAt,
} from './camera';
import { DEVICE } from './device';
import type { EffectKind } from './effects';
import type { Scene, SceneFigures } from './scene';
import { FlatPainting } from './scene/flat';
import { LIFT } from './scene/light';
import { Marks } from './scene/marks';
import { type Frame, Town } from './scene/town';
import { fabricOf } from './scenery';
import { type Camera, type MapRenderer, type RenderOptions, TILE } from './types';

export type { EffectKind } from './effects';
export { pictureNumber } from './scene/town';

/** Figures for the development read-out and for tests; refreshed by every call to `render`. */
export interface RenderStats {
  /** Time the last call to `render` took, in milliseconds. */
  frameMs: number;
  /** The mean of the same over the last sixty frames. */
  meanMs: number;
  /**
   * What is still to come before the map looks as it should: ground cells to be painted, pictures on
   * their way, the scene itself being opened.
   */
  chunksPending: number;
  /** Pictures of buildings, trees and figures that are kept. */
  sprites: number;
  /** Trees and buildings drawn in the last frame. */
  standing: number;
  /** Walking figures and boats drawn in the last frame. */
  actors: number;
  /** The scene's own figures, or null while the old painting is shown. */
  scene: SceneFigures | null;
}

/** The map renderer with the parts that are not in the shared contract (src/render/types.ts). */
export interface Renderer extends MapRenderer {
  /** Plays a short effect over a tile: a sparkle, a puff of dust or a rising mark. */
  addEffect(kind: EffectKind, tileX: number, tileY: number): void;
  readonly stats: RenderStats;
}

/** After the chip was taken away the scene is opened again after so long; each further time it takes twice as long. */
const REOPEN_MS = 1000;
/** Losses in a row after which the old painting stays. */
const REOPEN_TRIES = 5;
/** A scene that has lasted this long has proved itself: the next loss is counted as the first. */
const PROVEN_MS = 60_000;

/** How far a tap may miss a body, in CSS pixels; seen from far away, where the bodies stand close, not more than so many tiles. */
const TAP_PX = 20;
const TAP_TILES = 0.45;

/** At zoom 1 the ear stands a hundred metres above the middle of the picture, in tiles; nearer as the picture is. */
const EAR_TILES = 100 / 4.6;
const SILENCE: readonly Call[] = [];

/** Whether this browser knows WebGL 2 at all, and can decode pictures. Whether the page gets it shows when the scene is opened. */
function knowsScene(): boolean {
  return typeof WebGL2RenderingContext !== 'undefined' && typeof createImageBitmap === 'function';
}

class PageRenderer implements Renderer {
  readonly camera: Camera = { x: 0, y: 0, zoom: 1 };
  readonly stats: RenderStats = {
    frameMs: 0,
    meanMs: 0,
    chunksPending: 0,
    sprites: 0,
    standing: 0,
    actors: 0,
    scene: null,
  };

  private readonly c: Ctx2D;
  /** Lives on while scenes come and go: a town whose picture was lost for a moment is still the same town. */
  private readonly life: Life;
  private readonly town = new Town(() => this.forgetDrawings());
  private readonly flat = new FlatPainting(this.town);
  private readonly marks = new Marks(this.town);
  private readonly view: ViewTransform = { tilePx: TILE, left: 0, top: 0 };
  private readonly tiles: TileRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private readonly ear: Ear = { x: 0, y: 0, high: 0, halfW: 0, halfH: 0 };
  private vp = makeViewport(0, 0, 1);
  private frame: Frame | null = null;
  private frames = 0;
  /** Times of the last frames, for the mean in `stats`. */
  private readonly recent = new Float64Array(60);
  private recentSum = 0;

  private scene: Scene | null = null;
  /** True once the scene has been painted, so that the old painting above it can be wiped away. */
  private sceneShown = false;
  /** Kept while the scene is being opened. */
  private opening: Promise<void> | null = null;
  private reopen: ReturnType<typeof setTimeout> | null = null;
  private losses = 0;
  private openedAt = 0;
  private closed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    life: Life,
  ) {
    this.life = life;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This device cannot give a 2D drawing surface.');
    this.c = c;
    this.open();
  }

  // ------------------------------------------------------------------ camera

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    // Without a graphics chip every point costs time, so the map then has no more of them than the page.
    this.vp = makeViewport(cssWidth, cssHeight, dpr, DEVICE.slow ? 1 : DPR_MAX);
    if (this.canvas.width !== this.vp.pxW) this.canvas.width = this.vp.pxW;
    if (this.canvas.height !== this.vp.pxH) this.canvas.height = this.vp.pxH;
    this.scene?.resize(this.vp);
  }

  tileAt(sx: number, sy: number): { x: number; y: number } {
    return tileAtPoint(this.camera, this.vp, sx, sy);
  }

  screenOf(tx: number, ty: number): { x: number; y: number } {
    return screenOfTile(this.camera, this.vp, tx, ty);
  }

  beingAt(sx: number, sy: number, near = TAP_PX): number {
    const { vp } = this;
    if (!this.scene?.peopled) return 0;
    const { left, top, tilePx } = viewTransform(this.camera, vp, this.view);
    const reach = (near / TAP_PX) * Math.min(TAP_TILES, (TAP_PX * vp.dpr) / tilePx);
    return this.life.at((sx * vp.dpr + left) / tilePx, (sy * vp.dpr + top) / tilePx, reach);
  }

  describeBeing(who: number): BeingCard | null {
    return who !== 0 && this.scene?.peopled ? this.life.describe(who) : null;
  }

  hear(seconds: number): readonly Call[] {
    if (!this.scene?.peopled) return SILENCE;
    const { camera, vp, ear } = this;
    const { tilePx } = viewTransform(camera, vp, this.view);
    ear.x = camera.x / TILE;
    ear.y = camera.y / TILE;
    ear.high = EAR_TILES / camera.zoom;
    ear.halfW = vp.pxW / tilePx / 2;
    ear.halfH = vp.pxH / tilePx / 2;
    return this.life.hear(seconds, ear);
  }

  tileOfBeing(who: number): { x: number; y: number } | null {
    const at = this.life.where(who);
    return at && { x: Math.floor(at.x), y: Math.floor(at.y - LIFT * at.z) };
  }

  panBy(dxCss: number, dyCss: number): void {
    panCamera(this.camera, this.vp, dxCss, dyCss);
  }

  zoomAt(sx: number, sy: number, factor: number): void {
    zoomCameraAt(this.camera, this.vp, sx, sy, factor);
  }

  centreOn(tx: number, ty: number): void {
    centreCameraOn(this.camera, tx, ty);
  }

  clamp(s: GameState): void {
    clampCamera(this.camera, this.vp, s.map.w, s.map.h);
  }

  addEffect(kind: EffectKind, tileX: number, tileY: number): void {
    this.marks.effects.add(kind, tileX, tileY);
  }

  reset(): void {
    this.flat.reset();
    this.town.reset();
    this.marks.reset();
    this.life.reset();
    this.scene?.reset();
  }

  destroy(): void {
    this.closed = true;
    if (this.reopen !== null) clearTimeout(this.reopen);
    this.scene?.destroy();
    this.scene = null;
    this.reset();
    // Give the screen-sized backing store back at once.
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.vp = makeViewport(0, 0, 1);
  }

  // ------------------------------------------------------------------ the frame

  render(s: GameState, ctx: SimContext, o: RenderOptions): void {
    const { vp } = this;
    if (vp.pxW === 0 || vp.pxH === 0) return;
    const started = performance.now();
    const view = viewTransform(this.camera, vp, this.view);
    const tiles = visibleTiles(view, vp, s.map.w, s.map.h, this.tiles);
    const f: Frame = { s, ctx, o, vp, view, tiles, now: started, number: ++this.frames };
    this.frame = f;
    if (this.scene?.dead) this.onLost();
    if (this.scene) this.renderScene(this.scene, f);
    else this.renderFlat(f);
    this.keepStats(performance.now() - started);
  }

  async prepare(s: GameState, ctx: SimContext): Promise<void> {
    await this.opening;
    await this.scene?.prepare(s, ctx);
  }

  private renderFlat(f: Frame): void {
    this.stats.standing = this.flat.paint(this.c, f);
    this.marks.draw(this.c, f, false);
  }

  private renderScene(scene: Scene, f: Frame): void {
    scene.paint(f);
    if (DEVICE.slow && f.vp.dpr > 1) {
      this.coarsen(f);
      scene.paint(f);
    }
    if (scene.dead) {
      this.onLost();
      this.renderFlat(f);
      return;
    }
    // The old painting stays for the one frame in which the scene is first shown beneath it. Afterwards the
    // marks wait for the scene where the chip cannot follow the player's finger, or they would slide over it.
    if (!this.sceneShown) this.sceneShown = scene.figures.painted > 0;
    else if (!scene.behind) this.marks.refresh(this.c, f);
    this.stats.standing = scene.figures.standing;
  }

  /** Takes the map's canvases down to the page's own points, and the frame with them. */
  private coarsen(f: Frame): void {
    const { cssW, cssH, dpr } = this.vp;
    this.resize(cssW, cssH, dpr);
    f.vp = this.vp;
    f.view = viewTransform(this.camera, f.vp, this.view);
    f.tiles = visibleTiles(f.view, f.vp, f.s.map.w, f.s.map.h, this.tiles);
  }

  private keepStats(ms: number): void {
    const st = this.stats;
    const slot = this.frames % this.recent.length;
    this.recentSum += ms - (this.recent[slot] ?? 0);
    this.recent[slot] = ms;
    st.frameMs = ms;
    st.meanMs = this.recentSum / Math.min(this.frames, this.recent.length);
    st.scene = this.scene?.figures ?? null;
    st.chunksPending = st.scene ? st.scene.waiting : this.flat.ground.pending + (this.opening ? 1 : 0);
    st.sprites = st.scene ? st.scene.photos + st.scene.drawings : this.flat.sprites.count;
    st.actors = this.town.walkers;
  }

  private forgetDrawings(): void {
    this.flat.sprites.reset();
    this.scene?.reset();
  }

  // ------------------------------------------------------------------ opening the scene

  /** Opens the scene, if the page can have one. After a loss its pictures are fetched before it is shown again. */
  private open(): void {
    if (!this.canvas.parentNode || !knowsScene()) return;
    const opening = this.openNow().catch((error: unknown) => {
      // The old painting goes on.
      console.warn('The map stays with the old painting.', error);
    });
    this.opening = opening;
    void opening.then(() => {
      if (this.opening === opening) this.opening = null;
    });
  }

  private async openNow(): Promise<void> {
    const { openScene } = await import('./scene');
    if (this.closed) return;
    const scene = await openScene(this.canvas, this.town, this.life, () => this.onLost());
    if (!scene) return;
    if (this.closed) {
      scene.destroy();
      return;
    }
    scene.resize(this.vp);
    const { frame } = this;
    if (this.losses > 0 && frame) await scene.prepare(frame.s, frame.ctx);
    if (this.closed || scene.dead) {
      scene.destroy();
      return;
    }
    scene.resize(this.vp);
    this.scene = scene;
    this.sceneShown = false;
    this.openedAt = performance.now();
    this.wake();
  }

  /** Tells a page that has stopped drawing, because its picture was complete, that it no longer is. */
  private wake(): void {
    this.stats.chunksPending = Math.max(1, this.stats.chunksPending);
  }

  /** The chip has taken the scene away: the old painting takes over at once, and the scene is tried again later. */
  private onLost(): void {
    const { scene } = this;
    this.scene = null;
    this.sceneShown = false;
    this.town.reset();
    this.marks.reset();
    scene?.destroy();
    this.wake();
    if (this.closed || this.reopen !== null) return;
    if (performance.now() - this.openedAt > PROVEN_MS) this.losses = 0;
    if (++this.losses > REOPEN_TRIES) return;
    this.reopen = setTimeout(
      () => {
        this.reopen = null;
        if (!this.closed) this.open();
      },
      REOPEN_MS * 2 ** (this.losses - 1),
    );
  }
}

/** The longest a map is held back until its pictures are there; what is missing then rises on its place when it comes. */
const PATIENCE_MS = 3000;

/** Kept when a map's pictures are there or when it has waited for them long enough. Never breaks. */
export function whenPictured(
  renderer: MapRenderer,
  s: GameState,
  ctx: SimContext,
  patience = PATIENCE_MS,
): Promise<void> {
  let bell: ReturnType<typeof setTimeout>;
  const enough = new Promise<void>((done) => {
    bell = setTimeout(done, patience);
  });
  const here = renderer.prepare(s, ctx).catch((error: unknown) => {
    console.warn('The pictures of this map were not waited for.', error);
  });
  return Promise.race([here, enough]).then(() => clearTimeout(bell));
}

/**
 * Makes the renderer for a canvas. Call `resize` before the first `render`. `life` is the life of the town;
 * a development page or a test may bring its own.
 */
export function createRenderer(
  canvas: HTMLCanvasElement,
  life: Life = createLife({ fabric: fabricOf }),
): Renderer {
  return new PageRenderer(canvas, life);
}
