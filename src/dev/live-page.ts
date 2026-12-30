// SPDX-License-Identifier: GPL-3.0-or-later
//
// "The stable" (dev-live.html): where the makers of living bodies look at their work. It is not part of the
// shipped app. Its wording is written here, not in the text tables, because no player ever sees it.
//
//   dev-live.html                       one body in every act, large and at the size it has in the game
//   dev-live.html?body=ox&acts=walk     that body, those acts
//   dev-live.html?herd=ox&count=40      forty of them among the buildings of the test valley, as in the game
//
// The herd takes `at=22,38` (the tile in the middle), `zoom=1.5` and `season=flood` too. For the picture
// script (scripts/dev/shot-live.mjs) the page offers `window.__liveDev`; `still=1` leaves all to it.
import 'pixi.js/unsafe-eval';
import { Container, Sprite, Texture, WebGLRenderer } from 'pixi.js';
import { Ids, readCoats } from '../life/ids';
import type { ActRef, BodyRef, Call, Figure, Life, LifeView, Trace, TraceKind, Weather } from '../life/types';
import type { Renderer } from '../render';
import { LIVE_LIST, LiveFiles, LiveLayer } from '../render/live';
import { scatter } from '../render/live/pack';
import { Shadows } from '../render/scene/shadows';
import type { RenderOptions } from '../render/types';
import { makeFixture, type SceneSeason } from './fixture';

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const query = new URLSearchParams(location.search);

/** The coats as the workshop writes them: straight by body, or by body under `kinds`. */
const COATS = import.meta.glob<Record<string, unknown>>('../art/live-coats.json', {
  eager: true,
  import: 'default',
});
const coats = COATS['../art/live-coats.json'];
const ids = new Ids(LIVE_LIST, readCoats(coats?.kinds ?? coats));

// ---------------------------------------------------------------- somebody to look at

/** What is worn where nobody has listed coats yet: people; beasts; boats and things. */
const PLAIN: Record<BodyRef['set'], [number, number, number, number]> = {
  people: [0x7d4e33, 0x15110e, 0xe9e2d2, 0x9b3a22],
  beasts: [0x7d543a, 0xdcd2c0, 0x4b4036, 0x241a14],
  boats: [0xa57a45, 0x6e4c2a, 0xe4d9c0, 0x8e3a20],
  things: [0xb08a55, 0x7b5a34, 0xd8c7a0, 0x8e3a20],
};

const isBody = (b: BodyRef): boolean => LIVE_LIST.sets[b.set]?.models[b.name]?.kind === 'body';

/** A figure of a body, or of a load or tool in the hands of the first body it fits. */
function figureOf(what: BodyRef, act: ActRef, coat: number): Figure {
  const kind = LIVE_LIST.sets[what.set]?.models[what.name]?.kind;
  const bearer = kind === 'body' ? what : (ids.all.find((b) => b.rig === what.rig && isBody(b)) ?? what);
  const worn = ids.coatOf(bearer.name, 0, scatter(coat));
  return {
    body: bearer,
    load: kind === 'load' ? what : null,
    tool: kind === 'tool' ? what : null,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    size: 1,
    act,
    phase: 0,
    from: act,
    fromPhase: 0,
    mix: 0,
    colours: worn ? [...worn.colours] : [...PLAIN[bearer.set]],
    pied: worn ? worn.pied : 0,
    seed: coat,
    mirrored: false,
    sunk: 0,
    corn: 0,
    who: 1,
  };
}

const actsOf = (body: BodyRef, wanted?: readonly string[]): ActRef[] =>
  Object.values(body.acts).filter((a) => !wanted?.length || wanted.includes(a.name));

const calm = (wind: number): Weather => ({
  wind,
  heading: Math.PI / 2,
  heat: 0,
  dust: 0,
  mist: 0,
  rain: 0,
  cloud: 0,
});

// ---------------------------------------------------------------- the sheet of one body

