// SPDX-License-Identifier: GPL-3.0-or-later
//
// Contract between the map renderer (src/render, src/art) and the app (src/app, src/ui, src/input).
import type {
  BuildingId,
  Content,
  GameState,
  PaintTool,
  PlacementCheck,
  ReachId,
  SimContext,
} from '../core/types';
import type { BeingCard, Call, Crowd } from '../life/types';

export type { BeingCard, Call, Crowd } from '../life/types';

/** World units are pixels at zoom 1. A tile is TILE by TILE world pixels; tile (x, y) starts at (x * TILE, y * TILE). */
export const TILE = 32;
export const ZOOM_MIN = 0.45;
export const ZOOM_MAX = 3;

export interface Camera {
  /** World position shown at the centre of the view. */
  x: number;
  y: number;
  zoom: number;
}

export type Lens = 'none' | 'flood' | 'water' | 'reach';

export type Ghost =
  | { kind: 'building'; b: BuildingId; x: number; y: number; check: PlacementCheck }
  | { kind: 'paint'; tool: PaintTool; tiles: number[]; ok: boolean[] };

export interface RenderOptions {
  lens: Lens;
  /** Flood height in cubits shown by the flood lens. */
  lensLevel: number;
  /** Which service the reach lens shows. */
  lensReach: ReachId;
  ghost: Ghost | null;
  /** Id of the selected building, or 0. */
  selectedId: number;
  /** Tile to mark (for example where an alert points), or -1. */
  markTile: number;
  /** Milliseconds of animation time (stops while paused only if reducedMotion is set). */
  timeMs: number;
  /** How far the present day has run, 0..1, for smooth movement between steps. */
  dayFraction: number;
  reducedMotion: boolean;
  /**
   * How fast the living go about their day beside real time: 0 while the game is paused, 1 at normal speed
   * (also when it is left out), more at the higher ones.
   */
  pace?: number;
  /** Somebody of the living to mark on the ground (`MapRenderer.beingAt`), or 0. */
  markedBeing?: number;
  /** The most people and beasts the player wants to see; there are fewer where the device cannot draw so many. */
  crowd?: Crowd;
}

export interface MapRenderer {
  readonly camera: Camera;
  /** Call when the canvas's CSS size or the device pixel ratio changes. */
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(s: GameState, ctx: SimContext, o: RenderOptions): void;
  /**
   * Fetches the pictures of all that stands on a map, and then those of all that the player may build
   * there. The promise is kept when the map can be shown as it should look; it never breaks, and it is
   * kept at once where the map is drawn without pictures. Do not wait for it longer than a few seconds:
   * the map can be shown without, old drawings then stand in.
   */
  prepare(s: GameState, content: Content): Promise<void>;
  /** Tile under a point given in CSS pixels relative to the canvas; may lie off the map. */
  tileAt(sx: number, sy: number): { x: number; y: number };
  /** Centre of a tile in CSS pixels relative to the canvas. */
  screenOf(tx: number, ty: number): { x: number; y: number };
  /**
   * The person, beast or boat seen at or near a point given in CSS pixels relative to the canvas; 0 for
   * nobody, and always 0 where the map is drawn without living bodies. `near` says how many CSS pixels a tap
   * may miss a body by; less than that where the map is far away and one body stands close to the next.
   */
  beingAt(sx: number, sy: number, near?: number): number;
  /** Who that is and what they are doing now, for a card; null when they are gone. */
  describeBeing(who: number): BeingCard | null;
  /** The tile over which they are seen now; null when they are gone, or indoors. */
  tileOfBeing(who: number): { x: number; y: number } | null;
  /**
   * Which animals in the picture call now, for `AudioEngine.call`. Ask after every `render` while the game goes on
   * and somebody listens, with the seconds of real time since the last picture. The list is used again next time.
   */
  hear(seconds: number): readonly Call[];
  panBy(dxCss: number, dyCss: number): void;
  /** Zoom by `factor` keeping the point (sx, sy) fixed on screen. */
  zoomAt(sx: number, sy: number, factor: number): void;
  centreOn(tx: number, ty: number): void;
  /** Keep the camera inside the map. */
  clamp(s: GameState): void;
  /** Drop cached drawings (after loading another game). */
  reset(): void;
  destroy(): void;
}
