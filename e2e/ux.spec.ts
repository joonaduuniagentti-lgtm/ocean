/**
 * Phone UX audit (run with the test build, `npx playwright test -c playwright.ux.config.ts`):
 * at three landscape phone sizes, every visible button and input in every UI state is at least
 * 48 CSS px, nothing sits under simulated notch and home-indicator insets, and text stays
 * legible. Prints the smallest sizes found and writes them to shots/ux.json.
 */
import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import './api';
import { seedReturningPlayer } from './seed';

const VIEWPORTS = [
  { width: 844, height: 390 },
  { width: 915, height: 412 },
  { width: 667, height: 375 },
];
/** Safe-area insets of a notched phone in landscape (left notch, home indicator at the bottom). */
const INSETS = { left: 47, right: 47, top: 0, bottom: 21 };

const report: Record<string, unknown> = {};

async function audit(page: Page, state: string, key: string): Promise<void> {
  const r = await page.evaluate((ins) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const out = { minTarget: 999, small: [] as string[], unsafe: [] as string[], minFont: 999, minFontEl: '' };
    const visible = (e: Element): boolean => {
      const s = getComputedStyle(e);
      const b = e.getBoundingClientRect();
      return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0 && !(e as HTMLElement).closest('[hidden]');
    };
    for (const e of document.querySelectorAll('.ui button, .ui input')) {
      if (!visible(e)) continue;
      const b = e.getBoundingClientRect();
      const name = `${e.tagName.toLowerCase()}.${(e as HTMLElement).className.split(' ').join('.')}`;
      const m = Math.min(b.width, b.height);
      out.minTarget = Math.min(out.minTarget, m);
      if (m < 47.5) out.small.push(`${name} ${b.width.toFixed(0)}x${b.height.toFixed(0)}`);
      if (b.left < ins.left - 0.5 || b.right > vw - ins.right + 0.5 || b.top < ins.top - 0.5 || b.bottom > vh - ins.bottom + 0.5) {
        out.unsafe.push(`${name} at ${b.left.toFixed(0)},${b.top.toFixed(0)}-${b.right.toFixed(0)},${b.bottom.toFixed(0)}`);
      }
    }
    for (const e of document.querySelectorAll('.ui *')) {
      if (!visible(e) || !e.childNodes.length) continue;
      const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
      if (!hasText || e.closest('.debug')) continue;
      const f = parseFloat(getComputedStyle(e).fontSize);
      if (f < out.minFont) {
        out.minFont = f;
        out.minFontEl = (e as HTMLElement).className || e.tagName;
      }
    }
    return out;
  }, INSETS);
  report[`${key} ${state}`] = r;
  expect(r.small, `${state}: touch targets under 48 px`).toEqual([]);
  expect(r.unsafe, `${state}: UI under the notch or home indicator`).toEqual([]);
}

for (const vp of VIEWPORTS) {
  const key = `${vp.width}x${vp.height}`;
  test(`phone UI at ${key}`, async ({ page }) => {
    await seedReturningPlayer(page);
    await page.setViewportSize(vp);
    // Simulate a notched phone's safe-area insets.
    await page.addInitScript((ins) => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.documentElement.style;
        s.setProperty('--safe-l', `${ins.left}px`);
        s.setProperty('--safe-r', `${ins.right}px`);
        s.setProperty('--safe-t', `${ins.top}px`);
        s.setProperty('--safe-b', `${ins.bottom}px`);
      });
    }, INSETS);
    await page.goto('./?onboarding');
    await page.waitForFunction(() => window.__ocean?.ready === true, null, { timeout: 60_000 });
    await audit(page, 'names panel', key);
    await page.locator('.names-ok').click();
    await audit(page, 'dock', key);
    await page.locator('.settings-btn').click();
    await audit(page, 'settings', key);
    await page.locator('.settings .reset').click();
    await audit(page, 'settings confirm', key);
    await page.locator('.settings .confirm .no').click();
    await page.locator('.settings .sheet-close').click();
    await page.locator('.book-btn').click();
    await audit(page, 'book', key);
    await page.locator('.book-close').click();
    await page.evaluate(() => window.__ocean.teleport(3000, 8));
    await expect(page.locator('.ui')).toHaveAttribute('data-phase', 'swim', { timeout: 30_000 });
    await expect(page.locator('.pause')).toBeVisible();
    await expect(page.locator('.swap')).toBeVisible();
    await audit(page, 'swimming', key);
    await page.evaluate(() => window.__ocean.sharkVisit());
    await expect(page.locator('.shark-alert')).toHaveClass(/open/, { timeout: 30_000 });
    await audit(page, 'shark warning', key);
    await page.locator('.pause').click();
    await audit(page, 'pause menu', key);
    // How big things are on this screen, in CSS px.
    report[`${key} sizes`] = await page.evaluate(() => {
      const sea = window.__ocean.scene;
      const k = sea.view.zoom / sea.ctx.screen.model.pxPerCss;
      return { cssPerUnit: Math.round(k * 1000) / 1000, bigSister: Math.round(220 * k), littleSister: Math.round(176 * k), smallFish: Math.round(40 * k), creatureTapArea: Math.round(104 * k) };
    });
  });
}

test.afterAll(() => {
  writeFileSync('shots/ux.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 1).slice(0, 4000));
});
