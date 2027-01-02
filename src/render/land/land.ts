// SPDX-License-Identifier: GPL-3.0-or-later
//
// The land and the water of the map, painted by the graphics chip (docs/design/notes/pictures.md, "The
// land"). Two shaders do the work. The first paints the dry land (land-glsl.ts) into a picture that is
// kept: when the map moves only the strips that come into view are painted, and when the player builds,
// only the tiles that changed. The second (water-glsl.ts) shows that picture and lays the water over it;
// it runs whenever the water has moved on, about thirty times a second.
import 'pixi.js/mesh';
import {
  Buffer,
  BufferUsage,
  Container,
  Geometry,
  Mesh,
  RenderTexture,
  Shader,
  Sprite,
  type TextureSource,
  UniformGroup,
  type WebGLRenderer,
} from 'pixi.js';
import { dayOfYear } from '../../core/calendar';
import { plotsOf } from '../../core/plots';
import type { GameState, MapState, SimContext } from '../../core/types';
import { Terrain } from '../../core/types';
import { DEVICE } from '../device';
import type { Block } from './blocks';
import { Cells } from './cells';
import { byteTexture, halfTexture, uploadBlock } from './chip';
import { CLOUD_SIZE, theCloud } from './cloud';
import { regionOf } from './desert';
import { type Form, theForm } from './form';
import { GroundStore } from './ground-store';
import { PICTURE, SPAN } from './grounds';
import { LAND_FRAGMENT, LAND_VERTEX } from './land-glsl';
import { type Landing, STAIRS, theLandings } from './landings';
import { BLOCK, LINE_SCALE, Lines } from './lines';
import { chooseQuality, hopeless, middle, type Quality, qualityOn, stepsIn } from './pace';
import { type Rect, Ring } from './ring';
import { algaeOf, bakedOf, Floor, RiverGauge, siltOf } from './tide';
import { WATER_FRAGMENT, WATER_VERTEX } from './water-glsl';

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
  /** Put at the bottom of the scene, in device pixels of the screen. */
  readonly node: Container;
  /** True when the scene has to be painted again. */
  update(input: LandInput): boolean;
  /** Kept when the land can be shown as it is meant to look, or as well as it ever will. Never breaks. */
  prepare(): Promise<void>;
  /** False while something is still being read or drawn, so that the next picture will look different. */
  readonly settled: boolean;
  destroy(): void;
}

export interface LandOptions {
  /** Paints at this share of full resolution instead of finding out what the device can do. */
  quality?: Quality;
}

/** Shown beyond the edges of the map (the same as in src/render/index.ts), 0 to 1. */
const BEYOND = [0x24 / 255, 0x1b / 255, 0x14 / 255] as const;
/** The water moves on after this many milliseconds. */
const WATER_MS = 30;
/** Most blocks painted at once; a window has four strips, each cut in four at worst, and stale bands. */
const QUADS = 40;
/** Painted pixels beyond each side of the window, so that small moves need no painting at all. */
const RIM = 24;
/** What a new day changes a little everywhere is painted into the picture in this many bands, on a quick device one with each frame. */
const BANDS = 8;
/** What is built or changes on one tile is seen this far beyond it, in tiles. */
const BLEED = 1.5;
/** The side of the patch that a device is tried on before it paints a whole screen, in painted pixels. */
const PATCH = 256;
/** So often a device may try to paint the patch quickly enough. The page is still busy then, and one hiccup says nothing. */
const TRIES = 3;

/** The choice of quality is kept while the program runs. */
let chosen: Quality | null = null;

/** Everything on the chip that belongs to one map. */
interface MapTextures {
  form: Form;
  kinds: TextureSource;
  stone: TextureSource;
  relief: TextureSource;
  tiles: ReturnType<typeof byteTexture>;
  soil: ReturnType<typeof byteTexture>;
  lines: ReturnType<typeof byteTexture>;
  floor: ReturnType<typeof halfTexture>;
}

export class PaintedLand implements Land {
  readonly node = new Container();
  /** For the read-out and the measurements of the development page. */
  readonly figures = { painted: 0, blocks: 0, quality: 1 as number };

