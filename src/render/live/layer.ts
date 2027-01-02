// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living layer of the scene (docs/design/notes/living-town.md, Contract 4): people, beasts and boats as
// bodies in three dimensions, posed and lit by the graphics chip. In each frame
//
//   1. their shadows are drawn into a picture of their own (`shadows`), which the scene lays over the land
//      together with the shadows of what stands;
//   2. what stands is drawn into the depth of the bodies' picture and nowhere else, so that it hides them;
//   3. the traces on the ground, and then the bodies, are drawn into that picture, which `node` shows.
//
// It is given figures and draws them. Who they are and what they do is the business of src/life/.
import { RenderTexture, Sprite, type Texture, type WebGLRenderer } from 'pixi.js';
import type { SetName } from '../../art/live-types';
import type { Figure, Trace, Weather } from '../../life/types';
import { CLOUD_SIZE, theCloud } from '../land/cloud';
import { Canvas, makeTexture, Program, Quads, SetOnChip, samplesFor } from './chip';
import { type Batch, QUAD, StandingDepth } from './depth';
import { type LiveFiles, POINT_BYTES } from './files';
import { Models, SET_NAMES } from './list';
import {
  BODY_FRAGMENT,
  BODY_VERTEX,
  DEPTH_FRAGMENT,
  DEPTH_VERTEX,
  SHADOW_FRAGMENT,
  SHADOW_VERTEX,
  TRACE_FRAGMENT,
  TRACE_VERTEX,
} from './live-glsl';
import { Packing, ROW, SHADOW_NEAR_PX } from './pack';
import type { Samples } from './quality';
import { type Marked, TRACE_ROW, TraceRows } from './traces';

/** Where the map lies on the screen, in device pixels. */
export interface LiveView {
  left: number;
  top: number;
  tile: number;
  width: number;
  height: number;
}

/** All that is to be drawn in one frame. */
export interface LiveInput {
  view: LiveView;
  figures: readonly Figure[];
  count: number;
  traces: readonly Trace[];
  traceCount: number;
  weather: Weather;
  /** The clock of the page's movement in milliseconds; stands still under reduced motion. */
  timeMs: number;
  marked: Marked | null;
  /** The shadows of all that stands, already drawn, or null when there are none. */
  shade: { texture: Texture; share: number } | null;
  /** The size of the map in tiles, beyond whose edge nobody is seen; or null where there is no map. */
  map: { w: number; h: number } | null;
}

/** For the read-out, for tests and for measurements. */
export interface LiveFigures {
  figures: number;
  calls: number;
  triangles: number;
  standing: number;
  traces: number;
  samples: number;
  /** Milliseconds the page's own part of the last frame took. */
  ms: number;
}

/** Shadows are soft: half the screen's points are enough. */
export const SHADOW_SHARE = 0.5;
/** Tiles beyond the edge of the screen that still have a depth of their own. */
const BEYOND = 12;
/** So many tiles away is as good as no edge at all. */
const NO_EDGE = 1e6;
/** Pictures with more points than this are drawn with two samples at most: four would take 130 MB and more. */
const LARGE = 3_600_000;

type Gl = WebGL2RenderingContext;

export class LiveLayer {
  /** The finished picture of the living, for the scene. */
  readonly node = new Sprite();
  /** What stands, put down by whoever draws it, between `begin` and `draw`. */
  readonly standing = new StandingDepth();
  readonly figures: LiveFigures = {
    figures: 0,
    calls: 0,
    triangles: 0,
    standing: 0,
    traces: 0,
    samples: 0,
    ms: 0,
  };
  /** The shadows of the living on the ground, in half the screen's size, and whether there are any. */
  shadows: RenderTexture;
  shaded = false;

  private readonly gl: Gl;
  private readonly packing: Packing;
  private readonly traceRows = new TraceRows();
  private readonly sets = new Map<SetName, SetOnChip>();
  private readonly rows: WebGLBuffer;
  private readonly depthPass: Program;
  private readonly tracePass: Program;
  private readonly shadowPass: Program;
  private readonly bodyPass: Program;
  private readonly depthQuads: Quads;
  private readonly traceQuads: Quads;
  private readonly cloud: WebGLTexture;
  private picture: RenderTexture;
  private canvas: Canvas | null = null;
  private shadowCanvas: Canvas | null = null;
  private wanted: Samples = 4;
  private w = 0;
  private h = 0;

