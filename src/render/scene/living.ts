// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living town in the scene: lets the life of the town (src/life/) go on with the time that passes, has
// its figures drawn (src/render/live/), and answers the interface when the player taps somebody. Where the
// chip cannot draw bodies, or their files cannot be had, nothing here is done and the old flat figures stay.
import type { Container, WebGLRenderer } from 'pixi.js';
import type { SetName } from '../../art/live-types';
import type { Crowd, Figure, Life, Weather } from '../../life/types';
import { type LiveFigures, LiveFiles, LiveLayer, type StandingDepth } from '../live';
import { LifeClock } from '../live/clock';
import { LIVE_LIST } from '../live/list';
import { MEASURE, type Measure, type Samples, smaller } from '../live/quality';
import type { Marked } from '../live/traces';
import type { Shadows } from './shadows';
import type { Frame } from './town';

/** Fetched once for all scenes that are opened while the program runs. */
const FILES = new LiveFiles(LIVE_LIST);

/** Tiles beyond the screen whose figures are asked for: a shadow, a sail or a bird may reach into view from there. */
const AROUND = { west: 2, north: 1, east: 1, south: 4 } as const;
/** Room round somebody who is marked, in tiles. */
const MARK_ROOM = 0.1;

/** Opens the layer, or answers null where this chip cannot draw it. */
function openLayer(renderer: WebGLRenderer, files: LiveFiles, shadows: Shadows): LiveLayer | null {
  if (Object.keys(files.list.sets).length === 0) return null;
  try {
    return new LiveLayer(renderer, files, () => shadows.withLiving(null));
  } catch (error) {
    return refused(error);
  }
}

function refused(error: unknown): null {
  console.warn('People and beasts are drawn as flat figures.', error);
  return null;
}

export class Living {
  private readonly layer: LiveLayer | null;
  /** Whether the chip has everything it needs to draw: not yet, yes, or it never will. */
  private chip: 'making' | 'ready' | 'refuses' = 'making';
  private readonly clock = new LifeClock();
  private readonly view = { x0: 0, y0: 0, x1: 0, y1: 0, tile: 0 };
  private readonly place = { x: 0, y: 0, w: 0, h: 0, tile: 0 };
  /** Sets of which somebody has been seen: from then on the old figures of that kind are not drawn any more. */
  private readonly met = new Set<SetName>();
  private arrived = -1;
  private stirred = false;
  private readonly mark: Marked = { x: 0, y: 0, z: 0, size: 0 };

  constructor(
    renderer: WebGLRenderer,
    private readonly shadows: Shadows,
    private readonly life: Life,
    private readonly files: LiveFiles = FILES,
    private readonly measure: Measure = MEASURE,
  ) {
    this.layer = openLayer(renderer, files, shadows);
    askedFor(measure);
    void files.prepare();
  }

  /** Where the finished picture lies in the scene, or null. */
  get node(): Container | null {
    return this.layer?.node ?? null;
  }

  /** What stands and may hide somebody is put down here; null when nobody asks. */
  get standing(): StandingDepth | null {
    return this.layer?.standing ?? null;
  }

  get figures(): LiveFigures | null {
    return this.layer?.figures ?? null;
  }

  /** The one weather of the town, whether or not anybody is drawn. */
  get weather(): Weather {
    return this.life.weather;
  }

  /** What is still on its way: files, and the programs of the chip, counted as one. */
  get waiting(): number {
    const making = this.layer && this.files.arrived > 0 && this.chip === 'making';
    return this.files.pending + (making ? 1 : 0);
  }

  /** Whether living bodies have taken the place of the old figures of this kind. */
  replaces(set: SetName): boolean {
    return this.met.has(set);
  }

  /** Whether somebody moves by themselves, so that the scene has to be painted again and again. */
  moves(f: Frame): boolean {
    const { life } = this;
    return this.shown && !f.o.reducedMotion && paceOf(f) > 0 && life.count + life.traceCount > 0;
  }

  prepare(): Promise<void> {
    return this.files.prepare();
  }

  resize(width: number, height: number): void {
    this.layer?.resize(width, height);
  }

  /** Asks the chip whether it is ready, until it is or says that it never will be. Call at every frame. */
  ask(): void {
    if (this.chip !== 'making' || !this.layer) return;
    try {
      if (this.layer.ready) this.chip = 'ready';
    } catch (error) {
      this.chip = 'refuses';
      refused(error);
    }
  }

