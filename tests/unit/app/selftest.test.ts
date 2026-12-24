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
