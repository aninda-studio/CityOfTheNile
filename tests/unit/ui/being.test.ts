// SPDX-License-Identifier: GPL-3.0-or-later
//
// The card of a person or a beast: whom a tap means, which of the sentences on what somebody does is chosen, and
// that a sentence stands long enough to be read.
import { describe, expect, it } from 'vitest';
import { Feature, type GameState } from '../../../src/core';
import { beingInWords, doingKey, inTurn, noteOn, STANDS_MS } from '../../../src/ui/game/being-words';
import { NEAR, nearnessAt } from '../../../src/ui/game/near';
import { t } from '../../../src/ui/game/text';

describe('whom a tap on the map means', () => {
  const map = {
    w: 4,
    h: 1,
    bld: new Uint16Array(4),
    crop: new Uint8Array(4),
    plan: new Uint8Array(4),
    feature: new Uint8Array(4),
  } as unknown as GameState['map'];

  it('asks for a tap close to the body where the place has much to tell itself', () => {
    map.bld[1] = 7;
    map.crop[2] = 1;
    map.feature[3] = Feature.Canal;
    expect([0, 1, 2, 3].map((x) => nearnessAt(map, x, 0))).toEqual([
      NEAR.wild,
      NEAR.building,
      NEAR.work,
      NEAR.work,
    ]);
    expect(NEAR.building).toBeLessThan(NEAR.work);
    expect(NEAR.work).toBeLessThan(NEAR.wild);
  });

  it('takes a road and trees for open ground, and a planned dike for work', () => {
    map.feature[0] = Feature.Road;
    expect(nearnessAt(map, 0, 0)).toBe(NEAR.wild);
    map.feature[0] = Feature.Trees;
    expect(nearnessAt(map, 0, 0)).toBe(NEAR.wild);
    map.plan[0] = Feature.Dike;
    expect(nearnessAt(map, 0, 0)).toBe(NEAR.work);
  });

  it('knows what to do beside the map', () => {
    expect(nearnessAt(map, -1, 0)).toBe(NEAR.wild);
    expect(nearnessAt(map, 0, 5)).toBe(NEAR.wild);
  });
});

