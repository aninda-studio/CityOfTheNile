// SPDX-License-Identifier: GPL-3.0-or-later
//
// The buildings of the scene: each is shown by its photograph (what stands, what is laid over it while
// people work there, its shadow, its smoke, what flood water hides of it). While that is on its way, what stood
// there before stays; if nothing did, the place is empty until the photograph rises on it. Only where there is
// none, or it failed to come, does the old drawing stand in. Which photograph is decided in src/render/pictures.ts.
// The yards, ovens and low walls between them (src/render/scenery.ts) are shown in the same way.
import type { Texture } from 'pixi.js';
import { type BuildingSprite, buildingHeight } from '../../art';
import { dayOfYear, seasonOf } from '../../core/calendar';
import { standsInFlood } from '../../core/map';
import type { Building, Season } from '../../core/types';
import { scatter } from '../../life/scatter';
import { shownLevel } from '../land/tide';
import type { StandingDepth } from '../live';
import {
  type Cell,
  filesNow,
  isBusy,
  type LookFiles,
  lookOf,
  PICTURES,
  type PictureState,
  type PictureStore,
  pictureName,
  type SmokePoint,
  stateOf,
} from '../pictures';
import type { Scenery } from '../scenery';
import { damageStep, describeBuilding } from '../sprites';
import { blankSprite } from './flat';
import type { SpritePool } from './pool';
import type { Shadows } from './shadows';
import type { Smoke } from './smoke';
import type { StandIns } from './stand-ins';
import type { Photo } from './textures';
import { type Frame, standsInWater, type Town } from './town';
import { depthAt, type Flood, Footing, mostlyDry, type Shore, wetness } from './under';
import type { WetPicture, WetPictures } from './wet';

/** The names of the small pictures on a look's sheets, by the state they belong to. */
const nameEach = (what: string): Record<PictureState, string> => ({
  idle: `${what}-idle`,
  work: `${what}-work`,
  hurt: `${what}-hurt`,
  site0: `${what}-site0`,
  site1: `${what}-site1`,
  site2: `${what}-site2`,
  site3: `${what}-site3`,
});
const SHADE = nameEach('shade');
const STRIP = nameEach('flood');

/** How strongly mud covers the foot of a great work that is damaged, and of one that is nearly lost. */
const MUD: readonly number[] = [0, 0.5, 0.8];

/** Tiles of smoke above a building that may still be in view when the building itself is not. */
const SMOKE_REACH = 3;

/** Up to this depth, in steps of water, places at the river's edge go on with their work: a man's knee. */
const KNEE = 2;

/** Days for which a yard is in use or lies idle, and the share of them in which somebody bakes or weaves there. */
const TURN = 45;
const IN_USE = 0.45;

/** Buildings under which the ground is measured in one frame when something was built; the rest wait for the next. */
const MEASURED_A_FRAME = 3;

/** A piece of the town's fabric as the building it is drawn like, and the water it stands in. */
interface Yard {
  as: Building;
  footing: Footing;
}

/** What is remembered of a building from frame to frame: its look, while nothing that decides it has changed. */
interface Known {
  rev: number;
  level: number | undefined;
  stage: number | undefined;
  timer: number | undefined;
  built: number;
  files: LookFiles | null;
  footing: Footing;
  /** The photograph it was last shown by, once that had risen. */
  last: Pictured | null;
  /** The frame it was last drawn in. */
  seen: number;
}

/** One photograph of a building: of which look, and in which state. */
interface Pictured {
  files: LookFiles;
  state: PictureState;
}

export interface BuildingParts {
  photos: PictureStore<ImageBitmap, Photo>;
  standIns: StandIns;
  wet: WetPictures;
  town: Town;
  standing: SpritePool;
  shadows: Shadows;
  smoke: Smoke;
  /** Where what stands is noted for the living who walk behind it, or null when there are none. */
  depth: StandingDepth | null;
}

export class BuildingLayer {
  /** True when a building is shown between dry and wet, or is just rising on its place. */
  fading = false;
  /** Buildings shown by their photographs, and by old drawings, in this frame. */
  photographed = 0;
  drawn = 0;