  private readonly grounds: GroundStore;
  private readonly cloud: TextureSource;
  private readonly ring = new Ring();
  private readonly gauge = new RiverGauge();
  private readonly window: Rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** The tiles whose changes can be seen in the window. */
  private readonly inView: Block = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private readonly rects: Rect[] = [];

  private map: MapState | null = null;
  private terrain: Uint8Array | null = null;
  private cells: Cells | null = null;
  private lines: Lines | null = null;
  private floor: Floor | null = null;
  private textures: MapTextures | null = null;
  private seen = { rev: -1, cropRev: -1, day: -1 };

  private quality: Quality = 1;
  private readonly fixed: Quality | undefined;
  private tile = 0;
  /** Painted pixels a tile in the kept picture; 0 before the first. */
  private painted = 0;
  private picture: RenderTexture | null = null;
  /** On a slow device the water is painted small too, and shown enlarged. */
  private small: RenderTexture | null = null;
  private smallSprite: Sprite | null = null;

  private readonly corners = new Float32Array(QUADS * 4 * 4);
  private readonly cornerBuffer: Buffer;
  private readonly landUniforms = new UniformGroup({
    uMap: { value: new Float32Array(2), type: 'vec2<f32>' },
    uLod: { value: 0, type: 'f32' },
    uBaked: { value: 1, type: 'f32' },
    uHoed: { value: 0, type: 'f32' },
    uRockTint: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
    uDrift: { value: 0, type: 'f32' },
    uStairs: { value: new Float32Array(STAIRS * 4), type: 'vec4<f32>', size: STAIRS },
  });
  private readonly waterUniforms = new UniformGroup({
    uScreen: { value: new Float32Array(2), type: 'vec2<f32>' },
    uMap: { value: new Float32Array(2), type: 'vec2<f32>' },
    uCorner: { value: new Float32Array(2), type: 'vec2<f32>' },
    uRing: { value: new Float32Array(2), type: 'vec2<f32>' },
    uBeyond: { value: new Float32Array(BEYOND), type: 'vec3<f32>' },
    uTile: { value: 32, type: 'f32' },
    uLevel: { value: 0, type: 'f32' },
    uSilt: { value: 0, type: 'f32' },
    uAlgae: { value: 0, type: 'f32' },
    uTime: { value: 0, type: 'f32' },
    uLod: { value: 0, type: 'f32' },
  });
  private readonly painter: Mesh<Geometry, Shader>;
  private readonly water: Mesh<Geometry, Shader>;
  /** What is painted into a picture hangs in a stage of its own: Pixi forgets the blend mode of a bare mesh. */
  private readonly landStage = new Container();
  private readonly waterStage = new Container();

  private waterAt = Number.NEGATIVE_INFINITY;
  private waterClock = 0;
  private lastMs = 0;
  private wetInView = true;
  private lookedAt = '';
  /** Whether the device has been tried on a patch. */
  private tried = false;
  private readonly restored = { contextChange: (): void => this.refill() };

  constructor(
    private readonly renderer: WebGLRenderer,
    options: LandOptions = {},
  ) {
    this.fixed = options.quality;
    this.quality = options.quality ?? chosen ?? 1;
    this.grounds = new GroundStore(renderer);
    this.cloud = byteTexture(theCloud(), CLOUD_SIZE, CLOUD_SIZE, true);
    this.cloud.addressMode = 'repeat';
    this.cloud.autoGenerateMipmaps = true;
    this.cloudCopies();
    this.cornerBuffer = new Buffer({
      data: this.corners,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
      label: 'land blocks',
    });
    this.painter = this.makePainter();
    this.water = this.makeWater();
    this.landStage.addChild(this.painter);
    this.node.addChild(this.water);
    renderer.runners.contextChange.add(this.restored);
  }

