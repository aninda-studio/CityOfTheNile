// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the browser tests share: how a test gets a town to work on. No test may depend on which
// mission the campaign begins with, so a test that needs a town starts the development mission
// ("dev": a plain valley with everything allowed, hidden from players) by its id through the page's
// hook, which goes the same way as the briefing's Start button.
//
// GitHub's machines have no graphics chip, and the map drawn without one can take a second for each
// picture. So a test here never waits a fixed time for something to be over: it waits for the thing.
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** The mission the tests play: a fixture made for them, which no menu shows. */
export const TEST_MISSION = 'dev';

type Difficulty = 'gentle' | 'standard' | 'hard';

/** Opens the app with its hooks and waits for the title. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/?hooks=1');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
}

/** What the hook answers for a moment after the title has appeared, before the app is ready for it. */
const NOT_YET = 'The app is not on the page yet.';

/**
 * Starts a mission by its id on the page that is open and waits for the play screen. The hook
 * answers with the game's own sentence if the mission cannot be started; that fails the test.
 */
export async function startById(
  page: Page,
  missionId: string,
  difficulty: Difficulty = 'standard',
): Promise<void> {
  await openPlay(page, missionId, difficulty);
  // The veil goes when the pictures are there and the map has been drawn: then the town is in view.
  await expect(page.locator('.map-veil')).toHaveClass(/is-lifted/, { timeout: 60_000 });
}

/** The same, for a test of the time before the map is shown. */
export async function openPlay(
  page: Page,
  missionId: string,
  difficulty: Difficulty = 'standard',
): Promise<void> {
  let refusal: string | null = NOT_YET;
  const start = async () => {
    refusal = await page.evaluate(
      ([id, level]) =>
        (window as unknown as { __nileApp: { start(id: string, d: string): string | null } }).__nileApp.start(
          id,
          level,
        ),
      [missionId, difficulty] as const,
    );
    return refusal;
  };
  await expect.poll(start).not.toBe(NOT_YET);
  expect(refusal, `starting the mission "${missionId}"`).toBeNull();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
}

/** From a fresh page to the play screen of the development mission. */
export async function startDev(page: Page, difficulty: Difficulty = 'standard'): Promise<void> {
  await openApp(page);
  await startById(page, TEST_MISSION, difficulty);
}

/**
 * Opens one of the saved towns of tests/unit/life/towns (computer players built them) as a player goes on with the last
 * game, the guide already read, and waits until the map is shown.
 */
export async function openTown(page: Page, name: 'm1' | 'm5' | 'm8'): Promise<void> {
  const s = JSON.parse(readFileSync(`tests/unit/life/towns/${name}.json`, 'utf8'));
  s.tutorial = -1;
  const { missionId, difficulty, day } = s;
  const info = { slot: 'auto', missionId, difficulty, day, people: Math.floor(s.people), savedAt: 1 };
  const record = JSON.stringify({ app: 'nile', format: 1, info, game: JSON.stringify(s) });
  await page.addInitScript((game) => localStorage.setItem('nile.save.auto', game), record);
  await openApp(page);
  await page.locator('[data-act="continue"]').tap();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  await expect(page.locator('.map-veil')).toHaveClass(/is-lifted/, { timeout: 60_000 });
}

/** Waits until every sheet that slides in and everything that fades has come to rest. */
export async function atRest(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    // What has just been asked for is on the page after one frame, and moves from the next one on.
    await frame();
    await frame();
    // The ring of the guide beats for ever, so it is not waited for.
    const moving = () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity);
    for (let all = moving(); all.length > 0; all = moving()) {
      await Promise.all(all.map((a) => a.finished.catch(() => undefined)));
    }
  });
}

/**
 * Plays on at the fastest speed until so many days have passed, and stops the clock there. It is
 * stopped from within the page: a test that sees the day and then reaches for a button comes too late
 * on a slow machine, where the flood report has come up by then or the untended town has starved.
 */
export async function playOn(page: Page, days: number): Promise<void> {
  await page.locator('[data-speed="8"]').tap();
  await page.waitForFunction(
    ([n]) => {
      const { session } = (
        window as unknown as {
          __nileApp: {
            services: { session: { state(): { day: number }; setSpeed(speed: number): void } };
          };
        }
      ).__nileApp.services;
      const w = window as unknown as { __playUntil?: number };
      w.__playUntil ??= session.state().day + n;
      if (session.state().day < w.__playUntil) return false;
      session.setSpeed(0);
      delete w.__playUntil;
      return true;
    },
    [days] as const,
    { polling: 'raf', timeout: 60_000 },
  );
}

/** The sample missions `sampleMissions` puts into the page: three of a campaign and valleys for free building. */
export const SAMPLE_CAMPAIGN = ['sample-a', 'sample-b', 'sample-c'] as const;
export const SAMPLE_VALLEYS = ['free-one', 'free-two', 'free-three'] as const;

/**
 * Replaces the missions in the page with samples, so that a test of the menus does not depend on
 * which missions the game ships with: the development mission (hidden, as shipped), three campaign
 * missions and `valleys` valleys for free building, every one a copy of the development mission
 * under another id. The title is drawn again afterwards, since it was drawn before the change.
 */
export async function sampleMissions(page: Page, valleys = 3): Promise<void> {
  await page.evaluate(
    ([campaign, free]) => {
      interface Sample {
        id: string;
        order: number;
        hidden?: boolean;
      }
      const hooks = (
        window as unknown as { __nileApp: { services: { session: { content: { missions: Sample[] } } } } }
      ).__nileApp;
      const missions = hooks.services.session.content.missions;
      const dev = missions.find((m) => m.id === 'dev');
      if (!dev) throw new Error('the development mission is missing from the content');
      const copy = (id: string, order: number): Sample => ({ ...dev, id, order, hidden: false });
      missions.splice(
        0,
        missions.length,
        dev,
        ...campaign.map((id, i) => copy(id, i + 1)),
        ...free.map((id, i) => copy(id, 101 + i)),
      );
    },
    [SAMPLE_CAMPAIGN, SAMPLE_VALLEYS.slice(0, valleys)] as const,
  );
  await page.locator('[data-screen="title"] [data-act="about"]').tap();
  await page.locator('[data-screen="about"] [data-act="back"]').tap();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
}