  private readonly known = new Map<number, Known>();
  private yards = new WeakMap<Scenery, Yard>();
  /** How strongly the thing in hand is shown: 1, less for yards while the player places something. */
  private strength = 1;
  private readonly desc: BuildingSprite = blankSprite();
  private season: Season = 0;
  /** The level of the river that the picture shows, in cubits. */
  private river = 0;
  private readonly turns = { left: 0 };
  private f: Frame | null = null;

  constructor(private readonly p: BuildingParts) {}

  begin(f: Frame): void {
    this.f = f;
    this.season = seasonOf(f.s.day);
    this.river = shownLevel(f.s.flood.level, dayOfYear(f.s.day));
    this.turns.left = MEASURED_A_FRAME;
    this.fading = false;
    this.photographed = 0;
    this.drawn = 0;
  }

  /** Puts a building down in front of all that was put down before it. */
  put(b: Building): void {
    const { f } = this;
    if (!f) return;
    const x = b.x * f.view.tilePx - f.view.left;
    const y = b.y * f.view.tilePx - f.view.top;
    const known = this.remember(f, b);
    const wet = this.floodAt(f, b, known.footing);
    const { files } = known;
    if (files) {
      const wanted = stateOf(b, files.look);
      if (!this.inView(f, files, wanted, x, y)) return;
      const shown = this.pictureOf(files, wanted);
      const risen = shown ? this.risen(f, shown) : 0;
      // What stood there stays until the new photograph has risen over it.
      const last = risen < 1 ? this.stillThere(known.last) : null;
      if (last) this.putPhoto(f, b, last, wet, x, y, 1);
      if (shown) this.putPhoto(f, b, shown, wet, x, y, risen);
      if (shown && risen === 1) known.last = shown;
      if (shown || last) {
        this.photographed++;
        return;
      }
      for (const address of filesNow(files, wanted)) this.p.photos.want(address);
      if (this.p.photos.comes(files.body[wanted] ?? '')) return;
    }
    this.putDrawing(f, b, x, y);
  }

  /** Puts a piece of the town's fabric down like a building. No old drawing ever stands in for it. */
  putYard(g: Scenery, strength: number): void {
    const { f } = this;
    if (!f) return;
    let yard = this.yards.get(g);
    if (!yard) {
      yard = { as: yardAsBuilding(g), footing: new Footing() };
      this.yards.set(g, yard);
    }
    const { as } = yard;
    const x = g.x * f.view.tilePx - f.view.left;
    const y = g.y * f.view.tilePx - f.view.top;
    const flood = this.floodAt(f, as, yard.footing);
    const usable = !flood.wet || mostlyDry(flood);
    as.active = usable && scatter(as.id, Math.floor(f.s.day / TURN + g.own)) < IN_USE;
    if (!this.inView(f, g.files, 'idle', x, y)) return;
    const shown = this.pictureOf(g.files, 'idle');
    if (!shown) {
      for (const address of filesNow(g.files, 'idle')) this.p.photos.want(address);
      return;
    }
    this.putPhoto(f, as, shown, flood, x, y, strength * this.risen(f, shown));
  }

  /** Forgets buildings that are gone, now and then. */
  end(): void {
    const { f } = this;
    if (!f || this.known.size <= f.s.buildings.length * 2 + 64) return;
    const live = new Set(f.s.buildings.map((b) => b.id));
    for (const id of this.known.keys()) if (!live.has(id)) this.known.delete(id);
  }

  /** Forgets every building: another game is shown. */
  reset(): void {
    this.known.clear();
    this.yards = new WeakMap();
  }

  /** Whether the flood stands at a building now, how deep, and where. */
  private floodAt(f: Frame, b: Building, footing: Footing): Flood {
    return footing.look(f.s.map, b, this.river, f.now, this.turns);
  }

  // ------------------------------------------------------------------ the look

  private remember(f: Frame, b: Building): Known {
    const { map } = f.s;
    let k = this.known.get(b.id);
    if (!k) {
      k = {
        rev: -1,
        level: undefined,
        stage: undefined,
        timer: undefined,
        built: -1,
        files: null,
        footing: new Footing(),
        last: null,
        seen: 0,
      };
      this.known.set(b.id, k);
    }
    const same =
      k.rev === map.rev &&
      k.built === b.built &&
      k.level === b.level &&
      k.stage === b.stage &&
      k.timer === b.timer;
    if (!same) {
      k.files = lookOf(PICTURES, pictureName(PICTURES, b.type, f.ctx.mission), b, map);
      k.rev = map.rev;
      k.built = b.built;
      k.level = b.level;
      k.stage = b.stage;
      k.timer = b.timer;
    }
    k.seen = f.number;
    return k;
  }

