// SPDX-License-Identifier: GPL-3.0-or-later
//
// The card of a person or a beast: what it is doing at this moment and why, whose it is, its age and what is
// particular about it, and one thing that is known of its kind with the work that says so. Life goes on while the
// card is open, so it asks again a few times a second; the soft mark on the map goes with whom it is about
// (src/render/scene/living.ts). The words are chosen in being-words.ts.
import { useEffect, useState } from 'preact/hooks';
import type { BeingCard as Told } from '../../life/types';
import { useLatest } from '../hooks';
import { Sheet } from '../sheet';
import { beingInWords, inTurn, noteOn, type Said } from './being-words';
import { t } from './text';

/** How often the card asks what its subject is doing. */
const ASK_MS = 300;

export interface BeingCardProps {
  /** Who it is about and what they are doing now; null once they are out of sight for good. */
  describe(): Told | null;
  close(): void;
}

/** What stands on the card: the last that was seen of somebody who has gone, and the sentence of the moment. */
interface Shown {
  told: Told | null;
  doing: Said;
}

function look(told: Told | null, before: Shown | null, now: number): Shown {
  const words = told ? beingInWords(told).doing : t('play.being.gone');
  return { told: told ?? before?.told ?? null, doing: inTurn(before?.doing ?? null, words, now) };
}

export function BeingCard({ describe, close }: BeingCardProps) {
  const [shown, setShown] = useState(() => look(describe(), null, performance.now()));
  const ask = useLatest(describe);
  useEffect(() => {
    const clock = setInterval(
      () => setShown((before) => look(ask.current(), before, performance.now())),
      ASK_MS,
    );
    return () => clearInterval(clock);
  }, [ask]);
  const { told, doing } = shown;
  if (!told) return null;
  const { title, lines } = beingInWords(told);
  const known = noteOn(told.kind);
  return (
    <Sheet title={title} onClose={close} compact name="being">
      <div data-being={told.kind}>
        <p class="being-doing">{doing.words}</p>
        {lines ? <p class="line">{lines}</p> : null}
        {known ? (
          <div class="being-known">
            <p>{known.note}</p>
            <p class="caption">{known.source}</p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
