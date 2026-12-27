// SPDX-License-Identifier: GPL-3.0-or-later
//
// The panels of the play screen, the decision card and the flood report, driven by touch: every
// panel opens from its chip or from the More menu and closes again; a kind of work is moved in the
// order and the labour table follows; a discovery is learnt when it can be paid for and refused with
// a reason when it cannot; a standing order is set and shown; a decision is answered and the clock
// runs on; the flood report leads to the flood lens; and every control is large enough for a thumb.
//
// The page is opened with `?hooks=1` (src/main.tsx). The tests use the hooks to bring about what a
// panel has to show (a dock that is built, a decision that waits, knowledge points) and to read the
// game afterwards. What a test is about is always done with a finger.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { atRest, startDev } from './helpers';

interface Order {
  partner: string;
  good: string;
  mode: string;
  amount: number;
}

// The parts of the game the tests set up and read, as the page sees them.
interface PanelState {
  day: number;
  outcome: string;
  map: { w: number; h: number };
  buildings: { type: string; x: number; y: number; built: number; active: boolean }[];
  stock: Record<string, number>;
  labour: { priority: Record<string, number>; callUp: string };
  knowledge: { points: number; known: string[] };
  trade: { deben: number; orders: Order[] };
  events: {
    nextUid: number;
    cards: { uid: number; id: string; day: number }[];
    requests: { id: string; good: string; n: number; dueDay: number; state: string }[];
  };
  flood: { lastReport: { year: number; peak: number } | null };
}

interface PanelSession {
  state(): PanelState;
  speed(): number;
  setSpeed(speed: number): void;
  advance(ms: number): void;
  command(cmd: unknown): { ok: boolean; why: string };
}

/** The session behind the page's hooks, seen as these tests use it. */
function sessionOf(w: Window): PanelSession {
  return (w as unknown as { __nileApp: { services: { session: PanelSession } } }).__nileApp.services.session;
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
  // `sessionOf` is used inside the page, where this file's functions do not exist.
  await page.addInitScript(`window.sessionOf = ${sessionOf.toString()}`);
});

test.afterEach(() => {
  expect(errors, 'errors the page reported').toEqual([]);
});

declare global {
  interface Window {
    sessionOf: typeof sessionOf;
  }
}

/** A town to work on: the development mission, where everything is allowed, started by its id. */
const startFree = (page: Page): Promise<void> => startDev(page);

/** Tells the screen that the game has changed: any command does, and this one changes nothing. */
const REDRAW = `s.command({ t: 'callUp', mode: s.state().labour.callUp });`;

/** Runs a few lines in the page with `s`, the session, and `g`, the game, then has the screen drawn again. */
function arrange<T>(page: Page, body: string): Promise<T> {
  return page.evaluate(
    (code) => new Function('s', 'g', code)(window.sessionOf(window), window.sessionOf(window).state()) as T,
    `const out = (() => { ${body} })(); ${REDRAW} return out;`,
  );
}

/** Plays so many days at once. A decision that turns up on the way is answered, so that time does not wait. */
function runDays(page: Page, days: number): Promise<void> {
  return page.evaluate((n) => {
    const s = window.sessionOf(window);
    const was = s.speed();
    const end = s.state().day + n;
    s.setSpeed(8);
    for (let i = 0; i < n * 6 && s.state().day < end && s.state().outcome !== 'lost'; i++) {
      const card = s.state().events.cards[0];
      if (card) [2, 1, 0].some((option) => s.command({ t: 'card', uid: card.uid, option }).ok);
      // A little over an eighth of a day's length: one day at the fastest speed.
      s.advance(120);
    }
    s.setSpeed(was);
  }, days);
}

/** Tries a building on every tile in rings round the town until so many stand. In the page. */
const PLACE = `
  const place = (b, n) => {
    const c = g.buildings.find((x) => x.type === 'townCentre') ?? g.buildings[0];
    let left = n;
    for (let r = 1; r < 45 && left > 0; r++)
      for (let y = c.y - r; y <= c.y + r && left > 0; y++)
        for (let x = c.x - r; x <= c.x + r && left > 0; x++)
          if (Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) === r && s.command({ t: 'place', b, x, y }).ok) left--;
    return left === 0;
  };`;

