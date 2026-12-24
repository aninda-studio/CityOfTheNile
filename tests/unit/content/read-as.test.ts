// SPDX-License-Identifier: GPL-3.0-or-later
//
// A mission may show a thing under another name and another drawing (designer's ruling 5 of
// 24 December 2026): `readAs` sends a text key to another, `drawAs` a building to another drawing.
// These tests hold the lookup to its word (the keys it names and nothing else, one step, cleared
// when the game is left) and mission 1 to its age: no granary, no mud brick and no wharf in any
// text of the mission that a test can reach.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/app/contract';
import { createProgress } from '../../../src/app/progress';
import { createSession } from '../../../src/app/session';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import { drawnAs, otherDrawings, showDrawingsOf } from '../../../src/art';
import { CONTENT } from '../../../src/content';
import { readAs, showTextOf, TEXT_EN, tr } from '../../../src/content/text';
import {
  type BuildingId,
  buildOptions,
  type GoodId,
  goalViews,
  type MissionDef,
  newGame,
  stockView,
} from '../../../src/core';

const owns = Object.prototype.hasOwnProperty;
const has = (key: string): boolean => owns.call(TEXT_EN, key);

function missionOf(id: string): MissionDef {
  const mission = CONTENT.missions.find((m) => m.id === id);
  if (!mission) throw new Error(`No mission ${id}`);
  return mission;
}

const M1 = missionOf('m1');
const M1_READ_AS = M1.readAs ?? {};

/** The words mission 1 must not show: its age had none of the three things. */
const LATER_WORDS = /granar|mud[- ]?brick|\bbricks?\b|wharf|wharves/i;

function session() {
  const storage = createStorage(createMemoryStore());
  const settings = { ...DEFAULT_SETTINGS };
  return createSession(CONTENT, {
    storage,
    settings: { get: () => settings },
    progress: createProgress(storage),
    now: () => 1_800_000_000_000,
  });
}

afterEach(() => {
  showTextOf(null);
  showDrawingsOf(null);
});

// ---------------------------------------------------------------- the lookup

describe('readAs: the lookup', () => {
  it('reads nothing otherwise while no mission is on screen', () => {
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
    expect(readAs('b.granary')).toBe('b.granary');
  });

  it('redirects exactly the keys the mission names, and no other', () => {
    showTextOf(M1);
    for (const key of Object.keys(TEXT_EN)) {
      const other = M1_READ_AS[key];
      expect(tr(key), key).toBe(TEXT_EN[other ?? key]);
    }
    // A key that only looks like a named one is left alone.
    expect(tr('b.granaryX')).toBe('b.granaryX');
    expect(tr('constructor')).toBe('constructor');
  });

  it('fills placeholders in the other text, and reads a value that is a key otherwise too', () => {
    showTextOf(M1);
    expect(tr('alert.lowFood', { n: 7 })).toBe('Only 7 days of food left. Add fishing places or fields.');
    expect(tr('line.advicePlace', { name: 'b.granary' })).toContain('Store pit');
    expect(tr('line.advicePlace', { name: 'b.granary' })).not.toMatch(LATER_WORDS);
  });

  it('takes one step only: the answer is not looked up again', () => {
    showTextOf({ readAs: { 'b.granary': 'b.fishery', 'b.fishery': 'b.house' } });
    expect(tr('b.granary')).toBe(TEXT_EN['b.fishery']);
    expect(tr('b.fishery')).toBe(TEXT_EN['b.house']);
    // Two keys that name each other change places and go no further.
    showTextOf({ readAs: { 'b.granary': 'b.fishery', 'b.fishery': 'b.granary' } });
    expect(tr('b.granary')).toBe(TEXT_EN['b.fishery']);
    expect(tr('b.fishery')).toBe(TEXT_EN['b.granary']);
  });

  it('keeps the usual words when the other key has no text', () => {
    showTextOf({ readAs: { 'b.granary': 'b.noSuchThing' } });
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
  });

  it('goes back to the usual words when told that no mission is on screen', () => {
    showTextOf(M1);
    expect(tr('b.granary')).toBe('Store pit');
    showTextOf(null);
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
    showTextOf(missionOf('m2'));
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
  });
});

// ---------------------------------------------------------------- the session tells both tables

