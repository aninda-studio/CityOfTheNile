// SPDX-License-Identifier: GPL-3.0-or-later
//
// The menus and the flow of a mission, driven by touch: from the title through the missions and the
// briefing into play and back; a save made, shown and loaded; the settings kept over a reload; the
// history card from both places it is offered; the end of a mission, won and lost; the guide's card;
// and a measure of every control of the menus (none smaller than 48 by 48 CSS pixels).
//
// The page is opened with `?hooks=1`, which hangs the session on `window.__nileApp` (src/main.tsx).
// The tests use it to read the game, to end a mission without playing it through, and to give a
// mission a guide. Everything else is done with a finger.
//
// The tests name no mission: they take the first one the missions screen offers, so they hold when
// the campaign is written.
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  atRest,
  playOn,
  SAMPLE_CAMPAIGN,
  SAMPLE_VALLEYS,
  sampleMissions,
  startById,
  TEST_MISSION,
} from './helpers';

interface Goal {
  done: boolean;
  count: number;
}

interface Game {
  day: number;
  people: number;
  outcome: string;
  difficulty: string;
  missionId: string;
  goals: Goal[];
}

interface Step {
  id: string;
  done: { k: 'tap' };
  point?: string;
}

// The parts of the app the tests ask questions of, as the page sees them.
interface HooksWindow {
  __nileApp: {
    services: {
      session: {
        state(): Game | null;
        speed(): number;
        setSpeed(speed: number): void;
        content: { missions: { id: string; tutorial?: Step[] }[] };
      };
    };
  };
  __nile: { onBack(): boolean };
}

const SMALL = { width: 360, height: 740 };
const SIDEWAYS = { width: 915, height: 412 };

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});

test.afterEach(() => {
  expect(errors, 'errors the page reported').toEqual([]);
});

const screen = (page: Page, name: string): Locator => page.locator(`[data-screen="${name}"]`);
const sheet = (page: Page, name: string): Locator => page.locator(`[data-sheet="${name}"]`);

const game = (page: Page): Promise<Game | null> =>
  page.evaluate(() => {
    const s = (window as unknown as HooksWindow).__nileApp.services.session.state();
    return s
      ? {
          day: s.day,
          people: s.people,
          outcome: s.outcome,
          difficulty: s.difficulty,
          missionId: s.missionId,
          goals: s.goals.map((g) => ({ done: g.done, count: g.count })),
        }
      : null;
  });

const day = async (page: Page): Promise<number> => (await game(page))?.day ?? -1;

const back = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as HooksWindow).__nile.onBack());

/**
 * The title, with sample missions in the page (see helpers.ts): what the menus show is then the
 * same whatever missions the game ships with. `valleys` is how many valleys free building has.
 */
async function openTitle(page: Page, valleys = 3): Promise<void> {
  await page.goto('/?hooks=1');
  await expect(screen(page, 'title')).toBeVisible();
  await sampleMissions(page, valleys);
}

/** From the title to the briefing of the first sample mission that is open. */
async function toBriefing(page: Page): Promise<void> {
  await screen(page, 'title').locator('[data-act="missions"]').tap();
  const missions = screen(page, 'missions');
  await expect(missions).toBeVisible();
  await missions.locator('[data-mission]:not([data-state="locked"])').first().tap();
  await expect(screen(page, 'briefing')).toBeVisible();
}

/** A town to work on: the development mission, started by its id. */
const toPlay = (page: Page): Promise<void> => startById(page, TEST_MISSION);

async function openPause(page: Page): Promise<Locator> {
  await page.locator('[data-point="menu"]').tap();
  const pause = sheet(page, 'pause');
  await expect(pause).toBeVisible();
  return pause;
}

/** Ends the mission in play at the next day: every goal reached, or every goal out of reach. */
async function endMission(page: Page, won: boolean): Promise<void> {
  await page.evaluate((win) => {
    const { session } = (window as unknown as HooksWindow).__nileApp.services;
    const s = session.state();
    if (!s) throw new Error('no game is in play');
    for (const goal of s.goals) {
      if (win) goal.done = true;
      // The core's mark for a goal that can no longer be reached.
      else goal.count = -1;
    }
    session.setSpeed(8);
  }, won);
  await expect(screen(page, 'end')).toBeVisible();
}

test('the title sets the whole name in one size and one style', async ({ page }) => {
  await page.setViewportSize(SMALL);
  await openTitle(page);
  const lines = screen(page, 'title').locator('h1 .m-name-line');
  await expect(lines).toHaveText(['Civilization', 'of the Nile']);
  const looks = await lines.evaluateAll((parts) =>
    parts.map((part) => {
      const style = getComputedStyle(part);
      return [
        style.fontSize,
        style.fontWeight,
        style.fontVariant,
        style.letterSpacing,
        style.textTransform,
        style.color,
      ].join(' ');
    }),
  );
  expect(new Set(looks).size, looks.join(' | ')).toBe(1);
  // Two balanced lines: neither is much wider than the other.
  const widths = await lines.evaluateAll((parts) =>
    parts.map((part) => {
      const range = document.createRange();
      range.selectNodeContents(part);
      return range.getBoundingClientRect().width;
    }),
  );
  expect(Math.min(...widths) / Math.max(...widths)).toBeGreaterThan(0.8);
});