  // ------------------------------------------------------------------ by photograph

  /** Which photograph of a look can be shown: the wanted one, or while that is on its way the same building whole. */
  private pictureOf(files: LookFiles, wanted: PictureState): Pictured | null {
    const { photos } = this.p;
    if (photos.want(files.body[wanted] ?? '')) return { files, state: wanted };
    if (wanted !== 'idle' && photos.have(files.body.idle ?? '')) return { files, state: 'idle' };
    return null;
  }

  /** What was shown before, if its picture has not been let go. */
  private stillThere(last: Pictured | null): Pictured | null {
    return last && this.p.photos.have(last.files.body[last.state] ?? '') ? last : null;
  }

  /** How far a photograph that the map had to wait for has risen, 0 to 1. */
  private risen(f: Frame, { files, state }: Pictured): number {
    if (f.o.reducedMotion) return 1;
    const share = this.p.photos.risen(files.body[state] ?? '');
    if (share < 1) this.fading = true;
    return share;
  }

  /** Shows a building by a photograph that is here, more or less strongly. */
  private putPhoto(
    f: Frame,
    b: Building,
    { files, state }: Pictured,
    flood: Flood,
    x: number,
    y: number,
    strength: number,
  ): void {
    const { photos } = this.p;
    const { look } = files;
    const body = photos.want(files.body[state] ?? '');
    if (!body) return;
    const sheet = state === 'idle' ? files.low : files.low2;
    const low = sheet ? photos.want(sheet) : null;
    this.strength = strength;
    const cells = state === 'idle' ? look.low : look.low2;
    const strip = cells?.[STRIP[state]];
    const water = low && (look.front?.[state] || strip) ? wetness(flood, f.now, f.o.reducedMotion) : 0;
    const front = (this.p.depth || water > 0) && files.front ? photos.want(files.front) : null;
    // Which part of it stands in the water can only be shown when it is known how high and how far south each thing
    // stands. A damaged look has no sheet that says so: it loses the strip at its foot.
    const known = front !== null && look.front?.[state] !== undefined;
    const soaked = known || strip ? water : 0;
    const shore = known ? flood.shore : null;
    const onDryGround = mostlyDry(flood);
    const share = onDryGround && !shore ? 0 : soaked;
    // Until that sheet has come it stands in the flood as if it were dry, but nobody is at work there.
    const waits = water > soaked && !onDryGround;
    const busy = state === 'idle' && !waits && isBusy(b, f.s.labour.worksHands);
    const work = busy && files.body.work ? photos.want(files.body.work) : null;
    // Nobody grinds grain in a flooded yard, and no fire burns there; at the water's edge work goes on, but
    // only until the water stands at the knees.
    const goesOn =
      share === 0 || onDryGround || (flood.deep <= KNEE && standsInFlood(f.ctx.content.buildings[b.type]));
    const { deep } = flood;
    const own: Shown = { body, work, low, front, cells, state, share, goesOn, shore, deep, wet: null };
    if (share > 0) own.wet = this.wetPicture(files, own, b);
    this.putShadow(files, own, x, y, f.view.tilePx);
    this.putBody(f, b, files, own, x, y);
    if (busy) this.putSmoke(b, look.smoke, own, x, y, f.view.tilePx);
  }

  private putSmoke(
    b: Building,
    points: readonly SmokePoint[],
    { goesOn, share, shore }: Shown,
    x: number,
    y: number,
    tilePx: number,
  ): void {
    for (const at of points) {
      const burns = goesOn && !(shore && depthAt(shore, at[0], at[1]) > 0);
      const strength = (burns ? 1 : 1 - share) * this.strength;
      this.p.smoke.add(x, y, tilePx, at, b.id * 3 + at[0], strength);
    }
  }