  /**
   * Throws where the chip cannot do it. `letGo` is called before the present pictures are destroyed: whoever
   * shows `shadows` must not hold on to it.
   */
  constructor(
    private readonly renderer: WebGLRenderer,
    readonly files: LiveFiles,
    private readonly letGo: () => void = () => {},
  ) {
    const gl = renderer.gl as Gl;
    this.gl = gl;
    this.packing = new Packing(new Models(files.list), (set) => this.sets.has(set));
    this.depthPass = new Program(gl, DEPTH_VERTEX, DEPTH_FRAGMENT);
    this.tracePass = new Program(gl, TRACE_VERTEX, TRACE_FRAGMENT);
    this.shadowPass = new Program(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
    this.bodyPass = new Program(gl, BODY_VERTEX, BODY_FRAGMENT);
    this.depthQuads = new Quads(gl, QUAD / 4);
    this.traceQuads = new Quads(gl, TRACE_ROW / 4);
    this.rows = gl.createBuffer();
    gl.activeTexture(gl.TEXTURE0);
    this.cloud = makeTexture(gl, CLOUD_SIZE, CLOUD_SIZE, theCloud(), {
      internal: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      smooth: true,
      repeats: true,
    });
    renderer.resetState();
    this.picture = blank();
    this.shadows = blank();
    this.node.visible = false;
  }

  /** Whether the chip has made its programs, so that something can be drawn. Throws when it could not. */
  get ready(): boolean {
    // Asked one after the other: the first that is not finished ends the question.
    return this.depthPass.ready && this.tracePass.ready && this.shadowPass.ready && this.bodyPass.ready;
  }

  /** Whether the bodies of a file can be drawn. */
  has(set: SetName): boolean {
    return this.sets.has(set);
  }

  get samples(): Samples {
    return this.wanted;
  }

  /** How many samples a point should have. The pictures are made anew with the next frame. */
  set samples(wanted: Samples) {
    if (this.wanted === wanted) return;
    this.wanted = wanted;
    this.dropPictures();
  }

  resize(width: number, height: number): void {
    if (width === this.w && height === this.h) return;
    this.w = width;
    this.h = height;
    this.dropPictures();
  }

  /** Call before anything that stands is put down. */
  begin(): void {
    this.standing.begin();
  }

  /** Draws the shadows and the picture of all figures; only when it is `ready`. Afterwards the scene can be drawn by Pixi as always. */
  draw(input: LiveInput): void {
    const started = performance.now();
    this.takeFiles();
    const { packing, traceRows } = this;
    const { view, marked, weather } = input;
    packing.fill(input.figures, input.count, view.tile);
    traceRows.fill(input.traces, input.traceCount, view.tile, weather, marked, input.timeMs / 1000);
    this.shaded = packing.calls > 0;
    this.node.visible = this.shaded || traceRows.count > 0;
    this.keepFigures();
    if (!this.node.visible || view.width === 0 || view.height === 0) return;
    this.makePictures();
    const { gl } = this;
    this.beforeAll();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.rows);
    gl.bufferData(gl.ARRAY_BUFFER, packing.floats, gl.STREAM_DRAW, 0, packing.rows * ROW);
    if (this.shaded) this.drawShadows(input);
    (this.canvas as Canvas).begin();
    this.drawStanding(view);
    this.drawTraces(input);
    this.drawBodies(input);
    (this.canvas as Canvas).end();
    this.afterAll();
    this.figures.ms = performance.now() - started;
  }

  destroy(): void {
    const { gl } = this;
    this.dropPictures();
    for (const set of this.sets.values()) set.destroy();
    this.sets.clear();
    for (const part of [this.depthPass, this.tracePass, this.shadowPass, this.bodyPass]) part.destroy();
    this.depthQuads.destroy();
    this.traceQuads.destroy();
    gl.deleteBuffer(this.rows);
    gl.deleteTexture(this.cloud);
    this.node.destroy();
  }

  // ------------------------------------------------------------------ what is kept on the chip

  /** Puts files that have arrived since the last frame on the chip. */
  private takeFiles(): void {
    let taken = false;
    for (const set of SET_NAMES) {
      const file = this.sets.has(set) ? null : this.files.get(set);
      if (!file) continue;
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.sets.set(set, new SetOnChip(this.gl, file, this.rows));
      taken = true;
    }
    if (taken) this.renderer.resetState();
  }

