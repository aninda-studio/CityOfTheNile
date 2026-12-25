// SPDX-License-Identifier: GPL-3.0-or-later
//
// A layer of sprites that is filled anew for each painting, from the back to the front. The sprites
// themselves are kept and used again, so that a town of hundreds of things makes nothing new per frame.
import { Container, Sprite, Texture } from 'pixi.js';

export class SpritePool {
  readonly node = new Container();
  private readonly sprites: Sprite[] = [];
  private used = 0;
  private shown = 0;

  /** Sprites put down since `begin`. */
  get count(): number {
    return this.used;
  }

  begin(): void {
    this.used = 0;
  }

  /** The next sprite, in front of those before it: plain, with its picture's top left corner at (x, y). */
  put(texture: Texture, x: number, y: number, scale: number): Sprite {
    let sprite = this.sprites[this.used++];
    if (sprite) {
      sprite.texture = texture;
      sprite.visible = true;
    } else {
      sprite = new Sprite({ texture, roundPixels: false });
      this.sprites.push(sprite);
      this.node.addChild(sprite);
    }
    sprite.position.set(x, y);
    sprite.scale.set(scale);
    sprite.skew.set(0, 0);
    sprite.pivot.set(0, 0);
    sprite.alpha = 1;
    sprite.tint = 0xffffff;
    return sprite;
  }

  /** Hides what was put down last time and not again. Its textures are let go, since they may be destroyed. */
  end(): void {
    for (let i = this.used; i < this.shown; i++) {
      const sprite = this.sprites[i] as Sprite;
      sprite.visible = false;
      sprite.texture = Texture.EMPTY;
    }
    this.shown = this.used;
  }

  destroy(): void {
    this.node.destroy({ children: true });
    this.sprites.length = 0;
    this.used = 0;
    this.shown = 0;
  }
}
