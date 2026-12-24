// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import type { SaveSlot } from '../../../src/app/contract';
import type { Native } from '../../../src/app/native';
import {
  createMemoryStore,
  createStorage,
  deviceStore,
  type KeyValue,
  RECORD_FORMAT,
  SAVE_SLOTS,
  saveInfo,
} from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';
import type { GameState } from '../../../src/core';
import { newGame, SAVE_VERSION, serialize, stepDay } from '../../../src/core';

const NOW = 1_800_000_000_000;
const key = (slot: SaveSlot) => `nile.save.${slot}`;

function someGame(days = 3): GameState {
  const game = newGame(CONTENT, 'dev', 'hard');
  for (let i = 0; i < days; i++) stepDay(game.state, game.ctx);
  game.state.fx.length = 0;
  return game.state;
}

/** A store with room for only so many characters, as a full phone has. */
function smallStore(room: number): KeyValue {
  const inner = createMemoryStore();
  return {
    ...inner,
    setItem: (k, value) => {
      if (value.length > room) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      inner.setItem(k, value);
    },
  };
}

/** A store that fails at everything, as some private modes do. */
const brokenStore: KeyValue = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
  removeItem: () => {
    throw new Error('denied');
  },
};

function fileNative(file: { name: string; text: string } | null, picked: string | null): Native {
  const stand = {
    exportFile: async (name: string, text: string) => {
      if (!file) return false;
      file.name = name;
      file.text = text;
      return true;
    },
    importFile: async () => picked,
  };
  return stand as unknown as Native;
}

describe('save slots', () => {
  it('writes a game, lists it and loads it back the same', () => {
    const storage = createStorage(createMemoryStore());
    const s = someGame();
    expect(storage.list()).toEqual([]);
    expect(storage.save('slot2', s, NOW)).toEqual({ ok: true, why: 'none', message: null });
    const info = {
      slot: 'slot2',
      missionId: 'dev',
      difficulty: 'hard',
      day: s.day,
      people: s.people,
      savedAt: NOW,
    };
    expect(storage.list()).toEqual([info]);
    expect(storage.info('slot2')).toEqual(info);
    expect(saveInfo('slot2', s, NOW)).toEqual(info);
    const loaded = storage.load('slot2', CONTENT);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(serialize(loaded.state)).toBe(serialize(s));
    expect(loaded.info).toEqual(info);
  });

  it('keeps the four places apart and lists the automatic one first', () => {
    const storage = createStorage(createMemoryStore());
    storage.save('slot3', someGame(1), NOW);
    storage.save('auto', someGame(2), NOW + 1);
    storage.save('slot1', someGame(5), NOW + 2);
    expect(storage.list().map((i) => i.slot)).toEqual(['auto', 'slot1', 'slot3']);
    expect(storage.slots().map((e) => e.problem)).toEqual(['none', 'none', 'empty', 'none']);
    expect(storage.slots().map((e) => e.slot)).toEqual([...SAVE_SLOTS]);
    expect(storage.info('slot1')?.day).toBe(someGame(5).day);
  });

  it('writes over an older save in the same place', () => {
    const storage = createStorage(createMemoryStore());
    storage.save('slot1', someGame(1), NOW);
    const later = someGame(9);
    storage.save('slot1', later, NOW + 5);
    expect(storage.list()).toHaveLength(1);
    expect(storage.info('slot1')).toMatchObject({ day: later.day, savedAt: NOW + 5 });
  });

  it('deletes a save', () => {
    const storage = createStorage(createMemoryStore());
    storage.save('slot1', someGame(), NOW);
    expect(storage.remove('slot1').ok).toBe(true);
    expect(storage.info('slot1')).toBeNull();
    expect(storage.load('slot1', CONTENT)).toEqual({ ok: false, why: 'empty', message: null });
    // Deleting what is not there is no fault.
    expect(storage.remove('slot1').ok).toBe(true);
  });

  it('survives what a day of play leaves in the state (effects are not saved)', () => {
    const storage = createStorage(createMemoryStore());
    const s = someGame();
    s.fx.push({ k: 'goal' });
    storage.save('auto', s, NOW);
    const loaded = storage.load('auto', CONTENT);
    expect(loaded.ok && loaded.state.fx).toEqual([]);
  });
});

