// SPDX-License-Identifier: GPL-3.0-or-later
//
// Work at the places of the pictures, in every mission and at every building: people have the movement for it, the
// tool and the load are there, and the card has a sentence that says what is being done. Nothing here is asked of the
// stand-ins: it is asked of the bodies, tools and pictures of the game.
import { describe, expect, it } from 'vitest';
import pictures from '../../../src/art/pictures.json';
import { CONTENT } from '../../../src/content';
import { TEXT as LIFE } from '../../../src/content/text/life.en';
import { BY_TURNS } from '../../../src/life/hands';
import { type Hand, handAt, handOutside, namesOfWork, suppliesFor } from '../../../src/life/handwork';
import { Ids } from '../../../src/life/ids';
import { type PictureList, pictureName } from '../../../src/render/pictures';
import { doingKey } from '../../../src/ui/game/being-words';

const LIST = pictures as unknown as PictureList;
const BEASTS = new Set(['ox', 'cow', 'calf', 'donkey', 'goat', 'sheep', 'goose', 'duck', 'pig', 'dog']);
const ids = new Ids();

/**
 * What those would be at who are drawn at a place but do not work there: judges and petitioners, the sick, a scribe's
 * customer, mourners, the elders at the town centre, women at the well. They do not come yet, so nobody reads these.
 */
const GUESTS = [
  'bow',
  'cemetery.offer',
  'court.stool',
  'court.talk',
  'draw',
  'eat',
  'lean',
  'physician.pound',
  'scribes.talk',
  'squat',
  'stool',
  'talk',
  'townCentre.squat',
  'townCentre.staff-still',
];

interface Asked {
  /** Under which names its words may stand: those of its drawing, its type or its building site. */
  readonly at: readonly string[];
  readonly hand: Hand;
  /** The picture that asks for it, and in which mission. */
  readonly from: string;
  /** False for a place in the picture that nobody takes: there are more of them than hands, and no turns. */
  readonly done: boolean;
}

/** Everything that a picture, a yard without figures or a building site asks of anybody in any mission. */
function asked(): Asked[] {
  const all: Asked[] = [];
  for (const mission of CONTENT.missions) {
    if (mission.id === 'dev') continue;
    const found = /^m(\d)$/.exec(mission.id);
    // A valley for free building is of the fifth age.
    const age = found ? Number(found[1]) : 5;
    // The town centre stands there from the start.
    for (const type of ['townCentre', ...mission.allowed.buildings] as const) {
      const name = pictureName(LIST, type, mission);
      const from = `${name} in ${mission.id}`;
      const { jobs } = CONTENT.buildings[type];
      const add = (hand: Hand, site: boolean, done = true): number =>
        all.push({ at: namesOfWork(type, name, site), hand, from, done });
      for (const look of Object.values(LIST[name]?.looks ?? {})) {
        const people = (look.folk ?? []).filter((p) => !BEASTS.has(p[5]));
        const grows = LIST[name].steps.length > 0;
        const every = grows || BY_TURNS.has(type);
        for (const woman of [false, true]) {
          if (jobs > 0 || grows)
            people.forEach(([, , , , act, , thing], k) => {
              add(handAt(type, act, thing ?? '', age, woman), false, every || k < jobs);
            });
          for (const [, , , , act, who, thing] of Object.values(look.folkSite ?? {}).flat())
            if (!BEASTS.has(who)) add(handAt(type, act, thing ?? '', age, woman), true);
        }
      }
      const outside = handOutside(type);
      if (outside) add(outside, false);
      for (const hand of suppliesFor(type, age)) add(hand, true);
    }
  }
  return all;
}

const ASKED = asked();

