// SPDX-License-Identifier: GPL-3.0-or-later
//
// The development page for the land and the water (dev-land.html): the layer of src/render/land/ alone,
// without buildings, so that it can be judged by itself. It is not part of the shipped app. Its wording is
// written here, not in the text tables, because no player ever sees it.
//
// By hand: drag to move, wheel to zoom, the space key for the next day, `s` for ten days, `r` for reduced
// motion. `?mission=m2` shows another mission's valley, `&years=1&days=60` how it looks after a computer
// player has played it so long; `?town=growing` shows the renderer's test scene in a season.
//
// For the picture script (scripts/dev/shot-land.mjs) the page offers `window.__landDev`.
import 'pixi.js/unsafe-eval';
import { WebGLRenderer } from 'pixi.js';
import { play } from '../bots/bench';
import { CONTENT } from '../content';
import { riverLevel, updateFlood } from '../core/flood';
import { newGame, stepDay } from '../core/sim';
import type { GameState, SimContext } from '../core/types';
import { type LandView, PaintedLand } from '../render/land/land';
import type { Quality } from '../render/land/pace';
import { makeFixture, type SceneSeason } from './fixture';

/** Which valley to show, and in which state. */
export interface LandScene {
  mission?: string;
  /** Whole years, and days beyond them, that a computer player has played. */
  years?: number;
  days?: number;
  /** The test scene of the map renderer in one season, instead of a mission. */
  town?: SceneSeason;
  /** Height of the year's flood in cubits, if not the one the game drew. */
  peak?: number;
}

interface LandLook {
  /** The tile in the middle of the screen, and the zoom as the game counts it. */
  at?: readonly [number, number];
  zoom?: number;
  reduced?: boolean;
}

const TILE = 32;
const canvas = document.getElementById('map') as HTMLCanvasElement;
const readout = document.getElementById('readout') as HTMLOutputElement;
const query = new URLSearchParams(location.search);

let state: GameState;
let ctx: SimContext;
let renderer: WebGLRenderer;
let land: PaintedLand;
let clock = 1000;
const fraction = 1;
const look = { x: 24, y: 24, zoom: 1, reduced: false };

function open(scene: LandScene): void {
  if (scene.town) {
    ({ state, ctx } = makeFixture({ season: scene.town, land: 'town' }));
  } else if (scene.years || scene.days) {
    const run = play({
      content: CONTENT,
      mission: scene.mission ?? 'm1',
      difficulty: 'standard',
      years: scene.years ?? 0,
      moreDays: scene.days ?? 0,
    });
    state = run.s;
    ctx = run.ctx;
  } else {
    ({ state, ctx } = newGame(CONTENT, scene.mission ?? 'm1', 'standard'));
  }
  if (scene.peak !== undefined) {
    state.flood.peak = scene.peak;
    updateFlood(state, ctx);
  }
}

function view(): LandView {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(window.innerWidth * ratio);
  const height = Math.round(window.innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) renderer.resize(width, height, 1);
  const tile = Math.max(1, Math.round(TILE * look.zoom * ratio));
  return {
    left: Math.round(look.x * tile - width / 2),
    top: Math.round(look.y * tile - height / 2),
    tile,
    width,
    height,
  };
}

function frame(): boolean {
  const changed = land.update({
    state,
    ctx,
    view: view(),
    timeMs: clock,
    dayFraction: fraction,
    reducedMotion: look.reduced,
  });
  if (changed) renderer.render({ container: land.node });
  return changed;
}

/** Lets time pass in small steps, as the game's loop would, and paints. */
function advance(ms: number): void {
  for (let left = ms; left > 0; left -= 33) {
    clock += 33;
    frame();
  }
}

/** Paints until every picture has been read and nothing is left to do. */
async function settle(): Promise<void> {
  for (let k = 0; k < 2000; k++) {
    clock += 33;
    frame();
    if (land.settled && k > 3) break;
    await new Promise((done) => setTimeout(done, 5));
  }
  advance(1000);
}

