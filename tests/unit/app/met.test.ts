// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { cleanMet, createMet, MET_NAME } from '../../../src/app/met';
import { createMemoryStore, createStorage } from '../../../src/app/storage';

describe('the kinds of beasts and birds that have been met', () => {
  it('are none on a new device', () => {
    const met = createMet(createStorage(createMemoryStore()));
    expect(met.has('cow')).toBe(false);
  });

  it('are kept after the app is closed, beside the settings and not in a saved game', () => {
    const store = createMemoryStore();
    const met = createMet(createStorage(store));
    expect(met.meet('cow')).toBe(true);
    expect(met.meet('pen-oryx')).toBe(true);
    expect(met.has('cow')).toBe(true);
    const reopened = createMet(createStorage(store));
    expect(['cow', 'pen-oryx', 'hippo'].filter(reopened.has)).toEqual(['cow', 'pen-oryx']);
    expect(createStorage(store).readJson(MET_NAME)).toEqual({ kinds: ['cow', 'pen-oryx'] });
  });

  it('are noted once each, and only a new one is told to those who listen', () => {
    let written = 0;
    let heard = 0;
    const met = createMet({
      readJson: () => null,
      writeJson: () => {
        written++;
        return true;
      },
    });
    const stop = met.subscribe(() => {
      heard++;
    });
    expect(met.meet('ibis')).toBe(true);
    expect(met.meet('ibis')).toBe(false);
    expect([written, heard]).toEqual([1, 1]);
    stop();
    met.meet('heron');
    expect([written, heard]).toEqual([2, 1]);
  });

  it('are remembered until the app is closed on a device that keeps nothing', () => {
    const met = createMet(createStorage(null));
    expect(met.meet('goat')).toBe(true);
    expect(met.has('goat')).toBe(true);
  });

  it('are cleaned of whatever else was kept there', () => {
    for (const raw of [null, undefined, 'cow', 7, [], ['cow'], {}, { kinds: 'cow' }])
      expect(cleanMet(raw)).toEqual([]);
    expect(cleanMet({ kinds: ['cow', 3, null, 'cow', 'Cow!', '', 'pen-ibex'], more: 1 })).toEqual([
      'cow',
      'pen-ibex',
    ]);
  });
});