  private putShadow(files: LookFiles, own: Shown, x: number, y: number, tilePx: number): void {
    const { pool } = this.p.shadows;
    const { share, wet } = own;
    const k = tilePx / files.drawing.small;
    // What the water hides throws no shadow on it.
    if (wet?.shade) {
      const { texture, x: left, y: top } = wet.shade;
      pool.put(texture, x + left * k, y + top * k, k).alpha = share * this.strength;
    }
    const name = SHADE[own.state];
    const cell = own.cells?.[name];
    if (!cell || !own.low || share === 1) return;
    pool.put(own.low.cell(name, cell), x + cell[2] * k, y + cell[3] * k, k).alpha =
      (1 - share) * this.strength;
  }

  private putBody(f: Frame, b: Building, files: LookFiles, own: Shown, x: number, y: number): void {
    const { standing } = this.p;
    const { strength } = this;
    const { state, work, cells, low, share, wet } = own;
    const box = files.look.b[state];
    if (!box) return;
    const k = f.view.tilePx / files.drawing.ppt;
    // The whole building is moved by less than a pixel, so that its picture falls on the screen's pixels.
    const cx = x + Math.round(box[0] * k) - box[0] * k;
    const cy = y + Math.round(box[1] * k) - box[1] * k;
    const cell = cells?.[STRIP[state]];
    for (const part of wet ? [wet, own.goesOn && work ? this.wetWork(files, own, b) : null] : []) {
      if (!part) continue;
      standing.put(part.texture, cx + part.x * k, cy + part.y * k, k).alpha = strength;
      if (share >= 0.5) this.hide(f, b, files, own, part.texture, cx, cy, part.x, part.y);
    }
    if (share < 1) {
      if (share > 0) this.fading = true;
      standing.put(own.body.texture, cx + box[0] * k, cy + box[1] * k, k).alpha = (1 - share) * strength;
      if (share < 0.5) this.hide(f, b, files, own, own.body.texture, cx, cy, box[0], box[1]);
      const over = files.look.b.work;
      if (work && over) {
        standing.put(work.texture, cx + over[0] * k, cy + over[1] * k, k).alpha = (1 - share) * strength;
        if (share < 0.5) this.hide(f, b, files, own, work.texture, cx, cy, over[0], over[1]);
      }
    }
    const mud = b.stage !== undefined && share === 0 ? (MUD[damageStep(b.hp)] ?? 0) : 0;
    if (mud > 0 && cell && low) {
      const s = f.view.tilePx / files.drawing.small;
      standing.put(low.cell(STRIP[state], cell), cx + cell[2] * s, cy + cell[3] * s, s).alpha = mud;
    }
  }

  /**
   * Notes a picture that has just been put down for the living who may stand behind it. (cx, cy) is the
   * footprint's corner on the screen, (px, py) where the picture begins from there, in its own pixels.
   */
  private hide(
    f: Frame,
    b: Building,
    { drawing, look }: LookFiles,
    { front, state }: Shown,
    picture: Texture,
    cx: number,
    cy: number,
    px: number,
    py: number,
  ): void {
    if (this.strength < 1) return;
    const k = f.view.tilePx / drawing.ppt;
    const cell = look.front?.[state];
    const s = f.view.tilePx / drawing.small;
    const sheet =
      front && cell
        ? { texture: front.cell(`front-${state}`, cell), x: cx + cell[2] * s, y: cy + cell[3] * s, scale: s }
        : null;
    this.p.depth?.building(picture, cx + px * k, cy + py * k, k, { top: cy, north: b.y, h: b.h }, sheet);
  }

  /** The building as it stands in the water. Where nothing is known of its heights, only its foot is taken away. */
  private wetPicture(files: LookFiles, own: Shown, b: Building): WetPicture {
    const { look, drawing, body } = files;
    const { state, low, front, cells, shore } = own;
    const how = shore ? ` of ${b.id}` : front && look.front?.[state] ? '' : ' by its strip';
    return this.p.wet.get(`${body[state]}${how}`, shore ?? own.deep, () => ({
      body: own.body.texture,
      bodyBox: look.b[state] ?? [0, 0, 1, 1],
      low: low?.texture ?? null,
      strip: cells?.[STRIP[state]],
      shade: cells?.[SHADE[state]],
      front: front?.texture ?? null,
      frontCell: look.front?.[state],
      ppt: drawing.ppt,
      small: drawing.small,
      h: drawing.h,
    }));
  }

