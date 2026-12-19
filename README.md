# Meriseikkailu

(Repository name: `ocean`.)

A small side-view swimming game for phone browsers. Two swimmers jump off a dock, explore the sea, play with its creatures and keep clear of a grumpy shark.

- Built with TypeScript, Vite and Phaser 4.
- No ads, accounts, tracking or network requests while playing. Progress is stored only on the device.

See `docs/DESIGN.md` for the design, `docs/VISUAL_GUIDE.md` for the look, `docs/ADDING_CONTENT.md` for adding creatures and areas, and `docs/DECISIONS.md` for technical choices.

## Development

Requires Node 22.

```
npm install
npm run dev              # dev server (builds the texture atlas first)
npm run lint             # ESLint
npm test                 # unit tests, including the content check
npm run check:content    # validate species, world and strings data
npm run docs:catalogue   # refresh the behaviour and play catalogue in docs/ADDING_CONTENT.md
npm run build            # type-check and production build into dist/
npm run e2e              # Playwright: smoke test on the production build, flows on the test build
npm run shots            # screenshots of key scenes into shots/
npm run perf             # update time, draw calls, allocations and memory with a 4x slower CPU (docs/PERFORMANCE.md)
npm run ux               # touch targets, safe areas and text sizes at three phone sizes
```

The game can be installed to the home screen and played offline: `npm run build` also renders the icons and writes a service worker (`dist/sw.js`) that precaches the build.

The browser tests use `OCEAN_CHROME` if set, otherwise `/usr/bin/google-chrome` when present, otherwise Playwright's own Chromium (`npx playwright install chromium`). `OCEAN_E2E_CPU_SLOWDOWN=8 npm run e2e` runs them with an 8× slower CPU, as a check that they do not depend on the machine's speed.

URL options: `?debug=1` shows frame rate, update time, entities, particles and draw calls; `?start=sea&x=1200&depth=3` starts swimming at a position (x in world units, depth in metres); `?quality=high|medium|low` fixes the quality tier.

Pushes to `main` are linted, unit-tested, built, browser-tested (with Playwright's Chromium) and published to GitHub Pages by `.github/workflows/deploy.yml` (enable Pages with "GitHub Actions" as the source).
