// SPDX-License-Identifier: GPL-3.0-or-later
//
// The scene: the map drawn by the graphics chip, with PixiJS, on a canvas of its own that lies just below
// the one the interface knows. Layers, back to front (docs/design/notes/pictures.md):
//
//   1. land and water (src/render/land/)
//   2. all shadows on the ground, as one layer (shadows.ts)
//   3. everything that stands: buildings and yards (buildings.ts), trees and plants (growth.ts), back of the map first
//   4. the living: people, beasts and boats (living.ts, src/render/live/), hidden by what stands before them
//   5. smoke (smoke.ts)
//
// Bodies that are still on their way are missing until they are here; only where they will never come, because this
// chip refuses them or a file cannot be had, do the old flat figures walk among what stands.
//
// It is painted only when something in it has changed, about thirty times a second while something moves,
// and never faster than the chip can follow (pace.ts). This file is loaded on its own, PixiJS with it, and
// only by a browser that knows WebGL 2; where it cannot be had, the old painting (flat.ts) goes on doing the
// whole work.
import 'pixi.js/unsafe-eval';
import { Container, WebGLRenderer } from 'pixi.js';
import type { Building, GameState, SimContext } from '../../core/types';
import type { Life } from '../../life/types';
import type { Actor } from '../actors';
import type { TileRect, Viewport } from '../camera';
import { DEVICE } from '../device';
import type { LiveFigures } from '../live';
import { loadPicture, PICTURES, PictureStore, pictureSet } from '../pictures';
import { FOOT_Y, type Scenery, SceneryList } from '../scenery';
import { stepOf, treeFrame } from '../sprites';
import type { Standing } from '../standing';
import type { Ghost } from '../types';
import { BuildingLayer } from './buildings';
import { tallestOf } from './flat';
import { FlatLand, type Land } from './flat-land';
import { GrowthLayer } from './growth';
import { SHADOW_RIGHT } from './light';
import { Living } from './living';
import { Fingerprint } from './marks';
import { type Cause, ChipQueue, Pace } from './pace';
import { SpritePool } from './pool';
import { Shadows } from './shadows';
import { Smoke } from './smoke';
import { type Drawn, StandIns } from './stand-ins';
import { Photo, pictureTexture } from './textures';
import type { Frame, Town, Visitor } from './town';
import { WetMaker, WetPictures } from './wet';

/** Shown beyond the edges of the map. */
const SURROUND = 0x241b14;
/** One point of the canvas, read back. */
const POINT = new Uint8Array(4);
/** Bytes of photographs kept on the chip before those shown longest ago are dropped. */
const PHOTO_BUDGET = 112 * 1024 * 1024;

/** The living wait until the land has been painted with its pictures, but no longer than this: on a bad line these may never come. */
const LAND_FIRST_MS = 10_000;

/** How strongly yards and low walls are shown while the player looks for a place to build. */
const YARDS_ASIDE = 0.34;

/** The land's own package, once it is there; the old painting of the land stands in for it till then. */
const LANDS = import.meta.glob<{ createLand?(renderer: WebGLRenderer): Land }>('../land/index.ts', {
  eager: true,
});

function openLand(renderer: WebGLRenderer): Land {
  const make = LANDS['../land/index.ts']?.createLand;
  return make ? make(renderer) : new FlatLand();
}

/** Figures for the read-out and for tests. */
export interface SceneFigures {
  /** Photographs on the chip, their bytes, and those asked for and not here yet, the land counted as one. */
  photos: number;
  bytes: number;
  waiting: number;
  /** Old drawings on the chip. */
  drawings: number;
  /** Buildings shown by a photograph, and by an old drawing, in the last picture. */
  photographed: number;
  drawn: number;
  /** Trees and buildings in the last picture, and pictures painted since the scene was opened. */
  standing: number;
  painted: number;
  /** The living layer's own figures, or null where there is none. */
  living: LiveFigures | null;
}