  /**
   * What is laid over a building while work goes on in shallow water. Its fires and open doors belong to what is seen
   * behind them, so they go by the heights of the building itself.
   */
  private wetWork(files: LookFiles, own: Shown, b: Building): WetPicture {
    const { look, drawing, body } = files;
    const { shore } = own;
    return this.p.wet.get(shore ? `${body.work} of ${b.id}` : `${body.work}`, shore ?? own.deep, () => ({
      body: (own.work as Photo).texture,
      bodyBox: look.b.work ?? [0, 0, 1, 1],
      low: own.low?.texture ?? null,
      strip: undefined,
      shade: undefined,
      front: own.front?.texture ?? null,
      frontCell: look.front?.[own.state],
      ppt: drawing.ppt,
      small: drawing.small,
      h: drawing.h,
    }));
  }

  /** Whether any of a look, its shadow or its smoke is on the screen. */
  private inView(f: Frame, files: LookFiles, state: PictureState, x: number, y: number): boolean {
    const { look, drawing } = files;
    const { vp, view } = f;
    const body = look.b[state];
    const cells = state === 'idle' ? look.low : look.low2;
    const shade = cells?.[SHADE[state]];
    const over = (left: number, top: number, w: number, h: number, k: number): boolean =>
      x + left * k < vp.pxW && y + top * k < vp.pxH && x + (left + w) * k > 0 && y + (top + h) * k > 0;
    const k = view.tilePx / drawing.ppt;
    if (body && over(body[0], body[1], body[2], body[3], k)) return true;
    if (shade && over(shade[2], shade[3], shade[4], shade[5], view.tilePx / drawing.small)) return true;
    return look.smoke.length > 0 && over(0, -SMOKE_REACH, drawing.w + 1, SMOKE_REACH, view.tilePx);
  }

  // ------------------------------------------------------------------ by the old drawing

  private putDrawing(f: Frame, b: Building, x: number, y: number): void {
    const px = f.view.tilePx;
    const above = buildingHeight(b.type, b.level ?? 0) + 1;
    if (
      y - above * px >= f.vp.pxH ||
      x - px >= f.vp.pxW ||
      x + (b.w + 1) * px <= 0 ||
      y + (b.h + 1) * px <= 0
    )
      return;
    const wet = standsInWater(f.s.map, b);
    const key = describeBuilding(this.desc, b, this.p.town.pictureIndex(b.type), this.season, wet);
    const d = this.p.standIns.building(this.desc, key);
    const k = px / d.px;
    const [left, top] = [Math.round(x - d.ox * k), Math.round(y - d.oy * k)];
    this.p.standing.put(d.texture, left, top, k);
    this.p.depth?.building(d.texture, left, top, k, { top: y, north: b.y, h: b.h }, null);
    this.drawn++;
  }
}

/** A yard, an oven or a wall in the shape in which this layer knows things: whole, dry and paid for. */
function yardAsBuilding(g: Scenery): Building {
  return {
    id: 1 + Math.floor(g.own * 0x3fffffff),
    type: 'house',
    x: g.x,
    y: g.y,
    w: g.w,
    h: g.h,
    built: 1,
    paid: true,
    hp: 100,
    staff: 0,
    eff: 0,
    buf: 0,
    paused: false,
    variant: 0,
    active: false,
  };
}

/** The photographs a building is shown by in this frame. */
interface Shown {
  body: Photo;
  work: Photo | null;
  low: Photo | null;
  /** The sheet that says how far south each point of the picture stands. */
  front: Photo | null;
  cells: Readonly<Record<string, Cell>> | undefined;
  state: PictureState;
  /** How far flood water has climbed: 0 dry, 1 wet. */
  share: number;
  /** Whether people work on in the water. */
  goesOn: boolean;
  /** How deep the water stands under all of it, in steps. */
  deep: number;
  /** The depth point by point, where the water stands under a part of it only. */
  shore: Shore | null;
  /** The same building as it stands in the water, or null where it is dry. */
  wet: WetPicture | null;
}
