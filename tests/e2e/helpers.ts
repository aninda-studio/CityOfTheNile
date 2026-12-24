// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the browser tests share: how a test gets a town to work on. No test may depend on which
// mission the campaign begins with, so a test that needs a town starts the development mission
// ("dev": a plain valley with everything allowed, hidden from players) by its id through the page's
// hook, which goes the same way as the briefing's Start button.
import { expect, type Page } from '@playwright/test';

/** The mission the tests play: a fixture made for them, which no menu shows. */
export const TEST_MISSION = 'dev';

type Difficulty = 'gentle' | 'standard' | 'hard';

/** Opens the app with its hooks and waits for the title. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/?hooks=1');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
}

/**
 * Starts a mission by its id on the page that is open and waits for the play screen. The hook
 * answers with the game's own sentence if the mission cannot be started; that fails the test.
 */
export async function startById(
  page: Page,
  missionId: string,
  difficulty: Difficulty = 'standard',
): Promise<void> {
  const refusal = await page.evaluate(
    ([id, level]) =>
      (window as unknown as { __nileApp: { start(id: string, d: string): string | null } }).__nileApp.start(
        id,
        level,
      ),
    [missionId, difficulty] as const,
  );
  expect(refusal, `starting the mission "${missionId}"`).toBeNull();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  // The map has drawn and the town is in view once a frame or two have passed.
  await page.waitForTimeout(400);
}

/** From a fresh page to the play screen of the development mission. */
export async function startDev(page: Page, difficulty: Difficulty = 'standard'): Promise<void> {
  await openApp(page);
  await startById(page, TEST_MISSION, difficulty);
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
