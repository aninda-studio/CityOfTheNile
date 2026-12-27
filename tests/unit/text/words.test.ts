// SPDX-License-Identifier: GPL-3.0-or-later
//
// The check of the words (scripts/dev/hand-made/words.ts) on sentences made up for it: what it must find, and what
// it must leave alone. Whether the game passes is not asked here: that is `npm run check:hand-made`.
import { describe, expect, it } from 'vitest';
import {
  checkHeadings,
  checkWords,
  EVEN_BELOW,
  sentencesOf,
  spread,
} from '../../../scripts/dev/hand-made/words';

/** The rules that a text breaks or may break. */
const broken = (text: string): string[] =>
  checkWords([{ where: 'x', text }])
    .filter((f) => f.certain)
    .map((f) => f.rule);
const doubtful = (text: string): string[] =>
  checkWords([{ where: 'x', text }])
    .filter((f) => !f.certain)
    .map((f) => f.rule);

describe('what the note forbids outright', () => {
  it.each([
    ['A bustling quay.', 'words the note names'],
    ['Huts nestle under the palms.', 'words the note names'],
    ['The herds thrive.', 'words the note names'],
    ['A rich tapestry of trades.', 'words the note names'],
    ['The wall is a testament to patience.', 'words the note names'],
    ['Delve into the archive.', 'words the note names'],
    ['Two journeys a year.', 'words the note names'],
    ['Unlocked in year 4.', 'words the note names'],
    ['They embarked at dawn.', 'words the note names'],
    ['It is not just a well but a meeting place.', '"not just ... but ..."'],
    ['Not only grain, but beer too.', '"not just ... but ..."'],
    ["It isn't just a well but a meeting place.", '"not just ... but ..."'],
    ['Whether you dig or build, the river comes.', '"whether you ... or ..."'],
    ['The river rises - and falls.', 'dashes as breath'],
    ['The river rises—and falls.', 'dashes as breath'],
    ['The granary is full!', 'exclamation marks'],
    ['Well done, the dike held.', 'praise for the player'],
  ])('%s', (text, rule) => {
    expect(broken(text)).toEqual([rule]);
  });

  it.each([
    'A tapestry of undyed linen hangs in the hall.',
    'Published in "The Old Testament and the Nile".',
    'The Old Testament names the town.',
    'A quarter-tile, 3-5 cubits, 2600–2500 BC.',
    'It is not a well. The people like it, but the water is salt.',
    'He asks whether the dike or the canal comes first.',
    'The good jobs go to scribes.',
  ])('leaves alone: %s', (text) => {
    expect(broken(text)).toEqual([]);
  });

  it('says where and shows the words round it', () => {
    const [found] = checkWords([
      { where: 'good.flax', text: 'Flax is pulled up, not cut, on its journey to the loom.' },
    ]);
    expect(found).toMatchObject({ where: 'good.flax', certain: true });
    expect(found?.what).toContain('its journey to');
  });
});

describe('what a person has to judge', () => {
  it("a cry inside quoted words is somebody else's", () => {
    expect(broken('A label reads: "Pull well!"')).toEqual([]);
    expect(doubtful('A label reads: "Pull well!"')).toEqual(['exclamation marks']);
  });

  it('a word the note names inside quoted words, too', () => {
    expect(broken('He wrote: "My journey was long."')).toEqual([]);
    expect(doubtful('He wrote: "My journey was long."')).toEqual(['words the note names']);
  });

  it('a question with something behind it, not one that ends the text', () => {
    expect(doubtful('Why here? Because the ground is dry.')).toContain('a question with an answer behind it');
    expect(doubtful('Demolish this house?')).toEqual([]);
  });

  it('exactly three in a row, not two and not a list of four', () => {
    expect(doubtful('It needs mud, straw and time.')).toEqual(['three in a row']);
    expect(doubtful('It needs mud and time.')).toEqual([]);
    expect(doubtful('It needs mud, straw, reeds and time.')).toEqual([]);
  });

  it('a last sentence that sums up', () => {
    const text = 'Barley came first. The brewers took a third of it. ';
    expect(doubtful(`${text}So the town lives on grain.`)).toEqual(['a last sentence that sums up']);
    expect(doubtful(`${text}Mice took another part.`)).toEqual([]);
  });

  it('four sentences or more of one length', () => {
    expect(
      doubtful('The river rises fast. The fields go under. The herds move uphill. The clerks count jars.'),
    ).toEqual(['sentences of one length']);
    expect(
      doubtful(
        'The river rises. By the fourth week it stands on the fields of the lower town. Herds move. Clerks count the jars that are left.',
      ),
    ).toEqual([]);
  });

  it('words that sell', () => {
    expect(doubtful('A stunning view.')).toEqual(['words that sell']);
  });
});

describe('headings', () => {
  const heading = (title: string, text: string): number =>
    checkHeadings([
      { where: 'a.title', text: title },
      { where: 'a.text', text },
    ]).length;

  it('finds one that says the same as the text under it', () => {
    expect(heading('The granary is full', 'The granary is full.')).toBe(1);
    expect(heading('Full granaries', 'Your granaries are full. New grain rots in the open.')).toBe(1);
  });

  it('leaves one alone whose text brings something new', () => {
    expect(heading('The granary is full', 'New grain lies in the open and the mice know it.')).toBe(0);
    expect(heading('Barley', 'Barley ripens three weeks before emmer.')).toBe(0);
  });
});

describe('the measures', () => {
  it('ends no sentence after a shortened word', () => {
    expect(sentencesOf('Built c. 2600 BC by J. Smith. It leaks. "Why?" he asks.')).toEqual([
      'Built c. 2600 BC by J. Smith.',
      'It leaks.',
      '"Why?"',
      'he asks.',
    ]);
  });

  it('spread is 0 for equal numbers and does not depend on their size', () => {
    expect(spread([5, 5, 5])).toBe(0);
    expect(spread([])).toBe(0);
    expect(spread([1, 3])).toBeCloseTo(0.5);
    expect(spread([10, 30])).toBeCloseTo(0.5);
    expect(EVEN_BELOW).toBe(0.25);
  });
});
