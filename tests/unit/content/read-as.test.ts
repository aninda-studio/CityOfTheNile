// SPDX-License-Identifier: GPL-3.0-or-later
//
// A mission may show a thing under another name and another drawing (designer's ruling 5 of
// 24 December 2026): `readAs` sends a text key to another, `drawAs` a building to another drawing.
// These tests hold the lookup to its word (the keys it names and nothing else, one step, cleared
// when the game is left) and mission 1 to its age: no granary, no mud brick and no wharf in any
// text of the mission that a test can reach, no storehouse, wall or town either, a meeting ground
// where later missions have a town centre, no boat on its river, and on its buttons only pictures
// of what it offers. And no mission older than the first potter's wheels speaks of one.
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/app/contract';
import { createProgress } from '../../../src/app/progress';
import { createSession, fastForward } from '../../../src/app/session';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import {
  drawnAs,
  goodDrawAsKey,
  iconDrawnAs,
  iconHomeRank,
  otherDrawings,
  otherGoodDrawings,
  showDrawingsOf,
} from '../../../src/art';
import { CONTENT } from '../../../src/content';
import { readAs, showTextOf, TEXT_EN, tr } from '../../../src/content/text';
import { NO_WRITING } from '../../../src/content/text/early-crafts.en';
import {
  type BuildingId,
  buildOptions,
  type GoodId,
  goalViews,
  type MissionDef,
  newGame,
  stockView,
} from '../../../src/core';
import { Actors } from '../../../src/render/actors';
import { PICTURES } from '../../../src/render/pictures';
import { categoriesOf, pictureOf } from '../../../src/ui/game/BottomBar';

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

