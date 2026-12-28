// SPDX-License-Identifier: GPL-3.0-or-later
//
// The list on the "About and sources" screen: every work that the history and the pictures of the game rest on, by
// subject. The works stand in works.ts, those on beasts and birds in life-notes.ts; here they are only put in order.
// A work that served several subjects is listed once, under the first of them.
//
// Headings and the paragraph above the list are text for players and live in the text table
// (src/content/text/history.en.ts); authors and titles are names and are not translated.

import { LIFE_WORKS } from './life-notes';
import { WORKS } from './works';

/** One subject's sources. */
export interface SourceGroup {
  /** Text key of the heading. */
  readonly title: string;
  /** Books, papers, reports and pages of museums and excavations as short citations: author, title, place, year. */
  readonly works: readonly string[];
}

/** Text key of the paragraph above the list: what the list is, and how far to trust it. */
export const SOURCES_INTRO_KEY = 'note.sources.intro';

const HISTORY: readonly SourceGroup[] = [
  { title: 'note.sources.river', works: Object.values(WORKS.river) },
  { title: 'note.sources.early', works: Object.values(WORKS.early) },
  { title: 'note.sources.later', works: Object.values(WORKS.later) },
  { title: 'note.sources.economy', works: Object.values(WORKS.economy) },
  { title: 'note.sources.society', works: Object.values(WORKS.society) },
  { title: 'note.sources.monuments', works: Object.values(WORKS.monuments) },
];

const listed = new Set(HISTORY.flatMap((group) => group.works));

/** What the notes on beasts and birds rest on, without the works that already stand under the history. */
const ANIMALS: SourceGroup = {
  title: 'note.sources.animals',
  works: Object.values(LIFE_WORKS)
    .map((work) => work.full)
    .filter((work) => !listed.has(work)),
};

export const SOURCES: readonly SourceGroup[] = [
  ...HISTORY,
  ANIMALS,
  { title: 'note.sources.pictures', works: Object.values(WORKS.pictures) },
];