test('from the title through the missions and the briefing into play, and back out', async ({ page }) => {
  await openTitle(page);
  const title = screen(page, 'title');
  await expect(title.getByRole('heading', { level: 1 })).toHaveAccessibleName('Civilization of the Nile');
  // Nothing has been played yet, so there is nothing to continue.
  await expect(title.locator('[data-act="continue"]')).toHaveCount(0);
  for (const act of ['missions', 'free', 'settings', 'about']) {
    await expect(title.locator(`[data-act="${act}"]`)).toBeVisible();
  }

  await title.locator('[data-act="missions"]').tap();
  const missions = screen(page, 'missions');
  await expect(missions).toBeVisible();
  const cards = missions.locator('[data-mission]');
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) {
    await expect(card).toHaveAttribute('data-state', /^(open|won|locked)$/);
    // A locked mission cannot be started, and says what opens it.
    if ((await card.getAttribute('data-state')) === 'locked') await expect(card).toBeDisabled();
  }

  // The difficulty: three choices, one line for the one chosen.
  const note = missions.locator('.m-diff .m-note');
  const standard = await note.innerText();
  await missions.locator('[data-difficulty="hard"]').tap();
  await expect(missions.locator('[data-difficulty="hard"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(missions.locator('[data-difficulty="standard"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(note).not.toHaveText(standard);

  await cards.and(page.locator(':not([data-state="locked"])')).first().tap();
  const briefing = screen(page, 'briefing');
  await expect(briefing).toBeVisible();
  await expect(briefing.locator('.m-goals li').first()).toBeVisible();

  // The arrow goes back to the missions, and so does the phone's back button.
  await briefing.locator('[data-act="back"]').tap();
  await expect(missions).toBeVisible();
  await cards.and(page.locator(':not([data-state="locked"])')).first().tap();
  await expect(briefing).toBeVisible();
  expect(await back(page)).toBe(true);
  await expect(missions).toBeVisible();
  await cards.and(page.locator(':not([data-state="locked"])')).first().tap();

  await briefing.locator('[data-act="start"]').tap();
  const play = screen(page, 'play');
  await expect(play).toBeVisible();
  const started = await game(page);
  expect(started?.outcome).toBe('playing');
  expect(started?.difficulty).toBe('hard');
  expect(started?.missionId).toBe(SAMPLE_CAMPAIGN[0]);

  // Leaving asks first, and says that the game is saved.
  const pause = await openPause(page);
  await pause.locator('[data-act="leave"]').tap();
  const stay = page.locator('[data-act="stay"]');
  await expect(stay).toBeVisible();
  await expect(sheet(page, 'pause')).toContainText('saved');
  await expect(play).toBeVisible();
  await stay.tap();
  await expect(sheet(page, 'pause').locator('[data-act="resume"]')).toBeVisible();
  const left = await day(page);
  await sheet(page, 'pause').locator('[data-act="leave"]').tap();
  await page.locator('[data-act="leave-sure"]').tap();
  await expect(title).toBeVisible();
  await expect(play).toHaveCount(0);
  expect(await game(page)).toBeNull();

  // The game that was left is there to continue, on the title and after the app is opened again.
  await expect(title.locator('[data-act="continue"]')).toBeVisible();
  await page.reload();
  // The page is new, so its missions are the game's own again: the samples are put back.
  await sampleMissions(page);
  await title.locator('[data-act="continue"]').tap();
  await expect(play).toBeVisible();
  const resumed = await game(page);
  expect(resumed?.difficulty).toBe('hard');
  expect(resumed?.day).toBeGreaterThanOrEqual(left);
  expect(resumed?.day).toBeLessThan(left + 5);
});

test('free building offers its valleys as a choice of size and remembers the last choice', async ({
  page,
}) => {
  await openTitle(page);
  const title = screen(page, 'title');
  const briefing = screen(page, 'briefing');
  await title.locator('[data-act="free"]').tap();
  await expect(briefing).toBeVisible();
  // Three valleys: three sizes to choose from, the first chosen, beside the difficulty.
  const sizes = briefing.locator('[data-size]');
  await expect(sizes).toHaveCount(SAMPLE_VALLEYS.length);
  await expect(briefing.locator(`[data-size="${SAMPLE_VALLEYS[0]}"]`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await briefing.locator(`[data-size="${SAMPLE_VALLEYS[1]}"]`).tap();
  await expect(briefing.locator(`[data-size="${SAMPLE_VALLEYS[1]}"]`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await briefing.locator('[data-difficulty="gentle"]').tap();
  await briefing.locator('[data-act="start"]').tap();
  await expect(screen(page, 'play')).toBeVisible();
  const started = await game(page);
  expect(started?.missionId).toBe(SAMPLE_VALLEYS[1]);
  expect(started?.difficulty).toBe('gentle');

  // The next time, the valley and the difficulty chosen last are chosen already; and the missions
  // screen leads to the same briefing.
  const pause = await openPause(page);
  await pause.locator('[data-act="leave"]').tap();
  await page.locator('[data-act="leave-sure"]').tap();
  await title.locator('[data-act="missions"]').tap();
  const missions = screen(page, 'missions');
  // The valleys are not cards of the campaign, and neither is the hidden development mission.
  await expect(missions.locator('[data-mission]')).toHaveCount(SAMPLE_CAMPAIGN.length);
  await missions.locator('[data-act="free"]').tap();
  await expect(briefing.locator(`[data-size="${SAMPLE_VALLEYS[1]}"]`)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(briefing.locator('[data-difficulty="gentle"]')).toHaveAttribute('aria-pressed', 'true');
});

test('free building with one valley has no choice of size, and without a valley it is not offered', async ({
  page,
}) => {
  await openTitle(page, 1);
  const title = screen(page, 'title');
  await title.locator('[data-act="free"]').tap();
  const briefing = screen(page, 'briefing');
  await expect(briefing.locator('[data-difficulty]')).toHaveCount(3);
  await expect(briefing.locator('[data-size]')).toHaveCount(0);
  await briefing.locator('[data-act="start"]').tap();
  await expect(screen(page, 'play')).toBeVisible();
  expect((await game(page))?.missionId).toBe(SAMPLE_VALLEYS[0]);

  await openTitle(page, 0);
  await expect(title.locator('[data-act="missions"]')).toBeVisible();
  await expect(title.locator('[data-act="free"]')).toHaveCount(0);
  await title.locator('[data-act="missions"]').tap();
  await expect(screen(page, 'missions').locator('[data-mission]')).toHaveCount(SAMPLE_CAMPAIGN.length);
  await expect(screen(page, 'missions').locator('[data-act="free"]')).toHaveCount(0);
});

test('the title shows a valley that drifts, and stands still when motion is reduced', async ({ page }) => {
  // What the player sees of the valley, as a short mark of its picture. The valley lies on two canvases, and
  // the lower one belongs to the graphics chip: a page cannot read that one back once it is on the screen.
  // So both are judged together, from a photograph of the page with the plaque and the buttons unseen.
  const picture = async () => {
    const shot = await page.screenshot({ style: '.m-title-layout { visibility: hidden !important; }' });
    return page.evaluate(async (png) => {
      const canvases = [...document.querySelectorAll<HTMLCanvasElement>('[data-screen="title"] canvas')];
      const bytes = Uint8Array.from(atob(png), (letter) => letter.charCodeAt(0));
      const photo = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const c = new OffscreenCanvas(photo.width, photo.height).getContext('2d');
      if (canvases.length === 0 || !c) return null;
      c.drawImage(photo, 0, 0);
      const { data } = c.getImageData(0, 0, photo.width, photo.height);
      let sum = 0;
      const seen = new Set<number>();
      for (let i = 0; i < data.length; i += 4 * 97) {
        const colour = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        sum = (sum * 31 + colour) >>> 0;
        seen.add(colour);
      }
      return { sum, colours: seen.size, width: Math.min(...canvases.map((canvas) => canvas.width)) };
    }, shot.toString('base64'));
  };

  /** The valley lies under a veil until its pictures are there; on a slow machine that takes some seconds. */
  const unveiled = () =>
    expect(page.locator('[data-screen="title"] .map-veil')).toHaveClass(/is-lifted/, { timeout: 20_000 });

  await openTitle(page);
  await unveiled();
  const first = await picture();
  expect(first, 'the canvases of the valley').not.toBeNull();
  expect(first?.width).toBeGreaterThan(300);
  // A drawn valley, not a flat ground: water, soil, fields and houses have many colours.
  expect(first?.colours).toBeGreaterThan(12);
  await expect.poll(async () => (await picture())?.sum, { timeout: 10_000 }).not.toBe(first?.sum);

  // With reduced motion the same valley is drawn until all its pictures are there, and then left alone.
  await screen(page, 'title').locator('[data-act="settings"]').tap();
  await screen(page, 'settings').locator('[data-setting="reducedMotion"]').tap();
  await screen(page, 'settings').locator('[data-act="back"]').tap();
  await expect(screen(page, 'title')).toBeVisible();
  await unveiled();
  let still = await picture();
  const rests = async () => {
    const before = still;
    await page.waitForTimeout(1000);
    still = await picture();
    return still?.sum === before?.sum;
  };
  await expect.poll(rests, { timeout: 30_000 }).toBe(true);
  expect(still?.colours).toBeGreaterThan(12);
  await page.waitForTimeout(4000);
  expect((await picture())?.sum).toBe(still?.sum);
});

test('a game is saved in a place, shown there with its details, and loaded again', async ({ page }) => {
  await openTitle(page);
  await toPlay(page);
  let pause = await openPause(page);
  const saved = await game(page);
  if (!saved) throw new Error('no game is in play');

  await pause.locator('[data-act="save"]').tap();
  const save = sheet(page, 'save');
  await expect(save).toBeVisible();
  // Three places for the player; the automatic save is the game's own.
  await expect(save.locator('[data-slot]')).toHaveCount(3);
  const place = save.locator('[data-slot="slot1"]');
  await expect(place).toContainText('Empty');
  await place.tap();
  await expect(save.locator('[data-said="good"]')).toBeVisible();
  // The place now says which game it holds: the date in the game, the people, and when it was saved.
  await expect(place.locator('[data-slot-detail="game"]')).toContainText('Year 1');
  await expect(place.locator('[data-slot-detail="game"]')).toContainText(`${saved.people} people`);
  await expect(place.locator('[data-slot-detail="saved"]')).toContainText(String(new Date().getFullYear()));

  // Saving over a game asks first, and can be called off.
  await place.tap();
  await expect(save.locator('[data-act="save-sure"]')).toBeVisible();
  await save.locator('[data-act="ask-cancel"]').tap();
  await expect(save.locator('[data-act="save-sure"]')).toHaveCount(0);

  // Play on for a while.
  await save.locator('.sheet-close').tap();
  await sheet(page, 'pause').locator('[data-act="resume"]').tap();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await playOn(page, 13);
  expect(await day(page)).toBeGreaterThan(saved.day + 12);

  // Then go back to the saved game.
  pause = await openPause(page);
  await pause.locator('[data-act="load"]').tap();
  const load = sheet(page, 'load');
  await expect(load).toBeVisible();
  // There is nothing to load from an empty place.
  await expect(load.locator('[data-slot="slot2"]')).toBeDisabled();
  await expect(load.locator('[data-slot="slot1"] [data-slot-detail="game"]')).toContainText(
    `${saved.people} people`,
  );
  await load.locator('[data-slot="slot1"]').tap();
  await load.locator('[data-act="load-sure"]').tap();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect(screen(page, 'play')).toBeVisible();
  const now = await day(page);
  expect(now).toBeGreaterThanOrEqual(saved.day);
  expect(now).toBeLessThan(saved.day + 6);
});

test('a game is saved to a file and loaded from it, and a file that is no game says why', async ({
  page,
}, testInfo) => {
  await openTitle(page);
  await toPlay(page);
  const saved = await game(page);
  if (!saved) throw new Error('no game is in play');
  let pause = await openPause(page);
  await pause.locator('[data-act="save"]').tap();
  const save = sheet(page, 'save');

  // In a browser the file comes as a download.
  const coming = page.waitForEvent('download');
  await save.locator('[data-act="save-file"]').tap();
  const download = await coming;
  expect(download.suggestedFilename()).toMatch(/^nile-.+\.json$/);
  await expect(save.locator('[data-said="good"]')).toBeVisible();
  const file = testInfo.outputPath('saved-game.json');
  await download.saveAs(file);

  // Play on, then come back to the game in the file.
  await save.locator('.sheet-close').tap();
  await sheet(page, 'pause').locator('[data-act="resume"]').tap();
  await playOn(page, 13);
  expect(await day(page)).toBeGreaterThan(saved.day + 12);
  pause = await openPause(page);
  await pause.locator('[data-act="load"]').tap();
  const load = sheet(page, 'load');

  // A file that holds no game is refused with a reason, and the game in play goes on.
  let choosing = page.waitForEvent('filechooser');
  await load.locator('[data-act="load-file"]').tap();
  await (await choosing).setFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"this is not": a saved game'),
  });
  await expect(load.locator('[data-said="bad"]')).toBeVisible();
  await expect(load.locator('[data-said="bad"]')).not.toBeEmpty();
  expect(await day(page)).toBeGreaterThan(saved.day + 12);

  choosing = page.waitForEvent('filechooser');
  await load.locator('[data-act="load-file"]').tap();
  await (await choosing).setFiles(file);
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect(screen(page, 'play')).toBeVisible();
  const now = await day(page);
  expect(now).toBeGreaterThanOrEqual(saved.day);
  expect(now).toBeLessThan(saved.day + 6);
});

test('a save that cannot be read says why, in the place where it was asked for', async ({ page }) => {
  await openTitle(page);
  await toPlay(page);
  let pause = await openPause(page);
  await pause.locator('[data-act="save"]').tap();
  await sheet(page, 'save').locator('[data-slot="slot2"]').tap();
  await expect(sheet(page, 'save').locator('[data-said="good"]')).toBeVisible();
  await sheet(page, 'save').locator('.sheet-close').tap();
  await sheet(page, 'pause').locator('[data-act="resume"]').tap();

  // The saved game is spoilt behind the game's back.
  const spoilt = await page.evaluate(() => {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.endsWith('slot2')) {
        localStorage.setItem(key, '{"this is not": a saved game');
        count++;
      }
    }
    return count;
  });
  expect(spoilt).toBe(1);

  pause = await openPause(page);
  await pause.locator('[data-act="load"]').tap();
  const place = sheet(page, 'load').locator('[data-slot="slot2"]');
  await expect(place).toBeDisabled();
  await expect(place).toContainText('cannot be read');
  // And the place can be used again: saving over it works.
  await sheet(page, 'load').locator('.sheet-close').tap();
  await sheet(page, 'pause').locator('[data-act="save"]').tap();
  await sheet(page, 'save').locator('[data-slot="slot2"]').tap();
  await expect(sheet(page, 'save').locator('[data-said="good"]')).toBeVisible();
  await expect(sheet(page, 'save').locator('[data-slot="slot2"] [data-slot-detail="game"]')).toBeVisible();
});

test('settings take effect at once and are kept over a reload; large text makes the writing larger', async ({
  page,
}) => {
  await openTitle(page);
  await screen(page, 'title').locator('[data-act="settings"]').tap();
  const settings = screen(page, 'settings');
  await expect(settings).toBeVisible();
  // Seven settings, each with its name and a line saying what it does.
  const rows = settings.locator('[data-setting]');
  await expect(rows).toHaveCount(7);
  for (const row of await rows.all()) {
    await expect(row.locator('.row-name')).not.toBeEmpty();
    await expect(row.locator('.row-for')).not.toBeEmpty();
  }

  const sizeOf = (selector: string) =>
    page.evaluate((sel) => {
      const el = document.querySelector(sel);
      return el ? Number.parseFloat(getComputedStyle(el).fontSize) : 0;
    }, selector);
  const body = '[data-setting="music"] .row-for';
  const heading = '[data-screen="settings"] h1';
  const before = { body: await sizeOf(body), heading: await sizeOf(heading) };
  expect(before.body).toBeGreaterThan(0);

  const large = settings.locator('[data-setting="largeText"]');
  await expect(large).toHaveAttribute('aria-checked', 'false');
  await large.tap();
  await expect(large).toHaveAttribute('aria-checked', 'true');
  // At once, with no Apply button: the writing on this very screen has grown.
  expect(await sizeOf(body)).toBeGreaterThan(before.body * 1.1);
  expect(await sizeOf(heading)).toBeGreaterThan(before.heading * 1.1);

  const music = settings.locator('[data-setting="music"]');
  const figure = music.locator('.m-volume-figure');
  const was = await figure.innerText();
  await music.locator('[data-act="quieter"]').tap();
  await expect(figure).not.toHaveText(was);
  const quieter = await figure.innerText();
  const haptics = settings.locator('[data-setting="haptics"]');
  const buzz = await haptics.getAttribute('aria-checked');
  await haptics.tap();
  await expect(haptics).not.toHaveAttribute('aria-checked', buzz ?? '');

  await page.reload();
  await expect(screen(page, 'title')).toBeVisible();
  await screen(page, 'title').locator('[data-act="settings"]').tap();
  await expect(settings).toBeVisible();
  await expect(large).toHaveAttribute('aria-checked', 'true');
  await expect(figure).toHaveText(quieter);
  await expect(haptics).not.toHaveAttribute('aria-checked', buzz ?? '');
  expect(await sizeOf(body)).toBeGreaterThan(before.body * 1.1);

  // And it can be put back.
  await large.tap();
  await expect(large).toHaveAttribute('aria-checked', 'false');
  expect(await sizeOf(body)).toBe(before.body);
});

test('the history card opens from the briefing and from the pause menu', async ({ page }) => {
  await openTitle(page);
  await toBriefing(page);
  const briefing = screen(page, 'briefing');
  const history = sheet(page, 'history');

  await briefing.locator('[data-act="history"]').tap();
  await expect(history).toBeVisible();
  await expect(history.locator('[data-history]')).toBeVisible();
  // Whatever else is written for the mission, the card always says where the history comes from.
  await expect(history.locator('[data-part="sources"]')).toBeAttached();
  const told = await history.locator('[data-history]').innerText();
  expect(told.length).toBeGreaterThan(40);
  // The cross closes it, and so does the phone's back button; the briefing stays.
  await history.locator('.sheet-close').tap();
  await expect(history).toHaveCount(0);
  await briefing.locator('[data-act="history"]').tap();
  await expect(history).toBeVisible();
  expect(await back(page)).toBe(true);
  await expect(history).toHaveCount(0);
  await expect(briefing).toBeVisible();

  await briefing.locator('[data-act="start"]').tap();
  await expect(screen(page, 'play')).toBeVisible();
  const pause = await openPause(page);
  await pause.locator('[data-act="history"]').tap();
  await expect(history).toBeVisible();
  // The same card, word for word.
  expect(await history.locator('[data-history]').innerText()).toBe(told);
  // Closing it leads back to the pause menu, with the game still paused.
  await history.locator('.sheet-close').tap();
  await expect(history).toHaveCount(0);
  await expect(sheet(page, 'pause').locator('[data-act="resume"]')).toBeVisible();
  expect(
    await page.evaluate(() => (window as unknown as HooksWindow).__nileApp.services.session.speed()),
  ).toBe(0);
});

test('about and sources: the project, the licences, the notes on the history and the sources', async ({
  page,
}) => {
  await openTitle(page);
  await screen(page, 'title').locator('[data-act="about"]').tap();
  const about = screen(page, 'about');
  await expect(about).toBeVisible();
  await expect(about).toContainText('Civilization of the Nile is an independent');
  await expect(about).toContainText('GPL-3.0-or-later');
  await expect(about).toContainText('CC BY-SA 4.0');
  // The work of others in the app is named, with its licence.
  const others = about.locator('[data-part="open-source"]');
  await expect(others).toContainText('MIT licence');
  await expect(others).toContainText('AndroidX');
  await expect(others).toContainText('Apache licence 2.0');
  await expect(others).toContainText('GNU Lesser General Public License');
  // Every library that the build packed is named here and in the notices that travel with the game.
  const read = async (file: string) => {
    const answer = await page.request.get(new URL(file, page.url()).href);
    expect(answer.ok(), file).toBe(true);
    return answer.text();
  };
  const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const packed = [...(await read('licences-of-libraries.md')).matchAll(/^## (\S+) - /gm)].map((m) => m[1]);
  expect(packed).toContain('preact');
  const notices = plain(await read('licences/THIRD-PARTY-NOTICES.md'));
  const shown = plain(await others.innerText());
  for (const library of packed) {
    expect(shown, 'the About screen').toContain(plain(library));
    expect(notices, 'THIRD-PARTY-NOTICES.md').toContain(plain(library));
  }
  expect(await read('licences/MIT.txt')).toContain('MIT License');
  expect(await read('licences/Apache-2.0.txt')).toContain('Apache License');
  // Whoever recorded one of the voices is named, with the licence and the place where the recording lies.
  const voices = about.locator('[data-part="voices"]');
  await expect(voices).toContainText('iNaturalist');
  const makers = voices.locator('details');
  await expect(makers.locator('li').first()).toBeHidden();
  await makers.locator('summary').tap();
  await expect(makers.locator('li').first()).toBeVisible();
  const lines = await makers.locator('li').allInnerTexts();
  expect(lines.length).toBeGreaterThan(40);
  for (const line of lines)
    expect(line).toMatch(/\. (CC0|CC BY|CC BY-SA) \d\.\d\. inaturalist\.org\/observations\/\d+$/);
  expect(await read('licences/CC-BY-4.0.txt')).toContain('Attribution 4.0 International');
  // The notes and the groups of sources are folded; a tap opens one.
  const notes = about.locator('[data-part="history"] details');
  expect(await notes.count()).toBeGreaterThan(3);
  const groups = about.locator('[data-part="sources"] details');
  expect(await groups.count()).toBeGreaterThan(3);
  const group = groups.first();
  await expect(group.locator('li').first()).toBeHidden();
  await group.locator('summary').tap();
  await expect(group.locator('li').first()).toBeVisible();
  expect(await back(page)).toBe(true);
  await expect(screen(page, 'title')).toBeVisible();
});

/** The history card opens from the end screen, and closing it leads back there. */
async function readHistoryFromEnd(page: Page, end: Locator): Promise<void> {
  const history = sheet(page, 'history');
  await end.locator('[data-act="history"]').tap();
  await expect(history.locator('[data-history]')).toBeVisible();
  await expect(history.locator('[data-part="sources"]')).toBeAttached();
  expect(await back(page)).toBe(true);
  await expect(history).toHaveCount(0);
  await expect(end).toBeVisible();
}

test('a mission that is won ends on the end screen, and the win is kept', async ({ page }) => {
  await openTitle(page);
  // A mission of the sample campaign, so that the missions screen has a card to show the win on.
  const mission = SAMPLE_CAMPAIGN[0];
  await startById(page, mission);
  // How many goal lines to expect is read from the mission in play, whichever it is.
  const goals = (await game(page))?.goals.length ?? 0;
  expect(goals, 'the mission has goals to win').toBeGreaterThan(0);
  await endMission(page, true);

  const end = screen(page, 'end');
  await expect(end.locator('[data-outcome="won"]')).toBeVisible();
  // What was achieved, the years it took, and what happened next in history.
  await expect(end.locator('.m-goals li')).toHaveCount(goals);
  await expect(end.locator('.m-figure')).toHaveCount(3);
  await expect(end.locator('.m-figure-value').first()).toHaveText(/^\d+$/);
  await expect(end.locator('[data-part="tips"]')).toHaveCount(0);
  await expect(end.locator('[data-act="again"]')).toHaveCount(0);

  await readHistoryFromEnd(page, end);

  // The town can be played on after the win.
  await end.locator('[data-act="play-on"]').tap();
  await expect(screen(page, 'play')).toBeVisible();
  expect((await game(page))?.outcome).toBe('won');

  // And the missions screen remembers the win. Leaving says that a mission that has ended is not
  // kept for "Continue", and the title does not offer it.
  const pause = await openPause(page);
  await pause.locator('[data-act="leave"]').tap();
  await expect(sheet(page, 'pause')).toContainText('not kept');
  await page.locator('[data-act="leave-sure"]').tap();
  await expect(screen(page, 'title')).toBeVisible();
  await expect(screen(page, 'title').locator('[data-act="continue"]')).toHaveCount(0);
  await screen(page, 'title').locator('[data-act="missions"]').tap();
  await expect(screen(page, 'missions').locator(`[data-mission="${mission}"]`)).toHaveAttribute(
    'data-state',
    'won',
  );
});

test('a mission that is lost says why, gives two tips and offers another try', async ({ page }) => {
  await openTitle(page);
  await toPlay(page);
  const first = await game(page);
  if (!first) throw new Error('no game is in play');
  // Some days go by before the end, so that a new start can be told from the old game.
  await page.locator('[data-speed="8"]').tap();
  await expect.poll(() => day(page), { timeout: 30_000 }).toBeGreaterThan(first.day + 8);
  await endMission(page, false);

  const end = screen(page, 'end');
  await expect(end.locator('[data-outcome="lost"]')).toBeVisible();
  // Why, in one sentence.
  const reason = end.locator('[data-loss]');
  await expect(reason).toBeVisible();
  expect((await reason.innerText()).trim().length).toBeGreaterThan(15);
  // Two tips, and they are two different ones.
  const tips = end.locator('[data-part="tips"] [data-tip]');
  await expect(tips).toHaveCount(2);
  expect(await tips.nth(0).getAttribute('data-tip')).not.toBe(await tips.nth(1).getAttribute('data-tip'));
  await expect(end.locator('[data-act="next"]')).toHaveCount(0);
  await expect(end.locator('[data-act="play-on"]')).toHaveCount(0);
  await readHistoryFromEnd(page, end);

  // Try again: the same mission from its first day.
  await end.locator('[data-act="again"]').tap();
  await expect(screen(page, 'play')).toBeVisible();
  const again = await game(page);
  expect(again?.outcome).toBe('playing');
  expect(again?.missionId).toBe(first.missionId);
  expect(again?.day).toBeLessThan(first.day + 5);
});

/** Gives every mission a guide of one step that waits for a tap and points at the homes. */
async function giveGuide(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { session } = (window as unknown as HooksWindow).__nileApp.services;
    for (const mission of session.content.missions) {
      // Any text will do for the step: the test is of the card, not of its words.
      mission.tutorial = [{ id: 'ui.title.tagline', done: { k: 'tap' }, point: 'cat.housing' }];
    }
  });
}

test('the guide shows a card above the bottom bar with Next, rings a control and never blocks the map', async ({
  page,
}) => {
  await openTitle(page);
  await giveGuide(page);
  await toPlay(page);

  const card = page.locator('.m-tutorial');
  await expect(card).toBeVisible();
  const next = card.locator('[data-act="tutorial-next"]');
  await expect(next).toBeVisible();
  const box = await card.boundingBox();
  const bar = await page.locator('[data-bar="build"]').boundingBox();
  const button = await next.boundingBox();
  const view = page.viewportSize();
  if (!box || !bar || !button || !view) throw new Error('the card, the bar or the button has no box');
  // Above the bottom bar, not over it; a small part of the screen; its button large enough.
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + 0.5);
  expect(box.width * box.height).toBeLessThan(view.width * view.height * 0.3);
  expect(button.width).toBeGreaterThanOrEqual(47.5);
  expect(button.height).toBeGreaterThanOrEqual(47.5);

  // The ring lies round the control the step points at, and takes no touch from it.
  const ring = page.locator('.m-ring');
  await expect(ring).toBeVisible();
  const target = await page.locator('[data-point="cat.housing"]').boundingBox();
  const round = await ring.boundingBox();
  if (!target || !round) throw new Error('the ring or its control has no box');
  expect(round.x).toBeLessThanOrEqual(target.x + 1);
  expect(round.y).toBeLessThanOrEqual(target.y + 1);
  expect(round.x + round.width).toBeGreaterThanOrEqual(target.x + target.width - 1);
  expect(round.y + round.height).toBeGreaterThanOrEqual(target.y + target.height - 1);
  await page.locator('[data-point="cat.housing"]').tap();
  await expect(sheet(page, 'build')).toBeVisible();
  await sheet(page, 'build').locator('.sheet-close').tap();

  // The game is not held up while the card shows: the days go by.
  const day0 = await day(page);
  await expect.poll(() => day(page), { timeout: 15_000 }).toBeGreaterThan(day0);

  // Next ends the step; this guide has no more, so the card and the ring go.
  await next.tap();
  await expect(card).toHaveCount(0);
  await expect(ring).toHaveCount(0);
});

/**
 * Every control of the menus that a finger can reach just now, measured in the page: those inside
 * `roots`. Returns a sentence for each that is too small, lies over another or runs off the screen.
 */
function measure(page: Page, label: string, roots: string): Promise<string[]> {
  return page.evaluate(
    ([where, within]) => {
      const MIN = 48;
      // Half a pixel of rounding is not a fault.
      const SLACK = 0.5;
      const name = (el: Element) =>
        el.getAttribute('aria-label') ??
        el.getAttribute('data-act') ??
        el.getAttribute('data-setting') ??
        el.getAttribute('data-slot') ??
        (el.textContent ?? '').trim().slice(0, 24);

      /** The part of an element that is not cut off by a scrolling box round it. */
      const shown = (el: Element) => {
        const r = el.getBoundingClientRect();
        const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        for (let up = el.parentElement; up; up = up.parentElement) {
          const style = getComputedStyle(up);
          if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
          const clip = up.getBoundingClientRect();
          box.left = Math.max(box.left, clip.left);
          box.top = Math.max(box.top, clip.top);
          box.right = Math.min(box.right, clip.right);
          box.bottom = Math.min(box.bottom, clip.bottom);
        }
        return box;
      };

      const problems: string[] = [];
      const controls: { el: Element; box: ReturnType<typeof shown> }[] = [];
      for (const el of document.querySelectorAll(
        `:is(${within}) :is(button, summary, input, select, a[href], [role="switch"])`,
      )) {
        if (getComputedStyle(el).visibility === 'hidden') continue;
        const full = el.getBoundingClientRect();
        const box = shown(el);
        if (box.right - box.left < 1 || box.bottom - box.top < 1) continue;
        // Something lies over its middle (a sheet, the scrim): it cannot be touched, so it cannot be missed.
        const top = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
        if (!top || !(el === top || el.contains(top))) continue;
        if (full.width < MIN - SLACK || full.height < MIN - SLACK) {
          problems.push(`${where}: "${name(el)}" is ${Math.round(full.width)} by ${Math.round(full.height)}`);
        }
        if (box.left < -SLACK || box.right > innerWidth + SLACK || box.bottom > innerHeight + SLACK) {
          problems.push(`${where}: "${name(el)}" runs off the screen`);
        }
        controls.push({ el, box });
      }
      for (let i = 0; i < controls.length; i++) {
        for (let j = i + 1; j < controls.length; j++) {
          const a = controls[i];
          const b = controls[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
          const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
          if (w > SLACK && h > SLACK) problems.push(`${where}: "${name(a.el)}" lies over "${name(b.el)}"`);
        }
      }
      if (controls.length === 0) problems.push(`${where}: no controls were found`);
      if (document.documentElement.scrollWidth > innerWidth + SLACK)
        problems.push(`${where}: the page is wider than the screen`);
      return problems;
    },
    [label, roots],
  );
}

const MENUS = '[data-screen]:not([data-screen="play"]), .sheet, .m-tutorial';

/** Measures what is in view, then scrolls the screen's or the sheet's body to its end and measures again. */
async function measureAll(page: Page, label: string): Promise<string[]> {
  // Sheets slide in: measure once they have come to rest.
  await atRest(page);
  const problems = await measure(page, label, MENUS);
  const scrolled = await page.evaluate(() => {
    const bodies = [...document.querySelectorAll('.sheet-body, .m-body')];
    const body =
      bodies.find((el) => el.scrollHeight > el.clientHeight + 1 && el.closest('.sheet')) ??
      bodies.find((el) => el.scrollHeight > el.clientHeight + 1);
    if (!body) return false;
    body.scrollTop = body.scrollHeight;
    return true;
  });
  if (scrolled) {
    await atRest(page);
    problems.push(...(await measure(page, `${label}, at its end`, MENUS)));
  }
  return problems;
}

for (const [name, size, large] of [
  ['a small phone upright', SMALL, false],
  ['a phone on its side', SIDEWAYS, false],
  ['a small phone upright with large text', SMALL, true],
] as const) {
  test(`every control of the menus is at least 48 by 48 and none overlap: ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openTitle(page);
    await giveGuide(page);
    const title = screen(page, 'title');
    const problems: string[] = [];

    await title.locator('[data-act="settings"]').tap();
    if (large) await screen(page, 'settings').locator('[data-setting="largeText"]').tap();
    problems.push(...(await measureAll(page, 'settings')));
    await screen(page, 'settings').locator('[data-act="back"]').tap();
    problems.push(...(await measureAll(page, 'title')));

    await title.locator('[data-act="about"]').tap();
    problems.push(...(await measureAll(page, 'about')));
    await screen(page, 'about').locator('[data-act="back"]').tap();

    await title.locator('[data-act="missions"]').tap();
    problems.push(...(await measureAll(page, 'missions')));
    await screen(page, 'missions').locator('[data-mission]:not([data-state="locked"])').first().tap();
    problems.push(...(await measureAll(page, 'briefing')));
    await screen(page, 'briefing').locator('[data-act="history"]').tap();
    await expect(sheet(page, 'history')).toBeVisible();
    problems.push(...(await measureAll(page, 'history card')));
    await sheet(page, 'history').locator('.sheet-close').tap();

    await screen(page, 'briefing').locator('[data-act="start"]').tap();
    await expect(screen(page, 'play')).toBeVisible();
    await expect(page.locator('.m-tutorial')).toBeVisible();
    problems.push(...(await measure(page, 'guide card', '.m-tutorial')));
    await page.locator('[data-act="tutorial-next"]').tap();

    const pause = await openPause(page);
    problems.push(...(await measureAll(page, 'pause menu')));
    await pause.locator('[data-act="save"]').tap();
    await sheet(page, 'save').locator('[data-slot="slot1"]').tap();
    await expect(sheet(page, 'save').locator('[data-said="good"]')).toBeVisible();
    await sheet(page, 'save').locator('[data-slot="slot1"]').tap();
    await expect(sheet(page, 'save').locator('[data-act="save-sure"]')).toBeVisible();
    problems.push(...(await measureAll(page, 'save, asking')));
    await sheet(page, 'save').locator('.sheet-close').tap();
    await sheet(page, 'pause').locator('[data-act="load"]').tap();
    await sheet(page, 'load').locator('[data-slot="slot1"]').tap();
    await expect(sheet(page, 'load').locator('[data-act="load-sure"]')).toBeVisible();
    problems.push(...(await measureAll(page, 'load, asking')));
    await sheet(page, 'load').locator('.sheet-close').tap();
    await sheet(page, 'pause').locator('[data-act="leave"]').tap();
    await expect(page.locator('[data-act="leave-sure"]')).toBeVisible();
    problems.push(...(await measureAll(page, 'leave, asking')));
    await page.locator('[data-act="stay"]').tap();
    await sheet(page, 'pause').locator('[data-act="resume"]').tap();
    await expect(page.locator('.sheet')).toHaveCount(0);

    // Out to the title, which now has a game to continue.
    await openPause(page);
    await sheet(page, 'pause').locator('[data-act="leave"]').tap();
    await page.locator('[data-act="leave-sure"]').tap();
    await expect(title).toBeVisible();
    await expect(title.locator('[data-act="continue"]')).toBeVisible();
    problems.push(...(await measureAll(page, 'title with Continue')));

    // Free building: the briefing with the choice of size and of difficulty.
    await title.locator('[data-act="free"]').tap();
    await expect(screen(page, 'briefing').locator('[data-size]')).toHaveCount(SAMPLE_VALLEYS.length);
    problems.push(...(await measureAll(page, 'briefing of free building')));
    await screen(page, 'briefing').locator('[data-act="back"]').tap();

    await title.locator('[data-act="continue"]').tap();
    await expect(screen(page, 'play')).toBeVisible();
    await endMission(page, true);
    problems.push(...(await measureAll(page, 'end, won')));
    await screen(page, 'end').locator('[data-act="title"]').tap();
    await expect(title).toBeVisible();

    await startById(page, TEST_MISSION);
    await page.locator('[data-act="tutorial-next"]').tap();
    await endMission(page, false);
    problems.push(...(await measureAll(page, 'end, lost')));

    expect(problems).toEqual([]);
  });
}
