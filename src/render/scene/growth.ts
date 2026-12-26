// SPDX-License-Identifier: GPL-3.0-or-later
//
// Trees and standing plants in the scene: each is shown by its photograph with its shadow, stands in flood
// water when the water is there, and sways about its foot in the wind that moves everything else: tall ones
// slowly, reeds and grass quickly, each a little out of step with its neighbour but in the same gust.
// What grows where: src/render/scenery.ts.
import type { Texture } from 'pixi.js';
import type { Weather } from '../../life/types';
import { gust } from '../../life/weather';
import type { StandingDepth } from '../live';
import type { LookFiles, PictureStore } from '../pictures';
import { FOOT_X, FOOT_Y, isWild, type Scenery } from '../scenery';
import { TILE } from '../types';
import { LIFT, SHADOW_UP } from './light';
import type { SpritePool } from './pool';
import type { Shadows } from './shadows';
import type { Photo } from './textures';
import type { Frame } from './town';
import type { WetPictures } from './wet';

/** Below this zoom standing plants are specks and are left out; up to the second they come into view. */
const PLANTS_FROM = 0.62;
const PLANTS_WHOLE = 0.85;
/** Below this tile size, in device pixels, nobody sees a leaf move. */
const SWAY_PX = 18;

/** How far something bends in a fresh breeze, as a slope; by the name of its drawing. What is not named does not move. */
const BENDS: Readonly<Record<string, number>> = {
  'tree-palm': 0.026,
  'tree-palmgroup': 0.02,
  'tree-dom': 0.018,
  'tree-tamarisk': 0.026,
  'tree-willow': 0.028,
  'tree-acacia': 0.013,
  'tree-thorn': 0.011,
  'tree-sycamore': 0.008,
  'tree-persea': 0.009,
  'tree-dead': 0.003,
  'plant-papyrus': 0.075,
  'plant-reed': 0.09,
  'plant-grass': 0.11,
  'plant-scrub': 0.03,
};

/** Metres in a tile. */
const METRES = 4.6;

/**
 * How far something leans at a moment, as a slope: tiles to the right for a tile of height on the screen. `tall` is
 * its height in tiles. A tree of ten metres goes to and fro in about two seconds, a tuft of grass in less than one.
 */
export function leanOf(
  bend: number,
  tall: number,
  own: number,
  x: number,
  y: number,
  weather: Weather,
  seconds: number,
): number {
  if (bend === 0) return 0;
  const blows = weather.wind * gust(x, y, seconds);
  const pace = (Math.PI * 2 * 1.5) / Math.sqrt(Math.max(0.6, tall * METRES));
  const swing =
    Math.sin(seconds * pace + own * Math.PI * 2) * 0.6 + Math.sin(seconds * pace * 0.61 + own * 11) * 0.4;
  // The wind itself holds it over to one side; across the picture only the part that blows east or west shows.
  return bend * blows * (0.75 * Math.cos(weather.heading) + 0.55 * swing);
}

export interface GrowthParts {
  photos: PictureStore<ImageBitmap, Photo>;
  wet: WetPictures;
  standing: SpritePool;
  shadows: Shadows;
  /** Where what stands is noted for the living who walk behind it, or null when there are none. */
  depth: StandingDepth | null;
}

export class GrowthLayer {
  /** Things in this frame that sway, or whose photograph has just come and rises, so that the scene has to be painted again. */
  swaying = 0;
  rising = 0;
  private f: Frame | null = null;
  private weather: Weather | null = null;
  private seconds = 0;
  /** How strongly standing plants are shown at this zoom, 0 to 1. */
  private plants = 0;

  constructor(private readonly p: GrowthParts) {}

  begin(f: Frame, weather: Weather): void {
    this.f = f;
    this.weather = weather;
    this.swaying = 0;
    this.rising = 0;
    this.seconds = f.o.timeMs / 1000;
    const zoom = f.view.tilePx / (TILE * f.vp.dpr);
    this.plants = Math.min(1, Math.max(0, (zoom - PLANTS_FROM) / (PLANTS_WHOLE - PLANTS_FROM)));
  }

  /** Whether plants are too small to be shown at this zoom, or something has been sown or flooded where this one stands. */
  private hides(g: Scenery, f: Frame): boolean {
    if (g.kind !== 'plant') return false;
    const { map } = f.s;
    const i = g.y * map.w + g.x;
    if (this.plants === 0 || !isWild(map, i)) return true;
    // Reeds and papyrus live in the water; grass and scrub go under in the flood.
    return map.water[i] === 1 && !WATERSIDE.has(g.name);
  }