describe('work at the places of the pictures', () => {
  it('is something that people can do, with a tool or a load that there is', () => {
    expect(ASKED.length).toBeGreaterThan(2000);
    const missing = new Set<string>();
    for (const name of ['worker', 'woman', 'early-man', 'early-woman']) {
      const body = ids.bodyOf(name, 'stand');
      expect(body, name).not.toBeNull();
      if (!body) continue;
      for (const { hand, from } of ASKED) {
        if (!ids.able(name, hand.act)) missing.add(`${name}: ${hand.act} (${from})`);
        if (hand.tool && !ids.thingFor(hand.tool, body)) missing.add(`${name}: ${hand.tool} (${from})`);
        if (!hand.load) continue;
        if (!ids.thingFor(`${hand.load}-${hand.bears}`, body))
          missing.add(`${name}: ${hand.load}-${hand.bears} (${from})`);
        for (const act of [hand.bears, `${hand.bears}-still`])
          if (!ids.able(name, act)) missing.add(`${name}: ${act} (${from})`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('has a sentence of its own for every movement and every load, and no sentence that nobody could read', () => {
    const read = new Set(['life.doing.work', 'life.doing.work.going']);
    const without = new Set<string>();
    for (const { at, hand, from, done } of ASKED) {
      const says = (why: 'work' | 'carry', act: string): void => {
        const key = doingKey({ set: 'people', kind: 'worker', why, act, at });
        if (done) read.add(key);
        if (key === `life.doing.${why}`) without.add(`${why}: ${act} (${from})`);
      };
      if (hand.load) says('carry', hand.load);
      else says('work', hand.act);
    }
    expect([...without]).toEqual([]);
    const work = Object.keys(LIFE).filter((key) => /^life\.doing\.work\b/.test(key));
    const unread = work.filter((key) => !read.has(key)).map((key) => key.slice('life.doing.work.'.length));
    expect(unread.sort()).toEqual(GUESTS);
  });

  it('lets only women grind, carries and lays no bricks before there were any, and shows no jar on a head', () => {
    const wrong = new Set<string>();
    for (const { hand, from } of ASKED) {
      const early = / in m[12]$/.test(from);
      if (early && (hand.load === 'bricks' || hand.tool === 'brick')) wrong.add(`bricks: ${from}`);
      const mason = hand.load === 'mortar' || hand.act === 'lay' || hand.act === 'mould';
      if (mason && / in m1$/.test(from)) wrong.add(`a bricklayer: ${from}`);
      if (hand.load === 'jar' && hand.bears === 'head') wrong.add(`jar on the head: ${from}`);
      if (/ in m[1-6]$/.test(from) && hand.act === 'quern') wrong.add(`bench: ${from}`);
      if (/ in m[1-7]$/.test(from) && hand.act === 'loom') wrong.add(`upright loom: ${from}`);
    }
    for (let age = 1; age <= 8; age++)
      expect(handAt('bakery', 'grind', '', age, false).act, `a man in age ${age}`).toBe('pound');
    expect([...wrong]).toEqual([]);
  });

  it('brings bricks only to what is walled with them, and not to a hole, a grove, a market or a landing place', () => {
    const brick = ({ hand }: Asked): boolean =>
      ['bricks', 'mortar'].includes(hand.load) || hand.tool === 'brick' || hand.act === 'lay';
    const sites = new Map<string, boolean>();
    for (const a of ASKED) {
      const name = /^(\w+)Site$/.exec(a.at[0] ?? '')?.[1];
      if (name && !/ in m[12]$/.test(a.from)) sites.set(name, (sites.get(name) ?? false) || brick(a));
    }
    const without = [...sites].filter(([, bricks]) => !bricks).map(([name]) => name);
    expect(without.sort()).toEqual(
      [
        ...['brickyard', 'dateGrove', 'dock', 'ferry', 'fishery', 'garden', 'huntersCamp', 'market'],
        ...['nilometer', 'pasture', 'quarry', 'reedCutter', 'shaduf', 'well', 'woodcutter'],
        // Of stone.
        ...['greatTemple', 'obelisks', 'pyramid', 'rockTomb', 'stepPyramid', 'sunTemple'],
      ].sort(),
    );
  });
});