/** Homes for the people and a dock, built and at work: what the trade panel needs before orders can be set. */
async function buildDock(page: Page): Promise<void> {
  const placed = await arrange<boolean>(
    page,
    `${PLACE}
     g.stock.mudbrick += 300; g.stock.wood += 200; g.stock.reeds += 300; g.stock.grain += 300;
     return place('house', 5) && place('dock', 1);`,
  );
  expect(placed, 'homes and a dock were placed').toBe(true);
  const working = () =>
    page.evaluate(() =>
      window
        .sessionOf(window)
        .state()
        .buildings.some((b) => b.type === 'dock' && b.built >= 1 && b.active),
    );
  for (let month = 0; month < 12 && !(await working()); month++) await runDays(page, 30);
  expect(await working(), 'the dock is built and at work').toBe(true);
  await putAway(page);
}

/**
 * Stops the clock. A test that is not about time would otherwise be interrupted by the flood report,
 * which comes a few weeks into every game and lies over the bottom bar.
 */
const stopClock = (page: Page): Promise<void> => page.evaluate(() => window.sessionOf(window).setSpeed(0));

/** Closes the flood report if it has come up. */
async function putAway(page: Page): Promise<void> {
  const report = page.locator('[data-sheet="flood-report"]');
  if ((await report.count()) > 0) {
    await report.locator('.sheet-close').tap();
    await expect(report).toHaveCount(0);
  }
}

const game = <T>(page: Page, read: string): Promise<T> =>
  page.evaluate((code) => new Function('g', `return ${code}`)(window.sessionOf(window).state()) as T, read);

const day = (page: Page): Promise<number> => game<number>(page, 'g.day');

const sheet = (page: Page, name: string): Locator => page.locator(`[data-sheet="${name}"]`);

/** Opens a panel from the More menu of the bottom bar. */
async function openFromMore(page: Page, panel: string): Promise<Locator> {
  await page.locator('[data-point="more"]').tap();
  await expect(sheet(page, 'more')).toBeVisible();
  await page.locator(`[data-panel="${panel}"]`).tap();
  await expect(sheet(page, `panel-${panel}`)).toBeVisible();
  return sheet(page, `panel-${panel}`);
}

async function closeSheet(page: Page, name: string): Promise<void> {
  await sheet(page, name).locator('.sheet-close').tap();
  await expect(sheet(page, name)).toHaveCount(0);
}

const CHIPS: readonly (readonly [string, string])[] = [
  ['chip.season', 'calendar'],
  ['chip.river', 'calendar'],
  ['chip.people', 'labour'],
  ['chip.food', 'stores'],
  ['chip.maat', 'maat'],
  ['chip.goals', 'goals'],
];

const MORE: readonly string[] = ['labour', 'stores', 'knowledge', 'trade', 'log'];

test('every panel opens from its chip or from the More menu, and closes', async ({ page }) => {
  await startFree(page);
  await stopClock(page);
  for (const [chip, panel] of CHIPS) {
    await page.locator(`[data-point="${chip}"]`).tap();
    const open = sheet(page, `panel-${panel}`);
    await expect(open).toBeVisible();
    await expect(open.locator('.sheet-title')).not.toBeEmpty();
    // No key of the text tables shows through, and no word of the simulation's own.
    await expect(open).not.toContainText(/panel\.|play\.|deben|fertil/i);
    await closeSheet(page, `panel-${panel}`);
  }
  for (const panel of MORE) {
    const open = await openFromMore(page, panel);
    await expect(open).not.toContainText(/panel\.|play\.|deben|fertil/i);
    // The back button closes a panel as the close button does.
    await page.evaluate(() => (window as unknown as { __nile: { onBack(): boolean } }).__nile.onBack());
    await expect(open).toHaveCount(0);
  }
});

