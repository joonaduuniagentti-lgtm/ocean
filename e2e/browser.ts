import { existsSync } from 'node:fs';

/**
 * The browser used for end-to-end runs. `OCEAN_CHROME` overrides the path; otherwise a system
 * Chrome is used when present, and Playwright's own Chromium (installed in CI) when not.
 */
export function chromeExecutable(): string | undefined {
  const fromEnv = process.env.OCEAN_CHROME;
  if (fromEnv) return fromEnv;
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
