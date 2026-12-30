// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words for the people and the beasts of a town: that there is a name for every kind, a sentence for every
// reason that anybody may have for what they do, a note with its works for every beast and bird, and no sentence
// that nobody could ever read because a name in its key is misspelt. Whether the sentences fit what is really
// seen is looked at in whole towns: tests/unit/life/cards.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import live from '../../../src/art/live.json';
import type { LiveList } from '../../../src/art/live-types';
import pictures from '../../../src/art/pictures.json';
import { CONTENT } from '../../../src/content';
import { LIFE_NOTES, LIFE_WORKS, referencesOf } from '../../../src/content/life-notes';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { TEXT as LIFE } from '../../../src/content/text/life.en';
import { BIRDS } from '../../../src/life/kinds/birds';
import { BOATS } from '../../../src/life/kinds/boats';
import { KEPT } from '../../../src/life/kinds/kept';
import { PEOPLE } from '../../../src/life/kinds/people';
import { WILD } from '../../../src/life/kinds/wild';
import { OF_A_BAND, OF_A_FLOCK, OF_THE_WILD } from '../../../src/life/telling';
import { STATES, WHYS } from '../../../src/life/whys';
import type { PictureList } from '../../../src/render/pictures';
import { GROUPS } from '../../../src/ui/game/being-words';
import { NEVER, ONLY_DENIED, sentences, YEAR_WITHOUT_C } from './plain-words';

const BEASTS = [...BIRDS, ...KEPT, ...WILD].map((kind) => kind.name);
const KINDS = [...BEASTS, ...PEOPLE.map((kind) => kind.name), ...BOATS.map((kind) => kind.name)];
const SETS = ['people', 'beasts', 'boats'];

/**
 * Every movement that a body has, that a picture asks for at one of its places, or that has a name of its own in the
 * air; and what is said of a boat in the place of one.
 */
const ACTS = new Set<string>([
  ...STATES,
  'going',
  'under',
  'dive',
  'soar',
  'wade',
  'talk',
  'watch',
  'spin',
  'hands',
  'clap',
  'pour',
  'lead',
  'drive',
  'play',
]);
for (const set of Object.values((live as unknown as LiveList).sets))
  for (const rig of Object.values(set.rigs)) for (const act of Object.keys(rig.acts)) ACTS.add(act);
for (const drawing of Object.values(pictures as unknown as PictureList))
  for (const look of Object.values(drawing.looks))
    for (const places of [look.folk ?? [], ...Object.values(look.folkSite ?? {})])
      for (const place of places) ACTS.add(place[4]);

/** What people carry: of whoever carries `sack-shoulder` it is said that it is a sack. */
const LOADS = new Set(
  Object.keys((live as unknown as LiveList).sets.people?.models ?? {}).map((name) => name.split('-')[0]),
);

/** Kinds of which nothing is told yet, because they are not met in the game yet. */
const UNTOLD = ['horse', 'loft-dove'];

/** Lines that are asked for only where there are several. */
const NEVER_ALONE = ['bats', 'sail'];

const keysOf = (start: string): string[] => Object.keys(LIFE).filter((key) => key.startsWith(start));
const has = (key: string): boolean => key in LIFE;

/** Everything that the living layer calls by a name of its own: the first argument of each such call. */
function called(...helpers: string[]): string[] {
  const root = resolve(__dirname, '../../../src/life');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('.ts'),
  );
  const call = new RegExp(`\\b(?:${helpers.join('|')})\\(\\s*'([\\w.]+)'`, 'g');
  return files.flatMap((file) =>
    file === 'telling.ts'
      ? []
      : [...readFileSync(join(root, file), 'utf8').matchAll(call)].map((hit) => hit[1]),
  );
}

