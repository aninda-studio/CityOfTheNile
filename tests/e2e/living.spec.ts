// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living town as a player meets it: beasts and birds are there, a tap on one says who it is, the page "Beasts and
// birds" gets a line for it, and one that calls is heard. How they live is tested without a browser (tests/unit/life);
// here it is the built game that has to find its bodies and voices, put them on the screen and answer a finger.
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { openTown } from './helpers';

interface Point {
  x: number;
  y: number;
}
interface Call {
  voice: string;
  nth: number;
}
interface Told {
  who: number;
  set: string;
  kind: string;
}
/** Somebody on the screen, and whether a finger gets there with nothing of the interface round it. */
type Seen = Point & Told & { free: boolean };

// The parts of the app the tests ask questions of, as the page sees them.
interface Hooks {
  services: { session: { setSpeed(speed: number): void } };
  map(): {
    renderer(): {
      beingAt(x: number, y: number, near?: number): number;
      describeBeing(who: number): Told | null;
      hear(seconds: number): readonly Call[];
    };
  };
}
type HooksWindow = { __nileApp: Hooks; __played?: [from: number, long: number, whole: number][] };

/** Where each call of each voice lies in its file: beginning and length in seconds, then its middle tone. */
const CALLS: Record<string, [start: number, long: number, khz: number][]> = JSON.parse(
  readFileSync('src/audio/calls.json', 'utf8'),
);

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // A voice that cannot be fetched is only a warning to the player's browser, for the game goes on without it.
    if (m.type() === 'error' || /stays silent/.test(m.text())) errors.push(m.text());
  });
});

test.afterEach(() => {
  expect(errors, 'errors the page reported').toEqual([]);
});

/** At which speed the game goes on. At speed 0 everybody stands still, so that a finger finds them where they were seen. */
const setSpeed = (page: Page, speed: number): Promise<void> =>
  page.evaluate((n) => (window as unknown as HooksWindow).__nileApp.services.session.setSpeed(n), speed);

/**
 * The beasts on the screen just now, those under the interface too: whom the map finds within a few points of a spot.
 * One spot for each, a free one if there is any, and the one nearest to the middle of the screen first.
 */
const beastsOn = (page: Page): Promise<Seen[]> =>
  page.evaluate(() => {
    const renderer = (window as unknown as HooksWindow).__nileApp.map().renderer();
    const canvas = document.querySelector('.map-canvas');
    const found = new Map<number, Seen & { off: number }>();
    for (let y = 24; y < innerHeight - 24; y += 4) {
      for (let x = 24; x < innerWidth - 24; x += 4) {
        const who = renderer.beingAt(x, y, 5);
        if (who === 0) continue;
        const free = [-24, 0, 24].every((dx) =>
          [-24, 0, 24].every((dy) => document.elementFromPoint(x + dx, y + dy) === canvas),
        );
        const off = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
        const was = found.get(who);
        if (was && (was.free !== free ? was.free : was.off <= off)) continue;
        const told = was ?? renderer.describeBeing(who);
        if (told?.set === 'beasts') found.set(who, { who, set: told.set, kind: told.kind, x, y, off, free });
      }
    }
    return [...found.values()].sort((a, b) => a.off - b.off);
  });

/**
 * The beasts that a finger can reach, and from then on everybody stands still. Until there are enough of them the town
 * lives on: on a slow machine their bodies come some seconds after the map, and only then take their first step.
 * With the phone on its side most of this valley's beasts stand under the buttons, so all that are on the screen count.
 */
async function caught(page: Page): Promise<Seen[]> {
  let free: Seen[] = [];
  const look = async () => {
    await setSpeed(page, 0);
    const beasts = await beastsOn(page);
    free = beasts.filter((b) => b.free);
    const enough = beasts.length > 8 && free.length > 0;
    if (!enough) await setSpeed(page, 1);
    return enough;
  };
  await expect.poll(look, { message: 'more than eight beasts on the screen, one within reach' }).toBe(true);
  return free;
}

/** A spot of the map with nobody near it and nothing of the interface over it. */
const beside = (page: Page): Promise<Point> =>
  page.evaluate(() => {
    const renderer = (window as unknown as HooksWindow).__nileApp.map().renderer();
    const canvas = document.querySelector('.map-canvas');
    for (let y = 40; y < innerHeight - 40; y += 8)
      for (let x = 40; x < innerWidth - 40; x += 8) {
        const free = [-24, 0, 24].every((dx) => document.elementFromPoint(x + dx, y) === canvas);
        if (free && renderer.beingAt(x, y, 40) === 0) return { x, y };
      }
    throw new Error('There is somebody everywhere.');
  });

const card = (page: Page) => page.locator('[data-sheet="being"]');