export interface SheetWish {
  body: string;
  acts?: readonly string[];
  /** Pixels to the tile for the large figures, and for those at their size in the game (zoom 1 on a telephone). */
  size?: number;
  small?: number;
  /** Moments of each act side by side; with `turns` the first moment from as many sides. */
  moments?: number;
  turns?: boolean;
  /** Degrees, 0 east, 90 south. */
  face?: number;
  /** Added to every phase. */
  moment?: number;
  /** Tiles of water they stand in. */
  wade?: number;
  /** Every second one stands in the shade. */
  shade?: boolean;
  wind?: number;
  coat?: number;
  /** Another coat for each. */
  coats?: boolean;
  timeMs?: number;
  /** Marks of every kind instead of a body: rows of rings, wakes, splashes, dust, prints. */
  traces?: boolean;
}

const KINDS: readonly TraceKind[] = ['ring', 'wake', 'splash', 'dust', 'print'];
/** One mark; that of a boat as if a small one had gone to the right, one piece older than the next. */
const mark = (kind: TraceKind, x: number, y: number, age: number): Trace => ({
  kind,
  x,
  y,
  size: kind === 'print' ? 0.05 : 0.3,
  heading: 0,
  age,
  strength: 1,
  wake:
    kind === 'wake'
      ? { seconds: age * 6, through: 0.4, length: 1.7, breadth: 0.5, left: 0.5, right: 0.5 }
      : undefined,
});
const EARTH = 0xb39a75;
const WATER = 0x7d6547;
const NAME_W = 92;

/** A piece of plain ground with figures on it, all at one size. */
class Pen {
  readonly node = new Container();
  private readonly ground = new Sprite(Texture.WHITE);
  private readonly shadows: Shadows;
  private readonly layer: LiveLayer;
  readonly figures: Figure[] = [];
  readonly traces: Trace[] = [];
  readonly shades: { x: number; y: number; w: number; h: number }[] = [];
  private w = 0;
  private h = 0;

  constructor(renderer: WebGLRenderer, files: LiveFiles) {
    this.shadows = new Shadows(renderer);
    this.layer = new LiveLayer(renderer, files, () => this.shadows.withLiving(null));
    this.node.addChild(this.ground, this.shadows.node, this.layer.node);
  }

  resize(x: number, w: number, h: number): void {
    this.node.x = x;
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.ground.scale.set(w / this.ground.texture.width, h / this.ground.texture.height);
    this.shadows.resize(w, h);
    this.layer.resize(w, h);
  }

  draw(tile: number, wet: boolean, wind: number, timeMs: number): void {
    this.ground.tint = wet ? WATER : EARTH;
    this.shadows.pool.begin();
    for (const s of this.shades) {
      const sprite = this.shadows.pool.put(Texture.WHITE, s.x * tile, s.y * tile, 1);
      sprite.scale.set((s.w * tile) / Texture.WHITE.width, (s.h * tile) / Texture.WHITE.height);
      sprite.tint = 0;
    }
    this.shadows.pool.end();
    this.shadows.render();
    this.layer.begin();
    this.layer.draw({
      view: { left: 0, top: 0, tile, width: this.w, height: this.h },
      figures: this.figures,
      count: this.figures.length,
      traces: this.traces,
      traceCount: this.traces.length,
      weather: calm(wind),
      timeMs,
      marked: null,
      shade: this.shadows.standing,
      map: null,
    });
    this.shadows.withLiving(this.layer.shaded ? this.layer.shadows : null);
  }

  get cost() {
    return this.layer.figures;
  }
}