  /** Lets everybody live on. True when the picture has to be painted again although nothing else has changed. */
  update(f: Frame): boolean {
    const { life, layer, view, place } = this;
    if (!layer || !this.shown) return false;
    const { view: v, vp, o, tiles } = f;
    place.w = vp.pxW / v.tilePx;
    place.h = vp.pxH / v.tilePx;
    place.x = v.left / v.tilePx + place.w / 2;
    place.y = v.top / v.tilePx + place.h / 2;
    place.tile = v.tilePx;
    const seconds = this.clock.advance(f.now, paceOf(f), o.reducedMotion, place);
    view.x0 = tiles.x0 - AROUND.west;
    view.y0 = tiles.y0 - AROUND.north;
    view.x1 = tiles.x1 + AROUND.east;
    view.y1 = tiles.y1 + AROUND.south;
    view.tile = v.tilePx;
    const crowd: Crowd = smaller(o.crowd ?? 'all', this.measure.quality.crowd);
    if (life.crowd !== crowd) life.crowd = crowd;
    layer.samples = this.measure.quality.samples;
    life.update(f.s, f.ctx, view, seconds);
    this.meet();
    const news = this.files.arrived !== this.arrived;
    this.arrived = this.files.arrived;
    this.stirred = news || (o.reducedMotion && seconds > 0);
    return this.stirred || this.moves(f);
  }

  /** Call before anything of this frame is put down. */
  begin(): void {
    this.layer?.begin();
  }

  /** Draws the living and their shadows. The shadows of what stands must have been drawn. */
  draw(f: Frame): void {
    const { layer, life, shadows } = this;
    if (!layer || !this.shown) {
      shadows.withLiving(null);
      return;
    }
    const { view, vp, o } = f;
    layer.draw({
      view: { left: view.left, top: view.top, tile: view.tilePx, width: vp.pxW, height: vp.pxH },
      figures: life.figures,
      count: life.count,
      traces: life.traces,
      traceCount: life.traceCount,
      weather: life.weather,
      timeMs: o.reducedMotion ? 0 : o.timeMs,
      marked: this.markOf(o.markedBeing ?? 0),
      shade: shadows.standing,
    });
    shadows.withLiving(layer.shaded ? layer.shadows : null);
  }

  /** Notes how long the chip needed for a picture, and draws less from now on if that was too long too often. */
  took(ms: number): void {
    if (this.shown && this.life.count > 0) this.measure.note(ms);
  }

  /** Another game is shown: nobody has been met there yet. */
  reset(): void {
    this.clock.reset();
    this.met.clear();
  }

  destroy(): void {
    this.layer?.destroy();
  }

  // ------------------------------------------------------------------ for the interface

  /** Whether there is anybody to be tapped at all. */
  get shown(): boolean {
    return this.chip === 'ready' && this.files.arrived > 0;
  }

  // ------------------------------------------------------------------ helpers

  private meet(): void {
    const { life, met, layer } = this;
    if (met.size === this.files.arrived) return;
    for (let i = 0; i < life.count; i++) {
      const { set } = (life.figures[i] as Figure).body;
      if (this.files.get(set) && layer) met.add(set);
    }
  }

  private markOf(who: number): Marked | null {
    const { life, mark } = this;
    if (who === 0) return null;
    for (let i = 0; i < life.count; i++) {
      const f = life.figures[i] as Figure;
      if (f.who !== who) continue;
      const [length, breadth] = f.body.box;
      mark.x = f.x;
      mark.y = f.y;
      mark.z = f.z;
      // A little larger than the body is long, so that the line runs clear of the feet.
      mark.size = (Math.hypot(length, breadth) / 2) * f.size + MARK_ROOM;
      return mark;
    }
    return null;
  }
}

/** The pace of the town: life's own if the app says nothing. */
const paceOf = ({ o }: Frame): number => Math.max(0, o.pace ?? 1);

/** While developing, the page's address may hold one quality: `?live=4` or `?live=0,few`. */
function askedFor(measure: Measure): void {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  const asked = new URLSearchParams(window.location.search).get('live');
  if (asked === null) return;
  const [samples, crowd] = asked.split(',');
  measure.fixed = { samples: Number(samples) as Samples, crowd: (crowd as Crowd) ?? 'all' };
}
