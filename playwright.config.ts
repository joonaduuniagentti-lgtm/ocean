import { defineConfig } from '@playwright/test';
import { chromeArgs, chromeExecutable, phone } from './e2e/browser';

const port = 4173;
const testPort = 4175;

/**
 * `npm run e2e`: the smoke test drives the production build (no test hooks in it); the flows
 * that need to force things (a shark catch) run against the test build with `window.__ocean`.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: {
    ...phone,
    launchOptions: { executablePath: chromeExecutable(), args: chromeArgs },
  },
  projects: [
    { name: 'production', testMatch: 'smoke.spec.ts', use: { baseURL: `http://127.0.0.1:${port}/` } },
    { name: 'test-build', testMatch: 'flows.spec.ts', use: { baseURL: `http://127.0.0.1:${testPort}/` } },
  ],
  webServer: [
    {
      command: `node scripts/ensure-build.mjs dist && npx vite preview --port ${port} --strictPort`,
      url: `http://127.0.0.1:${port}/`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      command: `node scripts/ensure-build.mjs dist-test && npx vite preview --mode test --outDir dist-test --port ${testPort} --strictPort`,
      url: `http://127.0.0.1:${testPort}/`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