test('the notes on the history stay folded until asked for: a good, the calendar, a discovery', async ({
  page,
}) => {
  await startFree(page);
  await stopClock(page);

  // In the stores the name of a good is the button; its note opens beneath it and folds away again.
  const stores = await openFromMore(page, 'stores');
  const good = stores.locator('[data-act="good-history"]').first();
  await expect(good).toHaveAttribute('aria-expanded', 'false');
  await expect(stores.locator('.p-stock-note')).toHaveCount(0);
  await good.tap();
  await expect(good).toHaveAttribute('aria-expanded', 'true');
  await expect(stores.locator('.p-stock-note')).toHaveCount(1);
  expect((await stores.locator('.p-stock-note').innerText()).trim().length).toBeGreaterThan(30);
  await good.tap();
  await expect(stores.locator('.p-stock-note')).toHaveCount(0);
  await closeSheet(page, 'panel-stores');

  // Elsewhere a button named "History" does it.
  for (const [open, name] of [
    [() => page.locator('[data-point="chip.season"]').tap(), 'calendar'],
    [() => openFromMore(page, 'knowledge'), 'knowledge'],
  ] as const) {
    await open();
    const panel = sheet(page, `panel-${name}`);
    const button = panel.locator('[data-act="history-note"]').first();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.locator('.history-note-text')).toHaveCount(0);
    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel.locator('.history-note-text').first()).toBeVisible();
    await closeSheet(page, `panel-${name}`);
  }
});

test('a river partner that cannot be dealt with says why', async ({ page }) => {
  await startFree(page);
  await stopClock(page);
  // Without a dock the panel says so once, and every partner is marked with that reason.
  let trade = await openFromMore(page, 'trade');
  const cards = trade.locator('[data-partner]');
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) await expect(card).toHaveAttribute('data-closed', 'noDock');
  await closeSheet(page, 'panel-trade');

  // A dock that stands but has nobody at work: each partner that would call says so in a sentence.
  await buildDock(page);
  await stopClock(page);
  await arrange(page, `for (const b of g.buildings) if (b.type === 'dock') b.active = false;`);
  trade = await openFromMore(page, 'trade');
  const idle = trade.locator('[data-partner][data-closed="dockIdle"]');
  expect(await idle.count()).toBeGreaterThan(0);
  for (const card of await idle.all()) {
    await expect(card.locator('[data-refusal]').first()).toContainText('dock');
  }
  await expect(trade).not.toContainText(/ui\.trade|panel\./);
});

