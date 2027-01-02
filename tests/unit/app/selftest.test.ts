// SPDX-License-Identifier: GPL-3.0-or-later
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/app/contract';
import { runSelfTest } from '../../../src/app/selftest';
import { createSession } from '../../../src/app/session';
import { createMemoryStore, createStorage } from '../../../src/app/storage';
import { CONTENT } from '../../../src/content';

function testSession(store = createMemoryStore()) {
  const storage = createStorage(store);
  return createSession(CONTENT, {
    storage,
    settings: { get: () => DEFAULT_SETTINGS },
    progress: null,
    now: () => 1_800_000_000_000,
  });
}

describe('the self-test', () => {
  afterEach(() => vi.restoreAllMocks());

  it('plays two years, draws its frames and writes one PASS line', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
    let frames = 0;
    const session = testSession();
    const report = await runSelfTest(session, () => {
      frames += 1;
    });
    expect(report.reason).toBeUndefined();
    expect(report.pass).toBe(true);
    expect(report.days).toBe(730);
    expect(report.frames).toBe(24);
    expect(frames).toBe(24);
    expect(report.people).toBeGreaterThan(24);
    expect(report.ms).toBeLessThan(60_000);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^NILE_SELFTEST PASS \{.*\}$/);
    const json = JSON.parse(lines[0].slice('NILE_SELFTEST PASS '.length));
    expect(json).toEqual({ people: report.people, days: 730, frames: 24, ms: report.ms });
    // The game is left loaded and paused, so the app does not play on behind the result.
    expect(session.speed()).toBe(0);
    expect(session.state()?.day).toBeGreaterThan(730);
  });

  it('writes one FAIL line with the reason when the device keeps no saves', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
    const session = createSession(CONTENT, {
      storage: createStorage(null),
      settings: { get: () => DEFAULT_SETTINGS },
      progress: null,
      now: () => 0,
    });
    const report = await runSelfTest(session, () => {});
    expect(report.pass).toBe(false);
    expect(report.reason).toContain('could not be saved');
    expect(lines).toHaveLength(1);
    const json = JSON.parse(lines[0].slice('NILE_SELFTEST FAIL '.length));
    expect(lines[0].startsWith('NILE_SELFTEST FAIL ')).toBe(true);
    expect(json.reason).toBe(report.reason);
    expect(json.days).toBe(730);
  });

  it('begins when the new game is on the map, and gives its verdict when the loaded one is there whole', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
    const session = testSession();
    const asked = new Map<unknown, number>();
    let frames = 0;
    const report = await runSelfTest(
      session,
      () => {
        frames += 1;
      },
      () => {
        const game = session.state();
        const n = (asked.get(game) ?? 0) + 1;
        asked.set(game, n);
        // Of the new game a part is enough; it is asked for before the first day, the loaded one after the last.
        expect(frames).toBe(asked.size === 1 ? 0 : 24);
        expect(lines).toHaveLength(0);
        return n < 5 ? 'nothing' : n < 9 ? 'partly' : 'whole';
      },
    );
    expect([...asked.values()]).toEqual([5, 9]);
    expect(report.reason).toBeUndefined();
    expect(lines).toHaveLength(1);
  });

  it('fails when the map stays empty, at the start or after loading, and forgives pictures that are late', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const now = performance.now.bind(performance);
    const run = async (first: 'nothing' | 'partly', loaded: 'nothing' | 'partly') => {
      const session = testSession();
      let game: unknown = null;
      const waited = [0, 0];
      vi.spyOn(performance, 'now').mockImplementation(() => now() + waited[0] + waited[1]);
      const report = await runSelfTest(
        session,
        () => {},
        () => {
          game ??= session.state();
          const which = session.state() === game ? 0 : 1;
          waited[which] += 1500;
          return which === 0 ? first : loaded;
        },
      );
      return { reason: report.reason, days: report.days, waited };
    };
    const empty = await run('nothing', 'partly');
    expect(empty).toMatchObject({ reason: 'The map does not show the new game.', days: 0 });
    expect(empty.waited[0]).toBeGreaterThanOrEqual(60_000);
    expect(empty.waited[0]).toBeLessThan(65_000);
    const lost = await run('partly', 'nothing');
    expect(lost).toMatchObject({ reason: 'The map does not show the loaded game.', days: 730 });
    expect(lost.waited[1]).toBeGreaterThan(9000);
    expect(lost.waited[1]).toBeLessThan(15_000);
    expect((await run('partly', 'partly')).reason).toBeUndefined();
  });

  it('fails when the two years take too long, and does not count the wait for the first picture', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const now = performance.now.bind(performance);
    let ahead = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now() + ahead);
    let first = true;
    const report = await runSelfTest(
      testSession(),
      () => {
        ahead += 6000;
      },
      () => {
        if (first) ahead += 50_000;
        first = false;
        return 'whole';
      },
    );
    expect(report.days).toBe(210);
    expect(report.reason).toMatch(/^Too slow: 210 days took 4[2-4]\d{3} ms\.$/);
  });

  it('fails with the reason, and still writes its line, when drawing throws', async () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
    const report = await runSelfTest(testSession(), () => {
      throw new Error('The canvas is gone.');
    });
    expect(report.pass).toBe(false);
    expect(report.reason).toBe('The canvas is gone.');
    expect(report.days).toBe(30);
    expect(lines).toHaveLength(1);
    expect(lines[0].startsWith('NILE_SELFTEST FAIL ')).toBe(true);
  });
});