test('a tap on a beast says who it is and what it is doing, and a tap beside it puts the card away', async ({
  page,
}) => {
  await openTown(page, 'm1');
  const [one] = await caught(page);
  await page.touchscreen.tap(one.x, one.y);
  await expect(card(page)).toBeVisible();
  await expect(card(page).locator('[data-being]')).toHaveAttribute('data-being', one.kind);
  await expect(card(page).locator('.sheet-title')).not.toBeEmpty();
  // What it is doing, in a sentence; and what is known of its kind, with the work that says so.
  await expect(card(page).locator('.being-doing')).toHaveText(/^\p{Lu}.+\.$/u);
  await expect(card(page).locator('.known .caption')).not.toBeEmpty();
  // No key of the table of words is ever shown in place of the words.
  await expect(card(page)).not.toContainText(/\b(life|play)\.[a-z]+\./);
  const { x, y } = await beside(page);
  await page.touchscreen.tap(x, y);
  await expect(page.locator('.sheet')).toHaveCount(0);
});

test('the page "Beasts and birds" is blank at first and gets a line for whom the player has tapped', async ({
  page,
}) => {
  await openTown(page, 'm1');
  await setSpeed(page, 0);
  const list = page.locator('[data-sheet="panel-beasts"]');
  const open = async () => {
    await page.locator('[data-point="more"]').scrollIntoViewIfNeeded();
    await page.locator('[data-point="more"]').tap();
    await page.locator('[data-panel="beasts"]').tap();
    await expect(list).toBeVisible();
  };
  await open();
  const blank = await list.locator('.p-beasts-blank').count();
  expect(blank, 'kinds of this valley').toBeGreaterThan(20);
  await expect(list.locator('[data-beast]')).toHaveCount(0);
  await list.locator('.sheet-close').tap();

  const [one] = await caught(page);
  await page.touchscreen.tap(one.x, one.y);
  await expect(card(page)).toBeVisible();
  await card(page).locator('.sheet-close').tap();

  await open();
  await expect(list.locator('[data-beast]')).toHaveCount(1);
  await expect(list.locator('.p-beasts-blank')).toHaveCount(blank - 1);
  const name = list.locator('[data-beast] button');
  await expect(name).toHaveAttribute('aria-expanded', 'false');
  await name.tap();
  await expect(list.locator('[data-beast] .known .caption')).not.toBeEmpty();
});

test('an animal that calls is heard: its recording is fetched, unpacked and played', async ({ page }) => {
  const fetched: string[] = [];
  page.on('response', (r) => {
    const [, voice] = /art\/voices\/(.+)\.mp3$/.exec(r.url()) ?? [];
    if (voice) fetched.push(r.ok() ? voice : `${voice}: ${r.status()}`);
  });
  // Notes which part of which sound the page plays.
  await page.addInitScript(() => {
    const played: [number, number, number][] = [];
    (window as unknown as HooksWindow).__played = played;
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when?: number, from?: number, long?: number) {
      if (long !== undefined) played.push([from ?? 0, long, this.buffer?.duration ?? 0]);
      start.call(this, when, from, long);
    };
  });
  await openTown(page, 'm1');
  // Sound begins with the first touch.
  await page.locator('[data-speed="3"]').tap();

  await expect
    .poll(async () => (await beastsOn(page)).length, { message: 'beasts on the screen' })
    .toBeTruthy();
  // Ten minutes of listening at once: who calls is decided by those who are in view, and there are long silences.
  const calls = await page.evaluate(() => {
    const renderer = (window as unknown as HooksWindow).__nileApp.map().renderer();
    const heard: Call[] = [];
    for (let i = 0; i < 2400; i++)
      heard.push(...renderer.hear(0.25).map(({ voice, nth }) => ({ voice, nth })));
    return heard;
  });
  expect(calls.length, 'calls in ten minutes').toBeGreaterThan(5);
  for (const { voice, nth } of calls) expect(CALLS[voice]?.[nth], `${voice} ${nth}`).toBeTruthy();

  // With every picture the map hands what it hears to the sound. Here it is given one call, and that one
  // again until it has been played: the first time its file is still on the way, and a late call is left out.
  const [start, long] = CALLS.goose[1];
  const played = () =>
    page.evaluate(() => {
      const w = window as unknown as HooksWindow;
      const renderer = w.__nileApp.map().renderer();
      const { hear } = renderer;
      renderer.hear = () => {
        renderer.hear = hear;
        return [{ voice: 'goose', nth: 1, pitch: 1, heard: 60, far: 50, aside: 0.3, who: 0 }];
      };
      return w.__played ?? [];
    });
  const goose = async () => (await played()).find(([from, seconds]) => from === start && seconds === long);
  await expect.poll(goose).toBeTruthy();
  expect(fetched).toContain('goose');
  const [, , whole] = (await goose()) ?? [0, 0, 0];
  expect(whole, 'seconds in the whole file').toBeGreaterThan(start + long);
});
