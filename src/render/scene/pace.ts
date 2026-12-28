// SPDX-License-Identifier: GPL-3.0-or-later
//
// When the scene is painted. While the map is at rest and only water, people and smoke move, about thirty
// times a second. A map that is pushed along is painted as often as the chip can follow. In no case are
// more pictures handed to the chip than it has room for: a device that needs long for one (above all one
// without a graphics chip, where the browser works every point out itself) would else have a queue that
// never ends, and neither the clock nor the player's finger would get through. Such a device rests as long
// as it paints.

/** Between two pictures at rest pass at least so many milliseconds ... */
const LEAST_MS = 30;
/** ... or twice the time that a picture takes, if it takes longer than this ... */
const QUICK_MS = 45;
const REST_SHARE = 2;
/** ... but no more than this. */
const MOST_MS = 1500;
/** A quick chip may have the next picture lying ready while it still draws one: so a pushed map moves without a hitch. */
const LIES_READY = 2;
/**
 * A chip that has not answered after so long is not waited for. The time is so long because a processor that draws in the
 * place of a chip may need seconds for one picture while the town's photographs come in; if it were given the next before it
 * has done the last, the pictures would pile up, and the page would answer the player only when the pile is worked off.
 */
const PATIENCE_MS = 8000;
/** Asked so often at least: a page that was itself held up for so long has not given the chip a chance to answer. */
const ASKED_LEAST = 10;
/**
 * One that has answered before is given up only when it has failed to so often one after the other; one that never has, at
 * once: it may have no way to answer. Then it is never waited for again and gets a picture so often.
 */
const MUTE = 3;
const UNHEARD_MS = 100;

/** Why a picture is wanted. */
export type Cause =
  /** The canvas has been emptied: it is filled in this very frame, whatever the chip is at. */
  | 'empty'
  /**
   * The player's hand moved something: it is followed as closely as the chip can, and no closer. Pictures that wait before a
   * slow chip would show every push seconds after it was made.
   */
  | 'hand'
  /** Something moves or has changed by itself: it is shown when its turn comes. */
  | 'turn';

/** The chip's queue of work: marks can be put at its end, and asked about later. */
export interface Queue {
  mark(): void;
  /** How many of the marks the chip has not come to yet. */
  readonly ahead: number;
  /** Takes all marks away. */
  forget(): void;
}

/** A picture that was handed to the chip: when, and whether the chip had nothing else to do then. */
interface Handed {
  at: number;
  alone: boolean;
  /** How often the chip was asked since. */
  asked: number;
}

export class Pace {
  private gap = LEAST_MS;
  /** Whether the chip has shown that it is quick; until then it is taken for a slow one. */
  private quick = false;
  private askedAt = Number.NEGATIVE_INFINITY;
  /** Those that the chip has not finished, the oldest first. */
  private readonly handed: Handed[] = [];
  /** Pictures in a row that were given up waiting for; whether the chip has ever answered, and whether it never will. */
  private unanswered = 0;
  private answers = false;
  private mute = false;

  /** `answered` hears how long each picture took that had the chip for itself, from the page's call to the chip's answer. */
  constructor(
    private readonly queue: Queue,
    private readonly answered: (ms: number) => void = () => {},
  ) {}

  /** Whether the scene may be painted now, or looked at whether anything in it has moved. */
  due(now: number, cause: Cause = 'turn'): boolean {
    this.listen(now);
    if (cause === 'empty') return true;
    if (cause === 'hand') return this.handed.length < (this.quick ? LIES_READY : 1);
    return this.handed.length === 0 && now - this.askedAt >= this.gap;
  }

  /** Call when the scene has been looked at, whether it was then painted or not. */
  asked(now: number): void {
    this.askedAt = now;
  }

  /** Call when a picture has been handed to the chip. */
  painted(now: number): void {
    if (this.mute) return;
    this.handed.push({ at: now, alone: this.handed.length === 0, asked: 0 });
    this.queue.mark();
  }

  /** Crosses off what the chip has finished since the last time. */
  private listen(now: number): void {
    const { handed, queue } = this;
    if (handed.length === 0) return;
    for (let done = handed.length - queue.ahead; done > 0; done--) {
      const { at, alone } = handed.shift() as Handed;
      this.unanswered = 0;
      this.answers = true;
      // One that had to wait for another says nothing about the time a picture takes.
      if (alone) this.took(now - at);
    }
    const oldest = handed[0];
    if (!oldest || ++oldest.asked < ASKED_LEAST || now - oldest.at < PATIENCE_MS) return;
    handed.length = 0;
    queue.forget();
    this.took(PATIENCE_MS);
    this.mute = ++this.unanswered >= (this.answers ? MUTE : 1);
    if (this.mute) this.gap = UNHEARD_MS;
  }

  private took(ms: number): void {
    this.answered(ms);
    this.quick = ms <= QUICK_MS;
    this.gap = this.quick ? LEAST_MS : Math.min(MOST_MS, ms * REST_SHARE);
  }
}

/** The queue of a WebGL 2 context. */
export class ChipQueue implements Queue {
  /** One for each mark, the oldest first; null where the context could not give one. */
  private readonly fences: (WebGLSync | null)[] = [];

  constructor(private readonly gl: WebGL2RenderingContext) {}

  mark(): void {
    const { gl } = this;
    this.fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
    // Without this the mark might wait in the page and never be reached.
    gl.flush();
  }

  get ahead(): number {
    const { gl, fences } = this;
    while (fences.length > 0) {
      const [oldest] = fences;
      if (oldest && gl.getSyncParameter(oldest, gl.SYNC_STATUS) !== gl.SIGNALED) break;
      gl.deleteSync(oldest ?? null);
      fences.shift();
    }
    return fences.length;
  }

  forget(): void {
    for (const fence of this.fences) this.gl.deleteSync(fence);
    this.fences.length = 0;
  }
}
