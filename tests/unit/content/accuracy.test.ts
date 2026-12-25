// SPDX-License-Identifier: GPL-3.0-or-later
//
// The accuracy guard. Three historians set every statement of fact in the game beside the research
// (docs/design/notes/history-check.md). A machine cannot tell whether a sentence is true, but it can
// keep the known traps shut: the list of myths and errors in docs/research/egypt/08, part D, and the
// designer's rulings (docs/design/notes/designer-rulings.md). Each test names the trap it guards.
//
// "Text shown to the player" is every text table of the game, the play screen's own table and every
// sentence written inside a component of the interface. The lists of works read are left out of the
// word tests: their titles are other people's words ("Great Sphinx of Giza" is a work that mission 5
// cites to say that the Sphinx is later).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { TEXT_EN } from '../../../src/content/text';
import type { MissionDef } from '../../../src/core';
import { TEXT as PLAY_TEXT } from '../../../src/ui/game/text';

// ---------------------------------------------------------------- the text a player can read

const UI_FOLDER = join(process.cwd(), 'src', 'ui');

/** Every source file of the interface, by its path. */
function interfaceFiles(folder: string = UI_FOLDER): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return interfaceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const COMMENTS = /\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/.*$/gm;
const QUOTED = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const BETWEEN_TAGS = />([^<>{}]+)</g;

/**
 * The sentences written inside one source file of the interface: what stands in quotes or between
 * two tags and has at least three words. Comments are not shown to anyone and are left out; class
 * names and keys have no sentence in them and match none of the words below.
 */