class Stable {
  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly large: Pen,
    private readonly small: Pen,
    private readonly root: Container,
  ) {}

  static async open(canvas: HTMLCanvasElement): Promise<Stable> {
    const context = canvas.getContext('webgl2', { alpha: false, antialias: false, stencil: true });
    if (!context) throw new Error('This page needs WebGL 2.');
    const renderer = new WebGLRenderer();
    await renderer.init({ canvas, context, width: 1, height: 1, backgroundColor: EARTH, gcActive: false });
    const files = new LiveFiles(LIVE_LIST);
    await files.prepare();
    const pens = [new Pen(renderer, files), new Pen(renderer, files)] as const;
    const root = new Container();
    root.addChild(pens[0].node, pens[1].node);
    return new Stable(renderer, pens[0], pens[1], root);
  }

  /** Lays the sheet out and draws it. Returns its size in CSS pixels. */
  show(wish: SheetWish): { width: number; height: number } {
    const body = ids.all.find((b) => b.name === wish.body) ?? ids.all[0];
    if (!body) throw new Error('The list of living bodies is empty.');
    const acts = actsOf(body, wish.acts);
    const { size = 160, small = 64, moments = 6, face = 25, wade = 0 } = wish;
    const bearer = figureOf(body, acts[0] as ActRef, 0).body;
    const [length, breadth, height] = bearer.box;
    const reach = Math.max(length, breadth) + 0.12;
    // Room for the body from any side, for what it swings, and for its shadow beside it.
    const cellW = reach + height * 0.85 + 0.12;
    const cellH = height * 0.95 + reach * 0.75 + 0.1;
    const wide = Math.ceil(cellW * size * moments);
    const narrow = Math.ceil(cellW * small * 2);
    const tall = Math.ceil(cellH * size * acts.length);
    this.renderer.resize(NAME_W + wide + narrow, tall, 1);
    this.large.resize(NAME_W, wide, tall);
    this.small.resize(NAME_W + wide, narrow, tall);
    for (const pen of [this.large, this.small]) {
      pen.figures.length = pen.traces.length = pen.shades.length = 0;
    }
    acts.forEach((act, row) => {
      for (let k = 0; k < moments; k++) {
        const f = this.somebody(body, act, wish, k / moments, wish.coats ? row * moments + k : 0);
        f.x = (k + 0.5) * cellW - height * 0.4;
        f.y = (row + 1) * cellH - reach * 0.42 + wade * 0.78;
        f.heading = ((face + (wish.turns ? (k * 360) / moments : 0)) * Math.PI) / 180;
        this.large.figures.push(f);
        if (wish.shade && k % 2 === 1)
          this.large.shades.push({ x: k * cellW, y: row * cellH, w: cellW, h: cellH });
      }
      if (wish.traces) return;
      const ratio = size / small;
      for (const k of [0, 1]) {
        const f = this.somebody(body, act, wish, 0, 0);
        f.x = (k + 0.5) * cellW - height * 0.4;
        f.y = ((row + 1) * cellH - reach * 0.42) * ratio;
        f.heading = ((face + k * 130) * Math.PI) / 180;
        this.small.figures.push(f);
      }
    });
    if (wish.traces) this.traces(cellW, cellH, acts.length, moments);
    const { wind = 0.5, timeMs = 0 } = wish;
    this.large.draw(size, wade > 0 || body.set === 'boats', wind, timeMs);
    this.small.draw(small, wade > 0 || body.set === 'boats', wind, timeMs);
    this.renderer.render({ container: this.root });
    this.name(
      acts.map(
        (act) => `${act.name}\n${act.moments} × ${act.stride ? `${act.stride} tile` : `${act.ms} ms`}`,
      ),
      cellH * size,
    );
    return { width: NAME_W + wide + narrow, height: tall };
  }

  /** One kind in each row, from its first moment to its last, on the figures' own ground. */
  private traces(cellW: number, cellH: number, rows: number, moments: number): void {
    this.large.figures.length = 0;
    KINDS.slice(0, rows).forEach((kind, row) => {
      for (let k = 0; k < moments; k++) {
        const [x, y, age] = [(k + 0.5) * cellW, (row + 0.6) * cellH, k / moments];
        this.large.traces.push(mark(kind, x, y, age));
      }
    });
  }

  cost() {
    return { large: this.large.cost, small: this.small.cost };
  }

  private somebody(body: BodyRef, act: ActRef, wish: SheetWish, at: number, more: number): Figure {
    const f = figureOf(body, act, (wish.coat ?? 1) + more);
    f.phase = act.once ? Math.min(1, at * 1.2) : at + (wish.moment ?? 0);
    f.sunk = wish.wade ?? 0;
    return f;
  }

  private names = '';

  private name(names: string[], step: number): void {
    const key = names.join('|') + step;
    if (key === this.names) return;
    this.names = key;
    byId('names').replaceChildren(
      ...names.map((name, row) => {
        const label = document.createElement('span');
        label.textContent = name;
        label.style.left = '6px';
        label.style.top = `${row * step + step * 0.45}px`;
        return label;
      }),
    );
  }
}