async function start(quality?: Quality): Promise<void> {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!context) throw new Error('This page needs WebGL 2.');
  renderer = new WebGLRenderer();
  await renderer.init({
    canvas,
    context,
    width: 1,
    height: 1,
    resolution: 1,
    antialias: false,
    backgroundColor: 0x241b14,
    manageImports: false,
    gcActive: false,
  });
  land = new PaintedLand(renderer, quality ? { quality } : {});
}

const hooks = {
  async show(scene: LandScene | null, how: LandLook = {}): Promise<void> {
    if (scene) open(scene);
    if (how.at) [look.x, look.y] = how.at;
    if (how.zoom) look.zoom = how.zoom;
    look.reduced = how.reduced ?? false;
    await settle();
  },
  /** Moves the game on by some days without a player. */
  days(count: number): void {
    for (let k = 0; k < count; k++) stepDay(state, ctx);
    state.fx.length = 0;
  },
  /** Sets the day of the year's flood alone: the river rises or falls, nothing else happens. */
  river(day: number, peak?: number): void {
    if (peak !== undefined) state.flood.peak = peak;
    state.day = day;
    updateFlood(state, ctx);
  },
  advance,
  settle,
  measure: () => land.measure(view()),
  figures: () => ({
    ...land.figures,
    day: state.day,
    level: state.flood.level,
    peak: state.flood.peak,
    planned: riverLevel(state.flood.peak, state.day % 365),
    map: [state.map.w, state.map.h],
  }),
  /** Times a frame of the kept picture alone, of a small move, and of a whole new view. */
  pace(frames: number): { still: number; pan: number; whole: number } {
    const { gl } = renderer;
    const pixel = new Uint8Array(4);
    const time = (each: () => void): number => {
      const from = performance.now();
      for (let k = 0; k < frames; k++) {
        each();
        clock += 33;
        frame();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      return (performance.now() - from) / frames;
    };
    const still = time(() => {});
    const pan = time(() => {
      look.x += 0.12;
      look.y += 0.09;
    });
    const zoom = look.zoom;
    const whole = time(() => {
      look.zoom = look.zoom === zoom ? zoom * 1.04 : zoom;
    });
    look.zoom = zoom;
    return { still, pan, whole };
  },
  /** Takes the context away and gives it back, as a telephone may. */
  async loseContext(): Promise<void> {
    const ext = renderer.gl.getExtension('WEBGL_lose_context');
    if (!ext) throw new Error('The context cannot be lost here.');
    ext.loseContext();
    await new Promise((done) => setTimeout(done, 200));
    ext.restoreContext();
    await new Promise((done) => setTimeout(done, 200));
    await settle();
  },
};

declare global {
  interface Window {
    __landDev?: typeof hooks;
  }
}

/** Moving and zooming by hand. */
function takeHold(): void {
  let from: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    from = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!from) return;
    look.x -= (e.clientX - from.x) / (TILE * look.zoom);
    look.y -= (e.clientY - from.y) / (TILE * look.zoom);
    from = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', () => {
    from = null;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      look.zoom = Math.min(3, Math.max(0.45, look.zoom * Math.exp(-e.deltaY * 0.0012)));
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') hooks.days(1);
    if (e.key === 's') hooks.days(10);
    if (e.key === 'r') look.reduced = !look.reduced;
  });
}

/** The page's own loop, for looking at it by hand. The picture script asks for `?still=1` and drives it itself. */
function run(): void {
  let last = performance.now();
  const loop = (now: number): void => {
    clock += Math.min(100, now - last);
    last = now;
    frame();
    readout.textContent = `day ${state.day}   river ${state.flood.level.toFixed(1)} cubits   zoom ${look.zoom.toFixed(2)}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

async function main(): Promise<void> {
  const wanted = Number(query.get('quality'));
  await start(wanted === 1 || wanted === 0.75 || wanted === 0.5 ? wanted : undefined);
  const town = query.get('town') as SceneSeason | null;
  open({
    ...(town ? { town } : {}),
    mission: query.get('mission') ?? 'm1',
    years: Number(query.get('years') ?? 0),
    days: Number(query.get('days') ?? 0),
  });
  look.x = state.map.w / 2;
  look.y = state.map.h / 2;
  if (query.get('still')) {
    readout.hidden = true;
  } else {
    takeHold();
    run();
  }
  window.__landDev = hooks;
}

void main();