describe('refusals', () => {
  function stored(change: (record: Record<string, unknown>) => unknown) {
    const store = createMemoryStore();
    const storage = createStorage(store);
    storage.save('slot1', someGame(), NOW);
    const record = JSON.parse(store.getItem(key('slot1')) as string);
    const changed = change(record);
    store.setItem(key('slot1'), typeof changed === 'string' ? changed : JSON.stringify(record));
    return storage;
  }

  it('refuses text that is not a record', () => {
    const storage = stored(() => '{"half a rec');
    expect(storage.load('slot1', CONTENT)).toEqual({ ok: false, why: 'damaged', message: null });
    expect(storage.info('slot1')).toBeNull();
    expect(storage.list()).toEqual([]);
    expect(storage.slots()[1]).toEqual({ slot: 'slot1', info: null, problem: 'damaged' });
  });

  const BROKEN_RECORDS: [string, (r: Record<string, unknown>) => void][] = [
    [
      'another app',
      (r) => {
        r.app = 'other';
      },
    ],
    [
      'no game',
      (r) => {
        delete r.game;
      },
    ],
    [
      'no info',
      (r) => {
        r.info = null;
      },
    ],
    [
      'a silly day',
      (r) => {
        (r.info as Record<string, unknown>).day = 'soon';
      },
    ],
    [
      'an unknown difficulty',
      (r) => {
        (r.info as Record<string, unknown>).difficulty = 'x';
      },
    ],
  ];

  it.each(BROKEN_RECORDS)('refuses a record with %s', (_, change) => {
    expect(stored(change).load('slot1', CONTENT)).toMatchObject({ ok: false, why: 'damaged' });
  });

  it('refuses a game cut short, with the sentence the game core gives', () => {
    const storage = stored((r) => {
      r.game = (r.game as string).slice(0, 2000);
    });
    const result = storage.load('slot1', CONTENT);
    expect(result).toMatchObject({ ok: false, why: 'damaged' });
    expect(result.message).toMatch(/^This is not a saved game/);
    // The list still shows it, so the player can see what was lost and delete it.
    expect(storage.info('slot1')).not.toBeNull();
  });

  it('refuses a game whose map is damaged', () => {
    const storage = stored((r) => {
      const game = JSON.parse(r.game as string);
      game.map.terrain = 'AAAA';
      r.game = JSON.stringify(game);
    });
    const result = storage.load('slot1', CONTENT);
    expect(result).toMatchObject({ ok: false, why: 'damaged' });
    expect(result.message).toMatch(/damaged/);
  });

  it('refuses a record written by a newer version of the app', () => {
    const storage = stored((r) => {
      r.format = RECORD_FORMAT + 1;
    });
    expect(storage.load('slot1', CONTENT)).toEqual({ ok: false, why: 'tooNew', message: null });
    expect(storage.slots()[1].problem).toBe('tooNew');
  });

  it('refuses a game saved by a newer version of the game, with its sentence', () => {
    const storage = stored((r) => {
      const game = JSON.parse(r.game as string);
      game.v = SAVE_VERSION + 1;
      r.game = JSON.stringify(game);
    });
    const result = storage.load('slot1', CONTENT);
    expect(result).toMatchObject({ ok: false, why: 'tooNew' });
    expect(result.message).toContain(`save format ${SAVE_VERSION + 1}`);
  });

  it('refuses a game of a mission this game does not have', () => {
    const storage = stored((r) => {
      const game = JSON.parse(r.game as string);
      game.missionId = 'atlantis';
      r.game = JSON.stringify(game);
    });
    const result = storage.load('slot1', CONTENT);
    expect(result).toMatchObject({ ok: false, why: 'damaged' });
    expect(result.message).toContain('atlantis');
  });

  it('says the device is full, and keeps the older save', () => {
    const store = smallStore(200_000);
    const storage = createStorage(store);
    expect(storage.save('slot1', someGame(1), NOW).ok).toBe(true);
    const size = (store.getItem(key('slot1')) as string).length;
    const tight = createStorage(smallStore(size - 10));
    expect(tight.save('slot1', someGame(1), NOW)).toEqual({ ok: false, why: 'full', message: null });
    expect(tight.writeJson('settings', { text: 'x'.repeat(size) })).toBe(false);
    // In the roomy store the first save is still there and still loads.
    expect(storage.load('slot1', CONTENT).ok).toBe(true);
  });

  it('refuses everything, without a crash, on a device that keeps nothing', () => {
    const storage = createStorage(null);
    expect(storage.available).toBe(false);
    expect(storage.save('auto', someGame(), NOW)).toEqual({ ok: false, why: 'unavailable', message: null });
    expect(storage.load('auto', CONTENT)).toEqual({ ok: false, why: 'unavailable', message: null });
    expect(storage.remove('auto').ok).toBe(false);
    expect(storage.list()).toEqual([]);
    expect(storage.slots().every((e) => e.problem === 'unavailable')).toBe(true);
    expect(storage.readJson('settings')).toBeNull();
    expect(storage.writeJson('settings', {})).toBe(false);
    expect(storage.exportText('auto')).toBeNull();
  });

  it('refuses everything, without a crash, when the store throws at each call', () => {
    const storage = createStorage(brokenStore);
    expect(storage.save('auto', someGame(), NOW).ok).toBe(false);
    expect(storage.load('auto', CONTENT).ok).toBe(false);
    expect(storage.remove('auto').ok).toBe(false);
    expect(storage.list()).toEqual([]);
    expect(storage.readJson('progress')).toBeNull();
    expect(storage.writeJson('progress', {})).toBe(false);
  });

  it('finds the device store or finds none, but never throws', () => {
    expect(() => deviceStore()).not.toThrow();
  });
});

