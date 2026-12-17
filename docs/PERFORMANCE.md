# Performance

The game is played on phones (DESIGN §12: steady 60 fps on a mid-range phone, never a sustained
drop below 45). This page records how it is measured and the latest numbers.

## How to measure

- `?debug=1` shows frame rate, update time, awake entities, particles, lights in the light map,
  draw calls, the quality tier and the audio state.
- `npm run perf` (test build, headless Chrome) runs three measurements and writes
  `shots/perf.json`:
  1. the busiest scenes with the CPU slowed down **4×** through the Chrome DevTools protocol
     (`Emulation.setCPUThrottlingRate`), averaging the debug overlay over four seconds of game time;
  2. a sampling heap profile of four seconds in the trench (allocations in hot loops);
  3. a **five-minute scripted swim** through every zone, forcing garbage collection and reading
     the JS heap every half minute.
- `npm run ux` checks touch targets, safe areas and text sizes at three phone sizes.

Headless Chrome draws WebGL in software (SwiftShader) on two CPU cores, so frame rates measured
here say nothing about a phone's GPU. Update time (the game's own work per frame: input,
swimmers, creatures, shark, layers, building the light map) and draw calls are meaningful and
comparable between runs. Real-device checks are still needed for GPU fill rate.

## Latest numbers (stage 6)

Phone viewport 844 × 390 CSS px at 2× (backing store 1688 × 780), quality fixed to high.

| Scene (4× slower CPU) | Update ms | Awake | Draw calls | Particles | Lights |
| --- | --- | --- | --- | --- | --- |
| Dock | 2.3 | 57 | 5 | 0 | 0 |
| Reef, a school following | 3.1 | 74 | 6 | 10 | 0 |
| Kelp forest, shark chasing | 5.0 | 74 | 7.6 | 7 | 11 |
| Trench: beams, lantern fish, jellyfish, plankton | 3.5 | 68 | 6.8 | 32 | 9 |
| Wreck hold: lamps, chest, trench edge | 5.4 | 93 | 12.5 | 84 | 78 |

Round 6 measurements (same setup; the sea is fuller now, so the older rows above read low):

| Scene (4× slower CPU) | Update ms | Awake | Draw calls | Particles | Lights |
| --- | --- | --- | --- | --- | --- |
| Trench: beams, lantern fish, jellyfish | 8.4 | 79 | 12.8 | 4 | 8 |
| Tunnel grotto: crystals, glow worms, cave fish | 5.4 | 22 | 21.3 | 18 | 29 |
| Night surface: plankton stirred up | 9.8 | 114 | 13.1 | 147 | 25 |
| Wreck hold: lamps and chest | 8.0 | 77 | 11.1 | 8 | 1 |

The tunnel is drawn as Graphics chunks 1200 units long; only those near the view are visible
(two or three at a time).

All well inside the budget (about 60 draw calls, 200 awake entities, 300 particles). The light
pass adds one render-target pass (the strip, a few dark patches and one image per light, all in
one draw command) and one full-screen multiply quad, only where it is dark.

**Allocations** (trench, 4 s): the only sizeable item is Phaser's particle constructor while the
emitters' pools fill up to their caps (plankton 140, bubbles 160); then they reuse particles.
Everything else is a few KB (Phaser setters, batching). Game code allocates nothing per frame in
its update loops; the light map draws pooled images (an earlier version stamped textures, which
boxed eight numbers per light into Phaser's command buffer every frame).

**Memory**: heap after GC over a 303-second swim through all zones:
20.0, 20.8, 20.8, 20.8, 20.9, 21.2, 21.1, 21.1, 21.1, 21.2, 21.3 MB. It settles once the pools
and creature views have been created; no leak.

**Download** (production build, gzip): game code 80 KB, Phaser 413 KB, CSS 4 KB, texture atlas
443 KB (one 1387 × 1937 PNG page, under 2048), fonts 49 KB (woff2) — about **0.99 MB** in all,
inside the 1.5 MB budget. After the first visit the service worker serves everything from its
cache.

## What changed for performance in stage 6

- The light map draws a pool of images in a single draw command instead of per-light stamps
  (no per-frame garbage), and is skipped entirely in lit water.
- The audio mix reuses its input object and no longer creates a closure every frame; audio
  parameters are only touched when a value moves.
- Plankton and halos are fixed pools; the plankton cap is 140 and its emission follows the
  quality tier; the light map's resolution follows the tier too (0.3, 0.24, 0.18 px per unit).

## Trimming Phaser (considered, not done)

The bundle uses Phaser's full ESM build (Arcade and Matter physics, tilemaps, the loader's file
types, sound, video, DOM elements, text, filters…). A custom build from `phaser/src` listing
only what the game uses could save roughly 150 KB gzipped (about 15 % of the download). It was
not done: it means converting the engine's CommonJS sources in our build with Phaser's build
flags, and every factory the game uses (`add.rope`, `add.mesh2d`, `add.particles`,
`make.image`, `addDynamicTexture`…) must be registered by hand, so a missed one would only fail
at run time. The download is already inside the budget and cached offline after the first
visit; it is a candidate if the budget gets tight.