  private makePictures(): void {
    if (this.canvas && this.shadowCanvas) return;
    const { gl, renderer, w, h } = this;
    const sw = Math.max(1, Math.ceil(w * SHADOW_SHARE));
    const sh = Math.max(1, Math.ceil(h * SHADOW_SHARE));
    this.picture = pictureOf(w, h);
    this.shadows = pictureOf(sw, sh);
    const handle = (t: RenderTexture): WebGLTexture => renderer.texture.getGlSource(t.source).texture;
    const [picture, shadows] = [handle(this.picture), handle(this.shadows)];
    const most = w * h > LARGE ? 2 : 4;
    const samples = samplesFor(gl, Math.min(this.wanted, most));
    this.canvas = new Canvas(gl, picture, w, h, samples, true);
    this.shadowCanvas = new Canvas(gl, shadows, sw, sh, samples, false);
    this.figures.samples = samples;
    this.node.texture = this.picture;
  }

  private dropPictures(): void {
    if (!this.canvas) return;
    this.letGo();
    this.canvas.destroy();
    this.shadowCanvas?.destroy();
    this.canvas = this.shadowCanvas = null;
    this.node.texture = NO_PICTURE;
    this.node.visible = false;
    this.shaded = false;
    this.picture.destroy(true);
    this.shadows.destroy(true);
    this.renderer.resetState();
  }

  // ------------------------------------------------------------------ the passes