describe('small values', () => {
  it('keeps settings and progress beside the saves', () => {
    const store = createMemoryStore();
    const storage = createStorage(store);
    expect(storage.readJson('settings')).toBeNull();
    expect(storage.writeJson('settings', { music: 0.2 })).toBe(true);
    expect(createStorage(store).readJson('settings')).toEqual({ music: 0.2 });
    expect(storage.list()).toEqual([]);
  });

  it('reads damaged text as nothing', () => {
    const store = createMemoryStore();
    store.setItem('nile.progress', '{{{');
    expect(createStorage(store).readJson('progress')).toBeNull();
  });
});

describe('files', () => {
  it('exports a slot as text that another device imports', () => {
    const storage = createStorage(createMemoryStore());
    const s = someGame(7);
    storage.save('slot1', s, NOW);
    const text = storage.exportText('slot1') as string;
    expect(JSON.parse(text)).toMatchObject({ app: 'nile', format: RECORD_FORMAT });

    const other = createStorage(createMemoryStore());
    expect(other.importText('slot3', text, CONTENT, NOW + 99).ok).toBe(true);
    // Filed under the slot it was imported into, with the date it was first saved.
    expect(other.info('slot3')).toEqual({ ...saveInfo('slot3', s, NOW) });
    const loaded = other.load('slot3', CONTENT);
    expect(loaded.ok && serialize(loaded.state)).toBe(serialize(s));
  });

  it('imports a bare game too, dated now', () => {
    const storage = createStorage(createMemoryStore());
    const s = someGame();
    expect(storage.importText('slot1', serialize(s), CONTENT, NOW).ok).toBe(true);
    expect(storage.info('slot1')).toEqual(saveInfo('slot1', s, NOW));
  });

  it('fills the list from the game itself, not from what the file claims', () => {
    const storage = createStorage(createMemoryStore());
    const s = someGame();
    storage.save('slot1', s, NOW);
    const record = JSON.parse(storage.exportText('slot1') as string);
    record.info.people = 99_999;
    record.info.missionId = 'made-up';
    expect(storage.importText('slot2', JSON.stringify(record), CONTENT, NOW).ok).toBe(true);
    expect(storage.info('slot2')).toMatchObject({ people: s.people, missionId: 'dev' });
  });

  it('refuses a file that is not a game and leaves the slot as it was', () => {
    const storage = createStorage(createMemoryStore());
    storage.save('slot1', someGame(2), NOW);
    const before = storage.exportText('slot1');
    const result = storage.importText('slot1', 'Dear diary', CONTENT, NOW);
    expect(result).toMatchObject({ ok: false, why: 'damaged' });
    expect(result.message).toMatch(/not a saved game/);
    expect(storage.importText('slot1', '{"app":"nile","format":99}', CONTENT, NOW).why).toBe('tooNew');
    expect(storage.exportText('slot1')).toBe(before);
  });

  it('hands the export to the bridge with a file name, and takes an import from it', async () => {
    const file = { name: '', text: '' };
    const source = createStorage(createMemoryStore(), fileNative(file, null));
    const s = someGame(4);
    source.save('slot1', s, NOW);
    expect(await source.exportSave('slot1')).toEqual({ ok: true, why: 'none', message: null });
    expect(file.name).toBe(`nile-dev-day${s.day}.json`);

    const target = createStorage(createMemoryStore(), fileNative(null, file.text));
    expect((await target.importSave('slot2', CONTENT, NOW)).ok).toBe(true);
    expect(target.info('slot2')?.day).toBe(s.day);
  });

  it('answers a closed file dialog, an empty slot and a missing bridge without fuss', async () => {
    const cancelling = createStorage(createMemoryStore(), fileNative(null, null));
    cancelling.save('slot1', someGame(), NOW);
    expect((await cancelling.exportSave('slot1')).why).toBe('cancelled');
    expect((await cancelling.importSave('slot1', CONTENT, NOW)).why).toBe('cancelled');
    expect((await cancelling.exportSave('slot2')).why).toBe('empty');
    const alone = createStorage(createMemoryStore());
    alone.save('slot1', someGame(), NOW);
    expect((await alone.exportSave('slot1')).why).toBe('unavailable');
    expect((await alone.importSave('slot1', CONTENT, NOW)).why).toBe('unavailable');
  });
});