/** More things of later ages, which mission 1 names only to say that its age had none. */
const OUT_OF_AGE = /storehouse|wharf|wharves|boat|skiff|brick|granar|plaster|\bwalls?\b|\btown/i;
/** How its texts say so: "No boat has been found", "The fishing place has no boats". */
const HAD_NONE = /\bno boats?\b/gi;
/** The one boat of that age that is known, a small clay model from Merimde: two sentences, in exactly these words. */
const THE_CLAY_BOAT = /\bits people had boats\b|\ba little clay boat\b/;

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
  // Mission 8 shows its great temple as the temple of Amun at Ipet-sut (designer's ruling 1 of the
  // historians' reports): three texts, and the drawing stays the great temple's own.
  const M8_READ_AS: Readonly<Record<string, string>> = {
    'b.greatTemple': 'mission.m8.as.b.greatTemple',
    'b.greatTemple.d': 'mission.m8.as.b.greatTemple.d',
    'b.greatTemple.h': 'mission.m8.as.b.greatTemple.h',
  };

  // Mission 6 shows its rock-cut tomb as a governor's tomb in his own district (the same rulings): the
  // name and what it does. Its history note is the common one, which tells of governors' tombs first.
  const M6_READ_AS: Readonly<Record<string, string>> = {
    'b.rockTomb': 'mission.m6.as.b.rockTomb',
    'b.rockTomb.d': 'mission.m6.as.b.rockTomb.d',
  };

  // The first potter's wheels known are of the later pyramid age. Missions 2 to 5 are older: the discovery, its
  // history note and the potter's work are the low turning stand there.
  const turningStand = (id: string): Readonly<Record<string, string>> => ({
    'disc.pottersWheel': `mission.${id}.as.disc.pottersWheel`,
    'disc.pottersWheel.h': `mission.${id}.as.disc.pottersWheel.h`,
    'life.doing.work.turn': `mission.${id}.as.life.doing.work.turn`,
  });

  /**
   * What each mission other than the first reads otherwise. In missions 2 and 3 also the note on bread and beer, and
   * in mission 2, before the first kings, those on the granary and the storehouse, and what is said of scribes.
   */
  const READ_AS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    m2: {
      ...turningStand('m2'),
      ...Object.fromEntries(NO_WRITING.map((key) => [key, `mission.m2.as.${key}`])),
      'b.bakery.h': 'mission.m2.as.b.bakery.h',
      'b.granary.h': 'mission.m2.as.b.granary.h',
      'b.storehouse.h': 'mission.m2.as.b.storehouse.h',
    },
    m3: { ...turningStand('m3'), 'b.bakery.h': 'mission.m3.as.b.bakery.h' },
    m4: turningStand('m4'),
    m5: turningStand('m5'),
    m6: M6_READ_AS,
    m8: M8_READ_AS,
  };

  it('the missions after the first read otherwise only what is named here', () => {
    for (const mission of CONTENT.missions) {
      if (mission.id === 'm1') continue;
      if (mission.id in READ_AS) expect(mission.readAs, mission.id).toEqual(READ_AS[mission.id]);
      else expect(mission.readAs, mission.id).toBeUndefined();
    }
  });

  // Which form belongs to which age: "When" under each building in docs/research/visual.
  it('every age shows the form of a building that belongs to it', () => {
    const form = (id: string, type: BuildingId): string =>
      CONTENT.missions.find((m) => m.id === id)?.drawAs?.[type] ?? type;
    const through = (type: BuildingId, ids: readonly string[]): string[] => ids.map((id) => form(id, type));
    // The headman: an oval court with four great posts, then a gate folded into niches, then a house with a porch.
    expect(through('townCentre', ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'])).toEqual([
      'townCentrePosts',
      'townCentreEarly',
      'townCentreEarly',
      'townCentreEarly',
      'townCentre',
      'townCentre',
      'townCentre',
    ]);
    // Posts, reeds and mats before the first dynasties are over; brick from the age of the pyramids on.
    expect(through('shrine', ['m2', 'm3', 'm4', 'm8'])).toEqual([
      'shrineEarly',
      'shrineEarly',
      'shrine',
      'shrine',
    ]);
    // No town had a temple of stone before the New Kingdom.
    expect(through('temple', ['m4', 'm5', 'm6', 'm7', 'm8'])).toEqual([
      'templeEarly',
      'templeEarly',
      'templeEarly',
      'templeEarly',
      'temple',
    ]);
    expect(through('cemetery', ['m2', 'm3', 'm5', 'm8'])).toEqual([
      'cemeteryEarly',
      'cemetery',
      'cemetery',
      'cemetery',
    ]);
    // Benches of brick before Giza, blocks of pale stone beside its pyramids.
    expect(through('mastaba', ['m3', 'm5'])).toEqual(['mastaba', 'mastabaStone']);
    // Pits and low bins of mud, a yard with small bins of brick, then the round granaries of the pyramid age.
    expect(through('granary', ['m1', 'm2', 'm3', 'm4', 'm8'])).toEqual([
      'storePit',
      'granaryEarly',
      'granaryRooms',
      'granary',
      'granary',
    ]);
    // No store of brick is known from before the first kings, and no vault over one from before the pyramid age.
    expect(through('storehouse', ['m2', 'm3', 'm4', 'm5', 'm8'])).toEqual([
      'storehousePits',
      'storehouseRooms',
      'storehouse',
      'storehouse',
      'storehouse',
    ]);
    // Before the pyramid age: great clay vats in the open over a slow fire, as dug up at Hierakonpolis and Abydos.
    expect(through('bakery', ['m2', 'm3', 'm4', 'm8'])).toEqual([
      'bakeryVats',
      'bakeryBank',
      'bakery',
      'bakery',
    ]);
    // Pots built by hand and fired in a low heap; the wheel and the tower kiln are sure from mission 6 on.
    expect(through('potter', ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'])).toEqual([
      'potterEarly',
      'potterEarly',
      'potterEarly',
      'potterEarly',
      'potter',
      'potter',
      'potter',
    ]);
    // The fire inside small lidded crucibles until the end of the Old Kingdom, then one low hearth on the ground.
    expect(through('coppersmith', ['m3', 'm4', 'm5', 'm6', 'm7'])).toEqual([
      'coppersmithEarly',
      'coppersmithEarly',
      'coppersmithEarly',
      'coppersmithEarly',
      'coppersmith',
    ]);
    // Every age is open at once in a valley for free building, and mission 8 is the age of the usual pictures.
    for (const mission of CONTENT.missions) {
      if (/^(free|dev|m8)/.test(mission.id)) expect(mission.drawAs, mission.id).toBeUndefined();
    }
  });

  it('draws a building only as something that has been photographed, on its own footprint', () => {
    for (const mission of CONTENT.missions) {
      const offered: string[] = [...mission.allowed.buildings, 'townCentre'];
      for (const [type, name] of Object.entries<string | undefined>(mission.drawAs ?? {})) {
        if (type.startsWith('good:')) continue;
        const at = `${mission.id}: ${type} as ${name}`;
        const own = PICTURES[type];
        const form = name === undefined ? undefined : PICTURES[name];
        expect(offered, at).toContain(type);
        expect(form, at).toBeDefined();
        expect([form?.w, form?.h], at).toEqual([own?.w, own?.h]);
        // What turns with the water, grows or is built in stages does so in every form.
        expect(form?.facings, at).toEqual(own?.facings);
        expect((form?.steps.length ?? 0) > 0, at).toBe((own?.steps.length ?? 0) > 0);
      }
    }
  });

  it("shows no potter's wheel where everyday pots were made without one, and the wheel in every later mission", () => {
    /** The beginning of Dynasty 5, c. 2490 BC. Until then the wheel is known for small pots made for a king alone. */
    const FIRST_WHEELS = 2490;
    const seen = { stand: 0, wheel: 0 };
    for (const mission of CONTENT.missions) {
      // A valley for free building holds every age at once.
      if (mission.hidden || mission.id.startsWith('free')) continue;
      if (![...mission.start.known, ...mission.allowed.discoveries].includes('pottersWheel')) continue;
      showTextOf(mission);
      const early = mission.yearBC > FIRST_WHEELS;
      expect(tr('disc.pottersWheel'), mission.id).toBe(early ? 'The turning stand' : "The potter's wheel");
      expect(tr('life.doing.work.turn'), mission.id).toMatch(early ? /on a low stand/ : /on the wheel/);
      const note = tr('disc.pottersWheel.h');
      expect(note, mission.id).toMatch(
        /The first signs found of a true wheel, which spins, are small pots made for a pyramid of Sneferu, the king before Khufu/,
      );
      if (early) expect(note, mission.id).toMatch(/turned slowly on a simple stand/);
      // In the mission of Khufu the wheel has just come, so the note says what was still made without it.
      expect(/Beer jars and bread moulds were still made by hand/.test(note), mission.id).toBe(
        mission.id === 'm5',
      );
      seen[early ? 'stand' : 'wheel']++;
    }
    expect(seen).toEqual({ stand: 4, wheel: 3 });
  });

  it('tells in missions 2 and 3 of the breweries of their own age, not of the bakeries of Giza', () => {
    expect(TEXT_EN['b.bakery.h']).toMatch(/Giza/);
    for (const id of ['m2', 'm3']) {
      showTextOf(missionOf(id));
      expect(tr('b.bakery.h'), id).toMatch(/^At Nekhen more than ten breweries/);
      expect(tr('b.bakery.h'), id).not.toMatch(/Giza|pyramid/i);
    }
  });

  it("shows the rock-cut tomb of mission 6 as a governor's tomb, and lists the note that tells of both", () => {
    const m6 = missionOf('m6');
    showTextOf(m6);
    expect(tr('b.rockTomb')).toBe("Governor's tomb");
    expect(tr('b.rockTomb.d')).toBe(
      "The governor's own tomb, cut into the cliff of his district. Build it on rock.",
    );
    expect(m6.historyCards).toContain('b.rockTomb.h');
    expect(tr('b.rockTomb.h')).toMatch(/^Governors of the late Old Kingdom/);
    showTextOf(null);
    expect(tr('b.rockTomb')).toBe('Rock-cut tomb');
  });

  it('names on no history card a note that the mission reads otherwise', () => {
    // The briefing shows the card before the mission is on screen: the common note would stand there.
    for (const mission of CONTENT.missions) {
      const lost = mission.historyCards.filter((key) => owns.call(mission.readAs ?? {}, key));
      expect(lost, mission.id).toEqual([]);
    }
    expect(missionOf('m8').historyCards).toContain('mission.m8.as.b.greatTemple.h');
  });

  it('leaves every text of the other missions as it was', () => {
    for (const mission of CONTENT.missions) {
      if (mission.id === 'm1') continue;
      showTextOf(mission);
      for (const key of Object.keys(TEXT_EN)) {
        const usual = READ_AS[mission.id]?.[key] ?? key;
        expect(tr(key), `${mission.id}: ${key}`).toBe(TEXT_EN[usual]);
      }
    }
  });

  it('shows the great temple of mission 8 as the temple of Amun, and never as hers', () => {
    for (const other of Object.values(M8_READ_AS)) {
      expect(has(other), other).toBe(true);
      expect(TEXT_EN[other], other).not.toMatch(/(her|Hatshepsut's) (great |terraced )?temple/i);
    }
    showTextOf(missionOf('m8'));
    expect(tr('b.greatTemple')).toBe('Temple of Amun');
    expect(tr('b.greatTemple.d')).toMatch(/Amun's temple at Ipet-sut/);
    expect(tr('b.greatTemple.h')).toMatch(/the game draws the temple as it later came to look/);
    expect(tr('b.obelisks')).toBe(TEXT_EN['b.obelisks']);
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
    for (const root of ['b.granary', 'b.fishery', 'b.townCentre']) {
      for (const form of ['', '.d', '.h']) expect(M1_READ_AS[`${root}${form}`], root + form).toBeDefined();
    }
    for (const form of ['', '.h']) expect(M1_READ_AS[`good.mudbrick${form}`]).toBeDefined();
  });

  it('draws a building only as a drawing the art has, and only a building the mission has', () => {
    // The town centre is offered by no mission: every settlement begins with one.
    const buildings: string[] = [...M1.allowed.buildings, 'townCentre'];
    const goods: string[] = goodsOf().map(goodDrawAsKey);
    for (const [key, name] of Object.entries<string | undefined>(M1.drawAs ?? {})) {
      if (key.startsWith('good:')) {
        expect(otherGoodDrawings(), key).toContain(name);
        expect(goods, key).toContain(key);
      } else {
        expect(otherDrawings(), key).toContain(name);
        expect(buildings, key).toContain(key);
      }
    }
    expect(M1.drawAs).toEqual({
      granary: 'storePit',
      fishery: 'fishingPlace',
      townCentre: 'meetingGround',
      reedCutter: 'reedBank',
      'good:mudbrick': 'driedMud',
    });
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

/** Every good a mission can hold, mission 1 if none is named: what it starts with, what its buildings make or cost, and grain. */
function goodsOf(mission: MissionDef = M1): GoodId[] {
  const goods = new Set<GoodId>(Object.keys(mission.start.stock) as GoodId[]);
  goods.add('grain');
  for (const id of mission.allowed.buildings) {
    const def = CONTENT.buildings[id];
    for (const good of Object.keys(def.cost) as GoodId[]) goods.add(good);
    for (const good of Object.keys(def.production?.outputs ?? {}) as GoodId[]) goods.add(good);
  }
  return [...goods];
}

/**
 * Nobody carries, lays or moulds bricks in mission 1 (tests/unit/life/handwork.test.ts). And nobody has a boat: what
 * people do on one, or while they wait for the ferry, is never said there, which tests/unit/life/boats.test.ts makes
 * sure of.
 */
const NOBODY_THERE =
  /^life\.(doing\.(carry\.(bricks|mortar)|work\.(lay|mould)|ashore|cross|dock|ferry|upriver|downriver|moor|fish)|line\.(crew|from|load))\b/;

/** The building, or the drawing of one, at which alone a sentence is said: `life.doing.work.<building>.<act>`. */
const saidAt = (key: string): string | undefined =>
  /^life\.doing\.\w+\.(\w+)\.\w+$/.exec(key)?.[1].replace(/Site$/, '');

/** Every text of a mission (the first, if none is named) that these tests can reach, as [where it is from, the words shown]. */
function textsOf(mission: MissionDef = M1): [string, string][] {
  const out: [string, string][] = [];
  const say = (key: string, args?: Record<string, string | number>): void => {
    out.push([key, tr(key, args)]);
  };
  const buildings: BuildingId[] = [...mission.allowed.buildings, 'townCentre'];
  for (const id of buildings) for (const form of ['', '.d', '.h']) say(`b.${id}${form}`);
  for (const good of goodsOf(mission)) for (const form of ['', '.h']) say(`good.${good}${form}`);
  for (const part of ['title', 'place', 'date', 'line', 'brief', 'known', 'unsure', 'changed', 'after']) {
    say(`${mission.text}.${part}`);
  }
  for (const step of mission.tutorial ?? []) for (const form of ['title', 'text']) say(`${step.id}.${form}`);
  const own = new Set(mission.cards.map((card) => card.id));
  for (const card of [...mission.cards, ...CONTENT.cards.filter((c) => !own.has(c.id))]) {
    if (card.chance === 0) continue;
    // A card that waits for a building the mission does not offer never turns up in it.
    if (card.needsBuilding && !mission.allowed.buildings.includes(card.needsBuilding)) continue;
    say(`card.${card.id}.title`);
    say(`card.${card.id}.text`);
    for (const option of card.options) say(option.key);
  }
  for (const key of mission.historyCards) if (has(key)) say(key);
  // What a game of the mission says at its start: goals, the build sheet, the stores.
  const { state, ctx } = newGame(CONTENT, mission.id, 'standard');
  for (const goal of goalViews(state, ctx)) say(goal.line.key, goal.line.args);
  for (const option of buildOptions(state, ctx)) {
    if (!option.available) continue;
    say(`b.${option.id}`);
    for (const cost of option.cost) say(`good.${cost.good}`);
  }
  for (const row of stockView(state, ctx).rows) say(`good.${row.good}`);
  // The card of a living being: what it is doing, what is particular about it, whose it is and where. The notes on
  // the kinds tell of all ages: they give the year.
  const places = buildings.map((id) => `life.place.${id}`);
  const shown: string[] = buildings.flatMap((id) => [id, mission.drawAs?.[id] ?? id]);
  for (const key of Object.keys(TEXT_EN)) {
    if (NOBODY_THERE.test(key)) continue;
    const at = saidAt(key);
    if (at && (at in CONTENT.buildings || at in PICTURES) && !shown.includes(at)) continue;
    if (/^life\.(doing|temper|age|house)\./.test(key)) say(key);
    if (/^life\.line\./.test(key)) for (const place of places) say(key, { place });
  }
  // Every alert, line of advice, log entry and panel text, whichever of them the mission meets.
  for (const key of Object.keys(TEXT_EN)) {
    if (/^(alert|line|log|panel|goal)\./.test(key)) say(key);
  }
  // The three texts the interface keeps in its own tables, as the mission would have them read.
  for (const key of Object.keys(mission.readAs ?? {})) say(key);
  return out;
}

describe('mission 1 on screen', () => {
  it('is checked against the later words, which the usual texts do carry', () => {
    // Without the mission the same list is full of them: the check below is not an empty one.
    const usual = textsOf().filter(([, text]) => LATER_WORDS.test(text));
    expect(usual.length).toBeGreaterThan(10);
  });

  it('never says granary, mud brick or wharf', () => {
    showTextOf(M1);
    const texts = textsOf();
    expect(texts.length).toBeGreaterThan(100);
    for (const [key, text] of texts) expect(text, key).not.toMatch(LATER_WORDS);
  });

  it('names nothing else of a later age, except to say that its own age had none', () => {
    const said = (text: string): string => text.replace(HAD_NONE, '').replace(THE_CLAY_BOAT, '');
    // The usual texts are full of such words, and the notes of the mission do deny some.
    expect(textsOf().filter(([, text]) => OUT_OF_AGE.test(said(text))).length).toBeGreaterThan(15);
    showTextOf(M1);
    const texts = textsOf();
    expect(texts.some(([, text]) => said(text) !== text)).toBe(true);
    for (const [key, text] of texts) expect(said(text), key).not.toMatch(OUT_OF_AGE);
    // The clay boat is spoken of in two places, and in both it is a model from Merimde.
    const spoken = new Set(texts.filter(([, text]) => THE_CLAY_BOAT.test(text)).map(([, text]) => text));
    expect(spoken.size).toBe(2);
    for (const text of spoken) expect(text).toMatch(/\bclay (model|boat)\b[^.]*\bMerimde\b/);
  });

  it.each(['m1', 'm2'])('speaks of no scribe before there was any writing: mission %s', (id) => {
    const mission = missionOf(id);
    expect(mission.allowed.buildings).not.toContain('scribes');
    const ofScribes = (): string[] =>
      textsOf(mission)
        .filter(([, text]) => /scribe/i.test(text))
        .map(([key]) => key);
    expect(ofScribes()).toEqual(expect.arrayContaining(['line.adviceScribes', 'panel.knowledge.over']));
    showTextOf(mission);
    expect(ofScribes()).toEqual([]);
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

  it('says in its notes what was dug up, and what is a guess or the rule of the game', () => {
    showTextOf(M1);
    expect(tr('b.granary.h')).toMatch(/Excavators counted 176/);
    expect(tr('b.fishery.h')).toMatch(/have been found at Merimde/);
    expect(tr('b.fishery.h')).toMatch(
      /No trap, weir or drying rack has: .*what the specialists think likely/,
    );
    expect(tr('b.house.h')).toMatch(/Only the feet of such huts are left.*a reasoned guess/);
    expect(tr('good.mudbrick.h')).toMatch(/Merimde.*the game's own rule/);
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

// ---------------------------------------------------------------- the meeting ground, the river, the buttons

/** The boats on the river of a mission, counted over two minutes of the clock after `days` of play. */
function boatsOn(missionId: string, days: number): { skiffs: number; all: number } {
  const s = session();
  s.start(missionId, 'standard');
  fastForward(s, days);
  const state = s.state();
  const ctx = s.ctx();
  if (!state || !ctx) throw new Error(`Mission ${missionId} did not start`);
  const actors = new Actors();
  const everywhere = { x0: 0, y0: 0, x1: state.map.w, y1: state.map.h };
  let skiffs = 0;
  let all = 0;
  for (let ms = 0; ms < 120_000; ms += 2_000) {
    const n = actors.collect(state, ctx, everywhere, ms, 1);
    for (let i = 0; i < n; i++) {
      if (actors.out[i]?.boat) all++;
      if (actors.out[i]?.boat === 'skiff') skiffs++;
    }
  }
  s.leave();
  return { skiffs, all };
}

describe('mission 1 on screen: the meeting ground, the river and the buttons', () => {
  it('shows the town centre as a meeting ground, under that name', () => {
    expect(tr('b.townCentre')).toBe(TEXT_EN['b.townCentre']);
    const s = session();
    s.start('m1', 'standard');
    expect(tr('b.townCentre')).toBe('Meeting ground');
    expect(tr('b.townCentre.d')).toBe(
      'The heart of the village: a small store, and food shared out to the homes within reach.',
    );
    expect(drawnAs('townCentre')).toBe('meetingGround');
    expect(iconDrawnAs('townCentre')).toBe('meetingGround');
    // The settlement does begin with one: the name is of something on the map.
    expect(s.state()?.buildings.some((b) => b.type === 'townCentre')).toBe(true);
    s.leave();
    expect(tr('b.townCentre')).toBe(TEXT_EN['b.townCentre']);
    expect(drawnAs('townCentre')).toBe('townCentre');
  });

  it('owns up in its note that no such place has been found', () => {
    showTextOf(M1);
    expect(tr('b.townCentre.h')).toMatch(/No meeting place has been found/);
    expect(tr('b.townCentre.h')).toMatch(/game's own device/);
    expect(tr('b.townCentre.h')).not.toMatch(/town|wall/i);
  });

  it('advises no storehouse where the stores are full: the mission offers none', () => {
    expect(M1.allowed.buildings).not.toContain('storehouse');
    showTextOf(M1);
    for (const key of [
      'panel.stores.noRoom.goods',
      'panel.stores.noRoom.bulk',
      'line.adviceNoRoom.goods',
      'line.adviceNoRoom.bulk',
    ]) {
      expect(TEXT_EN[key], key).toMatch(/storehouse/);
      expect(tr(key), key).not.toMatch(/storehouse|build/i);
      expect(tr(key), key).toMatch(/use what is in store/i);
    }
  });

  it('shows dried mud as a heap of lumps, and the stack of bricks again elsewhere', () => {
    expect(iconDrawnAs('mudbrick')).toBe('mudbrick');
    const s = session();
    s.start('m1', 'standard');
    expect(iconDrawnAs('mudbrick')).toBe('driedMud');
    s.start('m2', 'standard');
    expect(iconDrawnAs('mudbrick')).toBe('mudbrick');
    s.leave();
  });

  it('plans no boat on the river of mission 1, at the start or after thirty days', () => {
    expect(boatsOn('m1', 0)).toEqual({ skiffs: 0, all: 0 });
    expect(boatsOn('m1', 30)).toEqual({ skiffs: 0, all: 0 });
  });

  it('plans skiffs on the river of mission 2, whose people have boats', () => {
    expect(boatsOn('m2', 0).skiffs).toBeGreaterThan(0);
    expect(boatsOn('m2', 30).skiffs).toBeGreaterThan(0);
  });

  it('plans river traffic exactly where a mission offers a dock, a ferry or a wharf drawn as one', () => {
    for (const mission of CONTENT.missions) {
      const offers = (b: BuildingId): boolean => mission.allowed.buildings.includes(b);
      const wharf = offers('fishery') && mission.drawAs?.fishery === undefined;
      const boats = offers('dock') || offers('ferry') || wharf;
      expect(boatsOn(mission.id, 0).skiffs > 0, mission.id).toBe(boats);
    }
  });

  it('shows a reed hut on the Homes button, the home of this mission', () => {
    const { state, ctx } = newGame(CONTENT, 'm1', 'standard');
    const options = buildOptions(state, ctx);
    expect(pictureOf('housing', options)).toBe('house');
    // The usual picture of a home is the brick house of rank 2.
    expect(iconHomeRank()).toBe(2);
    expect(iconDrawnAs('house')).toBe('house');
    const s = session();
    s.start('m1', 'standard');
    expect(M1.allowed.maxHouseLevel).toBe(1);
    expect(iconHomeRank()).toBe(1);
    expect(iconDrawnAs('house')).toBe('house:rank1');
    s.start('m2', 'standard');
    expect(iconHomeRank()).toBe(2);
    expect(iconDrawnAs('house')).toBe('house');
    s.leave();
  });

  it('shows on every button of the build bar a building the mission offers, in every mission', () => {
    for (const mission of CONTENT.missions) {
      const { state, ctx } = newGame(CONTENT, mission.id, 'standard');
      const options = buildOptions(state, ctx);
      for (const category of categoriesOf(options)) {
        const picture = pictureOf(category, options);
        expect(mission.allowed.buildings, `${mission.id}: ${category}`).toContain(picture);
        expect(CONTENT.buildings[picture as BuildingId].category).toBe(category);
      }
    }
    // Mission 1: no brickyard stands for Materials, as it did while the picture was fixed.
    const { state, ctx } = newGame(CONTENT, 'm1', 'standard');
    expect(pictureOf('materials', buildOptions(state, ctx))).toBe('reedCutter');
    expect(pictureOf('storage', buildOptions(state, ctx))).toBeNull();
  });
});