/** Opens a scene below a canvas, or answers null where the page cannot have one. `lost` is called when the chip takes it away. */
export async function openScene(
  above: HTMLCanvasElement,
  town: Town,
  life: Life,
  lost: () => void,
): Promise<Scene | null> {
  const canvas = document.createElement('canvas');
  canvas.className = 'map-scene';
  // The map is described in words elsewhere; this is only its picture.
  canvas.setAttribute('aria-hidden', 'true');
  // Asked for here and not by Pixi, which would make do with WebGL 1.
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    // Nothing drawn here needs one, though Pixi says in the console that it would like it. The Android
    // emulator cannot make one of the screen's size, and then shows no map at all.
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
  });
  if (!context) return null;
  const renderer = new WebGLRenderer();
  try {
    await renderer.init({
      canvas,
      context,
      width: 1,
      height: 1,
      resolution: 1,
      antialias: false,
      backgroundColor: SURROUND,
      backgroundAlpha: 1,
      // Only what is named in this folder's imports is used; nothing is fetched behind our back.
      manageImports: false,
      // The stores here count their own memory.
      gcActive: false,
    });
    return new Scene(above, canvas, renderer, town, life, lost);
  } catch (error) {
    console.warn('The map is drawn without the graphics chip.', error);
    return null;
  }
}

export class Scene implements Visitor {
  readonly figures: SceneFigures = {
    photos: 0,
    bytes: 0,
    waiting: 0,
    drawings: 0,
    photographed: 0,
    drawn: 0,
    standing: 0,
    painted: 0,
    living: null,
  };

  private readonly root = new Container();
  private readonly standing = new SpritePool();
  private readonly haze = new SpritePool();
  private readonly land: Land;
  private readonly shadows: Shadows;
  private readonly smoke: Smoke;
  private readonly photos: PictureStore<ImageBitmap, Photo>;
  private readonly standIns: StandIns;
  private readonly wet: WetPictures;
  private readonly buildings: BuildingLayer;
  private readonly growth: GrowthLayer;
  private readonly living: Living;
  private readonly scenery = new SceneryList();

  /** What the player's hand changes in the picture, and what the game changes by itself. */
  private readonly hand = new Fingerprint();
  private readonly news = new Fingerprint();
  /** Whether either has changed since the last picture, and how soon that has to be seen. */
  private changed = true;
  private cause: Cause = 'empty';
  private readonly area: TileRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private items: Standing[] | null = null;
  /** Most tiles anything on the map rises above its footprint. */
  private tallest = 1;
  private f: Frame | null = null;
  private readonly pace: Pace;
  /** Raised when a picture has arrived. */
  private arrived = 0;
  private trees = 0;
  /** Old flat figures and boats in the last picture. */
  private walkers = 0;
  /** When the scene was first looked at, and whether the whole land has been painted since, or was waited for long enough. */
  private since = -1;
  private landed = false;
  private closed = false;
  /** Whether a picture of the canvas's present size has been seen to arrive on it; or not to. */
  private arrives: boolean | null = null;

  constructor(
    above: HTMLCanvasElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly renderer: WebGLRenderer,
    private readonly town: Town,
    life: Life,
    private readonly lost: () => void,
  ) {
    const chip = {
      upload: (source: Parameters<typeof renderer.texture.initSource>[0]) =>
        renderer.texture.initSource(source),
    };
    this.photos = new PictureStore<ImageBitmap, Photo>({
      load: loadPicture,
      make: (picture, address) => {
        // The sheets of shadows are shown at about their own size and must not run into each other; those that
        // say what stands in front hold numbers, which must not be mixed at all.
        const texture = pictureTexture(picture, !address.includes('-low'), address.includes('-front'));
        chip.upload(texture.source);
        return new Photo(texture);
      },
      free: (photo) => photo.destroy(),
      budget: PHOTO_BUDGET,
      arrived: () => {
        this.arrived++;
      },
    });
    this.pace = new Pace(new ChipQueue(renderer.gl as WebGL2RenderingContext), (ms) => this.living.took(ms));
    this.standIns = new StandIns(chip);
    this.wet = new WetPictures(new WetMaker(renderer));
    this.land = openLand(renderer);
    this.shadows = new Shadows(renderer);
    this.living = new Living(renderer, this.shadows, life);
    this.smoke = new Smoke(this.haze, this.shadows.pool, chip);
    this.buildings = new BuildingLayer({
      photos: this.photos,
      standIns: this.standIns,
      wet: this.wet,
      town,
      standing: this.standing,
      shadows: this.shadows,
      smoke: this.smoke,
      depth: this.living.standing,
    });
    this.growth = new GrowthLayer({
      photos: this.photos,
      wet: this.wet,
      standing: this.standing,
      shadows: this.shadows,
      depth: this.living.standing,
    });
    this.root.addChild(this.land.node, this.shadows.node, this.standing.node);
    if (this.living.node) this.root.addChild(this.living.node);
    this.root.addChild(this.haze.node);
    canvas.addEventListener('webglcontextlost', this.onLost);
    above.before(canvas);
  }