// ---------------------------------------------------------------- the herd

/** Lives of the simplest kind: everybody walks in a ring of their own, or stands. */
class Herd implements Life {
  readonly figures: Figure[] = [];
  readonly traces: Trace[] = [];
  weather = calm(0.5);
  crowd = 'all' as const;
  drawable = (): boolean => true;
  readonly footfall = { cells: new Uint8Array(0), rev: 0 };
  private readonly rings: { x: number; y: number; r: number; at: number; act: ActRef; moves: boolean }[] = [];
  private time = 0;

  constructor(what: BodyRef, count: number, at: readonly [number, number], room: number, acts: string[]) {
    for (let i = 0; i < count; i++) {
      const own = (k: number): number => scatter(i * 7 + k + 100);
      const all = actsOf(what, acts);
      const goes = all.find((a) => a.stride > 0);
      const rests = all.find((a) => a.name === 'stand') ?? all[0];
      const act = (acts.length ? all[i % all.length] : own(0) < 0.7 ? goes : rests) ?? all[0];
      if (!act) continue;
      const f = figureOf(what, act, i + 1);
      f.size = 0.92 + own(1) * 0.16;
      f.who = i + 1;
      if (/^(fly|glide|soar|hover)$/.test(act.name)) f.z = 1 + own(6) * 1.5;
      this.figures.push(f);
      const angle = own(2) * Math.PI * 2;
      const off = Math.sqrt(own(3)) * room;
      this.rings.push({
        x: at[0] + Math.cos(angle) * off,
        y: at[1] + Math.sin(angle) * off * 0.8,
        r: 0.5 + own(4) * 1.2,
        at: own(5) * Math.PI * 2,
        act,
        moves: act.stride > 0,
      });
    }
    this.lay();
  }

  get count(): number {
    return this.figures.length;
  }

  hear(): readonly Call[] {
    return [];
  }

  get traceCount(): number {
    return this.traces.length;
  }

  update(_s: unknown, _c: unknown, _v: LifeView, seconds: number): void {
    this.time += seconds;
    this.lay();
  }

  at(x: number, y: number, reach: number): number {
    let best = reach;
    let who = 0;
    for (const f of this.figures) {
      const d = Math.hypot(f.x - x, f.y - 0.78 * (f.z + f.body.box[2] / 2) - y);
      if (d < best) {
        best = d;
        who = f.who;
      }
    }
    return who;
  }

  where(who: number) {
    return this.figures.find((f) => f.who === who) ?? null;
  }

  describe = () => null;
  reset(): void {}

  private lay(): void {
    this.figures.forEach((f, i) => {
      const ring = this.rings[i];
      if (!ring) return;
      // About a tile in four seconds, which is an ox's pace and a slow man's.
      const way = ring.moves ? this.time * 0.25 : 0;
      const angle = ring.at + way / ring.r;
      f.x = ring.x + Math.cos(angle) * ring.r;
      f.y = ring.y + Math.sin(angle) * ring.r;
      f.heading = angle + Math.PI / 2;
      f.phase = ring.moves ? way / ring.act.stride : (this.time * 1000) / Math.max(1, ring.act.ms) + ring.at;
    });
  }
}

export interface HerdWish {
  body: string;
  count?: number;
  /** The tile in the middle of the herd and of the picture, and how far the herd is spread. */
  at?: [number, number];
  room?: number;
  zoom?: number;
  season?: SceneSeason;
  acts?: string[];
  sunk?: number;
  marked?: number;
  /** Marks of every kind in a row before the herd. */
  traces?: boolean;
  wind?: number;
  /** The true living town instead of a herd; the picture is then centred on the first `body` that is met. */
  lives?: boolean;
}

