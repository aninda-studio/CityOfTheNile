// SPDX-License-Identifier: GPL-3.0-or-later
//
// The map as it comes onto the screen. It lies on two canvases: below, the picture of the town, drawn by the
// graphics chip; above it, clear as glass, the canvas with the marks for the player, which takes the touches
// for both. And there must be a map whatever happens: on a phone whose browser has no WebGL 2, when the
// chip is taken away from the page half way (Android does that to save memory), and when the pictures do
// not come.
import { expect, type Page, test } from '@playwright/test';
import { openApp, openPlay, startDev, TEST_MISSION } from './helpers';

interface Hooks {
  services: {
    session: { state(): { day: number }; dayFraction(): number; setSpeed(speed: number): void };
    settings: { set(part: { reducedMotion: boolean }): void };
  };
  map(): {
    screenOf(x: number, y: number): { x: number; y: number };
    renderer(): { stats: { chunksPending: number; scene: { painted: number } | null } };
  };
}

type HooksWindow = { __nileApp: Hooks };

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

const veil = (page: Page) => page.locator('.map-veil');

/** Waits until the map is shown and every picture on it has arrived. */
async function settled(page: Page): Promise<void> {
  await expect(veil(page)).toHaveClass(/is-lifted/);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { stats } = (window as unknown as HooksWindow).__nileApp.map().renderer();
        return stats.chunksPending;
      }),
    )
    .toBe(0);
}

/** The share of the upper canvas that is painted at all: 0 when it is clear, 1 when nothing shows through. */
const covered = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.map-canvas');
    const c = canvas?.getContext('2d');
    if (!canvas || !c) throw new Error('The map has no upper canvas.');
    const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
    let painted = 0;
    let all = 0;
    for (let i = 3; i < data.length; i += 4 * 97) {
      if ((data[i] ?? 0) > 0) painted++;
      all++;
    }
    return painted / all;
  });

/** How many colours a player sees on the map, counted on a photograph of the page without the interface. */
async function colours(page: Page): Promise<number> {
  const style = '[data-screen="play"] > :not(canvas, .map-veil) { visibility: hidden !important; }';
  const shot = await page.screenshot({ style });
  return page.evaluate(async (png) => {
    const bytes = Uint8Array.from(atob(png), (letter) => letter.charCodeAt(0));
    const photo = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = new OffscreenCanvas(photo.width, photo.height).getContext('2d');
    if (!c) return 0;
    c.drawImage(photo, 0, 0);
    const { data } = c.getImageData(0, 0, photo.width, photo.height);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      seen.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
    return seen.size;
  }, shot.toString('base64'));
}

/** A drawn valley has many colours: water, soil, fields, houses. An empty canvas or a veil has a few. */
const MANY = 24;

test('the picture of the town lies under a clear canvas, which takes the touches', async ({ page }) => {
  await startDev(page);
  await settled(page);
  const lie = await page.evaluate(() => {
    const above = document.querySelector('.map-canvas') as Element;
    const below = document.querySelector('.map-scene') as Element;
    const box = (e: Element) => {
      const { left, top, width, height } = e.getBoundingClientRect();
      return [left, top, width, height];
    };
    const order = below.compareDocumentPosition(above) & Node.DOCUMENT_POSITION_FOLLOWING;
    return {
      above: box(above),
      below: box(below),
      belowFirst: order !== 0,
      untouchable: getComputedStyle(below).pointerEvents,
    };
  });
  expect(lie.below).toEqual(lie.above);
  expect(lie.belowFirst).toBe(true);
  expect(lie.untouchable).toBe('none');
  expect(await covered(page)).toBe(0);
  expect(await colours(page)).toBeGreaterThan(MANY);
});

test('nothing is painted again while nothing moves', async ({ page }) => {
  await startDev(page);
  await settled(page);
  await page.evaluate(() => {
    const { session, settings } = (window as unknown as HooksWindow).__nileApp.services;
    session.setSpeed(0);
    settings.set({ reducedMotion: true });
  });
  const painted = () =>
    page.evaluate(
      () => (window as unknown as HooksWindow).__nileApp.map().renderer().stats.scene?.painted ?? -1,
    );
  await page.waitForTimeout(800);
  const before = await painted();
  expect(before).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  expect(await painted()).toBe(before);
});

test('without WebGL 2 the whole town is painted on the one canvas', async ({ page }) => {
  await page.addInitScript(() => {
    type Give = (kind: string, how?: unknown) => RenderingContext | null;
    const give = HTMLCanvasElement.prototype.getContext as Give;
    const refuse = function (this: HTMLCanvasElement, kind: string, how?: unknown) {
      return kind.startsWith('webgl') ? null : give.call(this, kind, how);
    };
    HTMLCanvasElement.prototype.getContext = refuse as typeof HTMLCanvasElement.prototype.getContext;
  });
  await startDev(page);
  await settled(page);
  await expect(page.locator('.map-scene')).toHaveCount(0);
  expect(await covered(page)).toBe(1);
  expect(await colours(page)).toBeGreaterThan(MANY);
});

test('there is a map while the graphics chip is taken away, and it comes back', async ({ page }) => {
  await startDev(page);
  await settled(page);
  await page.evaluate(() => {
    const below = document.querySelector<HTMLCanvasElement>('.map-scene');
    below?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  // The old painting takes over at once, on the upper canvas ...
  await expect(page.locator('.map-scene')).toHaveCount(0);
  await expect.poll(() => covered(page)).toBe(1);
  expect(await colours(page)).toBeGreaterThan(MANY);
  // ... until the scene has been opened again.
  await expect(page.locator('.map-scene')).toHaveCount(1);
  await expect.poll(() => covered(page)).toBe(0);
  expect(await colours(page)).toBeGreaterThan(MANY);
});

test('a graphics chip that takes every order and shows nothing is not trusted with the map', async ({
  page,
}) => {
  // As on the Android emulator, when it could not make a canvas of the screen's size.
  await page.addInitScript(() => {
    const chip = WebGL2RenderingContext.prototype;
    for (const order of ['clear', 'drawArrays', 'drawElements', 'readPixels'] as const)
      chip[order] = () => {};
  });
  const noticed = page.waitForEvent('console', (line) => line.text().includes('graphics chip shows nothing'));
  await startDev(page);
  await noticed;
  await expect(veil(page)).toHaveClass(/is-lifted/);
  await expect(page.locator('.map-scene')).toHaveCount(0);
  await expect.poll(() => covered(page)).toBe(1);
  expect(await colours(page)).toBeGreaterThan(MANY);
});

test('a map whose pictures never come is shown after a few seconds, and no time is lost', async ({
  page,
}) => {
  // The part of the game that draws with the chip, and all photographs, stay on their way for ever.
  await page.route(/\/(assets\/scene-|art\/b\/)/, () => {});
  await openApp(page);
  await openPlay(page, TEST_MISSION);
  const clock = () =>
    page.evaluate(() => {
      const { session } = (window as unknown as HooksWindow).__nileApp.services;
      return session.state().day + session.dayFraction();
    });
  const start = await clock();
  await expect(veil(page)).not.toHaveClass(/is-lifted/);
  await page.waitForTimeout(700);
  expect(await clock(), 'the clock stands still behind the veil').toBe(start);
  await expect(veil(page)).toHaveClass(/is-lifted/);
  expect(await colours(page)).toBeGreaterThan(MANY);
  await expect.poll(clock).toBeGreaterThan(start);
});
