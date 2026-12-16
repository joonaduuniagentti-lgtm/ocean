/**
 * The `test` the browser tests use. With `OCEAN_E2E_CPU_SLOWDOWN=<rate>` (e.g. 8) every page's
 * CPU is throttled that many times through the DevTools protocol, to rehearse a slow CI runner
 * or a janky phone locally: the tests must pass the same way, only slower.
 */
import { test as base } from '@playwright/test';

const rate = Number(process.env.OCEAN_E2E_CPU_SLOWDOWN ?? '1');

export const test = base.extend<{ cpuSlowdown: number }>({
  cpuSlowdown: [
    async ({ page }, use) => {
      if (rate > 1) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      }
      await use(rate);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
export type { Page } from '@playwright/test';