  update(input: LandInput): boolean {
    const { state, view, timeMs, reducedMotion } = input;
    const { map } = state;
    if (view.width === 0 || view.height === 0) return false;
    const gap = timeMs - this.lastMs;
    const dt = Math.min(100, Math.max(0, gap));
    this.lastMs = timeMs;
    const fresh = this.adopt(map, state.missionId);
    let changed = fresh;
    if (this.grounds.take(performance.now())) {
      this.ring.strike(this.window);
      changed = true;
    }
    this.fitQuality(view);
    this.fit(view);
    this.readMap(state, fresh);
    if (this.keepLines(view)) changed = true;
    if (!this.judged && !this.tried) this.tryPatch(view);
    if (this.paint(view, stepsIn(gap, BANDS))) changed = true;

    const still = reducedMotion || fresh;
    const floor = this.floor as Floor;
    if (floor.follow(map, dt, still)) {
      this.textures?.floor.update();
      changed = true;
    }
    const levelMoved = this.gauge.follow(state, input.dayFraction, timeMs, still);
    this.lookForWater(map, view);
    if (!reducedMotion && this.wetInView) this.waterClock += dt;
    const flows = !reducedMotion && this.wetInView && timeMs - this.waterAt >= WATER_MS;
    if (this.setWater(state, view) || (levelMoved && this.wetInView)) changed = true;
    if (!changed && !flows) return false;
    this.waterAt = timeMs;
    this.paintSmall(view);
    return true;
  }

  prepare(): Promise<void> {
    return this.grounds.read;
  }

  /** Whether the quality is settled, so that nothing has to be measured any more. */
  get judged(): boolean {
    return this.fixed !== undefined || chosen !== null;
  }

  /** True when nothing is left to be read, drawn or painted. */
  get settled(): boolean {
    return this.grounds.settled && !this.ring.pending && (this.lines?.nextStale(0, 0) ?? -1) < 0;
  }

  destroy(): void {
    this.renderer.runners.contextChange.remove(this.restored);
    this.dropMap();
    this.grounds.destroy();
    this.cloud.destroy();
    this.picture?.destroy(true);
    this.small?.destroy(true);
    this.landStage.destroy({ children: true });
    this.waterStage.destroy({ children: true });
    this.node.destroy({ children: true });
    this.picture = this.small = null;
  }

  // ------------------------------------------------------------------ the map

  /** Takes in another map. True if it was a new one. */
  private adopt(map: MapState, missionId: string): boolean {
    if (map.terrain === this.terrain) {
      this.map = map;
      return false;
    }
    this.dropMap();
    this.map = map;
    this.terrain = map.terrain;
    const form = theForm(map);
    this.cells = new Cells(map.w, map.h, plotsOf(map, missionId));
    this.lines = new Lines(map);
    this.floor = new Floor(map);
    this.textures = {
      form,
      kinds: byteTexture(form.kinds, form.w, form.h, true),
      stone: byteTexture(form.stone, form.w, form.h, true),
      relief: halfTexture(form.relief, form.w, form.h),
      tiles: byteTexture(this.cells.tiles, map.w, map.h, false),
      soil: byteTexture(this.cells.soil, map.w, map.h, true),
      lines: byteTexture(this.lines.data, this.lines.w, this.lines.h, true),
      floor: halfTexture(this.floor.data, map.w, map.h),
    };
    this.seen = { rev: -1, cropRev: -1, day: -1 };
    this.lookedAt = '';
    const { resources: land } = this.painter.shader as Shader;
    const { resources: water } = this.water.shader as Shader;
    land.uKinds = this.textures.kinds;
    land.uStone = this.textures.stone;
    land.uRelief = this.textures.relief;
    land.uTiles = this.textures.tiles;
    land.uSoil = this.textures.soil;
    land.uLines = this.textures.lines;
    water.uRelief = this.textures.relief;
    water.uKinds = this.textures.kinds;
    water.uFloor = this.textures.floor;
    for (const { uniforms } of [this.landUniforms, this.waterUniforms]) {
      (uniforms.uMap as Float32Array).set([map.w, map.h]);
    }
    this.landUniforms.uniforms.uHoed = plotsOf(map, missionId).hoed ? 1 : 0;
    const region = regionOf(missionId);
    (this.landUniforms.uniforms.uRockTint as Float32Array).set(region.rock);
    this.landUniforms.uniforms.uDrift = region.drift;
    this.ring.forget();
    return true;
  }