describe('readAs and drawAs: the running game', () => {
  it('shows the mission that is started, and nothing once the game is left', () => {
    const s = session();
    s.start('m1', 'standard');
    expect(tr('b.granary')).toBe('Store pit');
    expect(tr('good.mudbrick')).toBe('dried mud');
    expect(drawnAs('granary')).toBe('storePit');
    expect(drawnAs('fishery')).toBe('fishingPlace');
    s.leave();
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
    expect(tr('good.mudbrick')).toBe(TEXT_EN['good.mudbrick']);
    expect(drawnAs('granary')).toBe('granary');
  });

  it('shows the mission of a game that is loaded', () => {
    const s = session();
    s.start('m1', 'standard');
    s.save('slot1');
    s.leave();
    expect(tr('b.fishery')).toBe(TEXT_EN['b.fishery']);
    expect(s.load('slot1')).toBe(true);
    expect(tr('b.fishery')).toBe('Fishing place');
    expect(drawnAs('fishery')).toBe('fishingPlace');
    s.leave();
  });

  it('follows the game from one mission to the next', () => {
    const s = session();
    s.start('m1', 'standard');
    s.start('m2', 'standard');
    expect(tr('b.granary')).toBe(TEXT_EN['b.granary']);
    expect(drawnAs('granary')).toBe('granary');
    s.leave();
  });
});

// ---------------------------------------------------------------- what the missions carry

describe('readAs and drawAs: the missions', () => {
  it('only mission 1 reads or draws anything otherwise', () => {
    for (const mission of CONTENT.missions) {
      if (mission.id === 'm1') continue;
      expect(mission.readAs, mission.id).toBeUndefined();
      expect(mission.drawAs, mission.id).toBeUndefined();
    }
  });

  it('leaves every text of the other missions as it was', () => {
    for (const mission of CONTENT.missions) {
      if (mission.id === 'm1') continue;
      showTextOf(mission);
      for (const key of Object.keys(TEXT_EN)) expect(tr(key), `${mission.id}: ${key}`).toBe(TEXT_EN[key]);
    }
  });

  it('sends every key to a text of the mission that exists, and uses every such text', () => {
    const prefix = `${M1.text}.as.`;
    for (const [key, other] of Object.entries(M1_READ_AS)) {
      expect(other, key).toBe(`${prefix}${key}`);
      expect(has(other), other).toBe(true);
      expect(TEXT_EN[other].trim().length, other).toBeGreaterThan(0);
    }
    const written = Object.keys(TEXT_EN).filter((key) => key.startsWith(prefix));
    expect(written.sort()).toEqual(Object.values(M1_READ_AS).sort());
  });

  it('reads a text of the shared tables only where one exists, or where the interface keeps its own', () => {
    // 'play.*' texts live in the play screen's table and 'ui.*' texts are answered by the menus.
    for (const key of Object.keys(M1_READ_AS)) {
      if (key.startsWith('play.')) continue;
      expect(has(key), key).toBe(true);
    }
  });

  it('keeps the placeholders of the text it stands in for', () => {
    const holes = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, other] of Object.entries(M1_READ_AS)) {
      if (!has(key)) continue;
      expect(holes(TEXT_EN[other]), key).toEqual(holes(TEXT_EN[key]));
    }
  });

  it('gives a name all three of its forms, so that none shows the later word', () => {
    for (const root of ['b.granary', 'b.fishery']) {
      for (const form of ['', '.d', '.h']) expect(M1_READ_AS[`${root}${form}`], root + form).toBeDefined();
    }
    for (const form of ['', '.h']) expect(M1_READ_AS[`good.mudbrick${form}`]).toBeDefined();
  });

  it('draws a building only as a drawing the art has, and only a building the mission offers', () => {
    const names = otherDrawings();
    for (const [building, name] of Object.entries(M1.drawAs ?? {})) {
      expect(names, building).toContain(name);
      expect(M1.allowed.buildings, building).toContain(building);
    }
    expect(M1.drawAs).toEqual({ granary: 'storePit', fishery: 'fishingPlace' });
  });

  it('keeps its notes of history short enough for a phone', () => {
    for (const [key, other] of Object.entries(M1_READ_AS)) {
      if (!key.endsWith('.h')) continue;
      expect(TEXT_EN[other].length, other).toBeGreaterThanOrEqual(40);
      expect(TEXT_EN[other].length, other).toBeLessThanOrEqual(420);
    }
  });
});

// ---------------------------------------------------------------- mission 1 on screen

/** Every good mission 1 can hold: what it starts with, what its buildings make or cost, and grain. */
function goodsOfM1(): GoodId[] {
  const goods = new Set<GoodId>(Object.keys(M1.start.stock) as GoodId[]);
  goods.add('grain');
  for (const id of M1.allowed.buildings) {
    const def = CONTENT.buildings[id];
    for (const good of Object.keys(def.cost) as GoodId[]) goods.add(good);
    for (const good of Object.keys(def.production?.outputs ?? {}) as GoodId[]) goods.add(good);
  }
  return [...goods];
}