test('a kind of work is moved in the order and the labour table follows', async ({ page }) => {
  await startFree(page);
  await stopClock(page);
  await page.locator('[data-point="chip.people"]').tap();
  const panel = sheet(page, 'panel-labour');
  const rows = panel.locator('[data-labour]');
  await expect(rows).toHaveCount(5);
  const first = await rows.nth(0).getAttribute('data-labour');
  const second = await rows.nth(1).getAttribute('data-labour');
  // The first cannot go further up; its button says so by being switched off.
  await expect(rows.nth(0).locator('[data-act="up"]')).toBeDisabled();

  await rows.nth(0).locator('[data-act="down"]').tap();
  await expect(rows.nth(0)).toHaveAttribute('data-labour', second ?? '');
  await expect(rows.nth(1)).toHaveAttribute('data-labour', first ?? '');
  expect(await game<number>(page, `g.labour.priority['${first}']`)).toBe(2);
  expect(await game<number>(page, `g.labour.priority['${second}']`)).toBe(1);

  await rows.nth(1).locator('[data-act="up"]').tap();
  await expect(rows.nth(0)).toHaveAttribute('data-labour', first ?? '');
  expect(await game<number>(page, `g.labour.priority['${first}']`)).toBe(1);

  // The call-up says what it costs: rations for the crews, and ma'at when it runs all year.
  await panel.locator('[data-call-up="always"]').tap();
  await expect(panel.locator('[data-call-up="always"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-call-up-cost]')).toContainText(/ma'at is \d+ lower/);
  await expect(panel).toContainText(/one ration a day for every \d+ workers/);
  expect(await game<string>(page, 'g.labour.callUp')).toBe('always');
});

test('a discovery is learnt when it can be paid for, and refused with a reason when not', async ({
  page,
}) => {
  await startFree(page);
  await stopClock(page);
  // Enough for the nilometer (15 points) and for nothing dearer.
  await arrange(page, 'g.knowledge.points = 16;');
  const panel = await openFromMore(page, 'knowledge');

  const dear = panel.locator('[data-discovery="recordKeeping"]');
  await expect(dear.locator('[data-act="learn"]')).toBeDisabled();
  await expect(dear.locator('[data-refusal]')).toContainText(/\d+ more points are needed/);
  // One that rests on another says which must come first.
  await expect(panel.locator('[data-discovery="starCalendar"] [data-refusal]')).toContainText(
    /Learn this first/,
  );

  const cheap = panel.locator('[data-discovery="nilometer"]');
  await expect(cheap.locator('[data-act="learn"]')).toBeEnabled();
  await cheap.locator('[data-act="learn"]').tap();
  await expect(cheap.locator('[data-act="learn"]')).toHaveCount(0);
  await expect(cheap).toContainText('Known');
  expect(await game<string[]>(page, 'g.knowledge.known')).toContain('nilometer');
  expect(await game<number>(page, 'Math.floor(g.knowledge.points)')).toBeLessThan(2);
  // With the points spent, what could not be learnt still cannot.
  await expect(dear.locator('[data-act="learn"]')).toBeDisabled();
  expect(await game<string[]>(page, 'g.knowledge.known')).not.toContain('recordKeeping');
});

test('a standing order is set with the steppers and shown in words', async ({ page }) => {
  await startFree(page);
  await stopClock(page);
  // Without a dock the panel says so plainly, and offers nothing to press that would be refused.
  const before = await openFromMore(page, 'trade');
  await expect(before).toContainText(/No dock yet/);
  await expect(before.locator('[data-ware] button')).toHaveCount(0);
  await expect(before).toContainText(/measures of grain/);
  await closeSheet(page, 'panel-trade');

  await buildDock(page);
  const panel = await openFromMore(page, 'trade');
  await expect(panel).not.toContainText(/No dock yet/);

  // Buying: two presses of the plus make an order for twenty a year.
  const wood = panel.locator('[data-ware="delta:wood:import"]');
  await wood.locator('[data-act="more"]').tap();
  await wood.locator('[data-act="more"]').tap();
  await expect(wood.locator('.p-stepper-number')).toHaveText('20');
  await expect(panel.locator('[data-order="delta:wood:import"]')).toContainText(/buy up to 20 wood a year/);
  expect(await game<Order[]>(page, 'g.trade.orders')).toContainEqual(
    expect.objectContaining({ partner: 'delta', good: 'wood', mode: 'import', amount: 20 }),
  );

  // Selling: the switch starts an order that keeps back what is in store now.
  const grain = panel.locator('[data-ware="abu:grain:export"]');
  await grain.locator('[data-act="sell"]').tap();
  await expect(grain.locator('[data-act="sell"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-order="abu:grain:export"]')).toContainText(
    /sell grain, keeping \d+ in store/,
  );
  const kept = await game<number>(page, `g.trade.orders.find((o) => o.mode === 'export').amount`);
  await grain.locator('[data-act="less"]').tap();
  await expect(grain.locator('.p-stepper-number')).toHaveText(String(kept - 10));

  // Back to nothing: the order goes.
  await wood.locator('[data-act="less"]').tap();
  await wood.locator('[data-act="less"]').tap();
  await expect(panel.locator('[data-order="delta:wood:import"]')).toHaveCount(0);
  await grain.locator('[data-act="sell"]').tap();
  await expect(panel.locator('[data-order]')).toHaveCount(0);
  expect(await game<number>(page, 'g.trade.orders.length')).toBe(0);
  await expect(panel).not.toContainText(/deben/i);
});

/** A trader's offer: linen for grain or for credit, or nothing. With little credit, the second answer cannot be paid. */
const RAISE_CARD = `
  g.trade.deben = 20;
  g.stock.grain = Math.max(g.stock.grain, 100);
  g.events.cards.push({ uid: g.events.nextUid++, id: 'copperTrader', day: g.day });`;

test('a decision stops the clock, dims what cannot be paid, and the clock runs on after the answer', async ({
  page,
}) => {
  await startFree(page);
  await arrange(page, RAISE_CARD);
  const card = sheet(page, 'decision');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-option]')).toHaveCount(3);

  // It cannot be put aside: there is no close button and the back button does nothing.
  await expect(card.locator('.sheet-close')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __nile: { onBack(): boolean } }).__nile.onBack());
  await expect(card).toBeVisible();

  // Time waits.
  const waiting = await day(page);
  await page.waitForTimeout(2200);
  expect(await day(page)).toBe(waiting);

  // The answer that cannot be paid is switched off and says why.
  await expect(card.locator('[data-option="1"]')).toBeDisabled();
  await expect(card.locator('[data-refusal]')).toHaveCount(1);
  await expect(card.locator('[data-refusal]')).toContainText(/cannot pay/);
  await expect(card).not.toContainText(/deben/i);

  const grain = await game<number>(page, 'g.stock.grain');
  const linen = await game<number>(page, 'g.stock.linen');
  const copper = await game<number>(page, 'g.stock.copper');
  await card.locator('[data-option="0"]').tap();
  await expect(card).toHaveCount(0);
  // The grain is paid and the linen comes. No trader sells copper: it comes by the king's expeditions only.
  expect(await game<number>(page, 'g.stock.linen')).toBeGreaterThan(linen);
  expect(await game<number>(page, 'g.stock.grain')).toBeLessThan(grain);
  expect(await game<number>(page, 'g.stock.copper')).toBe(copper);
  expect(await game<number>(page, 'g.events.cards.length')).toBe(0);
  await expect.poll(() => day(page), { timeout: 30_000 }).toBeGreaterThan(waiting);
});

