/**
 * Smoke test against the production build: dock (fish book open and closed) → "Hyppää!" →
 * jump (skipped by a tap) → steer with a finger → swap with the button and by tapping the
 * follower → pause menu → back to the dock → portrait overlay. Then meeting a species and finding
 * it in the fish book from the pause menu, and the calm-mode toggle surviving a reload. Fails on
 * any console error. Mouse steering is checked separately.
 */
import { expect, test, type Page } from './fixtures';
import { SPECIES } from '../src/data/species/index.ts';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/**
 * The production build has no test hooks, only the debug overlay's attributes (refreshed four
 * times a second). Tests wait on them instead of sleeping, so a slow machine (fewer frames, less
 * game time per second) only makes them take longer.
 */
async function debugValue(page: Page, name: string): Promise<number> {
  return Number(await page.locator('.debug').getAttribute(`data-${name}`));
}

async function leadX(page: Page): Promise<number> {
  return debugValue(page, 'lead-x');
}

/** Waits until the given debug values change by less than `tolerance` over half a second. */
async function waitUntilStill(page: Page, names: string[], tolerance: number, what: string): Promise<void> {
  let last: number[] = [];
  await expect
    .poll(
      async () => {
        const now = await Promise.all(names.map((n) => debugValue(page, n)));
        const moved = last.length ? Math.max(...now.map((v, i) => Math.abs(v - (last[i] as number)))) : Infinity;
        last = now;
        return moved;
      },
      { message: `${what} comes to rest`, timeout: 60_000, intervals: [500] },
    )
    .toBeLessThan(tolerance);
}

/** Time for the swimmers to react to a finger, generous for a slow machine. */
const STEER_TIMEOUT = 30_000;

test('play through the main flow on a phone without errors', async ({ page, baseURL }) => {
  const errors = collectErrors(page);
  // No network at runtime: every request must go to the game's own origin.
  const foreign: string[] = [];
  const origin = new URL(baseURL ?? 'http://127.0.0.1').origin;
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:')) foreign.push(url);
  });
  await page.goto('./?debug=1');
  const ui = page.locator('.ui');
  await expect(ui).toHaveAttribute('data-phase', 'dock', { timeout: 45_000 });
  // The test API must not exist in production builds.
  expect(await page.evaluate(() => typeof (window as unknown as { __ocean?: unknown }).__ocean)).toBe('undefined');

  // First launch: the names panel, prefilled with the default names. A name that looks like
  // HTML is shown as text everywhere, never parsed.
  const names = page.locator('.names-panel');
  await expect(names).toHaveClass(/open/);
  const inputs = names.locator('.name-input');
  await expect(inputs.nth(0)).toHaveValue('Isosisko');
  await expect(inputs.nth(1)).toHaveValue('Pikkusisko');
  const htmlName = '<b>Simpukka</b>';
  const htmlName2 = '<img src=x onerror=1>';
  await inputs.nth(0).fill(htmlName);
  await inputs.nth(1).fill(htmlName2);
  await names.locator('.names-ok').tap();
  await expect(names).not.toHaveClass(/open/);

  // The fish book opens from the dock, lists every species and closes again.
  await page.locator('.book-btn').tap();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await expect(page.locator('.book .card')).toHaveCount(SPECIES.length);
  await expect(page.locator('.book-names')).toHaveText(`${htmlName} & ${htmlName2}`);
  await expect(page.locator('.ui b, .ui img')).toHaveCount(0);
  await expect(page.locator('.swap')).toHaveAttribute('aria-label', new RegExp('Simpukka'));
  await expect(ui).toHaveAttribute('data-paused', 'yes');
  await page.locator('.book-close').tap();
  await expect(page.locator('.book')).not.toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'no');

  await page.locator('.jump').tap();
  await expect(ui).toHaveAttribute('data-phase', 'jump');
  // Sound starts on the first tap.
  await expect(page.locator('.debug')).toHaveAttribute('data-audio', 'running');
  await page.waitForTimeout(600);
  await page.touchscreen.tap(420, 220);
  await expect(ui).toHaveAttribute('data-phase', 'swim', { timeout: 30_000 });
  await expect(page.locator('.pause')).toBeVisible();
  await expect(page.locator('.swap')).toBeVisible();

  // Steer: once the lead has stopped after the jump, hold a finger to the right of the swimmers
  // until she has swum well toward it.
  await waitUntilStill(page, ['lead-x'], 2, 'the lead');
  const before = await leadX(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 780, y: 200, id: 1 }] });
  let wiggle = 0;
  await expect
    .poll(
      async () => {
        wiggle ^= 1;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 780 + wiggle, y: 200, id: 1 }] });
        return leadX(page);
      },
      { message: 'the lead swims toward the finger', timeout: STEER_TIMEOUT, intervals: [150] },
    )
    .toBeGreaterThan(before + 60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  // Swap with the button...
  await expect(ui).toHaveAttribute('data-lead', 'big');
  await page.locator('.swap').tap();
  await expect(ui).toHaveAttribute('data-lead', 'little');
  // ...and back by one tap on the follower, once she has caught up and settled beside the leader
  // (screen position in CSS px, so the camera must have settled too).
  await waitUntilStill(page, ['follower-x', 'follower-y'], 6, 'the follower');
  const tapAt: [number, number] = [await debugValue(page, 'follower-x'), await debugValue(page, 'follower-y')];
  await page.touchscreen.tap(tapAt[0], tapAt[1]);
  try {
    await expect(ui).toHaveAttribute('data-lead', 'big', { timeout: 15_000 });
  } catch (e) {
    // Say where the tap went and where she was afterwards, so a failure on CI can be read from the log.
    const after = [await debugValue(page, 'follower-x'), await debugValue(page, 'follower-y')];
    const top = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return el ? `${el.tagName}.${el.className}` : 'none';
    }, tapAt);
    console.log(`follower tap at ${tapAt.join(',')}, follower now ${after.join(',')}, element there: ${top}`);
    throw e;
  }

  // Pause menu, then back to the dock.
  await page.locator('.pause').tap();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'yes');
  await page.locator('.menu .dock').tap();
  await expect(ui).toHaveAttribute('data-phase', 'dock');
  await expect(ui).toHaveAttribute('data-paused', 'no');

  // Holding the phone upright shows the rotate overlay and pauses.
  // The first "Hyppää!" tap may have put the page in fullscreen; some Chromium builds refuse to
  // resize a fullscreen window, so leave fullscreen first (a real phone simply rotates).
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.rotate')).toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'yes');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.rotate')).not.toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'no');

  expect(errors).toEqual([]);
  expect(foreign).toEqual([]);
});