  /** True once the chip has taken the context away, or shows nothing: the scene is of no more use and has to be destroyed. */
  get dead(): boolean {
    return this.closed || this.arrives === false || this.renderer.gl.isContextLost();
  }

  resize(vp: Viewport): void {
    // Set here too, so that the scene lies right on pages that do not have the app's style sheet.
    const { style } = this.canvas;
    style.position = 'absolute';
    style.left = '0';
    style.top = '0';
    style.pointerEvents = 'none';
    style.width = `${vp.cssW}px`;
    style.height = `${vp.cssH}px`;
    if (vp.pxW === 0 || vp.pxH === 0) return;
    this.renderer.resize(vp.pxW, vp.pxH, 1);
    this.shadows.resize(vp.pxW, vp.pxH);
    this.living.resize(vp.pxW, vp.pxH);
    this.changed = true;
    this.cause = 'empty';
    this.arrives = null;
  }

  /** Whether the player has moved something that the scene does not show yet, because the chip is still busy. */
  get behind(): boolean {
    return this.cause !== 'turn';
  }

  /**
   * Fetches the photographs of all that stands on the map and of the ground, and then of all that the
   * mission lets the player build. The promise is kept when what stands there now can be shown.
   */
  async prepare(s: GameState, ctx: SimContext): Promise<void> {
    const set = pictureSet(PICTURES, s, ctx.mission, this.scenery.of(s, ctx));
    const first = this.photos.order(set.first);
    void this.photos.order(set.later);
    await Promise.all([first, this.land.prepare(), this.living.prepare()]);
  }

  /** Paints the scene if anything in it has changed or moves, and the chip has room for a picture. Returns whether it did. */
  paint(f: Frame): boolean {
    this.notice(f);
    if (!this.pace.due(f.now, this.cause)) return false;
    this.pace.asked(f.now);
    const landMoved = this.land.update({
      state: f.s,
      ctx: f.ctx,
      view: {
        left: f.view.left,
        top: f.view.top,
        tile: f.view.tilePx,
        width: f.vp.pxW,
        height: f.vp.pxH,
        share: f.vp.share,
      },
      timeMs: f.o.timeMs,
      dayFraction: f.o.dayFraction,
      reducedMotion: f.o.reducedMotion,
    });
    // The land has just found out that this device draws without a chip. Whoever holds the canvas makes it
    // coarser before anything more is painted.
    if (DEVICE.slow && f.vp.dpr > 1) return false;
    // While the land is painted for the first time, and its pace measured, the chip has enough to do; the map
    // is still hidden then.
    if (this.since < 0) this.since = f.now;
    this.landed ||= this.land.settled || f.now - this.since > LAND_FIRST_MS;
    this.living.ask();
    const stirred = this.landed && this.living.update(f);
    this.figures.waiting = this.waiting;
    if (!this.changed && !landMoved && !stirred && !this.moves(f)) return false;
    this.changed = false;
    this.cause = 'turn';
    this.paintNow(f);
    this.pace.painted(f.now);
    return true;
  }

  /** Forgets what was on the map, before another game is shown. The photographs are kept. */
  reset(): void {
    this.buildings.reset();
    this.scenery.reset();
    this.standIns.reset();
    this.living.reset();
    this.items = null;
    this.hand.forget();
  }

  /** Whether there are living bodies that can be tapped. */
  get peopled(): boolean {
    return this.living.shown;
  }

  destroy(): void {
    if (this.closed) return;
    this.closed = true;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.photos.reset();
    this.standIns.reset();
    this.wet.destroy();
    this.smoke.destroy();
    this.land.destroy();
    this.living.destroy();
    this.shadows.destroy();
    this.standing.destroy();
    this.haze.destroy();
    this.root.destroy({ children: true });
    this.renderer.destroy();
    this.canvas.remove();
    // Give the screen-sized backing store back at once.
    this.canvas.width = 0;
    this.canvas.height = 0;
  }

