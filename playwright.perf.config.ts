import { defineConfig } from '@playwright/test';
import { chromeArgs, chromeExecutable, phone } from './e2e/browser';

const port = 4177;

/** `npm run perf`: measurements with a throttled CPU (see docs/PERFORMANCE.md). */
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'perf.spec.ts',
  timeout: 900_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    ...phone,
    launchOptions: { executablePath: chromeExecutable(), args: [...chromeArgs, '--enable-precise-memory-info'] },
  },
  webServer: {
    command: `node scripts/ensure-build.mjs dist-test && npx vite preview --mode test --outDir dist-test --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
