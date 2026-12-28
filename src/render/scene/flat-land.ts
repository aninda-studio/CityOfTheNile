// SPDX-License-Identifier: GPL-3.0-or-later
//
// The land of the scene as the old painting draws it: painted on a 2D canvas of the screen's size and
// handed to the graphics chip whole. It keeps the contract of src/render/land/ (see
// docs/design/notes/pictures.md) and stands in for that wherever it is missing.
import { Container, Sprite, type Texture } from 'pixi.js';
import type { GameState, SimContext } from '../../core/types';
import { makeViewport, type TileRect, visibleTiles } from '../camera';
import { contextOf, makeSurface, releaseSurface, type Surface } from '../surface';
import { FlatGround } from './flat';
import { surfaceTexture } from './textures';
import type { Frame } from './town';

/** Where the map lies on the screen, in device pixels. */
export interface LandView {
  left: number;
  top: number;
  tile: number;
  width: number;
  height: number;
  /** How many of the screen's own points across the canvas has; 1 if nothing is said. */
  share?: number;
}

export interface LandInput {
  state: GameState;
  ctx: SimContext;
  view: LandView;
  timeMs: number;
  dayFraction: number;
  reducedMotion: boolean;
}

export interface Land {
  /** Lies at the bottom of the scene, in device pixels of the screen. */
  readonly node: Container;
  /** True when the scene has to be painted again. */
  update(input: LandInput): boolean;
  /** Kept when the land can be shown as it is meant to look, or as well as it ever will. Never breaks. */
  prepare(): Promise<void>;
  /** False while something is still being read or drawn, so that the next picture will look different. */
  readonly settled: boolean;
  destroy(): void;
}

export class FlatLand implements Land {
  readonly node = new Container();
  private readonly ground = new FlatGround();
  private readonly tiles: TileRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private surface: Surface | null = null;
  private texture: Texture | null = null;
  private frames = 0;
  private last = '';

  prepare(): Promise<void> {
    return Promise.resolve();
  }

  get settled(): boolean {
    return this.ground.pending === 0;
  }

  update(input: LandInput): boolean {
    const { state, ctx, view, reducedMotion } = input;
    const { map } = state;
    if (view.width === 0 || view.height === 0) return false;
    const now = `${view.left} ${view.top} ${view.tile} ${view.width} ${view.height} ${state.day} ${map.rev} ${map.waterRev} ${map.cropRev}`;
    if (reducedMotion && now === this.last && this.ground.pending === 0) return false;
    this.last = now;
    const surface = this.fit(view.width, view.height);
    const vp = makeViewport(view.width, view.height, 1);
    const at = { tilePx: view.tile, left: view.left, top: view.top };
    const frame: Frame = {
      s: state,
      ctx,
      vp,
      view: at,
      tiles: visibleTiles(at, vp, map.w, map.h, this.tiles),
      now: performance.now(),
      number: ++this.frames,
      o: { ...QUIET, timeMs: input.timeMs, reducedMotion, dayFraction: input.dayFraction },
    };
    this.ground.paint(contextOf(surface), frame);
    this.texture?.source.update();
    return true;
  }

  destroy(): void {
    this.ground.reset();
    this.node.destroy({ children: true });
    this.texture?.destroy(true);
    if (this.surface) releaseSurface(this.surface);
    this.surface = null;
    this.texture = null;
  }

  /** The canvas the land is painted on, of the screen's size. */
  private fit(width: number, height: number): Surface {
    if (this.surface && this.surface.width === width && this.surface.height === height) return this.surface;
    this.node.removeChildren();
    this.texture?.destroy(true);
    this.surface = makeSurface(width, height);
    this.texture = surfaceTexture(this.surface, false);
    this.node.addChild(new Sprite(this.texture));
    return this.surface;
  }
}

/** Nothing over the map: the land knows no lenses and no marks. */
const QUIET = {
  lens: 'none',
  lensLevel: 0,
  lensReach: 'market',
  ghost: null,
  selectedId: 0,
  markTile: -1,
} as const;