describe('what somebody is doing, in words', () => {
  const key = (kind: string, why: Parameters<typeof doingKey>[0]['why'], act: string, set = 'beasts') =>
    doingKey({ kind, why, act, set } as Parameters<typeof doingKey>[0]);

  it('prefers the words for this kind in this movement, then those for the movement, then those for the kind', () => {
    expect(key('crocodile', 'sun', 'swim')).toBe('life.doing.sun.crocodile.swim');
    expect(key('crocodile', 'sun', 'gape')).toBe('life.doing.sun.gape');
    expect(key('crocodile', 'sun', 'lie')).toBe('life.doing.sun.crocodile');
    expect(key('goose', 'graze', 'going')).toBe('life.doing.graze.going');
    expect(key('goose', 'graze', 'graze')).toBe('life.doing.graze');
  });

  it('prefers the words for a kind to those for its group, and those to the words for all', () => {
    expect(key('ox', 'call', 'call')).toBe('life.doing.call.ox');
    expect(key('puppy', 'play', 'pounce')).toBe('life.doing.play.puppy.pounce');
    // A calf is one of the young before it is one of the cattle.
    expect(key('calf', 'graze', 'graze')).toBe('life.doing.graze.young');
    expect(key('cow', 'graze', 'graze')).toBe('life.doing.graze.cattle');
    expect(key('woman', 'eat', 'eat', 'people')).toBe('life.doing.eat.people');
  });

  it('says of a boat what a boat does, and never what a man on her does in a movement of the same name', () => {
    expect(key('worker', 'ferry', 'stand', 'people')).toBe('life.doing.ferry.stand');
    expect(key('boat', 'ferry', 'stand', 'boats')).toBe('life.doing.ferry.boats');
    expect(key('boat', 'ferry', 'going', 'boats')).toBe('life.doing.ferry.boats.going');
    expect(key('skiff', 'moor', 'stand', 'boats')).toBe('life.doing.moor');
    expect(key('ship', 'moor', 'moored', 'boats')).toBe('life.doing.moor.ships');
    expect(key('ship-m8', 'moor', 'hoist', 'boats')).toBe('life.doing.moor.boats.hoist');
    expect(key('ship-m8', 'dock', 'moored', 'boats')).toBe('life.doing.dock');
    expect(key('ship', 'downriver', 'going', 'boats')).toBe('life.doing.downriver.ships');
  });

  it('says what is done with her at the bank, and how it is with her there', () => {
    for (const state of ['going', 'off', 'night', 'low', 'lower', 'hoist'])
      expect(key('boat', 'moor', state, 'boats'), state).toBe(`life.doing.moor.boats.${state}`);
    // A ship is called one only where there is nothing else to tell.
    expect(key('ship', 'moor', 'night', 'boats')).toBe('life.doing.moor.boats.night');
    expect(key('boat', 'ferry', 'flood', 'boats')).toBe('life.doing.ferry.boats.flood');
    expect(key('boat', 'dock', 'low', 'boats')).toBe('life.doing.dock.boats.low');
    // Whoever sits still while the ferry is on her way does not wait for people.
    expect(key('worker', 'ferry', 'rest', 'people')).toBe('life.doing.ferry.rest');
    expect(key('worker', 'ferry', 'pole-still', 'people')).toBe('life.doing.ferry.pole-still');
    // Nor does whoever lets others pass first, or sits in the ferry before it has left.
    expect(key('boat', 'ferry', 'waits', 'boats')).toBe('life.doing.ferry.boats.waits');
    expect(key('worker', 'ferry', 'waits', 'people')).toBe('life.doing.ferry.waits');
    expect(key('woman', 'cross', 'waits', 'people')).toBe('life.doing.cross.waits');
    expect(key('ship', 'upriver', 'waits', 'boats')).toBe('life.doing.upriver.boats.waits');
    expect(key('boat-m8', 'upriver', 'waits', 'boats')).toBe('life.doing.upriver.boats.waits');
    expect(key('worker', 'upriver', 'waits', 'people')).toBe('life.doing.upriver.waits');
    // And of each of her crew what he does.
    expect(key('worker', 'moor', 'haul', 'people')).toBe('life.doing.moor.haul');
    expect(key('worker', 'moor', 'pole', 'people')).toBe('life.doing.moor.pole');
    expect(key('worker', 'moor', 'braces', 'people')).toBe('life.doing.moor.braces');
    expect(key('man', 'downriver', 'sound', 'people')).toBe('life.doing.downriver.sound');
    // Poles that are only held ready push nothing yet.
    expect(key('worker', 'moor', 'pole-still', 'people')).toBe('life.doing.moor.pole-still');
  });

  it('says of a ship at the dock which way her goods go, and so does each of those who carry them', () => {
    for (const state of ['unloads', 'loads']) {
      expect(key('ship', 'dock', state, 'boats')).toBe(`life.doing.dock.boats.${state}`);
      expect(key('worker', 'moor', state, 'people')).toBe(`life.doing.moor.${state}`);
    }
    expect(key('worker', 'moor', 'plank', 'people')).toBe('life.doing.moor.plank');
  });

  it('puts the lines of a card together, and what is known with its source', () => {
    const { title, doing, lines } = beingInWords({
      who: 1,
      set: 'beasts',
      kind: 'cow',
      title: { key: 'life.kind.cow' },
      lines: [
        { key: 'life.line.stall', args: { n: 'life.n.3', place: 'life.house.7' } },
        { key: 'life.age.old', args: { nth: 'life.nth.13' } },
      ],
      why: 'chew',
      act: 'chew',
    });
    expect(title).toBe('Cow');
    expect(doing).toBe(t('life.doing.chew'));
    expect(lines).toBe(
      'One of three kept at a house of seven. In its thirteenth year, which is old for one of these.',
    );
    expect(noteOn('cow')?.source).toMatch(/^Source: .*The Rock Tombs of Meir.*\.$/);
    expect(noteOn('man')).toBeUndefined();
  });

  it('lets a sentence stand long enough to be read', () => {
    const first = inTurn(null, 'Grazing.', 1000);
    expect(first).toEqual({ words: 'Grazing.', since: 1000 });
    // The same again changes nothing; another waits for its turn.
    expect(inTurn(first, 'Grazing.', 9000)).toBe(first);
    expect(inTurn(first, 'Alert.', 1000 + STANDS_MS - 1)).toBe(first);
    expect(inTurn(first, 'Alert.', 1000 + STANDS_MS)).toEqual({ words: 'Alert.', since: 1000 + STANDS_MS });
  });
});
