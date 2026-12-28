// SPDX-License-Identifier: GPL-3.0-or-later
//
// A mother that lies, and her young: where each of them lies, measured from her own body.
import type { Being } from '../../../src/life/being';

/** From her middle to the middle of one of the young: along her towards her head, and out from her back to her feet. */
export function fromHer(mother: Being, me: Being): { along: number; out: number } {
  const [dx, dy] = [me.x - mother.x, me.y - mother.y];
  const [c, s] = [Math.cos(mother.heading), Math.sin(mother.heading)];
  const right = c * dy - s * dx;
  return { along: c * dx + s * dy, out: mother.mirrored ? right : -right };
}

/** Those of the young that lie under her or away from her belly although she has lain there flat for a while. */
export class AtHerBelly {
  /** Looks at one of the young beside a mother that lies flat, and how many of them found it at her belly. */
  looks = 0;
  well = 0;
  /** What was wrong when it was wrong. */
  readonly wrong = new Set<string>();
  private since = 0;

  /** One look; so many seconds have passed since the one before. */
  look(mother: Being, young: readonly Being[], seconds: number): void {
    const at = mother.sprawl();
    const flat = at !== null && mother.actName === 'sleep' && mother.mix === 0 && !mother.hidden;
    this.since = flat ? this.since + seconds : 0;
    // When she rolls over they crawl after her; that takes them a moment.
    if (!at || this.since < 3) return;
    for (const me of young) {
      if (me.hidden || me.mix > 0 || !['sleep', 'drink'].includes(me.actName)) continue;
      this.looks++;
      const { along, out } = fromHer(mother, me);
      // Her belly is a third of her length away from her back, and her legs are as long again.
      const nose = out - me.length / 2;
      const right = Math.abs(along) < at.length / 2 && nose > at.length * 0.27 && nose < at.length * 0.9;
      if (right) this.well++;
      else
        this.wrong.add(`${me.role} ${me.n} ${me.actName}: along ${along.toFixed(2)}, out ${out.toFixed(2)}`);
    }
  }
}
