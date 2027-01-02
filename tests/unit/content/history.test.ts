// SPDX-License-Identifier: GPL-3.0-or-later
//
// The history notes and the list of sources. A machine cannot tell whether a sentence is true, but it
// can see that every building, discovery, great work and good has a note, that a note fits on a
// phone, that the works behind it are named, and that none carries a tell-tale word of the myths the
// game has promised to keep out (docs/research/egypt/08-sites-gazetteer-and-pitfalls.md, part D, and
// the designer's rulings). The notes that a mission shows in place of the common ones keep the same rules.
// The same watch is kept on the names, descriptions, stages and decision cards, and on the sentences
// the rulings fixed word for word (docs/design/notes/history-check-things.md has the full check).
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { NOTE_WORKS } from '../../../src/content/note-works';
import { SOURCES, SOURCES_INTRO_KEY } from '../../../src/content/sources';
import { TEXT_EN, tr } from '../../../src/content/text';
import { TEXT as LAND } from '../../../src/content/text/core-land.en';
import { TEXT as PLAY } from '../../../src/content/text/core-play.en';
import { TEXT as RULES } from '../../../src/content/text/core-rules.en';
import { TEXT as WORLD } from '../../../src/content/text/core-world.en';
import { TEXT as HISTORY } from '../../../src/content/text/history.en';
import { NEVER, near, ONLY_DENIED, sentences, YEAR_WITHOUT_C } from './plain-words';

/** The discovery the designer removed (rulings, "Dikes and canals need no discovery"): it gets no note. */
const REMOVED_DISCOVERY = 'basinIrrigation';

const GENERAL_NOTES = [
  'note.flood',
  'note.floodNames',
  'note.forecast',
  'note.land',
  'note.homes',
  'note.labour',
  'note.value',
  'note.maat',
  'note.music',
] as const;

const MIN_LENGTH = 40;
const MAX_LENGTH = 420;

const buildingIds = Object.keys(CONTENT.buildings);
const greatWorkIds = Object.keys(CONTENT.monuments);
const discoveryIds = Object.keys(CONTENT.discoveries).filter((id) => id !== REMOVED_DISCOVERY);
const goodIds = Object.keys(CONTENT.goods);

/** True for a key that holds a note: a paragraph of history, not a heading or a frame for a list. */
function isNote(key: string): boolean {
  return (
    key.endsWith('.h') || (GENERAL_NOTES as readonly string[]).includes(key) || key === SOURCES_INTRO_KEY
  );
}

/** A mission's own note: 'mission.m2.as.b.bakery.h' is what mission 2 shows for 'b.bakery.h'. */
const OWN_NOTE = /^mission\.\w+\.as\.(.+\.h)$/;

const ownNotes: [string, string][] = Object.entries(TEXT_EN).filter(([key]) => OWN_NOTE.test(key));

const notes: [string, string][] = [...Object.entries(HISTORY).filter(([key]) => isNote(key)), ...ownNotes];

/** What a note is about, whosever it is: 'disc.pottersWheel.h' for the common note and for a mission's own. */
const subjectOf = (key: string): string => OWN_NOTE.exec(key)?.[1] ?? key;

describe('the history notes: coverage', () => {
  it('has a note for every building', () => {
    expect(buildingIds.filter((id) => !(`b.${id}.h` in HISTORY))).toEqual([]);
  });

  it('has a note for every great work', () => {
    expect(greatWorkIds.length).toBeGreaterThan(0);
    expect(greatWorkIds.filter((id) => !(`b.${id}.h` in HISTORY))).toEqual([]);
  });

  it('has a note for every discovery, and none for the one that was removed', () => {
    expect(discoveryIds.filter((id) => !(`disc.${id}.h` in HISTORY))).toEqual([]);
    expect(`disc.${REMOVED_DISCOVERY}.h` in HISTORY).toBe(false);
  });

  it('has a note for every good', () => {
    expect(goodIds.filter((id) => !(`good.${id}.h` in HISTORY))).toEqual([]);
  });

  it('has every general note', () => {
    expect(GENERAL_NOTES.filter((key) => !(key in HISTORY))).toEqual([]);
  });

  it('has no note for a thing that is not in the game', () => {
    const known = new Set<string>([
      ...buildingIds.map((id) => `b.${id}.h`),
      ...discoveryIds.map((id) => `disc.${id}.h`),
      ...goodIds.map((id) => `good.${id}.h`),
    ]);
    const strays = Object.keys(HISTORY).filter((key) => !key.startsWith('note.') && !known.has(key));
    expect(strays).toEqual([]);
  });

  it("has a common note for whatever a mission has a note of its own on, and finds the missions' own", () => {
    expect(ownNotes.length).toBeGreaterThan(8);
    expect(ownNotes.filter(([key]) => !(subjectOf(key) in HISTORY)).map(([key]) => key)).toEqual([]);
  });

  it('is merged into the text of the game', () => {
    for (const [key, text] of Object.entries(HISTORY)) expect(TEXT_EN[key], key).toBe(text);
    expect(tr('b.granary.h')).toBe(HISTORY['b.granary.h']);
  });
});

