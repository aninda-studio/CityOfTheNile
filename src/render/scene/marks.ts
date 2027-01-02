// SPDX-License-Identifier: GPL-3.0-or-later
//
// What lies over the map for the player's hand and eye: the lens tint, the outline of the selected
// building, the ghost of what is about to be built or painted, the ring round a tile, and short effects.
// All of it is drawn on the 2D canvas. Over the old painting it is drawn afresh in every frame; over the
// scene the canvas is clear, and is painted again only when something on it has changed or moves.
import { type Ctx2D, drawBuilding } from '../../art';
import { seasonOf } from '../../core/calendar';
import { lookApart, makeBuilding } from '../../core/state';
import type { Building, BuildingId, Content, GameState } from '../../core/types';
import { Effects } from '../effects';
import { LensLayer } from '../lens';
import { crossTile, drawPaintGhost, markRing, outlineGhost, outlineSelected, tintTile } from '../overlay';
import { type LookFiles, loadPicture, lookOf, PICTURES, pictureName } from '../pictures';
import { blitSprite, SpriteCache } from '../sprites';
import type { Ghost } from '../types';
import { blankSprite, describeFinished } from './flat';
import type { Frame, Town } from './town';

const GHOST_ALPHA = 0.62;

/** Remembers a row of values and tells whether the next row differs from it. */
export class Fingerprint {
  private row: readonly unknown[] = [];

  changed(...row: unknown[]): boolean {
    const same = row.length === this.row.length && row.every((value, i) => value === this.row[i]);
    this.row = row;
    return !same;
  }

  /** The next row will count as changed. */
  forget(): void {
    this.row = [];
  }
}

/** The finished, sound building that a ghost stands for, on the spot where it would be built, with the look it will have. */
export function ghostBuilding(
  s: GameState,
  content: Content,
  type: BuildingId,
  x: number,
  y: number,
): Building {
  const b = makeBuilding(content, s.nextId, type, x, y);
  b.built = 1;
  b.variant = lookApart(s.buildings, b);
  const stages = content.monuments[type]?.stages.length ?? 0;
  if (stages > 0) b.stage = stages - 1;
  // A date grove is shown full grown.
  b.timer = Number.MAX_SAFE_INTEGER;
  return b;
}

interface Photo {
  name: string;
  files: LookFiles;
  picture: ImageBitmap;
}

/** The photograph of the building in hand. The last one is shown until the next has arrived. */
export class HandPhoto {
  private wanted = '';
  private missed = false;
  private shown: Photo | null = null;

  constructor(private readonly load: (address: string) => Promise<ImageBitmap> = loadPicture) {}

  /**
   * `name`: the drawing the look belongs to; a photograph of another drawing is never shown for it. 'coming'
   * while the first one is on its way, null when there is none to be had.
   */
  of(name: string, files: LookFiles | null): Photo | 'coming' | null {
    const address = files?.body.idle ?? '';
    if (this.shown && this.shown.name !== name) this.drop();
    if (!files || !address) return null;
    if (address !== this.wanted) {
      this.wanted = address;
      this.missed = false;
      void this.fetch(name, files, address);
    }
    return this.shown ?? (this.missed ? null : 'coming');
  }

  drop(): void {
    this.shown?.picture.close();
    this.shown = null;
    this.wanted = '';
  }

  private async fetch(name: string, files: LookFiles, address: string): Promise<void> {
    const picture = await this.load(address).catch(() => null);
    if (this.wanted !== address) picture?.close();
    else if (picture) {
      this.shown?.picture.close();
      this.shown = { name, files, picture };
    } else this.missed = true;
  }
}

export class Marks {
  readonly effects = new Effects();
  private readonly lens = new LensLayer();
  private readonly photo = new HandPhoto();
  /** Holds the old drawing of a building in hand that has no photograph. */
  private readonly drawings = new SpriteCache();
  private readonly desc = blankSprite();
  private readonly painted = new Fingerprint();
  private clear = false;

  constructor(private readonly town: Town) {}

  /** Draws everything over what is on the canvas already. `photos`: the ghost may be a photograph. */
  draw(c: Ctx2D, f: Frame, photos: boolean): void {
    const { s, ctx, o, view, tiles } = f;
    this.lens.draw(c, s, ctx, o, view, tiles);
    this.drawSelection(c, f);
    if (o.ghost) this.drawGhost(c, f, o.ghost, photos);
    else this.photo.drop();
    if (o.markTile >= 0 && o.markTile < s.map.w * s.map.h) this.drawMark(c, f);
    this.effects.draw(c, view, tiles, f.now, o.reducedMotion);
    this.clear = false;
  }

  /** Keeps the clear canvas over the scene up to date. Returns true if it had to be painted. */
  refresh(c: Ctx2D, f: Frame): boolean {
    const { o } = f;
    const something =
      o.lens !== 'none' || o.selectedId > 0 || o.ghost !== null || o.markTile >= 0 || this.effects.count > 0;
    if (!something) {
      if (this.clear) return false;
      wipe(c, f);
      this.photo.drop();
      this.painted.forget();
      this.clear = true;
      return true;
    }
    const moves = this.effects.count > 0 || (!o.reducedMotion && (o.selectedId > 0 || o.markTile >= 0));
    if (!this.hasChanged(f) && !moves) return false;
    wipe(c, f);
    this.draw(c, f, true);
    return true;
  }

