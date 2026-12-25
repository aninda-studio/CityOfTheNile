// SPDX-License-Identifier: GPL-3.0-or-later
//
// The land's side of the contract with the scene (docs/design/notes/pictures.md, "The land"). The scene
// asks for the land here and knows nothing of what lies behind it.
import type { WebGLRenderer } from 'pixi.js';
import { type Land, type LandInput, type LandOptions, PaintedLand } from './land';
import { QUALITIES } from './pace';

export type { Land, LandInput, LandView } from './land';

/**
 * The painted land. Once all its pictures are there, it times itself, one single time, and settles how
 * finely it paints on this device.
 */
class MeasuredLand implements Land {
  readonly node;
  private readonly land: PaintedLand;
  private measured = false;

  constructor(renderer: WebGLRenderer) {
    this.land = new PaintedLand(renderer, asked());
    this.node = this.land.node;
  }

  prepare(): Promise<void> {
    return this.land.prepare();
  }

  get settled(): boolean {
    return this.measured && this.land.settled;
  }

  update(input: LandInput): boolean {
    const changed = this.land.update(input);
    if (this.measured || !this.land.settled || input.view.width === 0) return changed;
    this.measured = true;
    if (this.land.judged) return changed;
    this.land.measure(input.view);
    // What has just been settled is seen in the next picture; this one is painted as it was.
    return this.land.update(input) || changed;
  }

  destroy(): void {
    this.land.destroy();
  }
}

/** While developing, the page's address may say how finely the land is painted: `?quality=1`. */
function asked(): LandOptions {
  if (!import.meta.env.DEV) return {};
  const wanted = Number(new URLSearchParams(window.location.search).get('quality'));
  const quality = QUALITIES.find((q) => q === wanted);
  return quality ? { quality } : {};
}

export function createLand(renderer: WebGLRenderer): Land {
  return new MeasuredLand(renderer);
}
