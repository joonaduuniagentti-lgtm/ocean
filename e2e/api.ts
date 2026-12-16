/** The test build's `window.__ocean` hooks, for the browser tests (see src/systems/testApi.ts). */
import type { OceanTestApi } from '../src/systems/testApi.ts';

declare global {
  interface Window {
    __ocean: OceanTestApi;
  }
}

export type { OceanTestApi };
