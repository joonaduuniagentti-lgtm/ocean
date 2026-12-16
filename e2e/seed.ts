/**
 * Browser tests start like a returning player (names asked, hints seen) so panels and hints do
 * not cover the scenes under test. A URL containing `onboarding` starts like a first launch.
 */
import type { Page } from '@playwright/test';

export async function seedReturningPlayer(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const key = 'ocean.save.v1';
    if (location.search.includes('onboarding')) {
      localStorage.removeItem(key);
      return;
    }
    let save: Record<string, unknown> = { version: 1 };
    try {
      save = JSON.parse(localStorage.getItem(key) ?? '{"version":1}') as Record<string, unknown>;
    } catch {
      // A broken save is replaced.
    }
    save.seen = { names: true, swimHint: true, tapHint: true };
    localStorage.setItem(key, JSON.stringify(save));
  });
}