test('the flood report shows itself when the water has gone and leads to the flood lens', async ({
  page,
}) => {
  await startFree(page);
  // The first flood is ebbing when play begins: its report is a few weeks away.
  for (let week = 0; week < 60 && (await game<boolean>(page, 'g.flood.lastReport === null')); week++) {
    await runDays(page, 7);
  }
  const report = sheet(page, 'flood-report');
  await expect(report).toBeVisible();
  const peak = await game<number>(page, 'g.flood.lastReport.peak');
  await expect(report.locator('[data-flood-peak]')).toContainText('cubits');
  await expect(report).toContainText(/Fields watered/);

  await report.locator('[data-act="see-flood"]').tap();
  await expect(report).toHaveCount(0);
  // The flood lens is on, at the height that flood reached.
  await page.locator('[data-point="lens"]').tap();
  const lens = sheet(page, 'lens');
  await expect(lens.locator('[data-lens="flood"]')).toHaveClass(/\bon\b/);
  await expect(lens).toContainText(`${Math.min(22, Math.max(10, Math.round(peak)))} cubits`);
  await closeSheet(page, 'lens');

  // The report stays in the calendar panel, with the same way to the map.
  await page.locator('[data-point="chip.season"]').tap();
  const calendar = sheet(page, 'panel-calendar');
  await expect(calendar.locator('[data-flood-year]').first()).toContainText('cubits');
  await expect(calendar.locator('[data-act="see-flood"]')).toBeVisible();
  // The history note on the names of the floods is folded away on a phone and opens at a tap.
  const note = calendar.locator('[data-history-note]');
  await expect(calendar).not.toContainText(/Pliny/);
  await note.locator('[data-act="history-note"]').tap();
  await expect(note).toContainText(/Pliny/);
});

