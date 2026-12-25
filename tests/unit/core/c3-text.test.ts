// SPDX-License-Identifier: GPL-3.0-or-later
//
// The English text: one table without quarrels, a `tr` that fills in the blanks, and a sentence for
// every name the simulation can put on the screen.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { NEED_ORDER } from '../../../src/content/houses';
import { TEXT_EN, TEXT_TABLES_EN, tr } from '../../../src/content/text';
import { TEXT as LAND_TEXT } from '../../../src/content/text/core-land.en';
import { TEXT as PLAY_TEXT } from '../../../src/content/text/core-play.en';
import { TEXT as RULES_TEXT } from '../../../src/content/text/core-rules.en';
import { TEXT as WORLD_TEXT } from '../../../src/content/text/core-world.en';
import {
  type AlertKind,
  type BuildCategory,
  type BuildingId,
  CropStage,
  type DiscoveryId,
  Feature,
  GOOD_IDS,
  type GoalDef,
  LABOUR_CATEGORIES,
  type LossReason,
  type MaatPart,
  Terrain,
  type Why,
} from '../../../src/core/types';

/** The members of a union of names, written so that the compiler refuses a list with one missing. */
function namesOf<T extends string>(all: Record<T, true>): T[] {
  return Object.keys(all) as T[];
}

const WHYS = namesOf<Why>({
  ok: true,
  offMap: true,
  occupied: true,
  terrain: true,
  needsWater: true,
  needsBank: true,
  needsMarsh: true,
  needsDeposit: true,
  needsTrees: true,
  tooFarFromWater: true,
  needsLastingWater: true,
  notAllowed: true,
  needsDiscovery: true,
  needsRank: true,
  needsStage: true,
  unique: true,
  underWater: true,
  noPoints: true,
  alreadyKnown: true,
  noDock: true,
  noOffice: true,
  noGoods: true,
  busy: true,
  noShrine: true,
  tooSoon: true,
  unknown: true,
});

const LOSSES = namesOf<LossReason>({ empty: true, time: true, maat: true, goal: true });

const ALERTS = namesOf<AlertKind>({
  hunger: true,
  lowFood: true,
  noWater: true,
  noStoreRoom: true,
  floodDamage: true,
  noWorkers: true,
  noMaterials: true,
  farFromStore: true,
  strike: true,
  request: true,
  unpaidRations: true,
  homeless: true,
  decline: true,
});

const MAAT_PARTS = namesOf<MaatPart>({
  food: true,
  homes: true,
  gods: true,
  justice: true,
  burial: true,
  order: true,
  works: true,
  events: true,
});

const BUILD_CATEGORIES = namesOf<BuildCategory>({
  housing: true,
  food: true,
  water: true,
  materials: true,
  crafts: true,
  storage: true,
  civic: true,
  religion: true,
  works: true,
});

const GOAL_KINDS = namesOf<GoalDef['k']>({
  population: true,
  rank: true,
  stock: true,
  foodDays: true,
  surviveYears: true,
  maat: true,
  monument: true,
  homes: true,
  fields: true,
  have: true,
  deliver: true,
  discover: true,
  exports: true,
  noFamine: true,
  before: true,
});

const numbered = (root: string, values: Record<string, number>): string[] =>
  Object.values(values).map((n) => `${root}.${n}`);

const upTo = (root: string, last: number): string[] =>
  Array.from({ length: last + 1 }, (_, n) => `${root}.${n}`);

describe('the English text table', () => {
  it('has no key with two different sentences', () => {
    const first = new Map<string, string>();
    const quarrels: string[] = [];
    for (const table of TEXT_TABLES_EN) {
      for (const [key, text] of Object.entries(table)) {
        const before = first.get(key);
        if (before !== undefined && before !== text) quarrels.push(key);
        first.set(key, text);
      }
    }
    expect(quarrels).toEqual([]);
    expect(Object.keys(TEXT_EN).length).toBe(first.size);
  });

  it('has no empty sentence, and none that begins or ends with a space', () => {
    for (const [key, text] of Object.entries(TEXT_EN)) {
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toBe(text.trim());
    }
  });

  it('never shows the player the word deben, a soil fertility or the old irrigation discovery', () => {
    // Value is reckoned in measures of grain on the screen (the designer's ruling); the internal
    // names keep the old word. Fertility and the discovery have left the game altogether.
    for (const [key, text] of Object.entries(TEXT_EN)) expect(text, key).not.toMatch(/deben/i);
    // The history pages may speak of fertile land; the game's own sentences may not speak of a fertility.
    for (const table of [LAND_TEXT, WORLD_TEXT, PLAY_TEXT, RULES_TEXT]) {
      for (const [key, text] of Object.entries(table)) {
        expect(text, key).not.toMatch(/fertil/i);
        expect(text, key).not.toMatch(/basin irrigation/i);
      }
    }
    expect(tr('goal.exports', { n: 40, have: 12 })).toBe(
      'Sell goods worth 40 measures of grain to traders (12 so far)',
    );
    expect(tr('line.card.debenCost', { n: 70 })).toBe('Costs 70 measures of grain in trade credit');
    expect(tr('log.tradeSold', { name: 'Abu', sold: 25 })).toBe(
      'Abu: the traders took goods worth 25 measures of grain.',
    );
    expect(TEXT_EN['disc.basinIrrigation']).toBeUndefined();
  });

  it('cannot be changed by the game', () => {
    expect(Object.isFrozen(TEXT_EN)).toBe(true);
  });
});