  private dropMap(): void {
    const t = this.textures;
    if (!t) return;
    // Shaders may not hold on to textures that are gone.
    const { resources: land } = this.painter.shader as Shader;
    const { resources: water } = this.water.shader as Shader;
    for (const name of ['uKinds', 'uStone', 'uRelief', 'uTiles', 'uSoil', 'uLines']) land[name] = this.cloud;
    water.uRelief = water.uKinds = water.uFloor = this.cloud;
    for (const source of [t.kinds, t.stone, t.relief, t.tiles, t.soil, t.lines, t.floor]) source.destroy();
    this.textures = null;
    this.terrain = null;
  }

  /** Packs what has changed on the map since the last frame, and marks where the land looks different. */
  private readMap(s: GameState, fresh: boolean): void {
    const { map } = s;
    const { seen, cells, textures, lines } = this;
    if (!cells || !textures || !lines) return;
    const built = map.rev !== seen.rev;
    const grown = map.cropRev !== seen.cropRev;
    const newDay = s.day !== seen.day;
    if (!built && !grown && !newDay) return;
    seen.rev = map.rev;
    seen.cropRev = map.cropRev;
    seen.day = s.day;
    this.landUniforms.uniforms.uBaked = bakedOf(dayOfYear(s.day));
    if (built) {
      lines.notice(map, s.buildings);
      this.readStairs(theLandings(map, s.buildings), fresh);
    }
    cells.pack(map, this.tilesInView(), dayOfYear(s.day));
    if (cells.changed) textures.tiles.update();
    if (cells.soilChanged) textures.soil.update();
    if (fresh) return;
    cells.struck.forEach((b) => {
      this.repaintTiles(b.x0, b.y0, b.x1, b.y1);
    });
    if (newDay && (cells.changed || cells.soilChanged)) this.ring.renew(this.window, BANDS);
  }

  /** The steps of the river's gauges are no line of the map: the painter is told where each begins and ends. */
  private readStairs(landings: readonly Landing[], fresh: boolean): void {
    const all = this.landUniforms.uniforms.uStairs as Float32Array;
    const before = all.slice();
    all.fill(0);
    landings
      .filter((l) => l.stair)
      .slice(0, STAIRS)
      .forEach(({ way: [top, foot] }, k) => {
        all.set([top.x, top.y, foot.x - top.x, foot.y - top.y], k * 4);
      });
    if (fresh) return;
    for (let o = 0; o < all.length; o += 4) {
      if ([0, 1, 2, 3].every((k) => all[o + k] === before[o + k])) continue;
      for (const list of [before, all]) {
        const [x, y, dx, dy] = list.subarray(o, o + 4);
        if (dx !== 0 || dy !== 0)
          this.repaintTiles(
            Math.min(x, x + dx),
            Math.min(y, y + dy),
            Math.max(x, x + dx),
            Math.max(y, y + dy),
          );
      }
    }
  }

  private tilesInView(): Block {
    const { inView, window, scale } = this;
    inView.x0 = Math.floor(window.x0 / scale - BLEED);
    inView.y0 = Math.floor(window.y0 / scale - BLEED);
    inView.x1 = Math.ceil(window.x1 / scale + BLEED);
    inView.y1 = Math.ceil(window.y1 / scale + BLEED);
    return inView;
  }

  /** Draws lines that are out of date: all in view at once for a new map, else a block with each frame. */
  private keepLines(view: LandView): boolean {
    const { lines, map, textures } = this;
    if (!lines || !map || !textures) return false;
    const x = (view.left + view.width / 2) / view.tile;
    const y = (view.top + view.height / 2) / view.tile;
    const first = this.ring.isEmpty;
    let drawn = false;
    for (let k = first ? 64 : 1; k > 0; k--) {
      const block = lines.nextStale(x, y);
      if (block < 0) break;
      lines.draw(map, block);
      const c = block % lines.columns;
      const r = (block - c) / lines.columns;
      const side = BLOCK * LINE_SCALE;
      const w = Math.min(side, lines.w - c * side);
      const h = Math.min(side, lines.h - r * side);
      if (first) textures.lines.update();
      else uploadBlock(this.renderer, textures.lines, c * side, r * side, w, h);
      this.repaintTiles(c * BLOCK, r * BLOCK, (c + 1) * BLOCK, (r + 1) * BLOCK);
      drawn = true;
    }
    return drawn;
  }