  // ------------------------------------------------------------------ back to front

  tree(item: Standing): void {
    const { f } = this;
    const { grown } = item;
    if (!f || !grown) return;
    if (grown.kind === 'piece') this.yard(grown);
    else if (!this.growth.put(grown) && grown.kind === 'tree') this.oldTree(f, item);
  }

  /** An old drawing for a tree whose photograph cannot be had. */
  private oldTree(f: Frame, item: Standing): void {
    const { view, o } = f;
    const d = this.standIns.tree(item.variant, treeFrame(o.timeMs, item.sway, o.reducedMotion));
    const x = item.x * view.tilePx - view.left;
    const y = item.y * view.tilePx - view.top;
    // The foot of the trunk stands in the middle of the tile, a little above its south edge.
    if (!this.putDrawing(d, x, y, 0.5, FOOT_Y)) return;
    this.trees++;
    const k = view.tilePx / d.px;
    const [left, top] = [Math.round(x - d.ox * k), Math.round(y - d.oy * k)];
    this.living.standing?.upright(d.texture, left, top, k, item.y + FOOT_Y);
  }

  /** A yard, an oven or a low wall. It steps back while the player places something, and is gone where that would stand. */
  private yard(g: Scenery): void {
    const { f } = this;
    const ghost = f?.o.ghost;
    if (!f || !ghost) {
      this.buildings.putYard(g, 1);
      return;
    }
    if (ghost.kind === 'building') {
      const { w, h } = f.ctx.content.buildings[ghost.b];
      const over = g.x < ghost.x + w && g.x + g.w > ghost.x && g.y < ghost.y + h && g.y + g.h > ghost.y;
      if (over) return;
    }
    this.buildings.putYard(g, YARDS_ASIDE);
  }

  building(b: Building): void {
    this.buildings.put(b);
  }

  actor(a: Actor): void {
    const { f } = this;
    if (!f || this.living.replaces(a.person ? 'people' : 'boats')) return;
    this.walkers++;
    const x = Math.round(a.x * f.view.tilePx) - f.view.left;
    const y = Math.round(a.y * f.view.tilePx) - f.view.top;
    if (a.person)
      this.putDrawing(this.standIns.person(a.person, a.facing, stepOf(a.phase), a.look ?? 0), x, y, 0, 0);
    else if (a.boat) this.putDrawing(this.standIns.boat(a.boat, a.facing, a.phase), x, y, 0, 0);
  }

  // ------------------------------------------------------------------ helpers

  /**
   * Puts an old drawing down with its origin at (x, y), and its shadow, which falls from the point where it
   * stands: `footX`, `footY` tiles from the origin. False if it is off the screen.
   */
  private putDrawing(d: Drawn, x: number, y: number, footX: number, footY: number): boolean {
    const { f } = this;
    if (!f) return false;
    const px = f.view.tilePx;
    // Room for the drawing and for the shadow beside it.
    if (x < -3 * px || x > f.vp.pxW + 2 * px || y < -2 * px || y > f.vp.pxH + 3 * px) return false;
    const k = px / d.px;
    this.shadows.ofDrawing(
      d.texture,
      x + footX * px,
      y + footY * px,
      k,
      d.ox + footX * d.px,
      d.oy + footY * d.px,
    );
    this.standing.put(d.texture, Math.round(x - d.ox * k), Math.round(y - d.oy * k), k);
    return true;
  }

  private paintNow(f: Frame): void {
    this.f = f;
    this.trees = 0;
    this.walkers = 0;
    this.town.gather(f, this.scenery.of(f.s, f.ctx));
    this.measure();
    this.photos.beginFrame();
    this.wet.beginFrame();
    this.standIns.beginFrame(f.view.tilePx);
    this.shadows.pool.begin();
    this.standing.begin();
    this.smoke.begin();
    this.living.begin();
    this.buildings.begin(f);
    this.growth.begin(f, this.living.weather);
    const standing = this.town.visit(this.widened(f.tiles), this.tallest, this);
    this.buildings.end();
    // Smoke casts a shadow too, so it has to be put down before that layer is drawn.
    this.smoke.fill(f, this.living.weather);
    this.standing.end();
    this.shadows.pool.end();
    this.shadows.render();
    // The living look at their feet whether they stand in the shade, so the shadows come first.
    this.living.draw(f);
    this.renderer.render({ container: this.root });
    this.arrives ??= this.hasArrived();
    this.photos.endFrame();
    this.wet.endFrame();
    this.standIns.endFrame();
    this.keepFigures(standing);
  }

