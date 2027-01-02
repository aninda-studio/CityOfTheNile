// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the tests of the notes have in common, on buildings and goods as on beasts and birds: how sentences are
// counted, the tell-tale words of the myths the game has promised to keep out
// (docs/research/egypt/08-sites-gazetteer-and-pitfalls.md, part D, and the designer's rulings), and how years are written.

/** Sentences in a note. "c." before a year is an abbreviation, not an ending. */
export function sentences(text: string): number {
  return (text.replace(/\bc\. /g, 'c ').match(/[.!?](?=\s|$)/g) ?? []).length;
}

/** Every place where `word` occurs within `reach` characters of `other`, as the text around it. */
export function near(text: string, word: RegExp, other: RegExp, reach: number): string[] {
  const found: string[] = [];
  for (const hit of text.matchAll(new RegExp(word.source, 'gi'))) {
    const around = text.slice(Math.max(0, hit.index - reach), hit.index + hit[0].length + reach);
    if (other.test(around)) found.push(around);
  }
  return found;
}

/** Words that give a myth away wherever they stand. */
export const NEVER: [string, RegExp][] = [
  ['the king is "the king" (the word is not certain for the king before about 1350 BC)', /pharaoh/i],
  ['the weight used in New Kingdom price lists is not shown to the player', /deben/i],
  ['no camels', /camel/i],
  ['no aliens and no lost civilisation', /alien|atlantis|lost (civili[sz]ation|race)/i],
  ['no curse', /curse/i],
  ['no Hebrews at the pyramids', /hebrew|israelite/i],
  ['no whips', /\bwhip/i],
  ['no carts, and no claim that there never were any', /\bcarts?\b/i],
  ['hieroglyphs are not picture-writing', /picture[- ]writing/i],
  ['no rate of 270 blocks a day', /\b270\b/],
  ['not "the oldest dam in the world"', /oldest dam/i],
  ['dates are written BC and AD', /\bB\.?C\.?E\b|\bCE\b/],
];

/** Words allowed only when the sentence denies them. */
export const ONLY_DENIED: [string, RegExp][] = [
  ['coins', /(?<!\bno )\bcoin/i],
  ['iron', /(?<!\bno )\biron\b/i],
];

/** A year BC without the "c." that says how sure it is. */
export const YEAR_WITHOUT_C = /(?<!\bc\. )\b\d[\d,]*\s?BC\b/;