  // ------------------------------------------------------------------ the picture of the land

  private get scale(): number {
    return this.tile * this.quality;
  }

  private repaintTiles(x0: number, y0: number, x1: number, y1: number): void {
    const s = this.scale;
    this.ring.strike({
      x0: Math.floor((x0 - BLEED) * s),
      y0: Math.floor((y0 - BLEED) * s),
      x1: Math.ceil((x1 + BLEED) * s),
      y1: Math.ceil((y1 + BLEED) * s),
    });
  }

  /** Takes up the quality that has been chosen, as far as it suits the canvas. */
  private fitQuality(view: LandView): void {
    this.quality = this.fixed ?? qualityOn(view.share ?? 1, chosen ?? 1);
    this.figures.quality = this.quality;
  }

  /** Brings the kept picture to the screen's size and zoom. */
  private fit(view: LandView): void {
    const q = this.quality;
    const width = Math.ceil(view.width * q) + RIM * 2 + 2;
    const height = Math.ceil(view.height * q) + RIM * 2 + 2;
    if (!this.picture || this.ring.width !== width || this.ring.height !== height) {
      this.picture?.destroy(true);
      this.picture = RenderTexture.create({
        width,
        height,
        resolution: 1,
        antialias: false,
        scaleMode: 'linear',
        addressMode: 'repeat',
      });
      this.picture.source.autoGarbageCollect = false;
      this.ring.resize(width, height);
      (this.water.shader as Shader).resources.uLand = this.picture.source;
    }
    this.tile = view.tile;
    // A coarser canvas with a finer picture on it needs no new one: what counts is the size of a painted tile.
    if (this.painted !== this.scale) {
      this.painted = this.scale;
      this.ring.forget();
    }
  }

  /** Paints what is missing in the kept picture, and of what is out of date so many bands. True if anything was. */
  private paint(view: LandView, bands = 1): boolean {
    const { ring, window, rects, picture, quality: q } = this;
    if (!picture) return false;
    const x0 = Math.floor(view.left * q);
    const y0 = Math.floor(view.top * q);
    const wide = Math.ceil(view.width * q) + 2;
    const high = Math.ceil(view.height * q) + 2;
    // The window moves in steps of the rim, so that most frames of a slow drag paint nothing.
    if (ring.isEmpty || x0 < window.x0 || x0 + wide > window.x1 || y0 < window.y0 || y0 + high > window.y1) {
      window.x0 = x0 - RIM;
      window.y0 = y0 - RIM;
      window.x1 = window.x0 + ring.width;
      window.y1 = window.y0 + ring.height;
    }
    ring.need(window, (ring.width * ring.height * bands) / BANDS + 1, rects);
    if (rects.length === 0) return false;
    this.paintRects(rects);
    return true;
  }

  private paintRects(rects: readonly Rect[]): void {
    const { corners, ring, picture } = this;
    if (!picture) return;
    const s = this.scale;
    let k = 0;
    const put = (px: number, py: number, x: number, y: number, w: number, h: number): void => {
      if (k === QUADS) this.flush(k);
      if (k === QUADS) k = 0;
      const o = k * 16;
      for (let c = 0; c < 4; c++) {
        const dx = c === 1 || c === 2 ? w : 0;
        const dy = c >= 2 ? h : 0;
        corners[o + c * 4] = px + dx;
        corners[o + c * 4 + 1] = py + dy;
        corners[o + c * 4 + 2] = (x + dx) / s;
        corners[o + c * 4 + 3] = (y + dy) / s;
      }
      k++;
      this.figures.painted += w * h;
      this.figures.blocks++;
    };
    for (const r of rects) ring.split(r, put);
    this.flush(k);
  }

  /** Paints the first `count` blocks that have been laid out. */
  private flush(count: number): void {
    if (count === 0 || !this.picture) return;
    // Blocks that are not used shrink to a point.
    this.corners.fill(0, count * 16);
    this.cornerBuffer.update();
    this.landUniforms.uniforms.uLod = this.lod(this.scale);
    this.renderer.render({ container: this.landStage, target: this.picture, clear: false });
  }

