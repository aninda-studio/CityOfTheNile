// SPDX-License-Identifier: GPL-3.0-or-later
//
// What those of a crew do on deck who have nothing to do. The two of one bench turn to each other now and then and talk;
// else one sits, one eats or drinks, one twists cord, and one shades his eyes and looks out over the river, each for a
// while and each with his face to another side. On a voyage with a fair wind most of the hours are like that. All of it
// is a guess: docs/research/life/ranks.md 2.7 knows only that they sat in the shade of the sail.
import type { Being } from '../being';
import { scatter } from '../scatter';
import { aboard, type Deck, type Step } from '../steps';
import type { Why } from '../whys';

/** What one does at the bank, or while the stream carries her; and under a sail, where nobody stands without need. */
const AT_EASE = ['sit', 'sit', 'squat', 'squat', 'eat', 'mend', 'mend', 'drink', 'shade'];
const UNDER_SAIL = ['sit', 'sit', 'squat', 'eat', 'mend'];
/** Seconds for which one goes on with it: nobody drinks, or looks out, for as long as he sits. */
const LASTS = [12, 32] as const;
const BRIEFLY = [5, 9] as const;
const BRIEF: ReadonlySet<string> = new Set(['drink', 'shade']);
/** So far to the side he turns meanwhile, in radians. */
const TURNS = { easy: 1, sail: 0.6 };
/** The two of one bench have a word in some of the spans of so many seconds; with less of it left nobody begins. */
const TALK = { seconds: 14, share: 0.3, least: 4 };

/** Which span of theirs it is by now, and the seconds that are left of it. */
function spanOf(seed: number, seconds: number): [number, number] {
  const spans = seconds / TALK.seconds + scatter(seed, 111);
  const n = Math.floor(spans);
  return [n, (n + 1 - spans) * TALK.seconds];
}

const talks = (seed: number, span: number): boolean => scatter(seed, 112, span) < TALK.share;

/**
 * What he does next at his place. `mate`: he who sits on the same bench and has nothing to do either; `stands`: there is
 * room to stand over the deck.
 */
export function leisureOf(
  me: Being,
  boat: Being,
  at: Deck,
  mate: (Deck & { readonly seed: number }) | null,
  stands: boolean,
  why: Why,
  until: () => boolean,
): Step {
  const { dice } = me;
  let most: number = LASTS[1];
  if (mate && stands) {
    const seed = Math.min(me.seed, mate.seed);
    const [span, left] = spanOf(seed, boat.company.town.seconds);
    if (talks(seed, span) && left > TALK.least) {
      const turn = Math.atan2(mate.side - at.side, mate.ahead - at.ahead);
      return aboard(boat, { ...at, turn }, 'talk', left, why, { until });
    }
    // So that both of them begin with it at once.
    if (talks(seed, span + 1)) most = left;
    else if (talks(seed, span + 2)) most = left + TALK.seconds;
  }
  const act = dice.pick(stands ? AT_EASE : UNDER_SAIL);
  const wide = stands ? TURNS.easy : TURNS.sail;
  const turn = at.turn + dice.between(-wide, wide);
  const [least, longest] = BRIEF.has(act) ? BRIEFLY : LASTS;
  me.hold(act === 'drink' ? 'cup' : '');
  return aboard(boat, { ...at, turn }, act, Math.min(most, dice.between(least, longest)), why, { until });
}
