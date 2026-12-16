import { defineConfig } from '@playwright/test';
import { chromeArgs, chromeExecutable, phone } from './e2e/browser';

const port = 4173;

export default defineConfig({
  testDir: 'e2e',
  testMatch: 'smoke.spec.ts',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    ...phone,
    launchOptions: { executablePath: chromeExecutable(), args: chromeArgs },
  },
  webServer: {
    command: `node scripts/ensure-build.mjs dist && npx vite preview --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