test('meeting a species shows up in the fish book, and calm mode is remembered', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./?debug=1');
  await page.evaluate(() => localStorage.clear());
  // Start right above a starfish in the shallows (its spot comes from the species data).
  await page.goto('./?debug=1&start=sea&x=1100&depth=3.6');
  const ui = page.locator('.ui');
  await expect(ui).toHaveAttribute('data-phase', 'swim', { timeout: 45_000 });
  // Something new in the book: the book button shows a dot.
  await expect(page.locator('.book-btn')).toHaveClass(/new/, { timeout: 30_000 });
  await page.locator('.pause').tap();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.locator('.menu .to-book').tap();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await expect(page.locator('.card[data-species="starfish"]')).toHaveAttribute('data-met', 'yes');
  await expect(page.locator('.card[data-species="dolphin"]')).toHaveAttribute('data-met', 'no');
  await page.locator('.book-close').tap();
  // Back in the pause menu: settings, turn calm mode on and the music off.
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.locator('.menu .to-settings').tap();
  const settings = page.locator('.settings');
  await expect(settings).toHaveClass(/open/);
  await settings.locator('.calm').tap();
  await settings.locator('.music').tap();
  await expect(settings.locator('.calm')).toHaveAttribute('aria-pressed', 'true');
  await expect(settings.locator('.music')).toHaveAttribute('aria-pressed', 'false');
  await expect(settings.locator('.sound')).toHaveAttribute('aria-pressed', 'true');
  await settings.locator('.sheet-close').tap();
  await expect(settings).not.toHaveClass(/open/);
  await expect(page.locator('.menu')).toHaveClass(/open/);
  // Everything survives a reload (local storage only).
  await page.goto('./?debug=1&start=sea&x=4000&depth=6');
  await expect(ui).toHaveAttribute('data-phase', 'swim', { timeout: 45_000 });
  await page.locator('.pause').tap();
  await page.locator('.menu .to-settings').tap();
  await expect(settings.locator('.calm')).toHaveAttribute('aria-pressed', 'true');
  await expect(settings.locator('.music')).toHaveAttribute('aria-pressed', 'false');
  // Starting again empties the book, after a confirmation.
  await settings.locator('.reset').tap();
  await settings.locator('.confirm .no').tap();
  await settings.locator('.sheet-close').tap();
  await page.locator('.menu .to-book').tap();
  await expect(page.locator('.card[data-species="starfish"]')).toHaveAttribute('data-met', 'yes');
  await page.locator('.book-close').tap();
  await page.locator('.menu .to-settings').tap();
  await settings.locator('.reset').tap();
  await settings.locator('.confirm .yes').tap();
  await settings.locator('.sheet-close').tap();
  await page.locator('.menu .to-book').tap();
  await expect(page.locator('.card[data-species="starfish"]')).toHaveAttribute('data-met', 'no');
  expect(errors).toEqual([]);
});

test('installed once, it starts offline (service worker precache)', async ({ page, context }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  const ui = page.locator('.ui');
  await expect(ui).toHaveAttribute('data-phase', 'dock', { timeout: 45_000 });
  // The manifest and icons are reachable with relative URLs.
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? '';
    const m = (await (await fetch(href)).json()) as { display: string; orientation: string; icons: { src: string }[] };
    const icons = await Promise.all(m.icons.map(async (i) => (await fetch(new URL(i.src, new URL(href, location.href))).then((r) => r.ok))));
    return { href, display: m.display, orientation: m.orientation, icons };
  });
  expect(manifest.href.startsWith('./')).toBe(true);
  expect(manifest.display).toBe('fullscreen');
  expect(manifest.orientation).toBe('landscape');
  expect(manifest.icons.every(Boolean)).toBe(true);
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(ui).toHaveAttribute('data-phase', 'dock', { timeout: 45_000 });
  await page.locator('.names-panel .sheet-close').tap();
  await page.locator('.jump').tap();
  await expect(ui).toHaveAttribute('data-phase', 'jump');
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test.describe('desktop', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

  test('the mouse steers like a finger', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./?debug=1&start=sea&x=1200&depth=3');
    await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'swim', { timeout: 45_000 });
    await waitUntilStill(page, ['lead-x'], 2, 'the lead');
    const before = await leadX(page);
    // Hold the button to the right of the swimmers until the lead has swum well toward it.
    await page.mouse.move(1150, 300);
    await page.mouse.down();
    await expect
      .poll(() => leadX(page), { message: 'the lead swims toward the mouse', timeout: STEER_TIMEOUT, intervals: [150] })
      .toBeGreaterThan(before + 60);
    await page.mouse.up();
    expect(errors).toEqual([]);
  });
});
