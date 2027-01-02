// SPDX-License-Identifier: GPL-3.0-or-later
//
// The play screen, driven by touch as a player drives it: start a mission, place a home, paint
// fields, change the speed, open and close a card, press back. And a measure of every control on the
// screen: none smaller than 48 by 48 CSS pixels, none overlapping, none off the screen.
//
// The page is opened with `?hooks=1`, which hangs the session, the map and a way to start a mission
// by its id on `window.__nileApp` (src/main.tsx). The tests start the development mission that way
// (no test depends on which mission comes first), ask where things are and read the game
// afterwards; everything that changes the game is done with a finger.
import { expect, type Page, test } from '@playwright/test';
import { atRest, startDev } from './helpers';

interface Tile {
  x: number;
  y: number;
}

interface Point {
  x: number;
  y: number;
}

// The parts of the app the tests ask questions of, as the page sees them.
interface Hooks {
  services: {
    session: {
      state(): {
        day: number;
        buildings: { id: number; type: string; x: number; y: number; w: number; h: number }[];
        map: { w: number; h: number; crop: ArrayLike<number>; terrain: ArrayLike<number> };
      };
      speed(): number;
      check(cmd: unknown): { ok: boolean };
    };
  };
  map(): {
    screenOf(tx: number, ty: number): Point;
    showTile(tx: number, ty: number): void;
    aim(): void;
    renderer(): { beingAt(x: number, y: number): number };
  };
}

declare global {
  interface Window {
    __nileApp: Hooks;
    __nile: { onBack(): boolean };
  }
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

/** A town to work on: the development mission, started by its id (see helpers.ts). */
const startMission = (page: Page): Promise<void> => startDev(page);

const screenOf = (page: Page, tile: Tile): Promise<Point> =>
  page.evaluate(([x, y]) => window.__nileApp.map().screenOf(x, y), [tile.x, tile.y]);

/** Waits until the map has come to rest: a tap or a card lets it glide, and on a slow machine that takes its time. */
const mapAtRest = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const map = window.__nileApp.map();
    const where = () =>
      new Promise<string>((done) =>
        requestAnimationFrame(() => {
          const { x, y } = map.screenOf(0, 0);
          done(`${x} ${y}`);
        }),
      );
    let was = await where();
    for (let same = 0; same < 2; ) {
      const now = await where();
      same = now === was ? same + 1 : 0;
      was = now;
    }
  });

/**
 * Taps a tile of the map. People and beasts go about there, and a finger on one of them asks who that is
 * (living.spec.ts), so this waits for a moment in which nobody is in the way.
 */
async function tapTile(page: Page, tile: Tile): Promise<void> {
  await page.waitForFunction(
    ([x, y]) => {
      const map = window.__nileApp.map();
      const at = map.screenOf(x, y);
      return map.renderer().beingAt(at.x, at.y) === 0;
    },
    [tile.x, tile.y] as const,
    { polling: 'raf' },
  );
  const at = await screenOf(page, tile);
  await page.touchscreen.tap(at.x, at.y);
}

/** How `findTiles` looks: how many tiles, how many in a row must be touchable, and whether to look off the screen. */
interface Search {
  count?: number;
  /** The tile and so many east of it in all must be clear of the interface (a row to draw along). */
  wide?: number;
  /** Look at the whole valley, not only at what can be touched as the map stands. */
  anywhere?: boolean;
  /** Nobody may stand or lie there now. */
  empty?: boolean;
}

/**
 * Tiles near the town, nearest first, that pass a test run in the page and lie where a finger can
 * reach the map (nothing of the interface over them). `test` is the body of a function of
 * (session, s, x, y) that returns true or false.
 */
