// SPDX-License-Identifier: GPL-3.0-or-later
//
// A history note shown where the player meets the thing it is about: on a building's card, beside a
// discovery, under a good, on the calendar. The words are those of the history notes
// (src/content/text/history.en.ts). A phone is small, so the note is folded away behind a button
// named "History" and opens at a tap; on a screen with room to spare it starts open.
import { useEffect, useRef, useState } from 'preact/hooks';
import { hasText, t } from './game/text';
import { Glyph } from './icons';

/** A screen this large (a tablet, a desktop window) has room for the notes without folding. */
const ROOMY = '(min-width: 700px) and (min-height: 700px)';

function startsOpen(): boolean {
  return typeof matchMedia === 'function' && matchMedia(ROOMY).matches;
}

/** The text keys of a list that have a text. A note that is not written is simply not shown. */
export function writtenNotes(keys: readonly string[]): string[] {
  return keys.filter((key) => hasText(key));
}

export interface HistoryNoteProps {
  /** The text keys of the notes, in the order they are shown: `b.granary.h`, `note.forecast`. */
  keys: readonly string[];
  /** What the notes are about, for screen readers: the button then reads "History: granary". */
  about?: string;
  /**
   * Called when the note has been opened or folded away and the page has been laid out again: the
   * sheet it stands in has grown or shrunk, and whoever cares what the sheet covers can look again.
   */
  resized?(): void;
}

/** The notes behind a "History" button. Nothing is drawn if none of them is written. */
export function HistoryNote({ keys, about, resized }: HistoryNoteProps) {
  const [open, setOpen] = useState(startsOpen);
  const toggled = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const written = writtenNotes(keys);
  // After a tap on the button, once the note is on the page (or off it): tell whoever asked. The
  // effect runs when the fold changes and not on every draw, with the callback of that draw.
  useEffect(() => {
    if (!toggled.current) return;
    // A note that opens at the foot of a sheet would open out of sight: bring it into view.
    if (open) root.current?.scrollIntoView?.({ block: 'nearest' });
    resized?.();
  }, [open]);
  if (written.length === 0) return null;
  return (
    <div ref={root} class={`history-note${open ? ' open' : ''}`} data-history-note={written[0]}>
      <button
        type="button"
        class="history-note-toggle"
        data-act="history-note"
        aria-expanded={open}
        aria-label={about ? t('play.history.of', { name: about }) : undefined}
        onClick={() => {
          toggled.current = true;
          setOpen(!open);
        }}
      >
        <Glyph id="note" size={20} />
        <span>{t('play.history')}</span>
        <Glyph id={open ? 'up' : 'down'} size={20} />
      </button>
      {open
        ? written.map((key) => (
            <p key={key} class="history-note-text">
              {t(key)}
            </p>
          ))
        : null}
    </div>
  );
}
