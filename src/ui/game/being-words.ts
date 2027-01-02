// SPDX-License-Identifier: GPL-3.0-or-later
//
// The card of a living being, put into words. The living layer says of somebody why it does what it does, in which
// movement it is seen, and which lines belong on its card (src/life/types.ts, BeingCard); here the sentences for
// that are chosen from src/content/text/life.en.ts.
import { referencesOf } from '../../content/life-notes';
import type { BeingCard } from '../../life/types';
import { hasText, t } from './text';

/**
 * Kinds that do a thing in the same way share a sentence: `life.doing.<why>.<group>`. Where a kind is in several
 * groups, the first of them in this list that has words is taken: so the narrower stand first.
 */
export const GROUPS: Readonly<Record<string, readonly string[]>> = {
  hippos: ['hippo', 'hippocalf'],
  pigs: ['pig', 'piglet'],
  dogs: ['dog', 'cur', 'hound', 'puppy'],
  cats: ['cat', 'junglecat'],
  young: ['calf', 'lamb', 'kid', 'foal'],
  cattle: ['cow', 'ox', 'calf', 'aurochs'],
  donkeys: ['donkey', 'foal'],
  flock: ['sheep', 'ram', 'goat', 'lamb', 'kid'],
  stock: [
    'cow',
    'ox',
    'calf',
    'donkey',
    'foal',
    'sheep',
    'ram',
    'lamb',
    'goat',
    'kid',
    'horse',
    'pen-oryx',
    'pen-ibex',
    'pen-gazelle',
  ],
  yard: ['goose', 'gosling', 'yardduck', 'tamecrane'],
  prowlers: ['jackal', 'fox', 'hyena', 'mongoose'],
  holed: ['rat', 'mouse', 'lizard', 'hedgehog', 'mongoose', 'monitor', 'cobra'],
  game: [
    'gazelle',
    'fawn',
    'hartebeest',
    'oryx',
    'ibex',
    'barbarysheep',
    'ostrich',
    'aurochs',
    'wildass',
    'boar',
    'striped',
  ],
  vultures: ['vulture', 'griffon'],
  runners: ['lapwing', 'northlapwing', 'plover', 'wagtail', 'yellowwagtail', 'lark'],
  nightly: ['nightheron', 'owl', 'bat', 'housebat', 'wildgoose', 'nilegoose'],
  floaters: [
    'duck',
    'teal',
    'coot',
    'moorhen',
    'pelican',
    'cormorant',
    'wildgoose',
    'nilegoose',
    'goose',
    'gosling',
    'yardduck',
  ],
  perched: ['kite', 'falcon', 'vulture', 'griffon', 'crow', 'raven', 'owl'],
  // The boats with a mast.
  ships: ['ship-m3', 'ship', 'ship-m7', 'ship-m8'],
};

/** Under which names the words for a being may stand: its kind, its groups, and its whole set (`people`). */
function namesOf(card: Pick<BeingCard, 'set' | 'kind'>): string[] {
  const groups = Object.keys(GROUPS).filter((group) => GROUPS[group].includes(card.kind));
  return [card.kind, ...groups, card.set];
}

/**
 * The key of the sentence that says what it is doing and why. What is done in this very movement at one sort of
 * building goes first (`life.doing.work.fishery.mend`), and before that what is done at the form that the building has
 * in this age (`life.doing.work.bakeryVats.stir-vat`). What a kind does in it goes before what everybody does in it
 * (`life.doing.graze.sheep.going`, `life.doing.graze.going`), and that before what the kind does for this reason
 * whatever the movement (`life.doing.graze.sheep`, `life.doing.graze`). A boat does not stand or row as a man does:
 * what is said of a movement is said of her only where she is named.
 */
export function doingKey(card: Pick<BeingCard, 'set' | 'kind' | 'why' | 'act' | 'at'>): string {
  const plain = `life.doing.${card.why}`;
  const names = namesOf(card);
  const tries = [
    ...(card.at ?? []).map((place) => `${plain}.${place}.${card.act}`),
    ...names.map((name) => `${plain}.${name}.${card.act}`),
    ...(card.set === 'boats' ? [] : [`${plain}.${card.act}`]),
    ...names.map((name) => `${plain}.${name}`),
  ];
  return tries.find(hasText) ?? plain;
}

/** One thing that is known of its kind, and in small print on which works that rests; nothing for people and boats. */
export function noteOn(kind: string): { note: string; source: string } | undefined {
  const key = `life.note.${kind}`;
  const works = referencesOf(kind);
  return hasText(key) && works ? { note: t(key), source: t('life.source', { works }) } : undefined;
}

/** A sentence, and since when it stands, in milliseconds. */
export interface Said {
  words: string;
  since: number;
}

/** How long a sentence stands at the least: long enough to be read, however quickly its subject changes its mind. */
export const STANDS_MS = 1500;

/** What stands on the card now: the new sentence, unless the one before has not stood long enough. */
export function inTurn(before: Said | null, words: string, now: number): Said {
  if (before && (before.words === words || now - before.since < STANDS_MS)) return before;
  return { words, since: now };
}

/** What stands on the card, sentence by sentence. */
export function beingInWords(card: BeingCard): { title: string; doing: string; lines: string } {
  return {
    title: t(card.title.key, card.title.args),
    doing: t(doingKey(card)),
    lines: card.lines.map((line) => t(line.key, line.args)).join(' '),
  };
}