  /** Which of the smaller copies of the ground pictures suits so many painted pixels a tile. */
  private lod(perTile: number): number {
    return Math.max(0, Math.log2(PICTURE / SPAN / perTile) - 0.35);
  }

  // ------------------------------------------------------------------ the water

  /** Sets what the water's shader has to know. True if the view has changed. */
  private setWater(s: GameState, view: LandView): boolean {
    const u = this.waterUniforms.uniforms;
    const corner = u.uCorner as Float32Array;
    const screen = u.uScreen as Float32Array;
    const moved =
      corner[0] !== view.left ||
      corner[1] !== view.top ||
      u.uTile !== view.tile ||
      screen[0] !== view.width ||
      screen[1] !== view.height;
    corner[0] = view.left;
    corner[1] = view.top;
    screen[0] = view.width;
    screen[1] = view.height;
    const ringSize = u.uRing as Float32Array;
    ringSize[0] = this.ring.width / this.quality;
    ringSize[1] = this.ring.height / this.quality;
    const doy = dayOfYear(s.day);
    u.uTile = view.tile;
    u.uLevel = this.gauge.level;
    u.uSilt = siltOf(doy);
    u.uAlgae = algaeOf(doy);
    // Starts again after some hours, long before the numbers get too coarse.
    u.uTime = (this.waterClock / 1000) % 4000;
    u.uLod = this.lod(view.tile);
    if (this.quality === 1) this.water.scale.set(view.width, view.height);
    return moved;
  }