describe('the words for the living: coverage', () => {
  it('is merged into the text of the game', () => {
    for (const [key, text] of Object.entries(LIFE)) expect(TEXT_EN[key], key).toBe(text);
  });

  it('has a name for every kind, and none for a kind that there is not', () => {
    expect(KINDS.filter((kind) => !has(`life.kind.${kind}`))).toEqual([]);
    expect(keysOf('life.kind.').filter((key) => !KINDS.includes(key.slice(10)))).toEqual([]);
  });

  it('has a sentence for every reason that anybody may have', () => {
    expect(WHYS.filter((why) => !has(`life.doing.${why}`))).toEqual([]);
  });

  it('has one for all that is said of a boat in the place of a movement', () => {
    const said = keysOf('life.doing.').map((key) => key.split('.').pop());
    expect(STATES.filter((state) => !said.includes(state))).toEqual([]);
  });

  it('has no sentence for a reason, a kind or a movement that there is not', () => {
    const whys = new Set<string>(WHYS);
    const names = new Set([...KINDS, ...Object.keys(GROUPS), ...SETS]);
    // The forms that a building has in one age or another, and what goes on at the building site of each.
    const places = new Set([...Object.keys(CONTENT.buildings), ...Object.keys(pictures)]);
    for (const drawing of Object.keys(pictures)) places.add(`${drawing}Site`);
    const strays = keysOf('life.doing.').filter((key) => {
      const [why, first, second, ...rest] = key.slice(11).split('.');
      if (!whys.has(why) || rest.length > 0) return true;
      if (first === undefined) return false;
      if (why === 'carry' && second === undefined && LOADS.has(first)) return false;
      // At work it also counts where that is; which of these can be read is asked in life/handwork.test.ts.
      if (why === 'work' && second !== undefined && places.has(first)) return !ACTS.has(second);
      return second === undefined
        ? !names.has(first) && !ACTS.has(first)
        : !names.has(first) || !ACTS.has(second);
    });
    expect(strays).toEqual([]);
  });

  it('gives no movement the name of a kind or of a group of kinds, so that a key says which is meant', () => {
    const names = [...KINDS, ...Object.keys(GROUPS), ...SETS];
    expect(names.filter((name) => ACTS.has(name))).toEqual([]);
    expect(
      Object.values(GROUPS)
        .flat()
        .filter((kind) => !KINDS.includes(kind)),
    ).toEqual([]);
  });

  it('has every line that a card may ask for, also for one alone', () => {
    const plain = called('line');
    const several = called('counted');
    const free = called('together');
    expect(plain.length).toBeGreaterThan(8);
    expect(several.length).toBeGreaterThan(6);
    const wanted = [
      ...plain,
      ...several.flatMap((name) => (NEVER_ALONE.includes(name) ? [name] : [name, `${name}.one`])),
      // One alone and a pair have words of their own.
      ...free,
      'alone',
      'pair',
    ];
    expect(wanted.filter((name) => !has(`life.line.${name}`))).toEqual([]);
  });

  it('has words for two wherever somebody is compared with the others', () => {
    const among = [OF_A_FLOCK, OF_A_BAND, OF_THE_WILD, { lively: 'lively.wing' }, { bold: 'bold.crane' }];
    const words = among.flatMap((traits) => Object.values(traits));
    expect(
      words.flatMap((word) => [word, `${word}.two`]).filter((word) => !has(`life.temper.${word}`)),
    ).toEqual([]);
  });

  it('names every building as it stands inside a sentence, and every home by its people', () => {
    expect(Object.keys(CONTENT.buildings).filter((id) => !has(`life.place.${id}`))).toEqual([]);
    const homes = Array.from({ length: 15 }, (_, i) => `life.house.${i + 2}`);
    const numbers = Array.from({ length: 11 }, (_, i) => `life.n.${i + 2}`);
    const years = Array.from({ length: 19 }, (_, i) => `life.nth.${i + 2}`);
    expect([...homes, ...numbers, ...years].filter((key) => !has(key))).toEqual([]);
  });

  it('knows one thing of every beast and bird, and says from which works', () => {
    const untold = BEASTS.filter((kind) => !has(`life.note.${kind}`) || referencesOf(kind) === '');
    expect(untold).toEqual(UNTOLD);
    expect(keysOf('life.note.').filter((key) => !BEASTS.includes(key.slice(10)))).toEqual([]);
    expect(Object.keys(LIFE_NOTES).filter((kind) => !has(`life.note.${kind}`))).toEqual([]);
  });

  it('lists every work that a note rests on under the sources, and no other', () => {
    const used = new Set(Object.values(LIFE_NOTES).flatMap((list) => list.map(([work]) => work)));
    const listed = new Set(SOURCES.flatMap((group) => group.works));
    expect(Object.keys(LIFE_WORKS).filter((id) => !used.has(id as keyof typeof LIFE_WORKS))).toEqual([]);
    const missing = Object.entries(LIFE_WORKS).filter(([, work]) => !listed.has(work.full));
    expect(missing.map(([id]) => id)).toEqual([]);
    // One that also stands under another heading is not listed twice.
    expect(SOURCES.flatMap((group) => group.works)).toHaveLength(listed.size);
  });
});