describe('tr', () => {
  it('gives the sentence for a key', () => {
    expect(tr('good.grain')).toBe(TEXT_EN['good.grain']);
  });

  it('gives the key itself back when there is no sentence, so that the gap shows', () => {
    expect(tr('no.such.key')).toBe('no.such.key');
    expect(tr('no.such.key', { n: 3 })).toBe('no.such.key');
    // Names every object carries are not text.
    expect(tr('constructor')).toBe('constructor');
    expect(tr('toString')).toBe('toString');
  });

  it('fills each {name} from the parameters', () => {
    expect(tr('alert.lowFood', { n: 12 })).toBe(TEXT_EN['alert.lowFood'].replace('{n}', '12'));
    expect(tr('alert.lowFood', { n: 12 })).not.toContain('{');
  });

  it('puts a parameter that is itself a key into words', () => {
    const line = tr('line.adviceNoInput', { good: 'good.grain' });
    expect(line).toContain(TEXT_EN['good.grain']);
    expect(line).not.toContain('good.grain');
  });

  it('fills a name every time it appears, and leaves a name with no value as it stands', () => {
    expect(tr('alert.lowFood')).toBe(TEXT_EN['alert.lowFood']);
    expect(tr('alert.lowFood', { other: 1 })).toContain('{n}');
  });

  it('leaves a parameter that is plain text alone', () => {
    expect(tr('line.adviceNoInput', { good: 'salt' })).toContain('salt');
  });
});

describe('English for every name in the game', () => {
  const families: [string, string[]][] = [
    ['goods', GOOD_IDS.map((g) => `good.${g}`)],
    ['buildings', (Object.keys(CONTENT.buildings) as BuildingId[]).flatMap((b) => [`b.${b}`, `b.${b}.d`])],
    [
      'discoveries',
      (Object.keys(CONTENT.discoveries) as DiscoveryId[]).flatMap((d) => [`disc.${d}`, `disc.${d}.d`]),
    ],
    ['needs of homes', NEED_ORDER.map((n) => `need.${n}`)],
    ['reasons', WHYS.map((w) => `why.${w}`)],
    ['alerts', ALERTS.map((a) => `alert.${a}`)],
    ['reasons for a loss', LOSSES.map((why) => `log.lost.${why}`)],
    ["parts of ma'at", MAAT_PARTS.map((p) => `maat.${p}`)],
    ['kinds of work', LABOUR_CATEGORIES.map((c) => `labour.${c}`)],
    ['kinds of building', BUILD_CATEGORIES.map((c) => `cat.${c}`)],
    ['goals', GOAL_KINDS.map((k) => `goal.${k}`)],
    [
      'stages of great works',
      Object.values(CONTENT.monuments).flatMap((m) => m.stages.map((st) => `stage.${m.id}.${st.key}`)),
    ],
    ['seasons', upTo('season', 3)],
    ['months', upTo('month', 12)],
    ['ranks', upTo('rank', 4)],
    ['ground', numbered('terrain', Terrain)],
    ['features', numbered('feature', Feature)],
    ['stages of a crop', numbered('stage.crop', CropStage)],
    ['crops', ['crop.1', 'crop.2']],
    [
      'bands of the flood',
      ['flood.band.low', ...[12, 13, 14, 15, 16].map((n) => `flood.band.${n}`), 'flood.band.high'],
    ],
    [
      'decision cards',
      CONTENT.cards.flatMap((c) => [
        `card.${c.id}.title`,
        `card.${c.id}.text`,
        ...c.options.map((o) => o.key),
      ]),
    ],
    [
      'missions',
      CONTENT.missions.flatMap((m) => [
        ...['title', 'place', 'date', 'brief', 'changed', 'after'].map((part) => `${m.text}.${part}`),
        ...m.partners.map((p) => `partner.${p.id}`),
        ...m.expeditions.map((e) => `exp.${e.id}`),
        ...m.requests.flatMap((r) => [`req.${r.id}.title`, `req.${r.id}.text`]),
        ...m.cards.flatMap((c) => [
          `card.${c.id}.title`,
          `card.${c.id}.text`,
          ...c.options.map((o) => o.key),
        ]),
      ]),
    ],
  ];

  it.each(families)('%s', (_name, keys) => {
    expect(keys.length).toBeGreaterThan(0);
    const missing = keys.filter((key) => tr(key) === key);
    expect(missing).toEqual([]);
  });

  it('counts every great work that can be built', () => {
    const works = (Object.keys(CONTENT.buildings) as BuildingId[]).filter(
      (b) => CONTENT.buildings[b].monument,
    );
    expect(works.length).toBeGreaterThan(0);
    for (const b of works) expect(CONTENT.monuments[b]?.stages.length, b).toBeGreaterThan(0);
  });
});