function sentencesWrittenIn(path: string): [string, string][] {
  const code = readFileSync(path, 'utf8').replace(COMMENTS, '$1');
  const found: string[] = [];
  for (const match of code.matchAll(QUOTED)) found.push(match[1] ?? match[2] ?? match[3] ?? '');
  for (const match of code.matchAll(BETWEEN_TAGS)) found.push(match[1]);
  const name = path.slice(UI_FOLDER.length + 1);
  return found
    .map((text) => text.replace(/\\(['"`])/g, '$1').trim())
    .filter((text) => text.split(/\s+/).length >= 3)
    .map((text, i): [string, string] => [`${name} #${i + 1}`, text]);
}

/** True for a list of works read: titles, which are not the game's own words. */
const isSourceList = (key: string): boolean => key.endsWith('.sources') || key.startsWith('note.sources.');

/** Every text shown to the player as [where it is, the text]: the tables first, then the interface. */
const SHOWN: readonly [string, string][] = [
  ...Object.entries(TEXT_EN).filter(([key]) => !isSourceList(key)),
  ...Object.entries(PLAY_TEXT).map(([key, text]): [string, string] => [`play screen: ${key}`, text]),
  ...interfaceFiles().flatMap(sentencesWrittenIn),
];

/** Stands for the space after "c." while a text is cut into sentences. */
const HELD = '\u2060';

/** The sentences of a text. The full stop of "c. 2570 BC" does not end one; a new line does. */
function sentencesOf(text: string): string[] {
  return text
    .replace(/\bc\. /g, `c.${HELD}`)
    .split(/(?<=[.!?]["')]?)\s+/)
    .map((sentence) => sentence.split(HELD).join(' ').trim())
    .filter((sentence) => sentence.length > 0);
}

/** Every sentence shown to the player that `trap` matches and `allowed` does not, with its place. */
function caught(trap: RegExp, allowed?: RegExp, texts: readonly [string, string][] = SHOWN): string[] {
  const out: string[] = [];
  for (const [where, text] of texts) {
    for (const sentence of sentencesOf(text)) {
      if (trap.test(sentence) && !allowed?.test(sentence)) out.push(`${where}: ${sentence}`);
    }
  }
  return out;
}

const CAMPAIGN: readonly MissionDef[] = CONTENT.missions.filter((mission) => /^m\d+$/.test(mission.id));

/** One part of a mission's own text ('known', 'after' and so on), or '' if it has none. */
const part = (mission: MissionDef, name: string): string => TEXT_EN[`${mission.text}.${name}`] ?? '';

/** Every text that belongs to one mission: its card, briefing and tutorial, its cards, requests, partners. */
function textsOfMission(id: string): [string, string][] {
  const own = new RegExp(`^(mission|card|req|partner|exp)\\.${id}\\.`);
  return SHOWN.filter(([key]) => own.test(key));
}

// ---------------------------------------------------------------- the history card of every mission

describe('accuracy: every mission says what is known, what is not and what the game changed', () => {
  it('finds the eight missions of the campaign and reads a fair amount of text', () => {
    expect(CAMPAIGN.map((mission) => mission.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']);
    // The tables hold more than a thousand texts; the interface has sentences of its own as well.
    expect(SHOWN.length).toBeGreaterThan(1000);
    expect(interfaceFiles().length).toBeGreaterThan(30);
  });

  it('gives each mission the three parts of its history card and an afterword', () => {
    for (const mission of CAMPAIGN) {
      for (const name of ['known', 'unsure', 'changed', 'after']) {
        // A part of fewer than two sentences is a heading with nothing under it.
        expect(sentencesOf(part(mission, name)).length, `${mission.id}: ${name}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('gives each mission at least two works that were read for it, and shows them', () => {
    for (const mission of CAMPAIGN) {
      const works = MISSION_SOURCES[mission.id] ?? [];
      expect(new Set(works).size, mission.id).toBeGreaterThanOrEqual(2);
      for (const work of works) expect(part(mission, 'sources'), `${mission.id}: ${work}`).toContain(work);
    }
  });

  it('dates each mission with "c." and the year of its definition', () => {
    for (const mission of CAMPAIGN) {
      expect(part(mission, 'date'), mission.id).toBe(`c. ${mission.yearBC} BC`);
    }
  });

  // Rulings, section 7, "All": ma'at, the season names and the names of the flood heights are later
  // than missions 1 and 2, and the game uses them throughout for the sake of one clear set of words.
  it('says on the cards of missions 1 and 2 which of the words on screen are later than the mission', () => {
    for (const mission of CAMPAIGN.slice(0, 2)) {
      const card = ['known', 'unsure', 'changed'].flatMap((name) => sentencesOf(part(mission, name)));
      const says = card.filter((sentence) => /\blater\b/.test(sentence));
      const all = says.join(' ');
      for (const word of [/ma'at/, /Akhet/, /Peret/, /Shemu/, /flood heights/]) {
        expect(all, `${mission.id}: ${word}`).toMatch(word);
      }
      expect(card.join(' '), mission.id).toMatch(/in every mission|throughout/);
    }
  });
});

// ---------------------------------------------------------------- dates

/**
 * A date BC with whatever stands before it: "c. 3500 to 3400 BC", "from 2125 BC", "664 BC". The
 * dates of Egypt before 664 BC are modern estimates (docs/research/egypt/08, C5: "Always write c.
 * before 664 BC"). The rulings name no exception. A century ("the twelfth century BC") has no year
 * and needs none: that is how the strike under Ramesses III is dated, by ruling.
 */
const DATE_BC = /((?:\bc\.\s)?)(\d[\d,]*(?:\s?(?:to|or|and|–|-)\s?(?:c\.\s)?\d[\d,]*)*)\sBC\b/g;
const FIRST_FIRM_YEAR = 664;

function looseDates(text: string): string[] {
  const out: string[] = [];
  for (const match of text.matchAll(DATE_BC)) {
    const years = (match[2].match(/\d[\d,]*/g) ?? []).map((year) => Number(year.replace(/,/g, '')));
    if (Math.max(...years) > FIRST_FIRM_YEAR && match[1] === '') out.push(match[0]);
  }
  return out;
}

describe('accuracy: dates', () => {
  it('reads dates as it should', () => {
    expect(looseDates('Built c. 2570 BC, and again c. 1465–1464 BC.')).toEqual([]);
    expect(looseDates('From c. 3500 to 3400 BC, then in 332 BC and in 30 BC.')).toEqual([]);
    expect(looseDates('Built in 2570 BC.')).toEqual(['2570 BC']);
    expect(looseDates('About 2500 BC, or 1,470 BC.')).toEqual(['2500 BC', '1,470 BC']);
  });

  it('writes "c." before every date BC earlier than 664', () => {
    const loose = SHOWN.flatMap(([where, text]) => looseDates(text).map((date) => `${where}: ${date}`));
    expect(loose).toEqual([]);
  });

  it('never writes BCE or CE', () => {
    expect(caught(/\bB?CE\b/)).toEqual([]);
  });
});

// ---------------------------------------------------------------- the tell-tale words

/** A sentence that says a thing was not there: "no coins", "not of iron", "never slaves". */
const DENIED = (word: string): RegExp =>
  new RegExp(
    `\\b(no|not|nor|never|without|neither)\\b[^.;:]*\\b${word}|\\b${word}[^.;:]*\\b(came|comes|is|are|was|were) (much |far |centuries )?later\\b`,
    'i',
  );

/**
 * "The first" where it claims nothing about history ("the first day of the flood season", "the first
 * stage", "the first century AD", "the first farmers").
 */
const NOT_A_CLAIM = new RegExp(
  [
    // The order of things in the game and in the calendar.
    'the first (day|days|month|flood|floods|year|years|harvest|stage|step|time|one|two|three|tile)',
    'the first (home|homes|field|fields|goal|mission|thing|forecast|report|signs come|century)',
    // The names by which the research itself calls an age and its people.
    'the (first|earliest) (farmers|farming|villages|kings|line of kings)',
  ]
    .map((words) => `\\b${words}\\b`)
    .join('|'),
);

describe('accuracy: the words that give a myth away', () => {
  it('reads sentences and denials as it should', () => {
    expect(sentencesOf('Raised c. 2570 BC. No coins: goods for goods.\nA third.')).toHaveLength(3);
    expect(DENIED('coins?').test('Goods for goods, no coins.')).toBe(true);
    expect(DENIED('coins?').test('Pay the trader in coins.')).toBe(false);
    expect(DENIED('slaves?').test('The crews were paid and fed, never slaves.')).toBe(true);
    expect(caught(/\bcamels?\b/i, undefined, [['x', 'A camel train. No more.']])).toEqual([
      'x: A camel train.',
    ]);
  });

  // 08, D1: the word for the king himself is first certain c. 1350 BC, after the last mission.
  it('calls nobody pharaoh', () => {
    expect(caught(/pharaoh/i)).toEqual([]);
  });

  // Rulings, synthesis 6: a weight of New Kingdom records, shown as "measures of grain".
  it('never shows the word deben', () => {
    expect(caught(/\bdeben\b/i)).toEqual([]);
  });

  // 08, D1, and rulings, synthesis 5: the crews of a great work are paid and fed Egyptians. A sentence
  // that names a great work may hold the word only to deny it ("never by slaves"), as the note on
  // labour is ruled to.
  it('puts no slave at a pyramid or any other great work', () => {
    const atAWork =
      /^(?=.*\bslave)(?=.*(pyramid|great works?|monument|obelisk|temple|tomb|mastaba|crews?|builders?|quarr))/i;
    expect(caught(atAWork, DENIED('slave'))).toEqual([]);
  });

  // 08, D1 and the cheat sheet: no camels in any age the game shows.
  it('has no camel', () => {
    expect(caught(/\bcamel/i)).toEqual([]);
  });

  // 08, cheat sheet: coins are never shown; the market is ruled to say "goods for goods, no coins".
  it('names coins only to say there were none', () => {
    expect(caught(/\bcoin(s|age)?\b/i, DENIED('coin(s|age)?'))).toEqual([]);
  });

  // 08, D1: tools were of copper, then bronze; iron tools are of the first millennium BC.
  it('names iron only to say there was none', () => {
    expect(caught(/\biron\b/i, DENIED('iron'))).toEqual([]);
  });

  // Rulings, "5, Giza": no Sphinx. The game takes it to be the work of a later king and shows none.
  // The history card may say so, under what is unsure and what the game changed, and nothing else in
  // the mission may name it: not the briefing, a goal, the tutorial, a request or a decision.
  it('keeps the Sphinx out of mission 5, but for the card that says the game shows none', () => {
    const texts = textsOfMission('m5');
    expect(texts.length).toBeGreaterThan(20);
    const card = new Set(['mission.m5.unsure', 'mission.m5.changed']);
    const elsewhere = texts.filter(([key]) => !card.has(key));
    expect(caught(/sphinx/i, undefined, elsewhere)).toEqual([]);
    expect(TEXT_EN['mission.m5.changed']).toMatch(/Sphinx[^.]* shows none/);
  });

  // 08, C4, rule 2: Egyptian names, with the familiar Greek one beside them ("Waset (Thebes)"). The
  // research gives the northern city more than one Egyptian name: White Walls (Inebu-hedj), later Men-nefer.
  it('never uses Thebes or Memphis without the Egyptian name beside it', () => {
    expect(caught(/\bThebes\b/, /\bWaset\b/)).toEqual([]);
    expect(caught(/\bMemphis\b/, /White Walls|Inebu-hedj|Men-nefer/)).toEqual([]);
  });

  // The research found no first date for any discovery (rulings, section 7, "All"), so nothing in the
  // game is said to have been invented by anyone or at any time.
  it('says of nothing that it was invented', () => {
    expect(caught(/\binvent(s|ed|or|ors|ion|ions)?\b/i)).toEqual([]);
  });

  // A claim to be the first or the oldest of its kind holds only until the next find. It needs the
  // word that says so ("the oldest known", "the earliest yet found", "one of the first", "the earliest
  // that is recorded") or the name of whoever makes the claim ("is called", "tradition", "standard
  // histories"). "The earliest" is the same claim in another word and is held to the same rule.
  it('claims no first, oldest or earliest without "known", "found" or "one of"', () => {
    const claim = /\b[Tt]he (very )?(first|oldest|earliest)\b/;
    const hedged =
      /\b(known|found|recorded|one of|called|said to|tradition|standard (histories|works|accounts))\b/i;
    // What is said of one beast in the player's own town ("The first of them to take fright") is no history, and
    // tests/unit/content/life.test.ts sees to it that none is told there. The notes on beasts are held to the rule.
    const history = SHOWN.filter(([where]) => !/^life\.(doing|line|temper)\./.test(where));
    expect(caught(claim, new RegExp(`${hedged.source}|${NOT_A_CLAIM.source}`, 'i'), history)).toEqual([]);
  });
});