function findTiles(page: Page, body: string, search: Search = {}): Promise<Tile[]> {
  return page.evaluate(
    ([test, n, wide, anywhere, empty]) => {
      const { session } = window.__nileApp.services;
      const map = window.__nileApp.map();
      const s = session.state();
      const check = new Function('session', 's', 'x', 'y', test as string);
      // The map lies on two canvases. This is the upper one, which takes the touches for both; the picture
      // of the town below it must never be what a finger meets (tests/e2e/scene.spec.ts).
      const canvas = document.querySelector('.map-canvas');
      const town = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
      const cx = town ? town.x + 1 : Math.floor(s.map.w / 2);
      const cy = town ? town.y + 1 : Math.floor(s.map.h / 2);
      // A finger is blunt: the browser hands a touch that lands a few pixels from a button to that
      // button. A tile counts as touchable only if the map is all there is for 24 pixels round it.
      const onMap = (x: number, y: number) => {
        const at = map.screenOf(x, y);
        if (empty && map.renderer().beingAt(at.x, at.y) !== 0) return false;
        return [-24, 0, 24].every((dx) =>
          [-24, 0, 24].every((dy) => document.elementFromPoint(at.x + dx, at.y + dy) === canvas),
        );
      };
      const touchable = (x: number, y: number) => {
        for (let i = 0; i < (wide as number); i++) if (!onMap(x + i, y)) return false;
        return true;
      };
      const found: { x: number; y: number }[] = [];
      const reach = anywhere ? Math.max(s.map.w, s.map.h) : 24;
      for (let r = 1; r < reach && found.length < (n as number); r++) {
        for (let y = cy - r; y <= cy + r; y++) {
          for (let x = cx - r; x <= cx + r; x++) {
            if (found.length >= (n as number)) continue;
            const onRing = Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r;
            const inMap = x >= 0 && y >= 0 && x < s.map.w && y < s.map.h;
            if (onRing && inMap && (anywhere || touchable(x, y)) && check(session, s, x, y)) {
              found.push({ x, y });
            }
          }
        }
      }
      return found;
    },
    [body, search.count ?? 1, search.wide ?? 1, search.anywhere ?? false, search.empty ?? false] as const,
  );
}

/**
 * A tile that passes the test and can be touched. A phone on its side shows a strip of the valley
 * five tiles high, so what a test needs is often not in view: the map is then moved to the nearest
 * such place, as a player would drag it there, and the tile is looked for again.
 */
async function reachTile(page: Page, body: string, what: string, wide = 1, empty = false): Promise<Tile> {
  const [inView] = await findTiles(page, body, { wide, empty });
  if (inView) return inView;
  for (const far of await findTiles(page, body, { count: 8, anywhere: true })) {
    await page.evaluate(([x, y]) => window.__nileApp.map().showTile(x, y), [far.x, far.y]);
    // The map glides to the place.
    await mapAtRest(page);
    const [now] = await findTiles(page, body, { wide, empty });
    if (now) return now;
  }
  throw new Error(`The valley has no ${what} that a finger can reach.`);
}

/** A home fits here and one tile to the east. */
const HOME_FITS_TWICE = `
  const fits = (tx) => session.check({ t: 'place', b: 'house', x: tx, y }).ok;
  return fits(x) && fits(x + 1);`;

/** Grain can be sown on this tile and on the two east of it. */
const FIELD_ROW = `
  for (let i = 0; i < 3; i++) {
    if (x + i >= s.map.w) return false;
    const tile = y * s.map.w + x + i;
    if (s.map.crop[tile] !== 0 || !session.check({ t: 'paint', tool: 'grain', tiles: [tile] }).ok) return false;
  }
  return true;`;

/** A home fits here with the river against its east or west side. */
const HOME_AT_THE_RIVER = `
  const water = (tx, ty) => s.map.terrain[ty * s.map.w + tx] === 0;
  return session.check({ t: 'place', b: 'house', x, y }).ok && (water(x + 2, y) || water(x - 1, y));`;

const IS_HOME = `return s.buildings.some((b) => b.type === 'house' && b.x === x && b.y === y);`;

/** Nothing is built on this tile. */
const IS_OPEN = `return !s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);`;

/** One finger put down, drawn through the points and lifted. */
async function drag(page: Page, points: Point[]): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: Point) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
  await touch('touchStart', points[0]);
  for (const p of points.slice(1)) {
    await touch('touchMove', p);
    await page.waitForTimeout(30);
  }
  // The finger rests before it leaves, as a hand that draws or places does. Lifted at full speed it is a
  // flick, and Chromium drops a tap that comes within a tenth of a second of one: the page never hears of it.
  await page.waitForTimeout(120);
  await touch('touchEnd');
  await cdp.detach();
}

