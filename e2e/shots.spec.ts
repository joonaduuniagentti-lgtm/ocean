/**
 * `npm run shots`: screenshots of the key scenes at a phone viewport (844 × 390 CSS px, 2x,
 * landscape) into shots/, for visual review. Runs against the test build, which has the
 * `window.__ocean` hooks to set scenes up and freeze them.
 */
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

mkdirSync('shots', { recursive: true });

interface Api {
  ready: boolean;
  state(): { phase: string; lead: { mode: string; y: number } };
  steer(x: number, y: number): void;
  release(): void;
  freeze(on: boolean): void;
  toDock(wet?: boolean): void;
  emote(id: string, e: string): void;
  scene: { jump: { runners: { stage: string; t: number }[] } };
}

declare global {
  interface Window {
    __ocean: Api;
  }
}

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./?quality=high${query}`);
  await page.waitForFunction(() => window.__ocean?.ready === true, null, { timeout: 45_000 });
  await page.waitForTimeout(600);
}

/** Lets game time pass (the software renderer runs slower than a phone). */
async function play(page: Page, gameSeconds: number): Promise<void> {
  await page.evaluate(async (s) => {
    const sea = window.__ocean as unknown as { scene: { clock: number } };
    const end = sea.scene.clock + s;
    while (sea.scene.clock < end) await new Promise((r) => setTimeout(r, 50));
  }, gameSeconds);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => window.__ocean.freeze(true));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `shots/${name}.png` });
  await page.evaluate(() => window.__ocean.freeze(false));
}

async function swimAt(page: Page, name: string, x: number, depth: number, to: [number, number]): Promise<void> {
  await open(page, `&start=sea&x=${x}&depth=${depth}`);
  await page.evaluate(([tx, ty]) => window.__ocean.steer(tx as number, ty as number), to);
  await play(page, 2.2);
  await shot(page, name);
}

test('dock', async ({ page }) => {
  await open(page, '');
  await play(page, 1.6);
  await shot(page, '01-dock');
});

test('mid-jump', async ({ page }) => {
  await open(page, '');
  await page.locator('.jump').click();
  await page.waitForFunction(
    () => {
      const r = window.__ocean.scene.jump.runners;
      return r[0]?.stage === 'air' && r[0].t > 0.22;
    },
    null,
    { timeout: 30_000 },
  );
  await shot(page, '02-jump');
});

test('shallows swimming with the follower', async ({ page }) => {
  await swimAt(page, '03-shallows', 1150, 3, [1750, 300]);
});

test('coral reef', async ({ page }) => {
  await swimAt(page, '04-reef', 3150, 8.5, [3650, 760]);
});

test('kelp forest', async ({ page }) => {
  await swimAt(page, '05-kelp', 5000, 15, [5450, 1330]);
});

test('wreck', async ({ page }) => {
  await swimAt(page, '06-wreck', 6300, 20.5, [6750, 1800]);
});

test('trench', async ({ page }) => {
  await swimAt(page, '07-trench', 8400, 40, [8850, 3560]);
});

test('pause menu', async ({ page }) => {
  await open(page, '&start=sea&x=1500&depth=4');
  await play(page, 0.5);
  await page.locator('.pause').click();
  await expect(page.locator('.menu')).toHaveClass(/open/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/08-pause.png' });
});

test('portrait overlay', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '');
  await expect(page.locator('.rotate')).toHaveClass(/open/);
  await page.screenshot({ path: 'shots/09-portrait.png' });
});

test('back on the dock, sitting wet', async ({ page }) => {
  await open(page, '&start=sea&x=1200&depth=3');
  await page.evaluate(() => window.__ocean.toDock(true));
  await play(page, 1.2);
  await shot(page, '10-dock-sitting');
});
