import { existsSync } from 'node:fs';

/**
 * The browser used for end-to-end runs. `OCEAN_CHROME` overrides the path; in CI Playwright's
 * own Chromium is used; otherwise a system Chrome when present, else Playwright's Chromium.
 */
export function chromeExecutable(): string | undefined {
  const fromEnv = process.env.OCEAN_CHROME;
  if (fromEnv) return fromEnv;
  // CI installs Playwright's own Chromium (the same everywhere, with software WebGL).
  if (process.env.CI) return undefined;
  return existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
}

/** Software WebGL so the game renders in headless runs without a GPU. */
export const chromeArgs = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--no-sandbox',
];

/** The phone the screenshots and smoke test emulate (landscape). */
export const phone = {
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
};