  /** Whether any water is in sight: if not, nothing here moves. */
  private lookForWater(map: MapState, view: LandView): void {
    const key = `${view.left} ${view.top} ${view.tile} ${view.width} ${view.height} ${map.waterRev} ${map.rev}`;
    if (key === this.lookedAt) return;
    this.lookedAt = key;
    this.wetInView = false;
    const x0 = Math.max(0, Math.floor(view.left / view.tile) - 1);
    const y0 = Math.max(0, Math.floor(view.top / view.tile) - 1);
    const x1 = Math.min(map.w, Math.ceil((view.left + view.width) / view.tile) + 1);
    const y1 = Math.min(map.h, Math.ceil((view.top + view.height) / view.tile) + 1);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * map.w + x;
        if (map.water[i] || map.terrain[i] === Terrain.Water) {
          this.wetInView = true;
          return;
        }
      }
    }
  }

  /** On a slow device: paints land and water together into a small picture, which is shown enlarged. */
  private paintSmall(view: LandView): void {
    const q = this.quality;
    if (q === 1) {
      if (this.smallSprite) {
        this.smallSprite.visible = false;
        this.node.addChild(this.water);
      }
      return;
    }
    const width = Math.ceil(view.width * q);
    const height = Math.ceil(view.height * q);
    if (!this.small || this.small.width !== width || this.small.height !== height) {
      this.small?.destroy(true);
      this.small = RenderTexture.create({
        width,
        height,
        resolution: 1,
        antialias: false,
        scaleMode: 'linear',
      });
      this.small.source.autoGarbageCollect = false;
      if (!this.smallSprite) this.smallSprite = this.node.addChild(new Sprite(this.small));
      this.smallSprite.texture = this.small;
    }
    if (this.smallSprite) {
      this.smallSprite.visible = true;
      this.smallSprite.scale.set(1 / q);
    }
    this.waterStage.addChild(this.water);
    this.water.scale.set(view.width * q, view.height * q);
    this.renderer.render({ container: this.waterStage, target: this.small, clear: false });
  }

  // ------------------------------------------------------------------ the chip

  /** The chip has been given back empty: all that was not made from an array is filled again. */
  private refill(): void {
    this.grounds.refill();
    this.cloudCopies();
    this.ring.forget();
    this.lookedAt = '';
  }

  private cloudCopies(): void {
    this.renderer.texture.bindSource(this.cloud, 0);
    this.cloud.updateMipmaps();
  }

  private makePainter(): Mesh<Geometry, Shader> {
    const index = new Uint16Array(QUADS * 6);
    for (let k = 0; k < QUADS; k++)
      index.set(
        [0, 1, 2, 0, 2, 3].map((c) => k * 4 + c),
        k * 6,
      );
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.cornerBuffer, format: 'float32x2', stride: 16, offset: 0 },
        aWorld: { buffer: this.cornerBuffer, format: 'float32x2', stride: 16, offset: 8 },
      },
      indexBuffer: index,
    });
    const shader = Shader.from({
      gl: { vertex: LAND_VERTEX, fragment: LAND_FRAGMENT, name: 'land' },
      resources: {
        landUniforms: this.landUniforms,
        uGround: this.grounds.stack.source,
        uCloud: this.cloud,
        uKinds: this.cloud,
        uStone: this.cloud,
        uRelief: this.cloud,
        uSoil: this.cloud,
        uTiles: this.cloud,
        uLines: this.cloud,
      },
    });
    const mesh = new Mesh({ geometry, shader });
    // The fourth channel is a height and not a transparency: nothing may be mixed with what was there.
    mesh.blendMode = 'none';
    return mesh as unknown as Mesh<Geometry, Shader>;
  }

  private makeWater(): Mesh<Geometry, Shader> {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]),
    });
    const shader = Shader.from({
      gl: { vertex: WATER_VERTEX, fragment: WATER_FRAGMENT, name: 'water' },
      resources: {
        waterUniforms: this.waterUniforms,
        uLand: this.cloud,
        uGround: this.grounds.stack.source,
        uCloud: this.cloud,
        uRelief: this.cloud,
        uKinds: this.cloud,
        uFloor: this.cloud,
      },
    });
    const mesh = new Mesh({ geometry, shader });
    mesh.blendMode = 'none';
    return mesh as unknown as Mesh<Geometry, Shader>;
  }

  /** Milliseconds that a piece of work takes the chip: reading a pixel makes it finish, so the time is the true one. */
  private timed(work: () => void): number {
    const { gl } = this.renderer;
    const from = performance.now();
    work();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now() - from;
  }

  /**
   * Before the first whole screen, and before the pictures of the ground are here, which cost the same whatever
   * they show: a small patch. A device that has no graphics chip is known by it at once, and everything after
   * is asked of it at a size that it can bear.
   */
  private tryPatch(view: LandView): void {
    this.tried = true;
    const { ring } = this;
    const x0 = Math.floor((view.left + view.width / 2) * this.quality - PATCH / 2);
    const y0 = Math.floor((view.top + view.height / 2) * this.quality - PATCH / 2);
    const patch = [{ x0, y0, x1: x0 + PATCH, y1: y0 + PATCH }];
    const paint = (): number => this.timed(() => this.paintRects(patch));
    // The first time the chip has to learn the shader as well.
    paint();
    const share = (PATCH * PATCH) / (ring.width * ring.height);
    for (let k = 0; k < TRIES; k++) if (!hopeless(paint(), share)) return;
    DEVICE.slow = true;
    this.settle(0.5, view);
  }

  private settle(quality: Quality, view: LandView): void {
    chosen = quality;
    this.fitQuality(view);
    this.fit(view);
  }

  /**
   * Times both shaders and settles the quality for as long as the program runs. Called by the owner once
   * the pictures are there.
   */
  measure(view: LandView): { land: number; water: number } {
    const time = (work: () => void): number => middle([1, 2, 3].map(() => this.timed(work)));
    const land = time(() => {
      this.ring.forget();
      this.paint(view);
    });
    const probe = RenderTexture.create({ width: view.width, height: view.height, resolution: 1 });
    const { parent } = this.water;
    const scale = [this.water.scale.x, this.water.scale.y] as const;
    this.waterStage.addChild(this.water);
    this.water.scale.set(view.width, view.height);
    const water = time(() =>
      this.renderer.render({ container: this.waterStage, target: probe, clear: false }),
    );
    this.water.scale.set(scale[0], scale[1]);
    parent?.addChild(this.water);
    probe.destroy(true);
    const full = 1 / (this.quality * this.quality);
    if (!this.fixed) this.settle(chooseQuality(land * full, water), view);
    return { land, water };
  }
}