  /**
   * Puts a tree or plant down in front of all that was put down before it. While its photograph is on its way the
   * place stays empty; false when there is none to be had.
   */
  put(g: Scenery): boolean {
    const { f, p } = this;
    if (!f || this.hides(g, f)) return true;
    const { files } = g;
    const box = files.look.b.idle;
    if (!box) return true;
    const px = f.view.tilePx;
    const { ppt } = files.drawing;
    const k = (px / ppt) * g.size;
    // The foot on the screen, on whole pixels, and in the photograph.
    const footX = Math.round((g.x + g.w * FOOT_X + g.dx) * px - f.view.left);
    const footY = Math.round((g.y + g.h - 1 + FOOT_Y + g.dy) * px - f.view.top);
    const inX = g.w * FOOT_X * ppt;
    const inY = (g.h - 1 + FOOT_Y) * ppt;
    if (!this.inView(f, files, footX, footY, inX, inY, k, g.size)) return true;
    const address = files.body.idle ?? '';
    const body = p.photos.want(address);
    const low = files.low ? p.photos.want(files.low) : null;
    if (!body) return p.photos.comes(address);
    const lean = this.lean(g, f);
    const risen = f.o.reducedMotion ? 1 : p.photos.risen(address);
    if (risen < 1) this.rising++;
    const strength = (g.kind === 'plant' ? this.plants : 1) * risen;
    this.putShadow(files, low, footX, footY, px, g.size, -lean * (LIFT / SHADOW_UP), strength);
    const { texture, left, top } = this.picture(g, files, body, low, box);
    const sprite = p.standing.put(texture, footX, footY, k);
    sprite.pivot.set(inX - left, inY - top);
    sprite.skew.set(-lean, 0);
    sprite.alpha = strength;
    if (strength === 1) {
      const foot = g.y + g.h - 1 + FOOT_Y + g.dy;
      p.depth?.upright(texture, footX - (inX - left) * k, footY - (inY - top) * k, k, foot);
    }
    return true;
  }

  private lean(g: Scenery, f: Frame): number {
    const bend = BENDS[g.name] ?? 0;
    const { weather } = this;
    if (bend === 0 || !weather || f.o.reducedMotion || f.view.tilePx < SWAY_PX) return 0;
    this.swaying++;
    return leanOf(bend, g.rise + 1, g.own, g.x, g.y, weather, this.seconds);
  }

  /** The photograph, or the same without the part that is under water. */
  private picture(
    g: Scenery,
    files: LookFiles,
    body: Photo,
    low: Photo | null,
    box: readonly [number, number, number, number],
  ): { texture: Texture; left: number; top: number } {
    const strip = files.look.low?.['flood-idle'];
    const { map } = (this.f as Frame).s;
    const wet = g.kind === 'tree' && low !== null && strip && map.water[g.y * map.w + g.x] === 1;
    if (!wet) return { texture: body.texture, left: box[0], top: box[1] };
    const cut = this.p.wet.get(files.body.idle ?? '', () => ({
      body: body.texture,
      bodyBox: box,
      work: null,
      workBox: undefined,
      strip: low.cell('flood-idle', strip),
      stripCell: strip,
      stripScale: files.drawing.ppt / files.drawing.small,
    }));
    return { texture: cut.texture, left: cut.x, top: cut.y };
  }

  private putShadow(
    { look, drawing }: LookFiles,
    low: Photo | null,
    footX: number,
    footY: number,
    px: number,
    size: number,
    skew: number,
    strength: number,
  ): void {
    const cell = look.low?.['shade-idle'];
    if (!cell || !low) return;
    const { small, w, h } = drawing;
    const sprite = this.p.shadows.pool.put(low.cell('shade-idle', cell), footX, footY, (px / small) * size);
    sprite.pivot.set(w * FOOT_X * small - cell[2], (h - 1 + FOOT_Y) * small - cell[3]);
    sprite.skew.set(skew, 0);
    sprite.alpha = strength;
  }

  /** Whether any of a photograph or its shadow is on the screen. */
  private inView(
    f: Frame,
    { look, drawing }: LookFiles,
    footX: number,
    footY: number,
    inX: number,
    inY: number,
    k: number,
    size: number,
  ): boolean {
    const { vp, view } = f;
    const over = (box: readonly number[], at: number, fx: number, fy: number, s: number): boolean => {
      const left = footX + ((box[at] as number) - fx) * s;
      const top = footY + ((box[at + 1] as number) - fy) * s;
      return (
        left < vp.pxW &&
        top < vp.pxH &&
        left + (box[at + 2] as number) * s > 0 &&
        top + (box[at + 3] as number) * s > 0
      );
    };
    if (look.b.idle && over(look.b.idle, 0, inX, inY, k)) return true;
    const shade = look.low?.['shade-idle'];
    const s = (view.tilePx / drawing.small) * size;
    const share = drawing.small / drawing.ppt;
    return shade !== undefined && over(shade, 2, inX * share, inY * share, s);
  }
}

/** Plants that stand in water by nature. */
const WATERSIDE: ReadonlySet<string> = new Set(['plant-papyrus', 'plant-reed', 'plant-lotus']);