/** Sentences on what somebody does, on whose it is, on its age and its temper: not the names and not the notes. */
const spoken = Object.entries(LIFE).filter(([key]) => /^life\.(doing|line|age|temper)\b/.test(key));
const notes = Object.entries(LIFE).filter(([key]) => key.startsWith('life.note.'));

describe('the words for the living: form', () => {
  it('writes short whole sentences: a capital first, a full stop last, no dashes, no exclamations, no questions', () => {
    expect(spoken.length).toBeGreaterThan(350);
    for (const [key, text] of spoken) {
      expect(text, key).toMatch(/^[A-Z].*\.$/);
      expect(text, key).not.toMatch(/\s{2,}|\s$|[!?…]|\s[-–—]\s|—|\n/);
      expect(text.length, `${key}: ${text}`).toBeLessThanOrEqual(80);
      expect(sentences(text), `${key}: ${text}`).toBeLessThanOrEqual(2);
    }
  });

  it('tells no history there, which would need its sources: that belongs into the notes', () => {
    const past =
      /\b(BC|AD|kings?|Egypt(ian|ians)?|tombs?|dynast(y|ies)|centur(y|ies)|ancient|history|ever|world)\b|\d/i;
    expect(spoken.filter(([, text]) => past.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('calls a beast "it", whatever it is', () => {
    // Of people there are sentences too, and a dog has a master.
    const wrong = spoken.filter(
      ([key, text]) =>
        /\b(he|she|his|her|hers)\b/i.test(text) && !/people|\.man|\.boy|keeper|herd\.dog/.test(key),
    );
    expect(wrong.map(([key, text]) => `${key}: ${text}`)).toEqual([]);
  });

  it('writes notes of one to three whole sentences that fit on a phone', () => {
    for (const [key, text] of notes) {
      expect(text, key).toMatch(/^["']?[A-Z]/);
      expect(text, key).toMatch(/\.$/);
      expect(text, key).not.toMatch(/\s{2,}|\{|\}|\n|\s[-–—]\s/);
      // Whoever is quoted may cry out.
      expect(text.replace(/"[^"]*"/g, ''), key).not.toMatch(/[!?]/);
      expect(text.length, `${key}: ${text}`).toBeGreaterThanOrEqual(40);
      expect(text.length, `${key}: ${text}`).toBeLessThanOrEqual(200);
      expect(sentences(text), key).toBeLessThanOrEqual(3);
      expect(YEAR_WITHOUT_C.test(text), `${key}: ${text}`).toBe(false);
    }
  });

  it.each([...NEVER, ...ONLY_DENIED])('keeps to the promises of the history notes: %s', (_rule, word) => {
    expect(Object.entries(LIFE).filter(([, text]) => word.test(text))).toEqual([]);
  });

  it('is written by a steward and not by an advertisement', () => {
    // docs/design/notes/hand-made.md, "Words".
    const worn =
      /\b(bustling|nestled|thriving|testament|vibrant|tapestry|majestic|graceful(ly)?|lush|gentle giant)\b/i;
    const empty = /\bnot (just|only)\b|\bmore than just\b|\btruly\b|\bcute\b|\badorable\b/i;
    expect(Object.entries(LIFE).filter(([, text]) => worn.test(text) || empty.test(text))).toEqual([]);
  });
});