/** Points on the way from one place to another, the ends included. */
function path(from: Point, to: Point, steps = 6): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    y: from.y + ((to.y - from.y) * i) / steps,
  }));
}

const back = (page: Page): Promise<boolean> => page.evaluate(() => window.__nile.onBack());
const homes = (page: Page): Promise<number> =>
  page.evaluate(
    () => window.__nileApp.services.session.state().buildings.filter((b) => b.type === 'house').length,
  );
const speed = (page: Page): Promise<number> => page.evaluate(() => window.__nileApp.services.session.speed());
const day = (page: Page): Promise<number> =>
  page.evaluate(() => window.__nileApp.services.session.state().day);

test('the first mission is reached from the title by touch', async ({ page }) => {
  // The one test that goes the player's way: the title, the missions, the first card, its briefing.
  // It knows nothing of which mission that is, and asks only that the play screen appears (and, as
  // every test here does, that the page reports no error).
  await page.goto('/?hooks=1');
  await page.locator('[data-act="missions"]').tap();
  await page.locator('[data-mission]').first().tap();
  await expect(page.locator('[data-screen="briefing"]')).toBeVisible();
  await page.locator('[data-act="start"]').tap();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
});

test('the development mission starts by its id and the clock runs', async ({ page }) => {
  await startMission(page);
  await expect(page.locator('.top-strip')).toBeVisible();
  await expect(page.locator('[data-bar="build"]')).toBeVisible();
  await expect(page.locator('[data-point="chip.people"] .chip-value')).toHaveText(/^\d+$/);
  // The clock runs: the day moves on by itself.
  const day0 = await day(page);
  await expect.poll(() => day(page), { timeout: 30_000 }).toBeGreaterThan(day0);
});

test('a home is placed by touch and people move in within a month', async ({ page }) => {
  await startMission(page);
  const people = page.locator('[data-point="chip.people"] .chip-value');
  const before = await homes(page);

  await page.locator('[data-point="cat.housing"]').tap();
  await expect(page.locator('[data-sheet="build"]')).toBeVisible();
  await page.locator('[data-building="house"]').tap();
  const bar = page.locator('[data-bar="placing"]');
  await expect(bar).toBeVisible();
  await expect(page.locator('[data-sheet="build"]')).toHaveCount(0);

  // A tap on the map sends the home to that spot.
  const [spot] = await findTiles(page, HOME_FITS_TWICE);
  expect(spot, 'a free spot for a home near the town').toBeTruthy();
  const at = await screenOf(page, spot);
  await page.touchscreen.tap(at.x, at.y);
  const confirm = bar.locator('[data-act="confirm"]');
  await expect(confirm).toBeEnabled();

  // Dragging the map one tile to the west puts the home one tile further east.
  await mapAtRest(page);
  const here = await screenOf(page, spot);
  const next = await screenOf(page, { x: spot.x + 1, y: spot.y });
  const tile = next.x - here.x;
  // The finger comes down up and to the left of the home, where no control lies over the map.
  const grip = { x: here.x - tile * 2, y: here.y - tile };
  await drag(page, path(grip, { x: grip.x - tile, y: grip.y }));
  await expect(confirm).toBeEnabled();

  const people0 = await people.textContent();
  const day0 = await day(page);
  await confirm.tap();
  await expect.poll(() => homes(page)).toBe(before + 1);
  const placed = await page.evaluate(
    ([x, y]) =>
      window.__nileApp.services.session
        .state()
        .buildings.some((b) => b.type === 'house' && b.x === x && b.y === y),
    [spot.x + 1, spot.y],
  );
  expect(placed, 'the home stands where the drag put it').toBe(true);
  // The same building stays in hand; cancel puts it down.
  await expect(bar).toBeVisible();
  await bar.locator('[data-act="cancel"]').tap();
  await expect(page.locator('[data-bar="build"]')).toBeVisible();

  await page.locator('[data-speed="8"]').tap();
  await expect(people).not.toHaveText(people0 ?? '', { timeout: 60_000 });
  expect((await day(page)) - day0, 'days until the number of people changed').toBeLessThanOrEqual(31);
});

