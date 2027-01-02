// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history card of a mission: what is known, what is uncertain and what the game changed, each
// under a plain heading, then any notes the mission points to and the works behind all of it. It is
// read from the content: `<root>.known`, `<root>.unsure`, `<root>.changed` and `<root>.sources` in
// the text tables, the mission's `historyCards`, a list of text keys of notes, and the works each
// note rests on (src/content/note-works.ts). Parts that are not written are left out.
import { NOTE_WORKS } from '../../content/note-works';
import type { MissionDef } from '../../core';
import { cap } from '../panels/parts';
import { Sheet } from '../sheet';
import { placeAndDate } from './missions';
import { Paragraphs } from './parts';
import { hasText, optional, t } from './text';
import './menus.css';

const PARTS = ['known', 'unsure', 'changed'] as const;

/** A mission's own note on a thing that keeps its usual name: 'mission.m2.as.b.bakery.h' is still the bakery's. */
const OWN_NOTE = /^mission\.\w+\.as\.(.+)$/;

/**
 * The heading for a note: the name of the thing a '<thing>.h' note is about, with a capital letter (goods are
 * named in small letters, for the middle of a sentence), or ours for a general note.
 */
export function noteHeading(key: string): string | null {
  if (!key.endsWith('.h')) return key.startsWith('note.') ? optional(`ui.${key}`) : null;
  const thing = key.slice(0, -2);
  const name = optional(thing) ?? optional(OWN_NOTE.exec(thing)?.[1] ?? '');
  return name ? cap(name) : null;
}

/** Works as short citations, one to a line. */
export function Works({ works, part }: { works: readonly string[]; part?: string }) {
  return (
    <ul class="m-works" data-part={part}>
      {works.map((work) => (
        <li key={work}>{work}</li>
      ))}
    </ul>
  );
}

/** The works behind a card: the mission's own, one to a line of its text, then those of the notes; each once. */
export function worksOf(mission: MissionDef, notes: readonly string[]): string[] {
  const own = (optional(`${mission.text}.sources`) ?? '').split(/\n+/).map((line) => line.trim());
  const works = new Set([...own.filter(Boolean), ...notes.flatMap((key) => NOTE_WORKS[key] ?? [])]);
  return [...works];
}

/** The card's contents, for a sheet or a page. */
export function HistoryBody({ mission }: { mission: MissionDef }) {
  const parts = PARTS.filter((part) => hasText(`${mission.text}.${part}`));
  const notes = mission.historyCards.filter(hasText);
  const works = worksOf(mission, notes);
  const written = parts.length > 0 || notes.length > 0;
  return (
    <div class="m-history" data-history={mission.id}>
      {written ? null : <p class="m-text">{t('ui.history.none')}</p>}
      {parts.map((part) => (
        <section key={part} class="m-section" data-part={part}>
          <h3 class="m-label">{t(`ui.history.${part}`)}</h3>
          <Paragraphs text={t(`${mission.text}.${part}`)} />
        </section>
      ))}
      {notes.length > 0 ? (
        <section class="m-section" data-part="notes">
          <h3 class="m-label">{t('ui.history.notes')}</h3>
          {notes.map((key) => (
            <div key={key} class="m-entry">
              {noteHeading(key) ? <h4 class="m-entry-name">{noteHeading(key)}</h4> : null}
              <Paragraphs text={t(key)} />
            </div>
          ))}
        </section>
      ) : null}
      <section class="m-section" data-part="sources">
        <h3 class="m-label">{t('ui.history.sources')}</h3>
        {works.length > 0 ? <Works works={works} part="own-sources" /> : null}
        <p class="m-note">{t('ui.history.sources.all')}</p>
      </section>
    </div>
  );
}

export interface HistorySheetProps {
  mission: MissionDef;
  onClose(): void;
}

/** The history card as a sheet over the briefing or the paused game. */
export function HistorySheet({ mission, onClose }: HistorySheetProps) {
  return (
    <Sheet
      title={t('ui.history.title')}
      subtitle={placeAndDate(mission)}
      onClose={onClose}
      modal
      name="history"
    >
      <HistoryBody mission={mission} />
    </Sheet>
  );
}