  private beforeAll(): void {
    const { gl } = this;
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private afterAll(): void {
    const { gl } = this;
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    this.renderer.resetState();
  }

  private bind(unit: number, texture: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
  }

  /** A texture of Pixi's, by its handle. */
  private handle(texture: Texture): WebGLTexture {
    return this.renderer.texture.getGlSource(texture.source).texture;
  }

  private setView(pass: Program, { left, top, tile, width, height }: LiveView): void {
    const { gl } = this;
    const north = top / tile - BEYOND;
    const tiles = height / tile + 2 * BEYOND;
    gl.uniform4f(pass.uniform('uView'), left, top, tile, 0);
    gl.uniform4f(pass.uniform('uScreen'), 2 / width, 2 / height, north, 1 / tiles);
  }

  private setEdge(pass: Program, { map }: LiveInput): void {
    const at = pass.uniform('uEdge');
    if (map) this.gl.uniform4f(at, 0, 0, map.w, map.h);
    else this.gl.uniform4f(at, -NO_EDGE, -NO_EDGE, NO_EDGE, NO_EDGE);
  }

  private setWind(pass: Program, { weather, timeMs }: LiveInput): void {
    const { wind, heading } = weather;
    // The clock starts afresh now and then: the chip's numbers are not fine enough for a whole evening.
    const clock = (timeMs / 1000) % 3600;
    this.gl.uniform4f(pass.uniform('uWind'), Math.cos(heading), Math.sin(heading), wind, clock);
  }

  private drawShadows(input: LiveInput): void {
    const { gl, packing, shadowPass: pass } = this;
    const near = input.view.tile >= SHADOW_NEAR_PX;
    (this.shadowCanvas as Canvas).begin();
    pass.use();
    this.setView(pass, input.view);
    this.setEdge(pass, input);
    this.setWind(pass, input);
    gl.uniform1i(pass.uniform('uPoses'), 0);
    let last: SetOnChip | null = null;
    for (let i = 0; i < packing.calls; i++) {
      const run = packing.runs[i];
      const set = run && this.sets.get(run.set);
      if (!run || !set) continue;
      if (set !== last) {
        this.useSet(pass, set);
        last = set;
      }
      set.draw(near ? run.part : run.shadow, run.at, run.count);
    }
    (this.shadowCanvas as Canvas).end();
  }

  private drawStanding(view: LiveView): void {
    const { gl, standing, depthPass: pass, depthQuads } = this;
    gl.enable(gl.DEPTH_TEST);
    if (standing.quads === 0) return;
    pass.use();
    this.setView(pass, view);
    gl.uniform1i(pass.uniform('uPicture'), 0);
    gl.uniform1i(pass.uniform('uFront'), 1);
    gl.colorMask(false, false, false, false);
    // With samples the chip keeps a share of each point at an edge, without them it is all or nothing.
    const samples = this.figures.samples > 0;
    gl.uniform1f(pass.uniform('uLeast'), samples ? 0.1 : 0.5);
    if (samples) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    for (let i = 0; i < standing.used; i++) {
      const batch = standing.batches[i] as Batch;
      this.bind(0, this.handle(batch.picture));
      this.bind(1, batch.front ? this.handle(batch.front) : this.cloud);
      depthQuads.draw(batch.numbers, batch.count);
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.colorMask(true, true, true, true);
  }

  private drawTraces(input: LiveInput): void {
    const { gl, traceRows, tracePass: pass } = this;
    if (traceRows.count === 0) return;
    pass.use();
    this.setView(pass, input.view);
    this.setEdge(pass, input);
    ['uCloud', 'uShade', 'uLiving'].forEach((name, unit) => {
      gl.uniform1i(pass.uniform(name), unit);
    });
    const { shade } = input;
    const living = this.shaded ? this.shadows.source : null;
    this.bind(0, this.cloud);
    this.bind(1, shade ? this.handle(shade.texture) : this.cloud);
    this.bind(2, living ? this.handle(this.shadows) : this.cloud);
    gl.uniform4f(
      pass.uniform('uShadeAt'),
      shade ? shade.share / shade.texture.source.width : 0,
      shade ? shade.share / shade.texture.source.height : 0,
      living ? SHADOW_SHARE / living.width : 0,
      living ? SHADOW_SHARE / living.height : 0,
    );
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.traceQuads.draw(traceRows.numbers, traceRows.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  private drawBodies(input: LiveInput): void {
    const { gl, packing, bodyPass: pass, sets } = this;
    if (packing.calls === 0) return;
    const { shade, view } = input;
    pass.use();
    this.setView(pass, view);
    this.setEdge(pass, input);
    this.setWind(pass, input);
    ['uPoses', 'uPalette', 'uShade', 'uCloud'].forEach((name, unit) => {
      gl.uniform1i(pass.uniform(name), unit);
    });
    this.bind(2, shade ? this.handle(shade.texture) : this.cloud);
    this.bind(3, this.cloud);
    if (shade) {
      const { source } = shade.texture;
      gl.uniform3f(pass.uniform('uShadeAt'), shade.share / source.width, shade.share / source.height, 1);
    } else gl.uniform3f(pass.uniform('uShadeAt'), 0, 0, 0);
    // A body in the water is seen through it: what lies behind shows.
    gl.enable(gl.BLEND);
    let last: SetOnChip | null = null;
    for (let i = 0; i < packing.calls; i++) {
      const run = packing.runs[i];
      const set = run && sets.get(run.set);
      if (!run || !set) continue;
      if (set !== last) {
        this.useSet(pass, set);
        this.bind(1, set.palette);
        gl.uniform1i(pass.uniform('uOutside'), set.turnsRight ? 1 : 0);
        gl.uniform1f(pass.uniform('uCoats'), run.set === 'beasts' ? 1 : 0);
        gl.uniform1f(pass.uniform('uLinen'), run.set === 'boats' ? 1 : 0);
        last = set;
      }
      set.draw(run.part, run.at, run.count);
    }
    gl.disable(gl.BLEND);
  }

  private useSet(pass: Program, set: SetOnChip): void {
    set.use();
    this.bind(0, set.poses);
    this.gl.uniform1f(pass.uniform('uReach'), set.reach);
  }

  private keepFigures(): void {
    const { figures: to, packing } = this;
    to.figures = packing.figures;
    to.calls = packing.calls;
    to.standing = this.standing.quads;
    to.traces = this.traceRows.count;
    to.triangles = 0;
    for (let i = 0; i < packing.calls; i++) {
      const run = packing.runs[i];
      if (run) to.triangles += (run.part.count / 3) * run.count;
    }
  }
}

const NO_PICTURE = blank();

function pictureOf(width: number, height: number): RenderTexture {
  const texture = RenderTexture.create({ width, height, antialias: false, scaleMode: 'linear' });
  texture.source.autoGarbageCollect = false;
  return texture;
}

/** Stands for a picture that has not been made yet. */
function blank(): RenderTexture {
  return RenderTexture.create({ width: 1, height: 1, antialias: false });
}

/** Bytes that the files of a list take on the chip, for the notes. */
export function bytesOnChip(files: LiveFiles): number {
  let bytes = 0;
  for (const set of SET_NAMES) {
    const file = files.get(set);
    if (file) bytes += file.entry.points[1] * POINT_BYTES + file.indices.byteLength + file.poses.byteLength;
  }
  return bytes;
}