interface Measure {
  name: string;
  width: number;
  height: number;
  left: number;
  right: number;
}

/** Every button of the open sheet, with its size and where its sides are. */
function measureButtons(page: Page): Promise<Measure[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('.sheet button')).map((el) => {
      const box = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') ?? el.textContent ?? '';
      return {
        name: name.trim().slice(0, 40),
        width: box.width,
        height: box.height,
        left: box.left,
        right: box.right,
      };
    }),
  );
}

/** True if what is in the sheet is wider than the sheet: something is cut off or runs under the edge. */
const overflows = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const body = document.querySelector('.sheet .sheet-body');
    return !!body && body.scrollWidth > body.clientWidth + 1;
  });

/** Half a pixel is allowed for: sizes are worked out in fractions and drawn whole. */
const TAP = 47.5;

async function checkControls(page: Page, what: string, width: number): Promise<void> {
  // A sheet slides in: it is measured where it comes to rest.
  await atRest(page);
  const buttons = await measureButtons(page);
  expect(buttons.length, `${what}: has something to press`).toBeGreaterThan(0);
  const small = buttons.filter((b) => b.width < TAP || b.height < TAP);
  expect(small, `${what}: controls smaller than 48 by 48`).toEqual([]);
  const outside = buttons.filter((b) => b.left < -0.5 || b.right > width + 0.5);
  expect(outside, `${what}: controls that leave the screen`).toEqual([]);
  expect(await overflows(page), `${what}: content wider than its sheet`).toBe(false);
}

for (const size of [SMALL, SIDEWAYS]) {
  test(`every control of the panels is at least 48 by 48, at ${size.width} by ${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await startFree(page);

    // The first flood is ebbing when play begins: its report comes of itself a few weeks in.
    for (let week = 0; week < 60 && (await game<boolean>(page, 'g.flood.lastReport === null')); week++) {
      await runDays(page, 7);
    }
    await expect(sheet(page, 'flood-report')).toBeVisible();
    await checkControls(page, 'flood report', size.width);
    await sheet(page, 'flood-report').locator('[data-act="close-report"]').tap();
    await expect(sheet(page, 'flood-report')).toHaveCount(0);

    await buildDock(page);
    // Something of everything: knowledge for one discovery, an order, a request that cannot be met yet.
    await arrange(
      page,
      `g.knowledge.points = 16;
       s.command({ t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 9000 });
       s.command({ t: 'order', partner: 'delta', good: 'wood', mode: 'import', amount: 30 });
       g.events.requests.push({ id: 'residenceGrain', good: 'grain', n: 9000, dueDay: g.day + 40, state: 'open' });`,
    );
    await stopClock(page);

    for (const panel of ['calendar', 'labour', 'stores', 'maat', 'goals']) {
      const chip = CHIPS.find(([, id]) => id === panel)?.[0];
      await page.locator(`[data-point="${chip}"]`).tap();
      await expect(sheet(page, `panel-${panel}`)).toBeVisible();
      await checkControls(page, panel, size.width);
      await closeSheet(page, `panel-${panel}`);
    }
    for (const panel of ['knowledge', 'trade', 'log']) {
      await openFromMore(page, panel);
      await checkControls(page, panel, size.width);
      await closeSheet(page, `panel-${panel}`);
    }

    // The request shows its button and why it cannot be pressed.
    await page.locator('[data-point="chip.goals"]').tap();
    const goals = sheet(page, 'panel-goals');
    await expect(goals.locator('[data-act="hand-over"]')).toBeDisabled();
    await expect(goals.locator('[data-request] [data-refusal]')).toContainText(/of the 9000 needed/);
    await closeSheet(page, 'panel-goals');

    await arrange(page, RAISE_CARD);
    await expect(sheet(page, 'decision')).toBeVisible();
    await checkControls(page, 'decision card', size.width);
    await sheet(page, 'decision').locator('[data-option="2"]').tap();
    await expect(sheet(page, 'decision')).toHaveCount(0);
  });
}
