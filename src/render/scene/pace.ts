// SPDX-License-Identifier: GPL-3.0-or-later
//
// How often the scene is painted while the map itself is at rest and only water, people and smoke move:
// about thirty times a second. A device that needs long for one picture (above all one without a graphics
// chip, where the browser works everything out itself) is asked less often, so that the game's clock and
// the player's finger keep at least half of its time. A map that is pushed along is painted at every frame.

/** Between two pictures at rest pass at least so many milliseconds ... */
const LEAST_MS = 30;
/** ... twice the time that a picture takes, if that is longer than this ... */
const QUICK_MS = 45;
const REST_SHARE = 2;
/** ... but no more than this. */
const MOST_MS = 300;
/** A chip that has not answered after so long is not waited for. */
const PATIENCE_MS = 2000;

/** The chip's queue of work: a mark can be put at its end, and asked about later. */
export interface Queue {
  mark(): void;
  /** Whether the chip has come to the mark. */
  reached(): boolean;
}

export class Pace {
  private gap = LEAST_MS;
  private askedAt = Number.NEGATIVE_INFINITY;
  /** When the picture that is being waited for was handed to the chip; null when none is. */
  private markedAt: number | null = null;

  /** `answered` hears how long each picture took that was waited for, from the page's call to the chip's answer. */
  constructor(
    private readonly queue: Queue,
    private readonly answered: (ms: number) => void = () => {},
  ) {}

  /** Whether it is time to look whether anything has moved. */
  due(now: number): boolean {
    return !this.busy(now) && now - this.askedAt >= this.gap;
  }

  /** Call when the scene has been looked at, whether it was then painted or not. */
  asked(now: number): void {
    this.askedAt = now;
  }

  /** Call when a picture has been handed to the chip. */
  painted(now: number): void {
    // While one is being waited for, the next ones are not marked: the first tells enough.
    if (this.busy(now)) return;
    this.queue.mark();
    this.markedAt = now;
  }

  /** Whether the chip is still at the marked picture. When it has just finished, the gap is set by the time it took. */
  private busy(now: number): boolean {
    if (this.markedAt === null) return false;
    const took = now - this.markedAt;
    if (!this.queue.reached() && took < PATIENCE_MS) return true;
    this.markedAt = null;
    this.answered(took);
    this.gap = took <= QUICK_MS ? LEAST_MS : Math.min(MOST_MS, took * REST_SHARE);
    return false;
  }
}

/** The queue of a WebGL 2 context. */
export class ChipQueue implements Queue {
  private fence: WebGLSync | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  mark(): void {
    const { gl } = this;
    if (this.fence) gl.deleteSync(this.fence);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    // Without this the mark might wait in the page and never be reached.
    gl.flush();
  }

  reached(): boolean {
    const { gl, fence } = this;
    if (!fence) return true;
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
    gl.deleteSync(fence);
    this.fence = null;
    return true;
  }
}