  /** What is still on its way or being painted, the land counted as one. */
  private get waiting(): number {
    return this.photos.pending + (this.land.settled ? 0 : 1) + this.living.waiting;
  }

  /**
   * Whether the canvas has taken the picture. A chip may accept every order and show nothing, when it could
   * not make a canvas of this size. The canvas has no see-through parts, so any point that was painted is
   * opaque; one that could not be read stays empty.
   */
  private hasArrived(): boolean {
    const { gl } = this.renderer;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, POINT.fill(0));
    if (POINT[3] === 255 || gl.isContextLost()) return true;
    console.warn('The graphics chip shows nothing on a canvas of this size.');
    return false;
  }

  private keepFigures(standing: number): void {
    const { figures: to, photos } = this;
    const { pictures, bytes } = photos.size;
    to.photos = pictures;
    to.bytes = bytes;
    to.waiting = this.waiting;
    to.living = this.living.figures;
    to.drawings = this.standIns.count;
    to.photographed = this.buildings.photographed;
    to.drawn = this.buildings.drawn;
    to.standing = standing;
    to.painted++;
  }

  /** The tiles in view and those beside them whose things may cast a shadow into view. */
  private widened(tiles: TileRect): TileRect {
    const { area } = this;
    const reach = Math.ceil(this.tallest * SHADOW_RIGHT) + 1;
    area.x0 = tiles.x0 - reach;
    area.x1 = tiles.x1 + 1;
    area.y0 = tiles.y0;
    area.y1 = tiles.y1 + 1;
    return area;
  }

  private measure(): void {
    const { items } = this.town.standing;
    if (this.items === items) return;
    this.items = items;
    this.tallest = tallestOf(items);
  }

  /** Notes whether the scene looks different now even if nothing in it moved, and how soon that has to be seen. */
  private notice(f: Frame): void {
    const { s, view, vp, o } = f;
    const { map } = s;
    const byHand = this.hand.changed(
      s,
      map.rev,
      view.tilePx,
      view.left,
      view.top,
      vp.pxW,
      vp.pxH,
      o.reducedMotion,
      o.markedBeing ?? 0,
      o.crowd ?? 'all',
      ...ghostPlace(o.ghost),
    );
    // A photograph that has arrived is no reason for a picture of its own: on a slow device hundreds of them
    // would each ask for one.
    const byItself = this.news.changed(
      s.day,
      map.cropRev,
      map.waterRev,
      this.arrived,
      this.photos.givenUp,
      conditionOf(s.buildings),
    );
    if (byHand && this.cause === 'turn') this.cause = 'hand';
    this.changed ||= byHand || byItself;
  }

  /** Whether something in the last picture moves: people, boats, leaves, smoke, or water climbing a wall. */
  private moves(f: Frame): boolean {
    if (this.buildings.fading || this.growth.rising > 0 || this.standIns.behind || this.wet.behind)
      return true;
    if (f.o.reducedMotion) return false;
    return this.trees > 0 || this.growth.swaying > 0 || this.walkers > 0 || this.smoke.plumes > 0;
  }

  private readonly onLost = (event: Event): void => {
    event.preventDefault();
    this.lost();
  };
}

/** What of the thing in hand changes the scene below it: whether there is one, and where a building would stand. */
function ghostPlace(ghost: Ghost | null): readonly [string, number, number] {
  if (!ghost) return ['', 0, 0];
  return ghost.kind === 'building' ? [ghost.b, ghost.x, ghost.y] : [ghost.tool, 0, 0];
}

/** One number for the state all buildings are in: it changes when any of them is shown differently. */
export function conditionOf(buildings: readonly Building[]): number {
  let n = buildings.length;
  for (const b of buildings) {
    const now = (b.active ? 1 : 0) + (b.paused ? 2 : 0) + (b.level ?? 0) * 4 + (b.stage ?? 0) * 32;
    n = Math.imul(n ^ now ^ (Math.round(b.hp) << 10) ^ (Math.round(b.built * 1000) << 17), 0x01000193) + b.id;
  }
  return n | 0;
}