test('undo takes back the home just placed', async ({ page }) => {
  await startMission(page);
  await page.locator('[data-speed="0"]').tap();
  const before = await homes(page);
  await page.locator('[data-point="cat.housing"]').tap();
  await page.locator('[data-building="house"]').tap();
  const [spot] = await findTiles(page, HOME_FITS_TWICE);
  const at = await screenOf(page, spot);
  await page.touchscreen.tap(at.x, at.y);
  const bar = page.locator('[data-bar="placing"]');
  await expect(bar.locator('[data-act="undo"]')).toBeDisabled();
  await bar.locator('[data-act="confirm"]').tap();
  await expect.poll(() => homes(page)).toBe(before + 1);
  await bar.locator('[data-act="undo"]').tap();
  await expect.poll(() => homes(page)).toBe(before);
});

test('a home stands where the finger was, though the bar changes while the map is on its way there', async ({
  page,
}) => {
  await startMission(page);
  await page.locator('[data-speed="0"]').tap();
  const before = await homes(page);
  await page.locator('[data-point="cat.housing"]').tap();
  await page.locator('[data-building="house"]').tap();
  const [spot] = await findTiles(page, HOME_FITS_TWICE);
  // What a slow phone does: the new bar is measured when the map has already set off for the tapped spot.
  await page.evaluate(() =>
    window.addEventListener('pointerup', () => window.__nileApp.map().aim(), { once: true }),
  );
  const at = await screenOf(page, spot);
  await page.touchscreen.tap(at.x, at.y);
  await page.locator('[data-bar="placing"] [data-act="confirm"]').tap();
  await expect.poll(() => homes(page)).toBe(before + 1);
  const newest = await page.evaluate(() => {
    const all = window.__nileApp.services.session.state().buildings.filter((b) => b.type === 'house');
    const { x, y } = all.reduce((a, b) => (b.id > a.id ? b : a));
    return { x, y };
  });
  expect(newest).toEqual(spot);
});

test('a refused spot says why and cannot be confirmed', async ({ page }) => {
  await startMission(page);
  await page.locator('[data-point="cat.housing"]').tap();
  await page.locator('[data-building="house"]').tap();
  // On top of a home that stands already: something is there.
  const [taken] = await findTiles(page, IS_HOME);
  const at = await screenOf(page, taken);
  await page.touchscreen.tap(at.x, at.y);
  const bar = page.locator('[data-bar="placing"]');
  await expect(bar.locator('[data-status="bad"]')).toBeVisible();
  await expect(bar.locator('[data-status="bad"]')).not.toBeEmpty();
  await expect(bar.locator('[data-act="confirm"]')).toBeDisabled();
});

test('fields are painted with one finger and confirmed', async ({ page }) => {
  await startMission(page);
  await page.locator('[data-speed="0"]').tap();
  const bottom = page.locator('[data-bar="build"]');
  await bottom.locator('[data-point="tools"]').scrollIntoViewIfNeeded();
  await bottom.locator('[data-point="tools"]').tap();
  await page.locator('[data-tool="grain"]').tap();
  const bar = page.locator('[data-bar="placing"]');
  await expect(bar).toHaveAttribute('data-mode', 'paint');

  const row = await reachTile(page, FIELD_ROW, 'row of three tiles where grain can be sown', 3);
  const from = await screenOf(page, row);
  const to = await screenOf(page, { x: row.x + 2, y: row.y });
  await drag(page, path(from, to));
  await expect(bar.locator('.placing-facts')).toContainText(/[3-9]/);

  // The Move switch turns one-finger painting off: the same drag now moves the map instead.
  await bar.locator('[data-act="move"]').tap();
  await expect(bar.locator('[data-act="move"]')).toHaveAttribute('aria-checked', 'true');
  await drag(page, path(from, { x: from.x, y: from.y + 40 }));
  const moved = await screenOf(page, row);
  expect(Math.abs(moved.y - from.y - 40)).toBeLessThan(6);
  await bar.locator('[data-act="move"]').tap();

  await bar.locator('[data-act="confirm"]').tap();
  const sown = await page.evaluate(
    ([x, y]) => {
      const s = window.__nileApp.services.session.state();
      return [0, 1, 2].filter((i) => s.map.crop[y * s.map.w + x + i] !== 0).length;
    },
    [row.x, row.y],
  );
  expect(sown).toBe(3);
});