  reset(): void {
    this.lens.reset();
    this.effects.clear();
    this.drawings.reset();
    this.photo.drop();
    this.painted.forget();
    this.clear = false;
  }

  /** Everything the canvas depends on but the clock. */
  private hasChanged(f: Frame): boolean {
    const { s, ctx, o, view, vp } = f;
    const { ghost } = o;
    const photo = ghost?.kind === 'building' ? this.photoOf(f, ghost) : null;
    return this.painted.changed(
      view.tilePx,
      view.left,
      view.top,
      vp.pxW,
      vp.pxH,
      s,
      s.day,
      s.map.rev,
      s.map.waterRev,
      ctx.cache.rev,
      ctx.cache.day,
      o.lens,
      o.lensLevel,
      o.lensReach,
      o.selectedId,
      o.markTile,
      ghost?.kind,
      ghost?.kind === 'building' ? ghost.b : ghost?.tiles,
      ghost?.kind === 'building' ? ghost.x : ghost?.ok,
      ghost?.kind === 'building' ? ghost.y : 0,
      ghost?.kind === 'building' ? ghost.check : 0,
      photo === 'coming' ? photo : photo?.picture,
    );
  }

  private drawSelection(c: Ctx2D, { s, ctx, o, view }: Frame): void {
    if (o.selectedId <= 0) return;
    const b = ctx.cache.byId.get(o.selectedId) ?? s.buildings.find((x) => x.id === o.selectedId);
    if (!b) return;
    const px = view.tilePx;
    const x = b.x * px - view.left;
    const y = b.y * px - view.top;
    outlineSelected(c, x, y, b.w * px, b.h * px, px, o.timeMs, o.reducedMotion);
  }

  private drawMark(c: Ctx2D, { s, o, view }: Frame): void {
    const px = view.tilePx;
    const tx = o.markTile % s.map.w;
    const ty = (o.markTile - tx) / s.map.w;
    markRing(c, tx * px - view.left, ty * px - view.top, px, o.timeMs, o.reducedMotion);
  }

  private drawGhost(c: Ctx2D, f: Frame, ghost: Ghost, photos: boolean): void {
    const { s, ctx, view } = f;
    if (ghost.kind === 'paint') {
      drawPaintGhost(c, s.map, view, ghost.tiles, ghost.ok);
      return;
    }
    const def = ctx.content.buildings[ghost.b];
    if (!def) return;
    const px = view.tilePx;
    const x = ghost.x * px - view.left;
    const y = ghost.y * px - view.top;
    const tiles = ghost.check.tiles;
    for (let k = 0; k < def.w * def.h; k++) {
      const tx = k % def.w;
      tintTile(c, x + tx * px, y + ((k - tx) / def.w) * px, px, tiles[k] !== false);
    }
    c.globalAlpha = GHOST_ALPHA;
    this.drawGhostPicture(c, f, ghost, photos, x, y);
    c.globalAlpha = 1;
    outlineGhost(c, x, y, def.w * px, def.h * px, px, ghost.check.ok);
    for (let k = 0; k < def.w * def.h; k++) {
      if (tiles[k] !== false) continue;
      const tx = k % def.w;
      crossTile(c, x + tx * px, y + ((k - tx) / def.w) * px, px);
    }
  }

  private drawGhostPicture(
    c: Ctx2D,
    f: Frame,
    ghost: Extract<Ghost, { kind: 'building' }>,
    photos: boolean,
    x: number,
    y: number,
  ): void {
    const px = f.view.tilePx;
    const photo = photos ? this.photoOf(f, ghost) : null;
    // The outline alone marks the place until the photograph is there.
    if (photo === 'coming') return;
    const box = photo?.files.look.b.idle;
    if (photo && box) {
      const k = px / photo.files.drawing.ppt;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(photo.picture, x + box[0] * k, y + box[1] * k, box[2] * k, box[3] * k);
      return;
    }
    const season = seasonOf(f.s.day);
    const key = describeFinished(this.desc, f.ctx.content, ghost.b, this.town.pictureIndex(ghost.b), season);
    this.drawings.beginFrame(f.number, px);
    const drawing = this.drawings.building(this.desc, key);
    if (drawing) blitSprite(c, drawing, x, y, px);
    else {
      c.save();
      c.translate(x, y);
      drawBuilding(c, this.desc, px, 0);
      c.restore();
    }
    this.drawings.endFrame();
  }

  private photoOf(f: Frame, ghost: Extract<Ghost, { kind: 'building' }>) {
    const name = pictureName(PICTURES, ghost.b, f.ctx.mission);
    if (!PICTURES[name]) return this.photo.of(name, null);
    const b = ghostBuilding(f.s, f.ctx.content, ghost.b, ghost.x, ghost.y);
    return this.photo.of(name, lookOf(PICTURES, name, b, f.s.map));
  }
}

function wipe(c: Ctx2D, { vp }: Frame): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.clearRect(0, 0, vp.pxW, vp.pxH);
}
