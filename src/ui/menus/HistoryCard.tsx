// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history card of a mission: what is known, what is uncertain and what the game changed, each
// under a plain heading, then any notes the mission points to and the works behind them. All of it
// is read from the content: `<root>.known`, `<root>.unsure`, `<root>.changed` and `<root>.sources`
// in the text tables, and the mission's `historyCards`, a list of text keys. A key that names a
// subject of the source list (src/content/sources.ts) shows that subject's works; any other key
// that has a text is shown as a note. Parts that are not written are left out.
import { SOURCES, SOURCES_WIKIPEDIA_KEY, type SourceGroup } from '../../content/sources';
import type { MissionDef } from '../../core';
import { Sheet } from '../sheet';
import { placeAndDate } from './missions';
import { Paragraphs } from './parts';
import { hasText, optional, t } from './text';
import './menus.css';

const PARTS = ['known', 'unsure', 'changed'] as const;

/** The heading for a note: the name of the thing a '<thing>.h' note is about, or ours for a general note. */
function noteHeading(key: string): string | null {
  if (key.endsWith('.h')) return optional(key.slice(0, -2));
  return key.startsWith('note.') ? optional(`ui.${key}`) : null;
}

/** The works of one subject: books and papers as a list, the encyclopaedia articles in one sentence. */
export function SourceWorks({ group }: { group: SourceGroup }) {
  return (
    <>
      <ul class="m-works">
        {group.works.map((work) => (
          <li key={work}>{work}</li>
        ))}
      </ul>
      {group.wikipedia.length > 0 ? (
        <p class="m-note">{t(SOURCES_WIKIPEDIA_KEY, { titles: group.wikipedia.join(', ') })}</p>
      ) : null}
    </>
  );
}

/** A mission's own sources: the text holds one citation to a line, and they are shown as a list. */
function Citations({ text }: { text: string }) {
  const works = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <ul class="m-works" data-part="own-sources">
      {works.map((work) => (
        <li key={work}>{work}</li>
      ))}
    </ul>
  );
}

/** The card's contents, for a sheet or a page. */
export function HistoryBody({ mission }: { mission: MissionDef }) {
  const parts = PARTS.filter((part) => hasText(`${mission.text}.${part}`));
  const groups = SOURCES.filter((group) => mission.historyCards.includes(group.title));
  const notes = mission.historyCards.filter(
    (key) => hasText(key) && !SOURCES.some((group) => group.title === key),
  );
  const ownSources = optional(`${mission.text}.sources`);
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
        {ownSources ? <Citations text={ownSources} /> : null}
        {groups.map((group) => (
          <div key={group.title} class="m-entry">
            <h4 class="m-entry-name">{t(group.title)}</h4>
            <SourceWorks group={group} />
          </div>
        ))}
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
