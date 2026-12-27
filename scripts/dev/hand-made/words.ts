// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words of the game held against the section "Words" of docs/design/notes/hand-made.md.
//
// What the note forbids outright and a machine can see for certain breaks a rule. What it forbids but only a
// reader can judge (does this question get answered by the next sentence? are these three things there for
// the sound?) is put on a second list, to be looked at. The second list is never counted as passed.

export interface Entry {
  /** Where the text stands: a key of the text tables, or a file. */
  where: string;
  text: string;
}

export interface Finding {
  rule: string;
  where: string;
  /** The words, letters, colour or sign that was found, with a little of what stands round it. */
  what: string;
  /** True when the note forbids it as it stands; false when somebody has to look. */
  certain: boolean;
}

interface Rule {
  name: string;
  find: RegExp;
  certain: boolean;
}

/** Words the note names, in every form they take. The Old and the New Testament are books. */
const NAMED =
  /\b(?:bustl(?:e|es|ed|ing)|nestl(?:e|es|ed|ing)|thriv(?:e|es|ed|ing)|rich tapestr(?:y|ies)|(?<!\b(?:old|new) )testaments?|delv(?:e|es|ed|ing)|journey(?:s|ed|ing)?|unlock(?:s|ed|ing)?|embark(?:s|ed|ing)?)\b/gi;