class Town {
  private readonly scene;
  private readonly options: RenderOptions = {
    lens: 'none',
    lensLevel: 0,
    lensReach: 'market',
    ghost: null,
    selectedId: 0,
    markTile: -1,
    timeMs: 1000,
    dayFraction: 0,
    reducedMotion: false,
  };

  readonly renderer: Renderer;
  readonly life: Life;

  /** The map, and with it the engine of the lives, is loaded only here: the sheets need neither. */
  static async open(canvas: HTMLCanvasElement, wish: HerdWish): Promise<Town> {
    const [{ createRenderer }, { createLife }] = await Promise.all([import('../render'), import('../life')]);
    return new Town(canvas, wish, createRenderer, wish.lives ? createLife() : null);
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    wish: HerdWish,
    makeRenderer: (canvas: HTMLCanvasElement, life: Life) => Renderer,
    lives: Life | null,
  ) {
    const what = ids.all.find((b) => b.name === wish.body) ?? ids.all[0];
    if (!what) throw new Error('The list of living bodies is empty.');
    const at = wish.at ?? [22, 37];
    this.scene = makeFixture({ season: wish.season ?? 'test', land: 'town' });
    this.life = lives ?? herdOf(what, at, wish);
    this.renderer = makeRenderer(canvas, this.life);
    this.renderer.camera.zoom = wish.zoom ?? 1;
    this.fit();
    this.renderer.centreOn(at[0], at[1]);
    this.options.markedBeing = wish.marked ?? 0;
  }

  frame(ms: number, pace = 1): void {
    this.options.timeMs += ms;
    this.options.pace = pace;
    this.renderer.render(this.scene.state, this.scene.ctx, this.options);
  }

  still(yes: boolean): void {
    this.options.reducedMotion = yes;
  }

  /** Paints until every picture has arrived. */
  async settle(): Promise<void> {
    await this.renderer.prepare(this.scene.state, this.scene.ctx);
    for (let k = 0; k < 3000; k++) {
      this.frame(16, 0);
      if (k > 5 && this.renderer.stats.scene && this.renderer.stats.chunksPending === 0) break;
      await new Promise((done) => setTimeout(done, 8));
    }
  }

  private fit(): void {
    this.renderer.resize(this.canvas.clientWidth, this.canvas.clientHeight, window.devicePixelRatio || 1);
  }

  /** Brings the first of a kind into the middle, and says how many of each kind there are. */
  find(name: string): Record<string, number> {
    const { life, renderer } = this;
    const seen: Record<string, number> = {};
    const all = life.figures.slice(0, life.count);
    for (const f of all) seen[f.body.name] = (seen[f.body.name] ?? 0) + 1;
    const first = all.find((f) => f.body.name === name);
    if (first) renderer.centreOn(first.x, first.y);
    return seen;
  }
}

function herdOf(what: BodyRef, at: readonly [number, number], wish: HerdWish): Herd {
  const herd = new Herd(what, wish.count ?? 40, at, wish.room ?? 5, wish.acts ?? []);
  if (wish.sunk) for (const f of herd.figures) f.sunk = wish.sunk;
  if (wish.wind !== undefined) herd.weather = calm(wish.wind);
  if (wish.traces) leaveTraces(herd, at);
  return herd;
}

function leaveTraces(herd: Herd, [x, y]: readonly [number, number]): void {
  KINDS.forEach((kind, row) => {
    for (let k = 0; k < 6; k++) {
      herd.traces.push(mark(kind, x - 2 + k * 0.7, y - 1.6 + row * 0.7, k / 6));
    }
  });
}

// ---------------------------------------------------------------- the page

let stable: Stable | null = null;
let town: Town | null = null;

const openStable = async (): Promise<Stable> => {
  stable ??= await Stable.open(byId<HTMLCanvasElement>('pen'));
  return stable;
};