test('the speed buttons set the speed, and a second tap pauses', async ({ page }) => {
  await startMission(page);
  expect(await speed(page)).toBe(1);
  for (const n of [3, 1]) {
    await page.locator(`[data-speed="${n}"]`).tap();
    expect(await speed(page)).toBe(n);
    await expect(page.locator(`[data-speed="${n}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  // At this speed the river is soon in flood, and the report of it lies over the buttons. So the clock is
  // stopped from inside the page at the moment the speed has been seen.
  const seen = page.waitForFunction(
    () => {
      const { session } = (
        window as unknown as {
          __nileApp: { services: { session: { speed(): number; setSpeed(speed: number): void } } };
        }
      ).__nileApp.services;
      const pressed = document.querySelector('[data-speed="8"]')?.getAttribute('aria-pressed') === 'true';
      if (session.speed() !== 8 || !pressed) return false;
      session.setSpeed(0);
      return true;
    },
    null,
    { polling: 'raf' },
  );
  await page.locator('[data-speed="8"]').tap();
  await seen;
  await page.locator('[data-speed="1"]').tap();
  expect(await speed(page)).toBe(1);
  // A second tap on the present speed pauses.
  await page.locator('[data-speed="1"]').tap();
  expect(await speed(page)).toBe(0);
  await expect(page.locator('[data-speed="0"]')).toHaveAttribute('aria-pressed', 'true');
  const stopped = await day(page);
  await page.waitForTimeout(1500);
  expect(await day(page)).toBe(stopped);
  await page.locator('[data-speed="3"]').tap();
  expect(await speed(page)).toBe(3);
});

test('a building card opens on a tap and closes three ways', async ({ page }) => {
  await startMission(page);
  const card = page.locator('[data-sheet="building"]');
  // The map moves when a card opens, so the home to tap is looked for afresh each time: the nearest
  // one to the town that no control lies over.
  const tapHome = async () => {
    const [home] = await findTiles(page, IS_HOME, { empty: true });
    expect(home, 'a home that can be touched').toBeTruthy();
    await tapTile(page, home);
    await expect(card).toBeVisible();
    // The map glides to bring the home clear of the card.
    await mapAtRest(page);
  };

  await tapHome();
  await expect(card.locator('.sheet-title')).not.toBeEmpty();
  await card.locator('.sheet-close').tap();
  await expect(card).toHaveCount(0);

  await tapHome();
  expect(await back(page)).toBe(true);
  await expect(card).toHaveCount(0);

  // A tap on the map beside it closes the card.
  await tapHome();
  const [open] = await findTiles(page, IS_OPEN, { empty: true });
  await tapTile(page, open);
  await expect(card).toHaveCount(0);
  await expect(page.locator('.sheet')).toHaveCount(0);

  // Demolish asks first, and "keep" keeps.
  const before = await homes(page);
  await tapHome();
  await card.locator('[data-act="demolish"]').tap();
  await expect(card.locator('[data-act="demolish-sure"]')).toBeVisible();
  await card.locator('[data-act="keep"]').tap();
  expect(await homes(page)).toBe(before);
  await card.locator('[data-act="demolish"]').tap();
  await card.locator('[data-act="demolish-sure"]').tap();
  await expect.poll(() => homes(page)).toBe(before - 1);
  await expect(card).toHaveCount(0);
});

test('a building card keeps its note on the history folded until asked', async ({ page }) => {
  await startMission(page);
  const [home] = await findTiles(page, IS_HOME, { empty: true });
  await tapTile(page, home);
  const card = page.locator('[data-sheet="building"]');
  await expect(card).toBeVisible();
  const button = card.locator('[data-act="history-note"]');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(card.locator('.history-note-text')).toHaveCount(0);
  await button.tap();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(card.locator('.history-note-text').first()).toBeVisible();
  await button.tap();
  await expect(card.locator('.history-note-text')).toHaveCount(0);
});

for (const [name, size] of [
  ['upright', SMALL],
  ['on its side', SIDEWAYS],
] as const) {
  test(`the play screen opens with the town centre in the clear part of the map: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await startMission(page);
    const town = await page.evaluate(() => {
      const s = window.__nileApp.services.session.state();
      const centre = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
      const at = window.__nileApp
        .map()
        .screenOf(centre.x + Math.floor(centre.w / 2), centre.y + Math.floor(centre.h / 2));
      // The upper of the map's two canvases: the one that takes the touches.
      const canvas = document.querySelector('.map-canvas');
      // Nothing of the interface within a finger's width of it, in any direction.
      const clear = [-24, 0, 24].every((dx) =>
        [-24, 0, 24].every((dy) => document.elementFromPoint(at.x + dx, at.y + dy) === canvas),
      );
      const strip = document.querySelector('.top-strip')?.getBoundingClientRect().bottom ?? 0;
      const bar = document.querySelector('.bottom-bar')?.getBoundingClientRect().top ?? innerHeight;
      return { clear, y: at.y, middle: (strip + bar) / 2, room: bar - strip };
    });
    expect(town.clear, 'no control lies over the town centre').toBe(true);
    // Between the strip and the bar it stands near the middle, not against either.
    expect(Math.abs(town.y - town.middle)).toBeLessThan(town.room / 4);
  });
}

test("a home at the water's edge is told that no dike can stand on the river side", async ({ page }) => {
  await startMission(page);
  await page.locator('[data-point="cat.housing"]').tap();
  await page.locator('[data-building="house"]').tap();
  const bank = await reachTile(page, HOME_AT_THE_RIVER, 'spot for a home against the river');
  const at = await screenOf(page, bank);
  await page.touchscreen.tap(at.x, at.y);
  const bar = page.locator('[data-bar="placing"]');
  await expect(bar.locator('[data-no-dike="true"]')).toContainText('No room for a dike on the river side');
});

test('open ground has a card of its own', async ({ page }) => {
  await startMission(page);
  const row = await reachTile(page, FIELD_ROW, 'open ground where grain can be sown', 1, true);
  await tapTile(page, row);
  const card = page.locator('[data-sheet="ground"]');
  await expect(card).toBeVisible();
  await expect(card).not.toContainText(/fertil/i);
  await card.locator('.sheet-close').tap();
  await expect(card).toHaveCount(0);
});

test('the lens menu offers none, flood, water and reach', async ({ page }) => {
  await startMission(page);
  await page.locator('[data-point="lens"]').tap();
  const menu = page.locator('[data-sheet="lens"]');
  expect(
    await menu.locator('[data-lens]').evaluateAll((all) => all.map((el) => el.getAttribute('data-lens'))),
  ).toEqual(['none', 'flood', 'water', 'reach']);
  await menu.locator('[data-lens="flood"]').tap();
  await expect(menu.locator('.stepper-value')).toContainText('16');
  await menu.locator('.stepper button').last().tap();
  await expect(menu.locator('.stepper-value')).toContainText('17');
  await expect(menu.locator('.lens-line')).toContainText('17');
  await menu.locator('.sheet-close').tap();
  await expect(page.locator('[data-point="lens"]')).toHaveAttribute('aria-pressed', 'true');
});

test('the back button closes the sheet, then cancels placing, then opens the pause menu', async ({
  page,
}) => {
  await startMission(page);
  await page.locator('[data-point="cat.housing"]').tap();
  await page.locator('[data-building="house"]').tap();
  const placing = page.locator('[data-bar="placing"]');
  await expect(placing).toBeVisible();
  await page.locator('[data-point="lens"]').tap();
  const lens = page.locator('[data-sheet="lens"]');
  await expect(lens).toBeVisible();

  // First the sheet on top.
  expect(await back(page)).toBe(true);
  await expect(lens).toHaveCount(0);
  await expect(placing).toBeVisible();
  // Then what is in hand.
  expect(await back(page)).toBe(true);
  await expect(placing).toHaveCount(0);
  await expect(page.locator('[data-bar="build"]')).toBeVisible();
  // Then the pause menu, which stops the clock.
  const pause = page.locator('[data-sheet="pause"]');
  expect(await back(page)).toBe(true);
  await expect(pause).toBeVisible();
  expect(await speed(page)).toBe(0);
  // Back again closes it, and the clock runs as before.
  expect(await back(page)).toBe(true);
  await expect(pause).toHaveCount(0);
  expect(await speed(page)).toBe(1);

  // On the title nobody uses the press, so that it leaves the app.
  await page.locator('[data-point="menu"]').tap();
  await pause.locator('[data-act="leave"]').tap();
  // Leaving asks first, and says that the game is saved.
  await page.locator('[data-act="leave-sure"]').tap();
  await expect(page.locator('[data-screen="play"]')).toHaveCount(0);
  expect(await back(page)).toBe(false);
});

// ---------------------------------------------------------------- the measure

/**
 * Every control of the play screen that a finger can reach just now, measured in the page. Returns
 * a sentence for each that is too small, lies over another or runs off the screen.
 */
function measure(page: Page, label: string): Promise<string[]> {
  return page.evaluate((where) => {
    const MIN = 48;
    // Half a pixel of rounding is not a fault.
    const SLACK = 0.5;
    const name = (el: Element) =>
      el.getAttribute('aria-label') ??
      el.getAttribute('data-point') ??
      el.getAttribute('data-act') ??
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
      '[data-screen="play"] :is(button, input, select, a[href], [role="switch"])',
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
      if (
        box.left < -SLACK ||
        box.top < -SLACK ||
        box.right > innerWidth + SLACK ||
        box.bottom > innerHeight + SLACK
      ) {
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
    return problems;
  }, label);
}

/** Closes whatever sheet is open and puts down whatever is in hand. */
async function clear(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const busy = await page.evaluate(
      () => !!document.querySelector('.sheet') || !!document.querySelector('[data-bar="placing"]'),
    );
    if (!busy) return;
    await back(page);
    await page.waitForTimeout(250);
  }
}

/** The states of the play screen that are measured, each reached by touch from the screen at rest. */
const STATES: Record<string, (page: Page) => Promise<void>> = {
  'at rest': async () => {},
  'build sheet': async (page) => {
    await page.locator('[data-point="cat.food"]').tap();
  },
  'placing a home': async (page) => {
    await page.locator('[data-point="cat.housing"]').tap();
    await page.locator('[data-building="house"]').tap();
  },
  'painting fields': async (page) => {
    await page.locator('[data-point="tools"]').scrollIntoViewIfNeeded();
    await page.locator('[data-point="tools"]').tap();
    await page.locator('[data-tool="grain"]').tap();
  },
  'lens menu, flood': async (page) => {
    await page.locator('[data-point="lens"]').tap();
    await page.locator('[data-lens="flood"]').tap();
  },
  'lens menu, reach': async (page) => {
    await page.locator('[data-point="lens"]').tap();
    await page.locator('[data-lens="reach"]').tap();
  },
  'building card': async (page) => {
    const [home] = await findTiles(page, IS_HOME, { empty: true });
    await tapTile(page, home);
    await expect(page.locator('[data-sheet="building"]')).toBeVisible();
  },
  'more sheet': async (page) => {
    await page.locator('[data-point="more"]').scrollIntoViewIfNeeded();
    await page.locator('[data-point="more"]').tap();
  },
  'pause menu': async (page) => {
    await page.locator('[data-point="menu"]').tap();
  },
};

for (const [name, size] of [
  ['a small phone upright', SMALL],
  ['a phone on its side', SIDEWAYS],
] as const) {
  test(`every control is large enough and none overlap: ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await startMission(page);
    await page.locator('[data-speed="0"]').tap();
    const problems: string[] = [];
    for (const [state, arrange] of Object.entries(STATES)) {
      await arrange(page);
      // Sheets slide in: measure once they have come to rest.
      await atRest(page);
      problems.push(...(await measure(page, state)));
      await clear(page);
      if (state.startsWith('lens')) {
        await page.locator('[data-point="lens"]').tap();
        await page.locator('[data-lens="none"]').tap();
        await clear(page);
      }
    }
    expect(problems).toEqual([]);
  });
}