const RULES: readonly Rule[] = [
  { name: 'words the note names', find: NAMED, certain: true },
  {
    name: '"not just ... but ..."',
    find: /(?:\bnot|n['’]t) (?:just|only|merely|simply)\b[^.!?;]*?\bbut\b/gi,
    certain: true,
  },
  { name: '"whether you ... or ..."', find: /\bwhether you\b[^.!?;]*?\bor\b/gi, certain: true },
  { name: 'exclamation marks', find: /!/g, certain: true },
  { name: 'dashes as breath', find: /\s[-–—]\s|—/g, certain: true },
  {
    name: 'praise for the player',
    find: /\b(?:well done|congratulations|bravo|(?:good|great|nice) (?:job|going)|nicely done|you (?:did|made) it|you should be proud|welcome back)\b/gi,
    certain: true,
  },
  {
    // The list of tests/unit/content/life.test.ts for the beasts, and what else sells instead of telling.
    name: 'words that sell',
    find: /\b(?:vibrant|majestic|graceful(?:ly)?|lush|gentle giant|truly|cute|adorable|more than just|(?:a|the) tapestry of|stunning|breathtaking|amazing|magnificent|iconic|timeless|unforgettable|immerse)\b/gi,
    certain: false,
  },
];

/** Exactly three: a comma shortly before makes it a longer list, and those are lists of things. */
const THREE = /(?<!,[^,.;:]{0,30})\b[\p{L}-]+, [\p{L}-]+,? (?:and|or) [\p{L}-]+/gu;

const ENDING = 'a last sentence that sums up';
const SUMS_UP =
  /^(?:in short|in all|all in all|in the end|after all|above all|in this way|ultimately|overall|together|thus|so|and so|that is (?:how|why)|this is (?:how|why))\b/i;

const EVEN = 'sentences of one length';
/** From so many sentences on their lengths can be compared. */
const ENOUGH_SENTENCES = 4;
/** Under this spread (standard deviation by mean) the sentences are of one length to the ear. */
export const EVEN_BELOW = 0.25;

/** Quoted words belong to whoever said them. They are blanked out, so that places and lengths stay; see checkOne. */
function withoutQuotes(text: string): string {
  return text.replace(/"[^"]*"/g, (quoted) => ' '.repeat(quoted.length));
}

/** The sentences of a text. "c." before a year and a single capital before a name end no sentence. */
export function sentencesOf(text: string): string[] {
  const kept = text.replace(/\b(c|[A-Z])\. /g, '$1\u0000 ');
  return kept
    .split(/(?<=[.!?]["')]?)\s+|\n+/)
    .map((s) => s.split('\u0000').join('.').trim())
    .filter((s) => s !== '');
}

export function wordsIn(text: string): number {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’,.-]*/gu)?.length ?? 0;
}

/** Standard deviation divided by mean: 0 when all are equal. */
export function spread(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  if (mean === 0) return 0;
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length) / mean;
}

/** What was found, with some of the words round it. */
function around(text: string, at: number, length: number): string {
  const from = Math.max(0, at - 30);
  const to = Math.min(text.length, at + length + 30);
  const cut = text.slice(from, to).replace(/\s+/g, ' ').trim();
  return `${from > 0 ? '... ' : ''}${cut}${to < text.length ? ' ...' : ''}`;
}

function checkOne({ where, text }: Entry): Finding[] {
  const found: Finding[] = [];
  const own = withoutQuotes(text);
  const add = (rule: string, certain: boolean, at: number, length: number): void => {
    found.push({ rule, where, certain, what: around(text, at, length) });
  };
  for (const rule of RULES) {
    const hits = [...own.matchAll(rule.find)];
    for (const hit of hits) add(rule.name, rule.certain, hit.index, hit[0].length);
    // What an Egyptian says, or a title, may use any word. Whether it is one, a reader sees.
    for (const hit of text.matchAll(rule.find))
      if (!hits.some((h) => h.index < hit.index + hit[0].length && hit.index < h.index + h[0].length))
        add(rule.name, false, hit.index, hit[0].length);
  }
  for (const hit of own.matchAll(/\?(?=\s+\S)/g))
    add('a question with an answer behind it', false, hit.index, 1);
  for (const hit of own.matchAll(THREE)) add('three in a row', false, hit.index, hit[0].length);

  const sentences = sentencesOf(text);
  const last = sentences.at(-1) ?? '';
  if (sentences.length >= 3 && SUMS_UP.test(last))
    found.push({ rule: ENDING, where, certain: false, what: last });
  const lengths = sentences.map(wordsIn);
  if (lengths.length >= ENOUGH_SENTENCES && spread(lengths) < EVEN_BELOW)
    found.push({ rule: EVEN, where, certain: false, what: `${lengths.join(', ')} words` });
  return found;
}

// ---------------------------------------------------------------- headings

/** Words that carry no meaning of their own, so that two texts may share them without saying the same. */
const SMALL = new Set(
  'a an and are as at be been by can do each every first for from had has have in into is it its no not of off on one or so that the their them then there they this to under until up was were what when where which while who will with within you your'.split(
    ' ',
  ),
);

/** The words that carry the meaning, without their endings. */
function meaning(text: string): Set<string> {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  return new Set(words.filter((w) => !SMALL.has(w) && w.length > 1).map((w) => w.replace(/(?:es|s)$/, '')));
}

/** The ends of the keys that stand under a heading: `x.title` over `x.text`, and `x` over `x.d`. */
const UNDER = ['text', 'line', 'd', 'for', 'h', 'note'];

/**
 * Headings that say the same as the text under them: the first sentence has no new word in it, or the whole text
 * no more than one.
 */
export function checkHeadings(entries: readonly Entry[]): Finding[] {
  const byKey = new Map(entries.map((e) => [e.where, e.text]));
  const found: Finding[] = [];
  for (const [key, heading] of byKey) {
    const stem = key.endsWith('.title') ? key.slice(0, -'.title'.length) : key;
    for (const end of UNDER) {
      const under = byKey.get(`${stem}.${end}`);
      if (under === undefined || under === heading) continue;
      const said = meaning(heading);
      const fresh = (part: Set<string>): number => [...part].filter((w) => !said.has(w)).length;
      const [first, all] = [meaning(sentencesOf(under)[0] ?? ''), meaning(under)];
      const repeats = first.size > 0 && fresh(first) === 0;
      const addsNothing = fresh(all) < all.size && fresh(all) <= 1;
      if (!repeats && !addsNothing) continue;
      found.push({
        rule: 'a heading that says the same as its text',
        where: key,
        certain: false,
        what: `${heading} / ${under}`,
      });
    }
  }
  return found;
}

export function checkWords(entries: readonly Entry[]): Finding[] {
  return [...entries.flatMap(checkOne), ...checkHeadings(entries)];
}
