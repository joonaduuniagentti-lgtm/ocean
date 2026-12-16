import { defineConfig } from '@playwright/test';
import { chromeArgs, chromeExecutable, phone } from './e2e/browser';

const port = 4178;

/** Phone UX audit (touch targets, safe areas, text size) on the test build. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'ux.spec.ts',
  timeout: 180_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${port}/`, ...phone, launchOptions: { executablePath: chromeExecutable(), args: chromeArgs } },
  webServer: {
    command: `npx vite preview --mode test --outDir dist-test --port ${port} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