const hooks = {
  list: () =>
    ids.all.map((b) => ({
      set: b.set,
      name: b.name,
      kind: LIVE_LIST.sets[b.set]?.models[b.name]?.kind,
      box: b.box,
      triangles: (LIVE_LIST.sets[b.set]?.models[b.name]?.near[3] ?? 0) / 3,
      acts: Object.keys(b.acts),
    })),
  sheet: async (wish: SheetWish) => (await openStable()).show(wish),
  cost: () => stable?.cost(),
  async herd(wish: HerdWish) {
    document.body.classList.add('herd');
    town = await Town.open(byId<HTMLCanvasElement>('town'), wish);
    await town.settle();
    return town.renderer.stats.scene?.living ?? null;
  },
  /** Lets the herd go on for some seconds in small steps. */
  async go(seconds: number) {
    for (let left = seconds; left > 0; left -= 0.05) {
      town?.frame(50);
      await new Promise((done) => setTimeout(done, 50));
    }
    return town?.renderer.stats;
  },
  town: () => town,
  /** Times a frame of the sheet as it stands, chip and all. */
  async pace(wish: SheetWish, frames: number): Promise<number> {
    const s = await openStable();
    const from = performance.now();
    for (let k = 0; k < frames; k++) s.show({ ...wish, timeMs: k * 33 });
    const gl = byId<HTMLCanvasElement>('pen').getContext('webgl2');
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return (performance.now() - from) / frames;
  },
};

declare global {
  interface Window {
    __liveDev?: typeof hooks;
  }
}

/** The sheet by hand: the bar at the top says what is shown. */
async function byHand(): Promise<void> {
  const choice = byId<HTMLSelectElement>('body');
  for (const b of ids.all) choice.add(new Option(`${b.set}: ${b.name}`, b.name));
  choice.value = query.get('body') ?? ids.all[0]?.name ?? '';
  const value = (id: string): number => Number(byId<HTMLInputElement>(id).value);
  const on = (id: string): boolean => byId<HTMLInputElement>(id).checked;
  if (query.has('size')) byId<HTMLInputElement>('size').value = String(query.get('size'));
  const acts = query.get('acts')?.split(',');
  const shown = await openStable();
  let last = performance.now();
  let clock = 0;
  const loop = (now: number): void => {
    if (on('play')) clock += Math.min(100, now - last);
    last = now;
    const body = ids.all.find((b) => b.name === choice.value);
    shown.show({
      body: choice.value,
      ...(acts ? { acts } : {}),
      size: value('size'),
      moment: value('moment') + clock / 1200,
      face: value('face'),
      wade: on('wade') ? (body?.box[2] ?? 0.3) * 0.35 : 0,
      shade: on('shade'),
      wind: value('wind'),
      coat: value('coat'),
      timeMs: clock,
    });
    const { large } = shown.cost();
    byId('says').textContent = `${large.triangles} triangles in ${large.calls} calls`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** The herd by hand: drag to move, wheel to zoom. */
async function herdByHand(name: string): Promise<void> {
  const at = query.get('at')?.split(',').map(Number) as [number, number] | undefined;
  await hooks.herd({
    body: name,
    count: Number(query.get('count') ?? 40),
    ...(at ? { at } : {}),
    zoom: Number(query.get('zoom') ?? 1),
    season: (query.get('season') as SceneSeason) ?? 'test',
    marked: Number(query.get('marked') ?? 0),
    lives: query.has('lives'),
  });
  const canvas = byId<HTMLCanvasElement>('town');
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons) town?.renderer.panBy(e.movementX, e.movementY);
  });
  canvas.addEventListener('wheel', (e) =>
    town?.renderer.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY / 800)),
  );
  let last = performance.now();
  const loop = (now: number): void => {
    town?.frame(now - last);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

const herd = query.get('herd');
document.body.classList.toggle('still', query.has('still'));
window.__liveDev = hooks;
if (!query.has('still')) void (herd ? herdByHand(herd) : byHand());
