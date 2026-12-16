/**
 * Smoke test against the production build: dock (fish book open and closed) → "Hyppää!" →
 * jump (skipped by a tap) → steer with a finger → swap with the button and by tapping the
 * follower → pause menu → back to the dock → portrait overlay. Then meeting a species and finding
 * it in the fish book from the pause menu, and the calm-mode toggle surviving a reload. Fails on
 * any console error. Mouse steering is checked separately.
 */
import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function leadX(page: Page): Promise<number> {
  return Number(await page.locator('.debug').getAttribute('data-lead-x'));
}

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

  // The fish book opens from the dock, lists every species and closes again.
  await page.locator('.book-btn').tap();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await expect(page.locator('.book .card')).toHaveCount(10);
  await expect(ui).toHaveAttribute('data-paused', 'yes');
  await page.locator('.book-close').tap();
  await expect(page.locator('.book')).not.toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'no');

  await page.locator('.jump').tap();
  await expect(ui).toHaveAttribute('data-phase', 'jump');
  await page.waitForTimeout(600);
  await page.touchscreen.tap(420, 220);
  await expect(ui).toHaveAttribute('data-phase', 'swim', { timeout: 20_000 });
  await expect(page.locator('.pause')).toBeVisible();
  await expect(page.locator('.swap')).toBeVisible();

  // Steer: hold a finger to the right of the swimmers.
  await page.waitForTimeout(500);
  const before = await leadX(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 780, y: 200, id: 1 }] });
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(150);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 780 + (i % 2), y: 200, id: 1 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(400);
  expect(await leadX(page)).toBeGreaterThan(before + 60);

  // Swap with the button...
  await expect(ui).toHaveAttribute('data-lead', 'big');
  await page.locator('.swap').tap();
  await expect(ui).toHaveAttribute('data-lead', 'little');
  // ...and back by tapping the follower, once she has caught up and settled beside the leader.
  await page.waitForTimeout(3000);
  const debug = page.locator('.debug');
  const fx = Number(await debug.getAttribute('data-follower-x'));
  const fy = Number(await debug.getAttribute('data-follower-y'));
  await page.touchscreen.tap(fx, fy);
  await expect(ui).toHaveAttribute('data-lead', 'big', { timeout: 5_000 });

  // Pause menu, then back to the dock.
  await page.locator('.pause').tap();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await expect(ui).toHaveAttribute('data-paused', 'yes');
  await page.locator('.menu .dock').tap();
  await expect(ui).toHaveAttribute('data-phase', 'dock');
  await expect(ui).toHaveAttribute('data-paused', 'no');

  // Holding the phone upright shows the rotate overlay and pauses.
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
  await expect(page.locator('.book-btn')).toHaveClass(/new/, { timeout: 10_000 });
  await page.locator('.pause').tap();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.locator('.menu .to-book').tap();
  await expect(page.locator('.book')).toHaveClass(/open/);
  await expect(page.locator('.card[data-species="starfish"]')).toHaveAttribute('data-met', 'yes');
  await expect(page.locator('.card[data-species="dolphin"]')).toHaveAttribute('data-met', 'no');
  await page.locator('.book-close').tap();
  // Back in the pause menu: turn calm mode on.
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.locator('.menu .calm').tap();
  await expect(page.locator('.menu .calm')).toHaveAttribute('aria-pressed', 'true');
  // Both survive a reload (local storage only).
  await page.goto('./?debug=1&start=sea&x=4000&depth=6');
  await expect(ui).toHaveAttribute('data-phase', 'swim', { timeout: 45_000 });
  await page.locator('.pause').tap();
  await expect(page.locator('.menu .calm')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.menu .to-book').tap();
  await expect(page.locator('.card[data-species="starfish"]')).toHaveAttribute('data-met', 'yes');
  expect(errors).toEqual([]);
});

test.describe('desktop', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

  test('the mouse steers like a finger', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./?debug=1&start=sea&x=1200&depth=3');
    await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'swim', { timeout: 45_000 });
    await page.waitForTimeout(500);
    const before = await leadX(page);
    await page.mouse.move(1150, 300);
    await page.mouse.down();
    await page.waitForTimeout(1800);
    await page.mouse.up();
    await page.waitForTimeout(400);
    expect(await leadX(page)).toBeGreaterThan(before + 60);
    expect(errors).toEqual([]);
  });
});