/** Every text of mission 1 that these tests can reach, as [where it is from, the words shown]. */
function textsOfM1(): [string, string][] {
  const out: [string, string][] = [];
  const say = (key: string, args?: Record<string, string | number>): void => {
    out.push([key, tr(key, args)]);
  };
  const buildings: BuildingId[] = [...M1.allowed.buildings, 'townCentre'];
  for (const id of buildings) for (const form of ['', '.d', '.h']) say(`b.${id}${form}`);
  for (const good of goodsOfM1()) for (const form of ['', '.h']) say(`good.${good}${form}`);
  for (const part of ['title', 'place', 'date', 'line', 'brief', 'known', 'unsure', 'changed', 'after']) {
    say(`${M1.text}.${part}`);
  }
  for (const step of M1.tutorial ?? []) for (const form of ['title', 'text']) say(`${step.id}.${form}`);
  const own = new Set(M1.cards.map((card) => card.id));
  for (const card of [...M1.cards, ...CONTENT.cards.filter((c) => !own.has(c.id))]) {
    if (card.chance === 0) continue;
    say(`card.${card.id}.title`);
    say(`card.${card.id}.text`);
    for (const option of card.options) say(option.key);
  }
  for (const key of M1.historyCards) if (has(key) && !key.startsWith('note.sources.')) say(key);
  // What a game of the mission says at its start: goals, the build sheet, the stores.
  const { state, ctx } = newGame(CONTENT, 'm1', 'standard');
  for (const goal of goalViews(state, ctx)) say(goal.line.key, goal.line.args);
  for (const option of buildOptions(state, ctx)) {
    if (!option.available) continue;
    say(`b.${option.id}`);
    for (const cost of option.cost) say(`good.${cost.good}`);
  }
  for (const row of stockView(state, ctx).rows) say(`good.${row.good}`);
  // Every alert, line of advice, log entry and panel text, whichever of them the mission meets.
  for (const key of Object.keys(TEXT_EN)) {
    if (/^(alert|line|log|panel|goal)\./.test(key)) say(key);
  }
  // The three texts the interface keeps in its own tables, as the mission would have them read.
  for (const key of Object.keys(M1_READ_AS)) say(key);
  return out;
}

describe('mission 1 on screen', () => {
  it('is checked against the later words, which the usual texts do carry', () => {
    // Without the mission the same list is full of them: the check below is not an empty one.
    const usual = textsOfM1().filter(([, text]) => LATER_WORDS.test(text));
    expect(usual.length).toBeGreaterThan(10);
  });

  it('TEMP lists', () => {
    showTextOf(M1);
    const wide = /storehouse|wharf|wharves|boat|skiff|brick|granar|plaster|\bwall|\btown/i;
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const [key, text] of textsOfM1()) {
      if (!wide.test(text) || seen.has(key)) continue;
      seen.add(key);
      lines.push(`@@ ${key} => ${text.slice(0, 2000)}`);
    }
    require('node:fs').writeFileSync('/tmp/claude-0/s/069141286365/scratchpad/words.txt', lines.join('\n'));
  });

  it('never says granary, mud brick or wharf', () => {
    showTextOf(M1);
    const texts = textsOfM1();
    expect(texts.length).toBeGreaterThan(100);
    for (const [key, text] of texts) expect(text, key).not.toMatch(LATER_WORDS);
  });

  it('names the three things in the words of its age', () => {
    showTextOf(M1);
    expect(tr('b.granary')).toBe('Store pit');
    expect(tr('b.granary.d')).toBe(
      'A lined pit on ground that stays dry. It stores food, and gives every food in store to homes within reach.',
    );
    expect(tr('good.mudbrick')).toBe('dried mud');
    expect(tr('b.fishery')).toBe('Fishing place');
    expect(tr('b.fishery.d')).toBe(
      'Catches fish all year, most of all during the flood. Set it beside the river.',
    );
  });

  it('says in its notes what rests on accounts that could not be checked, and what is a guess', () => {
    showTextOf(M1);
    expect(tr('b.granary.h')).toMatch(/could not check/);
    expect(tr('b.fishery.h')).toMatch(/guess/);
    expect(tr('b.fishery.h')).toMatch(/game's own rule/);
    expect(tr('good.mudbrick.h')).toMatch(/Merimde/);
  });

  it('lists its own notes on its history card, which is also read where no mission is on screen', () => {
    for (const key of ['b.granary.h', 'b.fishery.h', 'good.mudbrick.h']) {
      expect(M1.historyCards).toContain(`${M1.text}.as.${key}`);
      expect(M1.historyCards).not.toContain(key);
    }
    // The card gives each note the name of its subject: the key without its '.h'.
    expect(TEXT_EN[`${M1.text}.as.b.granary`]).toBe('Store pit');
    expect(TEXT_EN[`${M1.text}.as.b.fishery`]).toBe('Fishing place');
  });

  it('changes no rule: the store pit costs and holds what the granary does in every mission', () => {
    const { state, ctx } = newGame(CONTENT, 'm1', 'standard');
    const pit = buildOptions(state, ctx).find((option) => option.id === 'granary');
    expect(pit?.cost.map((c) => [c.good, c.n])).toEqual(Object.entries(CONTENT.buildings.granary.cost));
    expect(ctx.content.buildings.granary).toBe(CONTENT.buildings.granary);
  });
});