describe('the history notes: form', () => {
  it(`keeps every note between ${MIN_LENGTH} and ${MAX_LENGTH} characters`, () => {
    const wrong = notes.filter(([, text]) => text.length < MIN_LENGTH || text.length > MAX_LENGTH);
    expect(wrong.map(([key, text]) => `${key}: ${text.length}`)).toEqual([]);
  });

  it('gives a building, discovery or good one to three sentences, and a general note at most five', () => {
    const wrong = notes.filter(([key, text]) => {
      const n = sentences(text);
      return n < 1 || n > (key.endsWith('.h') ? 3 : 5);
    });
    expect(wrong.map(([key, text]) => `${key}: ${sentences(text)}`)).toEqual([]);
  });

  it('writes whole sentences: a capital first, a full stop last, single spaces, nothing to fill in', () => {
    for (const [key, text] of notes) {
      expect(text, key).toMatch(/^["']?[A-Z]/);
      expect(text, key).toMatch(/\.$/);
      expect(text, key).not.toMatch(/\s{2,}|\{|\}|\n/);
    }
  });
});

describe('the history notes: the pitfalls', () => {
  it.each(NEVER)('%s', (_rule, word) => {
    expect(notes.filter(([, text]) => word.test(text)).map(([key]) => key)).toEqual([]);
  });

  it.each(ONLY_DENIED)('mentions %s only to say there were none', (_what, word) => {
    expect(notes.filter(([, text]) => word.test(text)).map(([key]) => key)).toEqual([]);
  });

  it('never puts slaves at a pyramid or a great work, except to deny it', () => {
    const wrong = notes.filter(
      ([, text]) =>
        near(text, /(?<!\b(?:never by|never|not|no) )slave/, /pyramid|great work|monument/i, 160).length,
    );
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('never makes a granary of a pyramid', () => {
    const wrong = notes.filter(([, text]) =>
      text.split(/(?<=[.!?])\s/).some((sentence) => /pyramid/i.test(sentence) && /granar/i.test(sentence)),
    );
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('gives Imhotep no title that his own time does not record', () => {
    const wrong = notes.filter(([, text]) => near(text, /imhotep/, /vizier|architect/i, 200).length);
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('never says that Hatshepsut ordered the obelisk left in the quarry', () => {
    const wrong = notes.filter(
      ([, text]) => /unfinished obelisk/i.test(text) && /hatshepsut (ordered|began|commissioned)/i.test(text),
    );
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('writes "c." before every year BC', () => {
    const wrong = notes.filter(([, text]) => YEAR_WITHOUT_C.test(text));
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('gives no discovery a date', () => {
    const dated = notes.filter(
      ([key, text]) =>
        subjectOf(key).startsWith('disc.') &&
        /\bBC\b|\bAD\b|centur(y|ies) (BC|AD)|millenni|\b\d{4}\b/.test(text),
    );
    expect(dated.map(([key]) => key)).toEqual([]);
  });

  it('catches the myths it is meant to catch', () => {
    // The rules above pass on the real notes; these sentences show that they can fail.
    const caught = (text: string, word: RegExp) => word.test(text);
    expect(caught('Camel trains crossed the desert.', NEVER[2][1])).toBe(true);
    expect(caught('People paid in coins.', ONLY_DENIED[0][1])).toBe(true);
    expect(caught('There were no coins.', ONLY_DENIED[0][1])).toBe(false);
    expect(caught('Masons used iron chisels.', ONLY_DENIED[1][1])).toBe(true);
    expect(caught('No iron tools were in use.', ONLY_DENIED[1][1])).toBe(false);
    const slaves = /(?<!\b(?:never by|never|not|no) )slave/;
    expect(near('Slaves built the pyramid.', slaves, /pyramid/i, 160)).toHaveLength(1);
    expect(
      near('The pyramid was built by Egyptians: never by slaves.', slaves, /pyramid/i, 160),
    ).toHaveLength(0);
    expect(YEAR_WITHOUT_C.test('Built in 2570 BC.')).toBe(true);
    expect(YEAR_WITHOUT_C.test('Built c. 2570 BC.')).toBe(false);
  });
});

/** Names, descriptions, stages, cards and log lines: the text of the things of the game. */
const THINGS: [string, string][] = [LAND, PLAY, RULES, WORLD].flatMap((table) => Object.entries(table));

describe("the designer's rulings, in the notes", () => {
  const has = (key: string, words: RegExp) => expect(HISTORY[key], key).toMatch(words);

  it("says that the forecast and the ladder of homes are the game's own", () => {
    has('b.nilometer.h', /the game's own device/);
    has('note.forecast', /the game's own device/);
    has('note.homes', /the game's simplification/);
    has('note.floodNames', /Pliny.*its own scale/);
  });

  it('says "are said to" of the farmers on the great works, and never "slaves" but to deny it', () => {
    has('note.labour', /Farmers are said to have served while their fields lay under water, but dates on /);
    has('note.labour', /suggest work all year round/);
    has('note.labour', /never by slaves/);
  });

  it('calls an early market a guess, and reckons value in measures of grain', () => {
    has('b.market.h', /no coins.*guess/);
    has('note.value', /measures of grain/);
  });

  it('says of Imhotep that no text of his time makes him the builder, and dates the strike by the reign alone', () => {
    has(
      'b.stepPyramid.h',
      /names the official Imhotep, who is usually taken for its builder; so far as is known, no text of his time says so/,
    );
    has('good.rations.h', /year 29 of Ramesses III, in the twelfth century BC/);
  });

  it('says where the game draws a thing otherwise than the record has it', () => {
    has('b.greatTemple.h', /grew by stages.*in a single reign: a simplification/);
    has('b.shaduf.h', /not grain fields.*a simplification/);
    has('b.whiteWalls.h', /has not been found.*imagined/);
    has('b.pyramid.h', /is not known.*one plain ramp/);
  });
});

describe('names, descriptions and cards: the pitfalls', () => {
  const NEVER_IN_THINGS: [string, RegExp][] = [
    ['the king is "the king"', /pharaoh/i],
    ['values are in measures of grain', /deben/i],
    ['nobody is a slave or a lord', /\bslaves?\b|\blords?\b/i],
    [
      'no coins (but to say there were none), camels, carts or iron',
      /(?<!\bno )\bcoins?\b|camel|\bcarts?\b|\biron\b/i,
    ],
    ['dates are written BC and AD', /\bB\.?C\.?E\b|\bCE\b/],
    ['nothing answers prayer: no curse, miracle or omen', /curse|miracle|\bomens?\b/i],
  ];

  it.each(NEVER_IN_THINGS)('%s', (_rule, word) => {
    expect(THINGS.filter(([, text]) => word.test(text)).map(([key]) => key)).toEqual([]);
  });

  it('writes "c." before every year BC', () => {
    const wrong = THINGS.filter(([, text]) => /(?<!\bc\. )\b\d[\d,]*\s?BC\b|\babout \d+ BC\b/i.test(text));
    expect(wrong.map(([key]) => key)).toEqual([]);
  });

  it('says of the market: goods for goods, no coins', () => {
    expect(LAND['b.market.d']).toMatch(/Goods for goods, no coins/);
  });

  it('calls the five days the days between the years', () => {
    expect(LAND['month.12']).toMatch(/between the years/);
  });

  it('names Abu with the name a player may know', () => {
    expect(WORLD['partner.abu']).toBe('Abu (Elephantine)');
  });

  it('names the flood heights as Pliny does', () => {
    const names = ['12', '13', '14', '15', '16'].map((cubits) => PLAY[`flood.band.${cubits}`]);
    expect(names).toEqual(['Famine', 'Hunger', 'Gladness', 'Freedom from worry', 'Delight']);
  });

  it('claims no gilded tip, capstone or burial shaft that the research does not hold', () => {
    const stages = THINGS.filter(([key]) => key.startsWith('stage.'));
    expect(stages.length).toBeGreaterThan(30);
    expect(stages.filter(([, text]) => /gild|capstone|shaft\b/i.test(text)).map(([key]) => key)).toEqual([]);
  });
});

describe('the decision cards', () => {
  const cardText = (id: string): string =>
    THINGS.filter(([key]) => key.startsWith(`card.${id}.`))
      .map(([, text]) => text)
      .join(' ');

  it('has words for every card and every choice', () => {
    for (const card of CONTENT.cards) {
      expect(WORLD[`card.${card.id}.title`], card.id).toBeTruthy();
      expect(WORLD[`card.${card.id}.text`], card.id).toBeTruthy();
      for (const option of card.options) expect(WORLD[option.key], option.key).toBeTruthy();
    }
  });

  it('keeps boats, towns, scribes, metal and markets out of cards the first village can draw', () => {
    // A card with no `needsBuilding` can turn up c. 4500 BC, before any of these is known.
    const early = CONTENT.cards.filter((card) => card.needsBuilding === undefined);
    expect(early.length).toBeGreaterThan(0);
    const late = /\bboats?\b|\bships?\b|tied up|\btowns?\b|scribe|copper|gold|market|temple|\bking\b/i;
    expect(early.filter((card) => late.test(cardText(card.id))).map((card) => card.id)).toEqual([]);
  });

  it('shows no strike: the one stoppage on record is of year 29 of Ramesses III', () => {
    const strike = /strike|stopp(ed|age)|put down their tools|walk(ed)? out/i;
    expect(CONTENT.cards.filter((card) => strike.test(cardText(card.id))).map((card) => card.id)).toEqual([]);
  });

  it('puts no modern word into an ancient mouth', () => {
    const modern =
      /\bmoney\b|\bwages?\b|\bsalar|\btax(es)?\b|police|\bunion\b|\bvote|rights\b|profit|\bbank(er|ing)\b/i;
    expect(CONTENT.cards.filter((card) => modern.test(cardText(card.id))).map((card) => card.id)).toEqual([]);
  });
});

describe('the list of sources', () => {
  const works = SOURCES.flatMap((group) => group.works);

  it('has a heading in the text table for every subject, and an introduction', () => {
    expect(SOURCES.length).toBeGreaterThan(0);
    for (const group of SOURCES) {
      expect(TEXT_EN[group.title], group.title).toBeTruthy();
      expect(group.works.length, group.title).toBeGreaterThan(0);
    }
    expect(new Set(SOURCES.map((group) => group.title)).size).toBe(SOURCES.length);
    expect(TEXT_EN[SOURCES_INTRO_KEY]).toBeTruthy();
    // And no heading without a list: 'note.sources.<subject>' is a heading, all but the introduction.
    const headings = Object.keys(HISTORY).filter((key) => key.startsWith('note.sources.'));
    expect(headings.sort()).toEqual([SOURCES_INTRO_KEY, ...SOURCES.map((group) => group.title)].sort());
  });

  it('lists every work once', () => {
    expect(new Set(works).size).toBe(works.length);
  });

  it('gives short citations without links', () => {
    for (const entry of works) {
      expect(entry, entry).toBe(entry.trim());
      expect(entry.length, entry).toBeGreaterThan(2);
      expect(entry.length, entry).toBeLessThanOrEqual(240);
      expect(entry, entry).not.toMatch(/https?:|www\.|\.(com|org|edu)\//i);
    }
  });

  it('names no encyclopaedia that everybody can write, no blog and no travel site, here or in any other text', () => {
    const POOR =
      /wikipedia|wiki\b|encyclopa?edia\.com|world history encyclopa?edia|britannica|time trips|\bblog/i;
    expect(works.filter((entry) => POOR.test(entry))).toEqual([]);
    expect(Object.keys(TEXT_EN).filter((key) => POOR.test(TEXT_EN[key]))).toEqual([]);
    // The encyclopaedia of the university in Los Angeles is another matter: each article is signed and reviewed.
    expect(POOR.test('L. Coulon, "Famine", UCLA Encyclopedia of Egyptology (2008)')).toBe(false);
    expect(POOR.test('Wikipedia, "Famine"')).toBe(true);
  });
});

describe('the works behind the notes', () => {
  const listed = new Set(SOURCES.flatMap((group) => group.works));
  /** Every note but the paragraph above the list, which is about the list itself. */
  const wanted = notes.map(([key]) => key).filter((key) => key !== SOURCES_INTRO_KEY);

  it('names at least one work for every history note, the ones a mission has of its own too', () => {
    expect(wanted.filter((key) => !NOTE_WORKS[key]?.length)).toEqual([]);
  });

  it('names no note that is not there', () => {
    expect(Object.keys(NOTE_WORKS).filter((key) => !wanted.includes(key))).toEqual([]);
  });

  it('takes every work from the list on the About screen, and each once for a note', () => {
    for (const [key, works] of Object.entries(NOTE_WORKS)) {
      expect(new Set(works).size, key).toBe(works.length);
      for (const work of works) expect(listed.has(work), `${key}: ${work}`).toBe(true);
    }
  });
});
